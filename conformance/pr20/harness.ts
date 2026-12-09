/**
 * Harness for the W3C DID WG's draft DID URL dereferencing test suite:
 * w3c/did-resolution-test-suite PR #20 ("POC DID URL Dereferencing Test
 * Suite"), vectors 0.1.0, fixtures copied from commit 6205e6e of the PR's
 * branch (see README.md and LICENSE in this folder).
 *
 * It sets the dereferencer up as the suite's README asks: a resolver for
 * did:test that returns the fixed results, and handlers for the
 * DIDCommMessaging and LinkedResource types that return {handler, id}.
 */

import { readFileSync } from "node:fs";
import { dereference, functionResolver, type DidResolutionResult, type Handler, type Outcome } from "../../src/index.ts";

const FIXTURES = new URL("./fixtures/", import.meta.url);

export function loadFixture(name: string): any {
  return JSON.parse(readFileSync(new URL(name, FIXTURES), "utf8"));
}

export interface SuiteCase {
  id: string;
  section: string;
  description: string;
  didUrl: string;
  expected: unknown;
  open?: string;
}

/** A result in the suite's self-reported format (its README, step 3). */
export type SuiteResult =
  | { content: unknown; resourceUrl?: string; errors: string[] }
  | { error: string };

const README =
  "https://github.com/wip-abramson/did-resolution-test-suite/blob/6205e6ee238a1b9671d4bdaac587e9f78685815e/did-url-dereferencing/README.md";

const echo = (type: string): Handler => async ({ object }) => ({ content: { handler: type, id: object?.id } });

export function suiteOptions(fetchImpl?: typeof fetch) {
  const found = loadFixture("did-resolution-result.json") as DidResolutionResult;
  const notFound = loadFixture("did-resolution-result-not-found.json") as DidResolutionResult;
  return {
    resolvers: {
      byMethod: { test: functionResolver((did) => (did === "did:test:deref" ? found : notFound), "did:test fixture resolver") },
    },
    // Test-only strategies, defined by the suite's README for this harness.
    strategies: {
      serviceTypes: { DIDCommMessaging: { strategy: "DIDCommMessaging", definedBy: README } },
      secondaryTypes: { LinkedResource: { strategy: "LinkedResource", definedBy: README } },
    },
    handlers: { DIDCommMessaging: echo("DIDCommMessaging"), LinkedResource: echo("LinkedResource") },
    ...(fetchImpl ? { fetch: { fetch: fetchImpl } } : {}),
  };
}

export function toSuiteResult(outcome: Outcome): SuiteResult {
  if (outcome.status === "failed") return { error: outcome.error.name };
  if (outcome.status === "not-fetched") return { error: "NOT_FETCHED" };
  const result: { content: unknown; resourceUrl?: string; errors: string[] } = {
    content: outcome.content,
    errors: outcome.errors.map((e) => e.name),
  };
  if (outcome.resourceUrl !== undefined) result.resourceUrl = outcome.resourceUrl;
  return result;
}

export async function runVectors(fetchImpl?: typeof fetch) {
  const { version, cases } = loadFixture("did-urls.json") as { version: string; cases: SuiteCase[] };
  const options = suiteOptions(fetchImpl);
  const results: Record<string, SuiteResult> = {};
  const outcomes: Record<string, Outcome> = {};
  for (const { id, didUrl } of cases) {
    const outcome = await dereference(didUrl, options);
    outcomes[id] = outcome;
    results[id] = toSuiteResult(outcome);
  }
  return { version, cases, results, outcomes };
}

/** The suite's {"$ref": "file.json#/json/pointer"} into a fixture file. */
function deref(value: any): unknown {
  if (!value || typeof value !== "object" || typeof value.$ref !== "string") return value;
  const [file, pointer] = value.$ref.split("#");
  return pointer.split("/").slice(1).reduce((v: any, key: string) => v[key], loadFixture(file));
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, canonical((value as any)[k])]));
  }
  return value;
}

/** Compares a result with an expectation, by the rules of the suite's README. */
export function matches(result: SuiteResult, expected: any): boolean {
  if (expected === null) return false;
  if (expected.oneOf) return expected.oneOf.some((alternative: unknown) => matches(result, alternative));
  if ("error" in result || expected.error) return "error" in result && result.error === expected.error;
  if (expected.resourceUrl !== undefined) {
    const allowed: unknown[] = expected.resourceUrl.oneOf ?? [expected.resourceUrl];
    if (!allowed.includes(result.resourceUrl)) return false;
  }
  return deepEqual(result.content, deref(expected.content)) && deepEqual(result.errors, expected.errors);
}
