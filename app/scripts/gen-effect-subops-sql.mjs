/**
 * 효과 사전 sub-op 자동 채움 (lib/simulator/effectSubOps.ts)
 *
 *   node scripts/gen-effect-subops-sql.mjs [출력 파일]   (기본: drizzle/0047_seed_effect_sub_ops.sql)
 *
 * - drizzle/*.sql 을 메모리 SQLite 에 적용해 지금 시드 DB 를 만든 뒤,
 *   효과마다 상세 문형 → sub-op, 모든 스킬 원문 부가효과 상세에서 자리표시 기본값(가장 많이 나온 값)을 채운다.
 * - sub_ops_dirty = 1 (포털에서 고친 값) 인 효과는 건드리지 않는다.
 * effectSubOps.ts 를 고친 뒤 다시 돌리면 같은 파일이 갱신된다 (이미 적용된 DB 에는 start-local 표시 번호를 올려 다시 적용).
 */
import { build } from "esbuild";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const drizzleDir = path.join(appRoot, "drizzle");
const outFile = path.resolve(appRoot, process.argv[2] || "drizzle/0047_seed_effect_sub_ops.sql");
const outBase = path.basename(outFile);

const db = new DatabaseSync(":memory:");
for (const f of readdirSync(drizzleDir).filter((x) => x.endsWith(".sql")).sort()) {
  if (f === outBase) continue;
  try {
    db.exec(readFileSync(path.join(drizzleDir, f), "utf8").replace(/-->\s*statement-breakpoint/g, ""));
  } catch (e) {
    console.warn(`[skip] ${f}: ${e.message}`);
  }
}

const tmpDir = path.join(appRoot, ".tmp-sim-test");
mkdirSync(tmpDir, { recursive: true });
await build({
  entryPoints: [path.join(appRoot, "lib/simulator/effectSubOps.ts")],
  outdir: tmpDir,
  bundle: true,
  format: "esm",
  platform: "node",
  outExtension: { ".js": ".mjs" },
  logLevel: "error",
});
const m = await import(pathToFileURL(path.join(tmpDir, "effectSubOps.mjs")).href + `?t=${Date.now()}`);

const raws = db.prepare("SELECT raw_excerpt FROM hero_skills").all().map((r) => String(r.raw_excerpt || ""));
const effects = db.prepare("SELECT id, name, category, detail_template, sub_ops_json, COALESCE(sub_ops_dirty, 0) AS dirty FROM effects ORDER BY id").all();
// 0047 뒤 번호 파일(0052 등)로 낼 때는 바뀐 효과만 쓴다
const changedOnly = outBase !== "0047_seed_effect_sub_ops.sql";
const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lines = [
  "-- 효과 사전 sub-op 자동 채움 (scripts/gen-effect-subops-sql.mjs 로 생성, 손으로 고치지 말 것)",
  "-- 포털에서 고친 효과(sub_ops_dirty = 1)는 건드리지 않음",
  ...(outBase.startsWith("0052") ? ["-- 0052: 다른 효과를 부여·획득하는 효과를 본체 규칙 + 하위 부여(grant) sub-op 로 나눔 (우위·폭탄·수정 결정·악성 채무·마력 역류·지연 버프·수호령·운명의 실·마력 고치, 사용자 2026-12-06)"] : []),
];
let n = 0;
let skipped = 0;
for (const e of effects) {
  if (Number(e.dirty) === 1) {
    skipped++;
    continue;
  }
  const tpl = String(e.detail_template || "");
  const subs = m.deriveSubOps(String(e.name), String(e.category || ""), tpl);
  const paras = raws.map((r) => m.detailParagraph(r, String(e.name))).filter(Boolean);
  const f = m.fillDefaults(subs, tpl, paras);
  const rec = { subOps: f.subOps, samples: f.samples, ...(Object.keys(f.variants).length ? { variants: f.variants } : {}), auto: true };
  if (changedOnly && JSON.stringify(rec) === String(e.sub_ops_json || "")) continue;
  lines.push(`UPDATE effects SET sub_ops_json = ${q(JSON.stringify(rec))} WHERE id = ${q(e.id)} AND COALESCE(sub_ops_dirty, 0) = 0;`);
  n++;
}
writeFileSync(outFile, lines.join("\n") + "\n");
console.log(`${path.relative(appRoot, outFile)}: 효과 ${n}개 채움, 포털 수정이라 건너뜀 ${skipped}`);
