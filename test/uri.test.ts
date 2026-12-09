import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isAbsoluteUri,
  isRelativeRef,
  normalizePercentEncoding,
  percentDecode,
  percentDecodeFully,
  recompose,
  removeDotSegments,
  resolveReference,
  splitUri,
} from "../src/uri.ts";

const BASE = splitUri("http://a/b/c/d;p?q");
const resolve = (reference: string) => recompose(resolveReference(BASE, splitUri(reference)));

describe("RFC 3986 §5.4.1 normal examples", () => {
  const cases: Record<string, string> = {
    "g:h": "g:h",
    g: "http://a/b/c/g",
    "./g": "http://a/b/c/g",
    "g/": "http://a/b/c/g/",
    "/g": "http://a/g",
    "//g": "http://g",
    "?y": "http://a/b/c/d;p?y",
    "g?y": "http://a/b/c/g?y",
    "#s": "http://a/b/c/d;p?q#s",
    "g#s": "http://a/b/c/g#s",
    "g?y#s": "http://a/b/c/g?y#s",
    ";x": "http://a/b/c/;x",
    "g;x": "http://a/b/c/g;x",
    "g;x?y#s": "http://a/b/c/g;x?y#s",
    "": "http://a/b/c/d;p?q",
    ".": "http://a/b/c/",
    "./": "http://a/b/c/",
    "..": "http://a/b/",
    "../": "http://a/b/",
    "../g": "http://a/b/g",
    "../..": "http://a/",
    "../../": "http://a/",
    "../../g": "http://a/g",
  };
  for (const [reference, target] of Object.entries(cases)) {
    it(`"${reference}" → ${target}`, () => assert.equal(resolve(reference), target));
  }
});

describe("RFC 3986 §5.4.2 abnormal examples", () => {
  const cases: Record<string, string> = {
    "../../../g": "http://a/g",
    "../../../../g": "http://a/g",
    "/./g": "http://a/g",
    "/../g": "http://a/g",
    "g.": "http://a/b/c/g.",
    ".g": "http://a/b/c/.g",
    "g..": "http://a/b/c/g..",
    "..g": "http://a/b/c/..g",
    "./../g": "http://a/b/g",
    "./g/.": "http://a/b/c/g/",
    "g/./h": "http://a/b/c/g/h",
    "g/../h": "http://a/b/c/h",
    "g;x=1/./y": "http://a/b/c/g;x=1/y",
    "g;x=1/../y": "http://a/b/c/y",
    "g?y/./x": "http://a/b/c/g?y/./x",
    "g?y/../x": "http://a/b/c/g?y/../x",
    "g#s/./x": "http://a/b/c/g#s/./x",
    "g#s/../x": "http://a/b/c/g#s/../x",
    "http:g": "http:g",
  };
  for (const [reference, target] of Object.entries(cases)) {
    it(`"${reference}" → ${target}`, () => assert.equal(resolve(reference), target));
  }
});

describe("remove_dot_segments (RFC 3986 §5.2.4)", () => {
  it("the RFC's two worked examples", () => {
    assert.equal(removeDotSegments("/a/b/c/./../../g"), "/a/g");
    assert.equal(removeDotSegments("mid/content=5/../6"), "mid/6");
  });
  it("leaves percent-encoded dots alone", () => {
    assert.equal(removeDotSegments("/files/%2E%2E/secret.json"), "/files/%2E%2E/secret.json");
  });
  it("cannot climb above the root", () => assert.equal(removeDotSegments("/files/../../../x"), "/x"));
});

describe("percent-encoding", () => {
  it("normalizes per §6.2.2.1-§6.2.2.2", () => {
    assert.equal(normalizePercentEncoding("%2e%2E/%7e%41%2f%3a"), "../~A%2F%3A");
  });
  it("decodes once, as UTF-8, without turning + into a space", () => {
    assert.equal(percentDecode("a+b%20c%C3%A9"), "a+b cé");
    assert.equal(percentDecode("%252E"), "%2E");
    assert.equal(percentDecode("%C0%AE"), undefined); // overlong, not UTF-8
  });
  it("decodes fully until stable, within a round limit", () => {
    assert.equal(percentDecodeFully("%252E%252E"), "..");
    assert.equal(percentDecodeFully("%2525252525252E"), undefined);
  });
});

describe("validation", () => {
  it("absolute URIs (§3)", () => {
    assert.ok(isAbsoluteUri("https://example.com/files/"));
    assert.ok(isAbsoluteUri("did:example:123"));
    assert.ok(!isAbsoluteUri("/files/x"));
    assert.ok(!isAbsoluteUri("https://exa mple.com/"));
  });
  it("relative references (§4.2)", () => {
    for (const ok of ["a/report.json", "/doc.pdf", "//evil.example/x", "?y", "#frag", "", "../secret.json"]) {
      assert.ok(isRelativeRef(ok), ok);
    }
    for (const bad of ["https://evil.example/", "a:b", "a b", "%zz"]) assert.ok(!isRelativeRef(bad), bad);
  });
});
