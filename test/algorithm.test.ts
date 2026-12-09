// §5.1.1-§5.1.5 and §5.1.3's seven steps, end to end, offline.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DereferencingErrors as E,
  INVALID_DID_URL,
  INVALID_DID_URL_TYPE,
  ResolverUnavailableError,
  dereference,
  functionResolver,
  type Handler,
} from "../src/index.ts";
import { DID, FILES, document, mockFetch, options, resolved } from "./helpers.ts";

const echo = (name: string): Handler => async ({ object, strategy }) => ({ content: { handler: name, strategy, id: object?.id } });
const files = { id: "#files", type: "FileService", serviceEndpoint: FILES };
const fetchFiles = mockFetch({ [FILES]: { body: "index", contentType: "text/plain" } });

describe("5.1.1 Prepare for Resolution", () => {
  it("INVALID_DID_URL, with its §8 type URL, for input that is not a DID URL", async () => {
    const outcome = await dereference("did:TEST:deref", options(resolved(document())));
    assert.equal(outcome.status, "failed");
    if (outcome.status !== "failed") return;
    assert.equal(outcome.error.name, INVALID_DID_URL);
    assert.equal(outcome.error.type, INVALID_DID_URL_TYPE);
  });
  it("a duplicated §3 parameter other than service is INVALID_DID_URL (decision D11)", async () => {
    const outcome = await dereference(`${DID}?versionId=1&versionId=2`, options(resolved(document())));
    assert.equal(outcome.status === "failed" && outcome.error.name, INVALID_DID_URL);
  });
  it("promotes nothing by default, and reports that nothing was promoted (decision D13)", async () => {
    let seen: Record<string, string> | undefined;
    const resolver = functionResolver((_did, opts) => ((seen = opts), resolved(document())));
    const outcome = await dereference(`${DID}?versionTime=2021-05-10T17%3A00%3A00Z`, { resolvers: { fallback: resolver } });
    assert.deepEqual(seen, {});
    assert.deepEqual(outcome.promoted, []);
    assert.match(outcome.warnings.join("\n"), /"versionTime" was not promoted to a resolution option/);
  });
  it("promotes the parameters the caller lists, decoded, and reports them (decision D13)", async () => {
    let seen: Record<string, string> = {};
    const resolver = functionResolver((_did, opts) => ((seen = opts), resolved(document())));
    const outcome = await dereference(`${DID}?versionTime=2021-05-10T17%3A00%3A00Z&foo=bar`, {
      resolvers: { fallback: resolver },
      promote: { parameters: ["versionId", "versionTime"] },
    });
    assert.deepEqual(seen, { versionTime: "2021-05-10T17:00:00Z" });
    assert.deepEqual(outcome.promoted, ["versionTime"]);
    assert.ok(!/"versionTime"/.test(outcome.warnings.join("\n")));
  });
  it("promotes method-specific parameters only when configured for that method", async () => {
    let seen: Record<string, string> = {};
    const resolver = functionResolver((_did, opts) => ((seen = opts), resolved(document())));
    await dereference(`${DID}?versionNumber=3`, { resolvers: { fallback: resolver }, promote: { byMethod: { example: ["versionNumber"] } } });
    assert.deepEqual(seen, { versionNumber: "3" });
  });
  it("a promoted value that is not valid UTF-8 is INVALID_DID_URL (§3)", async () => {
    const outcome = await dereference(`${DID}?versionId=%C0%AE`, options(resolved(document()), { promote: { parameters: ["versionId"] } }));
    assert.equal(outcome.status === "failed" && outcome.error.name, INVALID_DID_URL);
  });
  it("no trusted resolver for the method: RESOLUTION_ERROR caused by METHOD_NOT_SUPPORTED", async () => {
    const outcome = await dereference("did:other:1", options(resolved(document())));
    assert.equal(outcome.status, "failed");
    if (outcome.status !== "failed") return;
    assert.equal(outcome.error.name, E.RESOLUTION_ERROR);
    assert.equal((outcome.error.cause as { type: string }).type, "https://www.w3.org/ns/did#METHOD_NOT_SUPPORTED");
  });
});

describe("5.1.2 Resolve the DID", () => {
  it("a resolver error ends with RESOLUTION_ERROR that includes it", async () => {
    const error = { type: "https://www.w3.org/ns/did#NOT_FOUND", title: "DID not found" };
    const outcome = await dereference(DID, options({ didResolutionMetadata: { error }, didDocument: null, didDocumentMetadata: {} }));
    assert.equal(outcome.status === "failed" && outcome.error.name, E.RESOLUTION_ERROR);
    assert.deepEqual(outcome.status === "failed" && outcome.error.cause, error);
  });
  it("a deactivated DID ends with RESOLUTION_ERROR (decision D12)", async () => {
    const outcome = await dereference(DID, options({ didResolutionMetadata: {}, didDocument: null, didDocumentMetadata: { deactivated: true } }));
    assert.equal(outcome.status === "failed" && outcome.error.name, E.RESOLUTION_ERROR);
  });
  it("an unreachable resolver: the next trusted one only when retries are allowed", async () => {
    const down = functionResolver(() => {
      throw new ResolverUnavailableError("down");
    }, "down");
    const up = functionResolver(() => resolved(document()), "up");
    const noRetry = await dereference(DID, { resolvers: { fallback: [down, up] } });
    assert.equal(noRetry.status === "failed" && noRetry.error.name, E.RESOLUTION_ERROR);
    const retry = await dereference(DID, { resolvers: { fallback: [down, up] }, retryOnUnavailableResolver: true });
    assert.equal(retry.status, "dereferenced");
  });
});

describe("5.1.3 Services Step", () => {
  it("the value is the fragment without '#' (§3, §5.2; PR #410)", async () => {
    const ok = await dereference(`${DID}?service=files`, options(resolved(document({ service: [files] })), { fetch: { fetch: fetchFiles } }));
    assert.equal(ok.status === "dereferenced" && ok.content, "index");
    const hashed = await dereference(`${DID}?service=%23files`, options(resolved(document({ service: [files] }))));
    assert.equal(hashed.status, "dereferenced");
    if (hashed.status !== "dereferenced") return;
    assert.equal(hashed.strategy, "return-did-document");
    assert.deepEqual(hashed.errors.map((e) => e.name), [E.SERVICE_NOT_FOUND]);
  });
  it("percent-encoding of unreserved characters does not change the match (decision D14)", async () => {
    const outcome = await dereference(`${DID}?service=fil%65s`, options(resolved(document({ service: [files] })), { fetch: { fetch: fetchFiles } }));
    assert.equal(outcome.status === "dereferenced" && outcome.content, "index");
  });
  it("MULTIPLE_MATCHING_SERVICES continues to the Default DID Document Step", async () => {
    const doc = document({ service: [files, { ...files, id: `${DID}#files` }] });
    const outcome = await dereference(`${DID}?service=files`, options(resolved(doc)));
    assert.equal(outcome.status, "dereferenced");
    if (outcome.status !== "dereferenced") return;
    assert.deepEqual(outcome.content, doc);
    assert.deepEqual(outcome.errors.map((e) => e.name), [E.MULTIPLE_MATCHING_SERVICES]);
  });
  it("MULTIPLE_SERVICE_PARAMETERS continues to the Default DID Document Step", async () => {
    const outcome = await dereference(`${DID}?service=files&service=files`, options(resolved(document({ service: [files] }))));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.errors.map((e) => e.name), [E.MULTIPLE_SERVICE_PARAMETERS]);
  });
  it("a service type with a catalogue strategy uses its handler; no handler is HANDLER_NOT_FOUND", async () => {
    const doc = document({ service: [{ id: "#chat", type: "ChatService", serviceEndpoint: { uri: "https://chat.example" } }] });
    const strategies = { serviceTypes: { ChatService: { strategy: "chat", definedBy: "https://spec.example/chat" } } };
    const handled = await dereference(`${DID}?service=chat`, options(resolved(doc), { strategies, handlers: { chat: echo("chat") } }));
    assert.deepEqual(handled.status === "dereferenced" && handled.content, { handler: "chat", strategy: "chat", id: "#chat" });
    const unhandled = await dereference(`${DID}?service=chat`, options(resolved(doc), { strategies }));
    assert.equal(unhandled.status === "failed" && unhandled.error.name, E.HANDLER_NOT_FOUND);
  });
});

describe("5.1.3 PathHandlers Step and 5.4", () => {
  const doc = document({
    service: [
      { id: "#root", type: ["PathHandler", "PathService"], path: "/", serviceEndpoint: "https://r.example/root/" },
      { id: "#image", type: ["PathHandler", "PathService"], path: "/image", serviceEndpoint: "https://r.example/image/" },
      { id: "#dupA", type: "PathHandler", path: "/dup", serviceEndpoint: "https://r.example/a/" },
      { id: "#dupB", type: "PathHandler", path: "/dup", serviceEndpoint: "https://r.example/b/" },
    ],
    linkedThing: [{ id: "#t", type: "PathHandler", path: "/t" }],
  });
  const fetch = mockFetch({
    "https://r.example/image/x.json": { body: '"image"' },
    "https://r.example/root/imagex.json": { body: '"root"' },
  });
  it("the longest match wins; a service object gets the Default Service Handler", async () => {
    const outcome = await dereference(`${DID}/image/x.json`, options(resolved(doc), { fetch: { fetch } }));
    assert.equal(outcome.status === "dereferenced" && outcome.content, "image");
  });
  it("string prefix by default (decision D6); segment matching is a switch", async () => {
    const byString = await dereference(`${DID}/imagex.json`, options(resolved(doc), { fetch: { fetch } }));
    assert.equal(byString.status === "dereferenced" && byString.content, "image");
    const bySegment = await dereference(`${DID}/imagex.json`, options(resolved(doc), { fetch: { fetch }, pathMatching: "segment" }));
    assert.equal(bySegment.status === "dereferenced" && bySegment.content, "root");
  });
  it("a tie raises MULTIPLE_MATCHING_PATH_HANDLERS and returns the DID document", async () => {
    const outcome = await dereference(`${DID}/dup/x`, options(resolved(doc)));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.errors.map((e) => e.name), [E.MULTIPLE_MATCHING_PATH_HANDLERS]);
  });
  it("no strategy from a secondary type or the containing property: PATH_HANDLER_HANDLER_NOT_DEFINED", async () => {
    const outcome = await dereference(`${DID}/t/x`, options(resolved(doc)));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.errors.map((e) => e.name), [E.PATH_HANDLER_HANDLER_NOT_DEFINED]);
  });
  it("a containing property with a catalogue strategy", async () => {
    const strategies = { containingProperties: { linkedThing: { strategy: "thing", definedBy: "https://spec.example/thing" } } };
    const outcome = await dereference(`${DID}/t/x`, options(resolved(doc), { strategies, handlers: { thing: echo("thing") } }));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.content, { handler: "thing", strategy: "thing", id: "#t" });
  });
});

describe("5.1.3 Document Properties, Method-Specific, Query Parameters and Metadata Steps", () => {
  const always = () => true;
  const doc = document({ a: 1, b: 2 });
  it("a single applicable rule sets the strategy; several raise the step's MULTIPLE_* error", async () => {
    const one = { documentProperties: [{ property: "a", applies: always, strategy: "pa", definedBy: "x" }] };
    const out1 = await dereference(DID, options(resolved(doc), { strategies: one, handlers: { pa: echo("pa") } }));
    assert.equal(out1.status === "dereferenced" && out1.strategy, "pa");
    const two = { documentProperties: [...one.documentProperties, { property: "b", applies: always, strategy: "pb", definedBy: "x" }] };
    const out2 = await dereference(DID, options(resolved(doc), { strategies: two }));
    assert.deepEqual(out2.status === "dereferenced" && out2.errors.map((e) => e.name), [E.MULTIPLE_DOCUMENT_PROPERTIES]);
  });
  it("Method-Specific Step", async () => {
    const strategies = { methods: [{ method: "example", applies: always, strategy: "m", definedBy: "x" }] };
    const outcome = await dereference(DID, options(resolved(doc), { strategies, handlers: { m: echo("m") } }));
    assert.equal(outcome.status === "dereferenced" && outcome.strategy, "m");
  });
  it("Query Parameters Step: versionId never selects a strategy; two strategy parameters conflict", async () => {
    const strategies = { queryParameters: { p: { strategy: "p", definedBy: "x" }, q: { strategy: "q", definedBy: "x" }, versionId: { strategy: "v", definedBy: "x" } } };
    const one = await dereference(`${DID}?p=1&versionId=2`, options(resolved(doc), { strategies, handlers: { p: echo("p") } }));
    assert.equal(one.status === "dereferenced" && one.strategy, "p");
    const two = await dereference(`${DID}?p=1&q=2`, options(resolved(doc), { strategies }));
    assert.deepEqual(two.status === "dereferenced" && two.errors.map((e) => e.name), [E.MULTIPLE_QUERY_PARAMETERS]);
  });
  it("Metadata Step", async () => {
    const strategies = {
      metadata: [
        { source: "didDocumentMetadata" as const, property: "x", applies: always, strategy: "mx", definedBy: "x" },
        { source: "didResolutionMetadata" as const, property: "y", applies: always, strategy: "my", definedBy: "x" },
      ],
    };
    const one = await dereference(DID, options(resolved(doc, { x: 1 }), { strategies, handlers: { mx: echo("mx") } }));
    assert.equal(one.status === "dereferenced" && one.strategy, "mx");
    const both = await dereference(DID, options({ didResolutionMetadata: { y: 1 }, didDocument: doc, didDocumentMetadata: { x: 1 } }, { strategies }));
    assert.deepEqual(both.status === "dereferenced" && both.errors.map((e) => e.name), [E.MULTIPLE_METADATA_PROPERTIES]);
  });
});

describe("5.1.4 Invoke the Handler and 5.1.5 Use the Handler Result", () => {
  it("applies a fragment to the DID document (CID 1.0 §3.4)", async () => {
    const outcome = await dereference(`${DID}#key-1`, options(resolved(document())));
    assert.equal(outcome.status === "dereferenced" && (outcome.content as { id: string }).id, "#key-1");
  });
  it("a fragment that matches nothing is DEREFERENCING_ERROR_FAILED (decision D8)", async () => {
    const outcome = await dereference(`${DID}#nope`, options(resolved(document())));
    assert.equal(outcome.status === "failed" && outcome.error.name, E.FAILED);
  });
  it("leaves a fragment on a non-DID resource to the caller", async () => {
    const outcome = await dereference(`${DID}?service=files#intro`, options(resolved(document({ service: [files] })), { fetch: { fetch: fetchFiles } }));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.fragment, { value: "intro", applied: false });
  });
  it("warns about query parameters nobody processed (§5.1.4)", async () => {
    const promoting = options(resolved(document()), { promote: { parameters: ["versionId"] } });
    const outcome = await dereference(`${DID}?versionId=1&serviceType=X&foo=1`, promoting);
    assert.equal(outcome.status, "dereferenced");
    const warned = outcome.warnings.join("\n");
    assert.match(warned, /"serviceType"/);
    assert.match(warned, /"foo"/);
    assert.ok(!/"versionId"/.test(warned));
  });
  it("records a trace with a spec link for every step", async () => {
    const outcome = await dereference(DID, options(resolved(document())));
    assert.ok(outcome.trace.length >= 9);
    assert.ok(outcome.trace.every((entry) => entry.spec?.startsWith("https://")));
  });
});
