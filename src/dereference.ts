/**
 * The DID URL Dereferencing Algorithm, §5.1 of DID Resolution v1.0 (W3C
 * Candidate Recommendation Draft 2026-11-30):
 *
 *   5.1.1 Prepare for Resolution
 *   5.1.2 Resolve the DID
 *   5.1.3 Determine Handling Strategy   (strategy.ts)
 *   5.1.4 Invoke the Handler            (default-service-handler.ts and registered handlers)
 *   5.1.5 Use the Handler Result
 *
 * The result is made available to the caller as an `Outcome`, this library's
 * own interface: the spec defines no dereferencing result structure.
 */

import { responseBodies } from "./bodies.ts";
import { returnDidDocumentHandler, defaultServiceHandler } from "./default-service-handler.ts";
import {
  DereferencingErrors,
  DereferencingFailure,
  INVALID_DID_URL,
  derefError,
  fail,
  type DerefError,
} from "./errors.ts";
import { DEFAULT_FETCH_POLICY, policyFetch, type FetchResult } from "./fetch-policy.ts";
import { isDidDocumentMediaType, looksLikeDidDocument, resolveFragment } from "./fragment.ts";
import { SPEC_PARAMETERS, decodedValue, named, parseQuery } from "./query.ts";
import { ResolverUnavailableError, type DidResolutionResult, type DidResolver } from "./resolvers.ts";
import { SECTIONS, STRATEGY_DEFAULT_SERVICE, STRATEGY_RETURN_DID_DOCUMENT } from "./spec.ts";
import { determineHandlingStrategy } from "./strategy.ts";
import { isDid, parseDidUrl } from "./syntax.ts";
import {
  LITERAL_SAFETY,
  STRICT_SAFETY,
  type DereferenceOptions,
  type Handler,
  type HandlerInput,
  type IdentifiedResource,
  type Outcome,
  type Settings,
  type TraceEntry,
} from "./types.ts";

function randomFraction(): number {
  const buffer = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buffer);
  return buffer[0]! / 0x1_0000_0000;
}

export function resolveSettings(options: DereferenceOptions): Settings {
  const safety =
    options.safety === "literal"
      ? { ...LITERAL_SAFETY }
      : options.safety === "strict" || options.safety === undefined
        ? { ...STRICT_SAFETY }
        : { ...STRICT_SAFETY, ...options.safety };
  const handlers: Record<string, Handler> = {
    [STRATEGY_DEFAULT_SERVICE]: defaultServiceHandler,
    [STRATEGY_RETURN_DID_DOCUMENT]: returnDidDocumentHandler,
    ...options.handlers,
  };
  return {
    resolvers: options.resolvers,
    strategies: options.strategies ?? {},
    handlers,
    promote: {
      // Nothing is promoted unless the caller lists it (decision D13).
      parameters: options.promote?.parameters ?? [],
      ...(options.promote?.byMethod ? { byMethod: options.promote.byMethod } : {}),
    },
    relativeRef: options.relativeRef ?? true,
    pathMatching: options.pathMatching ?? "string",
    safety,
    retryOnUnavailableResolver: options.retryOnUnavailableResolver ?? false,
    fetch: { ...DEFAULT_FETCH_POLICY, ...options.fetch },
    random: options.random ?? randomFraction,
  };
}

function resolversFor(settings: Settings, method: string): DidResolver[] {
  const byMethod = settings.resolvers.byMethod;
  const configured = byMethod && Object.hasOwn(byMethod, method) ? byMethod[method] : settings.resolvers.fallback;
  if (!configured) return [];
  return Array.isArray(configured) ? configured : [configured];
}

/** Dereferences a DID URL (§5.1). Never throws. */
export async function dereference(didUrl: string, options: DereferenceOptions, context?: unknown): Promise<Outcome> {
  return run(didUrl, resolveSettings(options), context);
}

/** A dereferencer with fixed settings. */
export function createDereferencer(options: DereferenceOptions): (didUrl: string, context?: unknown) => Promise<Outcome> {
  const settings = resolveSettings(options);
  return (didUrl, context) => run(didUrl, settings, context);
}

async function run(input: string, settings: Settings, context: unknown): Promise<Outcome> {
  const trace: TraceEntry[] = [];
  const errors: DerefError[] = [];
  const warnings: string[] = [];
  const promoted: string[] = [];
  const record = (entry: TraceEntry) => trace.push(entry);
  const state: RunState = { trace, errors, warnings, promoted, record };
  try {
    return await algorithm(input, settings, context, state);
  } catch (error) {
    const failure =
      error instanceof DereferencingFailure
        ? error.error
        : derefError(DereferencingErrors.FAILED, "5.1.5 Use the Handler Result", `unexpected error: ${(error as Error)?.message ?? String(error)}`);
    trace.push({ step: failure.step, spec: SECTIONS.errors, result: `ended with ${failure.name}`, data: { detail: failure.detail } });
    const outcome: Outcome = { status: "failed", didUrl: input, error: failure, promoted, errors, warnings, trace };
    if (state.resource) outcome.resource = state.resource;
    return outcome;
  }
}

interface RunState {
  trace: TraceEntry[];
  errors: DerefError[];
  warnings: string[];
  /** Filled in §5.1.1; reported with every outcome (decision D13). */
  promoted: string[];
  resource?: IdentifiedResource;
  record(entry: TraceEntry): void;
}

/** Spec parameters that are only meaningful as resolution options (§3). */
const VERSION_PARAMETERS = new Set(["versionId", "versionTime"]);

async function algorithm(input: string, settings: Settings, context: unknown, state: RunState): Promise<Outcome> {
  const { record, errors, warnings, trace, promoted } = state;

  // 5.1.1 Prepare for Resolution
  const prepareStep = "5.1.1 Prepare for Resolution";
  const didUrl = parseDidUrl(input);
  if (!didUrl) fail(INVALID_DID_URL, prepareStep, "the input does not conform to the did-url rule (DID 1.1 §3.2)");
  state.resource = { id: input, primaryId: didUrl.did };
  const parameters = parseQuery(didUrl.query);
  for (const name of SPEC_PARAMETERS) {
    if (name === "service") continue; // the Services Step defines this case
    if (named(parameters, name).length > 1) {
      fail(INVALID_DID_URL, prepareStep, `the DID parameter "${name}" appears more than once (§3.2.2; decision D11)`);
    }
  }
  const promotable = [...settings.promote.parameters, ...(settings.promote.byMethod?.[didUrl.method] ?? [])];
  const options: Record<string, string> = {};
  for (const name of [...new Set(promotable)]) {
    const found = named(parameters, name);
    if (found.length === 0) continue;
    const value = decodedValue(found[0]!);
    if (value === undefined) {
      fail(INVALID_DID_URL, prepareStep, `the value of "${name}" is not a valid percent-encoded UTF-8 string (§3)`);
    }
    options[name] = value;
    promoted.push(name);
  }
  for (const parameter of named(parameters, "relativeRef")) {
    if (decodedValue(parameter) === undefined) {
      fail(INVALID_DID_URL, prepareStep, 'the value of "relativeRef" is not a valid percent-encoded UTF-8 string (§3)');
    }
  }
  const resolvers = resolversFor(settings, didUrl.method);
  record({
    step: prepareStep,
    spec: SECTIONS.prepare,
    result: `DID ${didUrl.did}; ${resolvers.length} trusted resolver(s) for did:${didUrl.method}`,
    data: { path: didUrl.path, query: didUrl.query, fragment: didUrl.fragment, resolutionOptions: options, resolvers: resolvers.map((r) => r.label) },
  });
  if (resolvers.length === 0) {
    fail(DereferencingErrors.RESOLUTION_ERROR, "5.1.2 Resolve the DID", `no resolver is configured for did:${didUrl.method}`, {
      cause: { type: "https://www.w3.org/ns/did#METHOD_NOT_SUPPORTED", title: "No resolver configured for this DID method" },
    });
  }

  // 5.1.2 Resolve the DID
  const resolveStep = "5.1.2 Resolve the DID";
  let resolution: DidResolutionResult | undefined;
  for (let i = 0; i < resolvers.length && !resolution; i++) {
    const resolver = resolvers[i]!;
    try {
      resolution = await resolver.resolve(didUrl.did, options);
    } catch (error) {
      const message = (error as Error)?.message ?? String(error);
      const retry = error instanceof ResolverUnavailableError && settings.retryOnUnavailableResolver && i < resolvers.length - 1;
      record({ step: resolveStep, spec: SECTIONS.resolve, result: `${resolver.label} unavailable${retry ? "; trying the next trusted resolver" : ""}`, data: { detail: message } });
      if (!retry) fail(DereferencingErrors.RESOLUTION_ERROR, resolveStep, `${resolver.label}: ${message}`, { cause: { unavailable: true, detail: message } });
    }
  }
  const result = resolution!;
  const resolutionError = result.didResolutionMetadata.error;
  if (resolutionError !== undefined) {
    fail(DereferencingErrors.RESOLUTION_ERROR, resolveStep, "the resolver returned an error", { cause: resolutionError });
  }
  if (result.didDocumentMetadata.deactivated === true) {
    fail(DereferencingErrors.RESOLUTION_ERROR, resolveStep, "the DID is deactivated (decision D12)", {
      cause: { deactivated: true, didDocumentMetadata: result.didDocumentMetadata },
    });
  }
  if (!result.didDocument) fail(DereferencingErrors.RESOLUTION_ERROR, resolveStep, "the resolver returned no DID document");
  record({ step: resolveStep, spec: SECTIONS.resolve, result: `resolved ${String(result.didDocument.id)}`, data: { contentType: result.didResolutionMetadata.contentType } });

  // 5.1.3 Determine Handling Strategy
  const decision = determineHandlingStrategy({ didUrl, parameters, resolution: result, settings, promoted, errors, warnings, trace: record });

  // 5.1.4 Invoke the Handler
  const invokeStep = "5.1.4 Invoke the Handler";
  const handler = Object.hasOwn(settings.handlers, decision.strategy) ? settings.handlers[decision.strategy] : undefined;
  if (!handler) fail(DereferencingErrors.HANDLER_NOT_FOUND, invokeStep, `no handler implements the strategy "${decision.strategy}"`);
  const deadline = Date.now() + settings.fetch.totalTimeoutMs;
  const boundFetch = (url: string): Promise<FetchResult> =>
    settings.fetch.enabled
      ? policyFetch(url, settings.fetch, deadline)
      : Promise.resolve({ ok: false, url, reason: "fetching is turned off by the fetch policy" });
  const handlerInput: HandlerInput = {
    didUrl,
    parameters,
    resolution: result,
    strategy: decision.strategy,
    settings,
    context,
    fetch: boundFetch,
    trace: record,
  };
  if (decision.object !== undefined) handlerInput.object = decision.object;
  if (decision.property !== undefined) handlerInput.property = decision.property;
  if (decision.selectedBy !== undefined) handlerInput.selectedBy = decision.selectedBy;
  record({ step: invokeStep, spec: SECTIONS.invoke, result: `handler for "${decision.strategy}"` });
  const output = await handler(handlerInput);
  warnings.push(...(output.warnings ?? []));

  // Query parameters nobody processed are ignored, with a warning (§5.1.4).
  const processed = new Set(["service", ...promoted, ...decision.processedParameters, ...(output.processedParameters ?? [])]);
  for (const name of [...new Set(parameters.map((p) => p.name))]) {
    if (processed.has(name)) continue;
    if (VERSION_PARAMETERS.has(name)) {
      warnings.push(`query parameter "${name}" was not promoted to a resolution option (promotion is set by the caller; decision D13) and was ignored`);
    } else {
      warnings.push(`query parameter "${name}" is not supported by the "${decision.strategy}" strategy and was ignored (§5.1.4)`);
    }
  }

  if (output.notFetched) {
    return {
      status: "not-fetched",
      didUrl: input,
      resource: state.resource!,
      strategy: decision.strategy,
      resourceUrls: output.notFetched.resourceUrls,
      resolution: result,
      promoted,
      errors,
      warnings,
      trace,
    };
  }

  // 5.1.5 Use the Handler Result
  const useStep = "5.1.5 Use the Handler Result";
  let content = output.content;
  let fragment: { value: string; applied: boolean } | undefined;
  const fragmentValue = didUrl.fragment ?? output.fragment;
  if (fragmentValue !== undefined) {
    const isDocument =
      decision.strategy === STRATEGY_RETURN_DID_DOCUMENT ||
      isDidDocumentMediaType(output.contentType) ||
      looksLikeDidDocument(content, isDid);
    if (isDocument && typeof content === "object" && content !== null) {
      const node = resolveFragment(content as Record<string, unknown>, fragmentValue);
      if (!node) {
        fail(DereferencingErrors.FAILED, useStep, `the fragment "#${fragmentValue}" matches nothing in the DID document (CID 1.0 §3.4; decision D8)`, {
          cause: { fragmentNotFound: fragmentValue },
        });
      }
      content = node;
      fragment = { value: fragmentValue, applied: true };
      record({ step: useStep, spec: SECTIONS.cidFragmentResolution, result: `fragment #${fragmentValue} applied to the DID document` });
    } else {
      fragment = { value: fragmentValue, applied: false };
      record({ step: useStep, spec: SECTIONS.use, result: `fragment #${fragmentValue} left to the caller: the resource is not a DID document` });
    }
  } else {
    record({ step: useStep, spec: SECTIONS.use, result: "result made available to the caller" });
  }

  const outcome: Outcome = {
    status: "dereferenced",
    didUrl: input,
    resource: state.resource!,
    strategy: decision.strategy,
    content,
    // The document came back only because §5.1.3 raised an error (§5.5; decision D27).
    fallback: decision.strategy === STRATEGY_RETURN_DID_DOCUMENT && errors.length > 0,
    resolution: result,
    promoted,
    errors,
    warnings,
    trace,
  };
  if (output.integrity !== undefined) outcome.integrity = output.integrity;
  if (output.body !== undefined && !fragment?.applied) responseBodies.set(outcome, output.body);
  if (output.contentType !== undefined) outcome.contentType = output.contentType;
  if (output.resourceUrl !== undefined) outcome.resourceUrl = output.resourceUrl;
  if (output.finalUrl !== undefined) outcome.finalUrl = output.finalUrl;
  if (fragment) outcome.fragment = fragment;
  return outcome;
}
