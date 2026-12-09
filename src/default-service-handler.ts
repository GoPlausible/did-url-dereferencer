/**
 * §5.3 "Default Service Handler", DID Resolution v1.0 CRD 2026-11-30, with the
 * built-in §5.5 "Return DID Document" handler.
 *
 * Steps: Select Service Endpoint, Determine Resource Path, Normalize Path,
 * Construct Resource URL, Apply Strategy-Independent Parameters (relativeRef),
 * Dereference Resource URL.
 *
 * Where the text is silent, the choices are the owner's decisions of
 * 2026-12-09 (documented in README.md): D4 relativeRef is supported; D5 three
 * checks stricter than the text, on by default and switchable; D6 the path is
 * matched as a string prefix; D7 the pathExtension is appended literally; D9 a
 * map endpoint is a failed attempt made without a request; D10 every endpoint
 * is checked before any request is made.
 */

import { DereferencingErrors, fail } from "./errors.ts";
import { policyFetch } from "./fetch-policy.ts";
import { decodedValue, named } from "./query.ts";
import { pathBeginsWith } from "./selection.ts";
import { SECTIONS } from "./spec.ts";
import type { Handler, HandlerResult, SafetyChecks } from "./types.ts";
import {
  effectivePath,
  isAbsoluteUri,
  isRelativeRef,
  normalizePercentEncoding,
  percentDecodeFully,
  recompose,
  removeDotSegments,
  resolveReference,
  splitUri,
  type UriParts,
} from "./uri.ts";

const STEP = "5.3 Default Service Handler";

type PlannedEndpoint =
  | { kind: "skip"; endpoint: unknown; reason: string }
  | { kind: "ready"; endpoint: string; resourceUrl: string; fetchUrl: string; fragment?: string };

/**
 * Normalize Path check: the normalized path must begin with the endpoint path.
 * The literal text compares the leftmost characters; the D5 checks add a
 * segment boundary (a) and a second check after full percent-decoding (b).
 */
function checkInside(path: string, endpointPath: string, what: string, safety: SafetyChecks): void {
  if (!path.startsWith(endpointPath)) {
    fail(DereferencingErrors.PATH_NORMALIZATION_ERROR, `${STEP}: Normalize Path`, `${what}: normalized path "${path}" is outside the endpoint path "${endpointPath}"`);
  }
  if (safety.segmentBoundary && !pathBeginsWith(path, endpointPath, "segment")) {
    fail(
      DereferencingErrors.PATH_NORMALIZATION_ERROR,
      `${STEP}: Normalize Path`,
      `${what}: normalized path "${path}" leaves the endpoint path "${endpointPath}" at a non-segment boundary (check D5 a, gap G6)`,
      { hardening: true },
    );
  }
  if (safety.decodeBeforeNormalizing) {
    const full = percentDecodeFully(path);
    const fullEndpoint = percentDecodeFully(endpointPath);
    if (full === undefined || fullEndpoint === undefined || /[\u0000-\u001f\u007f]/.test(full)) {
      fail(
        DereferencingErrors.PATH_NORMALIZATION_ERROR,
        `${STEP}: Normalize Path`,
        `${what}: path "${path}" does not percent-decode to clean UTF-8 (check D5 b, gap G7)`,
        { hardening: true },
      );
    }
    const decoded = removeDotSegments(full.replaceAll("\\", "/"));
    const decodedEndpoint = removeDotSegments(fullEndpoint.replaceAll("\\", "/"));
    if (!pathBeginsWith(decoded, decodedEndpoint, safety.segmentBoundary ? "segment" : "string")) {
      fail(
        DereferencingErrors.PATH_NORMALIZATION_ERROR,
        `${STEP}: Normalize Path`,
        `${what}: after full percent-decoding, path "${decoded}" is outside the endpoint path "${decodedEndpoint}" (check D5 b, gap G7)`,
        { hardening: true },
      );
    }
  }
}

export const defaultServiceHandler: Handler = async (input) => {
  const { settings, didUrl, parameters, trace } = input;
  const service = input.object ?? {};
  const safety = settings.safety;
  const prepare = (path: string) => (safety.decodeBeforeNormalizing ? normalizePercentEncoding(path) : path);
  const warnings: string[] = [];
  const processedParameters: string[] = [];

  // Determine Resource Path: the pathExtension.
  if (service.path !== undefined && typeof service.path !== "string") {
    warnings.push(`service ${String(service.id)} has a non-string path; "/" is used`);
  }
  const servicePath = prepare(typeof service.path === "string" ? service.path : "/");
  const didPath = prepare(didUrl.path);
  let pathExtension = "";
  if (didPath !== "") {
    if (!pathBeginsWith(didPath, servicePath, settings.pathMatching)) {
      fail(
        DereferencingErrors.SERVICE_PATH_MISMATCH,
        `${STEP}: Determine Resource Path`,
        `the DID URL path "${didUrl.path}" does not begin with the service path "${servicePath}"`,
      );
    }
    pathExtension = didPath.slice(servicePath.length);
  }
  trace({
    step: `${STEP}: Determine Resource Path`,
    spec: SECTIONS.defaultServiceHandler,
    result: `pathExtension "${pathExtension}"`,
    data: { servicePath, didUrlPath: didUrl.path, selectedBy: input.selectedBy },
  });

  // relativeRef, a strategy-independent parameter (§5.3 note, §10.7).
  let relativeRef: string | undefined;
  const relativeRefs = named(parameters, "relativeRef");
  if (relativeRefs.length > 0 && settings.relativeRef) {
    const value = decodedValue(relativeRefs[0]!) ?? "";
    if (isRelativeRef(value)) {
      relativeRef = value;
      processedParameters.push("relativeRef");
    } else if (safety.sameOrigin) {
      fail(
        DereferencingErrors.PATH_NORMALIZATION_ERROR,
        `${STEP}: Apply Strategy-Independent Parameters`,
        `relativeRef "${value}" is not a relative reference (RFC 3986 §4.2) and could leave the endpoint (check D5 c, gap G23)`,
        { hardening: true },
      );
    } else {
      processedParameters.push("relativeRef");
      warnings.push(`relativeRef "${value}" is not a relative reference (RFC 3986 §4.2) and was ignored`);
    }
  }

  // Select Service Endpoint: every endpoint is planned and checked first (D10).
  const value = service.serviceEndpoint;
  const endpoints: unknown[] = value === undefined ? [] : Array.isArray(value) ? value : [value];
  const planned: PlannedEndpoint[] = endpoints.map((endpoint) => {
    if (typeof endpoint !== "string") {
      return { kind: "skip", endpoint, reason: "a map endpoint cannot be dereferenced by the Default Service Handler (gap G8)" };
    }
    if (!isAbsoluteUri(endpoint)) return { kind: "skip", endpoint, reason: "not an absolute URI" };
    const parts = splitUri(endpoint);
    if (!settings.fetch.allowedSchemes.includes(parts.scheme!.toLowerCase() + ":")) {
      return { kind: "skip", endpoint, reason: `scheme ${parts.scheme}: is not allowed by the fetch policy` };
    }
    if (parts.authority?.includes("@")) return { kind: "skip", endpoint, reason: "URL with user information" };
    try {
      new URL(endpoint);
    } catch {
      return { kind: "skip", endpoint, reason: "not a valid URL" };
    }
    return planEndpoint(endpoint, parts, pathExtension, relativeRef, safety);
  });
  trace({
    step: `${STEP}: Normalize Path and Construct Resource URL`,
    spec: SECTIONS.defaultServiceHandler,
    result: `${planned.filter((p) => p.kind === "ready").length} of ${planned.length} endpoints can be dereferenced`,
    data: { endpoints: planned.map((p) => (p.kind === "ready" ? { endpoint: p.endpoint, resourceUrl: p.resourceUrl } : { endpoint: p.endpoint, skipped: p.reason })) },
  });

  if (planned.length === 0) {
    fail(DereferencingErrors.NO_SERVICE_ENDPOINTS_SUCCEED, `${STEP}: Select Service Endpoint`, `service ${String(service.id)} has no serviceEndpoint`);
  }

  // Random starting point, then every endpoint in turn (§5.3 Select Service Endpoint).
  const n = planned.length;
  const start = Math.min(n - 1, Math.floor(settings.random() * n));
  const order = Array.from({ length: n }, (_, k) => (start + k) % n);

  if (!settings.fetch.enabled) {
    const resourceUrls = order.map((i) => planned[i]!).flatMap((p) => (p.kind === "ready" ? [p.resourceUrl] : []));
    trace({ step: `${STEP}: Dereference Resource URL`, spec: SECTIONS.defaultServiceHandler, result: "not performed: the fetch policy stops before the request", data: { resourceUrls } });
    return { content: undefined, notFetched: { resourceUrls }, processedParameters, warnings };
  }

  const deadline = Date.now() + settings.fetch.totalTimeoutMs;
  const attempts: Array<Record<string, unknown>> = [];
  const limit = Math.min(n, settings.fetch.maxEndpoints);
  let budgetExhausted = false;
  for (let k = 0; k < limit; k++) {
    const p = planned[order[k]!]!;
    if (p.kind === "skip") {
      attempts.push({ endpoint: p.endpoint, failed: p.reason });
      continue;
    }
    const result = await policyFetch(p.fetchUrl, settings.fetch, deadline);
    if (result.ok) {
      attempts.push({ endpoint: p.endpoint, resourceUrl: p.resourceUrl, status: result.status });
      trace({ step: `${STEP}: Dereference Resource URL`, spec: SECTIONS.defaultServiceHandler, result: `HTTP ${result.status} from ${result.finalUrl}`, data: { attempts } });
      const output: HandlerResult = {
        content: result.content,
        contentType: result.contentType,
        resourceUrl: p.resourceUrl,
        finalUrl: result.finalUrl,
        // Nothing in the DID document is checked against the bytes (decision D27).
        integrity: "not-performed",
        body: result.bytes,
        processedParameters,
        warnings,
      };
      if (p.fragment !== undefined) output.fragment = p.fragment;
      return output;
    }
    attempts.push({
      endpoint: p.endpoint,
      resourceUrl: p.resourceUrl,
      failed: result.reason,
      ...(result.status !== undefined ? { status: result.status } : {}),
    });
    if (result.reason === "time budget exhausted") {
      budgetExhausted = true;
      break;
    }
  }
  trace({ step: `${STEP}: Dereference Resource URL`, spec: SECTIONS.defaultServiceHandler, result: "no endpoint succeeded", data: { attempts } });
  if (budgetExhausted || n > limit) {
    fail(
      DereferencingErrors.FAILED,
      `${STEP}: Dereference Resource URL`,
      `implementation limit reached after ${attempts.length} of ${n} endpoints (${budgetExhausted ? "time budget" : `at most ${settings.fetch.maxEndpoints} endpoints`}); ` +
        "NO_SERVICE_ENDPOINTS_SUCCEED is raised only after every endpoint has failed",
    );
  }
  fail(DereferencingErrors.NO_SERVICE_ENDPOINTS_SUCCEED, `${STEP}: Dereference Resource URL`, `all ${n} endpoints failed: ${attempts.map((a) => String(a.failed)).join("; ")}`, {
    cause: { attempts },
  });
};

function planEndpoint(
  endpoint: string,
  parts: UriParts,
  pathExtension: string,
  relativeRef: string | undefined,
  safety: SafetyChecks,
): PlannedEndpoint {
  // Normalize Path.
  let endpointPath = effectivePath(parts);
  if (safety.decodeBeforeNormalizing) endpointPath = removeDotSegments(normalizePercentEncoding(endpointPath));
  const resourcePath = endpointPath + pathExtension; // literal append (D7)
  const normalized = safety.decodeBeforeNormalizing
    ? removeDotSegments(normalizePercentEncoding(resourcePath))
    : removeDotSegments(resourcePath);
  checkInside(normalized, endpointPath, "path", safety);

  // Construct Resource URL: only the path changes.
  let target: UriParts = { ...parts, path: normalized };
  let fragment: string | undefined;

  // Apply Strategy-Independent Parameters: relativeRef against the resource URL (gap G14).
  if (relativeRef !== undefined) {
    const reference = splitUri(relativeRef);
    const resolved = resolveReference(target, reference);
    if (safety.sameOrigin && (resolved.scheme !== target.scheme || resolved.authority !== target.authority)) {
      fail(
        DereferencingErrors.PATH_NORMALIZATION_ERROR,
        `${STEP}: Apply Strategy-Independent Parameters`,
        `relativeRef "${relativeRef}" changes the scheme or authority of ${endpoint} (check D5 c, gap G23)`,
        { hardening: true },
      );
    }
    let path = effectivePath(resolved);
    if (safety.decodeBeforeNormalizing) path = removeDotSegments(normalizePercentEncoding(path));
    checkInside(path, endpointPath, "relativeRef", safety);
    // The resolved reference's fragment is not part of the request; it is
    // reported for §5.1.5, where the DID URL's own fragment wins (gap G26).
    fragment = resolved.fragment;
    target = { ...resolved, path };
    delete target.fragment;
  }

  const resourceUrl = recompose(target);
  const withoutFragment = { ...target };
  delete withoutFragment.fragment;
  const fetchUrl = recompose(withoutFragment);

  // What fetch will send is the WHATWG serialization; check it again (D5).
  if (safety.segmentBoundary || safety.decodeBeforeNormalizing) {
    let sent: URL;
    try {
      sent = new URL(fetchUrl);
    } catch {
      fail(DereferencingErrors.PATH_NORMALIZATION_ERROR, `${STEP}: Construct Resource URL`, `resource URL ${fetchUrl} does not parse`, { hardening: true });
    }
    const sentEndpoint = new URL(endpoint);
    if (sent.origin !== sentEndpoint.origin && safety.sameOrigin) {
      fail(DereferencingErrors.PATH_NORMALIZATION_ERROR, `${STEP}: Construct Resource URL`, `resource URL ${fetchUrl} leaves the origin of ${endpoint} (check D5 c)`, { hardening: true });
    }
    checkInside(sent.pathname, sentEndpoint.pathname, "serialized URL", safety);
  }

  const ready: PlannedEndpoint = { kind: "ready", endpoint, resourceUrl, fetchUrl };
  if (fragment !== undefined) ready.fragment = fragment;
  return ready;
}

/** §5.5 "Return DID Document". */
export const returnDidDocumentHandler: Handler = async ({ resolution }) => {
  const contentType = resolution.didResolutionMetadata.contentType;
  const result: HandlerResult = { content: resolution.didDocument };
  if (typeof contentType === "string") result.contentType = contentType;
  return result;
};
