/**
 * DID URL query parameters (DID Resolution v1.0 CRD §3 "DID Parameters").
 *
 * The query is split on "&" and each piece on its first "=". Values are kept
 * as written; "+" is not a space (that is form encoding, not RFC 3986).
 * Parameter names are compared after RFC 3986 §6.2.2 percent-encoding
 * normalization, and are case-sensitive (§3.2.3).
 */

import { normalizePercentEncoding, percentDecode } from "./uri.ts";

export interface QueryParameter {
  /** The name after percent-encoding normalization; used for comparison. */
  name: string;
  /** The name as written in the DID URL. */
  rawName: string;
  /** The value as written in the DID URL (still percent-encoded). */
  rawValue: string;
}

/** The DID parameters defined in §3 "DID Parameters". */
export const SPEC_PARAMETERS = ["service", "serviceType", "relativeRef", "versionId", "versionTime"] as const;

export function parseQuery(query: string | undefined): QueryParameter[] {
  if (!query) return [];
  const parameters: QueryParameter[] = [];
  for (const piece of query.split("&")) {
    if (piece === "") continue;
    const eq = piece.indexOf("=");
    const rawName = eq === -1 ? piece : piece.slice(0, eq);
    const rawValue = eq === -1 ? "" : piece.slice(eq + 1);
    parameters.push({ name: normalizePercentEncoding(rawName), rawName, rawValue });
  }
  return parameters;
}

export function named(parameters: QueryParameter[], name: string): QueryParameter[] {
  return parameters.filter((p) => p.name === name);
}

/** The value percent-decoded once as UTF-8; undefined when malformed. */
export function decodedValue(parameter: QueryParameter): string | undefined {
  return percentDecode(parameter.rawValue);
}
