#!/usr/bin/env node
// 공성전(PvE) 시험 실행 — 요일별 3라운드 전투를 실제 엔진으로 돌려 라운드 전이·HP 하한·감쇄·누적 피해를 확인한다.
//
//   npm run sim:siege                        7요일 전부 (기본 아군 5인)
//   npm run sim:siege -- --day mon           하루만
//   npm run sim:siege -- --day mon --log     그 판 로그 전체
//   npm run sim:siege -- --ally 아일린,파이,에반,리,이브   아군 바꾸기 (이름[:형태[:초월]])
//   npm run sim:siege -- --dump-enemies      적군 컴파일 결과(스킬 카드 요약)만
// 준비: app 폴더에서 npm ci 한 번. 데이터는 sim-regression 과 같은 SQL → 메모리 DB → catalog
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "../..");
const tmp = path.join(appRoot, ".tmp-sim-regression");
mkdirSync(tmp, { recursive: true });
const cat = spawnSync(process.execPath, ["--no-warnings", path.join(appRoot, "scripts/sim-regression/sim-regression.mjs"), "catalog"], { cwd: appRoot, stdio: ["ignore", "pipe", "inherit"] });
if (cat.status !== 0) { console.error("catalog 만들기 실패"); process.exit(1); }
const { build } = await import(pathToFileURL(path.join(appRoot, "node_modules/esbuild/lib/main.js")).href);
const bundle = path.join(tmp, "pve-siege.cjs");
await build({
  entryPoints: [path.join(here, "run.ts")], bundle: true, platform: "node", format: "cjs", target: "node22",
  outfile: bundle, alias: { "@": appRoot }, nodePaths: [path.join(appRoot, "node_modules")], logLevel: "error",
});
const r = spawnSync(process.execPath, ["--stack-size=8000", bundle, path.join(tmp, "catalog.json"), JSON.stringify(process.argv.slice(2))], { stdio: "inherit" });
process.exit(r.status ?? 1);
