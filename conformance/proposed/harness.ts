/**
 * Harness for did-urls.proposed.json (decision D30): the 25 cases of the WG's
 * draft suite (w3c/did-resolution-test-suite PR #20, vectors 0.1.0) ported to
 * the current spec text with their purpose kept, plus additional cases.
 *
 * It sets the dereferencer up as README.md in this folder describes: a did:test
 * resolver over the fixtures, the test strategies, and each group's modes
 * ("literal" runs the exact spec text, "strict" adds the URL-safety checks of
 * decision D5). Results use the PR #20 shapes and are matched by its rules.
 */

import { readFileSync } from "node:fs";
import {
  dereference,
  functionResolver,
  type CatalogueEntry,
  type DereferenceOptions,
  type DidResolutionResult,
  type DocumentPropertyRule,
  type Handler,
  type MetadataRule,
  type MethodRule,
  type Outcome,
} from "../../src/index.ts";

const HERE = new URL("./", import.meta.url);
const PR20_FIXTURES = new URL("../pr20/fixtures/", import.meta.url);
export const DEFINED_BY = "https://github.com/GoPlausible/did-url-dereferencer/blob/main/conformance/proposed/README.md";

type Json = any;
export type Mode = "literal" | "strict";

export interface ProposedCase {
  id: string;
  source: string;
  section: string;
  purpose: string;
  didUrl: string;
  expected: Json;
  note?: string;
  configuration?: { promote?: string[]; relativeRef?: boolean; pathMatching?: "string" | "segment"; omitHandlers?: string[]; fetch?: boolean };
  /** Informational: the expected result if w3c/did-resolution#421 merges. Not checked. */
  expectedIfPr421Merges?: Json;
}

export interface ProposedGroup {
  id: string;
  modes: Mode[];
  description: string;
  cases: ProposedCase[];
}

/**
 * The PR #20 result shapes, plus `{ resourceUrls }` for a case run with fetching
 * off: the resource URLs that would be requested, sorted.
 */
export type SuiteResult = { content: unknown; resourceUrl?: string; errors: string[] } | { error: string } | { resourceUrls: string[] };

export interface CaseResult {
  group: string;
  id: string;
  mode: Mode;
  ok: boolean;
  result: SuiteResult;
}

export function loadProposed(): Json {
  return JSON.parse(readFileSync(new URL("did-urls.proposed.json", HERE), "utf8"));
}

function loadPr20(name: string): Json {
  return JSON.parse(readFileSync(new URL(name, PR20_FIXTURES), "utf8"));
}

function pointer(value: Json, path: string): Json {
  if (path === "") return value;
  return path
    .split("/")
    .slice(1)
    .map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((v, key) => v[key], value);
}

/** "#/json/pointer" into the proposed file; "file.json#/pointer" into a PR #20 fixture file. */
function resolveRef(ref: string, root: Json): Json {
  const [file, path = ""] = ref.split("#");
  return pointer(file ? loadPr20(file) : root, path);
}

function deref(value: Json, root: Json): Json {
  return value && typeof value === "object" && typeof value.$ref === "string" ? resolveRef(value.$ref, root) : value;
}

const sameOptions = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([k, v]) => b[k] === v);

function fixtureResolver(root: Json) {
  const notFound = loadPr20("did-resolution-result-not-found.json") as DidResolutionResult;
  return functionResolver((did, options) => {
    const entry = root.resolutionResults[did];
    if (!entry) return notFound;
    if (typeof entry.$ref === "string") return resolveRef(entry.$ref, root) as DidResolutionResult;
    if (entry.result) {
      const variant = (entry.byResolutionOptions ?? []).find((v: Json) => sameOptions(v.options, options));
      return (variant ? variant.result : entry.result) as DidResolutionResult;
    }
    return entry as DidResolutionResult;
  }, "did:test fixture resolver (proposed vectors)");
}

/** The test strategies of README.md, from the file's testStrategies. */
export function testStrategies(root: Json): { strategies: DereferenceOptions["strategies"]; handlers: Record<string, Handler> } {
  const t = root.testStrategies;
  const entry = (strategy: string): CatalogueEntry => ({ strategy, definedBy: DEFINED_BY });
  const table = (map: Record<string, string>) => Object.fromEntries(Object.entries(map).map(([k, s]) => [k, entry(s)]));
  const documentProperties: DocumentPropertyRule[] = Object.entries(t.documentProperties as Record<string, string>).map(([property, s]) => ({
    property,
    ...entry(s),
    applies: () => true,
  }));
  const methods: MethodRule[] = Object.entries(t.methods as Record<string, string>).map(([did, s]) => ({
    method: did.split(":")[1]!,
    ...entry(s),
    applies: (context) => context.didUrl.did === did,
  }));
  const metadata: MetadataRule[] = Object.entries(t.didDocumentMetadata as Record<string, string>).map(([property, s]) => ({
    source: "didDocumentMetadata",
    property,
    ...entry(s),
    applies: () => true,
  }));
  const all = new Set<string>(
    [t.serviceTypes, t.secondaryTypes, t.documentProperties, t.methods, t.queryParameters, t.didDocumentMetadata].flatMap((m) => Object.values(m as Record<string, string>)),
  );
  const handlers: Record<string, Handler> = Object.fromEntries(
    [...all].map((s) => [s, (async ({ object }) => ({ content: object?.id !== undefined ? { handler: s, id: object.id } : { handler: s } })) as Handler]),
  );
  return {
    strategies: {
      serviceTypes: table(t.serviceTypes),
      secondaryTypes: table(t.secondaryTypes),
      documentProperties,
      methods,
      queryParameters: table(t.queryParameters),
      metadata,
    },
    handlers,
  };
}

export function toSuiteResult(outcome: Outcome): SuiteResult {
  if (outcome.status === "failed") return { error: outcome.error.name };
  if (outcome.status === "not-fetched") return { resourceUrls: [...outcome.resourceUrls].sort() };
  const result: { content: unknown; resourceUrl?: string; errors: string[] } = { content: outcome.content, errors: outcome.errors.map((e) => e.name) };
  if (outcome.resourceUrl !== undefined) result.resourceUrl = outcome.resourceUrl;
  return result;
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical((value as Json)[k])]));
  return value;
}
const deepEqual = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/** The PR #20 matching rules, with $ref resolved in the proposed file or a PR #20 fixture. */
export function matches(result: SuiteResult, expected: Json, root: Json): boolean {
  if (expected === null) return false;
  if (expected.oneOf) return expected.oneOf.some((alternative: Json) => matches(result, alternative, root));
  if (expected.resourceUrls || "resourceUrls" in result) {
    return "resourceUrls" in result && Array.isArray(expected.resourceUrls) && deepEqual(result.resourceUrls, [...expected.resourceUrls].sort());
  }
  if ("error" in result || expected.error) return "error" in result && result.error === expected.error;
  if (expected.resourceUrl !== undefined) {
    const allowed: unknown[] = expected.resourceUrl.oneOf ?? [expected.resourceUrl];
    if (!allowed.includes(result.resourceUrl)) return false;
  }
  return deepEqual(result.content, deref(expected.content, root)) && deepEqual(result.errors, expected.errors);
}

export async function runProposed(fetchImpl?: typeof fetch): Promise<{ version: string; results: CaseResult[] }> {
  const root = loadProposed();
  const resolver = fixtureResolver(root);
  const { strategies, handlers } = testStrategies(root);
  const results: CaseResult[] = [];
  for (const group of root.groups as ProposedGroup[]) {
    for (const c of group.cases) {
      const config = c.configuration ?? {};
      const caseHandlers = { ...handlers };
      for (const name of config.omitHandlers ?? []) delete caseHandlers[name];
      for (const mode of group.modes) {
        const options: DereferenceOptions = {
          resolvers: { byMethod: { test: resolver } },
          strategies,
          handlers: caseHandlers,
          safety: mode,
          ...(config.promote ? { promote: { parameters: config.promote } } : {}),
          ...(config.relativeRef !== undefined ? { relativeRef: config.relativeRef } : {}),
          ...(config.pathMatching ? { pathMatching: config.pathMatching } : {}),
          ...(fetchImpl || config.fetch === false
            ? { fetch: { ...(fetchImpl ? { fetch: fetchImpl } : {}), ...(config.fetch === false ? { enabled: false } : {}) } }
            : {}),
        };
        const result = toSuiteResult(await dereference(c.didUrl, options));
        results.push({ group: group.id, id: c.id, mode, ok: matches(result, c.expected, root), result });
      }
    }
  }
  return { version: root.version, results };
}
