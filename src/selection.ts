/**
 * Choosing the object a DID URL refers to:
 * - §5.2 "Service Selection Algorithm" (by the `service` parameter);
 * - §5.4 "PathHandler Path Matching Algorithm" (by the DID URL path).
 * DID Resolution v1.0 CRD 2026-11-30.
 */

import { DereferencingErrors, derefError, type DerefError } from "./errors.ts";
import { normalizePercentEncoding } from "./uri.ts";

export type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A property value as a list of maps: a map, or the maps in an array. */
function mapsOf(value: unknown): JsonObject[] {
  if (Array.isArray(value)) return value.filter(isObject);
  return isObject(value) ? [value] : [];
}

/** The `type` of an object as a list (a string or a set of strings). */
export function typesOf(object: JsonObject): string[] {
  const type = object.type;
  if (typeof type === "string") return [type];
  return Array.isArray(type) ? type.filter((t): t is string => typeof t === "string") : [];
}

export type ServiceSelection =
  | { service: JsonObject; foreignId: boolean }
  | { error: DerefError };

/**
 * §5.2: the service whose `id` has a fragment (without "#") that exactly
 * matches the `service` value. Both sides are compared after RFC 3986
 * §6.2.2.1-§6.2.2.2 percent-encoding normalization (decision D14).
 */
export function selectService(document: JsonObject, rawServiceValue: string): ServiceSelection {
  const step = "5.2 Service Selection Algorithm";
  const wanted = normalizePercentEncoding(rawServiceValue);
  const matches = mapsOf(document.service).filter((service) => {
    if (typeof service.id !== "string") return false;
    const hash = service.id.indexOf("#");
    return hash !== -1 && normalizePercentEncoding(service.id.slice(hash + 1)) === wanted;
  });
  if (matches.length === 0) {
    return {
      error: derefError(
        DereferencingErrors.SERVICE_NOT_FOUND,
        step,
        `no service id has the fragment "${rawServiceValue}" (the value is the fragment without "#")`,
      ),
    };
  }
  if (matches.length > 1) {
    return {
      error: derefError(
        DereferencingErrors.MULTIPLE_MATCHING_SERVICES,
        step,
        `${matches.length} services have the fragment "${rawServiceValue}"`,
      ),
    };
  }
  const service = matches[0]!;
  const id = service.id as string;
  const did = typeof document.id === "string" ? document.id : undefined;
  // An absolute id whose DID is not this document's (gap G10): matched by the
  // literal text, and flagged in the trace.
  const foreignId = !id.startsWith("#") && did !== undefined && id.slice(0, id.indexOf("#")) !== did;
  return { service, foreignId };
}

export type PathMatching = "string" | "segment";

/**
 * Does `didUrlPath` begin with `handlerPath`? "string" is the literal reading
 * of §5.4 (decision D6); "segment" requires the match to end at a "/".
 */
export function pathBeginsWith(didUrlPath: string, handlerPath: string, mode: PathMatching): boolean {
  if (!didUrlPath.startsWith(handlerPath)) return false;
  if (mode === "string" || didUrlPath.length === handlerPath.length || handlerPath.endsWith("/")) return true;
  return didUrlPath[handlerPath.length] === "/";
}

export interface PathHandlerMatch {
  object: JsonObject;
  /** The top-level DID document property that contains the object. */
  property: string;
  path: string;
}

export type PathHandlerSelection =
  | { match: PathHandlerMatch }
  | { none: true }
  | { error: DerefError };

/**
 * §5.4: among objects with type PathHandler, the one whose `path` has the
 * longest complete match from the beginning of the DID URL path. Objects are
 * looked for in the members of every top-level property (a map, or the maps
 * in an array), one level deep (gap G13). `normalize` applies RFC 3986
 * percent-encoding normalization to both paths first.
 */
export function matchPathHandlers(
  document: JsonObject,
  didUrlPath: string,
  mode: PathMatching,
  normalize: boolean,
): PathHandlerSelection {
  const step = "5.4 PathHandler Path Matching Algorithm";
  const prepare = (path: string) => (normalize ? normalizePercentEncoding(path) : path);
  const target = prepare(didUrlPath);
  const candidates: Array<PathHandlerMatch & { length: number }> = [];
  for (const [property, value] of Object.entries(document)) {
    for (const object of mapsOf(value)) {
      if (!typesOf(object).includes("PathHandler") || typeof object.path !== "string") continue;
      const path = prepare(object.path);
      if (pathBeginsWith(target, path, mode)) candidates.push({ object, property, path: object.path, length: path.length });
    }
  }
  if (candidates.length === 0) return { none: true };
  const longest = Math.max(...candidates.map((c) => c.length));
  const best = candidates.filter((c) => c.length === longest);
  if (best.length > 1) {
    return {
      error: derefError(
        DereferencingErrors.MULTIPLE_MATCHING_PATH_HANDLERS,
        step,
        `${best.length} PathHandler objects match with the same length (${best.map((b) => String(b.object.id)).join(", ")})`,
      ),
    };
  }
  const { object, property, path } = best[0]!;
  return { match: { object, property, path } };
}
