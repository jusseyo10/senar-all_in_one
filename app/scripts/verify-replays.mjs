import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runReplay } from "../lib/simulator/engine.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const replaysDir = path.resolve(__dirname, "..", "tests", "replays");

const targetArg = process.argv[2];
const files = targetArg
  ? [path.resolve(targetArg)]
  : readdirSync(replaysDir)
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => path.join(replaysDir, f));

let grandTotal = 0;
let grandPassed = 0;

for (const file of files) {
  const fixture = JSON.parse(readFileSync(file, "utf8"));
  const report = runReplay(fixture);
  grandTotal += report.totalChecks;
  grandPassed += report.passedChecks;

  const status = report.failedChecks === 0 ? "PASS" : "FAIL";
  console.log(`\n================================================================================`);
  console.log(`[${status}] ${report.fixtureId} — ${report.title}`);
  console.log(
    `Checks: ${report.passedChecks}/${report.totalChecks} passed | Deaths(ally=${report.deathCounts.ally}, enemy=${report.deathCounts.enemy})`,
  );
  console.log(`--------------------------------------------------------------------------------`);
  for (const row of report.rows) {
    const icon = row.pass ? "OK  " : "DIFF";
    console.log(
      `[${icon}] ${row.time.padEnd(5)} | ${row.step.padEnd(6)} | ${row.eventLabel.padEnd(26)} -> ${row.targetName.padEnd(8)} | ${row.metric.padEnd(6)}: pred=${String(row.predicted).padStart(6)} obs=${String(row.expected).padStart(6)} (${row.diff.padStart(4)}) | HP=${row.hpAfter.padEnd(11)} SH=${row.shieldAfter}`,
    );
  }
}

console.log(`\n================================================================================`);
console.log(`TOTAL: ${grandPassed}/${grandTotal} checks passed across ${files.length} replay(s).`);
if (grandPassed !== grandTotal) {
  process.exitCode = 1;
}
