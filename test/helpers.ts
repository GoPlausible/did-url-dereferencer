/** Test helpers: an offline fetch and fixture DID documents. */

import { functionResolver, type DereferenceOptions, type DidResolutionResult } from "../src/index.ts";

export interface Route {
  status?: number;
  body?: string;
  contentType?: string;
  headers?: Record<string, string>;
}

/**
 * A fetch that answers from a table of URLs and records every request. Like
 * GitHub Pages, it treats repeated slashes in a path as one.
 */
export function mockFetch(routes: Record<string, Route>, log: string[] = []): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    log.push(url);
    const key = url.replace(/^(https?:\/\/[^/]+)(.*)$/, (_m, origin: string, rest: string) => origin + rest.replace(/\/{2,}/g, "/"));
    const route = routes[url] ?? routes[key];
    if (!route) return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
    return new Response(route.body ?? "", {
      status: route.status ?? 200,
      headers: { "content-type": route.contentType ?? "application/json", ...route.headers },
    });
  }) as typeof fetch;
}

export const DID = "did:example:123";

export function document(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    "@context": ["https://www.w3.org/ns/did/v1.1"],
    id: DID,
    verificationMethod: [
      { id: "#key-1", type: "Multikey", controller: DID, publicKeyMultibase: "z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK" },
      { id: `${DID}#key-2`, type: "Multikey", controller: DID, publicKeyMultibase: "z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doL" },
    ],
    ...extra,
  };
}

export function resolved(doc: Record<string, unknown>, metadata: Record<string, unknown> = {}): DidResolutionResult {
  return { didResolutionMetadata: { contentType: "application/did" }, didDocument: doc, didDocumentMetadata: metadata };
}

/** Options with a resolver for did:example that returns `result`. */
export function options(result: DidResolutionResult, extra: Partial<DereferenceOptions> = {}): DereferenceOptions {
  return {
    resolvers: { byMethod: { example: functionResolver(() => result) } },
    random: () => 0,
    ...extra,
  };
}

export const FILES = "https://files.example/data/";
