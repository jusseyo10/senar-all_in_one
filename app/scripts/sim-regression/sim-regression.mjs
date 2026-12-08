#!/usr/bin/env node
// 엔진 회귀 확인(안전망) — "바꾸기 전과 후의 전투 결과가 한 글자도 안 다른가?" 를 한 번에 답한다.
//
//   npm run sim:save                 지금 코드로 기준값 저장 (scripts/sim-regression/baseline/base.*)
//   npm run sim:check                지금 코드를 저장된 기준값과 비교
//   npm run sim:vs -- main           git 의 다른 지점(main, 커밋 해시, 브랜치)과 지금 코드를 바로 비교
//   npm run sim:legacy               보관한 구 엔진(lib/simulator-legacy, D 전)과 지금 엔진을 같은 데이터로 바로 비교
//   npm run sim:save -- --engine legacy   구 엔진으로 기준값(정답) 다시 만들기 (main 에 데이터·엔진 변경이 들어온 뒤)
//
// 옵션: --name <이름>   기준값 이름 (기본 base)
//       --mixed <N>    저장 덱 무작위 판 수 (기본 300)
//       --five <N>     5대5 만 판 수 (기본 100)
//       --no-debug     디버그 프리셋 3대3 25판 빼기
//       --dump <키,…>  그 판의 로그 전체를 .tmp-sim-regression/dump-<키>.json 으로 꺼내기 (예: mix-12)
//       --quick        30판만 (섞음 20 + 5대5 10, 디버그 빼고) 빠르게
//       --engine legacy  lib/simulator 대신 lib/simulator-legacy(구 엔진)로 돌리기 (save·check)
// 끝 코드: 0 = 같음, 1 = 다름(또는 오류), 2 = 사용법 오류
// 준비: app 폴더에서 npm ci 한 번. Node 22.13 이상(내장 node:sqlite 사용, 파이썬·wrangler 불필요)
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { gzipSync, gunzipSync } from "node:zlib";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "../..");
const repoRoot = path.resolve(appRoot, "..");
const tmpRoot = path.join(appRoot, ".tmp-sim-regression");
const baselineDir = path.join(here, "baseline");

// ---------- 인자 ----------
const argv = process.argv.slice(2);
const cmd = argv[0];
const flag = (n) => argv.includes(`--${n}`);
const val = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const quick = flag("quick");
const opts = {
  mixed: Number(val("mixed", quick ? 20 : 300)),
  five: Number(val("five", quick ? 10 : 100)),
  debug: !flag("no-debug") && !quick,
  recheck: quick ? 3 : 10,
  lightCheck: quick ? 3 : 20,
  dump: (val("dump", "") || "").split(",").filter(Boolean),
};
const name = val("name", "base");
const engineArg = val("engine", "current");
if (!["current", "legacy"].includes(engineArg)) { console.error("--engine 은 current 또는 legacy"); process.exit(2); }
if (!["save", "check", "vs", "legacy", "catalog"].includes(cmd) || (cmd === "vs" && !argv[1])) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 18).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
  process.exit(2);
}

const sha = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const git = (args, cwd = repoRoot) => { const r = spawnSync("git", args, { cwd, encoding: "utf8" }); return r.status === 0 ? r.stdout.trim() : ""; };

// ---------- 1. SQL → 메모리 DB (start-local.mjs 와 같은 순서) ----------
async function buildDb(app) {
  const { DatabaseSync } = await import("node:sqlite");
  const src = readFileSync(path.join(app, "scripts/start-local.mjs"), "utf8");
  const order = []; const seen = new Set();
  const re = /runD1Sql(AllowFail)?\("([^"]+)"\)|file: "([^"]+)"([^\n]*)/g;
  for (let m; (m = re.exec(src)); ) {
    const file = m[2] || m[3];
    const allowFail = m[2] ? !!m[1] : /allowFail:\s*true/.test(m[4] || "");
    if (seen.has(file)) continue; seen.add(file); order.push({ file, allowFail });
  }
  const db = new DatabaseSync(":memory:");
  const sqlHash = createHash("sha1");
  let applied = 0;
  for (const { file, allowFail } of order) {
    const p = path.join(app, "drizzle", file);
    if (!existsSync(p)) continue;
    const sql = readFileSync(p, "utf8");
    sqlHash.update(file).update(sql);
    try { db.exec(sql); applied++; } catch (e) {
      if (allowFail) continue;
      throw new Error(`SQL 적용 실패: ${file}: ${e.message}`);
    }
  }
  const drizzleFiles = readdirSync(path.join(app, "drizzle")).filter((f) => f.endsWith(".sql"));
  const notLinked = drizzleFiles.filter((f) => !seen.has(f));
  return { db, applied, sqlHash: sqlHash.digest("hex").slice(0, 12), notLinked };
}

// ---------- 2. catalog (catalog API 와 같은 모양) ----------
function buildCatalog(db) {
  const q = (s) => db.prepare(s).all().map((r) => ({ ...r }));
  const pj = (v, fb) => { try { return typeof v === "string" && v ? JSON.parse(v) : fb; } catch { return fb; } };
  const heroes = q("SELECT * FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name");
  const forms = q("SELECT id, hero_id, form, image_path, base_stats_json, transcendence_json, potentials_json FROM hero_forms ORDER BY hero_id, form");
  const skills = q("SELECT id, form_id, hero_id, sort_order, slot, kind, name, cooldown_seconds, awakening_gauge_cost, icon_path, components_json, raw_excerpt, micro_ops_json, micro_ops_dirty, micro_ops_comment FROM hero_skills ORDER BY sort_order");
  for (const h of heroes) { h.forms = forms.filter((f) => f.hero_id === h.id); h.skills = skills.filter((s) => s.hero_id === h.id); }
  const gearSets = q("SELECT * FROM gear_sets ORDER BY id");
  for (const g of gearSets) { g.two_set_stats = pj(g.two_set_stats_json, {}); g.four_set_stats = pj(g.four_set_stats_json, {}); }
  const accessories = q("SELECT * FROM accessories ORDER BY category, base_name, grade DESC");
  for (const a of accessories) { a.base_stats = pj(a.base_stats_json, {}); a.parsed_stats = pj(a.parsed_stats_json, {}); }
  const pets = q("SELECT * FROM pets ORDER BY rarity, name");
  for (const p of pets) { p.cheer_stats = pj(p.cheer_stats_json, {}); p.skill_levels = pj(p.skill_levels_json, {}); }
  return { heroes, gearSets, accessories, pets, effects: q("SELECT * FROM effects"), decks: q("SELECT * FROM decks ORDER BY updated_at DESC, id") };
}

// ---------- 3. 엔진 번들 + 실행 ----------
// 구 엔진: harness·guideCatalog 등이 부르는 @/lib/simulator/* 를 @/lib/simulator-legacy/* 로 돌린다.
// 구 엔진 폴더 안의 상대 경로(./x, ../guideCatalog)는 그대로라서 엔진 파일은 원본과 한 글자도 안 다르다.
const engineDirName = (engine) => (engine === "legacy" ? "simulator-legacy" : "simulator");
function legacyPlugin() {
  return {
    name: "sim-legacy-engine",
    setup(b) {
      b.onResolve({ filter: /^@\/lib\/simulator\// }, async (args) => {
        const r = await b.resolve(args.path.replace("@/lib/simulator/", "@/lib/simulator-legacy/"), { kind: args.kind, resolveDir: args.resolveDir, importer: args.importer });
        return r.errors.length ? { errors: r.errors } : { path: r.path };
      });
    },
  };
}

async function runAt(app, label, engine = "current") {
  if (engine === "legacy" && !existsSync(path.join(app, "lib/simulator-legacy"))) throw new Error(`구 엔진 폴더가 없습니다: ${path.join(app, "lib/simulator-legacy")}`);
  const work = path.join(tmpRoot, label);
  mkdirSync(work, { recursive: true });
  process.stdout.write(`[${label}] SQL 적용 중… `);
  const { db, applied, sqlHash, notLinked } = await buildDb(app);
  const catalog = buildCatalog(db);
  const catJson = JSON.stringify(catalog);
  const catPath = path.join(work, "catalog.json");
  writeFileSync(catPath, catJson);
  console.log(`SQL ${applied}개, 영웅 ${catalog.heroes.length}명, 덱 ${catalog.decks.length}개`);
  if (notLinked.length) console.log(`  ⚠ start-local.mjs 에 연결 안 된 SQL: ${notLinked.join(", ")}`);

  const { build } = await import(pathToFileURL(path.join(appRoot, "node_modules/esbuild/lib/main.js")).href);
  const bundle = path.join(work, "harness.cjs");
  await build({
    entryPoints: [path.join(here, "harness.ts")], bundle: true, platform: "node", format: "cjs", target: "node22",
    outfile: bundle, alias: { "@": app }, nodePaths: [path.join(appRoot, "node_modules")], logLevel: "error",
    plugins: engine === "legacy" ? [legacyPlugin()] : [],
  });
  const out = path.join(work, "result.json");
  process.stdout.write(`[${label}] ${engine === "legacy" ? "구 엔진(lib/simulator-legacy)" : "엔진(lib/simulator)"} 전투 실행 중 (섞음 ${opts.mixed} + 5대5 ${opts.five}${opts.debug ? " + 디버그 25" : ""}판)…\n`);
  const r = spawnSync(process.execPath, ["--stack-size=8000", bundle, catPath, out, JSON.stringify(opts)], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) throw new Error(`전투 실행 실패 (끝 코드 ${r.status})`);
  const res = JSON.parse(readFileSync(out, "utf8"));
  const engineSrc = createHash("sha1");
  const engDir = path.join(app, "lib", engineDirName(engine));
  for (const f of readdirSync(engDir).sort()) if (/\.(ts|tsx)$/.test(f)) engineSrc.update(f).update(readFileSync(path.join(engDir, f)));
  res.meta = {
    commit: git(["rev-parse", "--short", "HEAD"], app) || "?", dirty: !!git(["status", "--porcelain", "--", "lib", "seed", "drizzle"], app),
    date: new Date().toISOString(), node: process.version, sqlHash, catalogHash: sha(catJson), engineHash: engineSrc.digest("hex").slice(0, 12),
    opts: { mixed: opts.mixed, five: opts.five, debug: opts.debug }, engine,
  };
  for (const [k, logs] of Object.entries(res.dumps || {})) { const p = path.join(tmpRoot, `dump-${label}-${k}.json`); writeFileSync(p, JSON.stringify(logs, null, 1)); console.log(`  로그 꺼냄: ${path.relative(appRoot, p)}`); }
  console.log(`[${label}] ${res.rows.length}판 끝 (${(res.ms / 1000).toFixed(1)}초)`);
  return res;
}

// ---------- 4. 저장·읽기 ----------
const COLS = ["key", "set", "ally", "enemy", "seed", "units", "winner", "reason", "turns", "sec", "lines", "spec", "log", "result"];
function toTsv(res) {
  const m = res.meta;
  return [`# commit=${m.commit}${m.dirty ? "+수정중" : ""} date=${m.date} node=${m.node} sql=${m.sqlHash} catalog=${m.catalogHash} engine=${m.engineHash}${m.engine === "legacy" ? "(구 엔진)" : ""} opts=${JSON.stringify(m.opts)}`,
    COLS.join("\t"), ...res.rows.map((r) => COLS.map((c) => r[c] ?? "").join("\t"))].join("\n") + "\n";
}
function save(res, nm) {
  mkdirSync(baselineDir, { recursive: true });
  writeFileSync(path.join(baselineDir, `${nm}.tsv`), toTsv(res));
  writeFileSync(path.join(baselineDir, `${nm}.lines.json.gz`), gzipSync(JSON.stringify({ meta: res.meta, lines: res.lines })));
}
function load(nm) {
  const tsvP = path.join(baselineDir, `${nm}.tsv`);
  if (!existsSync(tsvP)) { console.error(`기준값이 없습니다: ${path.relative(appRoot, tsvP)} → 먼저 npm run sim:save`); process.exit(2); }
  const g = path.join(baselineDir, `${nm}.lines.json.gz`);
  const extra = existsSync(g) ? JSON.parse(gunzipSync(readFileSync(g)).toString("utf8")) : { lines: {}, meta: {} };
  const txt = readFileSync(tsvP, "utf8").split("\n").filter(Boolean);
  const rows = txt.filter((l) => !l.startsWith("#")).slice(1).map((l) => Object.fromEntries(l.split("\t").map((v, i) => [COLS[i], v])));
  return { rows, lines: extra.lines, meta: extra.meta, header: txt[0] };
}

// ---------- 5. 비교 ----------
function compare(before, after, beforeLabel, afterLabel) {
  const norm = (r) => Object.fromEntries(COLS.map((c) => [c, String(r[c] ?? "")]));
  const B = new Map(before.rows.map((r) => [r.key, norm(r)]));
  const diffs = []; let same = 0;
  for (const r0 of after.rows) {
    const a = norm(r0), b = B.get(a.key);
    if (!b) { diffs.push({ key: a.key, fields: ["(기준값에 없는 판)"] }); continue; }
    B.delete(a.key);
    const fields = COLS.filter((c) => a[c] !== b[c]);
    if (!fields.length) { same++; continue; }
    let firstLine = null;
    const lb = before.lines?.[a.key], la = after.lines?.[a.key];
    if (lb && la) { const n = Math.max(lb.length, la.length); for (let i = 0; i < n; i++) if (lb[i] !== la[i]) { firstLine = i; break; } }
    diffs.push({ key: a.key, fields, b, a, firstLine });
  }
  for (const k of B.keys()) diffs.push({ key: k, fields: ["(지금 결과에 없는 판)"] });

  const bm = before.meta || {}, am = after.meta || {};
  console.log("\n================ 비교 결과 ================");
  const eng = (m) => `${m.engineHash ?? "?"}${m.engine === "legacy" ? "(구 엔진)" : ""}`;
  console.log(`전: ${beforeLabel}  커밋 ${bm.commit ?? "?"}  SQL ${bm.sqlHash ?? "?"}  엔진 ${eng(bm)}`);
  console.log(`후: ${afterLabel}  커밋 ${am.commit ?? "?"}${am.dirty ? "(+수정중)" : ""}  SQL ${am.sqlHash ?? "?"}  엔진 ${eng(am)}`);
  if (bm.sqlHash && am.sqlHash && bm.sqlHash !== am.sqlHash) console.log("⚠ SQL(DB 데이터)도 달라졌습니다. 아래 차이가 엔진이 아니라 데이터 때문일 수 있습니다.");
  if (after.unstable?.length) console.log(`⚠ 같은 판을 두 번 돌렸는데 결과가 다름(숨은 흔들림): ${after.unstable.join(", ")}`);
  if (after.lightMismatch?.length) console.log(`⚠ 사진 끈 실행(몬테카를로 방식)과 승자·턴이 다름: ${after.lightMismatch.join(", ")}`);
  const errors = after.rows.filter((r) => r.winner === "ERROR");
  if (errors.length) console.log(`⚠ 실행 오류 ${errors.length}판: ${errors.slice(0, 5).map((r) => `${r.key}(${r.reason})`).join(", ")}`);

  if (!diffs.length) {
    console.log(`\n✅ 같음: ${same}/${after.rows.length}판 전부 로그·상태 사진·결과 해시가 한 글자도 안 다릅니다.`);
    return 0;
  }
  const byField = {}; for (const d of diffs) for (const f of d.fields) byField[f] = (byField[f] || 0) + 1;
  const winnerChanged = diffs.filter((d) => d.fields.includes("winner")).length;
  console.log(`\n❌ 다름: ${diffs.length}/${after.rows.length}판 (승자 바뀜 ${winnerChanged}판)`);
  console.log(`   달라진 칸: ${Object.entries(byField).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  console.log("   (spec=컴파일된 팀 값, log=로그 줄·사진, result=최종 사진·통계)");
  // 로그까지 달라진 판을 먼저 (컴파일 값만 달라진 판은 뒤로)
  diffs.sort((x, y) => Number(x.fields.includes("log") ? 0 : 1) - Number(y.fields.includes("log") ? 0 : 1));
  for (const d of diffs.slice(0, 10)) {
    if (!d.b) { console.log(`   - ${d.key}: ${d.fields[0]}`); continue; }
    const ch = d.fields.filter((f) => !["spec", "log", "result"].includes(f)).map((f) => `${f} ${d.b[f]}→${d.a[f]}`);
    console.log(`   - ${d.key} [${d.a.ally} vs ${d.a.enemy}] ${ch.join(", ") || "숫자는 같고 내용만 다름"}${d.firstLine != null ? ` · 처음 달라진 로그 줄 #${d.firstLine}` : ""}${d.fields.includes("spec") ? " · 컴파일 결과부터 다름" : ""}`);
  }
  if (diffs.length > 10) console.log(`   … 외 ${diffs.length - 10}판`);
  console.log(`\n자세히 보기: 같은 명령에 --dump ${diffs[0].key} 를 붙이면 그 판 로그 전체를 .tmp-sim-regression 에 꺼냅니다 (sim:vs 는 전·후 둘 다, sim:check 는 지금 코드만).`);
  return 1;
}

// ---------- 6. 다른 git 지점을 임시 폴더에 꺼내기 ----------
function checkoutRef(ref) {
  const commit = git(["rev-parse", "--verify", `${ref}^{commit}`]);
  if (!commit) { console.error(`git 에서 '${ref}' 를 찾지 못했습니다. (git fetch 를 먼저 해 보세요)`); process.exit(2); }
  const dir = path.join(os.tmpdir(), `sim-regression-${commit.slice(0, 10)}`);
  if (!existsSync(path.join(dir, "app", "lib"))) {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    // worktree 대신 git archive → 저장소 상태를 건드리지 않음
    const want = ["app/lib", "app/seed", "app/drizzle", "app/scripts/start-local.mjs", "app/tsconfig.json"].filter((p) => spawnSync("git", ["cat-file", "-e", `${commit}:${p}`], { cwd: repoRoot }).status === 0);
    const tar = spawnSync("git", ["archive", "--format=tar", commit, ...want], { cwd: repoRoot, maxBuffer: 1 << 30 });
    if (tar.status !== 0) { console.error(String(tar.stderr)); process.exit(1); }
    const x = spawnSync("tar", ["-x", "-C", dir], { input: tar.stdout, maxBuffer: 1 << 30 });
    if (x.status !== 0) { console.error("tar 풀기 실패", String(x.stderr)); process.exit(1); }
  }
  return { app: path.join(dir, "app"), commit: commit.slice(0, 7) };
}

// ---------- 실행 ----------
try {
  if (cmd === "catalog") {
    // 순서 사례 검사(scripts/order-cases)용: DB → catalog.json 만 만들고 끝
    mkdirSync(tmpRoot, { recursive: true });
    const { db } = await buildDb(appRoot);
    const out = path.join(tmpRoot, "catalog.json");
    writeFileSync(out, JSON.stringify(buildCatalog(db)));
    console.log(`catalog → ${path.relative(appRoot, out)}`);
    process.exit(0);
  }
  if (cmd === "save") {
    const res = await runAt(appRoot, engineArg === "legacy" ? "legacy" : "now", engineArg);
    save(res, name);
    const errors = res.rows.filter((r) => r.winner === "ERROR").length;
    console.log(`\n기준값 저장: scripts/sim-regression/baseline/${name}.tsv (${res.rows.length}판, 오류 ${errors}판${res.unstable.length ? `, ⚠ 흔들림 ${res.unstable.length}판` : ""})`);
    process.exit(res.unstable.length ? 1 : 0);
  }
  if (cmd === "check") {
    const base = load(name);
    if (base.meta?.opts) Object.assign(opts, base.meta.opts);
    const res = await runAt(appRoot, engineArg === "legacy" ? "legacy" : "now", engineArg);
    process.exit(compare(base, res, `기준값 '${name}'`, engineArg === "legacy" ? "구 엔진" : "지금 코드"));
  }
  if (cmd === "vs") {
    const { app, commit } = checkoutRef(argv[1]);
    const before = await runAt(app, `ref-${commit}`);
    before.meta.commit = commit; before.meta.dirty = false;
    const after = await runAt(appRoot, "now");
    process.exit(compare(before, after, argv[1], "지금 코드"));
  }
  if (cmd === "legacy") {
    // 같은 데이터(지금 SQL·seed)로 구 엔진 vs 지금 엔진. 기준값 파일 없이 바로 비교
    const before = await runAt(appRoot, "legacy", "legacy");
    const after = await runAt(appRoot, "now", "current");
    process.exit(compare(before, after, "구 엔진(lib/simulator-legacy)", "지금 엔진(lib/simulator)"));
  }
} catch (e) {
  console.error("\n오류:", e.message);
  process.exit(1);
}
