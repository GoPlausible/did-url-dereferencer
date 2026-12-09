// Runs the proposed vectors live, against the PR #20 suite's own fixture host,
// and prints the outcome per group. Exit status 1 when any case differs.
import { runProposed } from "./harness.ts";

declare const process: { exitCode?: number };

const { version, results } = await runProposed();
const groups = [...new Set(results.map((r) => r.group))];
console.log(`proposed vectors ${version}: ${results.filter((r) => r.ok).length} of ${results.length} runs match`);
for (const group of groups) {
  const runs = results.filter((r) => r.group === group);
  console.log(`- ${group}: ${runs.filter((r) => r.ok).length} of ${runs.length}`);
  for (const r of runs.filter((x) => !x.ok)) console.log(`  differs: ${r.id} (${r.mode}): ${JSON.stringify(r.result).slice(0, 300)}`);
}
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
