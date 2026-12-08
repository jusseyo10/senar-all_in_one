// 엔진 회귀 확인(안전망) — 전투를 고정 시드로 돌리고 판마다 해시를 남긴다.
// sim-regression.mjs 가 esbuild 로 이 파일을 번들해서 실행한다. 직접 실행하지 말 것.
// 입력: argv[2]=catalog.json, argv[3]=결과 json 경로, argv[4]=JSON 옵션 문자열
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { compileTeamSetup } from "@/lib/simulator/compiler";
import * as engine from "@/lib/simulator/battleEngine";
const { runNvsNBattle } = engine;
import { DEFAULT_SIM_TUNING } from "@/lib/simulator/simTypes";
import { makeDefaultTeam, FORMATIONS_5, formationCounts } from "@/lib/guideCatalog";
import { DEBUG_PRESETS_3V3, buildDebugTeamConfig } from "@/lib/simulator/debugPresets";
import timingSeed from "@/seed/op-timing.seed.json";
import ruleSeed from "@/seed/dispel-rule.seed.json";
import { isOpTiming } from "@/lib/simulator/opTiming";
import { isDispelRule } from "@/lib/simulator/dispelRules";

const [catPath, outPath, optStr] = process.argv.slice(2);
const opt = JSON.parse(optStr || "{}") as { mixed: number; five: number; debug: boolean; recheck: number; dump: string[]; lightCheck: number };
const cat = JSON.parse(readFileSync(catPath, "utf8"));
const catalog: any = {
  heroes: cat.heroes, gearSets: cat.gearSets, accessories: cat.accessories, pets: cat.pets, effects: cat.effects,
  opTiming: Object.fromEntries(Object.entries(timingSeed as any).filter(([, v]) => isOpTiming(v as any))),
  dispelRules: Object.fromEntries(Object.entries(ruleSeed as any).filter(([, v]) => isDispelRule(v as any))),
};
const H = (v: unknown) => createHash("sha1").update(typeof v === "string" ? v : JSON.stringify(v)).digest("hex").slice(0, 12);
const sj = (r: any, fb: any) => { if (!r) return fb; try { return JSON.parse(r); } catch { return fb; } };

// 저장 덱 → 팀 목록 (기존 tools/sim-regression/harness.ts 와 같은 방식이라 예전 결과와 비교 가능)
function teams(d: any): any[] {
  const size = d.content_type === "길드전" ? 3 : 5;
  const base = makeDefaultTeam(0, d.title || "팀", size as any);
  const parsed = sj(d.teams_json, []);
  if (Array.isArray(parsed) && parsed.length) return parsed.map((t: any, i: number) => ({ ...makeDefaultTeam(i, `${d.title} (${i + 1}팀)`, size as any), ...t, reservedSkills: Array.isArray(t.reservedSkills) ? t.reservedSkills : [], timelineSkills: Array.isArray(t.timelineSkills) ? t.timelineSkills : [] }));
  const ls = sj(d.slots_json, []), sk = sj(d.skill_order_json, []);
  return [{ ...base, formation: d.formation || base.formation, petName: d.pet_name || "", slots: ls.length ? ls : base.slots, reservedSkills: sk.slice(0, 3), timelineSkills: sk.length > 3 ? sk : [] }];
}
type Team = { id: string; team: any; size: number };
const all: Team[] = [];
for (const d of cat.decks) teams(d).forEach((t, i) => { const n = t.slots.filter((s: any) => s.heroId).length; if (n) all.push({ id: `${d.id}#${i}`, team: t, size: d.content_type === "길드전" ? 3 : 5 }); });
all.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

type Case = { key: string; set: string; ally: Team; enemy: Team; seed: number };
const cases: Case[] = [];
{ // 1) 섞음: 저장 덱 무작위 (예전 도구와 같은 난수·시드)
  let x = 12345; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let k = 0; k < opt.mixed; k++) { const a = all[Math.floor(rnd() * all.length)], e = all[Math.floor(rnd() * all.length)]; cases.push({ key: `mix-${k}`, set: "섞음", ally: a, enemy: e, seed: 1000 + k }); }
}
{ // 2) 5대5: 저장 덱이 전부 길드전 3인이라, 덱 두 개의 영웅(장비·초월 그대로)을 합쳐 5명 팀을 만든다
  let x = 777; const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const pick = () => all[Math.floor(rnd() * all.length)];
  const make5 = (): Team => {
    const a = pick(), b = pick();
    const used = new Set<string>(); const members: any[] = [];
    for (const s of [...a.team.slots, ...b.team.slots]) if (s.heroId && !used.has(s.heroId) && members.length < 5) { used.add(s.heroId); members.push(s); }
    for (let guard = 0; members.length < 5 && guard < 50; guard++) for (const s of pick().team.slots) if (s.heroId && !used.has(s.heroId) && members.length < 5) { used.add(s.heroId); members.push(s); }
    const formation = FORMATIONS_5[Math.floor(rnd() * FORMATIONS_5.length)];
    const { front } = formationCounts(formation);
    const base = makeDefaultTeam(0, `${a.id}+${b.id}`, 5);
    return { id: `${a.id}+${b.id}`, size: 5, team: { ...base, ...a.team, formation, timelineSkills: [], slots: members.map((m, i) => ({ ...m, slot: i + 1, position: i < front ? "전열" : "후열" })) } };
  };
  if (all.length) for (let k = 0; k < opt.five; k++) { const ally = make5(), enemy = make5(); cases.push({ key: `5v5-${k}`, set: "5대5", ally, enemy, seed: 5000 + k }); }
}
if (opt.debug) { // 3) 시뮬레이터 화면의 디버그 프리셋 3대3, 모든 짝(자기 자신 포함)
  DEBUG_PRESETS_3V3.forEach((pa, i) => DEBUG_PRESETS_3V3.forEach((pe, j) => {
    const ally: Team = { id: pa.id, team: buildDebugTeamConfig(pa, catalog, "아군"), size: 3 };
    const enemy: Team = { id: pe.id, team: buildDebugTeamConfig(pe, catalog, "적군"), size: 3 };
    cases.push({ key: `dbg-${i + 1}x${j + 1}`, set: "디버그", ally, enemy, seed: 9000 + i * 10 + j });
  }));
}

function runCase(c: Case, captureSnapshots = true) {
  const ca = compileTeamSetup({ side: "ally", teamConfig: c.ally.team, maxTeamSize: c.ally.size, controlMode: "auto" } as any, catalog);
  const ce = compileTeamSetup({ side: "enemy", teamConfig: c.enemy.team, maxTeamSize: c.enemy.size, controlMode: "auto" } as any, catalog);
  // 5대5 는 tuning 을 안 넘겨 엔진 기본(5대5 300초)을 씀. 화면은 지금 DEFAULT_SIM_TUNING(210초)을 넘김 → 섞음·디버그는 화면과 같게
  const tuning = c.set === "5대5" ? undefined : DEFAULT_SIM_TUNING;
  const params = { allyTeam: ca, enemyTeam: ce, seed: c.seed, tuning, captureSnapshots };
  // SIM_STEP=1: runNvsNBattle 대신 Battle.step() 을 하나씩 불러 돌림 (D 4단계 입구 확인). 단계별 newLogs 를 이으면 전체 로그와 같아야 함
  const BattleCls = (engine as any).Battle;
  if (process.env.SIM_STEP === "1" && BattleCls) {
    const b = new BattleCls(params);
    const joined: any[] = [];
    while (!b.done) joined.push(...b.step().newLogs);
    const r: any = b.result();
    if (joined.length !== r.logs.length || joined.some((l, i) => l !== r.logs[i])) throw new Error(`${c.key}: step 로그 이음이 전체 로그와 다름`);
    return { ca, ce, r };
  }
  const r: any = runNvsNBattle(params);
  return { ca, ce, r };
}
function summarize(c: Case) {
  try {
    const { ca, ce, r } = runCase(c);
    const logs: any[] = r.logs || [];
    // 줄마다 해시(로그 글자 + 상태 사진 + 큐 기록까지 한 줄 전체) → 어디서 처음 달라졌는지 찾는 데 씀
    const lineHashes = logs.map((l) => H(l).slice(0, 8));
    return {
      row: {
        key: c.key, set: c.set, ally: c.ally.id, enemy: c.enemy.id, seed: c.seed,
        units: `${ca.units.length}:${ce.units.length}`, winner: r.winner, reason: r.reason, turns: r.totalTurns, sec: r.elapsedSec, lines: logs.length,
        spec: H([ca.units, ce.units]),            // 컴파일된 팀(엔진에 들어가는 값)
        log: H(logs),                              // 로그 전체(글자·숫자·사진·큐)
        result: H({ ...r, logs: undefined }),      // 최종 사진·영웅별 통계·승자 등 나머지 전부
      },
      lineHashes, logs,
    };
  } catch (err: any) {
    return { row: { key: c.key, set: c.set, ally: c.ally.id, enemy: c.enemy.id, seed: c.seed, winner: "ERROR", reason: String(err?.message || err).slice(0, 120) }, lineHashes: [], logs: [] };
  }
}

const t0 = Date.now();
const rows: any[] = []; const lines: Record<string, string[]> = {}; const dumps: Record<string, any> = {};
cases.forEach((c, i) => {
  const s = summarize(c);
  rows.push(s.row); lines[c.key] = s.lineHashes;
  if (opt.dump.includes(c.key)) dumps[c.key] = s.logs; // 로그 줄 그대로 전부
  if ((i + 1) % 50 === 0) process.stderr.write(`  ${i + 1}/${cases.length}판 (${((Date.now() - t0) / 1000).toFixed(0)}초)\n`);
});

// 같은 판을 다시 돌려도 같은가? (전역 상태·Math.random·시계 같은 숨은 흔들림 확인)
const unstable: string[] = [];
for (const c of cases.slice(0, opt.recheck)) { const s = summarize(c); const o = rows.find((r) => r.key === c.key); if (s.row.log !== o.log || s.row.result !== o.result) unstable.push(c.key); }
// 사진 끈 실행(몬테카를로 방식)도 승자·턴·통계가 같은가?
const lightMismatch: string[] = [];
for (const c of cases.slice(0, opt.lightCheck)) {
  try { const { r } = runCase(c, false); const o = rows.find((x) => x.key === c.key); if (r.winner !== o.winner || r.totalTurns !== o.turns || r.elapsedSec !== o.sec) lightMismatch.push(c.key); } catch { lightMismatch.push(c.key); }
}
writeFileSync(outPath, JSON.stringify({ decks: all.length, rows, lines, dumps, unstable, lightMismatch, ms: Date.now() - t0 }));
