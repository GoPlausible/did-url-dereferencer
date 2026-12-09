// The WG's draft vectors (w3c/did-resolution-test-suite PR #20, 0.1.0), offline:
// the fixture resources are served from conformance/pr20/fixtures/resources.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { loadFixture, matches, runVectors } from "../conformance/pr20/harness.ts";
import { mockFetch, type Route } from "./helpers.ts";

const HOST = "https://wip-abramson.github.io/did-resolution-test-suite/did-url-dereferencing/fixtures/resources/";
const RESOURCES = new URL("../conformance/pr20/fixtures/resources/", import.meta.url);
const files = ["bare/y.json", "files/a/report.json", "files/b.json", "image/x.json", "mirror.json", "root/imagex.json", "root/other.json", "secret.json"];
const routes: Record<string, Route> = Object.fromEntries(files.map((f) => [HOST + f, { body: readFileSync(new URL(f, RESOURCES), "utf8") }]));
routes[HOST + "files/"] = { body: readFileSync(new URL("files/index.html", RESOURCES), "utf8"), contentType: "text/html; charset=utf-8" };

const { cases, results } = await runVectors(mockFetch(routes));
const { expected } = loadFixture("../expected-crd.json") as { expected: Record<string, unknown> };

describe("PR #20 vectors under the current spec text", () => {
  for (const { id } of cases) {
    it(id, () => assert.ok(matches(results[id]!, expected[id]), `${id}: ${JSON.stringify(results[id])}`));
  }
  it("the 10 cases whose outcome depends on the pre-PR #410 '%23' service format: 9 differ from vectors 0.1.0, 1 is skipped by them", () => {
    const differing = cases.filter((c) => c.expected !== null && !matches(results[c.id]!, c.expected)).map((c) => c.id);
    assert.deepEqual(differing, [
      "service-relative-param-relative-id",
      "service-absolute-param-relative-id",
      "service-relative-param-absolute-id",
      "service-type-defines-strategy",
      "default-service-handler-ignores-relative-ref",
      "service-path-extension",
      "service-path-dot-segments-inside",
      "service-path-traversal",
      "service-path-traversal-percent-encoded",
    ]);
  });
});
