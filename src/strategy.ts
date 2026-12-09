/**
 * §5.1.3 "Determine Handling Strategy", DID Resolution v1.0 CRD 2026-11-30.
 *
 * The steps run in the spec's order, starting with the Services Step, and
 * processing ends as soon as a strategy is set. An error raised here does not
 * end dereferencing: processing continues at the Default DID Document Step and
 * the error is reported with the returned DID document (§5.5, §5.6).
 */

import { DereferencingErrors, derefError, type DerefError } from "./errors.ts";
import { named, type QueryParameter } from "./query.ts";
import type { DidResolutionResult } from "./resolvers.ts";
import { matchPathHandlers, selectService, typesOf, type JsonObject } from "./selection.ts";
import { SECTIONS, STRATEGY_DEFAULT_SERVICE, STRATEGY_RETURN_DID_DOCUMENT } from "./spec.ts";
import type { ParsedDidUrl } from "./syntax.ts";
import type { CatalogueEntry, RuleContext, Settings, TraceEntry } from "./types.ts";

export interface StrategyDecision {
  strategy: string;
  object?: JsonObject;
  property?: string;
  selectedBy?: "service-parameter" | "path-handler";
  /** Query parameters processed by the strategy determination. */
  processedParameters: string[];
}

export interface StrategyInput {
  didUrl: ParsedDidUrl;
  parameters: QueryParameter[];
  resolution: DidResolutionResult;
  settings: Settings;
  /** Promoted parameters (§5.1.1): they never select a strategy. */
  promoted: string[];
  errors: DerefError[];
  warnings: string[];
  trace(entry: TraceEntry): void;
}

/** Parameters that never select a handling strategy (§5.1.3 Query Parameters Step note). */
const NOT_STRATEGY_PARAMETERS = new Set(["service", "serviceType", "relativeRef", "versionId", "versionTime"]);

function lookup(table: Record<string, CatalogueEntry> | undefined, key: string): CatalogueEntry | undefined {
  return table && Object.hasOwn(table, key) ? table[key] : undefined;
}

/** The strategy defined by one of the given types; several are ordered by `priority` (gap G12). */
function strategyForTypes(
  types: string[],
  table: Record<string, CatalogueEntry> | undefined,
  input: StrategyInput,
): CatalogueEntry | undefined {
  const found = types.map((type) => lookup(table, type)).filter((entry): entry is CatalogueEntry => !!entry);
  const distinct = [...new Map(found.map((entry) => [entry.strategy, entry])).values()];
  if (distinct.length <= 1) return distinct[0];
  for (const preferred of input.settings.strategies.priority ?? []) {
    const entry = distinct.find((e) => e.strategy === preferred);
    if (entry) return entry;
  }
  input.warnings.push(
    `types ${types.join(", ")} define several strategies (${distinct.map((e) => e.strategy).join(", ")}); ` +
      `"${distinct[0]!.strategy}" was chosen by type order; set strategies.priority to decide`,
  );
  return distinct[0];
}

/**
 * Decision D28: the spec sends a service whose type defines no strategy to the
 * Default Service Handler. That cannot be refused without breaking conformance,
 * but the application is told, so its own policy can treat it as an error.
 */
function warnUnrecognised(input: StrategyInput, object: JsonObject, types: string[], step: string): void {
  if (types.length === 0) return;
  const list = types.map((t) => `"${t}"`).join(", ");
  input.warnings.push(
    `service ${String(object.id)}: type ${list} is not recognised by this application, so the Default Service Handler ` +
      `dereferenced it without any processing the type may require (§5.1.3 ${step}; decision D28)`,
  );
}

export function determineHandlingStrategy(input: StrategyInput): StrategyDecision {
  const { didUrl, parameters, resolution, settings } = input;
  const document = resolution.didDocument as JsonObject;
  const catalogue = settings.strategies;
  const context: RuleContext = { didUrl, parameters, resolution };

  const toDefaultDocument = (error: DerefError, spec: string): StrategyDecision => {
    input.errors.push(error);
    input.trace({ step: error.step, spec, result: `${error.name}; continue to the Default DID Document Step`, data: { detail: error.detail } });
    input.trace({ step: "5.1.3 Default DID Document Step", spec: SECTIONS.defaultDidDocumentStep, result: `strategy: ${STRATEGY_RETURN_DID_DOCUMENT}` });
    return { strategy: STRATEGY_RETURN_DID_DOCUMENT, processedParameters: ["service"] };
  };

  // Services Step
  const services = named(parameters, "service");
  if (services.length > 1) {
    return toDefaultDocument(
      derefError(DereferencingErrors.MULTIPLE_SERVICE_PARAMETERS, "5.1.3 Services Step", `${services.length} service parameters`),
      SECTIONS.servicesStep,
    );
  }
  if (services.length === 1) {
    const selection = selectService(document, services[0]!.rawValue);
    if ("error" in selection) return toDefaultDocument(selection.error, SECTIONS.serviceSelection);
    const { service, foreignId } = selection;
    const secondary = typesOf(service).filter((type) => type !== "PathHandler");
    const entry = strategyForTypes(secondary, catalogue.serviceTypes, input);
    const strategy = entry?.strategy ?? STRATEGY_DEFAULT_SERVICE;
    if (!entry) warnUnrecognised(input, service, secondary, "Services Step");
    input.trace({
      step: "5.1.3 Services Step",
      spec: SECTIONS.servicesStep,
      result: `service ${String(service.id)} selected; strategy: ${strategy}`,
      data: { definedBy: entry?.definedBy ?? SECTIONS.defaultServiceHandler, ...(foreignId ? { note: "the service id names another DID (gap G10)" } : {}) },
    });
    return { strategy, object: service, property: "service", selectedBy: "service-parameter", processedParameters: ["service"] };
  }
  input.trace({ step: "5.1.3 Services Step", spec: SECTIONS.servicesStep, result: "no service parameter; continue" });

  // PathHandlers Step
  if (didUrl.path !== "") {
    const selection = matchPathHandlers(document, didUrl.path, settings.pathMatching, settings.safety.decodeBeforeNormalizing);
    if ("error" in selection) return toDefaultDocument({ ...selection.error, step: "5.1.3 PathHandlers Step" }, SECTIONS.pathHandlersStep);
    if ("match" in selection) {
      const { object, property, path } = selection.match;
      const secondary = typesOf(object).filter((type) => type !== "PathHandler");
      const bySecondary = strategyForTypes(secondary, catalogue.secondaryTypes, input);
      const byProperty =
        property === "service"
          ? { strategy: STRATEGY_DEFAULT_SERVICE, definedBy: SECTIONS.pathHandlersStep }
          : lookup(catalogue.containingProperties, property);
      const entry = bySecondary ?? byProperty;
      if (!bySecondary && property === "service") warnUnrecognised(input, object, secondary, "PathHandlers Step");
      if (!entry) {
        return toDefaultDocument(
          derefError(
            DereferencingErrors.PATH_HANDLER_HANDLER_NOT_DEFINED,
            "5.1.3 PathHandlers Step",
            `PathHandler ${String(object.id)} in "${property}" has no secondary type or containing property that defines a strategy`,
          ),
          SECTIONS.pathHandlersStep,
        );
      }
      input.trace({
        step: "5.1.3 PathHandlers Step",
        spec: SECTIONS.pathHandlersStep,
        result: `PathHandler ${String(object.id)} (path "${path}") in "${property}"; strategy: ${entry.strategy}`,
        data: { definedBy: entry.definedBy },
      });
      return { strategy: entry.strategy, object, property, selectedBy: "path-handler", processedParameters: [] };
    }
    input.trace({ step: "5.1.3 PathHandlers Step", spec: SECTIONS.pathHandlersStep, result: "no PathHandler matches; continue" });
  } else {
    input.trace({ step: "5.1.3 PathHandlers Step", spec: SECTIONS.pathHandlersStep, result: "empty path; continue" });
  }

  // Document Properties Step
  const byProperty = (catalogue.documentProperties ?? []).filter(
    (rule) => Object.hasOwn(document, rule.property) && rule.applies(context),
  );
  if (byProperty.length > 1) {
    return toDefaultDocument(
      derefError(
        DereferencingErrors.MULTIPLE_DOCUMENT_PROPERTIES,
        "5.1.3 Document Properties Step",
        `properties ${byProperty.map((r) => r.property).join(", ")} all apply`,
      ),
      SECTIONS.documentPropertiesStep,
    );
  }
  if (byProperty.length === 1) {
    const rule = byProperty[0]!;
    input.trace({ step: "5.1.3 Document Properties Step", spec: SECTIONS.documentPropertiesStep, result: `property "${rule.property}"; strategy: ${rule.strategy}`, data: { definedBy: rule.definedBy } });
    return { strategy: rule.strategy, object: document[rule.property] as JsonObject, property: rule.property, processedParameters: [] };
  }
  input.trace({ step: "5.1.3 Document Properties Step", spec: SECTIONS.documentPropertiesStep, result: "no applicable property; continue" });

  // Method-Specific Step
  const methodRule = (catalogue.methods ?? []).find((rule) => rule.method === didUrl.method && rule.applies(context));
  if (methodRule) {
    input.trace({ step: "5.1.3 Method-Specific Step", spec: SECTIONS.methodSpecificStep, result: `did:${didUrl.method}; strategy: ${methodRule.strategy}`, data: { definedBy: methodRule.definedBy } });
    return { strategy: methodRule.strategy, processedParameters: [] };
  }
  input.trace({ step: "5.1.3 Method-Specific Step", spec: SECTIONS.methodSpecificStep, result: "no applicable method-specific strategy; continue" });

  // Query Parameters Step
  const strategyParameters = [
    ...new Set(
      parameters
        .map((p) => p.name)
        .filter((name) => !NOT_STRATEGY_PARAMETERS.has(name) && !input.promoted.includes(name))
        .filter((name) => lookup(catalogue.queryParameters, name)),
    ),
  ];
  if (strategyParameters.length > 1) {
    return toDefaultDocument(
      derefError(
        DereferencingErrors.MULTIPLE_QUERY_PARAMETERS,
        "5.1.3 Query Parameters Step",
        `parameters ${strategyParameters.join(", ")} each require a strategy`,
      ),
      SECTIONS.queryParametersStep,
    );
  }
  if (strategyParameters.length === 1) {
    const name = strategyParameters[0]!;
    const entry = lookup(catalogue.queryParameters, name)!;
    input.trace({ step: "5.1.3 Query Parameters Step", spec: SECTIONS.queryParametersStep, result: `parameter "${name}"; strategy: ${entry.strategy}`, data: { definedBy: entry.definedBy } });
    return { strategy: entry.strategy, processedParameters: [name] };
  }
  input.trace({ step: "5.1.3 Query Parameters Step", spec: SECTIONS.queryParametersStep, result: "no strategy-defining parameter; continue" });

  // Metadata Step
  const byMetadata = (catalogue.metadata ?? []).filter(
    (rule) => Object.hasOwn(resolution[rule.source], rule.property) && rule.applies(context),
  );
  if (byMetadata.length > 1) {
    return toDefaultDocument(
      derefError(
        DereferencingErrors.MULTIPLE_METADATA_PROPERTIES,
        "5.1.3 Metadata Step",
        `metadata properties ${byMetadata.map((r) => `${r.source}.${r.property}`).join(", ")} all apply`,
      ),
      SECTIONS.metadataStep,
    );
  }
  if (byMetadata.length === 1) {
    const rule = byMetadata[0]!;
    input.trace({ step: "5.1.3 Metadata Step", spec: SECTIONS.metadataStep, result: `${rule.source}.${rule.property}; strategy: ${rule.strategy}`, data: { definedBy: rule.definedBy } });
    return { strategy: rule.strategy, processedParameters: [] };
  }
  input.trace({ step: "5.1.3 Metadata Step", spec: SECTIONS.metadataStep, result: "no applicable metadata property; continue" });

  // Default DID Document Step
  input.trace({ step: "5.1.3 Default DID Document Step", spec: SECTIONS.defaultDidDocumentStep, result: `strategy: ${STRATEGY_RETURN_DID_DOCUMENT}` });
  return { strategy: STRATEGY_RETURN_DID_DOCUMENT, processedParameters: [] };
}
