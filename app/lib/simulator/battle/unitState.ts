// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 영웅 전투 상태 만들기·상태 사진·스킬 사용 가능 판정
import { modDurationView } from "../modText";
import { computeUnitCombatSnapshot, isUnitCrowdControlled } from "../formulas";
import { isUndispellableMod } from "../dispelRules";
import {
  CompiledSkillSpec,
  CompiledUnitSpec,
  DEFAULT_SIM_TUNING,
  SimTuningConfig,
  UnitMiniSnapshot,
  UnitState,
} from "../simTypes";

export const modSeq = { n: 1 };

export function makeUnitState(specIn: CompiledUnitSpec): UnitState {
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

export const PERCENT_STATS = new Set([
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
  "boss_dmg_up_pct",
  "nonboss_dmg_up_pct",
  "boss_vulnerability_pct",
  "aoe_dmg_up_1",
  "aoe_dmg_up_2",
  "aoe_dmg_up_3",
  "aoe_dmg_up_4",
  "aoe_dmg_up_5",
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

export function formatModValueText(stat: string, value: number, stacks = 1): string | undefined {
  if (!PERCENT_STATS.has(stat)) return undefined;
  const total = Math.round(value * Math.max(1, stacks) * 10) / 10;
  return `${total > 0 ? "+" : ""}${total}%`;
}

export const SNAPSHOT_DISPEL_PROOF_STATS = new Set(["all_immunity", "phys_immunity", "magic_immunity", "nullify"]);

export function buildSnapshot(units: UnitState[], dispelRules?: Record<string, string>): UnitMiniSnapshot[] {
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
          // 건 영웅 (화면 설명 창이 그 영웅 스킬의 효과 수치를 찾는 데 씀)
          sourceUnitId: m.sourceUnitId,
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

export function syncUnitMaxHp(u: UnitState): void {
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

