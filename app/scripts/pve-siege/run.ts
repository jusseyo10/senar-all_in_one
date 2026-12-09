// 공성전 시험 실행 본체 (pve-siege.mjs 가 esbuild 로 묶어서 실행)
import { readFileSync } from "node:fs";
import { compileTeamSetup } from "@/lib/simulator/compiler";
import { buildDebugTeamConfig } from "@/lib/simulator/debugPresets";
import { Battle } from "@/lib/simulator/battle/battle";
import { buildSiegeBattle } from "@/lib/simulator/pve/siege";
import { SIEGE_DAYS, type SiegeDay } from "@/lib/simulator/pve/siegeData";
import { isOpTiming } from "@/lib/simulator/opTiming";
import { isDispelRule } from "@/lib/simulator/dispelRules";
import { FORMATIONS_5 } from "@/lib/guideCatalog";
import timingSeed from "@/seed/op-timing.seed.json";
import ruleSeed from "@/seed/dispel-rule.seed.json";

/* eslint-disable @typescript-eslint/no-explicit-any */
const [catPath, argJson] = process.argv.slice(2);
const argv: string[] = JSON.parse(argJson || "[]");
const val = (n: string) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : undefined; };
const raw = JSON.parse(readFileSync(catPath, "utf8"));
const CATALOG: any = {
  heroes: raw.heroes, gearSets: raw.gearSets, accessories: raw.accessories, pets: raw.pets, effects: raw.effects,
  opTiming: Object.fromEntries(Object.entries(timingSeed as any).filter(([, v]) => isOpTiming(v as any))),
  dispelRules: Object.fromEntries(Object.entries(ruleSeed as any).filter(([, v]) => isDispelRule(v as any))),
};

const DEFAULT_ALLY = ["아일린", "파이", "에반", "리", "이브"];
function allyTeam(names: string[]) {
  const member = (spec: string, i: number) => {
    const [name, form = "각성", tr = "6"] = spec.split(":");
    return { heroId: "", heroName: name, form, transcendence: Number(tr), mainAccName: "", refAccName: "", position: i < 2 ? "전열" : "후열" };
  };
  const one = (part: string[], off: number) =>
    buildDebugTeamConfig({ id: "ally", title: "ally", tags: [], formation: FORMATIONS_5[0], petName: "", members: part.map((s, i) => member(s, i + off)) } as any, CATALOG, "아군");
  const a = one(names.slice(0, 3), 0);
  const b = names.length > 3 ? one(names.slice(3), 3) : null;
  const slots = [...a.slots.filter((s: any) => s.heroId), ...(b ? b.slots.filter((s: any) => s.heroId) : [])].map((s: any, i: number) => ({
    ...s, slot: i + 1, position: i < 2 ? "전열" : "후열",
  }));
  if (slots.length !== names.length) throw new Error(`영웅을 못 찾음: ${names.join(", ")} → ${slots.length}명`);
  const tc = { ...a, formation: FORMATIONS_5[0], slots, reservedSkills: [], timelineSkills: [] };
  return compileTeamSetup({ side: "ally", teamConfig: tc, maxTeamSize: 5, controlMode: "full_ai" } as any, CATALOG);
}

const skillSummary = (s: any) => {
  if (!s) return "";
  const mods = (s.appliedModifiers ?? []).map((m: any) => `${m.side}:${m.mod.label}${m.mod.turns ? `(${m.mod.turns}T)` : ""}${m.mod.baseChance != null ? `@${m.mod.baseChance}` : ""}`).join(", ");
  return `[${s.slot}] ${s.name} cd${s.cooldownSec} ${s.targetKind}x${s.targetCount} hits${s.hits} atk${(s.atkCoeffPerHit * 100).toFixed(0)}%${s.isPenetrate ? " 관통" : ""}${s.hpConversion ? ` 전환${s.hpConversion.targetPct}` : ""}${s.chainOnKill ? " 연속" : ""}${s.rowSplash ? ` 열${(s.rowSplash.atkCoeff * 100).toFixed(0)}%` : ""}${s.dmgUpPerFewerTargetPct ? ` 감소비례${s.dmgUpPerFewerTargetPct}` : ""}${s.shieldCoeff ? ` 보호막${s.shieldBasis}x${s.shieldCoeff}/${s.shieldTurns}T` : ""} | ${mods}`;
};

const days = (val("day") ? [val("day") as SiegeDay] : SIEGE_DAYS);
if (argv.includes("--dump-enemies")) {
  for (const d of days) {
    const { enemyTeam, pve } = buildSiegeBattle(d, CATALOG);
    console.log(`\n=== ${pve.label}`);
    for (const t of [enemyTeam, ...pve.waves]) {
      console.log(` -- ${t.pveRound}R 속공합 ${t.totalSpeed}${t.skillPriority ? ` 우선순위 ${t.skillPriority.join(">")}` : ""}`);
      for (const u of t.units) {
        console.log(`  ${u.slot}${u.row === "front" ? "F" : "B"} ${u.name} atk${u.s1Atk} def${u.s1Def} hp${u.s1Hp} spd${u.baseSpeed} ${JSON.stringify(u.pve)}`);
        for (const s of [u.basicSkill, ...u.activeSkills, u.passiveSkill, u.counterSkill]) if (s) {
          console.log(`     ${skillSummary(s)}`);
          if (argv.includes("--ops")) for (const o of s.microOps ?? []) console.log(`        op ${o.macroGroupId} ${o.opKind} ${o.name} → ${o.targetSide}/${o.targetSelector ?? ""}${o.targetCount ? "x" + o.targetCount : ""} ${o.triggerType ?? ""} ${JSON.stringify(o.payload ?? {}).slice(0, 160)}`);
        }
        if (u.passivePermanentMods.length) console.log(`     상시: ${u.passivePermanentMods.map((m: any) => m.label).join(", ")}`);
        if (u.watchGroups?.length) console.log(`     감시: ${u.watchGroups.map((g: any) => `${g.trigger}:${(g.ops ?? []).map((o: any) => o.name).join("+")}`).join(" / ")}`);
        if (u.hasCounter) console.log(`     반격 보유`);
      }
    }
  }
  process.exit(0);
}

const allyNames = (val("ally") ?? DEFAULT_ALLY.join(",")).split(",");
const fmt = (n: number) => Math.round(n).toLocaleString();
for (const d of days) {
  const ally = allyTeam(allyNames);
  const { enemyTeam, pve } = buildSiegeBattle(d, CATALOG);
  const b = new Battle({ allyTeam: ally, enemyTeam, pve, seed: Number(val("seed") ?? 4242), captureSnapshots: argv.includes("--log") } as any);
  const res = b.runToEnd();
  const p = (res as any).pveResult;
  console.log(`\n=== ${pve.label}: ${res.winner} / ${res.reason} / ${res.totalTurns}턴 / ${res.elapsedSec}초 / 도달 라운드 ${p?.roundReached ?? "?"}`);
  if (p) {
    console.log(`  총 피해 ${fmt(p.totalDamage)} | 라운드별 ${p.rounds.map((r: any) => `${r.round}R ${fmt(r.damage)}${r.cleared ? `(클리어 ${r.clearedTurn}턴)` : ""}`).join(" · ")}`);
    console.log(`  영웅별 ${p.byHero.map((h: any) => `${h.name} ${fmt(h.damage)}`).join(" · ")}`);
    console.log(`  3R 적 HP ${p.finalEnemies.map((e: any) => `${e.name} ${fmt(e.hp)}/${fmt(e.maxHp)}`).join(" · ")}`);
  }
  if (argv.includes("--log"))
    for (const l of res.logs) {
      console.log(`  [${l.turn}T ${l.elapsedSec}s] ${l.kind} ${l.title} | ${l.detail}`.slice(0, 260));
      if (argv.includes("--bd")) for (const b of l.breakdowns ?? []) console.log(`      · ${b.attackerName}→${b.defenderName} ${b.hitTag} 치피${b.critDamage ?? "-"} cond×${b.condMult ?? "-"} 받은 ${b.receivedDamage} HP-${b.finalHpLoss}${b.survivalTriggered ? ` (${b.survivalTriggered})` : ""}`);
    }
}
