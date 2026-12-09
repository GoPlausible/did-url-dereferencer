import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyHost } from "../src/fetch-policy.ts";
import { looksLikeDidDocument, resolveFragment } from "../src/fragment.ts";
import { isDid } from "../src/syntax.ts";
import { DID, document } from "./helpers.ts";

describe("destination classification (IANA special-purpose registries)", () => {
  const host = (url: string) => new URL(url).hostname;
  it("refuses non-public IPv4, including forms WHATWG canonicalizes", () => {
    for (const url of [
      "https://127.0.0.1/",
      "https://0x7f.1/",
      "https://2130706433/",
      "https://10.1.2.3/",
      "https://172.31.255.255/",
      "https://192.168.0.1/",
      "https://169.254.169.254/",
      "https://100.64.0.1/",
      "https://0.0.0.0/",
      "https://224.0.0.1/",
      "https://255.255.255.255/",
      "https://192.0.2.10/",
    ]) {
      assert.equal(classifyHost(host(url)), "non-public-address", url);
    }
  });
  it("allows public IPv4", () => {
    for (const url of ["https://8.8.8.8/", "https://1.1.1.1/", "https://172.32.0.1/", "https://192.0.0.9/"]) {
      assert.equal(classifyHost(host(url)), "public-address", url);
    }
  });
  it("IPv6: only global unicast outside the special blocks", () => {
    for (const url of ["https://[::1]/", "https://[::]/", "https://[fe80::1]/", "https://[fc00::1]/", "https://[::ffff:127.0.0.1]/", "https://[2001:db8::1]/", "https://[2001::1]/", "https://[2002::1]/", "https://[ff02::1]/"]) {
      assert.equal(classifyHost(host(url)), "non-public-address", url);
    }
    assert.equal(classifyHost(host("https://[2606:4700::1111]/")), "public-address");
  });
  it("local names", () => {
    for (const name of ["localhost", "a.localhost", "printer.local", "db.internal", "x.home.arpa"]) {
      assert.equal(classifyHost(name), "local-name", name);
    }
    assert.equal(classifyHost("example.com"), "name");
  });
});

describe("fragment resolution (CID 1.0 §3.4)", () => {
  const doc = document({ service: [{ id: "#files", type: "FileService", nested: { id: "#deep" } }] });
  it("matches a relative id", () => assert.equal(resolveFragment(doc, "key-1")?.type, "Multikey"));
  it("matches an absolute id", () => assert.equal((resolveFragment(doc, "key-2")?.id as string), `${DID}#key-2`));
  it("searches nested maps", () => assert.deepEqual(resolveFragment(doc, "deep"), { id: "#deep" }));
  it("returns null when nothing matches", () => assert.equal(resolveFragment(doc, "nope"), null));
  it("recognizes a DID 1.1 document tagged with a less precise type (DID 1.1 §6.3.1)", () => {
    assert.ok(looksLikeDidDocument(doc, isDid));
    assert.ok(!looksLikeDidDocument({ id: DID }, isDid));
  });
});
