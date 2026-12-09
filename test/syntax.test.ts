import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isDid, isDidUrl, parseDidUrl } from "../src/syntax.ts";
import { parseQuery } from "../src/query.ts";

describe("DID and DID URL syntax (DID 1.1 §3.1, §3.2)", () => {
  it("parses every component", () => {
    assert.deepEqual(parseDidUrl("did:example:123/path/to?service=files&relativeRef=%2Fa#frag"), {
      didUrl: "did:example:123/path/to?service=files&relativeRef=%2Fa#frag",
      did: "did:example:123",
      method: "example",
      methodSpecificId: "123",
      path: "/path/to",
      query: "service=files&relativeRef=%2Fa",
      fragment: "frag",
    });
  });
  it("keeps an empty query or fragment distinct from none", () => {
    assert.equal(parseDidUrl("did:example:123?")?.query, "");
    assert.equal(parseDidUrl("did:example:123")?.query, undefined);
    assert.equal(parseDidUrl("did:example:123#")?.fragment, "");
  });
  it("accepts colons and percent-encoding in the method-specific id", () => {
    assert.ok(isDid("did:web:example.com%3A3000:user:alice"));
    assert.ok(isDidUrl("did:webvh:QmScid:example.com/whois"));
  });
  it("rejects what the ABNF rejects", () => {
    for (const bad of [
      "not-a-did-url",
      "did:TEST:deref",
      "did:example:",
      "did::123",
      "did:example:12 3",
      "did:example:123/a b",
      "did:example:123/a\\b",
      "did:example:123/%zz",
      "did:example:123#a#b",
      "did:ex_ample:123",
    ]) {
      assert.ok(!isDidUrl(bad), bad);
    }
  });
  it("a DID is not a DID URL with a path", () => {
    assert.ok(!isDid("did:example:123/path"));
    assert.ok(isDidUrl("did:example:123/path"));
  });
});

describe("query parameters (§3)", () => {
  it("splits on & and the first =, keeps values as written", () => {
    assert.deepEqual(parseQuery("service=files&relativeRef=%2Fa%3Fb%3Dc&flag&&x=a=b"), [
      { name: "service", rawName: "service", rawValue: "files" },
      { name: "relativeRef", rawName: "relativeRef", rawValue: "%2Fa%3Fb%3Dc" },
      { name: "flag", rawName: "flag", rawValue: "" },
      { name: "x", rawName: "x", rawValue: "a=b" },
    ]);
  });
  it("normalizes percent-encoding in names; names stay case-sensitive", () => {
    assert.equal(parseQuery("serv%69ce=x")[0]!.name, "service");
    assert.equal(parseQuery("Service=x")[0]!.name, "Service");
  });
});
