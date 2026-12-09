// The proposed vectors (conformance/proposed, decision D30), offline: the
// PR #20 fixture resources are served from conformance/pr20/fixtures/resources,
// with the one redirect GitHub Pages gives (.../files -> .../files/).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { loadProposed, runProposed } from "../conformance/proposed/harness.ts";
import { mockFetch, type Route } from "./helpers.ts";

const root = loadProposed();
const HOST: string = root.resourceBase;
const RESOURCES = new URL("../conformance/pr20/fixtures/resources/", import.meta.url);
const files = ["bare/y.json", "files/a/report.json", "files/b.json", "image/x.json", "mirror.json", "root/imagex.json", "root/other.json", "secret.json"];
const routes: Record<string, Route> = Object.fromEntries(files.map((f) => [HOST + f, { body: readFileSync(new URL(f, RESOURCES), "utf8") }]));
routes[HOST + "files/"] = { body: readFileSync(new URL("files/index.html", RESOURCES), "utf8"), contentType: "text/html; charset=utf-8" };
routes[HOST + "files"] = { status: 301, headers: { location: HOST + "files/" }, contentType: "text/html" };

const { results } = await runProposed(mockFetch(routes));

describe("proposed vectors", () => {
  it("cover every case of the PR #20 suite, by its purpose", () => {
    const pr20 = JSON.parse(readFileSync(new URL("../conformance/pr20/fixtures/did-urls.json", import.meta.url), "utf8")) as { cases: Array<{ id: string }> };
    const ported = new Set((root.groups as Array<{ cases: Array<{ id: string }> }>).flatMap((g) => g.cases.map((c) => c.id)));
    for (const { id } of pr20.cases) assert.ok(ported.has(`pr20-${id}`), `PR #20 case ${id} is not ported`);
  });
  for (const r of results) {
    it(`${r.group}: ${r.id} (${r.mode})`, () => assert.ok(r.ok, JSON.stringify(r.result).slice(0, 400)));
  }
});
