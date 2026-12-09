/**
 * URI utilities, implemented from RFC 3986 (https://www.rfc-editor.org/rfc/rfc3986.html):
 * - Appendix B: splitting a URI reference into its components;
 * - §3 and §4.2: validating an absolute URI and a relative reference;
 * - §5.2.2-§5.2.4: reference resolution and remove_dot_segments;
 * - §5.3: component recomposition;
 * - §6.2.2.1-§6.2.2.2: percent-encoding normalization;
 * - §6.2.3: scheme-based normalization of an empty http(s) path.
 */

export interface UriParts {
  scheme?: string;
  authority?: string;
  path: string;
  query?: string;
  fragment?: string;
}

// RFC 3986 Appendix B.
const SPLIT = /^(?:([^:/?#]+):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/s;

/** Splits any string into URI components (RFC 3986 Appendix B). Never fails. */
export function splitUri(reference: string): UriParts {
  const m = SPLIT.exec(reference)!;
  const parts: UriParts = { path: m[3] ?? "" };
  if (m[1] !== undefined) parts.scheme = m[1];
  if (m[2] !== undefined) parts.authority = m[2];
  if (m[4] !== undefined) parts.query = m[4];
  if (m[5] !== undefined) parts.fragment = m[5];
  return parts;
}

// ABNF building blocks (RFC 3986 §2 and §3).
const UNRESERVED = "A-Za-z0-9\\-._~";
const SUB_DELIMS = "!$&'()*+,;=";
const PCT = "%[0-9A-Fa-f]{2}";
const PCHAR = `(?:[${UNRESERVED}${SUB_DELIMS}:@]|${PCT})`;
const SEGMENT = `${PCHAR}*`;
const SEGMENT_NZ = `${PCHAR}+`;
const SEGMENT_NZ_NC = `(?:[${UNRESERVED}${SUB_DELIMS}@]|${PCT})+`;
const PATH_ABEMPTY = `(?:/${SEGMENT})*`;
const PATH_ABSOLUTE = `/(?:${SEGMENT_NZ}(?:/${SEGMENT})*)?`;
const PATH_NOSCHEME = `${SEGMENT_NZ_NC}(?:/${SEGMENT})*`;
const PATH_ROOTLESS = `${SEGMENT_NZ}(?:/${SEGMENT})*`;
const QUERY_OR_FRAGMENT = `(?:${PCHAR}|[/?])*`;
const USERINFO = `(?:[${UNRESERVED}${SUB_DELIMS}:]|${PCT})*`;
// IP-literal is checked loosely here; endpoint URLs are also parsed by the
// WHATWG URL parser before use, which rejects malformed IPv6 literals.
const IP_LITERAL = `\\[(?:[0-9A-Fa-f:.]+|v[0-9A-Fa-f]+\\.[${UNRESERVED}${SUB_DELIMS}:]+)\\]`;
const REG_NAME = `(?:[${UNRESERVED}${SUB_DELIMS}]|${PCT})*`;
const AUTHORITY = `(?:${USERINFO}@)?(?:${IP_LITERAL}|${REG_NAME})(?::[0-9]*)?`;
const SCHEME = "[A-Za-z][A-Za-z0-9+.\\-]*";

const ABSOLUTE_URI = new RegExp(
  `^${SCHEME}:(?://${AUTHORITY}${PATH_ABEMPTY}|${PATH_ABSOLUTE}|${PATH_ROOTLESS}|)` +
    `(?:\\?${QUERY_OR_FRAGMENT})?(?:#${QUERY_OR_FRAGMENT})?$`,
);
const RELATIVE_REF = new RegExp(
  `^(?://${AUTHORITY}${PATH_ABEMPTY}|${PATH_ABSOLUTE}|${PATH_NOSCHEME}|)` +
    `(?:\\?${QUERY_OR_FRAGMENT})?(?:#${QUERY_OR_FRAGMENT})?$`,
);

/** True for a URI per RFC 3986 §3 (`URI = scheme ":" hier-part …`). */
export function isAbsoluteUri(value: string): boolean {
  return ABSOLUTE_URI.test(value);
}

/** True for a relative reference per RFC 3986 §4.2. */
export function isRelativeRef(value: string): boolean {
  return RELATIVE_REF.test(value);
}

/** remove_dot_segments, RFC 3986 §5.2.4, step by step. */
export function removeDotSegments(path: string): string {
  let input = path;
  let output = "";
  while (input.length > 0) {
    if (input.startsWith("../")) {
      input = input.slice(3); // A
    } else if (input.startsWith("./")) {
      input = input.slice(2); // A
    } else if (input.startsWith("/./")) {
      input = "/" + input.slice(3); // B
    } else if (input === "/.") {
      input = "/"; // B
    } else if (input.startsWith("/../")) {
      input = "/" + input.slice(4); // C
      output = output.slice(0, Math.max(0, output.lastIndexOf("/")));
    } else if (input === "/..") {
      input = "/"; // C
      output = output.slice(0, Math.max(0, output.lastIndexOf("/")));
    } else if (input === "." || input === "..") {
      input = ""; // D
    } else {
      // E: move the first path segment, with its leading "/" if any.
      const start = input.startsWith("/") ? 1 : 0;
      const next = input.indexOf("/", start);
      const end = next === -1 ? input.length : next;
      output += input.slice(0, end);
      input = input.slice(end);
    }
  }
  return output;
}

/** merge, RFC 3986 §5.2.3. */
function merge(base: UriParts, referencePath: string): string {
  if (base.authority !== undefined && base.path === "") return "/" + referencePath;
  const slash = base.path.lastIndexOf("/");
  return slash === -1 ? referencePath : base.path.slice(0, slash + 1) + referencePath;
}

/** Reference resolution, RFC 3986 §5.2.2 (strict parser). */
export function resolveReference(base: UriParts, reference: UriParts): UriParts {
  const target: UriParts = { path: "" };
  if (reference.scheme !== undefined) {
    target.scheme = reference.scheme;
    if (reference.authority !== undefined) target.authority = reference.authority;
    target.path = removeDotSegments(reference.path);
    if (reference.query !== undefined) target.query = reference.query;
  } else {
    if (reference.authority !== undefined) {
      target.authority = reference.authority;
      target.path = removeDotSegments(reference.path);
      if (reference.query !== undefined) target.query = reference.query;
    } else {
      if (reference.path === "") {
        target.path = base.path;
        if (reference.query !== undefined) target.query = reference.query;
        else if (base.query !== undefined) target.query = base.query;
      } else {
        target.path = reference.path.startsWith("/")
          ? removeDotSegments(reference.path)
          : removeDotSegments(merge(base, reference.path));
        if (reference.query !== undefined) target.query = reference.query;
      }
      if (base.authority !== undefined) target.authority = base.authority;
    }
    if (base.scheme !== undefined) target.scheme = base.scheme;
  }
  if (reference.fragment !== undefined) target.fragment = reference.fragment;
  return target;
}

/** Component recomposition, RFC 3986 §5.3. */
export function recompose(parts: UriParts): string {
  let result = "";
  if (parts.scheme !== undefined) result += parts.scheme + ":";
  if (parts.authority !== undefined) result += "//" + parts.authority;
  result += parts.path;
  if (parts.query !== undefined) result += "?" + parts.query;
  if (parts.fragment !== undefined) result += "#" + parts.fragment;
  return result;
}

const UNRESERVED_CHAR = /^[A-Za-z0-9\-._~]$/;

/**
 * Percent-encoding normalization, RFC 3986 §6.2.2.1 and §6.2.2.2: hex digits
 * of every percent-encoded octet in uppercase, and octets that encode an
 * unreserved character decoded. Equivalent strings stay equivalent.
 */
export function normalizePercentEncoding(value: string): string {
  return value.replace(/%([0-9A-Fa-f]{2})/g, (_match, hex: string) => {
    const char = String.fromCharCode(parseInt(hex, 16));
    return UNRESERVED_CHAR.test(char) ? char : "%" + hex.toUpperCase();
  });
}

/**
 * Percent-decodes once and reads the octets as UTF-8. Returns undefined for
 * malformed UTF-8. Does not treat "+" as a space: that is form encoding, not
 * RFC 3986.
 */
export function percentDecode(value: string): string | undefined {
  if (!value.includes("%")) return value;
  const encoder = new TextEncoder();
  const bytes: number[] = [];
  let i = 0;
  while (i < value.length) {
    if (value[i] === "%" && /^[0-9A-Fa-f]{2}$/.test(value.slice(i + 1, i + 3))) {
      bytes.push(parseInt(value.slice(i + 1, i + 3), 16));
      i += 3;
      continue;
    }
    const char = String.fromCodePoint(value.codePointAt(i)!);
    for (const b of encoder.encode(char)) bytes.push(b);
    i += char.length;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
  } catch {
    return undefined;
  }
}

/**
 * Decodes repeatedly until the value no longer changes (§10.7 "full
 * percent-decoding"). Returns undefined for malformed UTF-8, or when the value
 * is still changing after `maxRounds` rounds.
 */
export function percentDecodeFully(value: string, maxRounds = 3): string | undefined {
  let current = value;
  for (let round = 0; round <= maxRounds; round++) {
    const next = percentDecode(current);
    if (next === undefined) return undefined;
    if (next === current) return current;
    current = next;
  }
  return undefined;
}

/**
 * The path of an http(s) URI with an empty path is "/" (RFC 3986 §6.2.3).
 */
export function effectivePath(parts: UriParts): string {
  const scheme = parts.scheme?.toLowerCase();
  if (parts.path === "" && parts.authority !== undefined && (scheme === "http" || scheme === "https")) {
    return "/";
  }
  return parts.path;
}
