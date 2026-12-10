import { dictMechanicParams } from "./effectSubOps";
import type { SeededRng } from "./prng";
import type { DamageBreakdown, SimAttackType, UnitState } from "./simTypes";

export interface UnitCombatSnapshot {
  atk: number;
  def: number;
  maxHp: number;
  speed: number;
  critRate: number;
  critDamage: number;
  weakRate: number;
  weakDmgUp: number;
  blockRate: number;
  effectHit: number;
  effectResist: number;
  effectApplyUp: number;
  damageReduction: number;
  damageAmp: number;
  shred: number;
  resilience: number;
  regeneration: number;
  defIgnorePct: number;
  dmgUpPct: number;
  physVulnPct: number;
  magicVulnPct: number;
  bossVulnPct: number;
  healDownPct: number;
  incomingHealPct: number;
  healBlocked: boolean;
  buffBlocked: boolean;
  hasCamouflage: boolean;
  hasSuperiority: boolean;
  missRate: number;
  counterRate: number;
  isCCed: boolean;
  shieldOutPct: number;
  shieldInPct: number;
  dotApplyPct: number;
  dotDmgUpPct: number;
  incomingDotDmgPct: number;
  lifestealPct: number;
  basicDmgUpPct: number;
  hastePct: number;
  hpLocked: boolean;
}

const CC_STATS = new Set([
  "stun",
  "shock",
  "freeze",
  "glacial_freeze",
  "sleep",
  "deep_sleep",
  "fear",
  "aura",
  "paralysis",
  "petrify",
  "concussion",
]);

/**
 * 같은 스탯 버프는 이름이 달라도 큰 값 하나만 (사용자 확인 2026-12-05: 선란 물공 증가 + 여포 용이무모 → 용이무모만).
 * 상시와 턴제는 따로 적용, 중첩형(maxStacks > 1·귀면 등)은 따로 더함. 펫·진형은 따로 더함. 디버프도 가장 센 것 하나.
 */
function sumUnitStatMods(unit: UnitState, stat: string): number {
  return sumUnitStatModsPair(unit, stat, stat);
}

/**
 * Combines "all_*" vs specific ("phys_*" / "magic_*") stat modifiers per In-Game Help:
 * Within the same duration type (상시 vs 턴제), only the highest positive buff and strongest negative debuff
 * between "all" and "phys/magic" apply (while pet cheers and stackable passives remain additive slots).
 */
export function sumUnitStatModsPair(unit: UnitState, statAll: string, statSpec: string): number {
  const isTarget = (s: string) => s === statAll || s === statSpec;
  const isStackGroup = (gk: string) =>
    gk.startsWith("passive_gwimyeon") || gk.startsWith("passive_freya") || gk.startsWith("passive_stack_") || gk.startsWith("custom_");

  let petPos = 0;
  let petNeg = 0;
  const stackPosByGroup = new Map<string, number>();
  let heroPermPosMax = 0;
  let heroPermNegMin = 0;

  for (const pm of unit.permanentMods) {
    if (!isTarget(pm.stat)) continue;
    if (
      pm.groupKey.startsWith("pet_") ||
      pm.groupKey.startsWith("formation_") ||
      pm.groupKey.startsWith("ring_") ||
      pm.groupKey.startsWith("gear_")
    ) {
      if (pm.value >= 0) petPos += pm.value;
      else petNeg += pm.value;
    } else if (isStackGroup(pm.groupKey)) {
      if (pm.value >= 0) {
        const prev = stackPosByGroup.get(pm.groupKey) ?? 0;
        if (pm.value > prev) stackPosByGroup.set(pm.groupKey, pm.value);
      } else {
        heroPermNegMin = Math.min(heroPermNegMin, pm.value);
      }
    } else {
      if (pm.value >= 0) heroPermPosMax = Math.max(heroPermPosMax, pm.value);
      else heroPermNegMin = Math.min(heroPermNegMin, pm.value);
    }
  }

  let stackPosSum = 0;
  for (const v of stackPosByGroup.values()) stackPosSum += v;

  let fifoStackSum = 0;
  let fifoPosMax = 0;
  let fifoNegMin = 0;
  for (const fm of unit.fifoMods) {
    if (!isTarget(fm.stat)) continue;
    if ((fm.maxStacks ?? 1) > 1) {
      fifoStackSum += fm.value * Math.max(1, fm.stacks || 1);
    } else {
      if (fm.value >= 0) fifoPosMax = Math.max(fifoPosMax, fm.value);
      else fifoNegMin = Math.min(fifoNegMin, fm.value);
    }
  }

  return petPos + petNeg + stackPosSum + heroPermPosMax + heroPermNegMin + fifoStackSum + fifoPosMax + fifoNegMin;
}

export function isUnitCrowdControlled(unit: UnitState): boolean {
  return unit.fifoMods.some((m) => m.kind === "cc" || CC_STATS.has(m.stat));
}

export function computeUnitCombatSnapshot(unit: UnitState): UnitCombatSnapshot {
  const sp = unit.spec;
  const atkStatKey = sp.attackType === "physical" ? "phys_atk_pct" : "magic_atk_pct";
  const stage2AtkPct = sumUnitStatModsPair(unit, "all_atk_pct", atkStatKey);
  const stage2DefPct = sumUnitStatMods(unit, "def_pct");
  const stage2HpPct = sumUnitStatMods(unit, "hp_pct");

  const atk = Math.floor(sp.s1Atk * Math.max(0.1, 1 + stage2AtkPct / 100));
  const def = Math.floor(sp.s1Def * Math.max(0.1, 1 + stage2DefPct / 100));
  const maxHp = Math.floor(sp.s1Hp * Math.max(0.1, 1 + stage2HpPct / 100));

  const dmgUpKey = sp.attackType === "physical" ? "phys_dmg_up_pct" : "magic_dmg_up_pct";
  const dmgUpPct = sumUnitStatModsPair(unit, "dmg_up_pct", dmgUpKey);

  const hasParalysis = unit.fifoMods.some((m) => m.stat === "paralysis");
  const hasFear = unit.fifoMods.some((m) => m.stat === "fear");

  const critRate = sp.critRate + sumUnitStatMods(unit, "crit_rate_pct");
  const critDamage = sp.critDamage + sumUnitStatMods(unit, "crit_dmg_pct");
  const weakRate = sp.weakRate + sumUnitStatMods(unit, "weak_rate_pct");
  const weakDmgUp = sp.weakDmgUp + sumUnitStatMods(unit, "weak_dmg_up_pct");
  const blockRate = hasParalysis ? 0 : sp.blockRate + sumUnitStatMods(unit, "block_rate_pct");
  const effectHit = sp.effectHit + sumUnitStatMods(unit, "effect_hit_pct");
  const effectResist = hasFear ? 0 : sp.effectResist + sumUnitStatMods(unit, "effect_resist_pct");
  const effectApplyUp = sp.effectApplyUp + sumUnitStatMods(unit, "effect_apply_pct");

  const damageReduction = Math.min(
    90,
    Math.max(0, sp.damageReduction + sumUnitStatMods(unit, "dr_pct"))
  );
  const damageAmp = sp.damageAmp + sumUnitStatMods(unit, "damage_amp_pct");
  const shred = Math.max(0, sp.shred + sumUnitStatMods(unit, "shred_pct"));
  const resilience = Math.max(0, sp.resilience + sumUnitStatMods(unit, "resilience_pct"));
  const regeneration = Math.max(0, sp.regeneration + sumUnitStatMods(unit, "regeneration_pct"));
  // 인게임 도움말: 방어 무시 효과는 최대 95%까지 적용
  const defIgnorePct = Math.min(95, Math.max(0, sp.defIgnorePct + sumUnitStatMods(unit, "def_ignore_pct")));

  const rawHealDown = Math.abs(Math.min(0, sumUnitStatMods(unit, "heal_down_pct")));
  const healDownPct = Math.min(100, rawHealDown);
  const incomingHealPct = sp.incomingHealPct + sumUnitStatMods(unit, "incoming_heal_pct");

  return {
    atk,
    def,
    maxHp,
    speed: sp.baseSpeed + sumUnitStatMods(unit, "speed"),
    critRate,
    critDamage,
    weakRate,
    weakDmgUp,
    blockRate,
    effectHit,
    effectResist,
    effectApplyUp,
    damageReduction,
    damageAmp,
    shred,
    resilience,
    regeneration,
    defIgnorePct,
    dmgUpPct,
    physVulnPct: sumUnitStatMods(unit, "phys_vuln_pct"),
    magicVulnPct: sumUnitStatMods(unit, "magic_vuln_pct"),
    bossVulnPct: sp.pve?.isBoss ? sumUnitStatMods(unit, "boss_vulnerability_pct") : 0,
    healDownPct,
    incomingHealPct,
    healBlocked:
      unit.fifoMods.some((m) => m.stat === "heal_block") ||
      unit.immortalityTurnsRemaining > 0 ||
      unit.indomitableHitsRemaining > 0,
    buffBlocked: unit.fifoMods.some((m) => m.stat === "buff_block"),
    hasCamouflage: unit.fifoMods.some((m) => m.stat === "camouflage"),
    hasSuperiority: unit.fifoMods.some((m) => m.stat === "superiority"),
    missRate: Math.max(0, sumUnitStatMods(unit, "miss_rate_pct")),
    counterRate: Math.max(0, sumUnitStatMods(unit, "counter_rate_pct")),
    isCCed: isUnitCrowdControlled(unit),
    shieldOutPct: sumUnitStatMods(unit, "shield_out_pct"),
    shieldInPct: sumUnitStatMods(unit, "shield_in_pct"),
    dotApplyPct: sumUnitStatMods(unit, "dot_apply_pct"),
    dotDmgUpPct: sumUnitStatMods(unit, "dot_dmg_up_pct"),
    incomingDotDmgPct: sumUnitStatMods(unit, "incoming_dot_dmg_pct"),
    lifestealPct: Math.max(0, sumUnitStatMods(unit, "lifesteal_pct")),
    basicDmgUpPct: sumUnitStatMods(unit, "basic_dmg_up_pct"),
    hastePct: Math.max(0, Math.min(80, sumUnitStatMods(unit, "haste_pct"))),
    hpLocked: unit.fifoMods.some((m) => m.stat === "hp_lock"),
  };
}

export function clampPct(val: number): number {
  return Math.max(0, Math.min(100, val));
}

export function computeStatusSuccessPct(
  baseChance: number,
  casterSnap: UnitCombatSnapshot,
  targetSnap: UnitCombatSnapshot,
  isDotCategory = false
): number {
  const dotBonus = isDotCategory ? casterSnap.dotApplyPct : 0;
  const effectiveBase = baseChance * (1 + (casterSnap.effectApplyUp + dotBonus) / 100);
  // 100%+ uncapped hit & resist subtract first, then clamp [0, 1]
  const factor = Math.max(0, Math.min(1, 1 + (casterSnap.effectHit - targetSnap.effectResist) / 100));
  return Math.max(0, Math.min(100, effectiveBase * factor));
}

export interface TargetHitRollResult {
  hit: boolean;
  missReason?: "camouflage" | "superiority" | "blind" | "confusion" | "miss_rate";
}

/** Roll target hit/miss once per action-target pair so all micro-ops share identical hit results */
export function rollTargetHitDecision(params: {
  attacker: UnitState;
  defender: UnitState;
  atkSnap: UnitCombatSnapshot;
  defSnap: UnitCombatSnapshot;
  rng: SeededRng;
  hasAttackPortion: boolean;
  isBasicOrCounter: boolean;
  weakRolled: boolean;
}): TargetHitRollResult {
  const { attacker, defender, atkSnap, defSnap, rng, hasAttackPortion, isBasicOrCounter, weakRolled } = params;
  if (defender.fifoMods.some((m) => m.stat === "camouflage")) {
    return { hit: false, missReason: "camouflage" };
  }
  if (hasAttackPortion && defSnap.hasSuperiority && atkSnap.atk < defSnap.atk) {
    return { hit: false, missReason: "superiority" };
  }
  if (isBasicOrCounter && attacker.fifoMods.some((m) => m.stat === "blind")) {
    return { hit: false, missReason: "blind" };
  }
  if (attacker.fifoMods.some((m) => m.stat === "confusion" && m.value > 0)) {
    return { hit: false, missReason: "confusion" };
  }
  if (!weakRolled && atkSnap.missRate > 0 && rng.chance(clampPct(atkSnap.missRate))) {
    return { hit: false, missReason: "miss_rate" };
  }
  return { hit: true };
}

export function computeSingleHitDamage(params: {
  attacker: UnitState;
  defender: UnitState;
  atkSnap: UnitCombatSnapshot;
  defSnap: UnitCombatSnapshot;
  rng: SeededRng;
  atkCoeff: number;
  defCoeff?: number;
  targetDefCoeff?: number;
  casterMaxHpCoeff?: number;
  targetMaxHpCoeff?: number;
  targetMaxHpAtkCap?: number;
  skillDefIgnorePct?: number;
  condMult?: number;
  isPenetrate?: boolean;
  isGuaranteedCrit?: boolean;
  isGuaranteedWeak?: boolean;
  weakRolled?: boolean;
  isExecution?: boolean;
  isMiss?: boolean;
  precomputedMiss?: boolean;
  isBasicOrCounter?: boolean;
  aoeTargetCount?: number;
  /** 치명타가 터진 타에만 더하는 공격력 계수 (조건부 추가 피해 "치명타 발생 시") */
  onCritAtkCoeff?: number;
  /** 약점 공격이 터진 타에만 더하는 공격력 계수 (조건부 추가 피해 "약점 공격 발생 시") */
  onWeakAtkCoeff?: number;
}): {
  damage: number;
  isCrit: boolean;
  isWeak: boolean;
  isBlock: boolean;
  isMiss: boolean;
  breakdown: Omit<DamageBreakdown, "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "receivedDamage" | "survivalTriggered">;
} {
  const {
    attacker,
    defender,
    atkSnap,
    defSnap,
    rng,
    atkCoeff,
    defCoeff = 0,
    targetDefCoeff = 0,
    casterMaxHpCoeff = 0,
    targetMaxHpCoeff = 0,
    targetMaxHpAtkCap = 1.0,
    skillDefIgnorePct = 0,
    condMult = 1.0,
    isPenetrate = false,
    isGuaranteedCrit = false,
    isGuaranteedWeak = false,
    weakRolled,
    isExecution = false,
    isMiss = false,
    precomputedMiss,
    isBasicOrCounter = false,
    aoeTargetCount = 0,
    onCritAtkCoeff = 0,
    onWeakAtkCoeff = 0,
  } = params;

  const hpPortion =
    targetMaxHpCoeff > 0
      ? Math.min(defender.maxHp * targetMaxHpCoeff, atkSnap.atk * targetMaxHpAtkCap)
      : 0;
  let baseDamage =
    atkSnap.atk * atkCoeff +
    atkSnap.def * defCoeff +
    defSnap.def * targetDefCoeff +
    attacker.maxHp * casterMaxHpCoeff +
    hpPortion;

  // 인게임 도움말: 방어 무시 효과는 최대 95%까지 적용
  const totalIgnoreDef = Math.min(95, atkSnap.defIgnorePct + skillDefIgnorePct) / 100;
  const effDef = defSnap.def * (1 - totalIgnoreDef);
  const defMult = 467 / (effDef + 467);

  const defenderHasBuff =
    defender.fifoMods.some((m) => m.kind === "buff") ||
    defender.permanentMods.some((m) => m.kind === "buff");
  const basicBonusPct = isBasicOrCounter && defenderHasBuff ? atkSnap.basicDmgUpPct : 0;
  const aoeDmgUpPct = aoeTargetCount >= 1 && aoeTargetCount <= 5 ? sumUnitStatMods(attacker, `aoe_dmg_up_${aoeTargetCount}`) : 0;
  const nonBossDmgUpPct = !defender.spec.pve?.isBoss ? sumUnitStatMods(attacker, "nonboss_dmg_up_pct") : 0;
  const dmgUpMult = Math.max(0.1, 1 + (atkSnap.dmgUpPct + basicBonusPct + aoeDmgUpPct + nonBossDmgUpPct) / 100);
  const basicVulnPct = isBasicOrCounter ? sumUnitStatMods(defender, "basic_vuln_pct") : 0;
  const aoeVulnPct = aoeTargetCount >= 1 && aoeTargetCount <= 5 ? sumUnitStatMods(defender, `aoe_vuln_${aoeTargetCount}`) : 0;
  const vulnPct =
    (attacker.spec.attackType === "physical" ? defSnap.physVulnPct : defSnap.magicVulnPct) +
    defSnap.bossVulnPct +
    basicVulnPct +
    aoeVulnPct;
  const vulnMult = Math.max(0.1, 1 + vulnPct / 100);
  const ampMult = Math.max(0.1, 1 + atkSnap.damageAmp / 100);
  const aoeDrPct = aoeTargetCount >= 1 && aoeTargetCount <= 5 ? sumUnitStatMods(defender, `aoe_dr_${aoeTargetCount}`) : 0;
  const drMult = Math.max(0.1, 1 - (defSnap.damageReduction + aoeDrPct) / 100);

  // Uncapped probability subtraction before [0, 100] clamp
  let isCrit = false;
  let isWeak = false;
  let isBlock = false;
  let cbMult = 1.0;
  let weakMult = 1.0;
  let missMult = 1.0;
  let blockMult = 1.0;
  let hitMult = 1.0;
  let hitTag: DamageBreakdown["hitTag"] = "NORMAL";

  const superiorityMiss = defSnap.hasSuperiority && atkSnap.atk < defSnap.atk;
  const blindMiss =
    isBasicOrCounter && attacker.fifoMods.some((m) => m.stat === "blind");
  const confusionMiss = attacker.fifoMods.some(
    (m) => m.stat === "confusion" && m.value > 0
  );
  // 약점 공격 판정 시 일반 '빗나감 확률 증가' 디버프로는 빗나가지 않음 (우위/위장/실명/혼란은 빗나감 가능)
  const randomMiss =
    precomputedMiss !== undefined
      ? false
      : !isMiss &&
        !superiorityMiss &&
        !blindMiss &&
        !confusionMiss &&
        !weakRolled &&
        atkSnap.missRate > 0 &&
        rng.chance(clampPct(atkSnap.missRate));
  const forcedMiss =
    precomputedMiss !== undefined
      ? precomputedMiss
      : isMiss || superiorityMiss || blindMiss || confusionMiss || randomMiss;

  const effCritPct = clampPct(atkSnap.critRate);
  const effWeakPct = clampPct(atkSnap.weakRate);
  const effBlockPct = clampPct(defSnap.blockRate - atkSnap.shred);
  const defenderAsleep = defender.fifoMods.some(
    (m) => m.stat === "sleep" || m.stat === "deep_sleep"
  );
  // 마비 보유 시 막기 확률 0% 고정 (defSnap.blockRate 이미 0, 추가 보장)
  const blockRolled = defSnap.blockRate > 0 && rng.chance(effBlockPct);

  if (forcedMiss) {
    // 우위: 빗나감 0.8 에서 20%p 더 감소 = 0.6 (사용자 실측 2026-12-05: 동영 2스 → 바엘 빗나감 1187=×0.8, 선란 우위 921=×0.6)
    missMult = superiorityMiss ? 0.8 - (dictMechanicParams("우위").percentage_1 ?? 20) / 100 : 0.8; // 우위 = 빗나감 + 추가 N% 감소 (효과 사전)
    // 인게임 도움말: 빗나감 시 치명타·약점 불가, 단 "빗나감 & 막기" 동시 발동 가능
    isBlock = blockRolled;
    blockMult = isBlock ? 0.5 : 1.0;
    cbMult = blockMult;
    hitMult = missMult * blockMult;
    hitTag = isBlock ? "MISS+BLOCK" : "MISS";
  } else {
    const critRolled = isGuaranteedCrit || defenderAsleep || rng.chance(effCritPct);
    isWeak = weakRolled !== undefined ? weakRolled : isGuaranteedWeak || rng.chance(effWeakPct);

    // 인게임 도움말: 치명타 ↔ 막기 동시 발동 시 서로 상쇄되어 일반 피해로 전환
    if (critRolled && blockRolled) {
      isCrit = false;
      isBlock = false;
      cbMult = 1.0;
    } else if (critRolled) {
      isCrit = true;
      cbMult = Math.max(1.0, (atkSnap.critDamage - defSnap.resilience) / 100);
    } else if (blockRolled) {
      isBlock = true;
      blockMult = 0.5;
      cbMult = 0.5;
    }

    weakMult = isWeak ? 1.3 + atkSnap.weakDmgUp / 100 : 1.0;
    hitMult = cbMult * weakMult;

    if (isCrit && isWeak) hitTag = "CRIT+WEAK";
    else if (isWeak && isBlock) hitTag = "WEAK+BLOCK";
    else if (isCrit) hitTag = "CRIT";
    else if (isWeak) hitTag = "WEAK";
    else if (isBlock) hitTag = "BLOCK";
  }

  if (isCrit && onCritAtkCoeff > 0) baseDamage += atkSnap.atk * onCritAtkCoeff;
  if (isWeak && onWeakAtkCoeff > 0) baseDamage += atkSnap.atk * onWeakAtkCoeff;

  const totalMult = defMult * dmgUpMult * vulnMult * ampMult * drMult * condMult * hitMult;
  let dmg = Math.floor(baseDamage * totalMult);

  const blessingPerm = defender.permanentMods.find((m) => m.stat === "blessing_cap_pct");
  const blessingRatio = blessingPerm
    ? Math.min(defender.spec.survival.blessingRatio ?? 1, blessingPerm.value / 100)
    : defender.spec.survival.blessingRatio;
  if (blessingRatio && !isExecution && defender.maxHp > 0) {
    dmg = Math.min(dmg, Math.floor(defender.maxHp * blessingRatio));
  }

  dmg = Math.max(0, dmg);

  return {
    damage: dmg,
    isCrit,
    isWeak,
    isBlock,
    isMiss: forcedMiss,
    breakdown: {
      attackerUnitId: attacker.spec.unitId,
      attackerName: attacker.spec.name,
      defenderUnitId: defender.spec.unitId,
      defenderName: defender.spec.name,
      atk: atkSnap.atk,
      def: defSnap.def,
      defIgnorePct: Math.round(totalIgnoreDef * 100),
      atkCoeff: Math.round(atkCoeff * 1000) / 1000,
      hpCoeff: Math.round(targetMaxHpCoeff * 1000) / 1000,
      defMult: Math.round(defMult * 1000) / 1000,
      critDamage: atkSnap.critDamage,
      resilience: defSnap.resilience,
      cbMult: Math.round(cbMult * 100) / 100,
      weakMult: Math.round(weakMult * 100) / 100,
      missMult: Math.round(missMult * 100) / 100,
      blockMult: Math.round(blockMult * 100) / 100,
      condMult: Math.round(condMult * 100) / 100,
      hitMult: Math.round(hitMult * 1000) / 1000,
      totalMult: Math.round(totalMult * 1000) / 1000,
      dmgUpMult: Math.round(dmgUpMult * 100) / 100,
      vulnMult: Math.round(vulnMult * 100) / 100,
      ampMult: Math.round(ampMult * 100) / 100,
      drMult: Math.round(drMult * 100) / 100,
      hitTag,
      isPenetrate,
      rawDamage: dmg,
    },
  };
}

export function computeDotTick(params: {
  casterSnapAtk: number;
  casterMaxHp: number;
  casterDefIgnorePct: number;
  casterDmgUpPct: number;
  casterDamageAmp?: number;
  target: UnitState;
  targetSnap: UnitCombatSnapshot;
  dotBasis: "atk_pct" | "caster_max_hp_pct" | "target_max_hp_pct" | "target_current_hp_pct";
  coeff: number;
  attackType: SimAttackType;
  dotStat?: string;
  bleedCount?: number;
}): number {
  // 즉사: 대상 현재 생명력의 N% 를 그대로 (방어·피해 증감 계산 없음)
  if (params.dotBasis === "target_current_hp_pct") {
    return Math.max(0, Math.floor(params.target.hp * params.coeff));
  }
  let base =
    params.dotBasis === "atk_pct"
      ? params.casterSnapAtk * params.coeff
      : params.dotBasis === "caster_max_hp_pct"
      ? params.casterMaxHp * params.coeff
      : params.target.maxHp * params.coeff;

  // 출혈/분혈: 적용 중인 출혈 개수마다 피해량 +30%씩 증가 (최대 5개, 1개=1.0, 2개=1.3)
  if (params.dotStat === "bleed" || params.dotStat === "split_bleed") {
    const cnt = Math.min(5, Math.max(1, params.bleedCount ?? 1));
    if (cnt > 1) {
      base *= 1 + (cnt - 1) * 0.3;
    }
  }

  // 중독/극독/괴사: 시전자 공격력 150% 상한
  if (
    params.dotStat === "poison" ||
    params.dotStat === "venom" ||
    params.dotStat === "necrosis"
  ) {
    base = Math.min(base, params.casterSnapAtk * 1.5);
  }

  const ignTotal = Math.min(95, params.casterDefIgnorePct) / 100;
  const defMult = 467 / (params.targetSnap.def * (1 - ignTotal) + 467);
  const dmgUpMult = Math.max(0.1, 1 + params.casterDmgUpPct / 100);
  const vulnPct =
    (params.attackType === "physical" ? params.targetSnap.physVulnPct : params.targetSnap.magicVulnPct) +
    params.targetSnap.bossVulnPct;
  const vulnMult = Math.max(0.1, 1 + vulnPct / 100);
  const ampMult = Math.max(0.1, 1 + (params.casterDamageAmp ?? 0) / 100);
  const drMult = Math.max(0.1, 1 - params.targetSnap.damageReduction / 100);

  return Math.max(0, Math.floor(base * defMult * dmgUpMult * vulnMult * ampMult * drMult));
}

export function computeHealValue(params: {
  casterSnap: UnitCombatSnapshot;
  casterMaxHp: number;
  targetMaxHp: number;
  targetSnap: UnitCombatSnapshot;
  basis: "caster_atk" | "caster_def" | "caster_max_hp" | "target_max_hp";
  coeff: number;
}): number {
  if (params.targetSnap.healBlocked) return 0;
  const baseVal =
    params.basis === "caster_max_hp"
      ? params.casterMaxHp * params.coeff
      : params.basis === "caster_atk"
      ? params.casterSnap.atk * params.coeff
      : params.basis === "caster_def"
      ? params.casterSnap.def * params.coeff
      : params.targetMaxHp * params.coeff;

  const netMod =
    1 +
    (params.targetSnap.incomingHealPct +
      params.targetSnap.regeneration -
      params.targetSnap.healDownPct) /
      100;
  return Math.max(0, Math.floor(baseVal * Math.max(0, netMod)));
}

export function computeShieldValue(params: {
  casterSnap: UnitCombatSnapshot;
  targetSnap?: UnitCombatSnapshot;
  casterMaxHp: number;
  basis: "caster_atk" | "caster_def" | "caster_max_hp";
  coeff: number;
}): number {
  const base =
    params.basis === "caster_max_hp"
      ? params.casterMaxHp * params.coeff
      : params.basis === "caster_def"
      ? params.casterSnap.def * params.coeff
      : params.casterSnap.atk * params.coeff;
  const mult = Math.max(
    0,
    (1 + (params.casterSnap.shieldOutPct ?? 0) / 100) *
      (1 + (params.targetSnap?.shieldInPct ?? 0) / 100)
  );
  return Math.max(0, Math.floor(base * mult));
}
