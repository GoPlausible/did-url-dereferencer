/**
 * How the Default Service Handler dereferences a resource URL (DID Resolution
 * v1.0 CRD §5.3 "Dereference Resource URL"), with the limits a client that
 * fetches URLs chosen by a DID controller needs (plan §10, decision D10).
 *
 * Destinations: a literal IP address must be globally reachable unicast.
 * IPv4 follows the IANA IPv4 Special-Purpose Address Registry (blocks marked
 * "Globally Reachable: False", plus multicast 224.0.0.0/4 and the deprecated
 * 6to4 relay block). IPv6 allows only global unicast 2000::/3, minus the
 * special-purpose blocks inside it that are not globally reachable. Host names
 * reserved for local use are refused. What a name resolves to is checked by
 * `checkDestination`, which the caller provides (the CLI resolves names with
 * DNS; a browser or Workers runtime applies its own network policy).
 */

export interface FetchPolicy {
  /** false stops before the GET and reports the resource URLs instead. */
  enabled: boolean;
  /** Allowed URL schemes, with ":" (default ["https:"]). */
  allowedSchemes: string[];
  /** Allow non-public literal addresses and local names (development only). */
  allowPrivateHosts: boolean;
  /** Extra destination check; throw to refuse (e.g. a DNS check). */
  checkDestination?: (url: URL) => Promise<void>;
  /** Timeout for one endpoint, in milliseconds (default 8000). */
  timeoutMs: number;
  /** Time budget for all endpoints of one dereference (default 20000). */
  totalTimeoutMs: number;
  /** Largest accepted response body, in bytes (default 1 MiB). */
  maxBytes: number;
  /** Redirects followed per endpoint (default 3). */
  maxRedirects: number;
  /**
   * "manual" (default) follows redirects here so that every hop is checked.
   * Browsers cannot read redirect targets, so they need "follow": the browser
   * follows redirects under its own rules, and the final URL is checked here.
   */
  redirectMode: "manual" | "follow";
  /** Endpoints tried per dereference (default 16). */
  maxEndpoints: number;
  /** Extra RequestInit fields, e.g. credentials: "omit" in a browser. */
  requestInit?: RequestInit;
  /** The fetch to use; defaults to the global fetch. */
  fetch?: typeof fetch;
}

export const DEFAULT_FETCH_POLICY: FetchPolicy = {
  enabled: true,
  allowedSchemes: ["https:"],
  allowPrivateHosts: false,
  timeoutMs: 8_000,
  totalTimeoutMs: 20_000,
  maxBytes: 1024 * 1024,
  maxRedirects: 3,
  redirectMode: "manual",
  maxEndpoints: 16,
};

// IPv4 blocks that are not globally reachable (IANA registry), as [network, prefix].
const IPV4_NON_PUBLIC: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 29],
  ["192.0.0.8", 32],
  ["192.0.0.170", 32],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

// IPv6 blocks inside 2000::/3 that are not globally reachable (IANA registry).
// 2001::/23 is refused as a whole, which also covers Teredo (2001::/32).
const IPV6_NON_PUBLIC: Array<[string, number]> = [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
];

function ipv4ToInt(address: string): number | undefined {
  const parts = address.split(".");
  if (parts.length !== 4) return undefined;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return undefined;
    const n = Number(part);
    if (n > 255) return undefined;
    value = value * 256 + n;
  }
  return value;
}

function ipv6ToBigInt(address: string): bigint | undefined {
  let text = address;
  // An embedded IPv4 tail (e.g. ::ffff:1.2.3.4).
  const v4 = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (v4) {
    const n = ipv4ToInt(v4[1]!);
    if (n === undefined) return undefined;
    text = text.slice(0, -v4[1]!.length) + ((n >>> 16) & 0xffff).toString(16) + ":" + (n & 0xffff).toString(16);
  }
  const halves = text.split("::");
  if (halves.length > 2) return undefined;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? head.length !== 8 : missing < 1) return undefined;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  let value = 0n;
  for (const group of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return undefined;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  return value;
}

function inV4(address: number, [network, prefix]: [string, number]): boolean {
  const base = ipv4ToInt(network)!;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return ((address & mask) >>> 0) === ((base & mask) >>> 0);
}

function inV6(address: bigint, [network, prefix]: [string, number]): boolean {
  const base = ipv6ToBigInt(network)!;
  const shift = BigInt(128 - prefix);
  return address >> shift === base >> shift;
}

const LOCAL_NAMES = /(^|\.)(localhost|local|internal|home\.arpa)\.?$/i;

export type HostClass = "public-address" | "non-public-address" | "local-name" | "name";

/** Classifies a WHATWG URL hostname (IPv6 in brackets, IPv4 canonical). */
export function classifyHost(hostname: string): HostClass {
  if (hostname.startsWith("[") && hostname.endsWith("]")) {
    const value = ipv6ToBigInt(hostname.slice(1, -1));
    if (value === undefined) return "non-public-address";
    const globalUnicast = value >> 125n === 1n; // 2000::/3
    if (!globalUnicast || IPV6_NON_PUBLIC.some((block) => inV6(value, block))) return "non-public-address";
    return "public-address";
  }
  const v4 = ipv4ToInt(hostname);
  if (v4 !== undefined) {
    return IPV4_NON_PUBLIC.some((block) => inV4(v4, block)) ? "non-public-address" : "public-address";
  }
  if (hostname === "" || LOCAL_NAMES.test(hostname)) return "local-name";
  return "name";
}

export type FetchResult =
  | {
      ok: true;
      url: string;
      finalUrl: string;
      status: number;
      contentType: string;
      content: unknown;
      /** The response body as received. */
      bytes: Uint8Array;
    }
  | { ok: false; url: string; reason: string; status?: number };

/** GETs one resource URL under the policy. Never throws. */
export async function policyFetch(url: string, policy: FetchPolicy, deadline: number): Promise<FetchResult> {
  const doFetch = policy.fetch ?? globalThis.fetch;
  let current = url;
  for (let hop = 0; ; hop++) {
    let parsed: URL;
    try {
      parsed = new URL(current);
    } catch {
      return { ok: false, url, reason: `not a valid URL: ${current}` };
    }
    const refusal = await refuseDestination(parsed, policy);
    if (refusal) return { ok: false, url, reason: refusal };
    const remaining = deadline - Date.now();
    if (remaining <= 0) return { ok: false, url, reason: "time budget exhausted" };
    let response: Response;
    try {
      response = await doFetch(parsed.href, {
        ...policy.requestInit,
        method: "GET",
        redirect: policy.redirectMode,
        headers: { accept: "*/*" },
        signal: AbortSignal.timeout(Math.min(policy.timeoutMs, remaining)),
      });
    } catch (error) {
      return { ok: false, url, reason: `request failed: ${(error as Error).message}` };
    }
    if (policy.redirectMode === "manual" && response.type === "opaqueredirect") {
      // A browser answers a "manual" redirect with an opaque response (status
      // 0) and hides its target, so the per-hop check cannot run.
      return {
        ok: false,
        url,
        reason: 'redirect not readable in this runtime (a browser hides redirect targets): set fetch.redirectMode to "follow"',
      };
    }
    if (policy.redirectMode === "manual" && [301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get("location");
      if (!location) return { ok: false, url, status: response.status, reason: "redirect without Location" };
      if (hop >= policy.maxRedirects) return { ok: false, url, status: response.status, reason: "too many redirects" };
      current = new URL(location, parsed).href;
      continue;
    }
    if (policy.redirectMode === "follow" && response.url && response.url !== parsed.href) {
      // The runtime followed redirects itself; the intermediate hops are not
      // visible, but the final URL is checked like any other destination.
      let finalUrl: URL | undefined;
      try {
        finalUrl = new URL(response.url);
      } catch {
        finalUrl = undefined;
      }
      const finalRefusal = finalUrl ? await refuseDestination(finalUrl, policy) : `not a valid URL: ${response.url}`;
      if (finalRefusal) {
        await response.body?.cancel();
        return { ok: false, url, status: response.status, reason: `redirected to ${response.url}: ${finalRefusal}` };
      }
    }
    if (response.status < 200 || response.status > 299) {
      await response.body?.cancel();
      return { ok: false, url, status: response.status, reason: `HTTP ${response.status}` };
    }
    const bytes = await readCapped(response, policy.maxBytes);
    if (!bytes) return { ok: false, url, status: response.status, reason: `body larger than ${policy.maxBytes} bytes` };
    const contentType = response.headers.get("content-type") ?? "";
    return {
      ok: true,
      url,
      finalUrl: response.url || parsed.href,
      status: response.status,
      contentType,
      content: decodeBody(bytes, contentType),
      bytes,
    };
  }
}

async function refuseDestination(url: URL, policy: FetchPolicy): Promise<string | undefined> {
  if (!policy.allowedSchemes.includes(url.protocol)) return `scheme ${url.protocol} not allowed`;
  if (url.username || url.password) return "URL with user information";
  if (!policy.allowPrivateHosts) {
    const kind = classifyHost(url.hostname);
    if (kind === "non-public-address") return `non-public address ${url.hostname}`;
    if (kind === "local-name") return `local host name ${url.hostname}`;
  }
  if (policy.checkDestination) {
    try {
      await policy.checkDestination(url);
    } catch (error) {
      return `destination refused: ${(error as Error).message}`;
    }
  }
  return undefined;
}

async function readCapped(response: Response, maxBytes: number): Promise<Uint8Array | undefined> {
  if (!response.body) return new Uint8Array();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return all;
}

/** JSON is parsed, text is decoded as UTF-8, anything else stays bytes. */
export function decodeBody(bytes: Uint8Array, contentType: string): unknown {
  const mediaType = contentType.split(";")[0]!.trim().toLowerCase();
  const isJson = mediaType === "application/json" || mediaType.endsWith("+json");
  const isText = isJson || mediaType.startsWith("text/") || mediaType.endsWith("+xml") || mediaType === "application/xml";
  if (!isText) return bytes;
  const text = new TextDecoder().decode(bytes);
  if (isJson) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}
