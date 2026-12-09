/** Types shared by the dereferencer's modules. */

import type { DerefError } from "./errors.ts";
import type { FetchPolicy, FetchResult } from "./fetch-policy.ts";
import type { QueryParameter } from "./query.ts";
import type { DidResolutionResult, DidResolver } from "./resolvers.ts";
import type { JsonObject, PathMatching } from "./selection.ts";
import type { ParsedDidUrl } from "./syntax.ts";

/** One step of the algorithm, as recorded in the outcome's trace. */
export interface TraceEntry {
  step: string;
  /** Link to the spec section the step implements. */
  spec?: string;
  result: string;
  data?: Record<string, unknown>;
}

/**
 * Checks stricter than the literal text of §5.3 (decision D5). All are on by
 * default; "literal" turns all of them off and runs the exact spec text.
 */
export interface SafetyChecks {
  /** (a) The normalized path must stay inside the endpoint path at a "/" boundary (gap G6). */
  segmentBoundary: boolean;
  /**
   * (b) Decode percent-encoded unreserved characters before removing dot
   * segments, and check again after full percent-decoding (gap G7).
   */
  decodeBeforeNormalizing: boolean;
  /** (c) relativeRef must keep the endpoint's scheme and authority (gap G23). */
  sameOrigin: boolean;
}

export const STRICT_SAFETY: SafetyChecks = { segmentBoundary: true, decodeBeforeNormalizing: true, sameOrigin: true };
export const LITERAL_SAFETY: SafetyChecks = { segmentBoundary: false, decodeBeforeNormalizing: false, sameOrigin: false };

/** A strategy and the specification that defines it. */
export interface CatalogueEntry {
  strategy: string;
  /** URL of the specification that defines the strategy. */
  definedBy: string;
}

export interface RuleContext {
  didUrl: ParsedDidUrl;
  parameters: QueryParameter[];
  resolution: DidResolutionResult;
}

export interface DocumentPropertyRule extends CatalogueEntry {
  property: string;
  applies(context: RuleContext): boolean;
}

export interface MethodRule extends CatalogueEntry {
  method: string;
  applies(context: RuleContext): boolean;
}

export interface MetadataRule extends CatalogueEntry {
  source: "didResolutionMetadata" | "didDocumentMetadata";
  property: string;
  applies(context: RuleContext): boolean;
}

/**
 * What defines a handling strategy (decision D3). Only strategies defined by a
 * specification belong here, each with that specification's URL. The CRD's
 * own strategies (Default Service Handler, Return DID Document) are built in.
 */
export interface StrategyCatalogue {
  /** Service types that define a strategy (§5.1.3 Services Step). */
  serviceTypes?: Record<string, CatalogueEntry>;
  /** Secondary types of PathHandler objects (§5.1.3 PathHandlers Step). */
  secondaryTypes?: Record<string, CatalogueEntry>;
  /** DID document properties that define a strategy for PathHandler objects they contain. "service" is built in. */
  containingProperties?: Record<string, CatalogueEntry>;
  /** §5.1.3 Document Properties Step. */
  documentProperties?: DocumentPropertyRule[];
  /** §5.1.3 Method-Specific Step. */
  methods?: MethodRule[];
  /** §5.1.3 Query Parameters Step. */
  queryParameters?: Record<string, CatalogueEntry>;
  /** §5.1.3 Metadata Step. */
  metadata?: MetadataRule[];
  /** Order of preference when several types of one object define strategies (gap G12). */
  priority?: string[];
}

export interface HandlerInput {
  didUrl: ParsedDidUrl;
  parameters: QueryParameter[];
  resolution: DidResolutionResult;
  strategy: string;
  /** The object the strategy was determined from, where applicable (§5.1.4). */
  object?: JsonObject;
  /** The top-level DID document property that contains `object`. */
  property?: string;
  selectedBy?: "service-parameter" | "path-handler";
  context?: unknown;
  settings: Settings;
  /**
   * GETs a URL under the whole fetch policy: schemes, destinations (with
   * `checkDestination`), time limits, size cap and redirect checks, within the
   * same time budget (decision D28). Handlers should fetch through this, not the
   * global fetch. Never throws.
   */
  fetch(url: string): Promise<FetchResult>;
  trace(entry: TraceEntry): void;
}

/**
 * Whether the content was checked against something in the DID document
 * (decision D27). The built-in Default Service Handler always reports
 * "not-performed": the spec defines no such check for service resources.
 */
export type Integrity = "not-performed" | "verified" | "failed";

/** What the DID URL identifies, apart from what was fetched (decision D27). */
export interface IdentifiedResource {
  /** The DID URL, as given. */
  id: string;
  /** The DID it contains: the primary resource is that DID's document. */
  primaryId: string;
}

export interface HandlerResult {
  content: unknown;
  contentType?: string;
  /** The URL the Default Service Handler constructed and fetched. */
  resourceUrl?: string;
  /** The URL that answered, after redirects. */
  finalUrl?: string;
  /** Query parameters the handler processed; the others get a warning (§5.1.4). */
  processedParameters?: string[];
  /** Set when the fetch policy stopped before the GET. */
  notFetched?: { resourceUrls: string[] };
  /** A fragment carried by relativeRef, used when the DID URL has none (gap G26). */
  fragment?: string;
  /** See `Integrity` (decision D27). */
  integrity?: Integrity;
  /** The response body as received, when the handler fetched one. */
  body?: Uint8Array;
  warnings?: string[];
}

export type Handler = (input: HandlerInput) => Promise<HandlerResult>;

/** The resolvers the DID URL User trusts, per DID method (§5, R2). */
export interface ResolverSettings {
  byMethod?: Record<string, DidResolver | DidResolver[]>;
  /** Used for methods without their own entry. */
  fallback?: DidResolver | DidResolver[];
}

/**
 * Which DID URL query parameters become resolution options (§5.1.1 step 4,
 * decision D13). None by default: the calling application lists them, for
 * every method or per method. The outcome's `promoted` lists what was promoted.
 */
export interface PromotionPolicy {
  parameters: string[];
  byMethod?: Record<string, string[]>;
}

export interface DereferenceOptions {
  resolvers: ResolverSettings;
  strategies?: StrategyCatalogue;
  /** Handlers per strategy (R3); merged over the built-in ones. */
  handlers?: Record<string, Handler>;
  promote?: Partial<PromotionPolicy>;
  /** Apply relativeRef in the Default Service Handler (decision D4, default true). */
  relativeRef?: boolean;
  /** PathHandler and service path matching (decision D6, default "string"). */
  pathMatching?: PathMatching;
  /** Decision D5; default "strict". */
  safety?: "strict" | "literal" | Partial<SafetyChecks>;
  /** Try the next trusted resolver when one is unreachable (default false). */
  retryOnUnavailableResolver?: boolean;
  fetch?: Partial<FetchPolicy>;
  /** Random number in [0, 1) for the endpoint starting point (§5.3). */
  random?: () => number;
}

export interface Settings {
  resolvers: ResolverSettings;
  strategies: StrategyCatalogue;
  handlers: Record<string, Handler>;
  promote: PromotionPolicy;
  relativeRef: boolean;
  pathMatching: PathMatching;
  safety: SafetyChecks;
  retryOnUnavailableResolver: boolean;
  fetch: FetchPolicy;
  random: () => number;
}

interface OutcomeBase {
  didUrl: string;
  /** What the DID URL identifies; absent when it is not a valid DID URL (decision D27). */
  resource?: IdentifiedResource;
  /** The query parameters promoted to resolution options (§5.1.1; decision D13). */
  promoted: string[];
  /** Errors raised in §5.1.3 and carried with the result (§5.5). */
  errors: DerefError[];
  warnings: string[];
  trace: TraceEntry[];
}

export interface Dereferenced extends OutcomeBase {
  status: "dereferenced";
  strategy: string;
  content: unknown;
  contentType?: string;
  resourceUrl?: string;
  finalUrl?: string;
  fragment?: { value: string; applied: boolean };
  /**
   * True when the DID document was returned only because §5.1.3 raised an
   * error, for example SERVICE_NOT_FOUND (§5.5): the content is not the resource
   * the DID URL asked for (decision D27).
   */
  fallback: boolean;
  /** Set for content fetched through a service (decision D27). */
  integrity?: Integrity;
  resolution: DidResolutionResult;
}

/** The fetch policy stopped before "Dereference Resource URL" (§5.3). */
export interface NotFetched extends OutcomeBase {
  status: "not-fetched";
  strategy: string;
  resourceUrls: string[];
  resolution: DidResolutionResult;
}

export interface Failed extends OutcomeBase {
  status: "failed";
  error: DerefError;
}

/**
 * How the result is made available to the caller (§5.1.5). This is this
 * library's own interface: the spec defines no dereferencing result structure.
 */
export type Outcome = Dereferenced | NotFetched | Failed;
