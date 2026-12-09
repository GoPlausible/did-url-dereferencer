import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ResolverUnavailableError, httpBindingResolver } from "../src/index.ts";
import { USAGE, main, parseArgs } from "../src/cli.ts";
import { DID, document } from "./helpers.ts";

function capture(handler: (url: string, init: RequestInit) => Response) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return handler(url, init);
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

describe("HTTP(S) binding client (§9.1)", () => {
  const body = { didResolutionMetadata: { contentType: "application/did" }, didDocument: document(), didDocumentMetadata: {} };
  it("appends the URL-encoded DID, sends options as query parameters, asks for the full result", async () => {
    const { calls, fetchImpl } = capture(() => Response.json(body, { headers: { "content-type": "application/did-resolution" } }));
    const result = await httpBindingResolver("https://resolver.example/1.0/identifiers", { fetch: fetchImpl }).resolve(DID, { versionTime: "2021-05-10T17:00:00Z", accept: "application/did" });
    assert.equal(calls[0]!.url, "https://resolver.example/1.0/identifiers/did%3Aexample%3A123?versionTime=2021-05-10T17%3A00%3A00Z");
    assert.deepEqual(calls[0]!.init.headers, { accept: "application/did-resolution" });
    assert.equal(result.didDocument?.id, DID);
  });
  it("returns an error result as given (e.g. 404 NOT_FOUND)", async () => {
    const error = { didResolutionMetadata: { error: { type: "https://www.w3.org/ns/did#NOT_FOUND" } }, didDocument: null, didDocumentMetadata: {} };
    const { fetchImpl } = capture(() => Response.json(error, { status: 404, headers: { "content-type": "application/did-resolution" } }));
    const result = await httpBindingResolver("https://resolver.example/1.0/identifiers/", { fetch: fetchImpl }).resolve(DID, {});
    assert.deepEqual(result.didResolutionMetadata.error, { type: "https://www.w3.org/ns/did#NOT_FOUND" });
  });
  it("accepts the legacy DIF media type", async () => {
    const { fetchImpl } = capture(() => new Response(JSON.stringify(body), { headers: { "content-type": 'application/ld+json;profile="https://w3id.org/did-resolution"' } }));
    const result = await httpBindingResolver("https://resolver.example/", { fetch: fetchImpl }).resolve(DID, {});
    assert.equal(result.didDocument?.id, DID);
  });
  it("an answer without a resolution result is ResolverUnavailableError", async () => {
    const { fetchImpl } = capture(() => new Response("<html>bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } }));
    await assert.ok(
      await httpBindingResolver("https://resolver.example/", { fetch: fetchImpl }).resolve(DID, {}).then(
        () => false,
        (e) => e instanceof ResolverUnavailableError,
      ),
    );
  });
});

describe("CLI", () => {
  const io = () => {
    const out: string[] = [];
    const err: string[] = [];
    return { out, err, io: { stdout: (t: string) => out.push(t), stderr: (t: string) => err.push(t) } };
  };
  it("-h prints the usage and exits 0", async () => {
    const { out, io: cli } = io();
    assert.equal(await main(["-h"], {}, cli), 0);
    assert.equal(out.join(""), USAGE);
  });
  it("no DID URL or a bad option exits 2 with the usage on stderr", async () => {
    const a = io();
    assert.equal(await main([], {}, a.io), 2);
    assert.match(a.err.join(""), /no DID URL given/);
    const b = io();
    assert.equal(await main(["--nope", DID], {}, b.io), 2);
    const c = io();
    assert.equal(await main([DID], { DEREF_SAFETY: "loose" }, c.io), 2);
  });
  it("reads resolvers per method from flags and the environment", () => {
    const args = parseArgs(["--resolver-web", "https://w.example/1.0/identifiers/", DID], { DEREF_RESOLVER_KEY: "https://k.example/,https://k2.example/" });
    assert.deepEqual(args.methodResolvers, { key: ["https://k.example/", "https://k2.example/"], web: ["https://w.example/1.0/identifiers/"] });
  });
  it("dereferences through an HTTP(S) binding resolver, exit 0; INVALID_DID_URL exits 1", async () => {
    const body = { didResolutionMetadata: {}, didDocument: document(), didDocumentMetadata: {} };
    const fetchImpl = (async () => Response.json(body, { headers: { "content-type": "application/did-resolution" } })) as unknown as typeof fetch;
    const ok = io();
    assert.equal(await main([`${DID}#key-1`, "--compact"], {}, { ...ok.io, fetch: fetchImpl }), 0);
    const printed = JSON.parse(ok.out.join(""));
    assert.equal(printed.content.id, "#key-1");
    assert.equal(printed.trace, undefined);
    const bad = io();
    assert.equal(await main(["did:BAD:1"], {}, { ...bad.io, fetch: fetchImpl }), 1);
  });
  it("refuses a host name that resolves to a non-public address", async () => {
    const body = {
      didResolutionMetadata: {},
      didDocument: document({ service: [{ id: "#s", type: "X", serviceEndpoint: "https://intranet.example/x" }] }),
      didDocumentMetadata: {},
    };
    const fetchImpl = (async (url: string) =>
      url.includes("intranet") ? new Response("secret") : Response.json(body, { headers: { "content-type": "application/did-resolution" } })) as unknown as typeof fetch;
    const out = io();
    const code = await main([`${DID}?service=s`, "--compact"], {}, { ...out.io, fetch: fetchImpl, lookup: async () => ["10.0.0.5"] });
    assert.equal(code, 1);
    assert.match(out.out.join(""), /NO_SERVICE_ENDPOINTS_SUCCEED/);
  });
});
