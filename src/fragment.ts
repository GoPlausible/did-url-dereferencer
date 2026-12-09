/**
 * Applying a fragment to a returned DID document (DID Resolution v1.0 CRD
 * §5.1.5 "Use the Handler Result").
 *
 * What a fragment means depends on the media type. For a DID document
 * (`application/did`, DID 1.1 §E.1; `application/did+json` and
 * `application/did+ld+json`, DID Core 1.0 §E.1 and §E.2) the fragment selects
 * the map whose `id` is the fragment, absolute or relative. The algorithm is
 * CID 1.0 §3.4 "Fragment Resolution", which DID 1.1 §E.1 names.
 */

const DID_DOCUMENT_TYPES = new Set(["application/did", "application/did+json", "application/did+ld+json"]);

export function isDidDocumentMediaType(contentType: string | undefined): boolean {
  if (!contentType) return false;
  return DID_DOCUMENT_TYPES.has(contentType.split(";")[0]!.trim().toLowerCase());
}

/**
 * DID 1.1 §6.3.1 "Media Type Precision": a JSON payload tagged with a less
 * precise type is a DID document if its first @context is the DID v1.1
 * context and its top-level id is a DID.
 */
export function looksLikeDidDocument(content: unknown, isDid: (value: string) => boolean): boolean {
  if (typeof content !== "object" || content === null || Array.isArray(content)) return false;
  const record = content as Record<string, unknown>;
  const context = record["@context"];
  const first = Array.isArray(context) ? context[0] : context;
  return first === "https://www.w3.org/ns/did/v1.1" && typeof record.id === "string" && isDid(record.id);
}

/**
 * CID 1.0 §3.4 "Fragment Resolution". `fragment` is the DID URL's fragment
 * without "#". Returns the first map, depth-first in document order, whose id
 * equals `document.id + "#" + fragment` or `"#" + fragment`; null otherwise.
 */
export function resolveFragment(document: Record<string, unknown>, fragment: string): Record<string, unknown> | null {
  const fragmentIdentifier = "#" + fragment;
  const fullyQualified = typeof document.id === "string" ? document.id + fragmentIdentifier : undefined;
  const visit = (value: unknown): Record<string, unknown> | null => {
    if (Array.isArray(value)) {
      for (const item of value) {
        const found = visit(item);
        if (found) return found;
      }
      return null;
    }
    if (typeof value !== "object" || value === null) return null;
    const map = value as Record<string, unknown>;
    if (map.id === fragmentIdentifier || (fullyQualified !== undefined && map.id === fullyQualified)) return map;
    for (const child of Object.values(map)) {
      const found = visit(child);
      if (found) return found;
    }
    return null;
  };
  return visit(document);
}
