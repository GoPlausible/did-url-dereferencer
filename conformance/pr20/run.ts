/**
 * Runs the WG's draft DID URL dereferencing vectors (w3c/did-resolution-test-suite
 * PR #20, vectors 0.1.0) through this implementation, over the network, and
 * writes the self-reported results file implementations/ThisDID.json.
 *
 * It then compares each result with the vectors' own expectations and with
 * the outcomes the current spec text gives (expected-crd.json), and exits with
 * status 1 if any result differs from expected-crd.json.
 *
 * Usage: node conformance/pr20/run.ts
 */

import { readFileSync, writeFileSync } from "node:fs";
import { loadFixture, matches, runVectors } from "./harness.ts";

declare const process: { exitCode?: number; stdout: { write(text: string): void } };

const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const { expected: crd } = loadFixture("../expected-crd.json") as { expected: Record<string, unknown> };
const { version, cases, results } = await runVectors();

const report = {
  name: "ThisDID DID URL Dereferencer",
  implementationVersion: pkg.version,
  vectorsVersion: version,
  date: new Date().toISOString(),
  harness: "https://github.com/GoPlausible/did-url-dereferencer/blob/main/conformance/pr20/run.ts",
  results,
};
writeFileSync(new URL("./implementations/ThisDID.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");

let crdFailures = 0;
let vectorDifferences = 0;
const lines = [`case                                              vectors ${version}  current spec`];
for (const { id, expected } of cases) {
  const result = results[id]!;
  const byVectors = expected === null ? "skipped" : matches(result, expected) ? "pass" : "differs";
  const bySpec = matches(result, crd[id]) ? "pass" : "FAIL";
  if (byVectors === "differs") vectorDifferences++;
  if (bySpec === "FAIL") crdFailures++;
  lines.push(`${id.padEnd(50)}${byVectors.padEnd(15)}${bySpec}`);
}
lines.push("", `${cases.length} cases: ${vectorDifferences} differ from vectors ${version}; ${crdFailures} differ from the current spec text.`);
process.stdout.write(lines.join("\n") + "\n");
process.exitCode = crdFailures === 0 ? 0 : 1;
