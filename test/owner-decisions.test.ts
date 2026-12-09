// The owner's decisions of 2026-12-10: D27 (outcome fields), D28 (unrecognised
// service types; a policy-bound fetch for handlers), D29 (DID Core 1.0 adapter)
// and the command line side of D13 (promotion) and D29.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DID_CORE_1_0,
  DereferencingErrors as E,
  createDidCore10Dereferencer,
  dereference,
  didCore10Error,
  functionResolver,
  type Handler,
} from "../src/index.ts";
import { main } from "../src/cli.ts";
import { DID, FILES, document, mockFetch, options, resolved } from "./helpers.ts";

const files = { id: "#files", type: "FileService", serviceEndpoint: FILES };
const fetchFiles = mockFetch({ [FILES]: { body: '{ "a": 1 }', contentType: "application/json" } });
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("D27: what was identified, integrity, fallback", () => {
  it("resource names the DID URL and its DID, for every outcome of a valid DID URL", async () => {
    const ok = await dereference(`${DID}#key-1`, options(resolved(document())));
    assert.deepEqual(ok.resource, { id: `${DID}#key-1`, primaryId: DID });
    const failed = await dereference(`${DID}#nope`, options(resolved(document())));
    assert.deepEqual(failed.resource, { id: `${DID}#nope`, primaryId: DID });
    const invalid = await dereference("not-a-did-url", options(resolved(document())));
    assert.equal(invalid.resource, undefined);
  });
  it("integrity is \"not-performed\" for a resource fetched through a service, absent for the DID document", async () => {
    const fetched = await dereference(`${DID}?service=files`, options(resolved(document({ service: [files] })), { fetch: { fetch: fetchFiles } }));
    assert.equal(fetched.status === "dereferenced" && fetched.integrity, "not-performed");
    const doc = await dereference(DID, options(resolved(document())));
    assert.equal(doc.status === "dereferenced" && doc.integrity, undefined);
  });
  it("fallback is true only when the DID document came back because of a §5.1.3 error (§5.5)", async () => {
    const typo = await dereference(`${DID}?service=flies`, options(resolved(document({ service: [files] }))));
    assert.equal(typo.status, "dereferenced");
    if (typo.status !== "dereferenced") return;
    assert.equal(typo.fallback, true);
    assert.deepEqual(typo.errors.map((e) => e.name), [E.SERVICE_NOT_FOUND]);
    const bare = await dereference(DID, options(resolved(document())));
    assert.equal(bare.status === "dereferenced" && bare.fallback, false);
  });
});

describe("D28: unrecognised service types and the handlers' fetch", () => {
  it("warns, naming the type, when a service type defines no strategy and the Default Service Handler is used", async () => {
    const outcome = await dereference(`${DID}?service=files`, options(resolved(document({ service: [files] })), { fetch: { fetch: fetchFiles } }));
    assert.equal(outcome.status, "dereferenced");
    assert.match(outcome.warnings.join("\n"), /service #files: type "FileService" is not recognised by this application/);
  });
  it("does not warn when the catalogue defines the type", async () => {
    const echo: Handler = async ({ object }) => ({ content: { id: object?.id } });
    const outcome = await dereference(
      `${DID}?service=files`,
      options(resolved(document({ service: [files] })), {
        strategies: { serviceTypes: { FileService: { strategy: "files", definedBy: "https://spec.example/" } } },
        handlers: { files: echo },
      }),
    );
    assert.ok(!/not recognised/.test(outcome.warnings.join("\n")));
  });
  it("gives handlers a fetch that applies the fetch policy", async () => {
    const seen: string[] = [];
    const prober: Handler = async ({ fetch }) => {
      const refused = await fetch("https://10.0.0.1/admin");
      const allowed = await fetch(FILES);
      seen.push(refused.ok ? "refused-was-allowed" : refused.reason, allowed.ok ? "allowed" : allowed.reason);
      return { content: null };
    };
    await dereference(
      `${DID}?probe=1`,
      options(resolved(document()), {
        strategies: { queryParameters: { probe: { strategy: "probe", definedBy: "https://spec.example/" } } },
        handlers: { probe: prober },
        fetch: { fetch: fetchFiles },
      }),
    );
    assert.deepEqual(seen, ["non-public address 10.0.0.1", "allowed"]);
  });
});

describe("D29: DID Core 1.0 §7.2 adapter", () => {
  const core10 = (doc: Record<string, unknown>, extra = {}) =>
    createDidCore10Dereferencer(options(resolved(doc, { created: "2026-01-01T00:00:00Z" }), extra));

  it("names DID Core 1.0 §7.2 in every result", async () => {
    const result = await core10(document())(DID);
    assert.deepEqual(result.specification, DID_CORE_1_0);
    assert.equal(result.specification.url, "https://www.w3.org/TR/2022/REC-did-core-20220719/#did-url-dereferencing");
  });
  it("a DID: the document as the content stream, didDocumentMetadata as contentMetadata", async () => {
    const result = await core10(document())(DID);
    assert.equal(result.dereferencingMetadata.error, undefined);
    assert.equal(result.dereferencingMetadata.contentType, "application/did");
    assert.equal(JSON.parse(text(result.contentStream)).id, DID);
    assert.deepEqual(result.contentMetadata, { created: "2026-01-01T00:00:00Z" });
  });
  it("a fragment: the verification method, with empty contentMetadata", async () => {
    const result = await core10(document())(`${DID}#key-1`);
    assert.equal(JSON.parse(text(result.contentStream)).id, "#key-1");
    assert.deepEqual(result.contentMetadata, {});
  });
  it("a fetched resource: its bytes exactly as received", async () => {
    const result = await core10(document({ service: [files] }), { fetch: { fetch: fetchFiles } })(`${DID}?service=files`);
    assert.equal(text(result.contentStream), '{ "a": 1 }');
    assert.equal(result.dereferencingMetadata.contentType, "application/json");
  });
  it("errors: invalidDidUrl and notFound where DID Core 1.0 defines them; other names unchanged", async () => {
    const run = core10(document({ service: [files] }));
    const invalid = await run("not-a-did-url");
    assert.deepEqual(invalid.dereferencingMetadata, { error: "invalidDidUrl" });
    assert.equal(invalid.contentStream.byteLength, 0);
    assert.deepEqual(invalid.contentMetadata, {});
    assert.equal((await run(`${DID}#nope`)).dereferencingMetadata.error, "notFound");
    assert.equal((await run(`${DID}?service=flies`)).dereferencingMetadata.error, "notFound"); // a §5.1.3 fallback is unsuccessful
    assert.equal((await run(`${DID}?service=files&service=files`)).dereferencingMetadata.error, E.MULTIPLE_SERVICE_PARAMETERS);
  });
  it("notFound for a resolver NOT_FOUND and for endpoints that all answer 404; other failures keep their names", async () => {
    const notFound = createDidCore10Dereferencer({
      resolvers: { fallback: functionResolver(() => ({ didResolutionMetadata: { error: { type: "https://www.w3.org/ns/did#NOT_FOUND" } }, didDocument: null, didDocumentMetadata: {} })) },
    });
    assert.equal((await notFound(DID)).dereferencingMetadata.error, "notFound");
    const gone = await core10(document({ service: [{ id: "#g", type: "X", serviceEndpoint: ["https://a.example/x", "https://b.example/x"] }] }), {
      fetch: { fetch: mockFetch({}) },
    })(`${DID}?service=g`);
    assert.equal(gone.dereferencingMetadata.error, "notFound");
    const refused = await core10(document({ service: [{ id: "#p", type: "X", serviceEndpoint: "https://10.0.0.1/x" }] }))(`${DID}?service=p`);
    assert.equal(refused.dereferencingMetadata.error, E.NO_SERVICE_ENDPOINTS_SUCCEED);
  });
  it("passes accept (§7.2.1) to the resolver as the accept resolution option", async () => {
    let seen: Record<string, string> = {};
    const run = createDidCore10Dereferencer({ resolvers: { fallback: functionResolver((_d, o) => ((seen = o), resolved(document()))) } });
    await run(DID, { accept: "application/did+ld+json" });
    assert.deepEqual(seen, { accept: "application/did+ld+json" });
  });
  it("refuses a configuration that turns fetching off", () => {
    assert.throws(() => createDidCore10Dereferencer(options(resolved(document()), { fetch: { enabled: false } })), TypeError);
  });
  it("didCore10Error keeps a DID Resolution name it cannot map", () => {
    assert.equal(didCore10Error({ name: E.HANDLER_NOT_FOUND, step: "5.1.4" }), E.HANDLER_NOT_FOUND);
  });
});

describe("CLI: promotion (D13) and the DID Core 1.0 output (D29)", () => {
  const io = () => {
    const out: string[] = [];
    const err: string[] = [];
    return { out, err, io: { stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t) } };
  };
  const resolverAnswering = (onUrl: (url: string) => void) =>
    (async (url: string) => {
      onUrl(url);
      return Response.json(
        { didResolutionMetadata: { contentType: "application/did" }, didDocument: document(), didDocumentMetadata: { versionId: "2" } },
        { headers: { "content-type": "application/did-resolution" } },
      );
    }) as unknown as typeof fetch;

  it("promotes versionId and versionTime by default; --no-promote and DEREF_PROMOTE=false turn it off", async () => {
    const urls: string[] = [];
    const fetchImpl = resolverAnswering((u) => urls.push(u));
    await main([`${DID}?versionId=2`, "--compact"], {}, { ...io().io, fetch: fetchImpl });
    await main([`${DID}?versionId=2`, "--compact", "--no-promote"], {}, { ...io().io, fetch: fetchImpl });
    await main([`${DID}?versionId=2`, "--compact"], { DEREF_PROMOTE: "false" }, { ...io().io, fetch: fetchImpl });
    assert.match(urls[0]!, /\?versionId=2$/);
    assert.ok(!urls[1]!.includes("?"));
    assert.ok(!urls[2]!.includes("?"));
  });
  it("--did-core-1.0 prints the labelled DID Core 1.0 result; exit 1 when it carries an error", async () => {
    const ok = io();
    assert.equal(await main([DID, "--did-core-1.0", "--compact"], {}, { ...ok.io, fetch: resolverAnswering(() => {}) }), 0);
    const printed = JSON.parse(ok.out.join(""));
    assert.equal(printed.specification.section, "§7.2 DID URL Dereferencing");
    assert.equal(printed.contentStream.encoding, "utf-8");
    assert.equal(JSON.parse(printed.contentStream.text).id, DID);
    assert.deepEqual(printed.contentMetadata, { versionId: "2" });
    const bad = io();
    assert.equal(await main(["did:BAD:1", "--did-core-1.0"], { DEREF_FORMAT: "did-core-1.0" }, { ...bad.io, fetch: resolverAnswering(() => {}) }), 1);
    assert.equal(JSON.parse(bad.out.join("")).dereferencingMetadata.error, "invalidDidUrl");
  });
  it("--did-core-1.0 with --no-fetch or --trace, or a wrong DEREF_FORMAT, is a usage error (exit 2)", async () => {
    assert.equal(await main([DID, "--did-core-1.0", "--no-fetch"], {}, io().io), 2);
    assert.equal(await main([DID, "--did-core-1.0", "--trace"], {}, io().io), 2);
    assert.equal(await main([DID], { DEREF_FORMAT: "xml" }, io().io), 2);
  });
});
