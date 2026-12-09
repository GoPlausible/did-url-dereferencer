/**
 * @thisdid/did-url-dereferencer: DID URL dereferencing per DID Resolution v1.0
 * §5 (W3C Candidate Recommendation Draft 2026-11-30).
 */

export { dereference, createDereferencer, resolveSettings } from "./dereference.ts";
export { defaultServiceHandler, returnDidDocumentHandler } from "./default-service-handler.ts";
export {
  DereferencingErrors,
  DereferencingFailure,
  INVALID_DID_URL,
  INVALID_DID_URL_TYPE,
  type DerefError,
  type DereferencingErrorName,
} from "./errors.ts";
export { DEFAULT_FETCH_POLICY, classifyHost, type FetchPolicy, type FetchResult, type HostClass } from "./fetch-policy.ts";
export { isDidDocumentMediaType, resolveFragment } from "./fragment.ts";
export { parseQuery, type QueryParameter } from "./query.ts";
export {
  functionResolver,
  httpBindingResolver,
  ResolverUnavailableError,
  type DidResolutionResult,
  type DidResolver,
  type HttpBindingResolverOptions,
} from "./resolvers.ts";
export { matchPathHandlers, selectService, type PathMatching } from "./selection.ts";
export { SECTIONS, SPEC_VERSION, STRATEGY_DEFAULT_SERVICE, STRATEGY_RETURN_DID_DOCUMENT } from "./spec.ts";
export { isDid, isDidUrl, parseDidUrl, type ParsedDidUrl } from "./syntax.ts";
export {
  LITERAL_SAFETY,
  STRICT_SAFETY,
  type CatalogueEntry,
  type DereferenceOptions,
  type Dereferenced,
  type DocumentPropertyRule,
  type Failed,
  type Handler,
  type HandlerInput,
  type HandlerResult,
  type IdentifiedResource,
  type Integrity,
  type MetadataRule,
  type MethodRule,
  type NotFetched,
  type Outcome,
  type PromotionPolicy,
  type ResolverSettings,
  type RuleContext,
  type SafetyChecks,
  type StrategyCatalogue,
  type TraceEntry,
} from "./types.ts";
// DID Core 1.0 §7.2, kept apart from the DID Resolution v1.0 API above (decision D29).
export {
  DID_CORE_1_0,
  createDidCore10Dereferencer,
  didCore10Error,
  toDidCore10,
  type DidCore10Dereference,
  type DidCore10DereferenceOptions,
  type DidCore10DereferencingMetadata,
  type DidCore10DereferencingResult,
} from "./did-core-1-0.ts";
