/**
 * Errors of DID URL dereferencing.
 *
 * DID Resolution v1.0 CRD 2026-11-30:
 * - §5.6 "Dereferencing Errors": the DEREFERENCING_ERROR_* names. The spec
 *   gives them no URLs yet (w3c/did-resolution#405), so none are invented here.
 * - §8 "Errors": INVALID_DID_URL, whose type URL is defined there.
 */

export const INVALID_DID_URL = "INVALID_DID_URL";
export const INVALID_DID_URL_TYPE = "https://www.w3.org/ns/did#INVALID_DID_URL";

export const DereferencingErrors = {
  FAILED: "DEREFERENCING_ERROR_FAILED",
  HANDLER_NOT_FOUND: "DEREFERENCING_ERROR_HANDLER_NOT_FOUND",
  MULTIPLE_DOCUMENT_PROPERTIES: "DEREFERENCING_ERROR_MULTIPLE_DOCUMENT_PROPERTIES",
  MULTIPLE_MATCHING_PATH_HANDLERS: "DEREFERENCING_ERROR_MULTIPLE_MATCHING_PATH_HANDLERS",
  MULTIPLE_METADATA_PROPERTIES: "DEREFERENCING_ERROR_MULTIPLE_METADATA_PROPERTIES",
  MULTIPLE_QUERY_PARAMETERS: "DEREFERENCING_ERROR_MULTIPLE_QUERY_PARAMETERS",
  MULTIPLE_SERVICE_PARAMETERS: "DEREFERENCING_ERROR_MULTIPLE_SERVICE_PARAMETERS",
  MULTIPLE_MATCHING_SERVICES: "DEREFERENCING_ERROR_MULTIPLE_MATCHING_SERVICES",
  NO_SERVICE_ENDPOINTS_SUCCEED: "DEREFERENCING_ERROR_NO_SERVICE_ENDPOINTS_SUCCEED",
  PATH_NORMALIZATION_ERROR: "DEREFERENCING_ERROR_PATH_NORMALIZATION_ERROR",
  PATH_HANDLER_HANDLER_NOT_DEFINED: "DEREFERENCING_ERROR_PATH_HANDLER_HANDLER_NOT_DEFINED",
  RESOLUTION_ERROR: "DEREFERENCING_ERROR_RESOLUTION_ERROR",
  SERVICE_NOT_FOUND: "DEREFERENCING_ERROR_SERVICE_NOT_FOUND",
  SERVICE_PATH_MISMATCH: "DEREFERENCING_ERROR_SERVICE_PATH_MISMATCH",
} as const;

export type DereferencingErrorName =
  | (typeof DereferencingErrors)[keyof typeof DereferencingErrors]
  | typeof INVALID_DID_URL;

/** An error raised while dereferencing, as a value. */
export interface DerefError {
  /** The spec's name: INVALID_DID_URL or a DEREFERENCING_ERROR_* name. */
  name: DereferencingErrorName;
  /** The spec step that raised it, e.g. "5.1.3 Services Step". */
  step: string;
  /** A human-readable explanation. */
  detail?: string;
  /** Only INVALID_DID_URL has a type URL in the spec (§8). */
  type?: string;
  /**
   * True when the error comes from one of this implementation's checks that
   * are stricter than the literal spec text (decision D5), not from the text.
   */
  hardening?: boolean;
  /**
   * Machine-readable detail: for RESOLUTION_ERROR, the error the resolver
   * returned (§5.1.2); for FAILED on a fragment, `{ fragmentNotFound }`; for
   * NO_SERVICE_ENDPOINTS_SUCCEED, `{ attempts }`, one entry per endpoint.
   */
  cause?: unknown;
}

/** Thrown inside the algorithm to end dereferencing with an error (§5.6). */
export class DereferencingFailure extends Error {
  readonly error: DerefError;
  constructor(error: DerefError) {
    super(error.detail ? `${error.name}: ${error.detail}` : error.name);
    this.name = "DereferencingFailure";
    this.error = error;
  }
}

export function derefError(
  name: DereferencingErrorName,
  step: string,
  detail?: string,
  extra?: Pick<DerefError, "hardening" | "cause">,
): DerefError {
  const error: DerefError = { name, step };
  if (detail !== undefined) error.detail = detail;
  if (name === INVALID_DID_URL) error.type = INVALID_DID_URL_TYPE;
  if (extra?.hardening) error.hardening = true;
  if (extra && "cause" in extra && extra.cause !== undefined) error.cause = extra.cause;
  return error;
}

export function fail(
  name: DereferencingErrorName,
  step: string,
  detail?: string,
  extra?: Pick<DerefError, "hardening" | "cause">,
): never {
  throw new DereferencingFailure(derefError(name, step, detail, extra));
}
