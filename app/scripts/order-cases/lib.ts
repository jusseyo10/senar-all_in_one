// 순서 사례 검사 도구: 실제 DB 영웅으로 작은 전투를 만들고, 원하는 행동 하나를 강제로 실행한 뒤
// 로그(제목·내용·효과 메모)가 사용자가 확정한 순서대로 나오는지 본다.
import { compileTeamSetup } from "@/lib/simulator/compiler";
import { buildDebugTeamConfig } from "@/lib/simulator/debugPresets";
import { Battle } from "@/lib/simulator/battle/battle";
import { DEFAULT_SIM_TUNING } from "@/lib/simulator/simTypes";
import { isOpTiming } from "@/lib/simulator/opTiming";
import { isDispelRule } from "@/lib/simulator/dispelRules";
import { FORMATIONS_5 } from "@/lib/guideCatalog";
import timingSeed from "@/seed/op-timing.seed.json";
import ruleSeed from "@/seed/dispel-rule.seed.json";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Side = "ally" | "enemy";

let CATALOG: any = null;
export function setCatalog(raw: any) {
  CATALOG = {
    heroes: raw.heroes, gearSets: raw.gearSets, accessories: raw.accessories, pets: raw.pets, effects: raw.effects,
    opTiming: Object.fromEntries(Object.entries(timingSeed as any).filter(([, v]) => isOpTiming(v as any))),
    dispelRules: Object.fromEntries(Object.entries(ruleSeed as any).filter(([, v]) => isDispelRule(v as any))),
  };
}

/** "윤건" = 각성 6초월, "파이:6성" = 6성 6초월, "파이:각성:2" = 각성 2초월, "팔라누스:각성:6:권능의 반지:불사의 반지" = 메인·뒷세공 장신구(base_name, 6등급) */
function member(spec: string) {
  const [name, form = "각성", tr = "6", acc = "", ref = ""] = spec.split(":");
  return { heroId: "", heroName: name, form, transcendence: Number(tr), mainAccName: acc, refAccName: ref, position: "전열" };
}
function teamConfig(specs: string[], side: string) {
  const one = (part: string[]) => {
    const preset: any = { id: side, title: side, tags: [], formation: FORMATIONS_5[0], petName: "", members: part.map(member) };
    return buildDebugTeamConfig(preset, CATALOG, side);
  };
  const a = one(specs.slice(0, 3));
  const b = specs.length > 3 ? one(specs.slice(3)) : null;
  const slots = [...a.slots.filter((s: any) => s.heroId), ...(b ? b.slots.filter((s: any) => s.heroId) : [])].map((s: any, i: number) => ({
    ...s, slot: i + 1, position: i < 2 ? "전열" : "후열",
  }));
  if (slots.length !== specs.length) throw new Error(`영웅을 못 찾음: ${specs.join(", ")} → ${slots.length}명`);
  return { ...a, slots, reservedSkills: [], timelineSkills: [] };
}

export interface Scene {
  b: Battle;
  ctx: any;
  U: (side: Side, name: string) => any;
}

/** 전투를 만들고 시작(개전 큐)까지 돌린다 */
/** accGrade: 아군 메인 장신구 등급 (기본 6) */
export function scene(ally: string[], enemy: string[], seed = 4242, accGrade?: number): Scene {
  const at = teamConfig(ally, "아군"), et = teamConfig(enemy, "적군");
  if (accGrade) for (const sl of at.slots as any[]) sl.mainAccGrade = accGrade;
  const n = Math.max(ally.length, enemy.length);
  const ca = compileTeamSetup({ side: "ally", teamConfig: at, maxTeamSize: n, controlMode: "auto" } as any, CATALOG);
  const ce = compileTeamSetup({ side: "enemy", teamConfig: et, maxTeamSize: n, controlMode: "auto" } as any, CATALOG);
  const b = new Battle({ allyTeam: ca, enemyTeam: ce, seed, tuning: { ...DEFAULT_SIM_TUNING }, captureSnapshots: true } as any);
  b.step();
  const ctx: any = (b as any).ctx;
  const U = (side: Side, name: string) => {
    const u = ctx.units.find((x: any) => x.spec.side === side && x.spec.name === name);
    if (!u) throw new Error(`유닛 없음: ${side} ${name}`);
    return u;
  };
  return { b, ctx, U };
}

/** 방어 수단(무효화·보호막·위장·면역·링크·우위·막기)을 걷어 낸다 → 피해가 그대로 들어가게 */
export function strip(u: any, keep: string[] = []) {
  u.nullifyHitsRemaining = 0;
  u.shield = 0;
  const drop = ["camouflage", "immunity", "nullify", "shield", "superiority", "link", "guard", "taunt"].filter((s) => !keep.includes(s));
  u.fifoMods = u.fifoMods.filter((m: any) => !drop.includes(m.stat));
  u.permanentMods = u.permanentMods.filter((m: any) => !["block_rate_pct", "dodge_rate_pct", "evasion_pct"].includes(m.stat) || keep.includes(m.stat));
}
export function stripSide(s: Scene, side: Side, keep: string[] = []) {
  for (const u of s.ctx.units.filter((x: any) => x.spec.side === side)) strip(u, keep);
}
/** 공격력 크게 → 맞으면 죽게 */
export function boost(s: Scene, u: any, pct = 600) {
  for (const stat of ["phys_atk_pct", "magic_atk_pct"]) {
    s.ctx.addPermMod(u, { key: `case_${stat}`, groupKey: `case_${stat}`, label: "검사용 공격력", stat, value: pct });
  }
}

/** 다음 스킬 차례에 caster 가 slot 스킬을 쓰게 하고 그 차례를 돌린다 */
export function castSkill(s: Scene, caster: any, slot: "skill1" | "skill2" | "awakening" | string) {
  const sk = slot === "awakening" ? caster.spec.awakeningSkill : caster.spec.activeSkills.find((x: any) => x.slot === slot);
  if (!sk) throw new Error(`${caster.spec.name} 에 ${slot} 없음 (${caster.spec.activeSkills.map((x: any) => x.slot).join(",")})`);
  const ctx = s.ctx;
  ctx.nextSkillSide = caster.spec.side;
  const orig = ctx.pickSkillForSide;
  let once = true;
  ctx.pickSkillForSide = (side: Side) => {
    if (once && side === caster.spec.side) { once = false; return { caster, skill: sk }; }
    return orig(side);
  };
  const r = s.b.step();
  if (r.kind !== "skill") throw new Error(`스킬 차례가 아님: ${r.kind}`);
  ctx.pickSkillForSide = orig;
  return lines(r.newLogs);
}

/** 다음 기본 공격 차례에 unit 이 행동하게 하고 그 차례를 돌린다 (스킬 차례는 건너뜀: 아무도 스킬 안 씀) */
export function basicTurn(s: Scene, unit: any) {
  const ctx = s.ctx;
  const all: any[] = [];
  for (let guard = 0; guard < 6; guard++) {
    const orig = ctx.pickSkillForSide;
    ctx.pickSkillForSide = () => null;
    const peek = (s.b as any).phase as string;
    if (peek === "basic0" || peek === "basic1") ctx.basicQueue = [unit.spec.unitId];
    const r = s.b.step();
    ctx.pickSkillForSide = orig;
    if (r.kind === "basic") { all.push(...r.newLogs); return lines(all); }
  }
  throw new Error("기본 공격 차례를 못 만남");
}

export interface Line { i: number; text: string; log: any }
/** 로그 한 줄 = 제목 + 내용, 효과 메모는 그 뒤 줄로 */
export function lines(logs: any[]): Line[] {
  const out: Line[] = [];
  for (const l of logs) {
    const side = l.actorSide === "ally" ? "[아] " : l.actorSide === "enemy" ? "[적] " : "";
    out.push({ i: out.length, text: `${side}${l.title} :: ${(l.detail || "").replace(/\n/g, " / ")}`, log: l });
    for (const n of l.effectNotes ?? []) out.push({ i: out.length, text: `  · ${n.text}`, log: l });
  }
  return out;
}

export type Pat = RegExp | [string, RegExp];
const pname = (p: Pat) => (Array.isArray(p) ? p[0] : p.source);
const pre = (p: Pat) => (Array.isArray(p) ? p[1] : p);

export interface Verdict { ok: boolean; notes: string[]; trail: string[] }
/** 패턴들이 이 순서대로 (사이에 다른 줄 있어도 됨) 나오는지 */
export function inOrder(ls: Line[], pats: Pat[], from = 0): Verdict {
  const trail: string[] = [];
  let at = from;
  for (const p of pats) {
    const hit = ls.find((l) => l.i >= at && pre(p).test(l.text));
    if (!hit) {
      const anywhere = ls.find((l) => pre(p).test(l.text));
      return { ok: false, trail, notes: [anywhere ? `'${pname(p)}' 가 순서보다 앞(#${anywhere.i})에 나옴` : `'${pname(p)}' 줄이 없음`] };
    }
    trail.push(`#${hit.i} ${pname(p)}`);
    at = hit.i + 1;
  }
  return { ok: true, trail, notes: [] };
}
export function absent(ls: Line[], p: Pat): Verdict {
  const hit = ls.find((l) => pre(p).test(l.text));
  return hit ? { ok: false, trail: [], notes: [`'${pname(p)}' 가 나오면 안 되는데 #${hit.i} 에 나옴`] } : { ok: true, trail: [`'${pname(p)}' 없음`], notes: [] };
}
export function all(...vs: Verdict[]): Verdict {
  return { ok: vs.every((v) => v.ok), notes: vs.flatMap((v) => v.notes), trail: vs.flatMap((v) => v.trail) };
}
