/**
 * 구성요소 기반 분해기(v3, lib/simulator/componentOpsDecoder.ts)로 모든 스킬의 Micro-Op 를 다시 만들어
 * DB 마이그레이션 SQL 로 쓴다.
 *
 *   node scripts/gen-component-ops-sql.mjs [출력 파일]   (기본: drizzle/0040_seed_component_micro_ops.sql)
 *
 * - drizzle/*.sql 을 출력 파일 앞 번호까지 메모리 SQLite 에 적용해 지금 시드 DB 를 만든 뒤 분해한다.
 * - micro_ops_dirty = 1 (포털에서 고쳤거나 Claude 가 직접 작성한 op) 인 스킬은 건드리지 않는다.
 * - 바꾸기 전 op 는 micro_ops_prev_json 칸에 남긴다 (0039 에서 칸 추가).
 * 분해기를 고친 뒤 이 스크립트를 다시 돌리면 같은 파일이 갱신된다 (이미 적용된 DB 에는 새 번호로 내야 함).
 */
import { build } from "esbuild";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const drizzleDir = path.join(appRoot, "drizzle");
const outFile = path.resolve(appRoot, process.argv[2] || "drizzle/0040_seed_component_micro_ops.sql");
const outBase = path.basename(outFile);

const db = new DatabaseSync(":memory:");
for (const f of readdirSync(drizzleDir).filter((x) => x.endsWith(".sql")).sort()) {
  if (f === outBase) continue; // 뒤 번호(원문 고침 0041 등)도 반영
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

const effects = db
  .prepare("SELECT name, category, aliases_json FROM effects")
  .all()
  .map((e) => ({
    name: String(e.name),
    category: String(e.category || ""),
    aliases: (() => {
      try {
        return JSON.parse(e.aliases_json || "[]");
      } catch {
        return [];
      }
    })(),
  }));
const heroes = new Map(db.prepare("SELECT id, name, attack_type FROM heroes").all().map((h) => [String(h.id), h]));
const skills = db
  .prepare(
    "SELECT id, hero_id, form_id, slot, name, kind, raw_excerpt, components_json, micro_ops_json, micro_ops_dirty FROM hero_skills ORDER BY hero_id, form_id, sort_order"
  )
  .all();

const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lines = [
  "-- 구성요소 기반 분해기(v3)로 다시 만든 Micro-Op (scripts/gen-component-ops-sql.mjs 로 생성, 손으로 고치지 말 것)",
  "-- 포털에서 고쳤거나 직접 작성한 op(micro_ops_dirty = 1)는 건드리지 않고, 바꾸기 전 op 는 micro_ops_prev_json 에 남긴다.",
];
let changed = 0;
let same = 0;
let skipped = 0;
for (const s of skills) {
  if (Number(s.micro_ops_dirty) === 1) {
    skipped++;
    continue;
  }
  const h = heroes.get(String(s.hero_id));
  const r = dec.decodeComponentsToMicroOps({
    skill: s,
    siblings: skills.filter((x) => x.hero_id === s.hero_id && x.form_id === s.form_id && x.id !== s.id).map((x) => ({ name: x.name, slot: x.slot, kind: x.kind })),
    effects,
    attackType: /마법|magic/.test(String(h?.attack_type || "")) ? "magic" : "physical",
  });
  const json = JSON.stringify(r.ops);
  if (json === s.micro_ops_json) {
    same++;
    continue;
  }
  changed++;
  lines.push(
    `UPDATE hero_skills SET micro_ops_prev_json = COALESCE(micro_ops_prev_json, micro_ops_json), micro_ops_json = ${q(json)} WHERE id = ${q(s.id)} AND COALESCE(micro_ops_dirty, 0) = 0;`
  );
}
writeFileSync(outFile, lines.join("\n") + "\n", "utf8");
console.log(`${path.relative(appRoot, outFile)}: 바뀜 ${changed}, 같음 ${same}, 직접 작성·포털 수정이라 건너뜀 ${skipped}`);
