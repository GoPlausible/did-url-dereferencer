/**
 * DID Core 1.0 adapter (decision D29): the `dereference` function of
 *
 *   W3C Decentralized Identifiers (DIDs) v1.0, Recommendation of 19 July 2022,
 *   §7.2 "DID URL Dereferencing"
 *   https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing
 *
 *   dereference(didUrl, dereferenceOptions) →
 *     « dereferencingMetadata, contentStream, contentMetadata »
 *
 * It is kept apart from the rest of the library, which follows DID Resolution
 * v1.0 (CRD of 2026-11-30); that draft removed this function. Every result
 * carries `specification`, which names DID Core 1.0 §7.2, so the two forms are
 * never confused. Dereferencing itself runs the CRD algorithm; only the result
 * is expressed in the DID Core 1.0 form.
 *
 * Errors (§7.2.2): DID Core 1.0 defines only `invalidDidUrl` and `notFound`,
 * and says other values "SHOULD be registered". The mapping:
 * - INVALID_DID_URL → `invalidDidUrl`;
 * - `notFound` when the content is known not to exist: the resolver answered
 *   NOT_FOUND; the fragment matches nothing; SERVICE_NOT_FOUND; or every service
 *   endpoint answered HTTP 404 or 410;
 * - every other error keeps its DID Resolution name, a single ASCII keyword as
 *   §7.2.2 requires.
 * A DID document returned only because of a §5.1.3 error (the `fallback` of the
 * main API) is not the resource the DID URL asked for, so it is reported as
 * unsuccessful, with that error.
 */

import { responseBodies } from "./bodies.ts";
import { createDereferencer, resolveSettings } from "./dereference.ts";
import { DereferencingErrors, INVALID_DID_URL, type DerefError } from "./errors.ts";
import type { DidResolutionResult, DidResolver } from "./resolvers.ts";
import { STRATEGY_RETURN_DID_DOCUMENT } from "./spec.ts";
import type { DereferenceOptions, Dereferenced, Outcome, ResolverSettings } from "./types.ts";

/** Identifies the DID Core 1.0 form; carried by every result of this adapter. */
export const DID_CORE_1_0 = {
  name: "W3C Decentralized Identifiers (DIDs) v1.0",
  section: "§7.2 DID URL Dereferencing",
  url: "https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing",
} as const;

/** DID Core 1.0 §7.2.1. */
export interface DidCore10DereferenceOptions {
  /** The Media Type the caller prefers for contentStream. */
  accept?: string;
}

/** DID Core 1.0 §7.2.2. */
export interface DidCore10DereferencingMetadata {
  contentType?: string;
  error?: string;
}

export interface DidCore10DereferencingResult {
  /** Names the specification this result follows: DID Core 1.0 §7.2. */
  specification: typeof DID_CORE_1_0;
  dereferencingMetadata: DidCore10DereferencingMetadata;
  /** The resource's bytes; empty when dereferencing was not successful. */
  contentStream: Uint8Array;
  /** didDocumentMetadata when the content is a DID document; otherwise empty. */
  contentMetadata: Record<string, unknown>;
}

export type DidCore10Dereference = (
  didUrl: string,
  dereferenceOptions?: DidCore10DereferenceOptions,
) => Promise<DidCore10DereferencingResult>;

const EMPTY = new Uint8Array(0);
const NOT_FOUND_TYPE = "https://www.w3.org/ns/did#NOT_FOUND";

/** Whether an error means the content is known not to exist (`notFound`). */
function isNotFound(error: DerefError): boolean {
  const cause = error.cause as Record<string, unknown> | string | undefined;
  switch (error.name) {
    case DereferencingErrors.SERVICE_NOT_FOUND:
      return true;
    case DereferencingErrors.RESOLUTION_ERROR:
      return cause === "notFound" || (typeof cause === "object" && cause !== null && (cause.type === NOT_FOUND_TYPE || cause.error === "notFound"));
    case DereferencingErrors.FAILED:
      return typeof cause === "object" && cause !== null && typeof cause.fragmentNotFound === "string";
    case DereferencingErrors.NO_SERVICE_ENDPOINTS_SUCCEED: {
      const attempts = typeof cause === "object" && cause !== null ? cause.attempts : undefined;
      return Array.isArray(attempts) && attempts.length > 0 && attempts.every((a) => a && (a.status === 404 || a.status === 410));
    }
    default:
      return false;
  }
}

/** The DID Core 1.0 §7.2.2 error value for a DID Resolution error. */
export function didCore10Error(error: DerefError): string {
  if (error.name === INVALID_DID_URL) return "invalidDidUrl";
  if (isNotFound(error)) return "notFound";
  return error.name;
}

function unsuccessful(error: DerefError): DidCore10DereferencingResult {
  return { specification: DID_CORE_1_0, dereferencingMetadata: { error: didCore10Error(error) }, contentStream: EMPTY, contentMetadata: {} };
}

function bytesOf(outcome: Dereferenced): Uint8Array {
  const received = responseBodies.get(outcome);
  if (received) return received;
  const content = outcome.content;
  if (content instanceof Uint8Array) return content;
  if (typeof content === "string") return new TextEncoder().encode(content);
  return new TextEncoder().encode(JSON.stringify(content));
}

/** Expresses an outcome of the main API in the DID Core 1.0 §7.2 form. */
export function toDidCore10(outcome: Outcome): DidCore10DereferencingResult {
  if (outcome.status === "failed") return unsuccessful(outcome.error);
  if (outcome.status === "not-fetched") {
    throw new TypeError("DID Core 1.0 §7.2 has no result for a resource that was not fetched: enable fetching");
  }
  if (outcome.fallback) return unsuccessful(outcome.errors[0]!);
  const isDocument = outcome.strategy === STRATEGY_RETURN_DID_DOCUMENT && !outcome.fragment?.applied;
  const metadata: DidCore10DereferencingMetadata = {};
  if (outcome.contentType !== undefined) metadata.contentType = outcome.contentType;
  return {
    specification: DID_CORE_1_0,
    dereferencingMetadata: metadata,
    contentStream: bytesOf(outcome),
    contentMetadata: isDocument ? { ...outcome.resolution.didDocumentMetadata } : {},
  };
}

/** Passes `accept` (§7.2.1) to every trusted resolver as the `accept` resolution option. */
function withAccept(resolvers: ResolverSettings, accept: string): ResolverSettings {
  const wrap = (r: DidResolver): DidResolver => ({
    label: r.label,
    resolve: (did: string, options: Record<string, string>): Promise<DidResolutionResult> => r.resolve(did, { ...options, accept }),
  });
  const wrapAll = (value: DidResolver | DidResolver[]) => (Array.isArray(value) ? value.map(wrap) : wrap(value));
  const out: ResolverSettings = {};
  if (resolvers.byMethod) out.byMethod = Object.fromEntries(Object.entries(resolvers.byMethod).map(([m, v]) => [m, wrapAll(v)]));
  if (resolvers.fallback) out.fallback = wrapAll(resolvers.fallback);
  return out;
}

/**
 * Creates the DID Core 1.0 `dereference(didUrl, dereferenceOptions)` function,
 * with the signature of §7.2 unchanged. `options` configures the dereferencer
 * as for the main API; fetching must stay enabled.
 *
 * `accept` is passed to the trusted resolvers as the `accept` resolution
 * option, which a resolver may honour for a DID document. The built-in HTTP(S)
 * binding client always asks for the full resolution result, so with it the
 * representation is the resolver's default; §7.2.1 makes `accept` a SHOULD.
 */
export function createDidCore10Dereferencer(options: DereferenceOptions): DidCore10Dereference {
  if (resolveSettings(options).fetch.enabled === false) {
    throw new TypeError("the DID Core 1.0 adapter needs fetching enabled: §7.2 has no result for a resource that was not fetched");
  }
  const plain = createDereferencer(options);
  return async (didUrl, dereferenceOptions = {}) => {
    const accept = dereferenceOptions.accept;
    const run = accept === undefined ? plain : createDereferencer({ ...options, resolvers: withAccept(options.resolvers, accept) });
    return toDidCore10(await run(didUrl));
  };
}
