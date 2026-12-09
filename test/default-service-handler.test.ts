// §5.3 Default Service Handler: paths, endpoints, relativeRef and the D5 checks.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DereferencingErrors as E, dereference, type Outcome } from "../src/index.ts";
import { DID, document, mockFetch, options, resolved } from "./helpers.ts";

const BASE = "https://host.example";
const failure = (outcome: Outcome) => (outcome.status === "failed" ? outcome.error : undefined);

function serviceDoc(service: Record<string, unknown>) {
  return resolved(document({ service: [{ id: "#s", type: "FileService", ...service }] }));
}

describe("Determine Resource Path", () => {
  it("strips the service path and appends the rest to the endpoint path", async () => {
    const log: string[] = [];
    const fetch = mockFetch({ [`${BASE}/files/a/report.json`]: { body: '"r"' } }, log);
    const outcome = await dereference(`${DID}/files/a/report.json?service=s`, options(serviceDoc({ path: "/files/", serviceEndpoint: `${BASE}/files/` }), { fetch: { fetch } }));
    assert.equal(outcome.status === "dereferenced" && outcome.resourceUrl, `${BASE}/files/a/report.json`);
  });
  it("a service without path uses '/' (unlike the WG reference client's '')", async () => {
    const fetch = mockFetch({ [`${BASE}/files/x.json`]: { body: '"x"' } });
    const outcome = await dereference(`${DID}/x.json?service=s`, options(serviceDoc({ serviceEndpoint: `${BASE}/files/` }), { fetch: { fetch } }));
    assert.equal(outcome.status === "dereferenced" && outcome.resourceUrl, `${BASE}/files/x.json`);
  });
  it("a path that does not begin with the service path is SERVICE_PATH_MISMATCH (PR #411)", async () => {
    const outcome = await dereference(`${DID}/other/x?service=s`, options(serviceDoc({ path: "/files/", serviceEndpoint: `${BASE}/files/` })));
    assert.equal(failure(outcome)?.name, E.SERVICE_PATH_MISMATCH);
  });
  it("the DID URL query and fragment are not copied; the endpoint's own query stays", async () => {
    const log: string[] = [];
    const fetch = mockFetch({ [`${BASE}/api/x?key=1`]: { body: "{}" } }, log);
    await dereference(`${DID}/x?service=s&foo=bar#frag`, options(serviceDoc({ serviceEndpoint: `${BASE}/api/?key=1` }), { fetch: { fetch } }));
    assert.deepEqual(log, [`${BASE}/api/x?key=1`]);
  });
  it("literal append: '/image' + '/image/' endpoint gives a double slash (decision D7)", async () => {
    const fetch = mockFetch({ [`${BASE}/image/x.json`]: { body: '"x"' } });
    const outcome = await dereference(`${DID}/image/x.json?service=s`, options(serviceDoc({ path: "/image", serviceEndpoint: `${BASE}/image/` }), { fetch: { fetch } }));
    assert.equal(outcome.status === "dereferenced" && outcome.resourceUrl, `${BASE}/image//x.json`);
  });
});

describe("Normalize Path and the D5 checks", () => {
  const doc = serviceDoc({ path: "/files/", serviceEndpoint: `${BASE}/files/` });
  it("dot segments that stay inside are removed and allowed", async () => {
    const fetch = mockFetch({ [`${BASE}/files/b.json`]: { body: '"b"' } });
    const outcome = await dereference(`${DID}/files/a/../b.json?service=s`, options(doc, { fetch: { fetch } }));
    assert.equal(outcome.status === "dereferenced" && outcome.resourceUrl, `${BASE}/files/b.json`);
  });
  it("a literal '..' escape is PATH_NORMALIZATION_ERROR by the spec text itself, with no request", async () => {
    const log: string[] = [];
    const outcome = await dereference(`${DID}/files/../secret.json?service=s`, options(doc, { fetch: { fetch: mockFetch({}, log) } }));
    assert.equal(failure(outcome)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.equal(failure(outcome)?.hardening, undefined);
    assert.deepEqual(log, []);
  });
  it("'%2E%2E': refused by check (b); the literal text lets the URL parser climb out (gap G7)", async () => {
    const strictLog: string[] = [];
    const strict = await dereference(`${DID}/files/%2E%2E/secret.json?service=s`, options(doc, { fetch: { fetch: mockFetch({}, strictLog) } }));
    assert.equal(failure(strict)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.deepEqual(strictLog, []);
    const literalLog: string[] = [];
    await dereference(`${DID}/files/%2E%2E/secret.json?service=s`, options(doc, { safety: "literal", fetch: { fetch: mockFetch({}, literalLog) } }));
    assert.deepEqual(literalLog, [`${BASE}/secret.json`]);
  });
  it("double encoding '%252E%252E' is refused by check (b) after full decoding", async () => {
    const outcome = await dereference(`${DID}/files/%252E%252E/secret.json?service=s`, options(doc));
    assert.equal(failure(outcome)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.equal(failure(outcome)?.hardening, true);
  });
  it("an encoded backslash traversal is refused by check (b)", async () => {
    const outcome = await dereference(`${DID}/files/..%5Csecret.json?service=s`, options(doc));
    assert.equal(failure(outcome)?.name, E.PATH_NORMALIZATION_ERROR);
  });
  it("'/didimages' + '-evil/x': refused by check (a); the literal text allows it (gap G6)", async () => {
    const evil = serviceDoc({ serviceEndpoint: `${BASE}/didimages` });
    const strict = await dereference(`${DID}/-evil/x?service=s`, options(evil));
    assert.equal(failure(strict)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.equal(failure(strict)?.hardening, true);
    const literalLog: string[] = [];
    await dereference(`${DID}/-evil/x?service=s`, options(evil, { safety: "literal", fetch: { fetch: mockFetch({}, literalLog) } }));
    assert.deepEqual(literalLog, [`${BASE}/didimages-evil/x`]);
  });
});

describe("relativeRef (decision D4)", () => {
  const doc = serviceDoc({ serviceEndpoint: `${BASE}/files/` });
  it("a relative path is resolved against the resource URL", async () => {
    const log: string[] = [];
    await dereference(`${DID}?service=s&relativeRef=a%2Freport.json`, options(doc, { fetch: { fetch: mockFetch({}, log) } }));
    assert.deepEqual(log, [`${BASE}/files/a/report.json`]);
  });
  it("the base is the resource URL, after the path extension (gap G14)", async () => {
    const log: string[] = [];
    await dereference(`${DID}/a/?service=s&relativeRef=b.json`, options(doc, { fetch: { fetch: mockFetch({}, log) } }));
    assert.deepEqual(log, [`${BASE}/files/a/b.json`]);
  });
  it("an absolute path that leaves a non-root endpoint is PATH_NORMALIZATION_ERROR by the spec text", async () => {
    const outcome = await dereference(`${DID}?service=s&relativeRef=%2Fdoc.pdf`, options(doc));
    assert.equal(failure(outcome)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.equal(failure(outcome)?.hardening, undefined);
  });
  it("'../secret.json' is PATH_NORMALIZATION_ERROR", async () => {
    const outcome = await dereference(`${DID}?service=s&relativeRef=..%2Fsecret.json`, options(doc));
    assert.equal(failure(outcome)?.name, E.PATH_NORMALIZATION_ERROR);
  });
  it("'//evil.example/files/x': refused by check (c); the literal text sends it to another host (gap G23)", async () => {
    const strict = await dereference(`${DID}?service=s&relativeRef=%2F%2Fevil.example%2Ffiles%2Fx`, options(doc));
    assert.equal(failure(strict)?.name, E.PATH_NORMALIZATION_ERROR);
    assert.equal(failure(strict)?.hardening, true);
    const literalLog: string[] = [];
    await dereference(`${DID}?service=s&relativeRef=%2F%2Fevil.example%2Ffiles%2Fx`, options(doc, { safety: "literal", fetch: { fetch: mockFetch({}, literalLog) } }));
    assert.deepEqual(literalLog, ["https://evil.example/files/x"]);
  });
  it("an absolute URI is not a relative reference: refused by check (c), ignored with a warning when literal", async () => {
    const strict = await dereference(`${DID}?service=s&relativeRef=https%3A%2F%2Fevil.example%2F`, options(doc));
    assert.equal(failure(strict)?.hardening, true);
    const literal = await dereference(`${DID}?service=s&relativeRef=https%3A%2F%2Fevil.example%2F`, options(doc, { safety: "literal", fetch: { fetch: mockFetch({ [`${BASE}/files/`]: { body: "{}" } }) } }));
    assert.equal(literal.status, "dereferenced");
    assert.match(literal.warnings.join("\n"), /not a relative reference/);
  });
  it("turned off, relativeRef is ignored with a warning", async () => {
    const log: string[] = [];
    const outcome = await dereference(`${DID}?service=s&relativeRef=%2Fdoc.pdf`, options(doc, { relativeRef: false, fetch: { fetch: mockFetch({ [`${BASE}/files/`]: { body: "{}" } }, log) } }));
    assert.deepEqual(log, [`${BASE}/files/`]);
    assert.match(outcome.warnings.join("\n"), /"relativeRef"/);
  });
  it("a fragment carried by relativeRef is reported when the DID URL has none (gap G26)", async () => {
    const outcome = await dereference(`${DID}?service=s&relativeRef=doc%23intro`, options(doc, { fetch: { fetch: mockFetch({ [`${BASE}/files/doc`]: { body: "text", contentType: "text/plain" } }) } }));
    assert.deepEqual(outcome.status === "dereferenced" && outcome.fragment, { value: "intro", applied: false });
  });
});

describe("Select Service Endpoint and Dereference Resource URL", () => {
  const two = serviceDoc({ serviceEndpoint: [`${BASE}/missing.json`, `${BASE}/mirror.json`] });
  const fetch = mockFetch({ [`${BASE}/mirror.json`]: { body: '{"ok":true}' } });
  it("tries every endpoint from a random start until one succeeds", async () => {
    for (const r of [0, 0.99]) {
      const outcome = await dereference(`${DID}?service=s`, options(two, { random: () => r, fetch: { fetch } }));
      assert.equal(outcome.status === "dereferenced" && outcome.resourceUrl, `${BASE}/mirror.json`);
    }
  });
  it("NO_SERVICE_ENDPOINTS_SUCCEED only after every endpoint failed; map endpoints are failed attempts (D9)", async () => {
    const doc = serviceDoc({ serviceEndpoint: [{ uri: `${BASE}/x` }, `${BASE}/gone`] });
    const outcome = await dereference(`${DID}?service=s`, options(doc, { fetch: { fetch: mockFetch({}) } }));
    assert.equal(failure(outcome)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
  });
  it("more endpoints than the cap: FAILED, not NO_SERVICE_ENDPOINTS_SUCCEED (D10)", async () => {
    const doc = serviceDoc({ serviceEndpoint: [`${BASE}/1`, `${BASE}/2`, `${BASE}/3`] });
    const outcome = await dereference(`${DID}?service=s`, options(doc, { fetch: { fetch: mockFetch({}), maxEndpoints: 2 } }));
    assert.equal(failure(outcome)?.name, E.FAILED);
  });
  it("refuses non-public destinations and non-https schemes", async () => {
    const log: string[] = [];
    const doc = serviceDoc({ serviceEndpoint: ["https://127.0.0.1/x", "http://plain.example/x", "https://[::1]/x"] });
    const outcome = await dereference(`${DID}?service=s`, options(doc, { fetch: { fetch: mockFetch({}, log) } }));
    assert.equal(failure(outcome)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
    assert.deepEqual(log, []);
  });
  it("follows https redirects, at most 3, each hop checked", async () => {
    const hop = (to: string) => ({ status: 302, headers: { location: to }, body: "" });
    const ok = mockFetch({ [`${BASE}/a`]: hop(`${BASE}/b`), [`${BASE}/b`]: { body: '"done"' } });
    const followed = await dereference(`${DID}?service=s`, options(serviceDoc({ serviceEndpoint: `${BASE}/a` }), { fetch: { fetch: ok } }));
    assert.equal(followed.status === "dereferenced" && followed.content, "done");
    const toPrivate = mockFetch({ [`${BASE}/a`]: hop("https://10.0.0.1/admin") });
    const refused = await dereference(`${DID}?service=s`, options(serviceDoc({ serviceEndpoint: `${BASE}/a` }), { fetch: { fetch: toPrivate } }));
    assert.equal(failure(refused)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
    const loop = mockFetch({ [`${BASE}/a`]: hop(`${BASE}/a`) });
    const looped = await dereference(`${DID}?service=s`, options(serviceDoc({ serviceEndpoint: `${BASE}/a` }), { fetch: { fetch: loop } }));
    assert.equal(failure(looped)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
  });
  it("manual mode in a browser: an opaque redirect is reported with the setting that fixes it", async () => {
    // What a browser returns for redirect: "manual": status 0, target hidden.
    const opaque = (async () =>
      ({ type: "opaqueredirect", status: 0, url: "", headers: new Headers(), body: null }) as unknown as Response) as typeof fetch;
    const outcome = await dereference(`${DID}?service=s`, options(serviceDoc({ serviceEndpoint: `${BASE}/a` }), { fetch: { fetch: opaque } }));
    assert.equal(failure(outcome)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
    assert.match(String(failure(outcome)?.detail), /set fetch\.redirectMode to "follow"/);
  });
  it("follow mode: the runtime follows redirects, and the final URL is checked", async () => {
    const landingAt = (finalUrl: string) =>
      (async () => {
        const response = new Response('"done"', { headers: { "content-type": "application/json" } });
        Object.defineProperty(response, "url", { value: finalUrl });
        return response;
      }) as typeof fetch;
    const doc = serviceDoc({ serviceEndpoint: `${BASE}/a` });
    const followed = await dereference(`${DID}?service=s`, options(doc, { fetch: { fetch: landingAt(`${BASE}/b`), redirectMode: "follow" } }));
    assert.equal(followed.status === "dereferenced" && followed.finalUrl, `${BASE}/b`);
    const refused = await dereference(`${DID}?service=s`, options(doc, { fetch: { fetch: landingAt("https://10.0.0.1/admin"), redirectMode: "follow" } }));
    assert.equal(failure(refused)?.name, E.NO_SERVICE_ENDPOINTS_SUCCEED);
    assert.match(String(failure(refused)?.detail), /redirected to https:\/\/10\.0\.0\.1\/admin: non-public address/);
  });
  it("with fetching turned off, reports the resource URLs instead", async () => {
    const outcome = await dereference(`${DID}?service=s`, options(two, { fetch: { enabled: false } }));
    assert.equal(outcome.status, "not-fetched");
    assert.deepEqual(outcome.status === "not-fetched" && outcome.resourceUrls, [`${BASE}/missing.json`, `${BASE}/mirror.json`]);
  });
});
