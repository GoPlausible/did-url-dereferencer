/**
 * The specification this implementation follows, and links to the sections
 * each step implements. Trace entries carry these links.
 */

export const SPEC_VERSION =
  "DID Resolution v1.0, W3C Candidate Recommendation Draft 2026-11-30 (editor's draft commit 71af474)";

export const CRD = "https://www.w3.org/TR/2026/CRD-did-resolution-1.0-20261130/";

export const SECTIONS = {
  parameters: `${CRD}#did-parameters`,
  datetime: `${CRD}#datetime`,
  duplicates: `${CRD}#duplicate-parameter-handling`,
  dereferencing: `${CRD}#dereferencing`,
  prepare: `${CRD}#prepare-for-resolution`,
  resolve: `${CRD}#resolve-the-did`,
  determine: `${CRD}#determine-handling-strategy`,
  servicesStep: `${CRD}#services-step`,
  pathHandlersStep: `${CRD}#pathhandlers-step`,
  documentPropertiesStep: `${CRD}#document-properties-step`,
  methodSpecificStep: `${CRD}#method-specific-step`,
  queryParametersStep: `${CRD}#query-parameters-step`,
  metadataStep: `${CRD}#metadata-step`,
  defaultDidDocumentStep: `${CRD}#default-did-document-step`,
  invoke: `${CRD}#invoke-the-handler`,
  use: `${CRD}#use-the-handler-result`,
  serviceSelection: `${CRD}#service-selection-algorithm`,
  defaultServiceHandler: `${CRD}#default-service-handler`,
  pathHandlerMatching: `${CRD}#pathHandler-path-matching-algorithm`,
  returnDidDocument: `${CRD}#return-did-document-dereferencing-algorithm`,
  errors: `${CRD}#dereferencing-errors`,
  pathTraversal: `${CRD}#path-traversal`,
  httpBinding: `${CRD}#bindings-https`,
  cidFragmentResolution: "https://www.w3.org/TR/2025/REC-cid-1.0-20250515/#fragment-resolution",
  didUrlSyntax: "https://www.w3.org/TR/2026/CR-did-1.1-20260305/#did-url-syntax",
} as const;

/** The two strategies the CRD itself defines. */
export const STRATEGY_DEFAULT_SERVICE = "default-service";
export const STRATEGY_RETURN_DID_DOCUMENT = "return-did-document";
