/**
 * DB 에 이미 들어 있는 Micro-Op 에 '스킬 강화 전 값'(upgradeBase)을 붙이는 SQL 을 만든다 (C 1.5단계, 2026-12-06).
 *
 *   node scripts/gen-upgrade-base-sql.mjs [출력 파일]   (기본: drizzle/0056_micro_ops_upgrade_base.sql)
 *
 * - start-local.mjs 와 같은 순서로 drizzle SQL 을 메모리 SQLite 에 적용해 지금 DB 를 만든다 (출력 파일은 뺌).
 * - 분해기(componentOpsDecoder)로 스킬을 다시 분해해, 같은 id 의 op 가 '강화 후 값이 DB 와 같고' upgradeBase 가 있으면
 *   그 upgradeBase 만 DB op 에 붙인다. 다른 칸은 건드리지 않는다.
 * - SQL 은 micro_ops_json 이 만들 때와 똑같을 때만 바꾼다 (포털에서 고친 스킬은 그대로).
 */
import { build } from "esbuild";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const drizzleDir = path.join(appRoot, "drizzle");
const outFile = path.resolve(appRoot, process.argv[2] || "drizzle/0056_micro_ops_upgrade_base.sql");
const outBase = path.basename(outFile);

// start-local.mjs 에 적힌 순서 (runD1Sql("…") 와 extraMigrations 의 file: "…")
const startLocal = readFileSync(path.join(appRoot, "scripts/start-local.mjs"), "utf8");
const order = [];
for (const m of startLocal.matchAll(/runD1Sql(?:AllowFail)?\("([^"]+)"\)|file:\s*"([^"]+)"/g)) {
  const f = m[1] || m[2];
  if (f && !order.includes(f) && f !== outBase) order.push(f);
}
const db = new DatabaseSync(":memory:");
for (const f of order) {
  try {
    db.exec(readFileSync(path.join(drizzleDir, f), "utf8"));
  } catch (e) {
    console.warn(`[skip] ${f}: ${e.message}`);
  }
}

const tmpDir = path.join(appRoot, ".tmp-sim-test");
mkdirSync(tmpDir, { recursive: true });
await build({
  entryPoints: [path.join(appRoot, "lib/simulator/componentOpsDecoder.ts")],
  outdir: tmpDir,
  bundle: true,
  format: "esm",
  platform: "node",
  outExtension: { ".js": ".mjs" },
  logLevel: "error",
});
const dec = await import(pathToFileURL(path.join(tmpDir, "componentOpsDecoder.mjs")).href + `?t=${Date.now()}`);
rmSync(tmpDir, { recursive: true, force: true });

const effects = db
  .prepare("SELECT name, category, aliases_json FROM effects")
  .all()
  .map((e) => ({ name: String(e.name), category: String(e.category || ""), aliases: (() => { try { return JSON.parse(e.aliases_json || "[]"); } catch { return []; } })() }));
const heroes = new Map(db.prepare("SELECT id, attack_type FROM heroes").all().map((h) => [String(h.id), h]));
const skills = db
  .prepare("SELECT id, hero_id, form_id, slot, name, kind, raw_excerpt, components_json, micro_ops_json, micro_ops_dirty FROM hero_skills ORDER BY hero_id, form_id, sort_order")
  .all();

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lines = [
  "-- Micro-Op 에 스킬 강화 전 값(upgradeBase)을 붙인다 (scripts/gen-upgrade-base-sql.mjs 로 생성, 손으로 고치지 말 것)",
  "-- 스킬 강화 OFF 면 엔진이 이 값으로 계산한다. micro_ops_json 이 만들 때와 같을 때만 바꿈 (포털에서 고친 스킬은 그대로)",
];
let changed = 0, ops = 0, skipped = 0;
for (const s of skills) {
  let cur;
  try { cur = JSON.parse(s.micro_ops_json || "[]"); } catch { continue; }
  if (!Array.isArray(cur) || !cur.length) continue;
  const h = heroes.get(String(s.hero_id));
  const r = dec.decodeComponentsToMicroOps({
    skill: s,
    siblings: skills.filter((x) => x.hero_id === s.hero_id && x.form_id === s.form_id && x.id !== s.id).map((x) => ({ name: x.name, slot: x.slot, kind: x.kind })),
    effects,
    attackType: /마법|magic/.test(String(h?.attack_type || "")) ? "magic" : "physical",
  });
  const byId = new Map(r.ops.map((o) => [o.id, o]));
  let n = 0;
  const next = cur.map((o) => {
    const d = byId.get(o.id);
    if (!d?.upgradeBase || o.upgradeBase) return o;
    // 강화 후 값(payload·확률)이 DB 와 같아야 같은 op (포털·손으로 고친 값이면 건너뜀)
    if (JSON.stringify(d.payload ?? null) !== JSON.stringify(o.payload ?? null) || d.chancePct !== o.chancePct) {
      skipped++;
      return o;
    }
    n++;
    return { ...o, upgradeBase: d.upgradeBase };
  });
  if (!n) continue;
  changed++;
  ops += n;
  lines.push(`UPDATE hero_skills SET micro_ops_json = ${q(JSON.stringify(next))} WHERE id = ${q(s.id)} AND micro_ops_json = ${q(s.micro_ops_json)};`);
}
writeFileSync(outFile, lines.join("\n") + "\n", "utf8");
console.log(`${path.relative(appRoot, outFile)}: 스킬 ${changed}개 · op ${ops}개에 강화 전 값 추가, 값이 달라 건너뛴 op ${skipped}`);
