// 엔진 회귀 확인(0단계 안전망). run.mjs 가 esbuild 로 묶어서 실행함. 직접 부르지 말 것.
// 고정 시드 전투를 돌리고 판마다 승자·턴·로그 줄 수·스펙 해시·로그 해시(로그 글자 + 줄마다 상태 사진 전부)를 한 줄씩 씀.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { compileTeamSetup } from "@/lib/simulator/compiler";
import { runNvsNBattle } from "@/lib/simulator/battleEngine";
import { DEFAULT_SIM_TUNING } from "@/lib/simulator/simTypes";
import { makeDefaultTeam } from "@/lib/guideCatalog";
import { DEBUG_PRESETS_3V3, buildDebugTeamConfig } from "@/lib/simulator/debugPresets";
import timingSeed from "@/seed/op-timing.seed.json";
import ruleSeed from "@/seed/dispel-rule.seed.json";
import { isOpTiming } from "@/lib/simulator/opTiming";
import { isDispelRule } from "@/lib/simulator/dispelRules";

const [catPath, outPath, nStr, dumpArg] = process.argv.slice(2);
const cat = JSON.parse(readFileSync(catPath, "utf8"));
const catalog: any = {
  heroes: cat.heroes, gearSets: cat.gearSets, accessories: cat.accessories, pets: cat.pets, effects: cat.effects,
  opTiming: Object.fromEntries(Object.entries(timingSeed as any).filter(([, v]) => isOpTiming(v as any))),
  dispelRules: Object.fromEntries(Object.entries(ruleSeed as any).filter(([, v]) => isDispelRule(v as any))),
};
const sj = (r: any, fb: any) => { if (!r) return fb; try { return JSON.parse(r); } catch { return fb; } };
function teams(d: any): any[] {
  const size = d.content_type === "길드전" ? 3 : 5;
  const base = makeDefaultTeam(0, d.title || "팀", size as any);
  const parsed = sj(d.teams_json, []);
  if (Array.isArray(parsed) && parsed.length) return parsed.map((t: any, i: number) => ({ ...makeDefaultTeam(i, `${d.title} (${i + 1}팀)`, size as any), ...t, reservedSkills: Array.isArray(t.reservedSkills) ? t.reservedSkills : [], timelineSkills: Array.isArray(t.timelineSkills) ? t.timelineSkills : [] }));
  const ls = sj(d.slots_json, []), sk = sj(d.skill_order_json, []);
  return [{ ...base, formation: d.formation || base.formation, petName: d.pet_name || "", slots: ls.length ? ls : base.slots, reservedSkills: sk.slice(0, 3), timelineSkills: sk.length > 3 ? sk : [] }];
}
type Entry = { id: string; team: any; size: number };
const all: Entry[] = [];
for (const d of cat.decks) teams(d).forEach((t, i) => { const n = t.slots.filter((s: any) => s.heroId).length; if (n) all.push({ id: `${d.id}#${i}`, team: t, size: d.content_type === "길드전" ? 3 : 5 }); });
all.sort((a, b) => a.id < b.id ? -1 : 1);

let x = 12345;
const rnd = () => (x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

// 5대5: 저장 덱이 전부 길드전(3인)이라, 덱 A 의 빈 칸을 덱 B 의 (겹치지 않는) 영웅으로 채워 5인 팀을 만듦
function make5(a: Entry, b: Entry): Entry | null {
  const t = JSON.parse(JSON.stringify(a.team));
  const used = new Set(t.slots.filter((s: any) => s.heroId).map((s: any) => s.heroId));
  const donors = b.team.slots.filter((s: any) => s.heroId && !used.has(s.heroId));
  for (const s of t.slots) {
    if (s.heroId || !donors.length) continue;
    const d = donors.shift();
    Object.assign(s, { ...d, slot: s.slot, position: s.position });
  }
  if (t.slots.filter((s: any) => s.heroId).length < 5) return null;
  return { id: `${a.id}+${b.id}`, team: t, size: 5 };
}

type Match = { key: string; a: Entry; e: Entry; seed: number };
const matches: Match[] = [];
// A) 저장 덱끼리 무작위 N판 (예전 /tmp 도구와 같은 순서·시드 → 예전 결과와도 비교 가능)
const N = Number(nStr || 300);
for (let k = 0; k < N; k++) {
  const a = all[Math.floor(rnd() * all.length)], e = all[Math.floor(rnd() * all.length)];
  matches.push({ key: `A${k}`, a, e, seed: 1000 + k });
}
// B) 5대5 60판
const five: Entry[] = [];
while (five.length < 60) {
  const m = make5(all[Math.floor(rnd() * all.length)], all[Math.floor(rnd() * all.length)]);
  if (m) five.push(m);
}
for (let k = 0; k < 30; k++) matches.push({ key: `B${k}`, a: five[2 * k], e: five[2 * k + 1], seed: 5000 + k });
for (let k = 0; k < 30; k++) matches.push({ key: `B${30 + k}`, a: five[2 * k + 1], e: five[2 * k], seed: 5100 + k });
// C) 디버그 프리셋(노템·전설 반지) 전부 맞대결 × 시드 2개
for (const pa of DEBUG_PRESETS_3V3) for (const pe of DEBUG_PRESETS_3V3) for (const s of [7, 8]) {
  matches.push({
    key: `C_${pa.id}_${pe.id}_${s}`,
    a: { id: pa.id, team: buildDebugTeamConfig(pa, catalog, "아군"), size: 3 },
    e: { id: pe.id, team: buildDebugTeamConfig(pe, catalog, "적군"), size: 3 },
    seed: 9000 + s,
  });
}

const out: string[] = [];
for (const m of matches) {
  try {
    const ca = compileTeamSetup({ side: "ally", teamConfig: m.a.team, maxTeamSize: m.a.size, controlMode: "auto" } as any, catalog);
    const ce = compileTeamSetup({ side: "enemy", teamConfig: m.e.team, maxTeamSize: m.e.size, controlMode: "auto" } as any, catalog);
    const r: any = runNvsNBattle({ allyTeam: ca, enemyTeam: ce, seed: m.seed, tuning: DEFAULT_SIM_TUNING });
    const h = createHash("sha1").update(JSON.stringify(r.logs)).digest("hex").slice(0, 10);
    const specH = createHash("sha1").update(JSON.stringify([ca.units, ce.units])).digest("hex").slice(0, 10);
    out.push([m.key, m.a.id, m.e.id, r.winner, r.turns ?? r.totalTurns ?? "", (r.logs || []).length, specH, h].join("\t"));
    if (dumpArg && dumpArg.split(",").includes(m.key)) writeFileSync(`${outPath}.${m.key}.json`, JSON.stringify(r));
  } catch (err: any) { out.push([m.key, m.a.id, m.e.id, "ERROR", String(err?.message || err).slice(0, 80)].join("\t")); }
}
writeFileSync(outPath, out.join("\n") + "\n");
console.log("decks", all.length, "battles", matches.length, "errors", out.filter((l) => l.split("\t")[3] === "ERROR").length);
