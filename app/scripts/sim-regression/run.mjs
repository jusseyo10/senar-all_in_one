#!/usr/bin/env node
// 엔진 회귀 확인(0단계 안전망) — app 폴더에서: node scripts/sim-regression/run.mjs
//   (옵션) --update-baseline   지금 결과를 기준값(baseline.tsv)으로 저장
//          --n 300             저장 덱 무작위 판 수 (기본 300, 바꾸면 기준값과 비교 불가)
//          --dump A0,B3        해당 판 전체 결과(JSON)를 out.tsv.<번호>.json 으로 저장
//          --work <폴더>       임시 폴더 (기본: OS 임시 폴더/sim-regression)
// 순서: drizzle SQL → sqlite DB(python3) → catalog.json → 엔진 번들(esbuild) → 전투 → baseline.tsv 와 비교
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = path.resolve(here, "../..");
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const work = path.resolve(opt("--work", path.join(tmpdir(), "sim-regression")));
const n = opt("--n", "300");
const dump = opt("--dump", "");
mkdirSync(work, { recursive: true });
const py = process.platform === "win32" ? "python" : "python3";
const run = (cmd, a) => execFileSync(cmd, a, { stdio: "inherit", cwd: app });

const db = path.join(work, "base.db"), catJson = path.join(work, "catalog.json");
const outTsv = path.join(work, "out.tsv"), bundle = path.join(work, "bundle.cjs");
run(py, ["-I", path.join(here, "builddb.py"), app, db]);
run(py, ["-I", path.join(here, "catalog.py"), db, catJson]);
const esbuild = (await import(path.join(app, "node_modules/esbuild/lib/main.js"))).default;
await esbuild.build({
  entryPoints: [path.join(here, "harness.ts")], bundle: true, platform: "node", format: "cjs", outfile: bundle,
  alias: { "@": app }, nodePaths: [path.join(app, "node_modules")], logLevel: "error",
});
const t0 = Date.now();
run(process.execPath, [bundle, catJson, outTsv, n, dump]);
console.log(`전투 시간 ${((Date.now() - t0) / 1000).toFixed(1)}초, 결과 ${outTsv}`);

const base = path.join(here, "baseline.tsv");
if (args.includes("--update-baseline")) {
  copyFileSync(outTsv, base);
  console.log("기준값 저장:", base);
  process.exit(0);
}
if (!existsSync(base)) { console.log("기준값(baseline.tsv) 없음 → --update-baseline 으로 먼저 저장"); process.exit(0); }
const A = readFileSync(base, "utf8").trim().split("\n"), B = readFileSync(outTsv, "utf8").trim().split("\n");
const bm = new Map(B.map((l) => [l.split("\t")[0], l]));
const diffs = [];
for (const l of A) { const k = l.split("\t")[0]; if (bm.get(k) !== l) diffs.push([l, bm.get(k) ?? "(없음)"]); }
if (A.length !== B.length) console.log(`판 수 다름: 기준 ${A.length} / 지금 ${B.length}`);
if (!diffs.length && A.length === B.length) { console.log(`같음: ${A.length}판 전부 기준값과 동일 (동작 변화 0)`); process.exit(0); }
const field = ["번호", "아군", "적군", "승자", "턴", "로그 줄", "스펙 해시", "로그 해시"];
const why = (a, b) => { const x = a.split("\t"), y = b.split("\t"); return field.filter((_, i) => x[i] !== y[i]).join("·"); };
console.log(`다름: ${diffs.length}판 (기준 ${A.length}판 중)`);
for (const [a, b] of diffs.slice(0, 20)) console.log(`  ${a.split("\t")[0]}  바뀐 칸: ${why(a, b)}\n    기준 ${a}\n    지금 ${b}`);
if (diffs.length > 20) console.log(`  … ${diffs.length - 20}판 더`);
process.exit(1);
