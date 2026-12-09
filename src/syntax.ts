/**
 * DID and DID URL syntax, from Decentralized Identifiers (DIDs) v1.1
 * (https://www.w3.org/TR/2026/CR-did-1.1-20260305/):
 *
 *   §3.1  did                = "did:" method-name ":" method-specific-id
 *         method-name        = 1*method-char
 *         method-char        = %x61-7A / DIGIT
 *         method-specific-id = *( *idchar ":" ) 1*idchar
 *         idchar             = ALPHA / DIGIT / "." / "-" / "_" / pct-encoded
 *   §3.2  did-url            = did path-abempty [ "?" query ] [ "#" fragment ]
 *
 * path-abempty, query and fragment are RFC 3986's.
 */

const PCT = "%[0-9A-Fa-f]{2}";
const IDCHAR = `(?:[A-Za-z0-9._\\-]|${PCT})`;
const PCHAR = `(?:[A-Za-z0-9\\-._~!$&'()*+,;=:@]|${PCT})`;
const DID = `did:([a-z0-9]+):((?:${IDCHAR}*:)*${IDCHAR}+)`;

const DID_ONLY = new RegExp(`^${DID}$`);
const DID_URL = new RegExp(
  `^(${DID})((?:/${PCHAR}*)*)(?:\\?((?:${PCHAR}|[/?])*))?(?:#((?:${PCHAR}|[/?])*))?$`,
);

export interface ParsedDidUrl {
  /** The DID URL exactly as given. */
  didUrl: string;
  /** The DID: "did:" method-name ":" method-specific-id. */
  did: string;
  method: string;
  methodSpecificId: string;
  /** path-abempty: "" or a path that starts with "/". */
  path: string;
  /** The query without "?"; undefined when the DID URL has no "?". */
  query?: string;
  /** The fragment without "#"; undefined when the DID URL has no "#". */
  fragment?: string;
}

/** Parses a DID URL per DID 1.1 §3.2; undefined when it does not conform. */
export function parseDidUrl(input: string): ParsedDidUrl | undefined {
  const m = DID_URL.exec(input);
  if (!m) return undefined;
  const parsed: ParsedDidUrl = {
    didUrl: input,
    did: m[1]!,
    method: m[2]!,
    methodSpecificId: m[3]!,
    path: m[4] ?? "",
  };
  if (m[5] !== undefined) parsed.query = m[5];
  if (m[6] !== undefined) parsed.fragment = m[6];
  return parsed;
}

/** True when the input conforms to the `did` rule (DID 1.1 §3.1). */
export function isDid(input: string): boolean {
  return DID_ONLY.test(input);
}

/** True when the input conforms to the `did-url` rule (DID 1.1 §3.2). */
export function isDidUrl(input: string): boolean {
  return DID_URL.test(input);
}
