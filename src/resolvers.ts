/**
 * Resolver adapters: how the dereferencer calls `resolve(did, resolutionOptions)`
 * (DID Resolution v1.0 CRD §4, §5.1.2).
 *
 * - `httpBindingResolver`: a client of the HTTP(S) binding (§9.1, GET), for any
 *   conforming resolver, such as ThisDID.
 * - `functionResolver`: wraps an in-process function (tests, fixtures, a
 *   resolver library running in the same process).
 */

export interface DidResolutionResult {
  didResolutionMetadata: Record<string, unknown>;
  didDocument: Record<string, unknown> | null;
  didDocumentMetadata: Record<string, unknown>;
}

export interface DidResolver {
  /** A label for traces, e.g. the endpoint URL. */
  readonly label: string;
  resolve(did: string, options: Record<string, string>): Promise<DidResolutionResult>;
}

/**
 * The resolver could not be reached or gave no usable answer (network error,
 * timeout, an HTTP error without a resolution result, a malformed body). Only
 * these failures may be retried with another trusted resolver.
 */
export class ResolverUnavailableError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "ResolverUnavailableError";
    if (status !== undefined) this.status = status;
  }
}

export function functionResolver(
  fn: (did: string, options: Record<string, string>) => Promise<DidResolutionResult> | DidResolutionResult,
  label = "in-process resolver",
): DidResolver {
  return {
    label,
    async resolve(did, options) {
      return normalizeResult(await fn(did, options));
    },
  };
}

export interface HttpBindingResolverOptions {
  /** The fetch to use; defaults to the global fetch. */
  fetch?: typeof fetch;
  /** Request timeout in milliseconds (default 10000). */
  timeoutMs?: number;
  /** Largest accepted response body in bytes (default 2 MiB). */
  maxBytes?: number;
}

const JSON_TYPES = new Set([
  "application/did-resolution",
  "application/json",
  "application/ld+json",
  "application/did",
  "application/did+json",
  "application/did+ld+json",
]);

/**
 * A client of the HTTP(S) binding (§9.1, GET).
 *
 * The request URL is the endpoint followed by the DID, URL-encoded. §9.1
 * requires encoding only when options are present; encoding always is allowed
 * and avoids misreading a DID that itself contains percent-encoding (gap G20).
 * Options other than `accept` go into the query string; the full result is
 * asked for with `Accept: application/did-resolution`.
 */
export function httpBindingResolver(endpoint: string, options: HttpBindingResolverOptions = {}): DidResolver {
  const base = endpoint.endsWith("/") ? endpoint : endpoint + "/";
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxBytes = options.maxBytes ?? 2 * 1024 * 1024;
  return {
    label: base,
    async resolve(did, resolutionOptions) {
      const doFetch = options.fetch ?? globalThis.fetch;
      const query = Object.entries(resolutionOptions)
        .filter(([name]) => name !== "accept")
        .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
        .join("&");
      const url = base + encodeURIComponent(did) + (query ? "?" + query : "");
      let response: Response;
      try {
        response = await doFetch(url, {
          method: "GET",
          headers: { accept: "application/did-resolution" },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        throw new ResolverUnavailableError(`request to ${base} failed: ${(error as Error).message}`);
      }
      const mediaType = (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
      const text = await readText(response, maxBytes);
      let body: unknown;
      if (text !== undefined && (JSON_TYPES.has(mediaType) || mediaType.endsWith("+json"))) {
        try {
          body = JSON.parse(text);
        } catch {
          body = undefined;
        }
      }
      if (isObject(body) && ("didResolutionMetadata" in body || "didDocument" in body)) {
        return normalizeResult(body);
      }
      if (isObject(body) && response.ok && typeof body.id === "string") {
        // A bare DID document, although the full result was asked for.
        return { didResolutionMetadata: { contentType: mediaType }, didDocument: body, didDocumentMetadata: {} };
      }
      throw new ResolverUnavailableError(
        `${base} answered HTTP ${response.status} without a DID resolution result`,
        response.status,
      );
    },
  };
}

async function readText(response: Response, maxBytes: number): Promise<string | undefined> {
  if (!response.body) return "";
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
  return new TextDecoder().decode(all);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeResult(value: unknown): DidResolutionResult {
  const result = isObject(value) ? value : {};
  return {
    didResolutionMetadata: isObject(result.didResolutionMetadata) ? result.didResolutionMetadata : {},
    didDocument: isObject(result.didDocument) ? result.didDocument : null,
    didDocumentMetadata: isObject(result.didDocumentMetadata) ? result.didDocumentMetadata : {},
  };
}
