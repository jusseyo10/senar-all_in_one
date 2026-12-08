import { describeModApply, describeStatusChance, modDurationView } from "./modText";
import {
  clampPct,
  computeDotTick,
  computeHealValue,
  computeShieldValue,
  computeSingleHitDamage,
  computeStatusSuccessPct,
  computeUnitCombatSnapshot,
  isUnitCrowdControlled,
  rollTargetHitDecision,
  sumUnitStatModsPair,
} from "./formulas";
import {
  HookRuntime,
  type EffectGrantOpts,
  onAnyUnitDiedHeroHook,
  onBattleStartHeroHook,
  onFifoModifierExpired,
  onPostActionInterruptHooks,
  onSkillResolvedHeroHook,
  onSurvivalTriggeredHeroHook,
  pickCounterattacker,
  getPreHitConditionalMult,
} from "./heroHooks";
import { createWatchTable } from "./opWatch";
import { SETTLE_TIER, SURVIVAL_DEFAULT_TIMING, countTimingKey, normalizeOpTiming } from "./opTiming";
import { isUndispellableMod } from "./dispelRules";
import { unitHasStatus } from "./targetStatus";
import type { OpTiming, SurvivalKind } from "./opTiming";
import { evalBonusDamage } from "./bonusDamage";
import { dictMechanicParams, dictGrants, dictStackTrigger } from "./effectSubOps";
import { detailFor, type EffectDetail } from "./effectDetail";
import { SeededRng } from "./prng";
import {
  BattleEffectNote,
  BattleEventLog,
  BattleResult,
  CompiledModifierTemplate,
  CompiledSkillSpec,
  CompiledTeamSpec,
  CompiledUnitSpec,
  DamageBreakdown,
  DEFAULT_SIM_TUNING,
  EffectMicroOp,
  EffectTriggerEvent,
  FifoModifier,
  PermanentModifier,
  SimAttackType,
  SimSide,
  SimTuningConfig,
  TargetSelectorKind,
  UnitMiniSnapshot,
  UnitState,
} from "./simTypes";
import { FORMATION_TABLE } from "./types";
import { registerEffectDictionary } from "./effectSubOps";

let globalModSeq = 1;

function makeUnitState(specIn: CompiledUnitSpec): UnitState {
  // 스킬 교체가 있는 영웅은 기본 공격·스킬 칸을 전투마다 바꾸므로 spec 을 얕게 복사 (같은 편성 다음 판에 안 남게)
  const spec: CompiledUnitSpec = specIn.transforms?.length ? { ...specIn, activeSkills: [...specIn.activeSkills] } : specIn;
  const cooldowns: Record<string, number> = {};
  for (const sk of spec.activeSkills) {
    cooldowns[sk.skillId] = 0;
  }
  for (const tf of spec.transforms ?? []) for (const sk of Object.values(tf.replace)) if (sk) cooldowns[sk.skillId] = 0;
  const s = spec.survival;
  return {
    spec,
    maxHp: Math.floor(spec.s1Hp),
    hp: Math.floor(spec.s1Hp),
    shield: 0,
    shieldMax: 0,
    alive: true,
    deathCount: 0,
    cooldowns,
    awakeningGauge: 0,
    awakeningUsed: false,
    awakeningPassiveActive: false,
    transformed: false,
    authorityAvailable: Boolean(s.authority),
    reviveAvailable: Boolean(s.revive),
    immortalityTurnsRemaining: 0,
    indomitableHitsRemaining: 0,
    nullifyHitsRemaining: s.nullifyHits ?? 0,
    allDamageImmuneTurns: 0,
    permanentMods: spec.passivePermanentMods.map((m) => ({
      key: m.key,
      groupKey: m.key,
      label: m.label,
      kind: m.kind === "debuff" ? "debuff" : "buff",
      stat: m.stat,
      value: m.value,
    })),
    fifoMods: [],
    basicCount: 0,
    skillCount: 0,
    hitTakenCount: 0,
    allySkillSeenCount: 0,
    enemySkillSeenCount: 0,
    customCounters: {},
    ccCleansePassiveAvailable: true,
    thresholdPassiveUsed: false,
    totalDamageDealt: 0,
    totalHealingDone: 0,
    totalDamageTaken: 0,
    kills: 0,
  };
}

const PERCENT_STATS = new Set([
  "all_atk_pct",
  "phys_atk_pct",
  "magic_atk_pct",
  "def_pct",
  "hp_pct",
  "crit_rate_pct",
  "crit_dmg_pct",
  "weak_rate_pct",
  "weak_dmg_up_pct",
  "block_rate_pct",
  "effect_hit_pct",
  "effect_resist_pct",
  "effect_apply_pct",
  "dr_pct",
  "damage_amp_pct",
  "shred_pct",
  "resilience_pct",
  "regeneration_pct",
  "def_ignore_pct",
  "dmg_up_pct",
  "phys_dmg_up_pct",
  "magic_dmg_up_pct",
  "phys_vuln_pct",
  "magic_vuln_pct",
  "heal_down_pct",
  "shield_down_pct",
  "incoming_heal_pct",
  "miss_rate_pct",
  "counter_rate_pct",
  "continuous_heal",
  "burn",
  "flame",
  "poison",
  "bleed",
]);

function formatModValueText(stat: string, value: number, stacks = 1): string | undefined {
  if (!PERCENT_STATS.has(stat)) return undefined;
  const total = Math.round(value * Math.max(1, stacks) * 10) / 10;
  return `${total > 0 ? "+" : ""}${total}%`;
}

const SNAPSHOT_DISPEL_PROOF_STATS = new Set(["all_immunity", "phys_immunity", "magic_immunity", "nullify"]);

function buildSnapshot(units: UnitState[], dispelRules?: Record<string, string>): UnitMiniSnapshot[] {
  return units.map((u) => {
    const snap = computeUnitCombatSnapshot(u);
    const curMaxHp = snap.maxHp;
    return {
      unitId: u.spec.unitId,
      side: u.spec.side,
      slot: u.spec.slot,
      row: u.spec.row,
      name: u.spec.name,
      imagePath: u.spec.imagePath,
      transcendence: u.spec.transcendence,
      roleType: u.spec.role,
      alive: u.alive,
      hp: Math.max(0, Math.min(curMaxHp, u.hp)),
      maxHp: curMaxHp,
      shield: u.shield,
      shieldMax: u.shield > 0 ? Math.max(u.shield, u.shieldMax) : 0,
      awakeningGauge: Math.min(100, Math.round(u.awakeningGauge)),
      awakeningMax: u.spec.awakeningSkill?.awakeningCost ?? 100,
      liveStats: {
        atk: snap.atk,
        def: snap.def,
        maxHp: curMaxHp,
        speed: Math.round(snap.speed),
        critRate: Math.round(snap.critRate * 10) / 10,
        critDamage: Math.round(snap.critDamage * 10) / 10,
        weakRate: Math.round(snap.weakRate * 10) / 10,
        blockRate: Math.round(snap.blockRate * 10) / 10,
        effectHit: Math.round(snap.effectHit * 10) / 10,
        effectResist: Math.round(snap.effectResist * 10) / 10,
        damageReduction: Math.round(snap.damageReduction * 10) / 10,
        damageAmp: Math.round(snap.damageAmp * 10) / 10,
        resilience: Math.round(snap.resilience * 10) / 10,
        defIgnorePct: Math.round(snap.defIgnorePct * 10) / 10,
      },
      indomitableHits: u.indomitableHitsRemaining,
      nullifyHits: u.nullifyHitsRemaining,
      authorityAvailable: u.authorityAvailable,
      reviveAvailable: u.reviveAvailable,
      immortalityTurns: u.immortalityTurnsRemaining,
      permanentBadges: u.permanentMods
        .filter((m) => !m.key.startsWith("pet_") && !m.key.startsWith("formation_"))
        .map((m) => ({
          label: m.label,
          valueText: formatModValueText(m.stat, m.value),
          kind: m.kind,
        })),
      fieldBadges: u.permanentMods
        .filter((m) => m.key.startsWith("pet_") || m.key.startsWith("formation_"))
        .map((m) => ({
          label: m.label,
          valueText:
            m.stat === "formation_display"
              ? undefined
              : formatModValueText(m.stat, m.value),
          kind: m.kind,
        })),
      // 해제 속성 (전투 화면 표시용, 엔진 해제·턴 감소 판정과 같은 규칙): 해제 불가 = 16절 편집 > [해제 불가] > 중첩 버프,
      // 피해 면역·무효화는 버프 해제로 안 지워짐. 턴 감소는 해제 불가·무효화만 안 받음(피해 면역은 받음)
      fifoBadges: u.fifoMods.map((m) => {
        const ruleUndisp = isUndispellableMod(m, dispelRules);
        return {
          label: m.label,
          valueText: formatModValueText(m.stat, m.value, m.stacks),
          kind: m.kind,
          turns: m.turnsRemaining,
          stacks: m.stacks,
          undispellable: ruleUndisp || SNAPSHOT_DISPEL_PROOF_STATS.has(m.stat),
          // 중첩형 = 한 아이콘에 ×N 으로 쌓이는 효과. 도트(화상·출혈 등)는 하나하나 따로 걸린 턴제 디버프라 중첩형 아님
          stackable: (m.maxStacks ?? 1) > 1 && m.kind !== "dot",
          // 지속 유형 (사용자 2026-12-08): 턴제 / 스택형(피격 N회·타격 N회) / 상시(턴 99 이상)
          ...modDurationView(m),
          turnReduceImmune: ruleUndisp || m.stat === "nullify",
        };
      }),
      cooldowns: [
        ...u.spec.activeSkills.map((sk) => ({
          skillName: sk.name,
          slot: sk.slot as "skill1" | "skill2",
          iconPath: sk.iconPath,
          remainingSec: Math.max(0, Math.round((u.cooldowns[sk.skillId] ?? 0) * 10) / 10),
          isAwakening: false,
        })),
        ...(u.spec.awakeningSkill
          ? [
              {
                skillName: u.spec.awakeningSkill.name,
                slot: "awakening" as const,
                iconPath: u.spec.awakeningSkill.iconPath,
                remainingSec: u.awakeningUsed
                  ? 999
                  : Math.max(0, u.spec.awakeningSkill.awakeningCost - u.awakeningGauge),
                isAwakening: true,
                awakeningReady:
                  !u.awakeningUsed && u.awakeningGauge >= u.spec.awakeningSkill.awakeningCost,
                awakeningUsed: u.awakeningUsed,
              },
            ]
          : []),
      ],
    };
  });
}

function syncUnitMaxHp(u: UnitState): void {
  const newMax = computeUnitCombatSnapshot(u).maxHp;
  if (newMax !== u.maxHp && u.maxHp > 0) {
    if (u.alive) {
      const ratio = u.hp / u.maxHp;
      u.maxHp = newMax;
      u.hp = Math.max(1, Math.min(newMax, Math.round(newMax * ratio)));
    } else {
      u.maxHp = newMax;
    }
  }
}

export function canCastSkill(
  unit: UnitState,
  skill: CompiledSkillSpec,
  allUnits: UnitState[],
  tuning: SimTuningConfig = DEFAULT_SIM_TUNING,
  isReserved = false
): { ok: boolean; failReason?: string } {
  if (!unit.alive) return { ok: false, failReason: "사망 상태" };
  if (isUnitCrowdControlled(unit)) return { ok: false, failReason: "행동불가 상태이상" };
  if (skill.slot !== "basic" && unit.fifoMods.some((m) => m.stat === "silence")) {
    return { ok: false, failReason: "침묵 상태" };
  }

  if (skill.slot === "awakening") {
    if (skill.isAwakeningPassive) return { ok: false, failReason: "각성 패시브" };
    if (unit.awakeningUsed) return { ok: false, failReason: "각성기 이미 사용" };
    if (unit.awakeningGauge < skill.awakeningCost) {
      return { ok: false, failReason: "각성 게이지 부족" };
    }
  } else if (skill.slot !== "basic") {
    if ((unit.cooldowns[skill.skillId] ?? 0) > 0.01) {
      return { ok: false, failReason: "쿨타임 대기중" };
    }
  }

  const allies = allUnits.filter((u) => u.spec.side === unit.spec.side);
  const aliveAllies = allies.filter((u) => u.alive);

  switch (skill.castPrecondition) {
    case "awakening_gauge_full":
      if (unit.awakeningUsed || unit.awakeningGauge < skill.awakeningCost) {
        return { ok: false, failReason: "각성 게이지 미충족" };
      }
      break;
    case "ally_hp_lte_75": {
      const hasInjured = aliveAllies.some((a) => {
        const mh = Math.max(1, a.maxHp);
        return isReserved ? a.hp < mh : a.hp / mh <= tuning.healThresholdRatio;
      });
      if (!hasInjured) {
        return {
          ok: false,
          failReason: `체력 ${Math.round(tuning.healThresholdRatio * 100)}% 이하 아군 없음`,
        };
      }
      break;
    }
    case "ally_has_removable_debuff": {
      // 오직 턴제 디버프(fifoMods)만 검사 — [상시] permanentMods는 절대 해제 불가
      const hasRemovable = aliveAllies.some((a) =>
        a.fifoMods.some(
          (m) =>
            !m.undispellable &&
            (m.kind === "debuff" || m.kind === "cc" || m.kind === "dot")
        )
      );
      if (!hasRemovable) {
        return { ok: false, failReason: "해제 가능한 턴제 디버프 없음" };
      }
      break;
    }
    case "ally_revivable": {
      const hasDead = allies.some((a) => !a.alive);
      if (!hasDead) {
        return { ok: false, failReason: "부활 가능한 사망 아군 없음" };
      }
      break;
    }
    default:
      break;
  }

  return { ok: true };
}

export function runNvsNBattle(params: {
  allyTeam: CompiledTeamSpec;
  enemyTeam: CompiledTeamSpec;
  seed?: number;
  tuning?: Partial<SimTuningConfig>;
  captureSnapshots?: boolean;
}): BattleResult {
  // 효과 사전: 팀 스펙에 실려 온 것으로 등록 (컴파일과 다른 번들·워커에서 돌 때도 같게)
  const dictList = [...(params.allyTeam.effectDict ?? []), ...(params.enemyTeam.effectDict ?? [])];
  if (dictList.length) registerEffectDictionary(dictList);
  // 시간 초과: 길드전 3대3 210초, 결투장 5대5 300초 (사용자 확인 2026-12-05)
  const bigTeam = Math.max(params.allyTeam.units.length, params.enemyTeam.units.length) > 3;
  const tuning: SimTuningConfig = {
    ...DEFAULT_SIM_TUNING,
    timeoutSec: bigTeam ? 300 : 210,
    ...(params.tuning ?? {}),
  };
  const seed = params.seed ?? 12345;
  const rng = new SeededRng(seed);
  const captureSnapshots = params.captureSnapshots ?? true;
  const snapshotDispelRules = { ...(params.enemyTeam.dispelRules ?? {}), ...(params.allyTeam.dispelRules ?? {}) };

  const units: UnitState[] = [
    ...params.allyTeam.units.map(makeUnitState),
    ...params.enemyTeam.units.map(makeUnitState),
  ];

  // Remaining pending reservations per side (mutated as cast or cancelled)
  const pendingReserved: Record<SimSide, string[]> = {
    ally:
      params.allyTeam.controlMode === "full_ai"
        ? []
        : [...params.allyTeam.reservedSkillIds],
    enemy:
      params.enemyTeam.controlMode === "full_ai"
        ? []
        : [...params.enemyTeam.reservedSkillIds],
  };

  const logs: BattleEventLog[] = [];
  let turn = 0;
  /** 효과 사전 엔진 규칙 수치 (사전에 없으면 기본값). 사전 수치를 포털 효과 탭에서 고치면 엔진에 반영 */
  const mechCache = new Map<string, Record<string, number>>();
  const mp = (effect: string, slot: string, def: number): number => {
    let rec = mechCache.get(effect);
    if (!rec) {
      rec = dictMechanicParams(effect);
      mechCache.set(effect, rec);
    }
    const v = rec[slot];
    return typeof v === "number" && Number.isFinite(v) ? v : def;
  };
  // 우위 하위 부여 (사용자 2026-12-06 '본체 규칙 + 하위 부여'): 효과 사전 grant sub-op 대로 공격자에게 부여.
  // 같은 공격 1회 제한·확정 빗나감·피해 감소는 본체 규칙(호출하는 쪽)이 맡는다. 사전에 부여가 없으면 예전 기본값
  const superiorityGrantMods = (): CompiledModifierTemplate[] => {
    const gs = dictGrants("우위").filter((g) => g.to === "attacker" && g.stat);
    if (!gs.length)
      return [
        { key: "superiority_def_down", label: "방어력 감소(우위)", kind: "debuff", stat: "def_pct", value: -mp("우위", "probability_percent_1", 36), turns: mp("우위", "duration_turns_1", 2), baseChance: mp("우위", "probability_percent_2", 100) },
        { key: "superiority_miss_up", label: "빗나감 확률 증가(우위)", kind: "debuff", stat: "miss_rate_pct", value: mp("우위", "percentage_2", 60), turns: mp("우위", "duration_turns_1", 2), baseChance: mp("우위", "probability_percent_2", 100) },
      ];
    return gs.map((g) => ({
      key: g.stat === "def_pct" ? "superiority_def_down" : g.stat === "miss_rate_pct" ? "superiority_miss_up" : `superiority_${g.stat}`,
      label: `${g.label}(우위)`,
      kind: "debuff" as const,
      stat: g.stat!,
      value: g.value ?? 0,
      turns: g.turns ?? 2,
      baseChance: g.chance ?? 100,
    }));
  };
  const applySuperiorityGrants = (caster: UnitState, holder: UnitState) => {
    const mods = superiorityGrantMods();
    for (const m of mods) addFifoMod(caster, holder.spec.unitId, m);
    pushLog(
      "passive_proc",
      `${holder.spec.name} 우위 디버프 부여`,
      `${caster.spec.name}에게 ${mods.map((m) => `${m.label.replace(/\(우위\)$/, "")} ${m.value > 0 ? "+" : ""}${m.value}% (${m.turns}턴)`).join(" · ")}`,
      holder
    );
  };
  // 효과 사전 하위 부여(grant) 공통 실행 (사용자 2026-12-06): 폭탄·수정 결정·지연 버프·수호령·운명의 실·마력 고치 등
  // '언제' 는 본체 규칙(호출하는 쪽: 만료·폭발·N개 소모)이 정하고, '무엇을 얼마나' 는 사전 부여 칸(+ 스킬 상세·op 칸 덮어쓰기)
  const GRANT_CC_STATS: Record<string, string> = { 마비: "paralysis", 기절: "stun", 빙결: "freeze", 석화: "petrify", 수면: "sleep" };
  const GRANT_IMMUNITY_STATS: Record<string, string> = { "모든 피해 면역": "all_immunity", "행동 제어 면역": "cc_immunity" };
  /**
   * 상태이상 피해·적용 확률에 쓰는 시전자 스탯 (사용자 2026-12-06): 살아 있으면 지금 스탯,
   * 죽었으면 장비(세트·반지 포함 1단계 스탯)·펫·진형만 남기고 다른 버프·[상시] 효과는 모두 뺀다
   */
  const statusSrcSnap = (u: UnitState) =>
    u.alive
      ? computeUnitCombatSnapshot(u)
      : computeUnitCombatSnapshot({
          ...u,
          fifoMods: [],
          permanentMods: u.permanentMods.filter((m) => (m.groupKey.startsWith("pet_") && !m.groupKey.startsWith("pet_enemy_")) || m.groupKey.startsWith("formation_")),
        });
  /** 마력 역류 수치: 피해 %·상한 %·전이 인원·전이 확률 (op 칸 > 스킬 상세 > 사전. 6초월 '피해량 15%·전이 대상 4명' 은 op 변형) */
  const backflowParams = (src: UnitState | null | undefined) => {
    const det = detailOfUnit(src, "마력 역류");
    const mpS = dictMechanicParams("마력 역류", det);
    const g = dictGrants("마력 역류", det).find((x) => x.key === "마력 역류");
    let pct = mpS.percentage_1 ?? 12;
    let count = g?.count ?? 3;
    const bop = src
      ? [src.spec.basicSkill, ...src.spec.activeSkills, src.spec.passiveSkill, src.spec.awakeningSkill]
          .flatMap((k) => k?.microOps ?? [])
          .find((o) => o.payload?.effectName === "마력 역류" && (Number(o.payload?.value) > 0 || Number((o.payload as { transferCount?: number }).transferCount) > 0))
      : undefined;
    if (bop && Number(bop.payload?.value) > 0) pct = Number(bop.payload!.value);
    if (bop && Number((bop.payload as { transferCount?: number }).transferCount) > 0) count = Number((bop.payload as { transferCount?: number }).transferCount);
    return { pct, capPct: mpS.percentage_2 ?? 90, count, chance: g?.chance ?? 100 };
  };
  /** 상태이상 부여: 시전자 효과 적중 vs 대상 효과 저항 (시전자 사망 시 장비·펫·진형 스탯) */
  const applyStatusMod = (src: UnitState, target: UnitState, tpl: CompiledModifierTemplate): boolean => {
    if (!target.alive) return false;
    const pct = computeStatusSuccessPct(tpl.baseChance, statusSrcSnap(src), computeUnitCombatSnapshot(target));
    if (!rng.chance(pct)) return false;
    return addFifoMod(target, src.spec.unitId, { ...tpl, baseChance: 100 });
  };
  /**
   * 마력 역류 전이 (사용자 2026-12-06): 만료(턴·턴 감소)되거나 보유자 사망 시, 하나마다 같은 팀 N명(보유자 제외)에게
   * 각자 확률(멜키르 효과 적중 vs 받는 쪽 효과 저항)로 전이, 원래 지속 턴으로 새로 시작. 시전자가 죽어도 계속
   */
  const transferBackflow = (holder: UnitState, mods: FifoModifier[], why: string) => {
    for (const bm of mods) {
      const src = units.find((u) => u.spec.unitId === bm.sourceUnitId) ?? null;
      if (!src) continue;
      const bp = backflowParams(src);
      const pool = units.filter((u) => u.alive && u !== holder && u.spec.side === holder.spec.side);
      const picked: UnitState[] = [];
      while (pool.length && picked.length < bp.count) picked.push(pool.splice(rng.int(pool.length), 1)[0]);
      const got: string[] = [];
      for (const r of picked) {
        const ok = applyStatusMod(src, r, { key: "mana_backflow", label: bm.label || "마력 역류", kind: "debuff", stat: "mana_backflow", value: bm.value, turns: bm.initialTurns || 2, baseChance: bp.chance });
        got.push(`${r.spec.name} ${ok ? "전이" : "실패"}`);
      }
      pushLog("expire_proc", `${holder.spec.name} 마력 역류 전이 (${why})`, got.length ? got.join(" / ") : "전이할 대상 없음", holder);
    }
  };
  /** 시전자 스킬 op 의 그 효과 상세 칸 (상세 수치가 사전보다 우선) */
  const detailOfUnit = (src: UnitState | null | undefined, effect: string): EffectDetail | null => {
    if (!src) return null;
    for (const k of [src.spec.basicSkill, ...src.spec.activeSkills, src.spec.passiveSkill, src.spec.awakeningSkill]) {
      const d = detailFor(k?.effectDetails, effect);
      if (d) return d;
    }
    return null;
  };
  const applyEffectGrants = (effect: string, holder: UnitState, opts: EffectGrantOpts): string[] | null => {
    const gs = opts.grants ?? dictGrants(effect, opts.detail).filter((g) => g.to === "holder");
    if (!gs.length) return null;
    const src = units.find((u) => u.spec.unitId === opts.sourceUnitId) ?? null;
    const notes: string[] = [];
    const keyOf = opts.keyOf ?? ((k: string, stat: string) => `grant_${effect}_${stat || k}`);
    const labelOf = opts.labelOf ?? ((l: string) => `${l}(${effect})`);
    for (const g of gs) {
      if (!holder.alive) break;
      const ov = opts.override?.[g.key] ?? {};
      const value = ov.value ?? g.value ?? 0;
      // 턴 없는 중첩 부여(악성 채무 '방어력 감소 20% 1중첩 [최대 2중첩]')는 지속
      const turns = ov.turns ?? g.turns ?? (g.maxStacks && g.maxStacks > 1 ? 99 : 2);
      const chance = g.chance ?? 100;
      if (g.key === "쿨타임 증가" && (value <= 0 || holder.fifoMods.some((x) => x.stat === "cd_inc_immunity"))) continue;
      if (opts.roll === "status") {
        const pct = src ? computeStatusSuccessPct(chance, statusSrcSnap(src), computeUnitCombatSnapshot(holder)) : chance;
        if (!rng.chance(pct)) continue;
      } else if (chance < 100 && !rng.chance(chance)) continue;
      if (g.key === "피해 무효화") {
        if (value <= 0) continue;
        holder.nullifyHitsRemaining = opts.nullify === "add" ? holder.nullifyHitsRemaining + value : Math.max(holder.nullifyHitsRemaining, value);
        notes.push(`모든 피해 무효화 ${value}회`);
      } else if (g.key === "턴제 버프 감소") {
        reduceEnemyBuffTurns(holder, value, src);
        notes.push(`턴제 버프 감소 ${value}턴`);
      } else if (g.key === "추가 피해") {
        // 표식 등 '시전자 공격력의 N%만큼 추가 고정 피해' / '대상 최대 생명력의 N%만큼 추가 피해 (시전자 공격력의 M% 제한)'
        if (!src || !src.alive || value <= 0) continue;
        const sSnap = statusSrcSnap(src);
        let dmg = g.basis === "target_max_hp" ? holder.maxHp * (value / 100) : sSnap.atk * (value / 100);
        if (g.cap !== undefined) dmg = Math.min(dmg, sSnap.atk * (g.cap / 100));
        dmg = Math.floor(dmg);
        applyDirectFixedDamage(src, holder, dmg, labelOf(g.label));
        notes.push(`${g.label} ${dmg.toLocaleString()}`);
      } else if (g.key === "쿨타임 증가") {
        increaseCooldowns(holder, value);
        notes.push(`쿨타임 +${value}초`);
      } else if (g.key === "행동 제어 해제") {
        cleanseCC(holder, 99);
        notes.push("행동 제어 해제");
      } else if (GRANT_CC_STATS[g.key]) {
        const stat = GRANT_CC_STATS[g.key];
        addFifoMod(holder, opts.sourceUnitId, { key: keyOf(g.key, stat), label: labelOf(g.label), kind: "cc", stat, value: 1, turns, baseChance: 100 });
        notes.push(`${g.label} ${turns}턴`);
      } else if (GRANT_IMMUNITY_STATS[g.key]) {
        const stat = GRANT_IMMUNITY_STATS[g.key];
        addFifoMod(holder, opts.sourceUnitId, { key: keyOf(g.key, stat), label: labelOf(g.label), kind: "buff", stat, value: 1, turns, baseChance: 100 });
        notes.push(`${g.label} ${turns}턴`);
      } else if (g.stat) {
        const kind = value < 0 || /취약/.test(g.key) ? "debuff" : "buff";
        const tpl: CompiledModifierTemplate = { key: keyOf(g.key, g.stat), label: labelOf(g.label), kind, stat: g.stat, value, turns, baseChance: 100 };
        if (g.maxStacks && g.maxStacks > 1) tpl.maxStacks = g.maxStacks;
        if (opts.undispellable) tpl.undispellable = true;
        addFifoMod(holder, opts.sourceUnitId, tpl);
        const cur = holder.fifoMods.find((x) => x.key === tpl.key);
        notes.push(g.maxStacks && g.maxStacks > 1 ? `${g.label} ${value}% (${cur?.stacks ?? 1}/${g.maxStacks}중첩)` : `${g.label} ${value}% (${turns}턴)`);
      }
    }
    return notes;
  };
  // 감시표(CAM): hookRt 를 만든 뒤 채운다. 사건 지점에서 watch?.emit(...) 으로 알린다
  let watch: ReturnType<typeof createWatchTable> | null = null;
  let elapsedSec = 0;
  let stepIdx = 0;
  /** 로그 표시용: 추가 행동(엄호·반격·연속 발동 등) 안쪽 깊이, 차례 단계 머리말 */
  let logExtraDepth = 0;
  let logPhasePrefix = "";
  /**
   * 행동 정산 (사용자 규칙 2026-12-06): 한 행동(자기 차례 기본 공격·스킬, 연속 발동·조건 발동·추가타·반격 등 끼어든 행동 하나하나)
   * 중에 생긴 반응은 바로 하지 않고 이 묶음에 모았다가, 그 행동이 끝난 직후 한꺼번에 큐 맨 앞(IRQ)에 올린다.
   * 묶음 안 순서(사용자 2026-12-08): ① 생존 후속(부활 실행·부활/불사/불굴 시 발동·자신 사망 시·CC 걸릴 시) ② 사망·상태 변화 반응
   * (아군·적군 사망 시 등) ③ HP N% 이하·권능 후속(생명력 교환 등) ④ 공격 쪽 후속(연속 발동·처치 시). 같은 칸은 속공 높은 순 → 진형 순. 묶음에서 나온 일도 각자 하나의 행동이라
   * 거기서 생긴 반응(파생 IRQ)은 다시 맨 위로. 'N회 발동/적중당할 시'·반격·엄호·협공·'발동 시 아래 효과'는 EQ(맨 뒤).
   */
  /** 행동 정산 칸 (사용자 2026-12-08): 1 생존 후속 → 2 사망·상태 반응 → 3 HP N% 이하·권능 후속 → 4 연속 발동·처치 시 */
  type ActionIrqTier = 1 | 2 | 3 | 4;
  let actionBatch: Array<{ tier: ActionIrqTier; unit?: UnitState; run: () => void; label: string; revive?: SurvivalKind }> = [];
  let actionSeq = 0;
  /** 턴 번호: 스킬 턴·기본 공격 턴마다 +1 (감시표 '턴당 N회') */
  let phaseSeq = 0;
  let reactionDepth = 0;

  let activeEffectNotes: BattleEffectNote[] | null = null;
  let activeStackQueue: Array<{ unit: UnitState; run: () => void }> | null = null;
  // 발동 시점 검토(opTiming.ts): 지금 실행 중인 상대 스킬의 macro op 끝 / 스킬 전체 끝에 실행할 일
  let currentMacroEnd: Array<() => void> | null = null;
  let currentSkillEnd: Array<() => void> | null = null;
  /** 포털에서 고른 시점에 fn 을 실행한다 (opTiming.ts: 사건 순간 / macro 끝 / 행동 정산 ①②③④ / EQ, 예전 값은 변환) */
  const runAtTiming = (timing: OpTiming | string, fn: () => void, owner: UnitState, label: string) => {
    const t = normalizeOpTiming(timing) ?? "enqueue";
    if (t === "instant") fn();
    else if (t === "after_macro") {
      if (currentMacroEnd) currentMacroEnd.push(fn);
      else hookRt.enqueueInterrupt(fn, owner.spec.unitId, label);
    } else if (t in SETTLE_TIER) {
      pushActionIrq(SETTLE_TIER[t as keyof typeof SETTLE_TIER], fn, owner, label);
    } else hookRt.enqueuePostAction(fn, owner.spec.unitId, label); // 6 EQ
  };
  /** macro 끝 목록 실행: 0 = 권능·권능 보호막 등 → 2 = 방호·링크 전이 피해, 같은 순위는 들어온 순서. HP N% 이하·권능 후속은 항상 행동 정산 ③ (사용자 2026-12-08 사례 a) */
  const drainMacroEnd = (q: Array<() => void>) => {
    const rank = (f: () => void) => (f as { macroEndRank?: number }).macroEndRank ?? 0;
    while (q.length) {
      let best = 0;
      for (let i = 1; i < q.length; i++) if (rank(q[i]) < rank(q[best])) best = i;
      q.splice(best, 1)[0]();
    }
  };
  /** 부활·불사·불굴 처리를 기다리는 영웅 (사망 상태지만 곧 살아남) */
  const pendingRevival = new Set<UnitState>();
  const markPendingRevival = (u: UnitState, fn: () => void) => {
    pendingRevival.add(u);
    return () => {
      pendingRevival.delete(u);
      fn();
    };
  };
  /** 전멸 판정용: 살아 있거나 부활·불사·불굴 대기 중인 영웅이 있는 편인가 */
  const sideStanding = (side: SimSide) => units.some((u) => u.spec.side === side && (u.alive || pendingRevival.has(u)));
  const SURVIVAL_NAME: Partial<Record<SurvivalKind, string>> = { revive: "부활", immortality: "불사", indomitable: "불굴", authority: "권능" };
  /** 권능·부활·불사·불굴 후속: 설정이 없으면 권능은 macro op 끝난 뒤, 나머지는 행동 정산 ① */
  const scheduleSurvival = (u: UnitState, kind: SurvivalKind, emitRaw: () => void) => {
    // 부활·불사·불굴로 살아날 예정인 영웅은 전멸 판정에서 살아 있는 것으로 본다 (마지막 1명 부활, 사용자 2026-12-07)
    const emit = kind === "authority" ? emitRaw : markPendingRevival(u, emitRaw);
    const t = u.spec.survivalTiming?.[kind] ?? SURVIVAL_DEFAULT_TIMING[kind];
    if (t) runAtTiming(t, emit, u, `${u.spec.name} ${kind} 후속`);
    // 부활 실행·불사·불굴 처리 = 행동 정산 ① (그때까지 사망 상태: 젠이츠 2스로 처치 → 부활해도 같은 스킬 방깎 안 걸림)
    else pushActionIrq(1, emit, u, `${u.spec.name} ${SURVIVAL_NAME[kind] ?? kind}`, kind);
    // 살아난 것도 '사망': 다른 영웅의 사망 반응은 죽은 행동의 정산 ② 에서 (부활 실행 뒤 따로 세지 않음)
    if (kind !== "authority") queueDeathSettle(u);
  };
  let activeInterruptQueue: Array<() => void> | null = null;
  let activePostQueue: Array<() => void> | null = null;
  let activeTurnCounteredSides: Set<SimSide> | null = null;
  let activeCounterEligibleExtras: Set<string> | null = null;
  /** 이번 행동의 적중 기록: 방호로 피해가 옮겨간 방호자(면역으로 0이어도), 피해를 실제로 받은 대상(보호막 포함) */
  type HitTrack = { guards: Set<UnitState>; damaged: Set<UnitState>; counterRolled?: Set<SimSide> };
  let activeHitTrack: HitTrack | null = null;
  let activeQueuePhase: BattleEventLog["queuePhase"] = "init";

  const effectOpsRegistry: Record<string, EffectMicroOp[]> = {
    ...(params.enemyTeam.effectOpsByName || {}),
    ...(params.allyTeam.effectOpsByName || {}),
  };
  const getEffectOpsForEvent = (effectName: string, event: EffectTriggerEvent): EffectMicroOp[] => {
    const list = effectOpsRegistry[effectName];
    if (!list || list.length === 0) return [];
    return list.filter((op) => op.triggerEvent === event);
  };

  /**
   * 사망하면 그 영웅이 걸어 둔 대기 항목은 큐에서 빠짐 (사용자 규칙 2026-12-07).
   * 넣을 때의 사망 횟수를 기억해 두고, 꺼낼 때 그사이 한 번이라도 죽었으면(부활했어도) 실행하지 않음.
   * 죽은 뒤에 넣은 항목(부활 처리·자신 사망 시·사망 반응)은 사망 횟수가 같아 그대로 실행
   */
  const dropIfOwnerDied = (fn: () => void, ownerUnitId?: string, label?: string): (() => void) => {
    const owner = ownerUnitId ? units.find((u) => u.spec.unitId === ownerUnitId) : undefined;
    if (!owner) return fn;
    const life = owner.deathCount;
    return () => {
      if (owner.deathCount !== life) {
        pushLog("passive_proc", `${owner.spec.name} 대기 항목 제거`, `${label ?? "대기 op"}: 대기 중 사망 → 큐에서 제거`, owner);
        return;
      }
      fn();
    };
  };

  const pushInterruptOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (activeInterruptTagged) activeInterruptTagged.push({ fn, ownerUnitId, label });
    else if (activeInterruptQueue) activeInterruptQueue.push(fn);
    else fn();
  };

  const pushEnqueueOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (activeEnqueueTagged) activeEnqueueTagged.push({ fn, ownerUnitId, label });
    else if (activePostQueue) activePostQueue.push(fn);
    else fn();
  };

  const cancelReservedForUnitIfCCed = (u: UnitState) => {
    if (!u.alive || !isUnitCrowdControlled(u)) return;
    const ccs = u.fifoMods
      .filter((m) => m.kind === "cc")
      .map((m) => m.label)
      .join(", ");
    const ownedSkillIds = new Set<string>([
      ...u.spec.activeSkills.map((s) => s.skillId),
      ...(u.spec.awakeningSkill ? [u.spec.awakeningSkill.skillId] : []),
    ]);
    const q = pendingReserved[u.spec.side];
    for (let qi = q.length - 1; qi >= 0; qi--) {
      if (ownedSkillIds.has(q[qi])) {
        const removedId = q.splice(qi, 1)[0];
        const skName =
          u.spec.awakeningSkill?.skillId === removedId
            ? u.spec.awakeningSkill.name
            : u.spec.activeSkills.find((s) => s.skillId === removedId)?.name ?? removedId;
        pushLog(
          "reserve_cancel",
          `${u.spec.name} 예약 취소`,
          `[${skName}] ${ccs} 상태로 예약 해제`,
          u
        );
      }
    }
  };

  const cancelReservedIfCCed = () => {
    for (const u of units) {
      cancelReservedForUnitIfCCed(u);
    }
  };

  interface BattleQueueOp {
    source: "stage0" | "declare" | "interrupt" | "enqueue";
    label?: string;
    ownerUnitId?: string;
    run: () => void;
    /** 같은 행동에 속한 op 끼리 같은 번호 (행동 정산 시점 판정) */
    actionId?: number;
    /** 행동 하나의 적재 묶음 표시(끝나면 이 목록을 큐 앞에) */
    scopeEq?: BattleQueueOp[];
  }

  let activeQueueSource: BattleEventLog["queueSource"] = "stage0";
  let activeInterruptTagged: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> | null = null;
  let activeEnqueueTagged: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> | null = null;

  /**
   * 사망 후 부활(부활·불사·불굴, 아군 부활 스킬) 때 초기화 (사용자 2026-12-06: 부활 = 패시브 다시 훑기).
   * - 고유 효과 중첩(귀면·사냥술·독 축적 등)은 0. 패시브에 적힌 [상시] 고유 효과(탄지로 6초월 내비치는 세계)는 유지
   * - 엔진 누적 카운터(customCounters)는 0. 편성 판정·방호 배정·성진우 레벨은 유지
   * - 감시표 카운터(N회 발동·N명 사망 등)는 유지 (사용자 2026-12-07: 바엘 사망 수는 부활 뒤에도 이어짐)
   * - '(전투당 1회)' 사용 기록은 유지
   */
  const resetOnRevival = (u: UnitState) => {
    basicQueueOnRevive(u);
    const passiveKeys = new Set(u.spec.passivePermanentMods.map((m) => m.key));
    u.permanentMods = u.permanentMods.filter((m) => !m.groupKey.startsWith("custom_") || passiveKeys.has(m.key));
    const kept: Record<string, number> = {};
    for (const [ck, cv] of Object.entries(u.customCounters)) {
      if (ck.startsWith("start_role_") || ck === "guarded_by_slot" || ck === "level_up") kept[ck] = cv;
    }
    u.customCounters = kept;
    watch?.resetCounters(u);
  };
  /** 지금 행동의 정산 묶음에 넣는다 (큐 밖이면 바로 실행) */
  const pushActionIrq = (tier: ActionIrqTier, fnRaw: () => void, unit: UnitState | undefined, label: string, revive?: SurvivalKind) => {
    // ④ 공격 쪽 후속(연속 발동 등)은 대기 중 시전자가 죽으면 제거. ①(생존 후속)·②(사망 반응 등)·③(HP N% 이하·권능 후속, 꺼낼 때 따로 확인)은 그대로
    const fn = tier === 4 && unit ? dropIfOwnerDied(fnRaw, unit.spec.unitId, label) : fnRaw;
    if (!activeInterruptTagged && !activeInterruptQueue) {
      fn();
      return;
    }
    actionBatch.push({ tier, unit, run: fn, label, revive });
  };
  /** 사망(부활·불사·불굴로 살아난 것 포함)에 대한 다른 영웅의 '사망 시' 반응 = 행동 정산 ② */
  const queueDeathSettle = (dead: UnitState) => {
    pushActionIrq(
      2,
      () => {
        onAnyUnitDiedHeroHook(hookRt, dead);
        watch?.emit({ type: "death", unit: dead, scope: "others" });
      },
      dead,
      `${dead.spec.name} 사망 반응`
    );
  };
  /** 행동이 끝났으면 모아 둔 반응을 ①②③④ 순서로 큐 맨 앞에 올린다 (① 생존 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동·처치 시, 사용자 2026-12-08) */
  const flushActionBatch = (queue: BattleQueueOp[]) => {
    if (actionBatch.length === 0) return;
    const batch = actionBatch;
    actionBatch = [];
    if (!sideStanding("ally") || !sideStanding("enemy")) return; // 전투 끝 (부활·불사·불굴 대기 중이면 아직 안 끝남)
    const spd = new Map<UnitState, number>();
    const speedOf = (u?: UnitState) => {
      if (!u) return 0;
      if (!spd.has(u)) spd.set(u, computeUnitCombatSnapshot(u).speed);
      return spd.get(u)!;
    };
    const keyed = batch.map((b, i) => ({ b, i }));
    keyed.sort((x, y) => {
      if (x.b.tier !== y.b.tier) return x.b.tier - y.b.tier;
      const sx = speedOf(x.b.unit);
      const sy = speedOf(y.b.unit);
      if (sy !== sx) return sy - sx;
      const px = x.b.unit?.spec.slot ?? 99;
      const py = y.b.unit?.spec.slot ?? 99;
      if (px !== py) return px - py;
      const dx = x.b.unit ? sideOrder.indexOf(x.b.unit.spec.side) : 9;
      const dy = y.b.unit ? sideOrder.indexOf(y.b.unit.spec.side) : 9;
      if (dx !== dy) return dx - dy;
      return x.i - y.i;
    });
    // ① 안에서 동시에 살아나는 영웅: 종류 순(부활 → 불사 → 불굴), 같은 종류는 속공 → 진형 → 무작위 (사용자 2026-12-08 15:09Z, 위장 우선 없음).
    // 살아나는 영웅의 다른 ① 항목(자신 사망 시 등)은 그 영웅의 살아나기와 함께 움직임(영웅 안 순서는 그대로). 나머지 ① 항목 자리는 그대로
    const REVIVE_RANK: Partial<Record<SurvivalKind, number>> = { revive: 1, immortality: 2, indomitable: 3 };
    type BatchItem = (typeof keyed)[number]["b"];
    const reviveRank = (b: BatchItem) => REVIVE_RANK[b.revive!]!;
    const reviving = new Map<UnitState, { rank: number; first: number }>();
    keyed.forEach((k, i) => {
      if (k.b.tier !== 1 || !k.b.unit || !k.b.revive || REVIVE_RANK[k.b.revive] === undefined) return;
      const prev = reviving.get(k.b.unit);
      const rank = reviveRank(k.b);
      reviving.set(k.b.unit, { rank: prev ? Math.min(prev.rank, rank) : rank, first: prev ? prev.first : i });
    });
    // 같은 종류 = 속공 높은 순 → 진형 번호 순 → 둘 다 같으면(아군 1번 vs 적군 1번) 무작위 (사용자 2026-12-08 15:09Z)
    const tie = new Map<UnitState, number>();
    const tieKey = (u: UnitState) => {
      if (!tie.has(u)) tie.set(u, rng.next());
      return tie.get(u)!;
    };
    if (reviving.size > 1) {
      const slots = keyed.map((k, i) => (k.b.tier === 1 && k.b.unit && reviving.has(k.b.unit) ? i : -1)).filter((i) => i >= 0);
      const order = [...reviving.keys()].sort((ux, uy) => {
        const rx = reviving.get(ux)!;
        const ry = reviving.get(uy)!;
        if (rx.rank !== ry.rank) return rx.rank - ry.rank;
        const sx = speedOf(ux);
        const sy = speedOf(uy);
        if (sy !== sx) return sy - sx;
        if (ux.spec.slot !== uy.spec.slot) return ux.spec.slot - uy.spec.slot;
        return tieKey(ux) - tieKey(uy);
      });
      const items = order.flatMap((u) => slots.map((i) => keyed[i]).filter((k) => k.b.unit === u));
      slots.forEach((pos, j) => (keyed[pos] = items[j]));
    }
    const tierName = ["", "①", "②", "③", "④"];
    pushLog(
      "passive_proc",
      `[행동 정산]`,
      keyed.map((k) => `${tierName[k.b.tier]} ${k.b.label}`).join(" → ")
    );
    queue.unshift(
      ...keyed.map((k) => ({ source: "interrupt" as const, label: `[행동 정산${tierName[k.b.tier]}] ${k.b.label}`, run: k.b.run }))
    );
  };

  let queueDepth = 0;
  let opRanAction = false;
  /**
   * 행동마다 자기 적재 (사용자 2026-12-07): 정산(①②③④)이나 끼어들기에서 나간 추가 행동(연속 발동, '부활 시' 청천벽력 같은 사건형 조건 발동)이
   * 등록한 적재는 그 행동 가지(행동 + 그 정산)가 끝나면 바로 처리하고 바깥 정산으로 돌아감 (청천벽력 처치 → 태오 → 윤건 연속 발동).
   * 적재에서 나간 행동(추가타·태오·반격)의 적재는 차례 적재 줄 끝 그대로 (동영 −10% → 불굴 +40 → 태오)
   */
  const SCOPE_EQ = true;
  const runSingleTurnQueue = (initialOps: BattleQueueOp[]) => {
    queueDepth++;
    const prevCounterSides = activeTurnCounteredSides;
    activeTurnCounteredSides = new Set<SimSide>();
    const prevPhase = activeQueuePhase;
    const prevSource = activeQueueSource;
    const queue: BattleQueueOp[] = [...initialOps];
    let guard = 0;
    // 끼어든 행동의 적재 묶음 (행동마다 자기 적재, SCOPE_EQ)
    const eqScopes: BattleQueueOp[][] = [];

    while (queue.length > 0 && guard < 200) {
      guard++;
      const op: BattleQueueOp = queue.shift()!;
      if (op.scopeEq) {
        eqScopes.pop();
        if (op.scopeEq.length) queue.unshift(...op.scopeEq);
        continue;
      }
      const freshIrq = op.source === "interrupt" && op.actionId === undefined;
      const remainingBefore = queue.length;
      // 행동 번호: 같은 행동(자기 차례 선언 + 그 스킬 op 들, 그 안에서 생긴 끼어들기)은 같은 번호. 없으면 이 op 하나가 한 행동
      if (op.actionId === undefined) op.actionId = ++actionSeq;
      const endActionIfDone = () => {
        if (queue[0]?.actionId !== op.actionId) flushActionBatch(queue);
      };
      // 사망한 영웅의 미실행 stage0 / enqueue 오퍼레이션은 자동 클리어
      if (op.ownerUnitId && op.source !== "interrupt") {
        const owner = units.find((u) => u.spec.unitId === op.ownerUnitId);
        if (owner && !owner.alive) {
          endActionIfDone();
          continue;
        }
      }

      const startLogIdx = logs.length;
      const interrupts: Array<() => void> = [];
      const enqueues: Array<() => void> = [];
      const taggedInt: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> = [];
      const taggedEnq: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> = [];
      const prevInt = activeInterruptQueue;
      const prevPost = activePostQueue;
      const prevTaggedInt = activeInterruptTagged;
      const prevTaggedEnq = activeEnqueueTagged;

      activeInterruptQueue = interrupts;
      activePostQueue = enqueues;
      activeInterruptTagged = taggedInt;
      activeEnqueueTagged = taggedEnq;
      activeQueueSource = op.source;
      activeQueuePhase = op.source === "enqueue" ? "post" : "combat";

      opRanAction = false;
      op.run();
      const scoped = SCOPE_EQ && freshIrq && opRanAction;

      activeInterruptQueue = prevInt;
      activePostQueue = prevPost;
      activeInterruptTagged = prevTaggedInt;
      activeEnqueueTagged = prevTaggedEnq;

      // untagged interrupts/enqueues (pushed via activeInterruptQueue / activePostQueue)
      const intOps: BattleQueueOp[] = [
        ...taggedInt.map((t) => ({ source: "interrupt" as const, label: t.label ?? "끼어들기 op", ownerUnitId: t.ownerUnitId, run: t.fn, actionId: op.actionId })),
        ...interrupts.map((fn) => ({ source: "interrupt" as const, label: "끼어들기 op", ownerUnitId: op.ownerUnitId, run: fn, actionId: op.actionId })),
      ];
      const enqOps: BattleQueueOp[] = [
        ...taggedEnq.map((t) => ({ source: "enqueue" as const, label: t.label ?? "후속 enqueue op", ownerUnitId: t.ownerUnitId, run: t.fn })),
        ...enqueues.map((fn) => ({ source: "enqueue" as const, label: "후속 enqueue op", ownerUnitId: op.ownerUnitId, run: fn })),
      ];

      if (intOps.length > 0) queue.unshift(...intOps);
      if (enqOps.length > 0 && !scoped) {
        if (eqScopes.length) eqScopes[eqScopes.length - 1].push(...enqOps);
        else queue.push(...enqOps);
      }
      endActionIfDone();
      if (scoped) {
        const list = [...enqOps];
        eqScopes.push(list);
        queue.splice(queue.length - remainingBefore, 0, { source: "enqueue", label: `[적재] ${op.label ?? "추가 행동"}`, run: () => {}, scopeEq: list });
      }

      if (captureSnapshots && logs.length > startLogIdx) {
        const trace = {
          currentOp: { label: op.label ?? op.source, source: op.source },
          remainingOps: queue.map((q) => ({ label: q.label ?? q.source, source: q.source })),
          addedInterrupts: intOps.length > 0 ? intOps.map((i) => i.label ?? "끼어들기 op") : undefined,
          addedEnqueues: enqOps.length > 0 ? enqOps.map((e) => e.label ?? "후속 enqueue op") : undefined,
        };
        for (let li = startLogIdx; li < logs.length; li++) {
          logs[li].queueTrace = trace;
        }
      }
    }

    activeTurnCounteredSides = prevCounterSides;
    queueDepth--;
    cancelReservedIfCCed();
    activeQueuePhase = prevPhase;
    activeQueueSource = prevSource;
  };

  const runTurnDeque = (
    initialAction: () => void,
    _onBeforePostActions?: () => void,
    actor?: UnitState
  ) => {
    runSingleTurnQueue([
      { source: "stage0", ownerUnitId: actor?.spec.unitId, run: initialAction },
    ]);
  };

  let basicQueue: string[] = [];
  // 평타 대기열 = 계속 도는 줄, 사망 시 빠지고 살아난 순간 맨 뒤로 (사용자 2026-12-08, 지금 엔진 battle/turn.ts 와 같게)
  // refillBasicQueue 는 아래에서 정의 (호출은 전투 중이라 괜찮음)
  const basicQueueOnDeath = (u: UnitState) => {
    if (basicQueue.length === 0) refillBasicQueue();
    const at = basicQueue.indexOf(u.spec.unitId);
    if (at >= 0) basicQueue.splice(at, 1);
  };
  const basicQueueOnRevive = (u: UnitState) => {
    if (basicQueue.length === 0) refillBasicQueue();
    const at = basicQueue.indexOf(u.spec.unitId);
    if (at >= 0) basicQueue.splice(at, 1);
    basicQueue.push(u.spec.unitId);
  };

  const getCurrentBasicTurnQueue = (): string[] => {
    const aliveById = new Map<string, UnitState>();
    for (const u of units) {
      if (u.alive) aliveById.set(u.spec.unitId, u);
    }
    const result: string[] = [];
    const seen = new Set<string>();
    // 1. 현재 basicQueue에 남아 있는 생존 유닛 (head 우선, 기존 순서 유지)
    for (const uid of basicQueue) {
      if (aliveById.has(uid) && !seen.has(uid)) {
        result.push(uid);
        seen.add(uid);
      }
    }
    // 2. 이미 이번 사이클에 행동했거나 아직 basicQueue가 채워지기 전인 생존 유닛 (속공 내림차순, 동속 시 슬롯·선공팀 순)
    const rest: UnitState[] = [];
    for (const u of units) {
      if (u.alive && !seen.has(u.spec.unitId)) {
        rest.push(u);
      }
    }
    const spd = new Map<string, number>();
    const speedOf = (u: UnitState) => {
      let s = spd.get(u.spec.unitId);
      if (s === undefined) {
        s = computeUnitCombatSnapshot(u).speed;
        spd.set(u.spec.unitId, s);
      }
      return s;
    };
    rest.sort((a, b) => {
      const sa = speedOf(a);
      const sb = speedOf(b);
      if (sb !== sa) return sb - sa;
      if (a.spec.slot !== b.spec.slot) return a.spec.slot - b.spec.slot;
      return sideOrder.indexOf(a.spec.side) - sideOrder.indexOf(b.spec.side);
    });
    for (const u of rest) {
      result.push(u.spec.unitId);
    }
    return result;
  };

  const pushLog = (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState,
    breakdowns?: DamageBreakdown[],
    effectNotes?: BattleEffectNote[],
    skillMeta?: BattleEventLog["skillMeta"]
  ) => {
    if (kind === "dot" || kind === "hot") {
      elapseHook?.(tuning.dtDotHotSec);
    } else if (kind === "survival" && /(?:부활|불굴|불사)/.test(title) && !/(?:감소|강화|증가|해제)/.test(title)) {
      elapseHook?.(tuning.dtSurvivalSec);
    }
    if (!captureSnapshots && logs.length > 0 && kind !== "end") {
      // Monte Carlo speed optimization when snapshots are not needed
      return;
    }
    const depthMark = logExtraDepth > 0 ? `${"↳".repeat(logExtraDepth)} ` : "";
    const phaseMark = logPhasePrefix && !title.startsWith("[") ? `${logPhasePrefix} ` : "";
    title = `${depthMark}${phaseMark}${title}`;
    logs.push({
      stepIdx: stepIdx++,
      depth: logExtraDepth > 0 ? logExtraDepth : undefined,
      turn,
      elapsedSec: Math.round(elapsedSec * 100) / 100,
      queuePhase: kind === "init" ? "init" : kind === "end" ? "end" : activeQueuePhase,
      queueSource: kind === "init" || kind === "end" || kind === "turn_start" ? "stage0" : activeQueueSource,
      kind,
      actorSide: actor?.spec.side,
      actorName: actor?.spec.name,
      title,
      detail,
      breakdowns,
      effectNotes: effectNotes && effectNotes.length > 0 ? effectNotes : undefined,
      skillMeta,
      basicTurnQueue: getCurrentBasicTurnQueue(),
      snapshot: captureSnapshots ? buildSnapshot(units, snapshotDispelRules) : [],
    });
  };

  const getAliveSide = (side: SimSide) =>
    units.filter((u) => u.spec.side === side && u.alive);

  const checkSurvivorCamouflageStrip = (side: SimSide) => {
    const alive = getAliveSide(side);
    if (
      alive.length > 0 &&
      alive.every((u) => u.fifoMods.some((m) => m.stat === "camouflage"))
    ) {
      let strippedAny = false;
      for (const survivor of alive) {
        const before = survivor.fifoMods.length;
        survivor.fifoMods = survivor.fifoMods.filter((m) => m.stat !== "camouflage");
        if (survivor.fifoMods.length !== before) {
          strippedAny = true;
          pushLog(
            "survival",
            `${survivor.spec.name} 위장 해제`,
            "팀 내 위장 외 공격 대상이 없어 위장 상태가 해제됨",
            survivor
          );
        }
      }
      void strippedAny;
    }
  };

  const addPermMod = (target: UnitState, mod: PermanentModifier) => {
    if (target.permanentMods.some((m) => m.key === mod.key)) return;
    // 마법 공격 영웅에게 물리 공격력 버프(양수) 미적용, 물리 공격 영웅에게 마법 공격력 버프(양수) 미적용
    if (mod.value > 0) {
      if (
        target.spec.attackType === "magic" &&
        (mod.stat === "phys_atk_pct" || mod.stat === "phys_dmg_up_pct")
      ) {
        return;
      }
      if (
        target.spec.attackType === "physical" &&
        (mod.stat === "magic_atk_pct" || mod.stat === "magic_dmg_up_pct")
      ) {
        return;
      }
    }
    // 같은 상시 그룹/동일 스탯(aura_*)에 자기보다 높은 수치가 이미 있으면 적용 안 함
    if (mod.value > 0 && mod.groupKey.startsWith("aura_")) {
      const idx = target.permanentMods.findIndex(
        (m) => (m.groupKey === mod.groupKey || m.stat === mod.stat) && m.value > 0
      );
      if (idx >= 0) {
        if (mod.value <= target.permanentMods[idx].value) {
          return;
        }
        target.permanentMods[idx] = mod;
        syncUnitMaxHp(target);
        return;
      }
    }
    target.permanentMods.push(mod);
    syncUnitMaxHp(target);
  };

  /**
   * 표식 발동 효과 (원문 부가효과 상세내용): 효과 사전 '[표식: X]' 의 하위 부여(grant)를 그대로 실행 (영웅·효과 이름 분기 없음).
   *  - to holder(표식 보유자): 턴제 버프 감소 등은 applyEffectGrants, '추가 피해'는 시전자가 살아 있을 때만
   *  - to source(표식을 건 시전자, 원문 '자신:'): 턴 있으면 턴제 버프, 턴 없이 [최대 N중첩]이면 상시 중첩 버프 (사망 전까지 유지)
   */
  const runMarkEffect = (name: string, src: UnitState | null, target: UnitState) => {
    if (!target.alive) return;
    const effect = `[표식: ${name}]`;
    const spec = dictStackTrigger(effect);
    if (!spec?.grants.length) {
      pushLog("passive_proc", `[표식: ${name}] ${spec?.triggerStacks ?? 2}중첩`, `${target.spec.name}: 효과 사전에 발동 효과(하위 부여)가 없음`, src ?? undefined);
      return;
    }
    const srcAlive = !!src && src.alive;
    const notes: string[] = [];
    const holderNotes = applyEffectGrants(effect, target, {
      sourceUnitId: src?.spec.unitId ?? "",
      grants: spec.grants.filter((g) => g.to === "holder" && (srcAlive || g.key !== "추가 피해")),
      labelOf: (l) => `${name} ${l}`,
    });
    if (holderNotes?.length) notes.push(`${target.spec.name}: ${holderNotes.join(" + ")}`);
    if (src && srcAlive) {
      const selfNotes: string[] = [];
      for (const g of spec.grants) {
        if (g.to !== "source" || !g.stat) continue;
        const value = g.value ?? 0;
        if (!value) continue;
        const key = `mark_src_${name}_${g.stat}`;
        if (g.turns !== undefined) {
          addFifoMod(src, src.spec.unitId, { key, label: g.label, kind: "buff", stat: g.stat, value, turns: g.turns, baseChance: 100 });
          selfNotes.push(`${g.label} ${value}% (${g.turns}턴)`);
        } else {
          const n = Math.min(g.maxStacks ?? 1, (src.customCounters[key] || 0) + (g.stacks ?? 1));
          src.customCounters[key] = n;
          src.permanentMods = src.permanentMods.filter((m) => m.key !== key);
          addPermMod(src, { key, groupKey: `passive_stack_${key}`, label: `${g.label} (${n}중첩)`, kind: "buff", stat: g.stat, value: value * n });
          selfNotes.push(`${g.label} ${n}중첩`);
        }
      }
      if (selfNotes.length) notes.push(`자신 ${selfNotes.join(" + ")}`);
    }
    if (notes.length) pushLog("passive_proc", `${src?.spec.name ?? ""} [표식: ${name}] 발동`.trim(), notes.join(" / "), src ?? undefined);
  };

  const addFifoMod = (
    target: UnitState,
    sourceUnitId: string,
    tpl: CompiledModifierTemplate
  ): boolean => {
    if (!target.alive) return false;
    const snap = computeUnitCombatSnapshot(target);

    if (
      (tpl.kind === "buff" || tpl.kind === "hot" || tpl.kind === "shield") &&
      snap.buffBlocked
    ) {
      return false;
    }

    if (tpl.kind === "cc" && target.fifoMods.some((m) => m.stat === "cc_immunity")) {
      return false;
    }
    // 'X 면역' (화상 면역·기절 면역 등): 같은 이름의 상태이상을 막음
    if ((tpl.kind === "cc" || tpl.kind === "dot" || tpl.kind === "debuff") && target.fifoMods.some((m) => m.stat === "status_immunity" && m.key === `immune_${tpl.label.replace(/\s+/g, "")}`)) {
      return false;
    }

    // 빙극 적용 중에는 일반 빙결 미적용
    if (tpl.stat === "freeze" && target.fifoMods.some((m) => m.stat === "glacial_freeze")) {
      return false;
    }

    // [표식] (사용자 규칙 2026-12-05): 부여 성공 시 1중첩씩 쌓이고 2중첩 전에는 효과 없음.
    // 2중첩이 되는 순간 표식 효과 발동, 이후 2중첩 대상에게 다시 부여에 성공하면 중첩은 그대로 두고 효과만 다시 발동.
    // 해제 불가·만료 없음, 사망하면 사라짐(사망 시 fifoMods 비움). 효과는 원문 부가효과 상세 (runMarkEffect)
    if (tpl.stat === "mark") {
      // 발동 중첩 수 = 효과 사전 '[표식: X]' 본체 규칙 value_1 (없으면 2)
      const maxSt = dictStackTrigger(`[${tpl.label}]`)?.triggerStacks ?? 2;
      const cur = target.fifoMods.find((m) => m.key === tpl.key);
      if (!cur) {
        target.fifoMods.push({
          uid: `mod_${globalModSeq++}`,
          sourceUnitId,
          key: tpl.key,
          label: tpl.label,
          kind: tpl.kind,
          stat: tpl.stat,
          value: 1,
          turnsRemaining: 9999,
          stacks: 1,
          maxStacks: maxSt,
          undispellable: true,
        });
        return true;
      }
      if ((cur.stacks ?? 1) < maxSt) cur.stacks = (cur.stacks ?? 1) + 1;
      const src = units.find((u) => u.spec.unitId === sourceUnitId) ?? null;
      runMarkEffect(tpl.label.replace(/^표식\s*:\s*/, "").trim(), src, target);
      return true;
    }

    // 즉사: 지속피해/즉사 면역 차단, 이미 즉사 보유 시 다시 걸리면 즉시 사망 (권능 발동 간주)
    if (tpl.stat === "instant_death") {
      if (target.fifoMods.some((m) => m.stat === "dot_immunity" || m.stat === "instant_death_immunity")) {
        return false;
      }
      if (target.fifoMods.some((m) => m.stat === "instant_death")) {
        if (target.authorityAvailable) target.authorityAvailable = false;
        const killer = units.find((u) => u.spec.unitId === sourceUnitId) ?? null;
        killUnitFromImmortalityLoss(target, "즉사 중첩 발동으로 즉시 사망", killer);
        return true;
      }
    }

    if (tpl.stat === "camouflage" && getAliveSide(target.spec.side).length <= 1) {
      return false;
    }

    // 도발 / 집중 공격은 팀 내 1명만 보유 가능 (상호 배타)
    if (tpl.stat === "taunt" || tpl.stat === "focus_target") {
      for (const teammate of units) {
        if (teammate.spec.side === target.spec.side) {
          teammate.fifoMods = teammate.fifoMods.filter(
            (m) => m.stat !== "taunt" && m.stat !== "focus_target"
          );
        }
      }
    }

    // 피해 무효화는 횟수제로 단일 카운터(nullifyHitsRemaining)에서 통합 관리
    if (tpl.stat === "nullify") {
      target.nullifyHitsRemaining = Math.max(target.nullifyHitsRemaining, tpl.value);
      return true;
    }

    // 방호로 보호받는 대상은 링크 효과를 받을 수 없음 (나무위키/효과 상세)
    if (tpl.stat === "link" && target.permanentMods.some((m) => m.stat === "guard_protected")) {
      return false;
    }

    // 수정 공명: 대상에게 적용된 수정 결정의 피격 횟수를 감소시킴
    if (tpl.stat === "crystal_resonance") {
      decrementCrystalCounters(target, tpl.value);
      return true;
    }

    // 수정 결정: 독립 인스턴스로 적재되어 피격/도트마다 카운트 감소 후 폭발
    if (tpl.stat === "crystal") {
      const cHits = tpl.crystalHits ?? tpl.value;
      target.fifoMods.push({
        uid: `mod_${globalModSeq++}`,
        sourceUnitId,
        key: tpl.key,
        label: tpl.label,
        kind: tpl.kind,
        stat: tpl.stat,
        value: cHits,
        turnsRemaining: tpl.turns,
        stacks: 1,
        maxStacks: 1,
        undispellable: Boolean(tpl.undispellable),
        crystalFixedDmg: tpl.crystalFixedDmg ?? 2435,
        crystalCdIncSec: tpl.crystalCdIncSec ?? 14,
      });
      return true;
    }

    // 턴제 도트딜 디버프는 갯수 한계가 있는 도트(예: 홍염 1, 화상 3, 중독 3) 제외하고는 계속 독립 인스턴스로 FIFO 큐에 쌓임
    if (tpl.kind === "dot") {
      // 홍염 1·화상 3·중독 3 개수 제한은 근거 없음 → 없앰 (사용자 확인 2026-12-05). 출혈 피해 증가 최대 5개는 computeDotTick
      const dotCap = tpl.maxStacks ?? 99;
      const currentCount = target.fifoMods.filter((m) => m.stat === tpl.stat).length;
      if (currentCount >= dotCap) {
        return false;
      }
      const srcUnit = units.find((u) => u.spec.unitId === sourceUnitId);
      const srcSnap = srcUnit ? statusSrcSnap(srcUnit) : null;
      const dotMult = Math.max(
        0,
        (1 + (srcSnap?.dotDmgUpPct ?? 0) / 100) * (1 + snap.incomingDotDmgPct / 100)
      );
      target.fifoMods.push({
        uid: `mod_${globalModSeq++}`,
        sourceUnitId,
        key: tpl.key,
        label: tpl.label,
        kind: tpl.kind,
        stat: tpl.stat,
        value: tpl.value,
        turnsRemaining: tpl.turns,
        initialTurns: tpl.turns,
        stacks: 1,
        maxStacks: dotCap,
        undispellable: Boolean(tpl.undispellable),
        dotBasis: tpl.dotBasis,
        dotAttackType: tpl.dotAttackType,
        dotDmgMult: dotMult,
      });
      syncUnitMaxHp(target);
      return true;
    }

    // 마력 역류 (사용자 2026-12-06): 하나하나 자기 지속 턴을 가진 별개 디버프, 최대 N개(툴팁 7)
    if (tpl.stat === "mana_backflow") {
      const cap = mp("마력 역류", "count_1", 7);
      if (target.fifoMods.filter((m) => m.stat === "mana_backflow").length >= cap) return false;
      tpl = { ...tpl, key: `mana_backflow_${globalModSeq}`, maxStacks: 1 };
    }
    // 운명의 실·마력 고치 (사용자 2026-12-08): 적중마다 따로 얻는 해제 가능한 턴제 버프 하나씩 (중첩형 아님, 각자 남은 턴)
    if (tpl.stat === "collect_stack") tpl = { ...tpl, key: `${tpl.key}#${globalModSeq}`, maxStacks: 1 };
    // 혼란 [타격 N회] (사용자 2026-12-08): 걸릴 때마다 남은 타격 횟수가 더해짐 (따로 아이콘이 아니라 하나에 누적)
    if (tpl.stat === "confusion") {
      const cur = target.fifoMods.find((m) => m.stat === "confusion");
      if (cur) {
        cur.value += tpl.value;
        cur.sourceUnitId = sourceUnitId;
        return true;
      }
    }
    const defaultMaxStacks =
      tpl.stat === "bomb"
        ? 3
        : tpl.maxStacks ?? 1;
    const existing = target.fifoMods.find(
      (m) =>
        m.key === tpl.key ||
        (!tpl.undispellable &&
          !m.undispellable &&
          tpl.kind === m.kind &&
          m.stat === tpl.stat &&
          defaultMaxStacks === 1 &&
          (m.maxStacks ?? 1) === 1 &&
          tpl.stat !== "shield" &&
          tpl.stat !== "mana_backflow" &&
          tpl.stat !== "collect_stack" &&
          tpl.kind !== "dot" &&
          tpl.kind !== "cc")
    );
    if (existing) {
      if (defaultMaxStacks > 1) {
        existing.stacks = Math.min(defaultMaxStacks, existing.stacks + 1);
        existing.turnsRemaining = Math.max(existing.turnsRemaining, tpl.turns);
        existing.sourceUnitId = sourceUnitId;
      } else {
        // 턴제 버프·디버프 갱신 규칙: 새 수치가 기존보다 작으면 남은 턴수가 더 길어도 무시, 같거나 크면 새 효과·새 턴수로 교체
        if (Math.abs(tpl.value) < Math.abs(existing.value)) {
          return false;
        }
        existing.key = tpl.key;
        existing.label = tpl.label;
        existing.value = tpl.value;
        existing.turnsRemaining = tpl.turns;
        if (tpl.countHits) {
          existing.countLeft = tpl.countHits;
          existing.countBasis = "hit";
        } else if (existing.countLeft !== undefined) {
          existing.countLeft = undefined;
          existing.countBasis = undefined;
        }
        existing.sourceUnitId = sourceUnitId;
      }
      syncUnitMaxHp(target);
      syncUnitImmortalityAndImmunity(target);
      if (tpl.kind === "cc" && isUnitCrowdControlled(target)) {
        const task = () => cancelReservedForUnitIfCCed(target);
        pushEnqueueOp(task, target.spec.unitId, `${target.spec.name} 예약 취소`);
      }
      if (tpl.kind === "cc") watch?.emit({ type: "self_cc", unit: target });
      return true;
    }

    target.fifoMods.push({
      uid: `mod_${globalModSeq++}`,
      sourceUnitId,
      key: tpl.key,
      label: tpl.label,
      kind: tpl.kind,
      stat: tpl.stat,
      value: tpl.value,
      turnsRemaining: tpl.turns,
      initialTurns: tpl.turns,
      stacks: 1,
      maxStacks: defaultMaxStacks,
      undispellable: Boolean(tpl.undispellable),
      dotBasis: tpl.dotBasis,
      dotAttackType: tpl.dotAttackType,
      crystalFixedDmg: tpl.crystalFixedDmg,
      crystalCdIncSec: tpl.crystalCdIncSec,
      auraFixedAtkPct: tpl.auraFixedAtkPct,
      ...(tpl.countHits ? { countLeft: tpl.countHits, countBasis: "hit" as const } : {}),
    });
    syncUnitMaxHp(target);
    syncUnitImmortalityAndImmunity(target);
    if (tpl.stat === "camouflage") {
      checkSurvivorCamouflageStrip(target.spec.side);
    }
    if (tpl.kind === "cc" && isUnitCrowdControlled(target)) {
      const task = () => cancelReservedForUnitIfCCed(target);
      pushEnqueueOp(task, target.spec.unitId, `${target.spec.name} 예약 취소`);
    }
    if (tpl.kind === "cc") watch?.emit({ type: "self_cc", unit: target });
    return true;
  };

  const syncUnitImmortalityAndImmunity = (u: UnitState) => {
    u.allDamageImmuneTurns = u.fifoMods
      .filter((m) => m.stat === "all_immunity")
      .reduce((mx, m) => Math.max(mx, m.turnsRemaining), 0);
    u.immortalityTurnsRemaining = u.fifoMods
      .filter((m) => m.stat === "immortality")
      .reduce((mx, m) => Math.max(mx, m.turnsRemaining), 0);
  };

  const grantImmortalityBuff = (target: UnitState, turns: number) => {
    target.fifoMods = target.fifoMods.filter((m) => m.stat !== "immortality");
    target.fifoMods.push({
      uid: `mod_${globalModSeq++}`,
      sourceUnitId: target.spec.unitId,
      key: "immortality_buff",
      label: "불사",
      kind: "buff",
      stat: "immortality",
      value: 1,
      turnsRemaining: turns,
      stacks: 1,
      maxStacks: 1,
      undispellable: false,
    });
    syncUnitImmortalityAndImmunity(target);
  };

  /**
   * 불사·불굴 상태(생명력 1 고정으로 부활한 상태)에선 회복·보호막이 적용되지 않음. 피해 무효화·피해 면역은 그대로 적용·차감 (사용자 2026-12-06)
   */
  const isHpFixedSurvival = (u: UnitState) => u.immortalityTurnsRemaining > 0 || u.indomitableHitsRemaining > 0;
  /** 불굴은 피격 횟수: 무효화·면역으로 막힌 피격도 1회 차감 (사용자 2026-12-06) */
  const consumeIndomitableOnBlockedHit = (u: UnitState, isExecution = false) => {
    if (!isExecution && u.indomitableHitsRemaining > 0) u.indomitableHitsRemaining -= 1;
  };

  const IMMUNITY_STATS = new Set(["all_immunity", "phys_immunity", "magic_immunity"]);

  const hasDamageImmunity = (defender: UnitState, attackType?: SimAttackType): boolean => {
    if (defender.allDamageImmuneTurns > 0) return true;
    return defender.fifoMods.some(
      (m) =>
        m.stat === "all_immunity" ||
        (attackType === "physical" && m.stat === "phys_immunity") ||
        (attackType === "magic" && m.stat === "magic_immunity")
    );
  };

  /**
   * 불굴 발동 (피해로 사망 / 불사 상태에서 버프 제거·만료로 사망 둘 다). 불굴 부활도 '사망' 이라
   * 다른 영웅의 '사망 시' 반응은 스킬 끝 정산 때 (사용자 2026-12-06). emit 은 부른 쪽이 시점에 맞춰 실행
   */
  const activateIndomitable = (defender: UnitState): (() => void) => {
        (defender as UnitState & { _indomUsed?: boolean })._indomUsed = true;
        defender.deathCount += 1;
        const ind = defender.spec.survival.indomitable!;
        defender.indomitableHitsRemaining = Math.max(1, ind.hits);
        defender.initialIndomitableHits = defender.indomitableHitsRemaining;
        // 불굴 = 생명력 1 고정으로 부활. '불굴 발동 시 시전자 공격력 N% 회복'(동영·카구라)은 아군 전체 회복,
        // 본인은 불굴 중이라 회복 X(생명력 1 유지) (사용자 2026-12-06)
        // 부활·불사처럼 정산 ① 까지 사망 상태: 같은 스킬의 남은 타격을 맞지 않아 불굴 횟수가 깎이지 않음 (사용자 2026-12-06)
        defender.alive = false;
        defender.hp = 0;
        const emit = () => {
          defender.alive = true;
          defender.hp = 1;
          if (defender.transformBuff) setTransform(defender, null); // 불굴도 사망 후 부활 → 변신 초기화
          resetOnRevival(defender);
          applyReviveExtras(defender);
          onSurvivalTriggeredHeroHook(hookRt, defender, "indomitable");
          const healed: string[] = [];
          if (ind.healAtkCoeff && ind.healAtkCoeff > 0) {
            const cSnap = computeUnitCombatSnapshot(defender);
            for (const a of units) {
              if (!a.alive || a.spec.side !== defender.spec.side) continue;
              const v = computeHealValue({ casterSnap: cSnap, casterMaxHp: defender.maxHp, targetMaxHp: a.maxHp, targetSnap: computeUnitCombatSnapshot(a), basis: "caster_atk", coeff: ind.healAtkCoeff });
              const fixed = isHpFixedSurvival(a);
              const got = applyHeal(defender, a, v, "불굴 발동 시 회복");
              // 회복량과 실제로 오른 생명력(최대 생명력에서 잘림)을 같이 보여 줌 (사용자 2026-12-06)
              healed.push(fixed ? `${a.spec.name} (불사·불굴 상태, 변동 없음)` : got === v ? `${a.spec.name} +${got.toLocaleString()}` : `${a.spec.name} ${v.toLocaleString()} (실제 +${got.toLocaleString()})`);
            }
          }
          pushLog(
            "survival",
            `${defender.spec.name} 불굴 발동!`,
            `생명력 1로 부활 (피격 ${defender.indomitableHitsRemaining}회 버팀)${healed.length ? ` · 아군 회복: ${healed.join(", ")}` : ""}`,
            defender
          );
          watch?.emit({ type: "indomitable", unit: defender });
        };
        return emit;
  };

  /**
   * 사망 순간 정리 (부활·불사·불굴로 다시 살아나는 사망 포함, 사용자 2026-12-06):
   * 턴제 버프·디버프·보호막은 모두 사라짐(마력 역류는 실제 사망처럼 넘김). 살아난 뒤 받는 효과(불사 버프 등)는 그 뒤에 붙음
   */
  const wipeOnDeath = (u: UnitState) => {
    const backflows = u.fifoMods.filter((m) => m.stat === "mana_backflow");
    u.fifoMods = [];
    u.shield = 0;
    u.shieldMax = 0;
    syncUnitMaxHp(u);
    syncUnitImmortalityAndImmunity(u);
    if (backflows.length) transferBackflow(u, backflows, "사망");
  };
  /**
   * 각성 게이지 = '자원'(opClass.ts). 자원 변화는 생긴 순간 적재(EQ)에 등록되고 등록 순서대로 실행 (판정 순서 설계
   * docs/ENGINE_RESOLUTION_ORDER.md, 사용자 2026-12-07). 상한·패시브 판정은 실행할 때 그 자리에서.
   *  - 사망 −10%: 사망 판정 순간 등록, 양 = 그 순간 게이지의 10%(내림). 부활·불사·불굴로 살아나는 사망 포함, 권능은 사망 아님
   *  - 효과 증감(부활·불사·불굴 발동 시 증가, 피격·사망 반응 증가, 이브·루디 감소·강탈): 효과가 발동하는 순간 등록
   * 사례: 윤건 'N회 발동' 추가타(선언 때 등록) → 아리스 −10%(사망 때 등록) / 동영 −10% → 불굴 +40 → 태오 '4명 사망 시' 스킬(반응 블록 등록)
   *       / 파이 −10% → 부활 +180 (가득)
   */
  const applyAwakeningLossNow = (u: UnitState, amount: number) => {
    const aw = u.spec.awakeningSkill;
    if (!aw || u.awakeningUsed || amount <= 0) return;
    u.awakeningGauge = Math.max(0, Math.min(aw.awakeningCost, u.awakeningGauge - amount));
    if (u.awakeningPassiveActive && u.awakeningGauge < aw.awakeningCost) {
      u.awakeningPassiveActive = false;
      const removed = removeAwakeningPassiveMods(u);
      pushLog("skill", `${u.spec.name} 각성 패시브 종료`, `사망으로 게이지 감소 → [${aw.name}] 비활성화${removed ? ` · [상시] 효과 해제: ${removed}` : ""}`, u);
    }
  };
  /** 자원 변화 등록: 턴 큐 안이면 적재(EQ) 맨 뒤, 밖이면 바로. 죽은 영웅 것도 지우지 않음(나중에 스킬 부활해도 반영) */
  const enqueueResourceChange = (fn: () => void, label: string) => {
    if (!queueDepth) {
      fn();
      return;
    }
    pushEnqueueOp(fn, undefined, label);
  };
  const applyDeathAwakeningLoss = (u: UnitState) => {
    const aw = u.spec.awakeningSkill;
    if (!aw || u.awakeningUsed || u.awakeningGauge <= 0) return;
    const amount = Math.floor(u.awakeningGauge * 0.1);
    if (amount <= 0) return;
    enqueueResourceChange(() => {
      if (!u.spec.awakeningSkill || u.awakeningUsed) return;
      const before = u.awakeningGauge;
      const after = Math.max(0, before - amount);
      pushLog("survival", `${u.spec.name} 사망 각성 게이지 감소`, `사망 시 10% 감소 −${amount}: ${Math.round(before)} → ${Math.round(after)}`, u);
      applyAwakeningLossNow(u, amount);
    }, `${u.spec.name} 사망 각성 게이지 −${amount}`);
  };
  /** 효과로 인한 각성 게이지 증감 (자원): 발동 순간 적재에 등록. 강탈은 실행 때 실제로 뺀 만큼 시전자에게 */
  const queueEffectGaugeChange = (u: UnitState, amount: number, label: string, stealTo?: UnitState) => {
    if (!amount) return;
    enqueueResourceChange(() => {
      if (!u.spec.awakeningSkill || u.awakeningUsed) return;
      const before = u.awakeningGauge;
      gainAwakening(u, amount);
      const diff = u.awakeningGauge - before;
      let stealNote = "";
      if (stealTo && diff < 0) {
        const b = stealTo.awakeningGauge;
        gainAwakening(stealTo, -diff);
        stealNote = ` · ${stealTo.spec.name} ${Math.round(b)} → ${Math.round(stealTo.awakeningGauge)} (강탈)`;
      }
      pushLog("passive_proc", `${u.spec.name} 각성 게이지 ${amount > 0 ? "증가" : "감소"}`, `${label} ${amount > 0 ? "+" : ""}${amount}: ${Math.round(before)} → ${Math.round(u.awakeningGauge)}${stealNote}`, u);
    }, `${u.spec.name} 각성 게이지 ${amount > 0 ? "+" : ""}${amount}`);
  };
  /** '자신 사망 시' 효과는 죽는 순간 (살아나는 사망 포함): 정산 ① 에서 부활·연속 발동보다 먼저 (사용자 2026-12-06, 시노부 극독) */
  /**
   * 불사가 만료·해제로 끝나 다시 죽을 때도 '자신 사망 시' 효과를 또 발동할지 (사용자 인게임 실험 대기, 2026-12-06).
   * 지금은 '사망은 사망' 으로 보고 발동. 실험 결과가 '안 나감' 이면 false 로
   */
  const SELF_DEATH_ON_IMMORTALITY_END = true;
  /**
   * 스킬로 사망 아군 부활 (로지·유이·카린·클레미스 각성기·이브 처치 시). 불사 상태로 부활 = 생명력 1 고정 + 불사 버프,
   * '부활 시' 와 '불사 발동 시' 둘 다 발동(immortal 사건). 그냥 부활 = 생명력 N%, '부활 시' 만 (사용자 2026-12-06)
   */
  const reviveUnitBySkill = (dead: UnitState, o: { hpRatio: number; immortalTurns?: number; authority?: boolean }): string => {
    dead.alive = true;
    dead.fifoMods = [];
    resetOnRevival(dead);
    syncUnitMaxHp(dead);
    if (o.authority) dead.authorityAvailable = true;
    if (o.immortalTurns) {
      dead.hp = 1;
      grantImmortalityBuff(dead, o.immortalTurns);
      watch?.emit({ type: "immortal", unit: dead });
      return `${dead.spec.name} 불사 상태로 부활 (생명력 1 고정, 불사 ${o.immortalTurns}턴)`;
    }
    dead.hp = Math.max(1, Math.floor(dead.maxHp * o.hpRatio));
    watch?.emit({ type: "revive", unit: dead });
    return `${dead.spec.name} 생명력 ${Math.round(o.hpRatio * 100)}%로 부활`;
  };
  /** 클레미스 각성기 '부활 시 / 불사 발동 시 행동 제어 면역': 살아난 아군에게만 */
  const giveReviveCcImmune = (dead: UnitState, caster: UnitState, turns: number) => {
    addFifoMod(dead, caster.spec.unitId, { key: "revive_cc_immunity", label: "행동 제어 면역", kind: "buff", stat: "cc_immunity", value: 1, turns, baseChance: 100 });
  };
  /** 클레미스 각성기: 불사 부활은 공격형·마법형만, 나머지 형은 생명력 N% 부활 */
  const skillImmortalTurnsFor = (skill: CompiledSkillSpec, dead: UnitState): number | undefined =>
    skill.reviveWithImmortalityTurns && (!skill.reviveImmortalRoles?.length || skill.reviveImmortalRoles.includes(String(dead.spec.role).replace(/형$/, "")))
      ? skill.reviveWithImmortalityTurns
      : undefined;
  /**
   * 패시브 '자신 부활 시' 자기 효과(무효화·각성 게이지·위장, 생존 칸 survival.revive): 부활·불사·불굴 어느 쪽으로 살아나도 (사용자 2026-12-06).
   * 대부분 원문이 전투당 1회라 한 번만 (부활 패시브는 어차피 1회)
   */
  const applyReviveExtras = (u: UnitState) => {
    const rev = u.spec.survival.revive;
    const flag = u as UnitState & { _reviveExtrasUsed?: boolean };
    if (!rev || flag._reviveExtrasUsed) return;
    flag._reviveExtrasUsed = true;
    if (rev.nullifyHits) u.nullifyHitsRemaining = Math.max(u.nullifyHitsRemaining, rev.nullifyHits);
    if (rev.awGaugeGain) queueEffectGaugeChange(u, rev.awGaugeGain, "부활 시 각성 게이지 증가");
    if (rev.camouflageTurns) {
      addFifoMod(u, u.spec.unitId, {
        key: "revive_camouflage",
        label: "위장",
        kind: "buff",
        stat: "camouflage",
        value: 1,
        turns: rev.camouflageTurns,
        baseChance: 100,
      });
    }
  };
  const emitSelfDeath = (u: UnitState) => watch?.emit({ type: "death", unit: u, scope: "self" });

  const killUnitFromImmortalityLoss = (
    target: UnitState,
    reasonDetail: string,
    killer?: UnitState | null,
    /** 불사 버프가 만료·해제·턴 감소로 끝나 죽는 경우 (즉사 등은 false) */
    immortalityEnd = false
  ) => {
    if (!target.alive) return;
    // 불사가 버프 제거·만료로 풀려 사망 → 아직 불굴이 남아 있으면 사망 후 불굴로 부활 (사용자 2026-12-06)
    if (
      target.spec.survival.indomitable &&
      !(target as UnitState & { _indomUsed?: boolean })._indomUsed &&
      !target.fifoMods.some((m) => m.stat === "eternal_death")
    ) {
      target.immortalityTurnsRemaining = 0;
      wipeOnDeath(target);
      basicQueueOnDeath(target);
      applyDeathAwakeningLoss(target);
      pushLog("death", `${target.spec.name} 불사 해제`, `${reasonDetail} → 불굴로 부활`, target);
      if (!immortalityEnd || SELF_DEATH_ON_IMMORTALITY_END) emitSelfDeath(target);
      const emitInd = activateIndomitable(target);
      pushActionIrq(1, markPendingRevival(target, emitInd), target, `${target.spec.name} 불굴`, "indomitable");
      queueDeathSettle(target);
      return;
    }
    target.hp = 0;
    target.alive = false;
    target.shield = 0;
    target.shieldMax = 0;
    target.immortalityTurnsRemaining = 0;
    target.allDamageImmuneTurns = 0;
    target.deathCount += 1;
    const deadBackflows = target.fifoMods.filter((m) => m.stat === "mana_backflow");
    target.fifoMods = [];
    if (deadBackflows.length) transferBackflow(target, deadBackflows, "사망");
    basicQueueOnDeath(target);
    applyDeathAwakeningLoss(target);
    if (killer) killer.kills += 1;
    const emit = () => {
      pushLog("death", `${target.spec.name} 사망`, reasonDetail, target);
      checkSurvivorCamouflageStrip(target.spec.side);
      if (target.transformBuff) setTransform(target, null); // 사망 시 교체 해제
      if (!immortalityEnd || SELF_DEATH_ON_IMMORTALITY_END) watch?.emit({ type: "death", unit: target, scope: "self" });
      queueDeathSettle(target);
    };
    if (activeStackQueue) activeStackQueue.push({ unit: target, run: emit });
    else emit();
  };

  const applyHeal = (
    caster: UnitState,
    target: UnitState,
    amount: number,
    _label: string
  ): number => {
    if (!target.alive || amount <= 0) return 0;
    if (isHpFixedSurvival(target)) return 0; // 불사·불굴 중 회복 X
    const tSnap = computeUnitCombatSnapshot(target);
    if (tSnap.healBlocked || tSnap.hpLocked) return 0;
    const prevHp = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const healed = Math.max(0, target.hp - prevHp);
    caster.totalHealingDone += healed;
    return healed;
  };

  const applyShield = (
    target: UnitState,
    amount: number,
    turns: number,
    sourceUnitId: string,
    label: string,
    undispellable = false
  ) => {
    if (!target.alive || amount <= 0) return;
    // 불사 상태(생명력 1 고정)에선 보호막이 의미 없어 생기지 않음 (사용자 2026-12-06)
    if (isHpFixedSurvival(target)) return;
    const snap = computeUnitCombatSnapshot(target);
    if (snap.buffBlocked) return;
    // 받는 보호막 감소 (이브 6초월·스쿨드): 받는 보호막량이 N% 줄어듦, 최대 100%
    const shieldDown = Math.min(100, Math.abs(sumUnitStatModsPair(target, "shield_down_pct", "shield_down_pct")));
    if (shieldDown > 0) amount = Math.floor(amount * (1 - shieldDown / 100));
    if (amount <= 0) return;
    // 보호막은 하나 (사용자 규칙 2026-12-07): 새 보호막이 '현재 남은 수치'보다 높을 때만 수치·턴·해제 속성(해제 불가/가능)을 전부 덮어씀.
    // 해제 불가 권능 보호막이라도 남은 수치가 더 낮으면 해제 가능 보호막으로 바뀜. 같거나 낮으면 무시
    if (amount > target.shield) {
      target.shield = amount;
      target.shieldMax = amount;
      target.fifoMods = target.fifoMods.filter((m) => m.key !== "active_shield");
      addFifoMod(target, sourceUnitId, {
        key: "active_shield",
        label,
        kind: "shield",
        stat: "shield",
        value: amount,
        turns,
        baseChance: 100,
        ...(undispellable ? { undispellable: true } : {}),
      });
    }
  };

  const handleSpecialDebuffEnd = (
    target: UnitState,
    m: FifoModifier,
    reason: "natural_tick" | "turn_reduction" | "dispel" | "detonate"
  ) => {
    if (!target.alive) return;
    const src = units.find((u) => u.spec.unitId === m.sourceUnitId) ?? null;
    const srcSnap = src ? statusSrcSnap(src) : null;
    const tSnap = computeUnitCombatSnapshot(target);

    if (m.stat === "freeze") {
      const raw = Math.floor(target.maxHp * 0.4 * (467 / (tSnap.def * 0.6 + 467)));
      const cap = srcSnap ? Math.floor(srcSnap.atk * 3.0) : raw;
      const dmg = Math.max(0, Math.min(raw, cap));
      if (dmg > 0) applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "glacial_freeze") {
      const raw = Math.floor(target.maxHp * 0.6 * (467 / (tSnap.def * 0.6 + 467)));
      const cap = srcSnap ? Math.floor(srcSnap.atk * 4.0) : raw;
      const dmg = Math.max(0, Math.min(raw, cap));
      if (dmg > 0) applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "petrify") {
      const atk = srcSnap ? srcSnap.atk : 1000;
      const dmg = Math.max(0, Math.floor(atk * 1.2 * (467 / (tSnap.def + 467))));
      if (dmg > 0) applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "instant_death" && reason !== "dispel") {
      const expireOps = getEffectOpsForEvent("즉사", "on_expire_by_turn");
      const expireMsg = expireOps[0]?.condition
        ? `즉사 지속시간 만료로 즉시 사망`
        : "즉사 지속시간 만료로 즉시 사망";
      if (target.authorityAvailable) target.authorityAvailable = false;
      killUnitFromImmortalityLoss(target, expireMsg, src);
    } else if (m.stat === "mana_backflow" && (reason === "natural_tick" || reason === "turn_reduction")) {
      transferBackflow(target, [m], "만료");
    } else if (m.stat === "bomb" && reason !== "dispel") {
      const stacks = Math.max(1, m.stacks);
      const atk = srcSnap ? srcSnap.atk : 1000;
      const dmg = Math.max(0, Math.floor(atk * 1.2 * stacks * (467 / (tSnap.def * 0.6 + 467))));
      if (dmg > 0) applyDirectSingleHpDamage(src, target, dmg, false, false);
      // 터질 때 부여 = 효과 사전 하위 부여 (턴제 버프 감소·마비, 스킬 상세 수치 우선)
      if (target.alive) {
        const done = applyEffectGrants("폭탄", target, {
          sourceUnitId: m.sourceUnitId,
          detail: detailOfUnit(src, "폭탄"),
          roll: "raw",
          keyOf: (_k, stat) => (stat === "paralysis" ? "bomb_paralysis" : `bomb_${stat}`),
          labelOf: (l) => `${l}(폭탄)`,
        });
        if (done === null) {
          reduceEnemyBuffTurns(target, 1, src);
          if (target.alive && rng.chance(60))
            addFifoMod(target, m.sourceUnitId, { key: "bomb_paralysis", label: "마비(폭탄)", kind: "cc", stat: "paralysis", value: 1, turns: 2, baseChance: 100 });
        }
      }
    }
  };

  // 해제 가능 여부: 원문 [해제 불가]·중첩형 버프·16절 편집 값 (dispelRules.ts)
  const dispelRuleMap = { ...(params.enemyTeam.dispelRules ?? {}), ...(params.allyTeam.dispelRules ?? {}) };
  const undisp = (m: FifoModifier) => isUndispellableMod(m, dispelRuleMap);

  const cleanseCC = (target: UnitState, maxCount = 3): number => {
    let removed = 0;
    const removedMods: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (removed < maxCount && m.kind === "cc" && !undisp(m)) {
        removed++;
        removedMods.push(m);
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    for (const rm of removedMods) {
      handleSpecialDebuffEnd(target, rm, "dispel");
    }
    return removed;
  };

  const dispelEnemyBuffs = (target: UnitState, count: number, killer?: UnitState | null): number => {
    if (count <= 0 || !target.alive) return 0;
    let removed = 0;
    let immortalityRemoved = false;
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      // 버프 해제는 피해 면역(물리/마법/모든) · 피해 무효화 · 권능을 해제할 수 없음
      const immuneToDispel = IMMUNITY_STATS.has(m.stat) || m.stat === "nullify";
      if (
        removed < count &&
        !undisp(m) &&
        !immuneToDispel &&
        (m.kind === "buff" || m.kind === "hot" || m.kind === "shield")
      ) {
        removed++;
        if (m.stat === "shield") target.shield = 0;
        if (m.stat === "immortality") immortalityRemoved = true;
        onFifoModifierExpired(hookRt, target, m, "dispel");
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    syncUnitImmortalityAndImmunity(target);
    if (immortalityRemoved && target.immortalityTurnsRemaining <= 0 && target.alive) {
      killUnitFromImmortalityLoss(target, "버프 해제로 불사 제거 사망", killer, true);
    }
    return removed;
  };

  const reduceEnemyBuffTurns = (target: UnitState, dec: number, killer?: UnitState | null): number => {
    if (dec <= 0 || !target.alive) return 0;
    let expiredCount = 0;
    let immortalityExpired = false;
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      // 턴제 버프 감소는 피해 면역을 포함해 모든 턴제 버프(해제불가 제외)에 적용 (횟수제 무효화는 제외)
      if (
        !undisp(m) &&
        m.stat !== "nullify" &&
        (m.kind === "buff" || m.kind === "hot" || m.kind === "shield")
      ) {
        m.turnsRemaining -= dec;
        if (m.turnsRemaining <= 0) {
          expiredCount++;
          if (m.stat === "shield") target.shield = 0;
          if (m.stat === "immortality") immortalityExpired = true;
          onFifoModifierExpired(hookRt, target, m, "turn_reduction");
          continue;
        }
      }
      kept.push(m);
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    syncUnitImmortalityAndImmunity(target);
    if (immortalityExpired && target.immortalityTurnsRemaining <= 0 && target.alive) {
      killUnitFromImmortalityLoss(target, "턴제 버프 감소로 불사 만료 사망", killer, true);
    }
    return expiredCount;
  };

  const dispelAllyDebuffs = (target: UnitState, count: number): number => {
    if (count <= 0 || !target.alive) return 0;
    let removed = 0;
    const removedMods: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (
        removed < count &&
        !undisp(m) &&
        (m.kind === "debuff" || m.kind === "cc" || m.kind === "dot")
      ) {
        removed++;
        removedMods.push(m);
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    for (const rm of removedMods) {
      handleSpecialDebuffEnd(target, rm, "dispel");
    }
    return removed;
  };

  /** 쿨타임 감소 대상 '자신' / '자신 + 공격력이 가장 높은 아군' / '자신 + 아군 후열 N명' */
  const cdScopeTargets = (caster: UnitState, skill: CompiledSkillSpec): UnitState[] => {
    const out = [caster];
    const ex = skill.reduceCdExtra;
    if (!ex) return out;
    const others = units.filter((x) => x.alive && x.spec.side === caster.spec.side && x !== caster);
    if (ex.kind === "highest_atk") {
      others.sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk);
      out.push(...others.slice(0, ex.count));
    } else {
      out.push(...others.filter((x) => x.spec.row === "back").slice(0, ex.count));
    }
    return out;
  };
  const reduceCooldowns = (target: UnitState, sec: number) => {
    for (const sk of target.spec.activeSkills) {
      target.cooldowns[sk.skillId] = Math.max(0, (target.cooldowns[sk.skillId] ?? 0) - sec);
    }
  };

  /** 쿨타임 증가의 대상 상태 조건·확률 (스쿨드 '[마법 취약] 상태일 경우 … [60% 확률]') */
  const cdUpOk = (caster: UnitState, target: UnitState, skill: CompiledSkillSpec): boolean => {
    const req = skill.increaseEnemyCdReq;
    if (!req) return true;
    if (req.name && !unitHasStatus(target, req.name, req.minStacks ?? 1)) return false;
    const pct = computeStatusSuccessPct(req.chance, computeUnitCombatSnapshot(caster), computeUnitCombatSnapshot(target), false);
    return rng.chance(pct);
  };
  const increaseCooldowns = (target: UnitState, sec: number) => {
    if (!target.alive || sec <= 0) return;
    for (const sk of target.spec.activeSkills) {
      target.cooldowns[sk.skillId] = Math.min(
        sk.cooldownSec + 30,
        (target.cooldowns[sk.skillId] ?? 0) + sec
      );
    }
    const cancelOnCdInc = () => {
      const ownedIds = new Set(target.spec.activeSkills.map((s) => s.skillId));
      const q = pendingReserved[target.spec.side];
      for (let i = q.length - 1; i >= 0; i--) {
        if (ownedIds.has(q[i])) {
          const removedId = q.splice(i, 1)[0];
          const skName = target.spec.activeSkills.find((s) => s.skillId === removedId)?.name ?? removedId;
          pushLog(
            "reserve_cancel",
            `${target.spec.name} 예약 취소`,
            `[${skName}] 쿨타임 증가로 스킬 예약 해제`,
            target
          );
        }
      }
    };
    pushEnqueueOp(cancelOnCdInc, target.spec.unitId, `${target.spec.name} 예약 취소 (쿨증)`);
  };

  /** 각성 패시브로 건 [상시] 효과를 모두 걷고, 로그용 요약을 돌려준다 (같은 효과는 한 번만) */
  const removeAwakeningPassiveMods = (owner: UnitState): string => {
    const prefix = `awakening_passive_${owner.spec.unitId}_`;
    const labels = new Set<string>();
    for (const u of units) {
      for (const m of u.permanentMods) if (m.key.startsWith(prefix)) labels.add(m.label.replace(/^.*\(|\)$/g, ""));
      u.permanentMods = u.permanentMods.filter((m) => !m.key.startsWith(prefix));
    }
    return [...labels].join(", ");
  };
  const gainAwakening = (target: UnitState, amount: number, isNaturalGain = false) => {
    if (!target.alive || !target.spec.awakeningSkill || target.awakeningUsed) return;
    const awSkill = target.spec.awakeningSkill;
    if (target.awakeningPassiveActive && isNaturalGain) return;
    target.awakeningGauge = Math.max(
      0,
      Math.min(awSkill.awakeningCost, target.awakeningGauge + amount)
    );
    if (
      awSkill.isAwakeningPassive &&
      !target.awakeningPassiveActive &&
      target.awakeningGauge >= awSkill.awakeningCost
    ) {
      target.awakeningPassiveActive = true;
      pushLog(
        "skill",
        `${target.spec.name} [${awSkill.name}] 각성 패시브 발동`,
        `게이지 ${awSkill.awakeningCost} 도달로 상시 각성 패시브 활성화`,
        target
      );
      // 각성 패시브 켜질 때 효과 (원문 줄로, 영웅 이름 분기 제거 2026-12-06): 한 번만, [상시] 줄은 상시로
      {
        // [상시] 여부 = 같은 이름 op 의 지속 칸(always) (C 5단계 마무리: 원문 대신 op)
        const nkA = (x: string) => x.replace(/^-/, "").replace(/\s+/g, "");
        const isPerm = (label: string) => (awSkill.microOps ?? []).some((o) => nkA(String(o.payload?.effectName ?? o.name)) === nkA(label) && o.payload?.durationType === "always");
        const enemyApps = awSkill.appliedModifiers.filter((ap) => ap.side === "enemy");
        const enemyLabels = new Set(enemyApps.map((ap) => ap.mod.label));
        const seen = new Set<string>();
        const applied: Record<string, string[]> = {}; // 로그용: 받는 쪽 → 효과
        const note = (side: string, text: string) => (applied[side] ??= []).push(text);
        for (const ap of awSkill.appliedModifiers) {
          if (ap.side === "ally" && enemyLabels.has(ap.mod.label)) continue; // 강화 줄이 아군 머리줄 아래로 읽힌 복제
          const k = `${ap.side}|${ap.mod.label}`;
          if (seen.has(k)) continue;
          seen.add(k);
          const recv = ap.side === "self" ? [target] : units.filter((u) => u.alive && (ap.side === "enemy" ? u.spec.side !== target.spec.side : u.spec.side === target.spec.side));
          if (recv.length) note(ap.side === "self" ? "자신" : ap.side === "enemy" ? "모든 적군" : "모든 아군", `${ap.mod.label} ${ap.mod.value}%${isPerm(ap.mod.label) ? " [상시]" : ""}`);
          for (const r of recv) {
            if (isPerm(ap.mod.label)) {
              addPermMod(r, {
                key: `awakening_passive_${target.spec.unitId}_${ap.mod.stat}`,
                groupKey: `awakening_passive_${ap.mod.stat}`,
                label: `${awSkill.name} (${ap.mod.label} ${ap.mod.value}%)`,
                kind: ap.mod.kind === "buff" ? "buff" : "debuff",
                stat: ap.mod.stat,
                value: ap.mod.value,
              });
            } else {
              addFifoMod(r, target.spec.unitId, ap.mod);
            }
          }
        }
        // '모든 피해가 방어 무시 피해로 적용 [상시]' = 부가효과 상세 '방어력을 N% 무시' (사용자 확인 2026-12-05, 모든 공격)
        const ignOp = (awSkill.microOps ?? []).find((o) => String(o.payload?.effectName ?? "") === "방어 무시" && o.payload?.durationType === "always" && (o.targetSide ?? "self") === "self");
        if (ignOp) {
          const ignPct = Number(ignOp.payload?.value) || 40;
          addPermMod(target, {
            key: `awakening_passive_${target.spec.unitId}_def_ignore`,
            groupKey: "awakening_passive_def_ignore",
            label: `${awSkill.name} (방어 무시 ${ignPct}%)`,
            kind: "buff",
            stat: "def_ignore_pct",
            value: ignPct,
          });
          note("자신", `방어 무시 ${ignPct}% [상시]`);
        }
        if (Object.keys(applied).length) {
          pushLog(
            "skill",
            `${target.spec.name} [${awSkill.name}] 각성 패시브 효과 적용`,
            Object.entries(applied).map(([who, list]) => `${who}: ${list.join(", ")}`).join(" / "),
            target
          );
        }
        // 모든 아군 회복·디버프 해제는 그 행동과 거기서 생긴 반응(부활·청천벽력 등)이 끝난 뒤 = EQ (사용자 2026-12-06)
        if (awSkill.healCoeff || awSkill.dispelAllyDebuffCount > 0) {
          pushEnqueueOp(() => {
            if (!target.alive) return;
            const allies = units.filter((u) => u.alive && u.spec.side === target.spec.side);
            const healAmt = awSkill.healCoeff ? Math.round(computeUnitCombatSnapshot(target).atk * awSkill.healCoeff) : 0;
            let dispelled = 0;
            for (const al of allies) {
              if (healAmt > 0) applyHeal(target, al, healAmt, awSkill.name);
              if (awSkill.dispelAllyDebuffCount > 0) dispelled += dispelAllyDebuffs(al, awSkill.dispelAllyDebuffCount);
            }
            pushLog(
              "skill",
              `${target.spec.name} [${awSkill.name}] 각성 패시브 발동 효과`,
              `모든 아군${healAmt > 0 ? ` 회복 ${healAmt.toLocaleString()}` : ""}${awSkill.dispelAllyDebuffCount > 0 ? ` · 디버프 해제 ${awSkill.dispelAllyDebuffCount}개씩 (해제 ${dispelled}개)` : ""}`,
              target
            );
          }, target.spec.unitId, `${target.spec.name} [${awSkill.name}] 회복·디버프 해제`);
        }
      }
    }
  };

  const decrementCrystalCounters = (target: UnitState, count: number, depth = 0) => {
    if (!target.alive || count <= 0 || depth > 12) return;
    const popped: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (m.stat === "crystal") {
        m.value -= count;
        if (m.value <= 0) {
          popped.push(m);
          continue;
        }
      }
      kept.push(m);
    }
    if (popped.length === 0) return;
    target.fifoMods = kept;

    for (const cm of popped) {
      if (!target.alive) break;
      const srcUnit = units.find((u) => u.spec.unitId === cm.sourceUnitId) ?? null;
      const fixedDmg = cm.crystalFixedDmg ?? 2435;
      // 수정 결정 폭발은 도트/상태이상 고정 피해로 방호·링크·고통감내를 거치지 않음
      const res = applyDirectSingleHpDamage(srcUnit, target, fixedDmg, true, false);
      activeEffectNotes?.push({
        kind: "debuff",
        text: `[수정 결정 폭발] ${target.spec.name}: ${fixedDmg.toLocaleString()} 고정 피해 (실피해 ${res.hpLoss.toLocaleString()})`,
      });
      pushLog(
        "dot",
        `[수정 결정 폭발] ${target.spec.name}`,
        `남은 피격 횟수를 다 채워 폭발 → ${fixedDmg.toLocaleString()} 고정 피해 (실피해 ${res.hpLoss.toLocaleString()}) · 이어서 스킬 쿨타임 증가 판정`,
        target
      );
      // 터질 때 쿨타임 증가 = 효과 사전 하위 부여 (값은 스킬에서 읽은 crystalCdIncSec 우선, 확률은 효과 적중·저항 반영)
      if (target.alive) {
        const cdSec = cm.crystalCdIncSec ?? 14;
        const done = applyEffectGrants("수정 결정", target, {
          sourceUnitId: cm.sourceUnitId,
          detail: detailOfUnit(srcUnit, "수정 결정"),
          roll: "status",
          override: { "쿨타임 증가": { value: cdSec } },
        });
        if (done?.length)
          activeEffectNotes?.push({ kind: "cd", text: `[수정 결정] ${target.spec.name}: 스킬 쿨타임 +${cdSec}초` });
        if (done === null && cdSec > 0 && !target.fifoMods.some((x) => x.stat === "cd_inc_immunity")) {
          const srcSnap = srcUnit ? statusSrcSnap(srcUnit) : null;
          const effPct = srcSnap ? computeStatusSuccessPct(100, srcSnap, computeUnitCombatSnapshot(target)) : 100;
          if (rng.chance(effPct)) {
            increaseCooldowns(target, cdSec);
            activeEffectNotes?.push({ kind: "cd", text: `[수정 결정] ${target.spec.name}: 스킬 쿨타임 +${cdSec}초` });
          }
        }
      }
      // 수정 결정이 터지면서 이 역시 도트 딜 처리가 되어 다른 수정 결정의 카운트를 줄임
      if (target.alive && target.fifoMods.some((m) => m.stat === "crystal")) {
        decrementCrystalCounters(target, 1, depth + 1);
      }
    }
  };

  /**
   * 악성 채무 (오르카, 사용자 2026-12-06 = 수정 결정과 같은 구조): 해제 가능한 디버프, 아이콘에 남은 피격 횟수.
   * 피격(직접 대상·지속 피해 틱)마다 1 감소, 0 이 되면 사라지고 효과 사전 하위 부여(방어력 감소·물리 취약 1중첩, 최대 2중첩, 해제 불가).
   * 최대 중첩이어도 악성 채무는 걸리지만 채워도 더 늘지 않음
   */
  const decrementDebtCounters = (target: UnitState) => {
    if (!target.alive) return;
    const popped: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (m.stat !== "debt") continue;
      m.value -= 1;
      if (m.value <= 0) popped.push(m);
    }
    if (!popped.length) return;
    target.fifoMods = target.fifoMods.filter((m) => !popped.includes(m));
    for (const dm of popped) {
      if (!target.alive) break;
      const src = units.find((u) => u.spec.unitId === dm.sourceUnitId) ?? null;
      const done = applyEffectGrants("악성 채무", target, {
        sourceUnitId: dm.sourceUnitId,
        detail: detailOfUnit(src, "악성 채무"),
        roll: "raw",
        undispellable: true,
        keyOf: (_k, stat) => `debt_${stat}`,
        labelOf: (l) => `${l}(악성 채무)`,
      });
      pushLog("passive_proc", `${target.spec.name} 악성 채무 발동`, done?.length ? done.join(" + ") : "부여 없음", target);
    }
  };

  const triggerOnDirectDamageReceived = (
    attacker: UnitState | null,
    receiver: UnitState,
    directDmgDealt: number,
    isDirectTarget: boolean
  ) => {
    if (!receiver.alive) return;

    // 1. 수정 결정 카운트 감소: 자신이 직접 대상일 때만 감소 (방호·링크 전이 피해는 제외)
    if (isDirectTarget && receiver.fifoMods.some((m) => m.stat === "crystal")) {
      decrementCrystalCounters(receiver, 1);
      if (!receiver.alive) return;
    }
    if (isDirectTarget && receiver.fifoMods.some((m) => m.stat === "debt")) decrementDebtCounters(receiver);
    // '[피격 N회]' 지속 효과(감쇄 등, 사용자 2026-12-08): 직접 피격마다 1 감소, 0 이면 사라짐
    if (isDirectTarget && receiver.fifoMods.some((m) => m.countBasis === "hit")) {
      for (const m of receiver.fifoMods) if (m.countBasis === "hit" && m.countLeft !== undefined) m.countLeft -= 1;
      receiver.fifoMods = receiver.fifoMods.filter((m) => !(m.countBasis === "hit" && (m.countLeft ?? 1) <= 0));
    }

    // 2. 오라 (피격당할 시 시전자 공격력 15% 고정 피해 — 직접·방호·링크 모두 발동)
    const auraMods = receiver.fifoMods.filter((m) => m.stat === "aura");
    for (const am of auraMods) {
      if (!receiver.alive) break;
      const auraCaster = units.find((u) => u.spec.unitId === am.sourceUnitId) ?? attacker;
      if (!auraCaster) continue;
      const cSnap = computeUnitCombatSnapshot(auraCaster);
      const auraDmg = Math.max(0, Math.floor(cSnap.atk * ((am.auraFixedAtkPct ?? mp("오라", "percentage_1", 15)) / 100)));
      if (auraDmg > 0) {
        const res = applyDirectSingleHpDamage(auraCaster, receiver, auraDmg, true, false);
        activeEffectNotes?.push({
          kind: "debuff",
          text: `[오라 고정 피해] ${receiver.spec.name}: ${auraDmg.toLocaleString()} (실피해 ${res.hpLoss.toLocaleString()})`,
        });
      }
    }

    // 3. 감전 (피격당할 시 시전자 공격력 40% 추가 피해 — 직접·방호·링크 모두 발동)
    const shockMods = receiver.fifoMods.filter((m) => m.stat === "shock");
    for (const sm of shockMods) {
      if (!receiver.alive) break;
      const shockCaster = units.find((u) => u.spec.unitId === sm.sourceUnitId) ?? attacker;
      if (!shockCaster) continue;
      const hitRes = computeSingleHitDamage({
        attacker: shockCaster,
        defender: receiver,
        atkSnap: computeUnitCombatSnapshot(shockCaster),
        defSnap: computeUnitCombatSnapshot(receiver),
        rng,
        atkCoeff: mp("감전", "percentage_1", 40) / 100,
        isMiss: false,
      });
      if (hitRes.damage > 0) {
        const res = applyDirectSingleHpDamage(shockCaster, receiver, hitRes.damage, false, false);
        activeEffectNotes?.push({
          kind: "debuff",
          text: `[감전 추가 피해] ${receiver.spec.name}: ${hitRes.damage.toLocaleString()} (실피해 ${res.hpLoss.toLocaleString()})`,
        });
      }
    }

    // 4. 빙극 / 빙결 (적의 공격에 적중당할 시 해제 + 피해 — 직접·방호·링크 모두 발동)
    const glacialMod = receiver.fifoMods.find((m) => m.stat === "glacial_freeze");
    if (glacialMod && receiver.alive) {
      receiver.fifoMods = receiver.fifoMods.filter((m) => m.uid !== glacialMod.uid);
      if (attacker && attacker.alive && directDmgDealt > 0) {
        applyHeal(attacker, attacker, Math.floor((directDmgDealt * mp("빙극", "percentage_1", 100)) / 100), "빙극 회복");
      }
      const fCaster = units.find((u) => u.spec.unitId === glacialMod.sourceUnitId) ?? attacker;
      const fcSnap = fCaster ? statusSrcSnap(fCaster) : null;
      const rSnap = computeUnitCombatSnapshot(receiver);
      const rawGlacial = Math.floor(receiver.maxHp * (mp("빙극", "percentage_2", 60) / 100) * (467 / (rSnap.def * 0.6 + 467)));
      const capGlacial = fcSnap ? Math.floor(fcSnap.atk * 4.0) : rawGlacial;
      const gDmg = Math.max(0, Math.min(rawGlacial, capGlacial));
      if (gDmg > 0) {
        const res = applyDirectSingleHpDamage(fCaster, receiver, gDmg, false, false);
        activeEffectNotes?.push({
          kind: "debuff",
          text: `[빙극 해제 피해] ${receiver.spec.name}: ${gDmg.toLocaleString()} (실피해 ${res.hpLoss.toLocaleString()})`,
        });
        if (res.survivalTriggered === "권능") activeEffectNotes?.push({ kind: "survival", text: `${receiver.spec.name}: 권능 발동` });
      }
    }

    // 5. 마력 역류 (피격 시 하나마다 최대 생명력 12%(6초월 15%), 하나마다 시전자 공격력 90% 상한, 시전자 사망 시 장비·펫·진형 스탯)
    const backflows = receiver.fifoMods.filter((m) => m.stat === "mana_backflow");
    if (backflows.length && receiver.alive) {
      let bfDmg = 0;
      let bfCaster: UnitState | null = null;
      for (const bm of backflows) {
        const c = units.find((u) => u.spec.unitId === bm.sourceUnitId) ?? attacker;
        bfCaster = bfCaster ?? c;
        const bp = backflowParams(c);
        const raw = Math.floor(receiver.maxHp * (bp.pct / 100));
        bfDmg += c ? Math.min(raw, Math.floor(statusSrcSnap(c).atk * (bp.capPct / 100))) : raw;
      }
      if (bfDmg > 0) {
        const res = applyDirectSingleHpDamage(bfCaster, receiver, bfDmg, true, false);
        activeEffectNotes?.push({
          kind: "debuff",
          text: `[마력 역류 피해] ${receiver.spec.name}: ${bfDmg.toLocaleString()} (${backflows.length}개, 실피해 ${res.hpLoss.toLocaleString()})`,
        });
      }
    }

    const freezeMod = receiver.fifoMods.find((m) => m.stat === "freeze");
    if (freezeMod && receiver.alive) {
      receiver.fifoMods = receiver.fifoMods.filter((m) => m.uid !== freezeMod.uid);
      const fCaster = units.find((u) => u.spec.unitId === freezeMod.sourceUnitId) ?? attacker;
      const fcSnap = fCaster ? statusSrcSnap(fCaster) : null;
      const rSnap = computeUnitCombatSnapshot(receiver);
      const rawFreeze = Math.floor(receiver.maxHp * (mp("빙결", "percentage_1", 40) / 100) * (467 / (rSnap.def * (1 - mp("빙결", "percentage_2", 40) / 100) + 467)));
      const capFreeze = fcSnap ? Math.floor(fcSnap.atk * (mp("빙결", "percentage_3", 300) / 100)) : rawFreeze;
      const fDmg = Math.max(0, Math.min(rawFreeze, capFreeze));
      if (fDmg > 0) {
        const res = applyDirectSingleHpDamage(fCaster, receiver, fDmg, false, false);
        activeEffectNotes?.push({
          kind: "debuff",
          text: `[빙결 해제 피해] ${receiver.spec.name}: ${fDmg.toLocaleString()} (실피해 ${res.hpLoss.toLocaleString()})`,
        });
        if (res.survivalTriggered === "권능") activeEffectNotes?.push({ kind: "survival", text: `${receiver.spec.name}: 권능 발동` });
      }
    }
  };

  const findAliveGuardian = (defender: UnitState): UnitState | null => {
    if (!defender.permanentMods.some((m) => m.stat === "guard_protected")) return null;
    const gSlot = defender.customCounters["guarded_by_slot"];
    if (!gSlot) return null;
    return (
      units.find(
        (u) =>
          u.alive &&
          u.spec.side === defender.spec.side &&
          u.spec.slot === gSlot &&
          u.spec.unitId !== defender.spec.unitId &&
          Boolean(u.spec.guard)
      ) ?? null
    );
  };

  const applyHitOrBufferPain = (
    attacker: UnitState | null,
    target: UnitState,
    dmg: number,
    isPenetrate: boolean,
    isExecution: boolean,
    isFixedDamage: boolean,
    painBatch?: Map<string, number>
  ): { blocked: boolean; shieldAbsorbed: number; hpLoss: number; survivalTriggered?: string } => {
    if (!target.alive) return { blocked: true, shieldAbsorbed: 0, hpLoss: 0 };
    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (target.nullifyHitsRemaining > 0) {
      target.nullifyHitsRemaining -= 1;
      consumeIndomitableOnBlockedHit(target);
      return { blocked: true, shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: "피해 무효화" };
    }
    if (!isPenetrate && hasDamageImmunity(target, attacker?.spec.attackType)) {
      consumeIndomitableOnBlockedHit(target);
      return { blocked: true, shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: "피해 면역" };
    }
    if (
      painBatch &&
      !isFixedDamage &&
      !isExecution &&
      target.permanentMods.some((m) => m.stat === "pain_endurance")
    ) {
      painBatch.set(target.spec.unitId, (painBatch.get(target.spec.unitId) || 0) + Math.max(0, Math.floor(dmg)));
      return { blocked: false, shieldAbsorbed: 0, hpLoss: 0 };
    }
    const res = applyDirectSingleHpDamage(attacker, target, dmg, true, isExecution);
    return { blocked: false, ...res };
  };

  const flushPainBatch = (attacker: UnitState | null, painBatch: Map<string, number>) => {
    for (const [unitId, totalDmg] of painBatch.entries()) {
      const u = units.find((x) => x.spec.unitId === unitId);
      if (!u || !u.alive || totalDmg <= 0) continue;
      const pe = u.spec.survival.painEndurance ?? { thresholdPct: mp("고통 감내", "percentage_1", 10), spreadPct: mp("고통 감내", "percentage_2", 75), turns: mp("고통 감내", "duration_turns_1", 5) };
      const threshold = Math.floor(u.maxHp * (pe.thresholdPct / 100));
      if (totalDmg >= threshold) {
        const immediate = Math.floor(totalDmg * (1 - pe.spreadPct / 100));
        const deferred = totalDmg - immediate;
        const perTurn = Math.max(1, Math.floor(deferred / pe.turns));
        applyDirectSingleHpDamage(attacker, u, immediate, true, false);
        if (u.alive && perTurn > 0) {
          u.fifoMods.push({
            uid: `mod_${globalModSeq++}`,
            sourceUnitId: u.spec.unitId,
            key: `pain_endurance_tick_${globalModSeq}`,
            label: "고통 감내 분할",
            kind: "special",
            stat: "pain_endurance_tick",
            value: perTurn,
            turnsRemaining: pe.turns,
            stacks: 1,
            maxStacks: 1,
            undispellable: true,
          });
          activeEffectNotes?.push({
            kind: "buff",
            text: `[고통 감내] ${u.spec.name}: 합산 피해 ${totalDmg.toLocaleString()} → 즉시 ${immediate.toLocaleString()}, ${pe.turns}턴간 매턴 ${perTurn.toLocaleString()} 분할`,
          });
        }
      } else {
        applyDirectSingleHpDamage(attacker, u, totalDmg, true, false);
      }
    }
    painBatch.clear();
  };

  /**
   * Apply a single raw hit against one target, including:
   * Primary nullify/immunity check -> 방호(35%, fixed dmg unmitigated) or 링크(80% / N) split,
   * direct-damage reception status triggers (오라/감전/빙결/빙극/수정결정), 고통 감내 accumulation,
   * shield, lethal survival priority (권능 -> 부활 -> 불사 -> 불굴), and death processing.
   */
  /** HP 가 줄어든 순간: 'HP N% 이하' 감시에 바로 알림 (사용자 2026-12-07, 예전엔 행동 끝에만 확인) */
  const hpDropped = (u: UnitState) => {
    if (u.alive) watch?.emit({ type: "hp_check", unit: u });
  };

  /**
   * 방호·링크 전이 피해 정산 (사용자 2026-12-07): 피해 op 하나의 직접 타격이 모두 끝난 뒤, 그 macro op 끝 큐에서
   * (권능 후속·HP N% 이하 반응 다음에) 타수 순서대로 넣는다. 권능의 '같은 공격 남은 피해로 사망 X' 는 직접 타격만 → 전이 피해는
   * 권능 보호막을 깎고 넘치면 사망(부활·불사·불굴로 이어짐). 정산 중에 새로 터진 권능은 정산 안의 다음 전이 피해를 막음
   */
  type TransferTally = (u: UnitState, how: "방호" | "링크", from: string, r: { blocked: boolean; shieldAbsorbed: number; hpLoss: number; survivalTriggered?: string }) => void;
  type TransferFn = (pb: Map<string, number>, tally: TransferTally) => void;
  let activeTransferDefer: TransferFn[] | null = null;
  /** 정산 시작 전에 이미 권능으로 버티던 영웅: 전이 피해는 권능 보호(권능 유지)를 받지 않음 */
  let transferBypass: Set<UnitState> | null = null;
  const runTransfer = (fn: TransferFn, painBatch?: Map<string, number>) => {
    if (activeTransferDefer) activeTransferDefer.push(fn);
    else fn(painBatch ?? new Map(), () => {});
  };
  /** 피해 op 시작에 부르고, 직접 타격이 끝나면 돌려받은 함수를 부른다 (전이 피해를 macro 끝에 정산으로 올림) */
  const beginTransferDefer = (caster: UnitState) => {
    const prev = activeTransferDefer;
    const list: TransferFn[] = [];
    activeTransferDefer = list;
    return () => {
      activeTransferDefer = prev;
      if (list.length === 0) return;
      const settle = () => {
        const notes: BattleEffectNote[] = [];
        const prevNotes = activeEffectNotes;
        const prevBypass = transferBypass;
        activeEffectNotes = notes;
        transferBypass = new Set(units.filter((u) => u.customCounters["authority_action_guard"]));
        const pb = new Map<string, number>();
        const sums = new Map<string, { unit: UnitState; life: number; how: string; from: Set<string>; dmg: number; shield: number; blocked: number; surv: string[] }>();
        const lifeAtStart = new Map(units.map((u) => [u, u.deathCount] as const));
        const tally: TransferTally = (u, how, from, r) => {
          const k = `${u.spec.unitId}|${how}`;
          const e = sums.get(k) ?? { unit: u, life: lifeAtStart.get(u) ?? u.deathCount, how, from: new Set<string>(), dmg: 0, shield: 0, blocked: 0, surv: [] };
          e.from.add(from);
          e.dmg += r.hpLoss;
          e.shield += r.shieldAbsorbed;
          if (r.blocked && e.unit.alive) e.blocked += 1;
          if (r.survivalTriggered && !e.surv.includes(r.survivalTriggered)) e.surv.push(r.survivalTriggered);
          sums.set(k, e);
        };
        for (const fn of list) fn(pb, tally);
        flushPainBatch(caster, pb);
        transferBypass = prevBypass;
        activeEffectNotes = prevNotes;
        const parts = [...sums.values()].map((e) => {
          const bits = [`${e.dmg.toLocaleString()}`];
          if (e.shield > 0) bits.push(`보호막 ${e.shield.toLocaleString()}`);
          if (e.blocked > 0) bits.push(`막힘 ${e.blocked}회`);
          if (e.surv.length) bits.push(e.surv.join("·"));
          if (e.unit.deathCount !== e.life) bits.push("사망");
          return `${e.unit.spec.name} ${bits.join(", ")} (${e.how}: ${[...e.from].join("·")})`;
        });
        pushLog("passive_proc", `${caster.spec.name} 방호·링크 피해 정산`, parts.join(" / "), caster, undefined, notes);
      };
      if (currentMacroEnd) currentMacroEnd.push(Object.assign(settle, { macroEndRank: 2 }));
      else settle();
    };
  };

  const applyDamageToTargetWithSurvival = (
    attacker: UnitState | null,
    defender: UnitState,
    rawDmg: number,
    isPenetrate: boolean,
    isExecution: boolean,
    baseBreakdown?: Omit<
      DamageBreakdown,
      "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "survivalTriggered"
    >,
    isFixedDamage = false,
    painBatch?: Map<string, number>
  ): DamageBreakdown | null => {
    if (!defender.alive) return null;

    defender.hitTakenCount += 1;

    // 1. Primary target nullify / immunity BEFORE Guard / Link (방호·링크 대상이 무효화/면역으로 씹으면 전이 X)
    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (defender.nullifyHitsRemaining > 0) {
      defender.nullifyHitsRemaining -= 1;
      consumeIndomitableOnBlockedHit(defender);
      if (!baseBreakdown) return null;
      return {
        ...baseBreakdown,
        shieldAbsorbed: 0,
        finalHpLoss: 0,
        survivalTriggered: "피해 무효화",
      };
    }
    if (!isPenetrate && hasDamageImmunity(defender, attacker?.spec.attackType)) {
      consumeIndomitableOnBlockedHit(defender);
      if (!baseBreakdown) return null;
      return {
        ...baseBreakdown,
        shieldAbsorbed: 0,
        finalHpLoss: 0,
        survivalTriggered: "피해 면역",
      };
    }

    const guardian = findAliveGuardian(defender);
    const hasLink = !guardian && defender.fifoMods.some((m) => m.stat === "link");
    const alliesWithLink =
      hasLink && rawDmg > 0
        ? getAliveSide(defender.spec.side)
            .filter((u) => u.fifoMods.some((m) => m.stat === "link"))
            .sort((a, b) => a.spec.slot - b.spec.slot)
        : [];
    let primaryDmg = rawDmg;
    let guardDmg = 0;
    let guardTakeRaw = 0;
    let linkShared = 0;

    if (guardian && rawDmg > 0) {
      guardTakeRaw = Math.floor(rawDmg * 0.35);
      primaryDmg = rawDmg - guardTakeRaw;
      // 고정데미지는 방호의 50% 추가 감쇄 미적용
      guardDmg = isFixedDamage ? guardTakeRaw : Math.floor(guardTakeRaw * 0.5);
    } else if (hasLink && alliesWithLink.length > 1 && rawDmg > 0) {
      // 링크 감소율 = 링크 효과 수치 (루디 6성 강화 20%·각성 20%, 상세 % 기준). 옛 값 1 은 20% 로
      const linkMod = defender.fifoMods.find((m) => m.stat === "link");
      const linkPct = linkMod && linkMod.value > 1 ? Math.min(100, linkMod.value) : mp("링크", "percentage_1", 20);
      const shareTotal = Math.floor(rawDmg * (1 - linkPct / 100));
      const perAlly = Math.floor(shareTotal / alliesWithLink.length);
      primaryDmg = perAlly;
      linkShared = perAlly;
    }

    // 2. Primary target (자신) damage FIRST -> then immediate direct-hit reactions (오라/감전/빙극/빙결/수정결정)
    // (윤건 2스 + 링크: 오라 걸림 -> 자신 데미지 처리 -> 자신 오라 데미지 처리 -> 링크 데미지 처리 -> 링크 오라 데미지 처리)
    const res =
      painBatch &&
      !isFixedDamage &&
      !isExecution &&
      defender.permanentMods.some((m) => m.stat === "pain_endurance")
        ? (() => {
            painBatch.set(
              defender.spec.unitId,
              (painBatch.get(defender.spec.unitId) || 0) + Math.max(0, Math.floor(primaryDmg))
            );
            return { shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: undefined };
          })()
        : applyDirectSingleHpDamage(attacker, defender, primaryDmg, true, isExecution);

    if (res.hpLoss + res.shieldAbsorbed > 0) activeHitTrack?.damaged.add(defender);
    if (defender.alive) {
      triggerOnDirectDamageReceived(attacker, defender, res.hpLoss + res.shieldAbsorbed, true);
    }

    // 3. Guard (방호) or Link (링크) 전이 피해: 이번 공격의 직접 타격이 모두 끝난 뒤 따로 정산 (사용자 2026-12-07)
    //    → 권능은 직접 타격의 남은 피해만 막고, 권능 보호막이 먼저 생긴 뒤 전이 피해가 들어감 (넘치면 사망)
    //    타수마다 적중·피격 판정은 그대로 (정산 때 타수 순서대로 하나씩)
    if (guardian && guardTakeRaw > 0) {
      // 방호로 받은 피해 = 방호자에게 별도 적중 (면역으로 0이어도, 인게임 라드그리드 '아군 N회 적중' 카운터, 사용자 2026-12-06)
      activeHitTrack?.guards.add(guardian);
      const guardedName = defender.spec.name;
      runTransfer((pb, tally) => {
        const gRes = applyHitOrBufferPain(attacker, guardian, guardDmg, false, false, isFixedDamage, pb);
        tally(guardian, "방호", guardedName, gRes);
        if (gRes.survivalTriggered && guardian.alive) {
          activeEffectNotes?.push({
            kind: "survival",
            text: `${guardian.spec.name}: 방호 중 ${gRes.survivalTriggered}`,
          });
        }
        if (!gRes.blocked && guardian.alive) {
          triggerOnDirectDamageReceived(attacker, guardian, gRes.hpLoss + gRes.shieldAbsorbed, false);
        }
      }, painBatch);
    } else if (hasLink && alliesWithLink.length > 1 && rawDmg > 0) {
      const fromName = defender.spec.name;
      for (const ally of alliesWithLink) {
        if (ally.spec.unitId !== defender.spec.unitId) {
          runTransfer((pb, tally) => {
            const lRes = applyHitOrBufferPain(attacker, ally, linkShared, false, false, isFixedDamage, pb);
            tally(ally, "링크", fromName, lRes);
            if (!lRes.blocked && ally.alive) {
              triggerOnDirectDamageReceived(attacker, ally, lRes.hpLoss + lRes.shieldAbsorbed, false);
            }
          }, painBatch);
        }
      }
    }

    if (!baseBreakdown) return null;
    return {
      ...baseBreakdown,
      linkSharedDamage: linkShared > 0 ? linkShared : undefined,
      shieldAbsorbed: res.shieldAbsorbed,
      finalHpLoss: res.hpLoss,
      survivalTriggered: res.survivalTriggered,
    };
  };

  const applyDirectSingleHpDamage = (
    attacker: UnitState | null,
    defender: UnitState,
    dmg: number,
    isPenetrate: boolean,
    isExecution: boolean
  ): { shieldAbsorbed: number; hpLoss: number; survivalTriggered?: string } => {
    if (!defender.alive) return { shieldAbsorbed: 0, hpLoss: 0 };

    // 생명력 고정: 피해 및 회복 차단
    if (defender.fifoMods.some((m) => m.stat === "hp_lock")) {
      return { shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: "생명력 고정" };
    }

    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (defender.nullifyHitsRemaining > 0) {
      defender.nullifyHitsRemaining -= 1;
      consumeIndomitableOnBlockedHit(defender);
      return { shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: "피해 무효화" };
    }

    // Damage immunity (turn-based all/physical/magic, ignored by penetrate!)
    if (!isPenetrate && hasDamageImmunity(defender, attacker?.spec.attackType)) {
      consumeIndomitableOnBlockedHit(defender);
      return { shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: "피해 면역" };
    }

    // Indomitable active state at 1 HP: consumes 1 hit count per incoming hit! (Execution pierces indomitable)
    if (!isExecution && defender.indomitableHitsRemaining > 0 && defender.hp <= 1) {
      defender.indomitableHitsRemaining -= 1;
      if (defender.indomitableHitsRemaining > 0) {
        return { shieldAbsorbed: 0, hpLoss: 0, survivalTriggered: `불굴(${defender.indomitableHitsRemaining}회 남음)` };
      }
      // When hits drop to 0, subsequent check below may kill if lethal!
    }

    // Blessing cap (from buff window blessing_cap_pct or ring/passive survival.blessingRatio), floored
    let remaining = Math.max(0, Math.floor(dmg));
    const blessingPerm = defender.permanentMods.find((m) => m.stat === "blessing_cap_pct");
    const blessing = blessingPerm
      ? Math.min(defender.spec.survival.blessingRatio ?? 1, blessingPerm.value / 100)
      : defender.spec.survival.blessingRatio;
    if (blessing && !isExecution && defender.maxHp > 0) {
      remaining = Math.min(remaining, Math.floor(defender.maxHp * blessing));
    }

    let shieldAbsorbed = 0;
    if (defender.shield > 0 && remaining > 0) {
      shieldAbsorbed = Math.min(defender.shield, remaining);
      defender.shield -= shieldAbsorbed;
      remaining -= shieldAbsorbed;
      if (defender.shield <= 0) {
        defender.shieldMax = 0;
        defender.fifoMods = defender.fifoMods.filter((m) => m.stat !== "shield");
      }
    }

    if (remaining <= 0) {
      return { shieldAbsorbed, hpLoss: 0 };
    }

    const prevHp = defender.hp;
    const wouldDie = defender.hp - remaining <= 0;
    const hasEternalDeath = defender.fifoMods.some((m) => m.stat === "eternal_death");

    const checkSleepWakeup = (hpLost: number) => {
      if (!defender.alive || hpLost <= 0) return;
      const hasSleep = defender.fifoMods.some((m) => m.stat === "sleep" || m.stat === "deep_sleep");
      if (!hasSleep) return;
      defender.fifoMods = defender.fifoMods.filter((m) => {
        if (m.stat !== "sleep" && m.stat !== "deep_sleep") return true;
        const pct = m.stat === "deep_sleep" ? (m.value > 1 ? m.value : 30) : (m.value > 1 ? m.value : 7);
        const req = Math.floor(defender.maxHp * (pct / 100));
        const wake = hpLost >= req;
        if (wake) {
          activeEffectNotes?.push({
            kind: "dispel",
            text: `[${m.label} 해제] ${defender.spec.name}: 최대 생명력 ${pct}% 이상 피해(${hpLost.toLocaleString()} ≥ ${req.toLocaleString()})로 해제`,
          });
        }
        return !wake;
      });
    };

    if (wouldDie) {
      // Authority action guard: 권능이 이번 스킬 타격 중 이미 발동했다면, 해당 스킬의 남은 타격 데미지로는 사망하지 않음
      if (!isExecution && defender.customCounters["authority_action_guard"] && !transferBypass?.has(defender)) {
        defender.hp = 1;
        hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, survivalTriggered: "권능 유지" };
      }

      // Check 불사 active already (Execution pierces immortality)
      if (!isExecution && defender.immortalityTurnsRemaining > 0) {
        defender.hp = 1;
        hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, survivalTriggered: `불사(${defender.immortalityTurnsRemaining}턴)` };
      }

      // Check 불굴 if not yet depleted (Execution pierces indomitable)
      if (!isExecution && defender.indomitableHitsRemaining > 0) {
        defender.hp = 1;
        hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, survivalTriggered: `불굴 유지` };
      }

      // Survival priority strictly: 권능 -> 부활 -> 불사 -> 불굴
      // 1. 권능 (authority) — 처형·즉사는 권능 처리 없이 관통 사망하되 권능이 발동한 것으로 간주
      if (isExecution && defender.authorityAvailable) {
        defender.authorityAvailable = false;
      }
      if (!isExecution && defender.authorityAvailable) {
        defender.authorityAvailable = false;
        defender.customCounters["authority_action_guard"] = 1;
        defender.hp = 1;
        hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        checkSleepWakeup(hpLoss);

        // 스킬로 받은 권능(reviveWithAuthority 등)은 생존 칸이 없을 수 있음 → 보호막 없음
        const auth = defender.spec.survival.authority ?? { shieldAtkRatio: 0, shieldTurns: 0 };
        const snap = computeUnitCombatSnapshot(defender);
        // 원문에 '권능 발동 시 … 보호막' 이 없으면 보호막 없음. 반지 권능 = 반지 설명 수치·[해제 불가], 발동 시점 전투 공격력 기준
        const shieldVal = auth.shieldAtkRatio > 0 ? Math.max(100, Math.floor(snap.atk * auth.shieldAtkRatio)) : 0;
        const lifeAtAuthority = defender.deathCount;
        const emit = () => {
          defender.customCounters["authority_action_guard"] = 0;
          // 권능으로 버틴 뒤 같은 macro op 에서 처형 등으로 사망: 권능은 쓴 것으로 두고 보호막·'권능 발동 시' 효과는 없음 (사망 = 대기 항목 제거)
          if (!defender.alive || defender.deathCount !== lifeAtAuthority) {
            pushLog("survival", `${defender.spec.name} 권능 발동`, "생명력 1로 버텼으나 같은 공격에서 사망 → 보호막·권능 발동 시 효과 없음", defender);
            return;
          }
          const before = defender.shield;
          if (shieldVal > 0) applyShield(defender, shieldVal, auth.shieldTurns, defender.spec.unitId, "권능 보호막", Boolean(auth.shieldUndispellable));
          const got = defender.shield > before;
          pushLog(
            "survival",
            `${defender.spec.name} 권능 발동!`,
            shieldVal <= 0
              ? "생명력 1로 생존"
              : got
                ? `생명력 1로 생존 + 보호막 ${defender.shield.toLocaleString()} 획득`
                : before >= shieldVal
                  ? `생명력 1로 생존 (보호막 ${shieldVal.toLocaleString()} 은 현재 남은 보호막 ${before.toLocaleString()} 이하라 적용 안 됨)`
                  : `생명력 1로 생존 (보호막 ${shieldVal.toLocaleString()} 적용 안 됨: 버프 차단 등)`,
            defender
          );
          onSurvivalTriggeredHeroHook(hookRt, defender, "authority");
          watch?.emit({ type: "authority", unit: defender });
        };
        scheduleSurvival(defender, "authority", emit);
        return { shieldAbsorbed, hpLoss, survivalTriggered: "권능" };
      }

      // 2. 부활 (revive): 영멸 보유 시 발동 불가, 부활 발동도 처치/사망 1회로 카운트
      if (!hasEternalDeath && defender.reviveAvailable) {
        defender.reviveAvailable = false;
        defender.deathCount += 1;
        const rev = defender.spec.survival.revive!;
        const hpLoss = Math.max(0, prevHp);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        defender.alive = false;
        defender.hp = 0;
        wipeOnDeath(defender); // 버프도 지워짐 (사용자 2026-12-06)
        basicQueueOnDeath(defender);
        applyDeathAwakeningLoss(defender);
        emitSelfDeath(defender);
        const emit = () => {
          // 변신 등 교체 상태는 [상시]여도 사망 후 부활하면 초기화 (델론즈, 사용자 2026-12-06)
          if (defender.transformBuff) setTransform(defender, null);
          defender.alive = true;
          // 부활 시 [상시] 패시브는 유지되나 비-[상시] 시작 스택 및 누적 카운터(피격/행동/중첩 등)는 모두 초기화됨
          resetOnRevival(defender);
          defender.customCounters["revived_this_action"] = 1;
          defender.hp = Math.max(1, Math.floor(defender.maxHp * rev.hpRatio));
          applyReviveExtras(defender);
          onSurvivalTriggeredHeroHook(hookRt, defender, "revive");
          pushLog(
            "survival",
            `${defender.spec.name} 부활 발동!`,
            `생명력 ${Math.round(rev.hpRatio * 100)}%로 즉시 부활`,
            defender
          );
          watch?.emit({ type: "revive", unit: defender });
        };
        scheduleSurvival(defender, "revive", emit);
        return { shieldAbsorbed, hpLoss, survivalTriggered: "부활" };
      }

      // 3. 불사 (영멸에 막힘). 처형으로 죽어도 새로 발동할 수 있다 (사용자 규칙 2026-12-05: 처형도 부활·불사·불굴로 생존,
      //    이미 불사·불굴 상태면 처형이 뚫고 다음 단계로)
      if (!hasEternalDeath && defender.spec.survival.immortality) {
        const imm = defender.spec.survival.immortality;
        if (defender.immortalityTurnsRemaining === 0 && !(defender as UnitState & { _immortalityUsed?: boolean })._immortalityUsed) {
          // 불사 = 사망 후 '생명력 1 고정' 으로 부활 + 불사 버프 N턴 (사용자 2026-12-06). 부활처럼 정산 ① 까지 사망 상태,
          // 사망 순간 버프·디버프 모두 사라지고 '자신 사망 시' 발동. 불사 버프가 만료·해제·턴 감소로 끝나면 사망
          (defender as UnitState & { _immortalityUsed?: boolean })._immortalityUsed = true;
          defender.deathCount += 1;
          const hpLoss = Math.max(0, prevHp);
          if (attacker) attacker.totalDamageDealt += hpLoss;
          defender.totalDamageTaken += hpLoss;
          defender.alive = false;
          defender.hp = 0;
          wipeOnDeath(defender);
          basicQueueOnDeath(defender);
          applyDeathAwakeningLoss(defender);
          emitSelfDeath(defender);
          const emit = () => {
            if (defender.transformBuff) setTransform(defender, null); // 불사도 사망 후 부활 → 변신 초기화
            defender.alive = true;
            resetOnRevival(defender);
            defender.customCounters["revived_this_action"] = 1;
            defender.hp = 1;
            grantImmortalityBuff(defender, imm.turns);
            applyReviveExtras(defender);
            onSurvivalTriggeredHeroHook(hookRt, defender, "immortality");
            pushLog(
              "survival",
              `${defender.spec.name} 불사 발동!`,
              `사망 → 생명력 1 고정 상태로 부활, 불사 [${imm.turns}턴] (만료·해제 시 사망)`,
              defender
            );
            watch?.emit({ type: "immortal", unit: defender });
          };
          scheduleSurvival(defender, "immortality", emit);
          return { shieldAbsorbed, hpLoss, survivalTriggered: "불사" };
        }
      }

      // 4. 불굴 (indomitable, pierced by execution & blocked by eternal_death)
      if (!hasEternalDeath && defender.spec.survival.indomitable && !(defender as UnitState & { _indomUsed?: boolean })._indomUsed) {
        const hpLoss = Math.max(0, prevHp);
        if (attacker) attacker.totalDamageDealt += hpLoss;
        defender.totalDamageTaken += hpLoss;
        wipeOnDeath(defender); // 불굴도 사망 후 부활 (사용자 2026-12-06)
        basicQueueOnDeath(defender);
        applyDeathAwakeningLoss(defender);
        emitSelfDeath(defender);
        const emit = activateIndomitable(defender);
        scheduleSurvival(defender, "indomitable", emit);
        return { shieldAbsorbed, hpLoss, survivalTriggered: "불굴" };
      }

      // Actual Death
      defender.hp = 0;
      defender.alive = false;
      defender.shield = 0;
      defender.shieldMax = 0;
      defender.deathCount += 1;
      const deadBackflows = defender.fifoMods.filter((m) => m.stat === "mana_backflow");
      defender.fifoMods = [];
      if (deadBackflows.length) transferBackflow(defender, deadBackflows, "사망");
      basicQueueOnDeath(defender);
      applyDeathAwakeningLoss(defender);
      if (attacker) {
        attacker.totalDamageDealt += prevHp;
        attacker.kills += 1;
      }
      defender.totalDamageTaken += prevHp;
      const emit = () => {
        pushLog("death", `${defender.spec.name} 사망`, `${attacker ? attacker.spec.name + "에게 " : ""}쓰러짐`, defender);
        checkSurvivorCamouflageStrip(defender.spec.side);
        if (defender.transformBuff) setTransform(defender, null); // 사망 시 교체 해제
        watch?.emit({ type: "death", unit: defender, scope: "self" });
        queueDeathSettle(defender);
      };
      if (activeStackQueue) activeStackQueue.push({ unit: defender, run: emit });
      else emit();
      return { shieldAbsorbed, hpLoss: prevHp, survivalTriggered: "사망" };
    }

    // Normal non-lethal HP loss
    defender.hp -= remaining;
    hpDropped(defender);
    if (attacker) attacker.totalDamageDealt += remaining;
    defender.totalDamageTaken += remaining;
    checkSleepWakeup(remaining);
    return { shieldAbsorbed, hpLoss: remaining };
  };

  const applyDirectFixedDamage = (
    attacker: UnitState,
    defender: UnitState,
    amount: number,
    _label: string,
    isPenetrate = false
  ): number => {
    const bd = applyDamageToTargetWithSurvival(attacker, defender, amount, isPenetrate, false, undefined, true);
    return bd ? bd.finalHpLoss : 0;
  };

  // ---------------------------------------------------------
  // 스킬 교체 (델론즈 변신·쥬피 저격 자세, 오공도 같은 로직)
  // 버프가 있는 동안 기본 공격·스킬 칸이 바뀌어 유지, 버프가 끝나거나(만료·해제) 사망하면 원래대로.
  // 교체된 스킬은 자기 쿨타임으로 돌며 처음엔 바로 쓸 수 있음(추정), 원래 스킬 쿨타임은 숨어 있어도 계속 흐름.
  // ---------------------------------------------------------
  const hasTransformBuff = (u: UnitState, name: string) =>
    u.permanentMods.some((m) => m.stat === "transform" && m.label === name) ||
    u.fifoMods.some((m) => m.stat === "transform" && m.label === name);
  const setTransform = (u: UnitState, tf: import("./simTypes").SkillTransformSpec | null) => {
    if (!tf && u.transformBuff && u.transformBase) {
      const name = u.transformBuff;
      u.spec.basicSkill = u.transformBase.basic;
      u.spec.activeSkills = [...u.transformBase.actives];
      u.transformBase = undefined;
      u.transformBuff = undefined;
      u.transformed = false;
      u.permanentMods = u.permanentMods.filter((m) => !(m.stat === "transform" && m.label === name));
      u.fifoMods = u.fifoMods.filter((m) => !(m.stat === "transform" && m.label === name) && m.key !== `transform_cc_immunity`);
      pushLog("passive_proc", `${u.spec.name} ${name} 해제`, "원래 기본 공격·스킬로 돌아옴", u);
      return;
    }
    if (!tf) return;
    if (u.transformBuff && u.transformBuff !== tf.buffName) setTransform(u, null);
    if (!u.transformBase) u.transformBase = { basic: u.spec.basicSkill, actives: [...u.spec.activeSkills] };
    if (tf.basic) u.spec.basicSkill = tf.basic;
    u.spec.activeSkills = u.transformBase.actives.map((sk) => tf.replace[sk.slot as "skill1" | "skill2"] ?? sk);
    u.transformBuff = tf.buffName;
    u.transformed = true;
    if (tf.ccImmune) {
      addFifoMod(u, u.spec.unitId, {
        key: "transform_cc_immunity",
        label: `행동 제어 면역 (${tf.buffName})`,
        kind: "buff",
        stat: "cc_immunity",
        value: 1,
        turns: 9999,
        baseChance: 100,
        undispellable: true,
      });
    }
    pushLog(
      "passive_proc",
      `${u.spec.name} ${tf.buffName}`,
      [tf.basic ? `기본 공격 → ${tf.basic.name}` : "", ...Object.values(tf.replace).map((x) => `스킬 → ${x!.name}`)].filter(Boolean).join(", "),
      u
    );
  };
  /** 시전 때 중첩 소모 (사냥술·마력 정화·인고 N개): 모였으면 모두 소모하고 이번 시전의 추가 피해를 켬 (bonusDamage 가 읽음) */
  const consumeStacksOnCast = (u: UnitState, skill: CompiledSkillSpec) => {
    const scb = skill.stackConsumeBonus;
    if (!scb) return;
    const k = `custom_${scb.effect}`;
    const on = (u.customCounters[k] ?? 0) >= scb.need;
    u.customCounters[`consume_on_${skill.skillId}`] = on ? 1 : 0;
    if (!on) return;
    u.customCounters[k] = 0;
    u.permanentMods = u.permanentMods.filter((m) => m.groupKey !== k);
    pushLog("passive_proc", `${u.spec.name} [${scb.effect}] ${scb.need}개 소모`, `[${skill.name}] 추가 피해`, u);
  };
  /** 교체를 시작하는 스킬을 쓴 직후 */
  const startTransformOnCast = (u: UnitState, skill: CompiledSkillSpec) => {
    consumeStacksOnCast(u, skill);
    const tf = u.spec.transforms?.find((t) => t.sourceSkillId === skill.skillId);
    if (!tf || !u.alive) return;
    if (tf.turns === null) {
      addPermMod(u, { key: `transform_${tf.buffName}`, groupKey: `transform_${tf.buffName}`, label: tf.buffName, kind: "buff", stat: "transform", value: 1 });
    } else {
      u.fifoMods = u.fifoMods.filter((m) => !(m.stat === "transform" && m.label === tf.buffName));
      addFifoMod(u, u.spec.unitId, { key: `transform_${tf.buffName}`, label: tf.buffName, kind: "buff", stat: "transform", value: 1, turns: tf.turns, baseChance: 100 });
    }
    if (hasTransformBuff(u, tf.buffName)) setTransform(u, tf);
  };
  /** 버프가 끝났거나(만료·해제) 죽었으면 원래대로 */
  const syncTransforms = () => {
    for (const u of units) {
      if (u.transformBuff && (!u.alive || !hasTransformBuff(u, u.transformBuff))) setTransform(u, null);
    }
  };

  /** 강자 주시·전뢰의 표식: 시전자 unitId → 표식 대상 (전투 동안 고정) */
  const focusMarkTarget = new Map<string, UnitState>();
  const selectTargets = (
    caster: UnitState,
    kind: TargetSelectorKind,
    count: number
  ): UnitState[] => {
    const allies = getAliveSide(caster.spec.side);
    const enemies = getAliveSide(caster.spec.side === "ally" ? "enemy" : "ally");

    if (kind === "self") return caster.alive ? [caster] : [];
    const sortByStat = (
      pool: UnitState[],
      metric: "atk" | "def" | "hp" | "max_hp",
      dir: "desc" | "asc"
    ) => {
      const val = (u: UnitState) => {
        if (metric === "atk") return computeUnitCombatSnapshot(u).atk;
        if (metric === "def") return computeUnitCombatSnapshot(u).def;
        if (metric === "max_hp") return u.maxHp;
        return u.hp / Math.max(1, u.maxHp);
      };
      return [...pool].sort((a, b) => (dir === "desc" ? val(b) - val(a) : val(a) - val(b)));
    };

    if (kind === "all_allies") return count < 5 && count < allies.length ? allies.slice(0, count) : allies;
    if (kind === "allies_front") {
      const f = allies.filter((a) => a.spec.row === "front");
      return f.length > 0 ? f : allies;
    }
    if (kind === "allies_back") {
      const b = allies.filter((a) => a.spec.row === "back");
      return b.length > 0 ? b : allies;
    }
    if (kind === "ally_lowest_hp") return sortByStat(allies, "hp", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_hp") return sortByStat(allies, "hp", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_atk") return sortByStat(allies, "atk", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_atk") return sortByStat(allies, "atk", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_def") return sortByStat(allies, "def", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_def") return sortByStat(allies, "def", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_max_hp") return sortByStat(allies, "max_hp", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_max_hp") return sortByStat(allies, "max_hp", "asc").slice(0, Math.max(1, count));
    if (kind === "dead_allies") {
      const dead = units.filter((u) => u.spec.side === caster.spec.side && !u.alive);
      return dead.slice(0, Math.max(1, count));
    }

    if (enemies.length === 0) return [];

    // 도발 / 집중 공격 보유 적군 우선 포함 (위장만 남았을 때는 위장 우선 제외)
    const forcedEnemies = enemies.filter(
      (e) =>
        e.fifoMods.some((m) => m.stat === "taunt" || m.stat === "focus_target") &&
        !e.fifoMods.some((m) => m.stat === "camouflage")
    );

    // Single target selectors skip camouflage unless everyone has camouflage
    if (kind.startsWith("single_enemy")) {
      if (forcedEnemies.length > 0) {
        return [forcedEnemies[0]];
      }
      const targetable = enemies.filter(
        (e) => !e.fifoMods.some((m) => m.stat === "camouflage")
      );
      const pool = targetable.length > 0 ? targetable : enemies;

      if (kind === "single_enemy_highest_atk") return [sortByStat(pool, "atk", "desc")[0]];
      if (kind === "single_enemy_lowest_atk") return [sortByStat(pool, "atk", "asc")[0]];
      if (kind === "single_enemy_highest_max_hp") return [sortByStat(pool, "max_hp", "desc")[0]];
      if (kind === "single_enemy_lowest_max_hp") return [sortByStat(pool, "max_hp", "asc")[0]];
      if (kind === "single_enemy_highest_def") return [sortByStat(pool, "def", "desc")[0]];
      if (kind === "single_enemy_lowest_def") return [sortByStat(pool, "def", "asc")[0]];
      if (kind === "single_enemy_highest_hp") return [sortByStat(pool, "hp", "desc")[0]];
      if (kind === "single_enemy_lowest_hp") {
        // 약점 공격 타겟팅 시 불사 및 공격 타입(물리/마법/모든) 피해 면역 대상은 우선 제외 (관통 여부 무관)
        const isImmuneToCaster = (e: UnitState) =>
          e.immortalityTurnsRemaining > 0 ||
          e.allDamageImmuneTurns > 0 ||
          e.fifoMods.some(
            (m) =>
              m.stat === "all_immunity" ||
              (caster.spec.attackType === "physical"
                ? m.stat === "phys_immunity"
                : m.stat === "magic_immunity")
          );
        const nonImmune = pool.filter((e) => !isImmuneToCaster(e));
        const effectivePool = nonImmune.length > 0 ? nonImmune : pool;
        return [
          [...effectivePool].sort((a, b) => {
            const ratioDiff = a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp);
            if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
            return a.hp - b.hp;
          })[0],
        ];
      }
      // 강자 주시·전뢰의 표식: 자신이 건 표식 대상 우선 (표식 대상이 죽었으면 일반 선택, 표식은 안 옮김)
      if (kind === "single_enemy_marked" || (kind === "single_enemy" && caster.spec.focusMark?.preferAll)) {
        const marked = focusMarkTarget.get(caster.spec.unitId);
        if (marked && pool.includes(marked)) return [marked];
      }
      if (kind === "single_enemy_back_priority") {
        const back = pool.filter((e) => e.spec.row === "back");
        const sub = back.length > 0 ? back : pool;
        return [sub[rng.int(sub.length)]];
      }
      if (kind === "single_enemy_front_priority") {
        const front = pool.filter((e) => e.spec.row === "front");
        const sub = front.length > 0 ? front : pool;
        return [sub[rng.int(sub.length)]];
      }
      // Weighted front-row bias
      const weighted = pool.map((e) => (e.spec.row === "front" ? 2.2 : 1.0));
      const idx = rng.weightedIndex(weighted);
      return [pool[idx]];
    }

    if (kind === "all_enemies") return enemies;
    if (kind === "enemies_front_row") {
      const f = enemies.filter((e) => e.spec.row === "front");
      return f.length > 0 ? f : enemies;
    }
    if (kind === "enemies_back_row") {
      const b = enemies.filter((e) => e.spec.row === "back");
      return b.length > 0 ? b : enemies;
    }
    if (kind === "enemies_n_most_buffs") {
      return [...enemies]
        .sort(
          (a, b) =>
            b.fifoMods.filter((m) => m.kind === "buff").length -
            a.fifoMods.filter((m) => m.kind === "buff").length
        )
        .slice(0, Math.min(enemies.length, count));
    }
    if (kind === "enemies_n_highest_atk") return sortByStat(enemies, "atk", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_atk") return sortByStat(enemies, "atk", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_def") return sortByStat(enemies, "def", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_def") return sortByStat(enemies, "def", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_hp") return sortByStat(enemies, "hp", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_hp") return sortByStat(enemies, "hp", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_max_hp") return sortByStat(enemies, "max_hp", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_max_hp") return sortByStat(enemies, "max_hp", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_front_priority") {
      const front = enemies.filter((e) => e.spec.row === "front").sort(() => rng.next() - 0.5);
      const back = enemies.filter((e) => e.spec.row === "back").sort(() => rng.next() - 0.5);
      return [...front, ...back].slice(0, Math.min(enemies.length, count));
    }
    if (kind === "enemies_n_back_priority") {
      const back = enemies.filter((e) => e.spec.row === "back").sort(() => rng.next() - 0.5);
      const front = enemies.filter((e) => e.spec.row === "front").sort(() => rng.next() - 0.5);
      const ordered = [...back, ...front];
      return ordered.slice(0, Math.min(enemies.length, count));
    }

    // enemies_n: weighted sampling without replacement (front higher), forcing taunt/focus target if present
    const remaining = [...enemies];
    const picked: UnitState[] = [];
    if (forcedEnemies.length > 0 && count > 0) {
      const f0 = forcedEnemies[0];
      const fIdx = remaining.findIndex((e) => e.spec.unitId === f0.spec.unitId);
      if (fIdx >= 0) picked.push(remaining.splice(fIdx, 1)[0]);
    }
    while (picked.length < Math.min(enemies.length, count) && remaining.length > 0) {
      const weights = remaining.map((e) => (e.spec.row === "front" ? 1.8 : 1.0));
      const idx = rng.weightedIndex(weights);
      picked.push(remaining.splice(idx, 1)[0]);
    }
    return picked;
  };

  const buildSkillMeta = (
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction"
  ): BattleEventLog["skillMeta"] | undefined => {
    if (skill.slot === "basic") return undefined;
    const isNamedActiveSlot =
      skill.slot === "skill1" ||
      skill.slot === "skill2" ||
      (skill.slot === "awakening" && !skill.isAwakeningPassive);
    const isCutInSkill =
      isNamedActiveSlot && reasonTag !== "counter" && reasonTag !== "reaction";
    return {
      skillName: skill.name,
      skillSlot: skill.slot,
      effectTitles: skill.effectTitles ?? [],
      isCutInSkill,
    };
  };

  // 패시브 Enqueue 카운터 op (자신이 N회 적중당할 시 등). 스킬 실행 경로 두 곳(buildSkillMicroOps·executeSkill)이 같이 쓴다
  const buildSkillMicroOps = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    opts?: {
      reasonTag?: "chain" | "counter" | "passive" | "reaction";
      overrideLabel?: string;
      powerScale?: number;
      forcedSingleTarget?: UnitState;
      shouldSkip?: () => boolean;
      onAfterComplete?: () => void;
    }
  ): BattleQueueOp[] => {
    const reasonTag = opts?.reasonTag;
    const overrideLabel = opts?.overrideLabel;
    const powerScale = opts?.powerScale ?? 1.0;
    const forcedSingleTarget = opts?.forcedSingleTarget;
    const kindLog: BattleEventLog["kind"] =
      reasonTag === "chain"
        ? "chain"
        : reasonTag === "counter"
        ? "counter"
        : skill.slot === "basic"
        ? "basic"
        : "skill";
    const actionVerb =
      overrideLabel ??
      (skill.slot === "basic"
        ? `기본 공격`
        : skill.slot === "awakening"
        ? `[각성] ${skill.name}`
        : `[${skill.name}]`);
    // 조건 발동(감시표) 이름엔 이미 영웅 이름이 있음 → '윤건 윤건 [신지의 관료]' 처럼 두 번 붙지 않게
  const baseTitle = actionVerb.startsWith(`${caster.spec.name} `) ? actionVerb : `${caster.spec.name} ${actionVerb}`;

    const hasAttackPortion =
      skill.hits > 0 &&
      (skill.atkCoeffPerHit > 0 ||
        skill.defCoeffPerHit > 0 ||
        (skill.targetDefCoeffPerHit ?? 0) > 0 ||
        skill.casterMaxHpCoeffPerHit > 0 ||
        skill.targetMaxHpCoeffPerHit > 0 ||
        (skill.fixedDamagePerHit ?? 0) > 0);
    const hasAllySupport =
      (skill.reviveHpRatio ?? 0) > 0 ||
      (skill.healCoeff ?? 0) > 0 ||
      (skill.shieldCoeff ?? 0) > 0 ||
      skill.dispelAllyDebuffCount > 0 ||
      skill.reduceAllyCdSec > 0;
    const beforeMods = skill.appliedModifiers.filter((a) => a.mod.timing === "before_damage");
    const perHitMods = skill.appliedModifiers.filter((a) => a.mod.timing === "per_hit");
    const afterMods = skill.appliedModifiers.filter(
      (a) =>
        !(skill.reviveOnKill && a.targetOverride === "dead_allies") &&
        ((a.mod.timing !== "before_damage" && a.mod.timing !== "per_hit") ||
          (a.mod.timing === "per_hit" && (!hasAttackPortion || a.side !== "enemy")))
    );
    const hasBeforeMods = beforeMods.length > 0;
    const hasHpConv = Boolean(skill.hpConversion);
    const hasEnemyDispel =
      hasAttackPortion &&
      (skill.dispelEnemyBuffCount > 0 ||
        skill.reduceEnemyBuffTurns > 0);
    const hasAfterEffects =
      afterMods.length > 0 ||
      perHitMods.length > 0 ||
      skill.increaseEnemyCdSec > 0 ||
      skill.detonateBombs ||
      skill.reduceInstantDeathTurns ||
      (!hasAttackPortion &&
        (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0));

    // Shared runtime context across this skill's micro-ops
    let initialized = false;
    let casterSnap = computeUnitCombatSnapshot(caster);
    let actionIsWeak = false;
    let isSingleTargetSkill = skill.targetKind.startsWith("single_enemy");
    let targets: UnitState[] = [];
    let orderedEnemyTargets: UnitState[] = [];
    const hitTargets: UnitState[] = [];
    const killedTargets: UnitState[] = [];
    /** 같은 열 피해(Mac2)·그 처형으로 죽은 적: 연속 발동은 세지만 '해당 피해로 처치 시 쿨 초기화'는 안 셈 */
    const splashKilled = new Set<string>();
    interface TargetHitDecision {
      unitId: string;
      hit: boolean;
      missReason?: "camouflage" | "superiority" | "blind" | "confusion" | "miss_rate";
      superiorityDebuffEnqueued: boolean;
    }
    const hitTable = {
      hasAttackPortion,
      actionIsWeak: false,
      byTarget: new Map<string, TargetHitDecision>(),
      anyDamageHit: false,
    };
    const checkHitTableForOp = (target: UnitState): { hit: boolean; missLabel?: string } => {
      if (target.fifoMods.some((m) => m.stat === "camouflage")) {
        return { hit: false, missLabel: "위장" };
      }
      const dec = hitTable.byTarget.get(target.spec.unitId);
      if (dec) {
        return dec.hit
          ? { hit: true }
          : { hit: false, missLabel: dec.missReason === "superiority" ? "우위" : "빗나감" };
      }
      if (hitTable.hasAttackPortion && !hitTable.anyDamageHit) {
        return { hit: false, missLabel: "빗나감" };
      }
      return { hit: true };
    };
    const wasAliveMap = new Map<string, boolean>();
    const prevDeathCountMap = new Map<string, number>();
    const counterEligibleExtras = new Set<string>();
    const hitTrack: HitTrack = { guards: new Set(), damaged: new Set(), counterRolled: new Set() };
    const dispelledByTarget = new Map<string, number>();
    const allyDispelledByTarget = new Map<string, number>();
    const skillEndQ: Array<() => void> = [];
    let totalDispelled = 0;

    const ensureInit = () => {
      if (initialized) return;
      initialized = true;
      if (!reasonTag) {
        if (skill.slot === "awakening") {
          caster.awakeningGauge = 0;
          caster.awakeningUsed = true;
          watch?.emit({ type: "skill_cast", unit: caster });
          startTransformOnCast(caster, skill);
        } else if (skill.slot !== "basic") {
          const hastePct = computeUnitCombatSnapshot(caster).hastePct;
          caster.cooldowns[skill.skillId] = Math.max(0, skill.cooldownSec * (1 - hastePct / 100));
          caster.skillCount += 1;
          watch?.emit({ type: "skill_cast", unit: caster });
          startTransformOnCast(caster, skill);
        } else {
          caster.basicCount += 1;
        }
      }
      casterSnap = computeUnitCombatSnapshot(caster);
      actionIsWeak =
        hasAttackPortion &&
        (skill.isGuaranteedWeak || rng.chance(clampPct(casterSnap.weakRate)));
      const effectiveTargetKind: TargetSelectorKind =
        actionIsWeak && skill.targetKind.startsWith("single_enemy")
          ? "single_enemy_lowest_hp"
          : skill.targetKind;
      isSingleTargetSkill = effectiveTargetKind.startsWith("single_enemy");
      targets =
        ((reasonTag === "counter" && isSingleTargetSkill) || reasonTag === "passive" || reasonTag === "reaction") && forcedSingleTarget
          ? forcedSingleTarget.alive
            ? [forcedSingleTarget]
            : []
          : selectTargets(caster, effectiveTargetKind, skill.targetCount);
      orderedEnemyTargets = targets
        .filter((t) => t.alive && t.spec.side !== caster.spec.side)
        .sort((a, b) => a.spec.slot - b.spec.slot);
      hitTable.actionIsWeak = actionIsWeak;
      const isBasicOrCounter = skill.slot === "basic" || reasonTag === "counter";
      for (const t of orderedEnemyTargets) {
        hitTargets.push(t);
        wasAliveMap.set(t.spec.unitId, t.alive);
        prevDeathCountMap.set(t.spec.unitId, t.deathCount);
        const tSnap = computeUnitCombatSnapshot(t);
        // 고정 피해만 있는 스킬은 빗나감이 없음 (인게임 도움말 '고정 피해: 치명타·막기·빗나감 불가', 사용자 2026-12-06)
        const fixedOnly =
          (skill.fixedDamagePerHit ?? 0) > 0 && skill.atkCoeffPerHit === 0 && skill.defCoeffPerHit === 0 && skill.casterMaxHpCoeffPerHit === 0 && skill.targetMaxHpCoeffPerHit === 0;
        const roll = fixedOnly ? { hit: true as const } : rollTargetHitDecision({
          attacker: caster,
          defender: t,
          atkSnap: casterSnap,
          defSnap: tSnap,
          rng,
          hasAttackPortion,
          isBasicOrCounter,
          weakRolled: actionIsWeak,
        });
        hitTable.byTarget.set(t.spec.unitId, {
          unitId: t.spec.unitId,
          hit: roll.hit,
          missReason: roll.missReason,
          superiorityDebuffEnqueued: false,
        });
        if (roll.hit) hitTable.anyDamageHit = true;
      }
    };

    const finalizePostHooks = () => {
      if (killedTargets.length > 0 && skill.reviveOnKill) {
        const rok = skill.reviveOnKill;
        const roleOk =
          !rok.requireAllyRoleAtStart ||
          (caster.customCounters[`start_role_${rok.requireAllyRoleAtStart.role}`] || 0) >=
            rok.requireAllyRoleAtStart.minCount;
        if (roleOk) {
          // '처치 시 사망한 대상을 부활' = 행동 정산 ④ (처치 시), 같은 대상 칸의 버프(효과 저항·물리 공격력 증가 등)는 부활한 아군에게 (이브, 사용자 2026-12-06)
          hookRt.pushActionIrq(4, () => {
            if (!caster.alive) return;
            const deadAllies = units.filter((u) => !u.alive && u.spec.side === caster.spec.side);
            const revived = deadAllies.slice(0, rok.count);
            for (const dead of revived) {
              const txt = reviveUnitBySkill(dead, { hpRatio: rok.hpRatio, immortalTurns: rok.immortalityTurns });
              if (rok.nullifyHits) dead.nullifyHitsRemaining = Math.max(dead.nullifyHitsRemaining, rok.nullifyHits);
              pushLog("survival", `${caster.spec.name} 처치 시 부활 지원`, txt, caster);
            }
            const reviveMods = skill.appliedModifiers.filter((a) => a.targetOverride === "dead_allies");
            if (revived.length && reviveMods.length) {
              const notes: BattleEffectNote[] = [];
              applyModifiersHelper(reviveMods, notes, revived);
              if (notes.length) pushLog("skill", `${caster.spec.name} [${skill.name}] 부활한 아군 효과`, notes.map((n) => n.text).join(" / "), caster, undefined, notes);
            }
          }, caster.spec.unitId, `${caster.spec.name} 처치 시 부활`);
        }
      }
      onSkillResolvedHeroHook(hookRt, caster, skill, hitTargets, killedTargets, totalDispelled, killedTargets.filter((k) => !splashKilled.has(k.spec.unitId)));
      const isActiveSkillCast =
        skill.slot === "skill1" || skill.slot === "skill2" || skill.slot === "awakening";
      // 완전한 공격 규칙 (사용자 2026-12-05): 조건 발동·스킬 호출(passive) = 적중 카운터 X (피격 판정은 그대로)
      emitHitAction(caster, skill, reasonTag, hitTargets, hitTrack);
      if (reasonTag !== "passive") {
        onPostActionInterruptHooks(hookRt, caster, isActiveSkillCast, hitTargets);
      }

      // 패시브 자기 행동 N회 발동 op: 감시표(op 공용 실행기)가 실행. 적중당할 시는 위 hit_action 으로
      // 발동 카운터(self_action)는 선언 순간에 보냄 (declareAttack)
      watch?.emit({ type: "hp_check" });
      // [엄호 N%] (하연, 사용자 확인 2026-12-05): 자신이 기본 공격 시 N% 확률로 아군 1명(무작위, 행동 제어·사망 제외)이
      // 하연이 친 대상 중 1명(무작위)을 기본 공격. 반격처럼 별도 행동(쿨·각성 게이지 영향 없음), 반격·연속 발동으로 한 기본 공격에는 안 나감
      if (!reasonTag && skill.slot === "basic" && hitTargets.length > 0 && caster.alive) {
        const coverRate = caster.permanentMods.filter((m) => m.stat === "cover_rate_pct").reduce((a, m) => a + m.value, 0);
        const coverPool = [...hitTargets];
        if (coverRate > 0 && rng.chance(coverRate)) {
          const mates = units.filter(
            (u) => u.alive && u.spec.side === caster.spec.side && u !== caster && !isUnitCrowdControlled(u)
          );
          if (mates.length > 0) {
            const mate = rng.pick(mates);
            hookRt.enqueuePostAction(() => {
              if (!mate.alive || isUnitCrowdControlled(mate)) return;
              // 엄호 대상 = 하연 기본 공격이 맞힌 대상 중 살아 있는 1명 (무작위)
              const alivePool = coverPool.filter((t) => t.alive);
              if (alivePool.length === 0) return;
              const coverTarget = rng.pick(alivePool);
              pushLog("passive_proc", `${caster.spec.name} [엄호]`, `${mate.spec.name} 이(가) ${coverTarget.spec.name} 을(를) 기본 공격`, caster);
              executeSkill(mate, mate.spec.basicSkill, "counter", "엄호", 1.0, coverTarget);
              // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
              gainAwakening(mate, tuning.basicGaugeGain, true);
            }, mate.spec.unitId, `${caster.spec.name} 엄호 → ${mate.spec.name}`);
          }
        }
      }
      // 협공 (쥬리·발리스타): 아군(자신 제외)이 기본 공격 시 협공 확률로 맞힌 대상 중 1명을 협공 스킬로 공격 (별도 행동)
      if (!reasonTag && skill.slot === "basic" && hitTargets.length > 0) {
        for (const mate of units) {
          if (!mate.alive || mate === caster || mate.spec.side !== caster.spec.side || !mate.spec.coopSkill) continue;
          if (isUnitCrowdControlled(mate)) continue;
          const buff = [...mate.permanentMods, ...mate.fifoMods].filter((m) => m.stat === "coop_rate_pct").reduce((a, m) => a + m.value, 0);
          const rate = (mate.spec.coopRate ?? 0) + buff;
          if (rate <= 0 || !rng.chance(rate)) continue;
          const pool = [...hitTargets];
          hookRt.enqueuePostAction(() => {
            if (!mate.alive || isUnitCrowdControlled(mate)) return;
            const alive = pool.filter((t) => t.alive);
            if (!alive.length) return;
            const tgt = rng.pick(alive);
            pushLog("passive_proc", `${mate.spec.name} [협공]`, `${caster.spec.name} 기본 공격 → ${tgt.spec.name}`, mate);
            executeSkill(mate, mate.spec.coopSkill!, "counter", "협공", 1.0, tgt);
            // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
            gainAwakening(mate, tuning.basicGaugeGain, true);
          }, mate.spec.unitId, `${mate.spec.name} 협공`);
        }
      }
      // 반격 판정은 적중 순간 (judgeCounterOnStrike, 사용자 2026-12-07)
      opts?.onAfterComplete?.();
    };

    const runDispelForEnemies = (notes: BattleEffectNote[]) => {
      for (const target of orderedEnemyTargets) {
        if (!target.alive) continue;
        if (!checkHitTableForOp(target).hit) continue;
        if (skill.dispelEnemyBuffCount > 0) {
          const dCnt = dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
          totalDispelled += dCnt;
          if (dCnt > 0) {
            dispelledByTarget.set(target.spec.unitId, (dispelledByTarget.get(target.spec.unitId) || 0) + dCnt);
            notes.push({ kind: "dispel", text: `${target.spec.name}: 버프 ${dCnt}개 해제` });
          }
        }
        if (skill.reduceEnemyBuffTurns > 0) {
          const exp = reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
          notes.push({
            kind: "dispel",
            text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
          });
        }
      }
    };

    const microSpecs: Array<{
      suffix: string;
      tag?: string;
      modLabel?: string;
      perDispelledBuff?: boolean;
      runPart: (notes: BattleEffectNote[]) => void;
    }> = [];

    if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
      const reviveRatio = skill.reviveHpRatio;
      microSpecs.push({
        suffix: "-부활",
        tag: "revive",
        runPart: (notes) => {
          const prevNotes = activeEffectNotes;
          activeEffectNotes = notes;
          const deadPool = targets.filter((t) => !t.alive);
          const count = skill.reviveMaxCount ?? 1;
          const revivedNames: string[] = [];
          const revivedTexts: string[] = [];
          for (const dead of deadPool.slice(0, count)) {
            const txt = reviveUnitBySkill(dead, { hpRatio: reviveRatio, immortalTurns: skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
            if (skill.reviveCcImmuneTurns) giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
            revivedNames.push(dead.spec.name);
            revivedTexts.push(txt);
            notes.push({ kind: "heal", text: txt });
          }
          activeEffectNotes = prevNotes;
          pushLog(
            kindLog,
            `${baseTitle} -부활`,
            revivedNames.length > 0 ? revivedTexts.join(" / ") : "부활 대상 없음",
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
      const healCoeff = skill.healCoeff;
      const healBasis = skill.healBasis;
      microSpecs.push({
        suffix: "-회복",
        runPart: (notes) => {
          const prevNotes = activeEffectNotes;
          activeEffectNotes = notes;
          const healTargets =
            skill.targetKind.startsWith("ally_") || skill.targetKind === "all_allies" || skill.targetKind === "self"
              ? targets
              : getAliveSide(caster.spec.side);
          for (const ht of healTargets) {
            if (!ht.alive) continue;
            const htSnap = computeUnitCombatSnapshot(ht);
            const hVal = computeHealValue({
              casterSnap,
              casterMaxHp: caster.maxHp,
              targetMaxHp: ht.maxHp,
              targetSnap: htSnap,
              basis: healBasis,
              coeff: healCoeff,
            });
            applyHeal(caster, ht, hVal, skill.name);
          }
          activeEffectNotes = prevNotes;
          pushLog(
            kindLog,
            `${baseTitle} -회복`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${healTargets.map((t) => t.spec.name).join(", ")} 대상 회복`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.shieldCoeff && skill.shieldCoeff > 0 && skill.shieldBasis) {
      const shieldCoeff = skill.shieldCoeff;
      const shieldBasis = skill.shieldBasis;
      microSpecs.push({
        suffix: "-보호막",
        runPart: (notes) => {
          const prevNotes = activeEffectNotes;
          activeEffectNotes = notes;
          const shieldTargets =
            skill.targetKind === "all_allies" || skill.targetKind === "self" ? targets : [caster];
          for (const st of shieldTargets) {
            const stSnap = computeUnitCombatSnapshot(st);
            const val = computeShieldValue({
              casterSnap,
              targetSnap: stSnap,
              casterMaxHp: caster.maxHp,
              basis: shieldBasis,
              coeff: shieldCoeff,
            });
            applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
          }
          activeEffectNotes = prevNotes;
          pushLog(
            kindLog,
            `${baseTitle} -보호막`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${shieldTargets.map((t) => t.spec.name).join(", ")} 대상 보호막`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.dispelAllyDebuffCount > 0) {
      microSpecs.push({
        suffix: "-디버프 해제",
        runPart: (notes) => {
          const prevNotes = activeEffectNotes;
          activeEffectNotes = notes;
          const allyTargets =
            skill.targetKind === "all_allies" || skill.targetKind === "self"
              ? targets
              : getAliveSide(caster.spec.side);
          for (const a of allyTargets) {
            if (!a.alive) continue;
            const dCnt = dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
            totalDispelled += dCnt;
            if (dCnt > 0) {
              notes.push({ kind: "dispel", text: `${a.spec.name}: 디버프 ${dCnt}개 해제` });
            }
            // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
            if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
          }
          activeEffectNotes = prevNotes;
          pushLog(
            kindLog,
            `${baseTitle} -디버프 해제`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${allyTargets.map((t) => t.spec.name).join(", ")} 대상 해제 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.reduceAllyCdSec > 0) {
      microSpecs.push({
        suffix: "-쿨타임 감소",
        runPart: (notes) => {
          const prevNotes = activeEffectNotes;
          activeEffectNotes = notes;
          const allyTargets = skill.reduceCdSelfOnly || skill.reduceCdExtra
            ? cdScopeTargets(caster, skill)
            : skill.targetKind === "all_allies" || skill.targetKind === "self"
            ? targets
            : getAliveSide(caster.spec.side);
          for (const a of allyTargets) {
            if (!a.alive) continue;
            reduceCooldowns(a, skill.reduceAllyCdSec);
          }
          activeEffectNotes = prevNotes;
          pushLog(
            kindLog,
            `${baseTitle} -쿨타임 감소`,
            `${allyTargets.map((t) => t.spec.name).join(", ")} 쿨타임 ${skill.reduceAllyCdSec >= 999 ? "초기화" : `${skill.reduceAllyCdSec}초 감소`}`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    const applyModifiersHelper = (
      apps: CompiledSkillSpec["appliedModifiers"],
      notes: BattleEffectNote[],
      restrictedTargets?: UnitState[]
    ) => {
      for (const app of apps) {
        if (app.mod.requireAllyRole) {
          const req = app.mod.requireAllyRole;
          const cnt = caster.customCounters[`start_role_${req.role}`] || 0;
          if (cnt < req.minCount) continue;
        }
        if (app.mod.requireAllyRoles?.some((r) => (caster.customCounters[`start_role_${r.role}`] || 0) < r.minCount)) continue;
        let modTargets: UnitState[] = [];
        if (restrictedTargets) {
          modTargets = restrictedTargets;
        } else if (app.side === "self") {
          modTargets = caster.alive ? [caster] : [];
        } else if (app.rowOfMain && app.side === "enemy") {
          // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 포함, 사용자 2026-12-08) (전엔 적 전체에 걸렸음)
          const main = targets.find((t) => t.spec.side !== caster.spec.side);
          modTargets = main ? getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row) : [];
        } else if (app.targetOverride && app.targetOverride === skill.targetKind && (app.targetCount ?? 5) === skill.targetCount && app.side === "enemy") {
          // 스킬 대상과 같은 대상 칸이면 고른 주 대상 그대로 (전엔 다시 골라 다른 적에게 걸릴 수 있었음)
          modTargets = targets.filter((t) => t.spec.side !== caster.spec.side);
        } else if (app.targetOverride) {
          modTargets = selectTargets(caster, app.targetOverride, app.targetCount ?? 5);
        } else if (app.side === "ally") {
          modTargets = getAliveSide(caster.spec.side);
        } else {
          modTargets = targets.filter((t) => t.spec.side !== caster.spec.side);
        }
        if (app.targetRoles?.length && app.side === "ally")
          modTargets = modTargets.filter((u) => (!app.excludeSelf || u !== caster) && app.targetRoles!.some((r) => u.spec.role.includes(r)));
        for (const mt of modTargets) {
          // '대상이 [X] 상태일 경우' 조건 (대상마다)
          const rts = app.mod.requireTargetStatus;
          if (rts && !unitHasStatus(mt, rts.name, rts.minStacks ?? 1)) continue;
          if (!mt.alive) continue;
          if (app.mod.minTargetHpPct !== undefined) {
            const hpPct = (mt.hp / Math.max(1, mt.maxHp)) * 100;
            if (hpPct < app.mod.minTargetHpPct) continue;
          }
          if (app.side === "enemy" && !restrictedTargets) {
            const hitCheck = checkHitTableForOp(mt);
            if (!hitCheck.hit) {
              notes.push({
                kind: "blocked",
                text: `[${mt.spec.name}] ${hitCheck.missLabel ?? "빗나감"}으로 ${app.mod.label} 미적용`,
              });
              continue;
            }
          }
          const tSnap = computeUnitCombatSnapshot(mt);
          const pctStr = formatModValueText(app.mod.stat, app.mod.value) ?? "";
          if (app.side === "enemy") {
            const isDotCat =
              app.mod.kind === "dot" &&
              ["burn", "flame", "crimson_flame", "nirvana_flame", "bleed", "split_bleed", "poison", "venom", "necrosis"].includes(app.mod.stat);
            const effPct = computeStatusSuccessPct(app.mod.baseChance, casterSnap, tSnap, isDotCat);
            const repeatCount = app.mod.perDispelledBuff ? (dispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
            if (repeatCount <= 0) continue;
            for (let ri = 0; ri < repeatCount; ri++) {
              if (rng.chance(effPct)) {
                if (addFifoMod(mt, caster.spec.unitId, app.mod)) {
                  notes.push({
                    kind: "debuff",
                    text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 적용${effPct < 100 ? ` (${describeStatusChance(effPct, app.mod.baseChance)})` : ""}`,
                  });
                }
              } else {
                notes.push({
                  kind: "blocked",
                  text: `${mt.spec.name}: ${app.mod.label} 저항됨 (${describeStatusChance(effPct, app.mod.baseChance)})`,
                });
              }
            }
          } else {
            // 해제한 디버프 1개당 1개씩 (관우·하연 지속 회복). 해제가 없으면 안 걸림
            const allyRepeat = app.mod.perDispelledDebuff ? (allyDispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
            // '적용 없음' 이유를 로그에 남김 (사용자 2026-12-06 점검)
            if (allyRepeat <= 0) notes.push({ kind: "blocked", text: `${mt.spec.name}: 해제한 디버프 없음 → ${app.mod.label} 없음` });
            for (let ri = 0; ri < allyRepeat; ri++) {
            const modToAdd = app.mod.perDispelledDebuff ? { ...app.mod, key: `${app.mod.key}_${caster.spec.unitId}_${ri}` } : app.mod;
            if (rng.chance(app.mod.baseChance)) {
              if (addFifoMod(mt, caster.spec.unitId, modToAdd)) {
                notes.push({
                  kind: "buff",
                  text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 획득`,
                });
              } else if (tSnap.buffBlocked && (app.mod.kind === "buff" || app.mod.kind === "hot" || app.mod.kind === "shield")) {
                notes.push({ kind: "blocked", text: `${mt.spec.name}: 버프 차단으로 ${app.mod.label} 미적용` });
              } else {
                notes.push({ kind: "blocked", text: `${mt.spec.name}: ${app.mod.label} 미적용 (같은 효과가 더 크게 있음 등)` });
              }
            }
            }
          }
        }
      }
    };

    for (const app of beforeMods) {
      const modSuffix = `-${app.mod.label}`;
      microSpecs.push({
        suffix: modSuffix,
        tag: "mod",
        modLabel: app.mod.label,
        perDispelledBuff: Boolean(app.mod.perDispelledBuff),
        runPart: (notes) => {
          applyModifiersHelper([app], notes);
          pushLog(
            kindLog,
            `${baseTitle} ${modSuffix}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${targets.map((t) => t.spec.name).join(", ")} 대상 ${app.mod.label} 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.extendEnemyDebuffTurns && skill.extendEnemyDebuffTurns > 0) {
      const extTurns = skill.extendEnemyDebuffTurns;
      microSpecs.push({
        suffix: "-턴제 디버프 증가",
        tag: "turn_extend",
        runPart: (notes) => {
          for (const target of orderedEnemyTargets) {
            if (!target.alive) continue;
            if (!checkHitTableForOp(target).hit) continue;
            let extendedCnt = 0;
            for (const m of target.fifoMods) {
              if (
                (m.kind === "debuff" || m.kind === "cc" || m.kind === "dot") &&
                m.turnsRemaining > 0 &&
                m.turnsRemaining < 99
              ) {
                // 디버프의 본래 턴을 넘을 수 없음 (효과 사전 '턴제 디버프 증가', 사용자 2026-12-06)
                const next = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + extTurns);
                if (next > m.turnsRemaining) {
                  m.turnsRemaining = next;
                  extendedCnt += 1;
                }
              }
            }
            if (extendedCnt > 0) {
              notes.push({
                kind: "debuff",
                text: `${target.spec.name}: 턴제 디버프 +${extTurns}턴 (${extendedCnt}개)`,
              });
            }
          }
          pushLog(
            kindLog,
            `${baseTitle} -턴제 디버프 증가`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 연장할 턴제 디버프 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.extendAllyBuffTurns && skill.extendAllyBuffTurns > 0) {
      // 아군 턴제 버프 증가 (하연 봉월문, 2026-12-06): 본래 턴 초과 불가 (감시표 turn_extend 와 같은 규칙)
      const extTurns = skill.extendAllyBuffTurns;
      microSpecs.push({
        suffix: "-턴제 버프 증가",
        tag: "turn_extend",
        runPart: (notes) => {
          const allies =
            skill.targetKind === "all_allies" || skill.targetKind === "self" ? targets : getAliveSide(caster.spec.side);
          for (const a of allies) {
            if (!a.alive) continue;
            let cnt = 0;
            for (const m of a.fifoMods) {
              if ((m.kind === "buff" || m.kind === "hot") && m.turnsRemaining > 0 && m.turnsRemaining < 99) {
                const next = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + extTurns);
                if (next > m.turnsRemaining) {
                  m.turnsRemaining = next;
                  cnt += 1;
                }
              }
            }
            if (cnt > 0) notes.push({ kind: "buff", text: `${a.spec.name}: 턴제 버프 +${extTurns}턴 (${cnt}개, 본래 턴까지)` });
          }
          pushLog(kindLog, `${baseTitle} -턴제 버프 증가`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "늘릴 턴제 버프 없음", caster, undefined, notes);
        },
      });
    }

    if (skill.awakeningDrain && skill.awakeningDrain.amount > 0) {
      // 적 각성 게이지 감소·강탈 (이브·루디, 2026-12-06). 적중한 적만, 강탈은 실제로 뺀 만큼 자신 게이지 증가
      const drain = skill.awakeningDrain;
      const effName = drain.steal ? "각성 게이지 강탈" : "각성 게이지 감소";
      microSpecs.push({
        suffix: `-${effName}`,
        runPart: (notes) => {
          // 자원(각성 게이지): 적중 순간 적재에 등록, 실행 때 증감 (사용자 2026-12-07). 강탈은 그때 실제로 뺀 만큼 시전자에게
          for (const target of orderedEnemyTargets) {
            if (!target.alive || !target.spec.awakeningSkill || target.awakeningUsed) continue;
            if (!checkHitTableForOp(target).hit) continue;
            queueEffectGaugeChange(target, -drain.amount, `${caster.spec.name} ${effName}`, drain.steal ? caster : undefined);
            notes.push({ kind: "debuff", text: `${target.spec.name}: ${effName} ${drain.amount} (적재)` });
          }
          pushLog(kindLog, `${baseTitle} -${effName}`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "줄일 각성 게이지 없음", caster, undefined, notes);
        },
      });
    }

    if (hasHpConv) {
      microSpecs.push({
        suffix: "-생명력 전환",
        runPart: (notes) => {
          const conv = skill.hpConversion!;
          let canConvert = true;
          if (conv.requireAllyRoleAtStart) {
            const req = conv.requireAllyRoleAtStart;
            const cntKey = `start_role_${req.role}`;
            if ((caster.customCounters[cntKey] || 0) < req.minCount) canConvert = false;
          }
          if (canConvert && conv.consumeCounter) {
            const cc = conv.consumeCounter;
            const curStacks = caster.customCounters[cc.key] || 0;
            if (curStacks >= cc.count) {
              const nextStacks = curStacks - cc.count;
              caster.customCounters[cc.key] = nextStacks;
              caster.permanentMods = caster.permanentMods.filter((m) => m.groupKey !== cc.groupKey);
              if (nextStacks > 0) {
                addPermMod(caster, {
                  key: cc.key,
                  groupKey: cc.groupKey,
                  label: `${cc.labelPrefix} (${nextStacks}중첩)`,
                  kind: "buff",
                  stat: cc.stat,
                  value: nextStacks * cc.unitValue,
                });
              }
              notes.push({
                kind: "buff",
                text: `${caster.spec.name}: [${cc.labelPrefix}] ${cc.count}개 소모 (잔여 ${nextStacks}개)`,
              });
            } else {
              canConvert = false;
              notes.push({
                kind: "blocked",
                text: `${caster.spec.name}: [${cc.labelPrefix}] 부족 (${curStacks}/${cc.count})으로 생명력 전환 미발동`,
              });
            }
          }
          if (canConvert) {
            const convTargets = conv.targetOverride
              ? selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
              : targets;
            for (const ct of convTargets) {
              if (!ct.alive || ct.spec.side === caster.spec.side) continue;
              if (conv.requireTargetStat) {
                const hasReq =
                  ct.fifoMods.some((m) => m.stat === conv.requireTargetStat) ||
                  ct.permanentMods.some((m) => m.stat === conv.requireTargetStat);
                if (!hasReq) continue;
              }
              const convertedHp = Math.max(1, Math.floor(ct.maxHp * (conv.targetPct / 100)));
              if (ct.hp > convertedHp) {
                const prevHp = ct.hp;
                ct.hp = convertedHp;
                hpDropped(ct);
                notes.push({
                  kind: "survival",
                  text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: HP ${prevHp.toLocaleString()} → ${ct.hp.toLocaleString()}`,
                });
              } else {
                notes.push({
                  kind: "survival",
                  text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: 현재 HP(${ct.hp.toLocaleString()})가 목표(${convertedHp.toLocaleString()}) 이하로 유지`,
                });
              }
            }
          }
          pushLog(
            kindLog,
            `${baseTitle} -생명력 전환`,
            `생명력 전환 ${conv.targetPct}% 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    const pushEnemyDispelOp = () => {
      if (hasEnemyDispel) {
        microSpecs.push({
          suffix: "-버프 해제",
          runPart: (notes) => {
            runDispelForEnemies(notes);
            pushLog(
              kindLog,
              `${baseTitle} -버프 해제`,
              notes.length > 0
                ? notes.map((n) => n.text).join(" / ")
                : `${orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 대상 해제 없음`,
              caster,
              undefined,
              notes
            );
          },
        });
      }
    };

    if (skill.dispelBeforeDamage !== false) {
      pushEnemyDispelOp();
    }

    if (hasAttackPortion) {
      microSpecs.push({
        suffix: "-데미지",
        runPart: (notes) => {
          const breakdowns: DamageBreakdown[] = [];
          const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
          const prevNotes = activeEffectNotes;
          const prevStack = activeStackQueue;
          const prevExtras = activeCounterEligibleExtras;
          const prevHitTrack = activeHitTrack;
          activeEffectNotes = notes;
          activeStackQueue = stackQueue;
          const endTransfer = beginTransferDefer(caster);
          activeCounterEligibleExtras = counterEligibleExtras;
          activeHitTrack = hitTrack;

          const painBatch = new Map<string, number>();
          const isSkillFixed =
            (skill.fixedDamagePerHit ?? 0) > 0 &&
            skill.atkCoeffPerHit === 0 &&
            skill.defCoeffPerHit === 0 &&
            skill.casterMaxHpCoeffPerHit === 0 &&
            skill.targetMaxHpCoeffPerHit === 0;

          for (let h = 0; h < skill.hits; h++) {
            for (const target of orderedEnemyTargets) {
              if (!target.alive) continue;
              const hitDecision = hitTable.byTarget.get(target.spec.unitId);
              const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
              const hitIsMiss = targetHadCamouflage || (hitDecision ? !hitDecision.hit : false);
              const defSnap = computeUnitCombatSnapshot(target);
              const hookCond = getPreHitConditionalMult(caster, target, skill, orderedEnemyTargets.length);
              const bonus = evalBonusDamage(caster, target, skill, h, units);

              let rawHitDmg = 0;
              let singleMiss = hitIsMiss;
              let baseBd: Omit<DamageBreakdown, "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "survivalTriggered">;

              if (isSkillFixed) {
                singleMiss = false; // 고정 피해 = 빗나감 불가 (인게임 도움말)
                rawHitDmg = Math.max(0, Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale));
                baseBd = {
                  attackerName: caster.spec.name,
                  defenderName: target.spec.name,
                  atk: casterSnap.atk,
                  def: defSnap.def,
                  defIgnorePct: 100,
                  atkCoeff: 0,
                  hpCoeff: 0,
                  defMult: 1,
                  critDamage: casterSnap.critDamage,
                  resilience: defSnap.resilience,
                  cbMult: 1,
                  weakMult: 1,
                  missMult: singleMiss ? 0.8 : 1,
                  blockMult: 1,
                  condMult: 1,
                  hitMult: singleMiss ? 0.8 : 1,
                  totalMult: singleMiss ? 0.8 : 1,
                  dmgUpMult: 1,
                  vulnMult: 1,
                  ampMult: 1,
                  drMult: 1,
                  hitTag: singleMiss ? "MISS" : "NORMAL",
                  isPenetrate: hookCond.forcePenetrate,
                  rawDamage: rawHitDmg,
                };
                if (singleMiss) rawHitDmg = Math.floor(rawHitDmg * 0.8);
              } else {
                const single = computeSingleHitDamage({
                  attacker: caster,
                  defender: target,
                  atkSnap: casterSnap,
                  defSnap,
                  rng,
                  atkCoeff: (skill.atkCoeffPerHit + hookCond.extraAtkCoeff + bonus.extraAtkCoeff) * powerScale,
                  onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                  onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
                  defCoeff: (skill.defCoeffPerHit + bonus.extraDefCoeff) * powerScale,
                  targetDefCoeff: (skill.targetDefCoeffPerHit ?? 0) * powerScale,
                  casterMaxHpCoeff: skill.casterMaxHpCoeffPerHit * powerScale,
                  targetMaxHpCoeff: (skill.targetMaxHpCoeffPerHit + bonus.extraTargetMaxHpCoeff) * powerScale,
                  targetMaxHpAtkCap: skill.targetMaxHpAtkCap,
                  skillDefIgnorePct: skill.ignoreDefensePct + hookCond.extraIgnoreDefPct,
                  condMult: hookCond.condMult,
                  isPenetrate: hookCond.forcePenetrate,
                  isGuaranteedCrit: skill.isGuaranteedCrit,
                  isGuaranteedWeak: skill.isGuaranteedWeak,
                  weakRolled: actionIsWeak,
                  isExecution: skill.isExecution,
                  isMiss: hitIsMiss,
                  precomputedMiss: hitIsMiss,
                  isBasicOrCounter: skill.slot === "basic" || reasonTag === "counter",
                  aoeTargetCount: orderedEnemyTargets.length,
                });
                rawHitDmg = single.damage;
                singleMiss = single.isMiss;
                if (!single.isMiss) judgeCounterOnStrike(caster, target, reasonTag);
                if (single.isBlock) emitBlock(target, caster, reasonTag, hookCond.forcePenetrate);
                baseBd = single.breakdown;
              }

              if (singleMiss) {
                if (
                  !isSkillFixed &&
                  defSnap.hasSuperiority &&
                  casterSnap.atk < defSnap.atk &&
                  !hitDecision?.superiorityDebuffEnqueued
                ) {
                  if (hitDecision) hitDecision.superiorityDebuffEnqueued = true;
                  const targetRef = target;
                  hookRt.enqueuePostAction(() => {
                    if (caster.alive && targetRef.alive) {
                      applySuperiorityGrants(caster, targetRef);
                    }
                  }, targetRef.spec.unitId, `${targetRef.spec.name} 우위 디버프 부여`);
                }
              } else if (hitDecision) {
                hitDecision.hit = true;
                hitTable.anyDamageHit = true;
              }

              const fullBreakdown = applyDamageToTargetWithSurvival(
                caster,
                target,
                rawHitDmg,
                hookCond.forcePenetrate,
                skill.executionSpec ? false : skill.isExecution,
                baseBd,
                isSkillFixed,
                painBatch
              );
              if (fullBreakdown) {
                breakdowns.push(fullBreakdown);
                if (fullBreakdown.finalHpLoss > 0 && caster.alive && casterSnap.lifestealPct > 0) {
                  const lsHeal = Math.round((fullBreakdown.finalHpLoss * casterSnap.lifestealPct) / 100);
                  if (lsHeal > 0) {
                    applyHeal(caster, caster, lsHeal, "흡혈");
                  }
                }
                // 조건 대상에게 준 피해량의 N% 만큼 모든 아군 회복 (팔라누스 '[표식] 1중첩 이상일 경우 피해량의 17%')
                const dha = skill.damageHealAllies;
                const dealt = fullBreakdown.finalHpLoss + (fullBreakdown.shieldAbsorbed ?? 0);
                if (dha && dealt > 0 && caster.alive && (!dha.req || unitHasStatus(target, dha.req.name, dha.req.minStacks ?? 1))) {
                  const amt = Math.floor((dealt * dha.pct) / 100);
                  if (amt > 0) for (const a of units.filter((x) => x.alive && x.spec.side === caster.spec.side)) applyHeal(caster, a, amt, "피해량 비례 회복");
                }
                if (fullBreakdown.survivalTriggered && fullBreakdown.survivalTriggered !== "사망") {
                  notes.push({
                    kind: "survival",
                    text: `${target.spec.name}: ${fullBreakdown.survivalTriggered} 발동`,
                  });
                }
                if (target.alive && !singleMiss && skill.microOps) {
                  const dmgPerHitSubs = skill.microOps
                    .filter((mo) => mo.opKind === "damage" && mo.payload?.perHitOps?.length)
                    .flatMap((mo) => mo.payload?.perHitOps ?? []);
                  for (const sub of dmgPerHitSubs) {
                    const cleanSubName = (sub.payload?.effectName || sub.name).replace(/^-/, "").trim();
                    const matchedApp = skill.appliedModifiers.find((a) => a.mod.label === cleanSubName);
                    if (matchedApp) {
                      const subApp = {
                        ...matchedApp,
                        mod: {
                          ...matchedApp.mod,
                          baseChance: sub.chancePct ?? matchedApp.mod.baseChance,
                          turns: sub.payload?.durationValue ?? matchedApp.mod.turns,
                        },
                      };
                      applyModifiersHelper([subApp], notes, [target]);
                    }
                  }
                }
              }

              if (
                !singleMiss &&
                target.alive &&
                perHitMods.length > 0 &&
                !targetHadCamouflage
              ) {
                applyModifiersHelper(
                  perHitMods.filter((a) => a.side === "enemy"),
                  notes,
                  [target]
                );
              }
            }
          }

          for (const target of orderedEnemyTargets) {
            target.customCounters["attack_actions_taken"] =
              (target.customCounters["attack_actions_taken"] || 0) + 1;
            if (skill.executionSpec && target.alive && checkHitTableForOp(target).hit) {
              const ex = skill.executionSpec;
              const execTargets: UnitState[] = [target];
              // 같은 열 피해(Mac2)가 있으면 같은 열 처형은 그 피해 뒤(Mac2 끝)에서 (파이 2초월 '처형 대상 동일 열 확장', 사용자 2026-12-06)
              if (ex.expandToTargetRow && !skill.rowSplash) {
                for (const rowMate of getAliveSide(target.spec.side)) {
                  if (rowMate.spec.unitId !== target.spec.unitId && rowMate.spec.row === target.spec.row) {
                    execTargets.push(rowMate);
                  }
                }
              }
              for (const et of execTargets) {
                if (!et.alive) continue;
                const prevEtDeath = prevDeathCountMap.get(et.spec.unitId) ?? et.deathCount;
                const hpLim = Math.floor(et.maxHp * (ex.hpPct / 100));
                const atkLim = Math.floor(casterSnap.atk * (ex.atkCapPct / 100));
                if (et.hp <= hpLim && et.hp <= atkLim) {
                  const exRes = applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
                  notes.push({
                    kind: "survival",
                    text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}`,
                  });
                  if (!et.alive || et.deathCount > prevEtDeath) {
                    if (!killedTargets.some((k) => k.spec.unitId === et.spec.unitId)) killedTargets.push(et);
                  }
                }
              }
            }
            const prevDc = prevDeathCountMap.get(target.spec.unitId) ?? 0;
            if (
              (wasAliveMap.get(target.spec.unitId) && !target.alive) ||
              target.deathCount > prevDc
            ) {
              if (!killedTargets.some((k) => k.spec.unitId === target.spec.unitId)) killedTargets.push(target);
            }
          }

          // 혼란 [타격 N회] (사용자 2026-12-08): 1회라도 남아 있으면 이 공격의 모든 타격에 적용, 끝나면 타격 수만큼 소모.
          // (예전엔 끼어든 행동 경로에서만 줄고 차례 스킬·기본 공격에서는 안 줄어 혼란이 끝나지 않았음)
          if (skill.hits > 0 && caster.fifoMods.some((m) => m.stat === "confusion")) {
            for (const m of caster.fifoMods) if (m.stat === "confusion") m.value -= skill.hits;
            caster.fifoMods = caster.fifoMods.filter((m) => !(m.stat === "confusion" && m.value <= 0));
          }
          const totalDmg = breakdowns.reduce((s, b) => s + b.finalHpLoss + b.shieldAbsorbed, 0);
          pushLog(
            kindLog,
            `${baseTitle} -데미지`,
            totalDmg > 0
              ? `${targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
              : targets.length === 0 ? `맞힐 대상 없음 (조건 발동 시점에 살아 있는 대상 없음)` : `${targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
            caster,
            breakdowns,
            notes
          );

          activeEffectNotes = prevNotes;
          activeStackQueue = prevStack;
          endTransfer();
          activeCounterEligibleExtras = prevExtras;
          activeHitTrack = prevHitTrack;

          stackQueue.sort((a, b) => {
            const sa = computeUnitCombatSnapshot(a.unit).speed;
            const sb = computeUnitCombatSnapshot(b.unit).speed;
            if (sb !== sa) return sb - sa;
            if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
            return sideOrder.indexOf(a.unit.spec.side) - sideOrder.indexOf(b.unit.spec.side);
          });
          const prevStackSource = activeQueueSource;
          activeQueueSource = "interrupt";
          for (const item of stackQueue) {
            item.run();
          }
          activeQueueSource = prevStackSource;
        },
      });
    }

    if (skill.dispelBeforeDamage === false) {
      pushEnemyDispelOp();
    }

    // 주 대상과 같은 열 적군 피해 (Mac2): DB 의 두 번째 피해 op 가 이 '-데미지' 를 가져가 macro_2 안 원문 순서(홍염 → 피해)로 실행
    const splash = skill.rowSplash;
    if (hasAttackPortion && splash && isSingleTargetSkill) {
      microSpecs.push({
        suffix: "-데미지",
        runPart: (notes) => {
          const main = orderedEnemyTargets[0];
          if (!main) return;
          const rowTargets = getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row);
          if (rowTargets.length === 0) return;
          const breakdowns: DamageBreakdown[] = [];
          const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
          const prevNotes = activeEffectNotes;
          const prevStack = activeStackQueue;
          activeEffectNotes = notes;
          activeStackQueue = stackQueue;
          const endTransfer = beginTransferDefer(caster);
          const casterSnap = computeUnitCombatSnapshot(caster);
          const splashSkill: CompiledSkillSpec = { ...skill, mainMacroId: splash.macroGroupId };
          const wasAlive = new Map(rowTargets.map((t) => [t.spec.unitId, t.alive] as const));
          const prevDc = new Map(rowTargets.map((t) => [t.spec.unitId, t.deathCount] as const));
          for (let h = 0; h < splash.hits; h++) {
            for (const target of rowTargets) {
              if (!target.alive) continue;
              const miss = target.fifoMods.some((m) => m.stat === "camouflage");
              const defSnap = computeUnitCombatSnapshot(target);
              const bonus = evalBonusDamage(caster, target, splashSkill, h, units);
              const single = computeSingleHitDamage({
                attacker: caster,
                defender: target,
                atkSnap: casterSnap,
                defSnap,
                rng,
                atkCoeff: (splash.atkCoeff + bonus.extraAtkCoeff) * powerScale,
                onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
                defCoeff: bonus.extraDefCoeff * powerScale,
                casterMaxHpCoeff: splash.casterMaxHpCoeff * powerScale,
                targetMaxHpCoeff: (splash.targetMaxHpCoeff + bonus.extraTargetMaxHpCoeff) * powerScale,
                targetMaxHpAtkCap: splash.targetMaxHpAtkCap,
                skillDefIgnorePct: skill.ignoreDefensePct,
                isPenetrate: splash.piercing,
                isMiss: miss,
                precomputedMiss: miss,
                aoeTargetCount: rowTargets.length,
              });
              if (!single.isMiss) judgeCounterOnStrike(caster, target, reasonTag);
              if (single.isBlock) emitBlock(target, caster, reasonTag, splash.piercing);
              const bd = applyDamageToTargetWithSurvival(caster, target, single.damage, splash.piercing, false, single.breakdown, false);
              if (bd) {
                breakdowns.push(bd);
                if (!hitTargets.includes(target)) hitTargets.push(target);
                if (bd.survivalTriggered && bd.survivalTriggered !== "사망") notes.push({ kind: "survival", text: `${target.spec.name}: ${bd.survivalTriggered} 발동` });
              }
            }
          }
          // 같은 열 처형 (파이 2초월 '처형 대상 동일 열 전체로 확장' = Mac2 끝 처형)
          const ex = skill.executionSpec;
          if (ex?.expandToTargetRow) {
            const atkLim = Math.floor(casterSnap.atk * (ex.atkCapPct / 100));
            for (const et of rowTargets) {
              if (!et.alive) continue;
              const hpLim = Math.floor(et.maxHp * (ex.hpPct / 100));
              if (et.hp <= hpLim && et.hp <= atkLim) {
                const exRes = applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
                notes.push({ kind: "survival", text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}` });
              }
            }
          }
          for (const t of rowTargets) {
            if ((wasAlive.get(t.spec.unitId) && !t.alive) || t.deathCount > (prevDc.get(t.spec.unitId) ?? 0)) {
              if (!killedTargets.some((k) => k.spec.unitId === t.spec.unitId)) killedTargets.push(t);
              splashKilled.add(t.spec.unitId);
            }
          }
          const totalDmg = breakdowns.reduce((sum, b) => sum + b.finalHpLoss + b.shieldAbsorbed, 0);
          pushLog(
            "skill",
            `${baseTitle} -데미지 (같은 열)`,
            `${rowTargets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`,
            caster,
            breakdowns,
            notes
          );
          // 분할 추가 피해 블록(+1.0s)
          elapseHook?.(1.0);
          activeEffectNotes = prevNotes;
          activeStackQueue = prevStack;
          endTransfer();
          stackQueue.sort((a, b) => {
            const sa = computeUnitCombatSnapshot(a.unit).speed;
            const sb = computeUnitCombatSnapshot(b.unit).speed;
            if (sb !== sa) return sb - sa;
            if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
            return sideOrder.indexOf(a.unit.spec.side) - sideOrder.indexOf(b.unit.spec.side);
          });
          for (const item of stackQueue) item.run();
        },
      });
    }

    const hasEnemyStatusUtil =
      skill.increaseEnemyCdSec > 0 ||
      skill.detonateBombs ||
      skill.reduceInstantDeathTurns ||
      (!hasAttackPortion && (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0));

    if (hasEnemyStatusUtil) {
      const utilLabel =
        skill.increaseEnemyCdSec > 0
          ? "-쿨타임 증가"
          : skill.detonateBombs
          ? "-폭탄 폭파"
          : skill.reduceInstantDeathTurns
          ? "-즉사 턴 감소"
          : "-버프 해제";
      microSpecs.push({
        suffix: utilLabel,
        runPart: (notes) => {
          for (const target of orderedEnemyTargets) {
            if (target.alive && checkHitTableForOp(target).hit) {
              if (skill.detonateBombs) {
                const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
                if (bombs.length > 0) {
                  target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
                  for (const bm of bombs) handleSpecialDebuffEnd(target, bm, "detonate");
                }
              }
              if (skill.reduceInstantDeathTurns) {
                const keptId: FifoModifier[] = [];
                let triggerDeath = false;
                for (const m of target.fifoMods) {
                  if (m.stat === "instant_death") {
                    m.turnsRemaining -= 1;
                    if (m.turnsRemaining <= 0) {
                      triggerDeath = true;
                      continue;
                    }
                  }
                  keptId.push(m);
                }
                target.fifoMods = keptId;
                if (triggerDeath && target.alive) {
                  if (target.authorityAvailable) target.authorityAvailable = false;
                  killUnitFromImmortalityLoss(target, "즉사 턴 감소로 즉시 사망", caster);
                }
              }
              if (!hasAttackPortion) {
                if (skill.dispelEnemyBuffCount > 0) {
                  const dCnt = dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
                  totalDispelled += dCnt;
                  if (dCnt > 0) dispelledByTarget.set(target.spec.unitId, (dispelledByTarget.get(target.spec.unitId) || 0) + dCnt);
                }
                if (skill.reduceEnemyBuffTurns > 0) {
                  reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
                }
              }
              if (skill.increaseEnemyCdSec > 0 && cdUpOk(caster, target, skill)) {
                increaseCooldowns(target, skill.increaseEnemyCdSec);
                notes.push({
                  kind: "cd",
                  text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
                });
              }
            }
          }
          pushLog(
            kindLog,
            `${baseTitle} ${utilLabel}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${targets.map((t) => t.spec.name).join(", ")} 대상 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    // 출혈 폭발 (비담): 대상 출혈 최대 N개를 터뜨려 (틱 피해 × 남은 턴) 합 × 배율, 출혈 소모. 공식은 추정(사용자 2026-12-05, 실측 전)
    if (skill.bleedExplode && hasAttackPortion) {
      const be = skill.bleedExplode;
      microSpecs.push({
        suffix: "-출혈 폭발",
        runPart: (notes) => {
          for (const target of orderedEnemyTargets) {
            if (!target.alive) continue;
            const bleeds = target.fifoMods.filter((m) => m.stat === "bleed" || m.stat === "split_bleed");
            if (bleeds.length === 0) continue;
            const use = bleeds.slice(0, be.max);
            const aSnap = computeUnitCombatSnapshot(target);
            let sum = 0;
            for (const mod of use) {
              const src = units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? caster;
              const cSnap = statusSrcSnap(src);
              const tick = computeDotTick({
                casterSnapAtk: cSnap.atk,
                casterMaxHp: src.maxHp,
                casterDefIgnorePct: cSnap.defIgnorePct,
                casterDmgUpPct: cSnap.dmgUpPct,
                target,
                targetSnap: aSnap,
                dotBasis: mod.dotBasis ?? "atk_pct",
                coeff: (mod.value * Math.max(1, mod.stacks)) / 100,
                attackType: mod.dotAttackType ?? src.spec.attackType,
                dotStat: mod.stat,
                bleedCount: bleeds.length,
              });
              sum += Math.floor(tick * (mod.dotDmgMult ?? 1)) * Math.max(1, mod.turnsRemaining);
            }
            target.fifoMods = target.fifoMods.filter((m) => !use.includes(m));
            const dmg = Math.floor(sum * (be.pct / 100));
            notes.push({ kind: "debuff", text: `${target.spec.name}: 출혈 ${use.length}개 폭발 ${dmg.toLocaleString()} (추정 공식)` });
            applyDirectSingleHpDamage(caster, target, dmg, true, false);
          }
          if (notes.length) pushLog(kindLog, `${baseTitle} -출혈 폭발`, `출혈 폭발 ${be.pct}% [최대 ${be.max}개] (추정 공식)`, caster, undefined, notes);
        },
      });
    }

    for (const app of afterMods) {
      const modSuffix = `-${app.mod.label}`;
      microSpecs.push({
        suffix: modSuffix,
        tag: "mod",
        modLabel: app.mod.label,
        perDispelledBuff: Boolean(app.mod.perDispelledBuff),
        runPart: (notes) => {
          if (skill.hits >= 2) {
            for (const target of orderedEnemyTargets) {
              if (target.alive && checkHitTableForOp(target).hit) {
                for (const m of target.fifoMods) {
                  if (m.stat === "concussion") {
                    m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + 1);
                  }
                }
              }
            }
          }
          applyModifiersHelper([app], notes);
          pushLog(
            kindLog,
            `${baseTitle} ${modSuffix}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${targets.map((t) => t.spec.name).join(", ")} ${app.mod.label} 적용 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (microSpecs.length === 0) {
      microSpecs.push({
        suffix: "-발동",
        runPart: (notes) => {
          pushLog(kindLog, `${baseTitle} -발동`, `${caster.spec.name} 발동`, caster, undefined, notes);
        },
      });
    }

    // DB Micro-Ops SSOT 2계층(Macro-Op / Micro-Op) 직렬 인터프리터:
    // 1) 같은 macroGroupId를 가진 연속 Pre Micro-Ops는 하나의 Macro-Op(BattleQueueOp)로 원자 실행
    //    (사이에 외부 Interrupt / Enqueue가 절대 끼어들지 못함)
    // 2) queueType === "Interrupt" 경계에서만 별도 Macro-Op로 분리하여 pushInterruptOp로 동적 끼어들기 실행
    type SpecItem = (typeof microSpecs)[number];
    interface MacroGroupRun {
      label: string;
      items: Array<{
        spec: SpecItem;
        interrupts: Array<{ spec: SpecItem; op: NonNullable<CompiledSkillSpec["microOps"]>[number] }>;
      }>;
    }

    let macroGroups: MacroGroupRun[] = [];
    if (skill.microOps && skill.microOps.length > 0) {
      const usedIdx = new Set<number>();
      const claimSpec = (op: NonNullable<CompiledSkillSpec["microOps"]>[number]) => {
        const cleanName = op.name.replace(/^-/, "").trim();
        for (let i = 0; i < microSpecs.length; i++) {
          if (usedIdx.has(i)) continue;
          const ms = microSpecs[i];
          if (op.opKind === "damage" && ms.suffix === "-데미지") {
            usedIdx.add(i);
            return ms;
          }
          if ((op.opKind === "buff_dispel" || op.opKind === "turn_reduce") && ms.suffix === "-버프 해제") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "turn_extend" && ms.tag === "turn_extend") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "revive" && ms.suffix === "-부활") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "heal" && ms.suffix === "-회복") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "shield" && ms.suffix === "-보호막") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "debuff_dispel" && ms.suffix === "-디버프 해제") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "hp_conversion" && ms.suffix === "-생명력 전환") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "cd_shift" && (ms.suffix === "-쿨타임 감소" || ms.suffix === "-쿨타임 증가")) {
            usedIdx.add(i);
            return ms;
          }
          if (
            ms.modLabel &&
            (ms.modLabel === cleanName || ms.suffix === op.name || ms.suffix === `-${cleanName}`)
          ) {
            usedIdx.add(i);
            return ms;
          }
        }
        return null;
      };

      const orderedEntries: Array<{
        macroGroupId: string;
        spec: SpecItem;
        interrupts: Array<{ spec: SpecItem; op: NonNullable<CompiledSkillSpec["microOps"]>[number] }>;
      }> = [];

      for (const dbOp of skill.microOps) {
        if (dbOp.queueType === "Enqueue") continue;
        const matched = claimSpec(dbOp);
        if (!matched) continue;
        if (dbOp.queueType === "Interrupt" && orderedEntries.length > 0) {
          orderedEntries[orderedEntries.length - 1].interrupts.push({ spec: matched, op: dbOp });
        } else {
          orderedEntries.push({
            macroGroupId: dbOp.macroGroupId || "macro_1",
            spec: matched,
            interrupts: [],
          });
        }
      }

      // Append any remaining unmatched runtime specs into the last macro group
      const tailGroupId = orderedEntries.length > 0 ? orderedEntries[orderedEntries.length - 1].macroGroupId : "macro_1";
      for (let i = 0; i < microSpecs.length; i++) {
        if (!usedIdx.has(i)) {
          orderedEntries.push({ macroGroupId: tailGroupId, spec: microSpecs[i], interrupts: [] });
        }
      }

      // 같은 macro 번호는 원문에서 떨어져 있어도 한 묶음 (자신·아군 효과가 적군 M2 뒤에 적혀 있어도 M1 안에서). 번호 첫 등장 순서 유지
      {
        const firstAt = new Map<string, number>();
        orderedEntries.forEach((e, i) => {
          if (!firstAt.has(e.macroGroupId)) firstAt.set(e.macroGroupId, i);
        });
        const idx = new Map(orderedEntries.map((e, i) => [e, i] as const));
        orderedEntries.sort((a, b) => firstAt.get(a.macroGroupId)! - firstAt.get(b.macroGroupId)! || idx.get(a)! - idx.get(b)!);
      }
      for (const entry of orderedEntries) {
        const lastGrp = macroGroups[macroGroups.length - 1];
        const canMerge =
          lastGrp &&
          lastGrp.items.length > 0 &&
          lastGrp.items[lastGrp.items.length - 1].interrupts.length === 0 &&
          entry.macroGroupId === (orderedEntries.find((e) => e.spec === lastGrp.items[0].spec)?.macroGroupId ?? "macro_1");
        if (canMerge) {
          lastGrp.items.push({ spec: entry.spec, interrupts: entry.interrupts });
          lastGrp.label = `${baseTitle} (${lastGrp.items.length}개 Micro-Op)`;
        } else {
          macroGroups.push({
            label: `${baseTitle} ${entry.spec.suffix}`,
            items: [{ spec: entry.spec, interrupts: entry.interrupts }],
          });
        }
      }
    }

    if (macroGroups.length === 0) {
      // Legacy fallback: bundle all microSpecs into 1 atomic Macro-Op
      macroGroups = [
        {
          label:
            microSpecs.length === 1
              ? `${baseTitle} ${microSpecs[0].suffix}`
              : `${baseTitle} (${microSpecs.length}개 Micro-Op)`,
          items: microSpecs.map((ms) => ({ spec: ms, interrupts: [] })),
        },
      ];
    }

    const sourceType: BattleQueueOp["source"] =
      reasonTag === "chain" || reasonTag === "counter" || reasonTag === "passive" || reasonTag === "reaction"
        ? "enqueue"
        : "stage0";

    const skillMeta = buildSkillMeta(skill, reasonTag);
    const runPartWithMeta = (spec: SpecItem) => {
      const startIdx = logs.length;
      spec.runPart([]);
      if (skillMeta) {
        for (let li = startIdx; li < logs.length; li++) {
          const lg = logs[li];
          if (
            (lg.kind === kindLog || lg.kind === "skill") &&
            lg.actorName === caster.spec.name &&
            lg.title.includes(baseTitle) &&
            !lg.skillMeta
          ) {
            lg.skillMeta = skillMeta;
          }
        }
      }
    };

    return macroGroups.map((grp, idx) => ({
      source: sourceType,
      label: grp.label,
      ownerUnitId: caster.spec.unitId,
      run: () => {
        if (!caster.alive || opts?.shouldSkip?.()) return;
        ensureInit();
        // 발동 시점 검토: 이 macro op / 이 스킬 전체가 끝난 뒤 실행할 일을 모은다
        const macroEndQ: Array<() => void> = [];
        currentMacroEnd = macroEndQ;
        currentSkillEnd = skillEndQ;
        for (const item of grp.items) {
          runPartWithMeta(item.spec);
          for (const intr of item.interrupts) {
            const needDispel =
              intr.spec.perDispelledBuff || intr.op.condition.includes("해제한 버프");
            if (needDispel && totalDispelled <= 0) continue;
            pushInterruptOp(
              () => {
                if (!caster.alive) return;
                runPartWithMeta(intr.spec);
              },
              caster.spec.unitId,
              `${baseTitle} ${intr.spec.suffix}`
            );
          }
        }
        if (idx === macroGroups.length - 1) {
          finalizePostHooks();
        }
        const isLast = idx === macroGroups.length - 1;
        pushInterruptOp(
          () => {
            drainMacroEnd(macroEndQ); // 실행 중 더해진 것(권능 후속 → 권능 발동 시 묶음)도
            if (currentMacroEnd === macroEndQ) currentMacroEnd = null;
            if (isLast) {
              while (skillEndQ.length) skillEndQ.shift()!();
              if (currentSkillEnd === skillEndQ) currentSkillEnd = null;
            }
          },
          caster.spec.unitId,
          `${baseTitle} 끝 (macro op 끝 시점 효과)`
        );
      },
    }));
  };

  /** elapseCooldowns 는 아래에서 정의 (개전 큐에서 executeSkill 이 먼저 불릴 수 있어 훅으로 연결) */
  let elapseHook: ((dtSec: number) => void) | null = null;
  /** 선언 시 무효화 증가(윤건)의 편성 조건: 개전 때 센 같은 편 형 수 (역할 지원 포함) */
  const declareRoleOk = (u: UnitState) => {
    const req = u.spec.nullifyOnDeclare?.requireAllyRole;
    if (!req) return true;
    return (u.customCounters[`start_role_${req.role}`] ?? 0) >= req.minCount;
  };
  /**
   * 평타·스킬 선언 (사용자 규칙 2026-12-05): 완전한 공격(자기 차례 기본 공격·스킬, 엄호·반격·협공)만 선언한다.
   * 자기 공격 횟수 카운터는 여기서 센다. '1회 발동 시' 는 감시표가 바로(피해 전) 실행, N회·중첩형은 끝난 뒤 enqueue.
   * 연속 발동·조건 발동·스킬 호출은 선언하지 않음 → 스킬 선언은 스킬 1번에 1번
   */
  /**
   * 적중 행동 방송 (감시표 '적중당할 시' 카운터).
   * - 조건 발동·스킬 호출(passive) = 적중 X. 단 '~경우 아래 효과 부여' 피해(hitOnDamage, 라드그리드)는
   *   무효화로 막히지 않고 실제로 피해(보호막 포함)를 받은 대상에게 적중 (사용자 2026-12-06)
   * - 방호로 피해가 옮겨간 방호자는 따로 적중 1회 (guardHits)
   */
  const emitHitAction = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag: "chain" | "counter" | "passive" | "reaction" | undefined,
    hitTargets: UnitState[],
    track: HitTrack
  ) => {
    if (!watch) return;
    const guardHits = [...track.guards];
    if (reasonTag !== "passive") {
      if (hitTargets.length > 0) watch.emit({ type: "hit_action", attacker: caster, hitUnits: hitTargets, tag: reasonTag, guardHits });
      return;
    }
    if (!skill.hitOnDamage) return;
    const damaged = hitTargets.filter((t) => track.damaged.has(t));
    if (damaged.length > 0 || guardHits.length > 0) watch.emit({ type: "hit_action", attacker: caster, hitUnits: damaged, tag: "below_effect", guardHits });
  };
  /**
   * 막기 성공 방송. 무효화·(관통 아닌) 면역으로 피해를 안 받으면 막기 판정 자체가 없음 → 막기 반응 X.
   * 면역이어도 관통 피해를 막으면 막기 O (아리스, 사용자 2026-12-06). 판정 순서는 피해 적용과 같게 무효화 → 면역
   */
  const emitBlock = (target: UnitState, caster: UnitState, reasonTag: string | undefined, penetrate: boolean) => {
    if (target.nullifyHitsRemaining > 0) return;
    if (!penetrate && hasDamageImmunity(target, caster.spec.attackType)) return;
    watch?.emit({ type: "block", unit: target, attacker: caster, attackerTag: reasonTag });
  };
  /**
   * 반격 판정 (사용자 2026-12-07): 반격 보유자의 아군 누구든 '적중'되는 순간(그 행동의 첫 적중), 그 행동에서 편마다 한 번 판정.
   * 성공하면 그 자리에서 적재(EQ)에 등록 → 같은 타격의 막기 반응(아리스)보다 앞 (아군 리·아리스 vs 상대 아리스 반응: 리 반격 → 아리스).
   * 보유자 본인이 안 맞아도 됨. 반응 공격도 반격을 부름. 조건 발동(적중 없음)·반격 자체는 X, 연속 발동은 판단 불가 → 예전대로 X.
   * 편당 차례(큐 한 번) 1회.
   */
  const judgeCounterOnStrike = (caster: UnitState, target: UnitState, reasonTag: string | undefined) => {
    // 반격 = 적중뿐 아니라 피격도 (사용자 2026-12-08 13:24Z: 아일린 부활 청천벽력에 맞고 밀리아 반격 → 윤건 연속 발동).
    // 조건 발동(passive: 청천벽력 같은 복제 스킬·추가타)은 적중은 아니지만 피격이라 반격 O. 연속 발동·반격 자체는 그대로 X
    if (reasonTag === "chain" || reasonTag === "counter") return;
    const side = target.spec.side;
    if (side === caster.spec.side || !activeTurnCounteredSides || activeTurnCounteredSides.has(side)) return;
    const rolled = activeHitTrack?.counterRolled;
    if (!rolled || rolled.has(side)) return;
    rolled.add(side);
    if (!caster.alive) return;
    const cu = pickCounterattacker(hookRt, caster, units.filter((u) => u.alive && u.spec.side === side));
    if (!cu) return;
    activeTurnCounteredSides.add(side);
    hookRt.enqueuePostAction(() => {
      if (cu.alive && !cu.fifoMods.some((m) => m.kind === "cc")) {
        executeSkill(cu, cu.spec.counterSkill ?? cu.spec.basicSkill, "counter", "반격", 1.0, caster);
        // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
        gainAwakening(cu, tuning.basicGaugeGain, true);
      }
    }, cu.spec.unitId, `${cu.spec.name} 반격`);
  };
  const declareAttack = (u: UnitState, basic: boolean, active: boolean) => {
    watch?.emit({ type: "self_action", unit: u, basic, active });
  };
  const executeSkillBody = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction",
    overrideLabel?: string,
    powerScale = 1.0,
    forcedSingleTarget?: UnitState
  ) => {
    if (!caster.alive) return;

    // 끼어든 행동도 자기 행동 시간을 다 쓴다 (사용자 규칙 2026-12-05): 반격·엄호·협공 = 기본 공격 시간,
    // 연속 발동·스킬 호출 = 스킬 시간. 먼저 시전한 스킬 쿨타임도 그만큼 더 줄어든다.
    // 패시브가 거는 피해·효과(합성 스킬, 칸 = passive)는 행동이 아니라 시간 없음
    if (reasonTag) {
      const isRealSkill =
        skill.slot === "skill1" ||
        skill.slot === "skill2" ||
        (skill.slot === "awakening" && !skill.isAwakeningPassive);
      if (reasonTag === "reaction") {
        // 타격 반응 공격(막기 성공 시 등): 완전한 공격(발동·적중 O), 반응 시간 = 기본 공격 시간
        elapseHook?.(tuning.dtCounterSec ?? 2.0);
        declareAttack(caster, false, false);
      } else if (reasonTag === "counter") {
        elapseHook?.(tuning.dtCounterSec ?? 2.0);
        // 엄호·반격·협공 = 완전한 기본 공격 → 평타 선언
        declareAttack(caster, true, false);
        const nd = caster.spec.nullifyOnDeclare;
        if (nd && nd.basic > 0 && declareRoleOk(caster)) {
          caster.nullifyHitsRemaining = Math.min(nd.max, caster.nullifyHitsRemaining + nd.basic);
          pushLog("pre_passive", `${caster.spec.name} 피해 무효화 증가`, `기본 공격 선언 → 피해 무효화 +${nd.basic} (${caster.nullifyHitsRemaining}/${nd.max})`, caster);
        }
      } else if (isRealSkill) {
        elapseHook?.(
          skill.slot === "awakening"
            ? tuning.dtAwakeningSec
            : skill.slot === "skill1"
              ? (tuning.dtSkill1Sec ?? 4.5)
              : tuning.dtSkillSec
        );
      } else if (
        // 패시브 조건 발동: 피해가 있는 공격만 시간을 씀. 효과만 거는 묶음(시노부 사망 시 극독, 스쿨드 보호막 감소, 여포 표식)은 0초 (사용자 2026-12-08)
        reasonTag === "passive" &&
        skill.hits > 0 &&
        (skill.atkCoeffPerHit > 0 ||
          skill.defCoeffPerHit > 0 ||
          (skill.targetDefCoeffPerHit ?? 0) > 0 ||
          skill.casterMaxHpCoeffPerHit > 0 ||
          skill.targetMaxHpCoeffPerHit > 0 ||
          (skill.fixedDamagePerHit ?? 0) > 0)
      ) {
        elapseHook?.(tuning.dtCounterSec ?? 2.0);
      }
    }

    if (!reasonTag) {
      if (skill.slot === "awakening") {
        caster.awakeningGauge = 0;
        caster.awakeningUsed = true;
        watch?.emit({ type: "skill_cast", unit: caster });
        startTransformOnCast(caster, skill);
      } else if (skill.slot !== "basic") {
        const hastePct = computeUnitCombatSnapshot(caster).hastePct;
        caster.cooldowns[skill.skillId] = Math.max(0, skill.cooldownSec * (1 - hastePct / 100));
        caster.skillCount += 1;
        watch?.emit({ type: "skill_cast", unit: caster });
        startTransformOnCast(caster, skill);
      } else {
        caster.basicCount += 1;
      }
    }

    const casterSnap = computeUnitCombatSnapshot(caster);
    const hasAttackPortion =
      skill.hits > 0 &&
      (skill.atkCoeffPerHit > 0 ||
        skill.defCoeffPerHit > 0 ||
        (skill.targetDefCoeffPerHit ?? 0) > 0 ||
        skill.casterMaxHpCoeffPerHit > 0 ||
        skill.targetMaxHpCoeffPerHit > 0 ||
        (skill.fixedDamagePerHit ?? 0) > 0);
    // 약점 공격: 공격 시작 전 선판정 -> 1인 공격이면 생명력 비율 적은 쪽 -> 현재 생명력 적은 쪽 우선 타겟, 2인 이상은 증폭만
    const actionIsWeak =
      hasAttackPortion &&
      (skill.isGuaranteedWeak || rng.chance(clampPct(casterSnap.weakRate)));
    const effectiveTargetKind: TargetSelectorKind =
      actionIsWeak && skill.targetKind.startsWith("single_enemy")
        ? "single_enemy_lowest_hp"
        : skill.targetKind;

    const isSingleTargetSkill = effectiveTargetKind.startsWith("single_enemy");
    const targets =
      ((reasonTag === "counter" && isSingleTargetSkill) || reasonTag === "passive" || reasonTag === "reaction") && forcedSingleTarget
        ? forcedSingleTarget.alive
          ? [forcedSingleTarget]
          : []
        : selectTargets(caster, effectiveTargetKind, skill.targetCount);
    const breakdowns: DamageBreakdown[] = [];
    const hitTargets: UnitState[] = [];
    const killedTargets: UnitState[] = [];
    const nonMissedTargetIds = new Set<string>();
    const missedTargetIds = new Set<string>();
    const superiorityMissIds = new Set<string>();
    const effectNotes: BattleEffectNote[] = [];
    const prevEffectNotes = activeEffectNotes;
    // 발동 시점 검토: 반격·연속 발동·추격은 macro op 하나짜리로 보고 끝에서 macro 끝·스킬 끝 효과를 함께 실행
    const prevMacroEnd = currentMacroEnd;
    const prevSkillEnd = currentSkillEnd;
    const exMacroEnd: Array<() => void> = [];
    const exSkillEnd: Array<() => void> = [];
    currentMacroEnd = exMacroEnd;
    currentSkillEnd = exSkillEnd;
    const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
    const prevStackQueue = activeStackQueue;
    const counterEligibleExtras = new Set<string>();
    const prevCounterExtras = activeCounterEligibleExtras;
    const hitTrack: HitTrack = { guards: new Set(), damaged: new Set(), counterRolled: new Set() };
    const prevHitTrack = activeHitTrack;
    activeEffectNotes = effectNotes;
    activeStackQueue = stackQueue;
    const endTransfer = beginTransferDefer(caster);
    activeCounterEligibleExtras = counterEligibleExtras;
    activeHitTrack = hitTrack;
    let totalDispelled = 0;

    // 1. Revive dead allies first if this is a revive skill
    if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
      const deadPool = targets.filter((t) => !t.alive);
      const count = skill.reviveMaxCount ?? 1;
      for (const dead of deadPool.slice(0, count)) {
        const txt = reviveUnitBySkill(dead, { hpRatio: skill.reviveHpRatio, immortalTurns: skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
        if (skill.reviveCcImmuneTurns) giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
        pushLog("survival", `${caster.spec.name} 부활 지원`, txt, caster);
      }
    }

    // 2. Immediate heal (healCoeff)
    if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
      const healTargets =
        skill.targetKind === "ally_lowest_hp" || skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : getAliveSide(caster.spec.side);
      for (const ht of healTargets) {
        if (!ht.alive) continue;
        const htSnap = computeUnitCombatSnapshot(ht);
        const hVal = computeHealValue({
          casterSnap,
          casterMaxHp: caster.maxHp,
          targetMaxHp: ht.maxHp,
          targetSnap: htSnap,
          basis: skill.healBasis,
          coeff: skill.healCoeff,
        });
        applyHeal(caster, ht, hVal, skill.name);
      }
    }

    // 3. Shield
    if (skill.shieldCoeff && skill.shieldCoeff > 0 && skill.shieldBasis) {
      const shieldTargets =
        skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : [caster];
      for (const st of shieldTargets) {
        const stSnap = computeUnitCombatSnapshot(st);
        const val = computeShieldValue({
          casterSnap,
          targetSnap: stSnap,
          casterMaxHp: caster.maxHp,
          basis: skill.shieldBasis,
          coeff: skill.shieldCoeff,
        });
        applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
      }
    }

    // 4. Ally debuff dispel / CD reduce
    const allyDispelledByTarget = new Map<string, number>();
    if (skill.dispelAllyDebuffCount > 0 || skill.reduceAllyCdSec > 0) {
      const allyTargets =
        skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : getAliveSide(caster.spec.side);
      for (const a of allyTargets) {
        if (!a.alive) continue;
        if (skill.dispelAllyDebuffCount > 0) {
          const dCnt = dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
          totalDispelled += dCnt;
          // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
          if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
        }
        if (skill.reduceAllyCdSec > 0 && !(skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
          reduceCooldowns(a, skill.reduceAllyCdSec);
        }
      }
      if (skill.reduceAllyCdSec > 0 && (skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
        for (const a of cdScopeTargets(caster, skill)) if (a.alive) reduceCooldowns(a, skill.reduceAllyCdSec);
      }
    }

    // 4-B. Non-damage enemy utility (예: 플라튼 이계의 빛 - 버프 해제 후 생명력 전환)
    if (
      !hasAttackPortion &&
      (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0 || skill.increaseEnemyCdSec > 0)
    ) {
      for (const target of targets) {
        if (!target.alive || target.spec.side === caster.spec.side) continue;
        const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
        if (!isSingleTargetSkill && targetHadCamouflage) {
          missedTargetIds.add(target.spec.unitId);
          effectNotes.push({
            kind: "blocked",
            text: `[${target.spec.name} 위장] 비-데미지 부가효과 미적용`,
          });
          continue;
        }
        if (skill.dispelEnemyBuffCount > 0) {
          const dCnt = dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
          totalDispelled += dCnt;
          if (dCnt > 0) {
            effectNotes.push({ kind: "dispel", text: `${target.spec.name}: 버프 ${dCnt}개 해제` });
          }
        }
        if (skill.reduceEnemyBuffTurns > 0) {
          const exp = reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
          effectNotes.push({
            kind: "dispel",
            text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
          });
        }
        if (!target.alive) {
          killedTargets.push(target);
        }
        if (skill.increaseEnemyCdSec > 0 && cdUpOk(caster, target, skill)) {
          increaseCooldowns(target, skill.increaseEnemyCdSec);
          effectNotes.push({
            kind: "cd",
            text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
          });
        }
      }
    }

    // Helper to apply a single compiled modifier entry to specific targets
    const applySingleModifierGroup = (
      apps: CompiledSkillSpec["appliedModifiers"],
      restrictedTargets?: UnitState[]
    ) => {
      for (const app of apps) {
        if (app.mod.requireAllyRole) {
          const req = app.mod.requireAllyRole;
          const cnt = caster.customCounters[`start_role_${req.role}`] || 0;
          if (cnt < req.minCount) continue;
        }
        if (app.mod.requireAllyRoles?.some((r) => (caster.customCounters[`start_role_${r.role}`] || 0) < r.minCount)) continue;
        let modTargets: UnitState[] = [];
        if (restrictedTargets) {
          modTargets = restrictedTargets;
        } else if (app.side === "self") {
          modTargets = caster.alive ? [caster] : [];
        } else if (app.rowOfMain && app.side === "enemy") {
          // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 포함, 사용자 2026-12-08) (전엔 적 전체에 걸렸음)
          const main = targets.find((t) => t.spec.side !== caster.spec.side);
          modTargets = main ? getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row) : [];
        } else if (app.targetOverride && app.targetOverride === skill.targetKind && (app.targetCount ?? 5) === skill.targetCount && app.side === "enemy") {
          // 스킬 대상과 같은 대상 칸이면 고른 주 대상 그대로 (전엔 다시 골라 다른 적에게 걸릴 수 있었음)
          modTargets = targets.filter((t) => t.spec.side !== caster.spec.side);
        } else if (app.targetOverride) {
          modTargets = selectTargets(caster, app.targetOverride, app.targetCount ?? 5);
        } else if (app.side === "ally") {
          modTargets = getAliveSide(caster.spec.side);
        } else {
          modTargets =
            hitTargets.length > 0
              ? hitTargets.filter((t) => t.alive)
              : targets.filter((t) => t.alive && t.spec.side !== caster.spec.side);
        }

        if (app.targetRoles?.length && app.side === "ally")
          modTargets = modTargets.filter((u) => (!app.excludeSelf || u !== caster) && app.targetRoles!.some((r) => u.spec.role.includes(r)));
        for (const mt of modTargets) {
          // '대상이 [X] 상태일 경우' 조건 (대상마다)
          const rts = app.mod.requireTargetStatus;
          if (rts && !unitHasStatus(mt, rts.name, rts.minStacks ?? 1)) continue;
          if (!mt.alive) continue;
          if (app.mod.minTargetHpPct !== undefined) {
            const curPct = (mt.hp / Math.max(1, mt.maxHp)) * 100;
            if (curPct < app.mod.minTargetHpPct) continue;
          }
          const pctStr = formatModValueText(app.mod.stat, app.mod.value) ?? "";
          if (app.side === "enemy") {
            if (!restrictedTargets && missedTargetIds.has(mt.spec.unitId) && !nonMissedTargetIds.has(mt.spec.unitId)) {
              continue;
            }
            // 비-데미지 또는 타격전(before_damage) 다중 타깃 효과는 위장 대상에게 미적용
            if (
              (!hasAttackPortion || app.mod.timing === "before_damage") &&
              !isSingleTargetSkill &&
              mt.fifoMods.some((m) => m.stat === "camouflage")
            ) {
              effectNotes.push({
                kind: "blocked",
                text: `[${mt.spec.name} 위장] ${app.mod.label} 미적용`,
              });
              continue;
            }
            const tSnap = computeUnitCombatSnapshot(mt);
            // 타격전(before_damage) 적군 디버프도 선란 우위(빗나감) 시 미적용
            if (
              hasAttackPortion &&
              app.mod.timing === "before_damage" &&
              tSnap.hasSuperiority &&
              casterSnap.atk < tSnap.atk
            ) {
              effectNotes.push({
                kind: "blocked",
                text: `[${mt.spec.name} 우위] ${app.mod.label} 빗나감 미적용`,
              });
              continue;
            }
            const isDotCat =
              app.mod.kind === "dot" &&
              [
                "burn",
                "flame",
                "crimson_flame",
                "nirvana_flame",
                "bleed",
                "split_bleed",
                "poison",
                "venom",
                "necrosis",
              ].includes(app.mod.stat);
            const effPct = computeStatusSuccessPct(app.mod.baseChance, casterSnap, tSnap, isDotCat);
            if (rng.chance(effPct)) {
              if (addFifoMod(mt, caster.spec.unitId, app.mod)) {
                effectNotes.push({
                  kind: "debuff",
                  text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 적용${effPct < 100 ? ` (${describeStatusChance(effPct, app.mod.baseChance)})` : ""}`,
                });
              }
            } else {
              effectNotes.push({
                kind: "blocked",
                text: `${mt.spec.name}: ${app.mod.label} 저항됨 (${describeStatusChance(effPct, app.mod.baseChance)})`,
              });
            }
          } else {
            // 해제한 디버프 1개당 1개씩 (관우·하연 지속 회복). 해제가 없으면 안 걸림
            const allyRepeat = app.mod.perDispelledDebuff ? (allyDispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
            for (let ri = 0; ri < allyRepeat; ri++) {
            const modToAdd = app.mod.perDispelledDebuff ? { ...app.mod, key: `${app.mod.key}_${caster.spec.unitId}_${ri}` } : app.mod;
            if (rng.chance(app.mod.baseChance)) {
              if (addFifoMod(mt, caster.spec.unitId, modToAdd)) {
                effectNotes.push({
                  kind: "buff",
                  text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 획득`,
                });
              }
            }
            }
          }
        }
      }
    };

    // 4-C. Pre-damage modifiers FIRST (예: 윤건 2스 50% 이상 오라 -> 생명력 전환 39% -> 타격 시 오라 즉시 반응)
    const beforeMods = skill.appliedModifiers.filter((a) => a.mod.timing === "before_damage");
    if (beforeMods.length > 0) {
      applySingleModifierGroup(beforeMods);
    }

    // 4-D. 생명력 전환 (보호막·피해면역·무효화 무시, 효적·효저 무관 확정 적용 — 데미지 타격 직전 실행)
    if (skill.hpConversion) {
      const conv = skill.hpConversion;
      let canConvert = true;
      if (conv.requireAllyRoleAtStart) {
        const req = conv.requireAllyRoleAtStart;
        const cntKey = `start_role_${req.role}`;
        if ((caster.customCounters[cntKey] || 0) < req.minCount) {
          canConvert = false;
        }
      }
      if (canConvert && conv.consumeCounter) {
        const cc = conv.consumeCounter;
        const curStacks = caster.customCounters[cc.key] || 0;
        if (curStacks >= cc.count) {
          const nextStacks = curStacks - cc.count;
          caster.customCounters[cc.key] = nextStacks;
          caster.permanentMods = caster.permanentMods.filter((m) => m.groupKey !== cc.groupKey);
          if (nextStacks > 0) {
            addPermMod(caster, {
              key: cc.key,
              groupKey: cc.groupKey,
              label: `${cc.labelPrefix} (${nextStacks}중첩)`,
              kind: "buff",
              stat: cc.stat,
              value: nextStacks * cc.unitValue,
            });
          }
          effectNotes.push({
            kind: "buff",
            text: `${caster.spec.name}: [${cc.labelPrefix}] ${cc.count}개 소모 (잔여 ${nextStacks}개)`,
          });
        } else {
          canConvert = false;
          effectNotes.push({
            kind: "blocked",
            text: `${caster.spec.name}: [${cc.labelPrefix}] 부족 (${curStacks}/${cc.count})으로 생명력 전환 미발동`,
          });
        }
      }
      if (canConvert) {
        const convTargets = conv.targetOverride
          ? selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
          : targets;
        for (const ct of convTargets) {
          if (!ct.alive || ct.spec.side === caster.spec.side) continue;
          if (conv.requireTargetStat) {
            const hasReq =
              ct.fifoMods.some((m) => m.stat === conv.requireTargetStat) ||
              ct.permanentMods.some((m) => m.stat === conv.requireTargetStat);
            if (!hasReq) continue;
          }
          const convertedHp = Math.max(1, Math.floor(ct.maxHp * (conv.targetPct / 100)));
          if (ct.hp > convertedHp) {
            const prevHp = ct.hp;
            ct.hp = convertedHp;
                hpDropped(ct);
            effectNotes.push({
              kind: "survival",
              text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: HP ${prevHp.toLocaleString()} → ${ct.hp.toLocaleString()}`,
            });
          } else {
            effectNotes.push({
              kind: "survival",
              text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: 현재 HP(${ct.hp.toLocaleString()})가 목표(${convertedHp.toLocaleString()}) 이하로 유지`,
            });
          }
        }
      }
    }

    // 5. Enemy hits (진형 번호순 1 -> 5, 타수별 순차 처리) & dispels
    const perHitMods = skill.appliedModifiers.filter((a) => a.mod.timing === "per_hit");
    if (hasAttackPortion) {
      // 타수 루프가 바깥, 타겟(진형 번호 1->5) 루프가 안쪽 (방호·무효화·고통감내 순서 일치)
      const orderedEnemyTargets = targets
        .filter((t) => t.alive && t.spec.side !== caster.spec.side)
        .sort((a, b) => a.spec.slot - b.spec.slot);
      const wasAliveMap = new Map<string, boolean>();
      const prevDeathCountMap = new Map<string, number>();
      const targetTriggeredSuperiorityMap = new Map<string, boolean>();
      for (const target of orderedEnemyTargets) {
        hitTargets.push(target);
        wasAliveMap.set(target.spec.unitId, target.alive);
        prevDeathCountMap.set(target.spec.unitId, target.deathCount);
      }

      const painBatch = new Map<string, number>();
      const isSkillFixed = (skill.fixedDamagePerHit ?? 0) > 0 && skill.atkCoeffPerHit === 0 && skill.defCoeffPerHit === 0 && skill.casterMaxHpCoeffPerHit === 0 && skill.targetMaxHpCoeffPerHit === 0;

      for (let h = 0; h < skill.hits; h++) {
        for (const target of orderedEnemyTargets) {
          if (!target.alive) continue;
          const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
          const hitIsMiss = !isSingleTargetSkill && targetHadCamouflage;
          const defSnap = computeUnitCombatSnapshot(target);
          const hookCond = getPreHitConditionalMult(caster, target, skill, orderedEnemyTargets.length);
          const bonus = evalBonusDamage(caster, target, skill, h, units);

          let rawHitDmg = 0;
          let singleMiss = false;
          let baseBd: Omit<
            DamageBreakdown,
            "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "survivalTriggered"
          >;

          if (isSkillFixed) {
            rawHitDmg = Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale);
            // 고정 피해 = 빗나감 불가 (인게임 도움말)
            singleMiss = false;
            baseBd = {
              attackerName: caster.spec.name,
              defenderName: target.spec.name,
              atk: casterSnap.atk,
              def: defSnap.def,
              defIgnorePct: 100,
              atkCoeff: 0,
              hpCoeff: 0,
              critDamage: casterSnap.critDamage,
              resilience: defSnap.resilience,
              cbMult: 1,
              dmgUpMult: 1,
              vulnMult: 1,
              ampMult: 1,
              drMult: 1,
              hitTag: singleMiss ? "MISS" : "NORMAL",
              isPenetrate: hookCond.forcePenetrate,
              rawDamage: rawHitDmg,
            };
          } else {
            const single = computeSingleHitDamage({
              attacker: caster,
              defender: target,
              atkSnap: casterSnap,
              defSnap,
              rng,
              atkCoeff: (skill.atkCoeffPerHit + hookCond.extraAtkCoeff + bonus.extraAtkCoeff) * powerScale,
                  onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                  onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
              defCoeff: (skill.defCoeffPerHit + bonus.extraDefCoeff) * powerScale,
              casterMaxHpCoeff: skill.casterMaxHpCoeffPerHit * powerScale,
              targetMaxHpCoeff: (skill.targetMaxHpCoeffPerHit + bonus.extraTargetMaxHpCoeff) * powerScale,
              targetMaxHpAtkCap: skill.targetMaxHpAtkCap,
              skillDefIgnorePct: skill.ignoreDefensePct + hookCond.extraIgnoreDefPct,
              condMult: hookCond.condMult,
              isPenetrate: hookCond.forcePenetrate,
              isGuaranteedCrit: skill.isGuaranteedCrit,
              isGuaranteedWeak: skill.isGuaranteedWeak,
              weakRolled: actionIsWeak,
              isExecution: skill.isExecution,
              isMiss: hitIsMiss,
              isBasicOrCounter: skill.slot === "basic" || reasonTag === "counter",
              aoeTargetCount: orderedEnemyTargets.length,
            });
            rawHitDmg = single.damage;
            singleMiss = single.isMiss;
            if (!single.isMiss) judgeCounterOnStrike(caster, target, reasonTag);
            if (single.isBlock) emitBlock(target, caster, reasonTag, hookCond.forcePenetrate);
            baseBd = single.breakdown;
          }

          if (singleMiss) {
            missedTargetIds.add(target.spec.unitId);
            const alreadySup = targetTriggeredSuperiorityMap.get(target.spec.unitId);
            if (!isSkillFixed && defSnap.hasSuperiority && casterSnap.atk < defSnap.atk && !alreadySup) {
              targetTriggeredSuperiorityMap.set(target.spec.unitId, true);
              const targetRef = target;
              hookRt.enqueuePostAction(() => {
                if (caster.alive && targetRef.alive) {
                  applySuperiorityGrants(caster, targetRef);
                }
              }, targetRef.spec.unitId, `${targetRef.spec.name} 우위 디버프 부여`);
              effectNotes.push({
                kind: "superiority",
                text: `[${target.spec.name} 우위 발동] ${caster.spec.name}(ATK ${casterSnap.atk.toLocaleString()}) < ${target.spec.name}(ATK ${defSnap.atk.toLocaleString()}) → 빗나감 확정 · 피해 -20% 추가 감소 · 버프해제/디버프 무효 · ${caster.spec.name}에게 방어력 감소 -36% & 빗나감 확률 증가 +60% (2턴)`,
              });
            } else if (!alreadySup && hitIsMiss) {
              targetTriggeredSuperiorityMap.set(target.spec.unitId, true);
              effectNotes.push({
                kind: "blocked",
                text: `[${target.spec.name} 위장 빗나감] 광역 타격 빗나감 (버프해제/디버프 미적용)`,
              });
            }
          } else {
            nonMissedTargetIds.add(target.spec.unitId);
          }

          const fullBreakdown = applyDamageToTargetWithSurvival(
            caster,
            target,
            rawHitDmg,
            hookCond.forcePenetrate,
            skill.executionSpec ? false : skill.isExecution,
            baseBd,
            isSkillFixed,
            painBatch
          );
          if (fullBreakdown) {
            breakdowns.push(fullBreakdown);
            if (fullBreakdown.finalHpLoss > 0 && caster.alive && casterSnap.lifestealPct > 0) {
              const lsHeal = Math.round((fullBreakdown.finalHpLoss * casterSnap.lifestealPct) / 100);
              if (lsHeal > 0) {
                applyHeal(caster, caster, lsHeal, "흡혈");
              }
            }
            if (fullBreakdown.survivalTriggered && fullBreakdown.survivalTriggered !== "사망") {
              effectNotes.push({
                kind: "survival",
                text: `${target.spec.name}: ${fullBreakdown.survivalTriggered} 발동`,
              });
            }
          }

          if (!singleMiss && target.alive && perHitMods.length > 0) {
            applySingleModifierGroup(
              perHitMods.filter((pm) => pm.side === "enemy"),
              [target]
            );
          }
        }
        // 해당 타수의 고통 감내 합산 피해 정산
        flushPainBatch(caster, painBatch);
      }

      // 혼란(confusion): 공격 시전 시 타격 횟수만큼 차감 (남아있는 동안 모든 타격에 적용)
      if (skill.hits > 0 && caster.fifoMods.some((m) => m.stat === "confusion")) {
        const keptConf: FifoModifier[] = [];
        for (const m of caster.fifoMods) {
          if (m.stat === "confusion") {
            m.value -= skill.hits;
            if (m.value > 0) keptConf.push(m);
          } else {
            keptConf.push(m);
          }
        }
        caster.fifoMods = keptConf;
      }

      for (const target of orderedEnemyTargets) {
        // 피격 횟수 카운트 (공격 액션 1회당 +1)
        target.customCounters["attack_actions_taken"] =
          (target.customCounters["attack_actions_taken"] || 0) + 1;
        // 적중(비빗나감)한 대상에게만 버프 해제 / 턴 감소 / 쿨타임 증가 적용
        const targetMissed =
          missedTargetIds.has(target.spec.unitId) && !nonMissedTargetIds.has(target.spec.unitId);
        if (target.alive && !targetMissed) {
          // 진탕(concussion): 2회 타격 이상 공격 적중 시 지속 턴 +1 (최초 적용 턴 초과 불가)
          if (skill.hits >= mp("진탕", "hit_count_1", 2)) {
            for (const m of target.fifoMods) {
              if (m.stat === "concussion") {
                m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + mp("진탕", "duration_turns_1", 1));
              }
            }
          }
          // 폭탄 폭파: 보유 폭탄 즉시 폭파 소모
          if (skill.detonateBombs) {
            const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
            if (bombs.length > 0) {
              target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
              for (const bm of bombs) {
                handleSpecialDebuffEnd(target, bm, "detonate");
              }
            }
          }
          // 즉사 턴 감소: 0 이하 내려가면 즉시 사망
          if (skill.reduceInstantDeathTurns) {
            const keptId: FifoModifier[] = [];
            let triggerDeath = false;
            for (const m of target.fifoMods) {
              if (m.stat === "instant_death") {
                m.turnsRemaining -= 1;
                if (m.turnsRemaining <= 0) {
                  triggerDeath = true;
                  continue;
                }
              }
              keptId.push(m);
            }
            target.fifoMods = keptId;
            if (triggerDeath && target.alive) {
              if (target.authorityAvailable) target.authorityAvailable = false;
              killUnitFromImmortalityLoss(target, "즉사 턴 감소로 즉시 사망", caster);
            }
          }
          if (skill.dispelEnemyBuffCount > 0) {
            const dCnt = dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
            totalDispelled += dCnt;
            if (dCnt > 0) {
              effectNotes.push({
                kind: "dispel",
                text: `${target.spec.name}: 버프 ${dCnt}개 해제`,
              });
            }
          }
          if (skill.reduceEnemyBuffTurns > 0) {
            const exp = reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
            effectNotes.push({
              kind: "dispel",
              text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
            });
          }
          if (skill.increaseEnemyCdSec > 0 && cdUpOk(caster, target, skill)) {
            increaseCooldowns(target, skill.increaseEnemyCdSec);
            effectNotes.push({
              kind: "cd",
              text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
            });
          }
        }

        // 처형 조건 충족 시 즉시 사망 (권능·불사·불굴·축복·보호막·면역 관통, 부활은 영멸 없을 시만 발동)
        if (skill.executionSpec && target.alive && !targetMissed) {
          const ex = skill.executionSpec;
          const execTargets: UnitState[] = [target];
          if (ex.expandToTargetRow) {
            for (const rowMate of getAliveSide(target.spec.side)) {
              if (rowMate.spec.unitId !== target.spec.unitId && rowMate.spec.row === target.spec.row) {
                execTargets.push(rowMate);
              }
            }
          }
          for (const et of execTargets) {
            if (!et.alive) continue;
            const prevEtDeath = prevDeathCountMap.get(et.spec.unitId) ?? et.deathCount;
            const hpLim = Math.floor(et.maxHp * (ex.hpPct / 100));
            const atkLim = Math.floor(casterSnap.atk * (ex.atkCapPct / 100));
            if (et.hp <= hpLim && et.hp <= atkLim) {
              const exRes = applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
              effectNotes.push({
                kind: "survival",
                text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}`,
              });
              if (!et.alive || et.deathCount > prevEtDeath) {
                if (!killedTargets.some((k) => k.spec.unitId === et.spec.unitId)) {
                  killedTargets.push(et);
                }
              }
            }
          }
        }

        // 공격 대상(orderedEnemyTargets)으로 지정된 적이 사망·부활·불사·불굴 발동 시에만 처치(연속 발동) 인정 (링크·방호로 대신 죽은 비타겟은 제외)
        const prevDc = prevDeathCountMap.get(target.spec.unitId) ?? 0;
        if (
          (wasAliveMap.get(target.spec.unitId) && !target.alive) ||
          target.deathCount > prevDc
        ) {
          if (!killedTargets.some((k) => k.spec.unitId === target.spec.unitId)) {
            killedTargets.push(target);
          }
        }
      }
    }

    // 6. Apply compiled after-damage / self / ally modifiers (and non-enemy per_hit buffs)
    const afterMods = skill.appliedModifiers.filter(
      (a) =>
        !(skill.reviveOnKill && a.targetOverride === "dead_allies") &&
        ((a.mod.timing !== "before_damage" && a.mod.timing !== "per_hit") ||
          (a.mod.timing === "per_hit" && (!hasAttackPortion || a.side !== "enemy")))
    );
    if (afterMods.length > 0) {
      applySingleModifierGroup(afterMods);
    }

    const totalDmg = breakdowns.reduce((s, b) => s + b.finalHpLoss + b.shieldAbsorbed, 0);
    const kindLog: BattleEventLog["kind"] =
      reasonTag === "chain"
        ? "chain"
        : reasonTag === "counter"
        ? "counter"
        : skill.slot === "basic"
        ? "basic"
        : "skill";

    const actionVerb =
      overrideLabel ??
      (skill.slot === "basic"
        ? `기본 공격`
        : skill.slot === "awakening"
        ? `[각성] ${skill.name}`
        : `[${skill.name}]`);

    pushLog(
      kindLog,
      actionVerb.startsWith(`${caster.spec.name} `) ? actionVerb : `${caster.spec.name} ${actionVerb}`,
      totalDmg > 0
        ? `${targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
        : targets.length === 0 ? `맞힐 대상 없음 (조건 발동 시점에 살아 있는 대상 없음)` : `${targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
      caster,
      breakdowns,
      effectNotes,
      buildSkillMeta(skill, reasonTag)
    );
    activeEffectNotes = prevEffectNotes;
    activeStackQueue = prevStackQueue;
    endTransfer();
    activeCounterEligibleExtras = prevCounterExtras;
    activeHitTrack = prevHitTrack;

    // 사이에 낀 스택 처리: 동시 발동 패시브(부활/권능/불사/불굴/사망 등)는 1. 속공 내림차순 2. 진형 번호 오름차순으로 처리
    stackQueue.sort((a, b) => {
      const sa = computeUnitCombatSnapshot(a.unit).speed;
      const sb = computeUnitCombatSnapshot(b.unit).speed;
      if (sb !== sa) return sb - sa;
      if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
      return sideOrder.indexOf(a.unit.spec.side) - sideOrder.indexOf(b.unit.spec.side);
    });
    const prevStackSource = activeQueueSource;
    activeQueueSource = "interrupt";
    for (const item of stackQueue) {
      item.run();
    }
    activeQueueSource = prevStackSource;

    // Hero post-skill hooks (kill CD reset, 관우/루시 해제 후 지속회복, 밀리아 고정피해, 윤건 70% 연속 발동 등)
    onSkillResolvedHeroHook(hookRt, caster, skill, hitTargets, killedTargets, totalDispelled);

    // Interrupt & Post-action reactions (CC해제 -> unshift, 카운터/여포패시브/반격 -> push)
    const isActiveSkillCast =
      skill.slot === "skill1" || skill.slot === "skill2" || skill.slot === "awakening";
    // 완전한 공격 규칙 (사용자 2026-12-05): 조건 발동·스킬 호출(passive) = 적중 카운터 X (피격 판정은 그대로)
      emitHitAction(caster, skill, reasonTag, hitTargets, hitTrack);
    // 발동 카운터(self_action)는 선언 순간에 보냄 (declareAttack)
    watch?.emit({ type: "hp_check" });
    if (reasonTag !== "passive") {
      onPostActionInterruptHooks(hookRt, caster, isActiveSkillCast, hitTargets);
    }
    drainMacroEnd(exMacroEnd);
    while (exSkillEnd.length) exSkillEnd.shift()!();
    currentMacroEnd = prevMacroEnd;
    currentSkillEnd = prevSkillEnd;

    // 반격 판정은 적중 순간 (judgeCounterOnStrike, 사용자 2026-12-07)
  };

  /**
   * 로그 구조 (사용자와 정함 2026-12-06): 자기 차례 = [턴 시작] → [행동] → [턴 종료].
   * 엄호·반격·협공·연속 발동·조건 발동·막기 반응 = [추가 행동: 종류] (턴 시작·종료 없음),
   * 그 안에서 찍히는 로그는 깊이만큼 '↳' 를 붙여 부모 아래로 들여 쓴다. 표시만, 동작은 같음
   */
  const executeSkill = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction",
    overrideLabel?: string,
    powerScale = 1.0,
    forcedSingleTarget?: UnitState
  ) => {
    if (reasonTag) opRanAction = true;
    if (!reasonTag || !caster.alive) {
      executeSkillBody(caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
      return;
    }
    const kindName =
      reasonTag === "chain"
        ? "연속 발동"
        : reasonTag === "passive"
          ? "조건 발동"
          : reasonTag === "reaction"
            ? "막기 반응"
            : overrideLabel === "엄호" || overrideLabel === "협공" || overrideLabel === "반격"
              ? overrideLabel
              : "반격";
    // 피해 없는 패시브 효과(표식·버프 부여 등)는 행동이 아니므로 '패시브 효과' 로 표시
    const effectOnly = reasonTag === "passive" && skill.slot === "passive" && !(skill.hits > 0);
    pushLog(
      "declare",
      effectOnly ? `[패시브 효과] ${caster.spec.name}` : `[추가 행동: ${kindName}] ${caster.spec.name}`,
      `[${skill.name}] · 자기 차례 아님 (턴 시작·종료 없음)`,
      caster
    );
    logExtraDepth += 1;
    try {
      executeSkillBody(caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
    } finally {
      logExtraDepth -= 1;
    }
  };

  const triggerFreeSkill = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reason: "chain" | "counter" | "passive" | "reaction",
    label: string,
    powerScale = 1.0,
    forcedTarget?: UnitState
  ) => {
    if (!caster.alive) return;
    executeSkill(caster, skill, reason, label, powerScale, forcedTarget);
  };

  const hookRt: HookRuntime = {
    applyEffectGrants,
    applyStatusMod,
    units,
    rng,
    turn,
    elapsedSec,
    addFifoMod,
    addPermMod,
    applyHeal,
    applyShield,
    applyDirectFixedDamage,
    reduceCooldowns,
    increaseCooldowns,
    // 패시브·스킬 op 의 각성 게이지 증감 = 자원 → 발동 순간 적재에 등록 (opClass.ts, 사용자 2026-12-07)
    gainAwakening: (target: UnitState, amount: number, label?: string) => queueEffectGaugeChange(target, amount, label ?? "효과"),
    cleanseCC,
    triggerFreeSkill,
    enqueueInterrupt: (fn, ownerUnitId, label) => {
      pushInterruptOp(fn, ownerUnitId, label);
    },
    enqueuePostAction: (fn, ownerUnitId, label) => {
      pushEnqueueOp(fn, ownerUnitId, label);
    },
    pushActionIrq: (tier, fn, ownerUnitId, label) => {
      const u = ownerUnitId ? units.find((x) => x.spec.unitId === ownerUnitId) : undefined;
      pushActionIrq(tier, fn, u, label ?? "반응");
    },
    pushLog: (kind, title, detail, actor) => pushLog(kind, title, detail, actor),
    addEffectNote: (kind, text) => {
      activeEffectNotes?.push({ kind, text });
    },
  };
  watch = createWatchTable({
    ...hookRt,
    getTurn: () => turn,
    getPhase: () => phaseSeq,
    dispelAllyDebuffs,
    runAtTiming,
  });

  // =========================================================
  // STAGE 0: Game Start Passives -> Starting Turn Buffs -> First Turn Coin
  // =========================================================
  const allySpeed = params.allyTeam.totalSpeed;
  const enemySpeed = params.enemyTeam.totalSpeed;
  let firstSkillSide: SimSide;
  if (allySpeed > enemySpeed) firstSkillSide = "ally";
  else if (enemySpeed > allySpeed) firstSkillSide = "enemy";
  else firstSkillSide = rng.chance(50) ? "ally" : "enemy";

  const secondSkillSide: SimSide = firstSkillSide === "ally" ? "enemy" : "ally";
  const sideOrder: SimSide[] =
    tuning.sameSlotOrder === "first_turn_team"
      ? [firstSkillSide, secondSkillSide]
      : ["ally", "enemy"];

  // 전투 시작 [상시] 패시브 적용 순서는 진형 슬롯 오름차순 -> sideOrder
  // 사용자 규칙: 개전 때 속공이 높은 편이 진형 순서대로 버프 → 낮은 편 버프 → 모두 끝나면 서로 개전 디버프
  const initUnitsSorted = [...units].sort((a, b) => {
    const so = sideOrder.indexOf(a.spec.side) - sideOrder.indexOf(b.spec.side);
    if (so !== 0) return so;
    return a.spec.slot - b.spec.slot;
  });

  // 0-A. Permanent passives / pet cheers / team auras (1 -> 5)
  const applyTeamPetAndAuras = (team: CompiledTeamSpec) => {
    const teamUnits = units.filter((u) => u.spec.side === team.side);
    const foeUnits = units.filter((u) => u.spec.side !== team.side);
    const fLabel = team.formationLabel.split(" (")[0] || "진형";
    const fBonus = FORMATION_TABLE[team.formation];
    for (const u of teamUnits) {
      addPermMod(u, {
        key: `formation_${team.formation}_${u.spec.row}`,
        groupKey: `formation_${u.spec.row}`,
        label:
          u.spec.row === "front"
            ? `진형 버프 (전열 · 방어 +${fBonus.frontDefPct}%)`
            : `진형 버프 (후열 · 공 +${fBonus.backAtkPct}%)`,
        kind: "buff",
        stat: "formation_display",
        value: 1,
      });
    }
    for (const pm of team.petCheerMods) {
      if (pm.turns > 0 && pm.turns < 99) continue; // 턴제 펫 버프는 0-B에서 영웅보다 먼저 적재
      for (const u of teamUnits) {
        addPermMod(u, {
          key: `pet_${team.petName}_${pm.key}`,
          groupKey: `pet_${pm.stat}`,
          label: `${team.petName} 응원`,
          kind: "buff",
          stat: pm.stat,
          value: pm.value,
        });
      }
    }
    for (const pm of team.petEnemyMods) {
      if (pm.turns > 0 && pm.turns < 99) continue;
      for (const e of foeUnits) {
        addPermMod(e, {
          key: `pet_${team.petName}_${pm.key}`,
          groupKey: `pet_enemy_${pm.stat}`,
          label: `${team.petName} 약화`,
          kind: "debuff",
          stat: pm.stat,
          value: pm.value,
        });
      }
    }
  };
  applyTeamPetAndAuras(params.allyTeam);
  applyTeamPetAndAuras(params.enemyTeam);

  // 전투 시작 시 펫의 턴제 버프/디버프는 영웅들의 시작 패시브보다 먼저 턴제 칸에 적용
  const applyPetTurnBasedStartMods = (team: CompiledTeamSpec) => {
    const teamUnits = units.filter((u) => u.spec.side === team.side);
    const foeUnits = units.filter((u) => u.spec.side !== team.side);
    for (const pm of team.petCheerMods) {
      if (!(pm.turns > 0 && pm.turns < 99)) continue;
      for (const u of teamUnits) {
        addFifoMod(u, `pet_${team.side}`, pm);
      }
    }
    for (const pm of team.petEnemyMods) {
      if (!(pm.turns > 0 && pm.turns < 99)) continue;
      for (const e of foeUnits) {
        addFifoMod(e, `pet_${team.side}`, pm);
      }
    }
  };
  // =========================================================
  // 전투 시작 페이즈: [상시] 패시브(Pre) -> 전투 시작 시 패시브·펫 응원(Enqueue) (턴 소모 없음)
  // =========================================================
  pushLog(
    "init",
    "전투 시작",
    `아군 속공 ${allySpeed} vs 적군 속공 ${enemySpeed} -> 선공: ${firstSkillSide === "ally" ? "아군" : "적군"}`
  );

  const initQueueOps: BattleQueueOp[] = [
    {
      source: "stage0",
      label: "전투 시작 · [상시] 패시브 & 팀 오라 적재 (Pre)",
      run: () => {
        applyPetTurnBasedStartMods(params.allyTeam);
        applyPetTurnBasedStartMods(params.enemyTeam);
        // 편성 조건(예: 공격형 3명 이상 편성 시)이 붙은 상시 패시브·오라: 개전 시 같은 편 형 수로 판정 (역할 지원 보너스 포함)
        const roleOkAtStart = (u: UnitState, req?: { role: string; minCount: number }) => {
          if (!req) return true;
          const allies = units.filter((x) => x.spec.side === u.spec.side);
          const raw = allies.filter((a) => a.spec.role.includes(req.role)).length;
          const sup = allies.some((a) => a.spec.hasRoleSupportBonus) && raw >= (allies.length <= 3 ? 2 : 3) ? 1 : 0;
          return raw + sup >= req.minCount;
        };
        for (const u of initUnitsSorted) {
          for (const pm of u.spec.passivePermanentMods) {
            if (pm.requireAllyRole && !roleOkAtStart(u, pm.requireAllyRole)) {
              u.permanentMods = u.permanentMods.filter((m) => m.key !== pm.key);
            }
          }
          const nReq = u.spec.survival.nullifyRequireAllyRole;
          if (nReq && !roleOkAtStart(u, nReq)) u.nullifyHitsRemaining = 0;
          // 편성 조건 축복 (여포): 형 수가 맞으면 축복 상한 (반지 축복이 더 낮으면 그 값)
          const bc = u.spec.survival.blessingConditional;
          if (bc && roleOkAtStart(u, bc.requireAllyRole)) {
            const capPct = Math.round(Math.min(u.spec.survival.blessingRatio ?? 1, bc.ratio) * 100);
            addPermMod(u, { key: "survival_blessing", groupKey: "passive_blessing", label: `축복 (피해 상한 ${capPct}%)`, kind: "buff", stat: "blessing_cap_pct", value: capPct });
          }
        }
        for (const u of initUnitsSorted) {
          for (const aura of u.spec.passiveTeamAuras) {
            if (aura.mod.requireAllyRole && !roleOkAtStart(u, aura.mod.requireAllyRole)) continue;
            const topAtk =
              aura.target === "allies_highest_atk"
                ? units
                    .filter((x) => x.spec.side === u.spec.side && (aura.includeSelf || x !== u))
                    .map((x) => ({ x, atk: computeUnitCombatSnapshot(x).atk }))
                    .sort((a, b) => b.atk - a.atk)
                    .slice(0, Math.max(1, aura.topCount ?? 1))
                    .map((e) => e.x)
                : null;
            const targets = units.filter((x) => {
              if (topAtk) return topAtk.includes(x);
              if (aura.target === "all_allies") {
                if (x.spec.side !== u.spec.side) return false;
                // '아군(자신, 방어형, 지원형)': 그 형 아군 + 자신
                if (aura.allyRoles?.length) return (aura.includeSelf && x === u) || aura.allyRoles.some((r) => x.spec.role.includes(r));
                return true;
              }
              if (aura.target === "allies_front") return x.spec.side === u.spec.side && x.spec.row === "front";
              if (aura.target === "allies_back") return x.spec.side === u.spec.side && x.spec.row === "back";
              if (aura.target === "enemies_atk_mag") {
                return x.spec.side !== u.spec.side && (x.spec.role.includes("공격") || x.spec.role.includes("마법"));
              }
              if (aura.target === "enemies_def_sup_uni") {
                return (
                  x.spec.side !== u.spec.side &&
                  (x.spec.role.includes("방어") || x.spec.role.includes("지원") || x.spec.role.includes("만능"))
                );
              }
              return x.spec.side !== u.spec.side;
            });
            for (const t of targets) {
              addPermMod(t, {
                key: `${u.spec.heroId}_aura_${aura.mod.key}`,
                groupKey: `aura_${aura.mod.stat}`,
                label: `${u.spec.name} ${aura.mod.label}`,
                kind: aura.mod.kind === "debuff" ? "debuff" : "buff",
                stat: aura.mod.stat,
                value: aura.mod.value,
              });
            }
          }
          onBattleStartHeroHook(hookRt, u);
        }
        // Record battle-start effective role counts per side (for e.g. 라드그리드 5공격형 조건)
        for (const side of ["ally", "enemy"] as const) {
          const sideUnits = units.filter((x) => x.spec.side === side);
          // 아군 역할 지원(하연·클레미스): 같은 형이 5인 3명·3인 2명 이상이면 1명 더 (상세 원문)
          const hasSupport = sideUnits.some((x) => x.spec.hasRoleSupportBonus);
          for (const role of ["공격", "마법", "방어", "지원", "만능"]) {
            const raw = sideUnits.filter((x) => x.spec.role.includes(role)).length;
            const cnt = raw + (hasSupport && raw >= (sideUnits.length <= 3 ? 2 : 3) ? 1 : 0);
            for (const u of sideUnits) {
              u.customCounters[`start_role_${role}`] = cnt;
            }
          }
          // Filter out Macro-Ops whose battle-start ally role condition is not met
          for (const u of sideUnits) {
            const filterSkillMacroCond = (sk: CompiledSkillSpec | null | undefined) => {
              if (!sk?.microOps || sk.microOps.length === 0) return;
              sk.microOps = sk.microOps.filter((op) => {
                const cond = op.macroCondition;
                if (!cond || cond.type !== "ally_role_min" || !cond.role) return true;
                const roles = cond.roles?.length ? cond.roles : [cond.role];
                return roles.every((r) => (u.customCounters[`start_role_${r.replace(/형$/, "")}`] ?? 0) >= (cond.minCount ?? 3));
              });
            };
            filterSkillMacroCond(u.spec.basicSkill);
            filterSkillMacroCond(u.spec.counterSkill);
            filterSkillMacroCond(u.spec.awakeningSkill);
            filterSkillMacroCond(u.spec.passiveSkill);
            for (const act of u.spec.activeSkills) filterSkillMacroCond(act);
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 전투 시작 시 패시브 적재 (Enqueue)",
      run: () => {
        // 전투 시작 시 영웅 고유 효과 op (독 축적 3중첩 등): 감시표가 실행
        watch?.emit({ type: "battle_start" });
        // 방호 대상 배정 (패시브 '방호 [상시]', 사용자 규칙): 진형 번호 앞 방호자부터, 이미 방호받는 대상 제외, 자신 제외
        for (const g of [...units].filter((u) => u.spec.guard).sort((a, b) => a.spec.slot - b.spec.slot)) {
          const gs = g.spec.guard!;
          let pool = units.filter(
            (a) =>
              a.alive &&
              a.spec.side === g.spec.side &&
              a !== g &&
              (gs.row === "any" || a.spec.row === gs.row) &&
              (!gs.role || a.spec.role.includes(gs.role)) &&
              !a.permanentMods.some((m) => m.stat === "guard_protected")
          );
          pool.sort((a, b) => a.spec.slot - b.spec.slot);
          if (gs.random) {
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(rng.next() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
          }
          pool = pool.slice(0, gs.count);
          if (gs.condRole) pool = pool.filter((a) => a.spec.role.includes(gs.condRole!));
          for (const a of pool) {
            a.customCounters["guarded_by_slot"] = g.spec.slot;
            a.fifoMods = a.fifoMods.filter((m) => m.stat !== "link");
            addPermMod(a, { key: `${g.spec.heroId}_guard`, groupKey: "passive_guard", label: `${g.spec.name} 방호`, kind: "buff", stat: "guard_protected", value: 1 });
          }
          if (pool.length) pushLog("passive_proc", `${g.spec.name} 방호`, pool.map((a) => a.spec.name).join(", "), g);
        }
        for (const u of initUnitsSorted) {
          const s = u.spec.survival;
          if (u.spec.hasRoleSupportBonus && !u.permanentMods.some((m) => m.stat === "role_support")) {
            addPermMod(u, { key: "role_support", groupKey: "passive_role_support", label: "아군 역할 지원", kind: "buff", stat: "role_support", value: 1 });
          }
          if (s.painEndurance && !u.permanentMods.some((m) => m.stat === "pain_endurance")) {
            addPermMod(u, { key: "survival_pain_endurance", groupKey: "passive_pain_endurance", label: "고통 감내", kind: "buff", stat: "pain_endurance", value: 1 });
          }
          if (s.blessingRatio && !u.permanentMods.some((m) => m.stat === "blessing_cap_pct")) {
            const capPct = Math.round(s.blessingRatio * 100);
            addPermMod(u, {
              key: "survival_blessing",
              groupKey: "passive_blessing",
              label: `축복 (피해 상한 ${capPct}%)`,
              kind: "buff",
              stat: "blessing_cap_pct",
              value: capPct,
            });
          }
          if (s.startingShieldRatio) {
            const snap = computeUnitCombatSnapshot(u);
            const val = computeShieldValue({
              casterSnap: snap,
              casterMaxHp: u.maxHp,
              basis:
                s.startingShieldRatio.basis === "max_hp"
                  ? "caster_max_hp"
                  : s.startingShieldRatio.basis === "def"
                  ? "caster_def"
                  : "caster_atk",
              coeff: s.startingShieldRatio.coeff,
            });
            applyShield(u, val, s.startingShieldRatio.turns, u.spec.unitId, "개시 보호막");
          }
          if (s.startingCamouflageTurns && s.startingCamouflageTurns > 0) {
            addFifoMod(u, u.spec.unitId, {
              key: "starting_camouflage",
              label: "위장",
              kind: "buff",
              stat: "camouflage",
              value: 1,
              turns: s.startingCamouflageTurns,
              baseChance: 100,
            });
          }
          if (s.startingAllImmunityTurns && s.startingAllImmunityTurns > 0) {
            addFifoMod(u, u.spec.unitId, {
              key: "starting_all_immunity",
              label: "모든 피해 면역",
              kind: "buff",
              stat: "all_immunity",
              value: 1,
              turns: s.startingAllImmunityTurns,
              baseChance: 100,
              undispellable: Boolean(s.startingAllImmunityUndispellable),
            });
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 개전 디버프 (강자 주시·전뢰의 표식)",
      run: () => {
        // 개전 버프가 모두 끝난 뒤: 그 시점 공격력이 가장 높은 적 1명에게 표식 [상시]·해제 불가, 전투 동안 고정
        for (const u of initUnitsSorted) {
          const fm = u.spec.focusMark;
          if (!fm || !u.alive) continue;
          if (fm.requireAllyRole && (u.customCounters[`start_role_${fm.requireAllyRole.role}`] || 0) < fm.requireAllyRole.minCount) continue;
          const foes = units.filter((x) => x.alive && x.spec.side !== u.spec.side);
          if (foes.length === 0) continue;
          const t = [...foes].sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk)[0];
          focusMarkTarget.set(u.spec.unitId, t);
          addPermMod(t, {
            key: `${u.spec.heroId}_focus_mark`,
            groupKey: `focus_mark_${u.spec.unitId}`,
            label: fm.name,
            kind: "debuff",
            stat: "focus_mark",
            value: 1,
          });
          for (const st of fm.stats) {
            addPermMod(t, {
              key: `${u.spec.heroId}_focus_mark_${st.stat}`,
              groupKey: `focus_mark_${st.stat}`,
              label: `${fm.name} ${st.label}`,
              kind: "debuff",
              stat: st.stat,
              value: st.value,
            });
          }
          pushLog("passive_proc", `${u.spec.name} ${fm.name}`, t.spec.name, u);
        }
      },
    },
  ];
  runSingleTurnQueue(initQueueOps);

  // =========================================================
  // Skill picker: Reservation FIFO (auto-cancel uncastable) -> AI Fallback
  // =========================================================
  const teamAwakeningLockSkillTurns: Record<SimSide, number> = { ally: 0, enemy: 0 };

  const pickSkillForSide = (side: SimSide): { caster: UnitState; skill: CompiledSkillSpec } | null => {
    syncTransforms();
    const queue = pendingReserved[side];

    // 1. Scan pending reserved queue from front
    while (queue.length > 0) {
      const nextSkillId = queue[0];
      let owner: UnitState | undefined;
      let skill: CompiledSkillSpec | undefined;

      for (const u of units) {
        if (u.spec.side !== side) continue;
        const found =
          u.spec.awakeningSkill?.skillId === nextSkillId
            ? u.spec.awakeningSkill
            : u.spec.activeSkills.find((s) => s.skillId === nextSkillId);
        if (found) {
          owner = u;
          skill = found;
          break;
        }
      }

      if (!owner || !skill || !owner.alive) {
        // Owner dead -> discard reservation
        queue.shift();
        continue;
      }

      if (isUnitCrowdControlled(owner)) {
        queue.shift();
        pushLog(
          "reserve_cancel",
          `${owner.spec.name} 예약 취소`,
          `[${skill.name}] 행동불가 상태로 예약 해제`,
          owner
        );
        continue;
      }

      if (skill.slot !== "awakening" && (owner.cooldowns[skill.skillId] ?? 0) > 0.01) {
        // 예약 스킬이 쿨타임 중이면 다른 스킬을 대신 사용하지 않고 해당 스킬 턴을 넘김
        return null;
      }

      if (skill.slot === "awakening" && teamAwakeningLockSkillTurns[side] > 0) {
        return null;
      }

      const check = canCastSkill(owner, skill, units, tuning, true);
      if (check.ok) {
        queue.shift();
        return { caster: owner, skill };
      } else {
        // 발동 조건 불충족 시 예약 자동 해제
        queue.shift();
        pushLog(
          "reserve_cancel",
          `${owner.spec.name} 예약 자동 해제`,
          `[${skill.name}] 발동 불가 (${check.failReason}) -> 다음 스킬로 전환`,
          owner
        );
      }
    }

    // 2. AI Priority Fallback
    const candidates: Array<{ caster: UnitState; skill: CompiledSkillSpec; tier: number }> = [];
    for (const u of units) {
      if (u.spec.side !== side || !u.alive || isUnitCrowdControlled(u)) continue;

      if (
        teamAwakeningLockSkillTurns[side] <= 0 &&
        u.spec.awakeningSkill &&
        canCastSkill(u, u.spec.awakeningSkill, units, tuning).ok
      ) {
        candidates.push({ caster: u, skill: u.spec.awakeningSkill, tier: 1 });
      }
      for (const sk of u.spec.activeSkills) {
        if (!canCastSkill(u, sk, units, tuning).ok) continue;
        // 자동 스킬 우선순위 (사용자 2026-12-06, 인게임 도움말): 예약 > 각성기 > 부활(사망 아군 있을 때) > 회복(HP 70% 이하 아군 있을 때) > 무작위.
        // 해제 스킬은 따로 우선하지 않음 (전엔 회복·부활·해제를 항상 먼저 골랐음)
        const isRevive = (sk.reviveHpRatio ?? 0) > 0 || sk.castPrecondition === "ally_revivable";
        const healNeeded =
          (sk.isImmediateHeal || sk.castPrecondition === "ally_hp_lte_75") &&
          units.some((a) => a.alive && a.spec.side === side && a.hp / Math.max(1, a.maxHp) <= tuning.healThresholdRatio);
        const revNeeded = isRevive && units.some((a) => !a.alive && a.spec.side === side);
        candidates.push({ caster: u, skill: sk, tier: revNeeded ? 2 : healNeeded ? 3 : 4 });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.tier - b.tier);
    const bestTier = candidates[0].tier;
    const tierPool = candidates.filter((c) => c.tier === bestTier);
    const picked = tierPool[rng.int(tierPool.length)];
    return { caster: picked.caster, skill: picked.skill };
  };

  const elapseCooldowns = (dtSec: number) => {
    elapsedSec += dtSec;
    hookRt.elapsedSec = elapsedSec;
    for (const u of units) {
      // 교체로 숨은 스킬 칸도 쿨타임은 계속 흐른다
      for (const id of Object.keys(u.cooldowns)) {
        if (u.cooldowns[id] > 0) u.cooldowns[id] = Math.max(0, u.cooldowns[id] - dtSec);
      }
    }
  };

  elapseHook = elapseCooldowns;

  const runPersonalTurn = (actor: UnitState) => {
    if (!actor.alive) return;
    syncTransforms();
    pushLog(
      "turn_start",
      `[턴 시작] ${actor.spec.name} 기본 공격 차례`,
      `${actor.spec.name} 자기 차례 시작 → 지속 회복·고통 감내·지속 피해 정산 → [행동] → [턴 종료]`,
      actor
    );

    const stage0Ops: BattleQueueOp[] = [];
    let ccSkipped = false;
    let turnEndDue = false;

    // 1. Stage 0: 지속 회복(HoT) -> 고통 감내 -> DoT (버프 쌓인 순서대로 개별 op 적재; 도트 사망 시 후속 op 자동 클리어)
    for (const mod of [...actor.fifoMods]) {
      if (mod.kind === "hot" && mod.stat === "continuous_heal") {
        stage0Ops.push({
          source: "stage0",
          label: `${mod.label} 회복`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            const caster = units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? actor;
            const cSnap = computeUnitCombatSnapshot(caster);
            const aSnap = computeUnitCombatSnapshot(actor);
            const healAmt = computeHealValue({
              casterSnap: cSnap,
              casterMaxHp: caster.maxHp,
              targetMaxHp: actor.maxHp,
              targetSnap: aSnap,
              basis: "caster_max_hp",
              coeff: mod.value / 100,
            });
            applyHeal(caster, actor, healAmt, mod.label);
          },
        });
      } else if (mod.stat === "pain_endurance_tick") {
        stage0Ops.push({
          source: "stage0",
          label: `고통 감내 분할 피해`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            applyDirectSingleHpDamage(actor, actor, mod.value, true, false);
            pushLog(
              "dot",
              `${actor.spec.name} 고통 감내 분할 피해`,
              `${mod.value.toLocaleString()} 분할 피해 (${mod.turnsRemaining}턴 남음)`,
              actor
            );
          },
        });
      } else if (mod.kind === "dot") {
        stage0Ops.push({
          source: "stage0",
          label: `${mod.label} 지속 피해`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            const caster = units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? actor;
            const cSnap = statusSrcSnap(caster);
            const aSnap = computeUnitCombatSnapshot(actor);
            const bleedCnt = actor.fifoMods.filter(
              (m) => m.stat === "bleed" || m.stat === "split_bleed"
            ).length;
            const rawTickDmg = computeDotTick({
              casterSnapAtk: cSnap.atk,
              casterMaxHp: caster.maxHp,
              casterDefIgnorePct: cSnap.defIgnorePct,
              casterDmgUpPct: cSnap.dmgUpPct,
              target: actor,
              targetSnap: aSnap,
              dotBasis: mod.dotBasis ?? "atk_pct",
              coeff: (mod.value * Math.max(1, mod.stacks)) / 100,
              attackType: mod.dotAttackType ?? caster.spec.attackType,
              dotStat: mod.stat,
              bleedCount: bleedCnt,
            });
            const tickDmg = mod.dotBasis === "target_current_hp_pct" ? rawTickDmg : Math.max(0, Math.floor(rawTickDmg * (mod.dotDmgMult ?? 1)));
            pushLog(
              "dot",
              `${actor.spec.name} ${mod.label} 피해`,
              `${tickDmg.toLocaleString()} 지속 피해 (${mod.stacks}중첩)`,
              actor
            );
            // 피해 면역은 관통만 뚫는다: 출혈(관통 피해)만 관통, 화상·홍염·중독·즉사 등은 면역에 막힘 (사용자 규칙 2026-12-05)
            const dotPenetrate = mod.stat === "bleed" || mod.stat === "split_bleed";
            applyDirectSingleHpDamage(caster, actor, tickDmg, dotPenetrate, false);
            if (actor.alive && actor.fifoMods.some((m) => m.stat === "crystal")) {
              decrementCrystalCounters(actor, 1);
            }
            if (actor.alive && actor.fifoMods.some((m) => m.stat === "debt")) decrementDebtCounters(actor);
          },
        });
      }
    }

    // 로그 표시: 지속 회복·고통 감내·지속 피해 정산 줄에 [턴 시작] 머리말 (그 안에서 생긴 사망 등도 같이)
    for (const op of stage0Ops) {
      const inner = op.run;
      op.run = () => {
        const prev = logPhasePrefix;
        logPhasePrefix = "[턴 시작]";
        try {
          inner();
        } finally {
          logPhasePrefix = prev;
        }
      };
    }

    // 2. Stage 0: 평타 선언 op (행동불가 시 스킵 + 1턴 감소 atomic / 가능 시 윤건 무효화 등 선언 인터럽트 삽입)
    const basicActionStart = stage0Ops.length; // 여기부터(선언 + 기본 공격 op) 한 행동. 지속 피해·회복 틱은 각자 한 행동
    stage0Ops.push({
      source: "stage0",
      label: `${actor.spec.name} 평타 선언`,
      ownerUnitId: actor.spec.unitId,
      run: () => {
        if (!actor.alive) return;
        if (isUnitCrowdControlled(actor)) {
          const ccs = actor.fifoMods
            .filter((m) => m.kind === "cc")
            .map((m) => m.label)
            // 같은 행동 제어가 여러 개면 '감전, 감전' 대신 '감전 ×2'
            .reduce((acc: string[], l, _i, all) => (acc.some((x) => x === l || x.startsWith(`${l} ×`)) ? acc : [...acc, all.filter((y) => y === l).length > 1 ? `${l} ×${all.filter((y) => y === l).length}` : l]), [])
            .join(", ");
          cancelReservedIfCCed();
          elapseCooldowns(tuning.dtCcSkipSec ?? 1.0);
          ccSkipped = true;
          pushLog("cc_skip", `[행동] ${actor.spec.name} 행동 불가`, `${ccs} 상태로 기본 공격 건너뜀`, actor);
          // 기절 등으로 건너뛰어도 평타 턴은 강제로 진행 → 턴 종료(+15·턴 감소)는 그대로 (사용자 2026-12-07)
          turnEndDue = true;
        } else {
          pushLog("declare", `[행동] ${actor.spec.name} 기본 공격 선언`, `선언 → 공격 (선언 때 효과가 있으면 이 줄과 피해 사이에 찍힘)`, actor);
          declareAttack(actor, true, false);
          const nd = actor.spec.nullifyOnDeclare;
          if (nd && nd.basic > 0 && declareRoleOk(actor)) {
            hookRt.enqueueInterrupt(() => {
              if (!actor.alive) return;
              actor.nullifyHitsRemaining = Math.min(nd.max, actor.nullifyHitsRemaining + nd.basic);
              pushLog(
                "pre_passive",
                `${actor.spec.name} 피해 무효화 증가`,
                `기본 공격 선언 → 피해 무효화 +${nd.basic} (${actor.nullifyHitsRemaining}/${nd.max})`,
                actor
              );
            }, actor.spec.unitId, `${actor.spec.name} 피해 무효화 +${nd.basic}`);
          }
        }
      },
    });

    // 3. Stage 0: 평타 micro-ops + 마지막 op에 1턴 감소·만료 atomic 결합
    const finishPersonalTurnTick = () => {
      if (!actor.alive) return;

      if (actor.awakeningPassiveActive && actor.spec.awakeningSkill) {
        // 원문 '[각성 게이지 감소] : N' (아리스 25, 인게임 정보 화면 2026-12-06), 없으면 각성 게이지의 33%
        const decay = actor.spec.awakeningSkill.awakeningPassiveDecay ?? Math.floor(actor.spec.awakeningSkill.awakeningCost * 0.33);
        actor.awakeningGauge = Math.max(0, actor.awakeningGauge - decay);
        if (actor.awakeningGauge <= 0) {
          actor.awakeningPassiveActive = false;
          actor.awakeningUsed = true;
          const removed = removeAwakeningPassiveMods(actor);
          pushLog(
            "skill",
            `${actor.spec.name} 각성 패시브 종료`,
            `게이지 소진으로 [${actor.spec.awakeningSkill.name}] 비활성화${removed ? ` · [상시] 효과 해제: ${removed}` : ""}`,
            actor
          );
        }
      }

      // 후단 처리 큐 선두: 턴제 버프 및 디버프 1턴씩 감소 (0이 된 즉사/불사 등은 끼어들기로 사망 처리)
      const prevModCount = actor.fifoMods.length;
      const nextMods: FifoModifier[] = [];
      const expiredMods: FifoModifier[] = [];
      let immortalityExpired = false;
      for (const m of actor.fifoMods) {
        m.turnsRemaining -= 1;
        if (m.turnsRemaining <= 0) {
          if (m.stat === "shield") actor.shield = 0;
          if (m.stat === "immortality") immortalityExpired = true;
          expiredMods.push(m);
          onFifoModifierExpired(hookRt, actor, m, "natural_tick");
        } else {
          nextMods.push(m);
        }
      }
      actor.fifoMods = nextMods;
      if (actor.alive) {
        const expNames = expiredMods.map((em) => em.label).slice(0, 4).join(", ");
        pushLog(
          "turn_tick",
          `[턴 종료] ${actor.spec.name} 턴제 효과 1턴 감소`,
          prevModCount > 0
            ? `턴제 효과 ${prevModCount}개 1턴 차감${expiredMods.length > 0 ? ` · 만료 ${expiredMods.length}개 (${expNames}${expiredMods.length > 4 ? " 외" : ""})` : " · 만료 없음"}`
            : "적용 중인 턴제 효과 없음",
          actor
        );
      }
      const pushPostInterrupt = (fn: () => void, label: string) => {
        pushInterruptOp(fn, actor.spec.unitId, label);
      };
      for (const em of expiredMods) {
        if (em.stat === "instant_death") {
          pushPostInterrupt(() => {
            if (actor.alive) handleSpecialDebuffEnd(actor, em, "natural_tick");
          }, `${actor.spec.name} 즉사 만료 사망`);
        } else {
          handleSpecialDebuffEnd(actor, em, "natural_tick");
        }
      }
      syncUnitMaxHp(actor);
      syncUnitImmortalityAndImmunity(actor);
      if (immortalityExpired && actor.immortalityTurnsRemaining <= 0 && actor.alive) {
        pushPostInterrupt(() => {
          if (actor.alive) killUnitFromImmortalityLoss(actor, "불사 지속 턴 종료로 사망", null, true);
        }, `${actor.spec.name} 불사 만료 사망`);
      }
    };

    stage0Ops.push(
      ...buildSkillMicroOps(actor, actor.spec.basicSkill, {
        shouldSkip: () => ccSkipped,
        onAfterComplete: () => {
          elapseCooldowns(tuning.dtBasicSec);
          turnEndDue = true;
        },
      })
    );

    // 턴 진입 로그에 Stage 0 사전 적재 큐 스냅샷 기록
    if (captureSnapshots && logs.length > 0) {
      const turnLog = logs[logs.length - 1];
      if (turnLog.kind === "turn_start") {
        turnLog.queueTrace = {
          remainingOps: stage0Ops.map((q) => ({ label: q.label ?? q.source, source: q.source })),
        };
      }
    }

    const basicActionId = ++actionSeq;
    for (let i = basicActionStart; i < stage0Ops.length; i++) stage0Ops[i].actionId = basicActionId;
    // 평타 턴 = 행동 + 그로 적재된 것(추가타·반격·자원 변화 등) 전부 → 턴 종료 (사용자 2026-12-07).
    // 스킬·평타는 턴 종류만 다르고 같은 구조, 평타 턴만 턴 시작·종료가 있음
    runSingleTurnQueue(stage0Ops);
    runSingleTurnQueue([
      {
        source: "stage0",
        label: `${actor.spec.name} 턴 종료`,
        run: () => {
          if (!turnEndDue) return;
          // 기본 공격(평타 턴) 각성 게이지 +15 = 턴 종료 때 (아리스 포함, 기절로 건너뛴 평타 턴도)
          gainAwakening(actor, tuning.basicGaugeGain, true);
          finishPersonalTurnTick();
        },
      },
    ]);
  };

  // =========================================================
  // MAIN LOOP: Skill -> Basic -> Basic (Speed Round-Robin)
  // =========================================================
  let nextSkillSide: SimSide = firstSkillSide;

  const refillBasicQueue = () => {
    const alive = units.filter((u) => u.alive);
    alive.sort((a, b) => {
      const sa = computeUnitCombatSnapshot(a).speed;
      const sb = computeUnitCombatSnapshot(b).speed;
      if (sb !== sa) return sb - sa;
      return rng.next() - 0.5;
    });
    basicQueue = alive.map((u) => u.spec.unitId);
  };

  const resultOutcome: { winner: SimSide | "draw"; reason: "wipeout" | "timeout" } = {
    winner: "draw",
    reason: "timeout",
  };

  const isOnlySurvivalRemaining = (aliveUnits: UnitState[]): boolean =>
    aliveUnits.length > 0 &&
    aliveUnits.every((u) => u.immortalityTurnsRemaining > 0 || u.indomitableHitsRemaining > 0);

  const isBattleOver = (): boolean => {
    const allyUnits = getAliveSide("ally");
    const enemyUnits = getAliveSide("enemy");
    const allyAlive = allyUnits.length;
    const enemyAlive = enemyUnits.length;
    // 부활·불사·불굴 처리가 아직 남은 편은 전멸이 아님 (보통은 정산 ① 에서 이미 살아나 있음)
    const revivalPending = (allyAlive === 0 && sideStanding("ally")) || (enemyAlive === 0 && sideStanding("enemy"));
    if (revivalPending && elapsedSec < tuning.timeoutSec && turn < tuning.maxTurns) return false;
    if (allyAlive === 0 && enemyAlive === 0) {
      // 무승부 불가: 동시 전멸 시 공격팀("ally") 승리
      resultOutcome.winner = "ally";
      resultOutcome.reason = "wipeout";
      return true;
    }
    if (enemyAlive === 0) {
      resultOutcome.winner = "ally";
      resultOutcome.reason = "wipeout";
      return true;
    }
    if (allyAlive === 0) {
      resultOutcome.winner = "enemy";
      resultOutcome.reason = "wipeout";
      return true;
    }
    if (elapsedSec >= tuning.timeoutSec || turn >= tuning.maxTurns) {
      // Timeout (무승부 불가):
      // 1) 양쪽 모두 불사/불굴 영웅만 남은 경우: 남은 영웅 수가 많은 쪽 승리
      // 2) 그 외: 각 영웅의 HP 비율 합이 높은 쪽 승리 (같으면 공격팀 "ally" 승리)
      if (isOnlySurvivalRemaining(allyUnits) && isOnlySurvivalRemaining(enemyUnits) && allyAlive !== enemyAlive) {
        resultOutcome.winner = allyAlive > enemyAlive ? "ally" : "enemy";
      } else {
        const allyPct = allyUnits.reduce((s, u) => s + u.hp / Math.max(1, u.maxHp), 0);
        const enemyPct = enemyUnits.reduce((s, u) => s + u.hp / Math.max(1, u.maxHp), 0);
        if (Math.abs(allyPct - enemyPct) > 1e-9) {
          resultOutcome.winner = allyPct > enemyPct ? "ally" : "enemy";
        } else {
          resultOutcome.winner = "ally";
        }
      }
      resultOutcome.reason = "timeout";
      return true;
    }
    return false;
  };

  while (!isBattleOver()) {
    hookRt.turn = turn;
    phaseSeq += 1; // 스킬 턴

    // 1. Team Skill Phase (alternating sides: 선공 -> 후공 -> 선공...)
    const skillChoice = pickSkillForSide(nextSkillSide);
    if (skillChoice) {
      pushLog(
        "turn_start",
        `[스킬 차례] ${skillChoice.caster.spec.name} [${skillChoice.skill.name}]`,
        `${skillChoice.caster.spec.name} 스킬 차례 (턴 시작·종료 없음, 지속 효과는 기본 공격 차례에만 정산)`,
        skillChoice.caster
      );
      const scCaster = skillChoice.caster;
      const scSkill = skillChoice.skill;
      let skillDeclareBlocked = false;
      // 각성 패시브 영웅(아리스): 스킬로 오르는 각성 게이지는 스킬 선언 시점 → 그 스킬부터 각성 효과(방어 무시 40%) 적용.
      // 기본 공격 게이지와 다른 영웅은 그대로 턴 끝 (사용자 2026-12-06)
      // 스킬 +45 는 모든 영웅 선언 때 (사용자 2026-12-07, 예전엔 아리스만 선언·나머지 차례 끝)
      const gaugeAtDeclare = scSkill.slot !== "awakening";
      const skillStage0Ops: BattleQueueOp[] = [
        {
          source: "stage0",
          label: `${scCaster.spec.name} 스킬 선언 [${scSkill.name}]`,
          ownerUnitId: scCaster.spec.unitId,
          run: () => {
            if (!scCaster.alive || isUnitCrowdControlled(scCaster)) {
              skillDeclareBlocked = true;
              return;
            }
            pushLog("declare", `[행동] ${scCaster.spec.name} 스킬 선언 [${scSkill.name}]`, `선언 → 공격 (선언 때 효과가 있으면 이 줄과 피해 사이에 찍힘)`, scCaster);
            if (gaugeAtDeclare) gainAwakening(scCaster, tuning.skillGaugeGain, true);
            declareAttack(scCaster, false, scSkill.slot === "skill1" || scSkill.slot === "skill2" || scSkill.slot === "awakening");
            if (
              scCaster.spec.nullifyOnDeclare &&
              scCaster.spec.nullifyOnDeclare.skill > 0 &&
              declareRoleOk(scCaster) &&
              !scSkill.skillId.includes("_chain") &&
              !scSkill.skillId.includes("_yungun_aoe")
            ) {
              const nd = scCaster.spec.nullifyOnDeclare;
              hookRt.enqueueInterrupt(() => {
                if (!scCaster.alive) return;
                scCaster.nullifyHitsRemaining = Math.min(nd.max, scCaster.nullifyHitsRemaining + nd.skill);
                pushLog(
                  "pre_passive",
                  `${scCaster.spec.name} 피해 무효화 증가`,
                  `스킬 선언 → 피해 무효화 +${nd.skill} (${scCaster.nullifyHitsRemaining}/${nd.max})`,
                  scCaster
                );
              }, scCaster.spec.unitId, `${scCaster.spec.name} 피해 무효화 +${nd.skill}`);
            }
          },
        },
        ...buildSkillMicroOps(scCaster, scSkill, {
          shouldSkip: () => skillDeclareBlocked,
        }),
      ];
      if (captureSnapshots && logs.length > 0) {
        const turnLog = logs[logs.length - 1];
        if (turnLog.kind === "turn_start") {
          turnLog.queueTrace = {
            remainingOps: skillStage0Ops.map((q) => ({ label: q.label ?? q.source, source: q.source })),
          };
        }
      }
      const skillActionId = ++actionSeq; // 스킬 선언 + 스킬 op 전체가 한 행동
      for (const o of skillStage0Ops) o.actionId = skillActionId;
      runSingleTurnQueue(skillStage0Ops);
      if (skillChoice.skill.slot === "awakening" && !skillChoice.skill.isAwakeningPassive) {
        teamAwakeningLockSkillTurns[nextSkillSide] = 2;
      } else {
        if (teamAwakeningLockSkillTurns[nextSkillSide] > 0) {
          teamAwakeningLockSkillTurns[nextSkillSide] -= 1;
        }
      }
      elapseCooldowns(
        skillChoice.skill.slot === "awakening"
          ? tuning.dtAwakeningSec
          : skillChoice.skill.slot === "skill1"
            ? (tuning.dtSkill1Sec ?? 4.5)
            : tuning.dtSkillSec
      );
      nextSkillSide = nextSkillSide === "ally" ? "enemy" : "ally";
    } else {
      // 사용 가능한 스킬이 없거나 예약 스킬이 쿨타임 중이면 스킬 턴을 넘기고 글로벌 쿨타임을 진행
      if (teamAwakeningLockSkillTurns[nextSkillSide] > 0) {
        teamAwakeningLockSkillTurns[nextSkillSide] -= 1;
      }
      elapseCooldowns(tuning.dtSkipSec);
      nextSkillSide = nextSkillSide === "ally" ? "enemy" : "ally";
    }

    if (isBattleOver()) break;

    // 2. Two Basic Attacks Phase: 1st basic on even turn (e.g. 0턴), 2nd basic on odd turn (e.g. 1턴)
    for (let b = 0; b < 2; b++) {
      if (b === 1) {
        turn += 1;
        hookRt.turn = turn;
      }
      if (isBattleOver()) break;
      if (basicQueue.length === 0) refillBasicQueue();
      for (const u of units) if (u.alive && !basicQueue.includes(u.spec.unitId)) basicQueue.push(u.spec.unitId);

      let nextUnit: UnitState | undefined;
      while (!nextUnit && basicQueue.length > 0) {
        const uid = basicQueue.shift()!;
        const found = units.find((u) => u.spec.unitId === uid && u.alive);
        if (found) {
          basicQueue.push(uid);
          nextUnit = found;
        }
      }
      if (nextUnit) {
        phaseSeq += 1; // 기본 공격 턴
        runPersonalTurn(nextUnit);
      }
    }
    turn += 1;
    hookRt.turn = turn;
  }

  pushLog(
    "end",
    resultOutcome.winner === "ally" ? "아군 승리" : resultOutcome.winner === "enemy" ? "적군 승리" : "무승부",
    `${resultOutcome.reason === "wipeout" ? "전멸" : "시간 초과"} (${turn}턴, ${Math.round(elapsedSec)}초)`
  );

  return {
    seed,
    winner: resultOutcome.winner,
    reason: resultOutcome.reason,
    firstSkillSide,
    totalTurns: turn,
    elapsedSec: Math.round(elapsedSec * 10) / 10,
    logs,
    finalSnapshots: buildSnapshot(units, snapshotDispelRules),
    unitStats: units.map((u) => ({
      unitId: u.spec.unitId,
      side: u.spec.side,
      name: u.spec.name,
      imagePath: u.spec.imagePath,
      alive: u.alive,
      hpRatio: Math.round((u.hp / Math.max(1, u.maxHp)) * 1000) / 10,
      damageDealt: u.totalDamageDealt,
      healingDone: u.totalHealingDone,
      damageTaken: u.totalDamageTaken,
      kills: u.kills,
    })),
  };
}
