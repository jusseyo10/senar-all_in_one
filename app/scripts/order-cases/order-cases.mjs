#!/usr/bin/env node
// 순서 사례 검사 — 사용자가 인게임으로 확정한 발동 순서 사례(cases.ts)를 실제 엔진으로 하나씩 재현해 통과/실패 표를 낸다.
//
//   npm run sim:cases                       전부 (지금 엔진)
//   npm run sim:cases -- --only C07,C14     골라서
//   npm run sim:cases -- --verbose C07      그 사례 로그 전체 출력 (all = 전부)
//   npm run sim:cases -- --md out.md        결과 표를 마크다운으로도 저장
// 끝 코드: 0 = 전부 통과, 1 = 실패 있음
// 준비: app 폴더에서 npm ci 한 번. 데이터는 sim-regression 과 같은 SQL → 메모리 DB → catalog (매번 새로 만듦, 몇 초)
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "../..");
const tmp = path.join(appRoot, ".tmp-sim-regression");
const argv = process.argv.slice(2);
const val = (n) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : undefined; };
const engine = "current"; // 구 엔진(legacy)은 Battle.step 이 없어 강제 행동을 못 넣음 → 지금 엔진만
const only = (val("only") ?? "").split(",").filter(Boolean);
const verbose = (val("verbose") ?? "").split(",").filter(Boolean);
const md = val("md");

mkdirSync(tmp, { recursive: true });
const cat = spawnSync(process.execPath, ["--no-warnings", path.join(appRoot, "scripts/sim-regression/sim-regression.mjs"), "catalog"], { cwd: appRoot, stdio: ["ignore", "pipe", "inherit"] });
if (cat.status !== 0) { console.error("catalog 만들기 실패"); process.exit(1); }

const { build } = await import(pathToFileURL(path.join(appRoot, "node_modules/esbuild/lib/main.js")).href);
const bundle = path.join(tmp, `order-cases-${engine}.cjs`);
await build({
  entryPoints: [path.join(here, "run.ts")], bundle: true, platform: "node", format: "cjs", target: "node22",
  outfile: bundle, alias: { "@": appRoot }, nodePaths: [path.join(appRoot, "node_modules")], logLevel: "error",
});
const out = path.join(tmp, `order-cases-${engine}.json`);
const r = spawnSync(process.execPath, ["--stack-size=8000", bundle, path.join(tmp, "catalog.json"), out, JSON.stringify({ only, verbose })], { stdio: ["ignore", "inherit", "inherit"] });
if (r.status !== 0) { console.error("실행 실패"); process.exit(1); }
const { rows, cases } = JSON.parse(readFileSync(out, "utf8"));
const byId = Object.fromEntries(cases.map((c) => [c.id, c]));

console.log("\n순서 사례 검사 (지금 엔진)");
for (const row of rows) {
  console.log(`${row.ok ? "✅" : "❌"} ${row.id} ${row.title}`);
  if (!row.ok || verbose.length) {
    console.log(`     기대: ${byId[row.id].expect}`);
    for (const n of row.notes) console.log(`     → ${n}`);
    if (row.error) console.log(`     오류: ${row.error}`);
    if (row.trail.length) console.log(`     찾은 줄: ${row.trail.join(" / ")}`);
  }
  if (row.dump) for (const l of row.dump) console.log(`       ${l.slice(0, 300)}`);
}
const pass = rows.filter((x) => x.ok).length;
console.log(`\n통과 ${pass}/${rows.length}`);
if (md) {
  const lines = ["| 사례 | 내용 | 기대 순서 | 확정 | 결과 |", "|---|---|---|---|---|"];
  for (const row of rows) {
    const c = byId[row.id];
    lines.push(`| ${row.id} | ${c.title} | ${c.expect} | ${c.source} | ${row.ok ? "✅ 통과" : `❌ ${[...row.notes, row.error ?? ""].filter(Boolean).join("; ")}`} |`);
  }
  writeFileSync(md, lines.join("\n") + "\n");
}
process.exit(pass === rows.length ? 0 : 1);
