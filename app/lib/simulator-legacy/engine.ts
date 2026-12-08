import { FORMATION_TABLE } from "./types.ts";
import type {
  ActiveModifier,
  AttackHitSpec,
  CombatSnapshotStats,
  FormationKey,
  ReplayCheckRow,
  ReplayFixture,
  ReplayReport,
  UnitConfig,
  UnitRuntimeState,
} from "./types.ts";

function sumModifiers(
  modifiers: ActiveModifier[],
  stat: ActiveModifier["stat"],
): number {
  const permanentMaxByGroup = new Map<string, number>();
  let permanentDebuffSum = 0;
  let otherSum = 0;

  for (const mod of modifiers) {
    if (mod.stat !== stat) continue;
    const effective = mod.value * (mod.stacks ?? 1);
    if (mod.slotType === "permanent") {
      if (effective >= 0) {
        const key = mod.groupKey ?? mod.stat;
        const prev = permanentMaxByGroup.get(key) ?? 0;
        if (effective > prev) permanentMaxByGroup.set(key, effective);
      } else {
        permanentDebuffSum += effective;
      }
    } else {
      otherSum += effective;
    }
  }

  let permSum = 0;
  for (const v of permanentMaxByGroup.values()) permSum += v;
  return permSum + permanentDebuffSum + otherSum;
}

export function addModifierToUnit(unit: UnitRuntimeState, mod: ActiveModifier): boolean {
  const isBuff = mod.value >= 0 && mod.stat !== "heal_block" && mod.stat !== "buff_block";
  if (isBuff && unit.modifiers.some((m) => m.stat === "buff_block")) {
    return false;
  }

  if (mod.slotType === "turn") {
    const existingIdx = unit.modifiers.findIndex(
      (m) => m.slotType === "turn" && m.stat === mod.stat && (m.groupKey ?? m.stat) === (mod.groupKey ?? mod.stat),
    );
    if (existingIdx >= 0) {
      const existing = unit.modifiers[existingIdx];
      // Verified rule: overwrite if new value >= existing, otherwise ignore even if longer turns
      if (Math.abs(mod.value) >= Math.abs(existing.value)) {
        unit.modifiers[existingIdx] = { ...mod };
        return true;
      }
      return false;
    }
  }

  if (mod.slotType === "stack") {
    const existingIdx = unit.modifiers.findIndex((m) => m.id === mod.id);
    if (existingIdx >= 0) {
      unit.modifiers[existingIdx] = { ...mod };
      return true;
    }
  }

  const sameIdIdx = unit.modifiers.findIndex((m) => m.id === mod.id);
  if (sameIdIdx >= 0) {
    unit.modifiers[sameIdIdx] = { ...mod };
  } else {
    unit.modifiers.push({ ...mod });
  }
  return true;
}

export function clearDebuffs(unit: UnitRuntimeState): void {
  unit.modifiers = unit.modifiers.filter(
    (m) => m.value >= 0 && m.stat !== "heal_block" && m.stat !== "buff_block",
  );
}

export function computeCombatStats(
  unit: UnitRuntimeState,
  formation: FormationKey,
): CombatSnapshotStats {
  const { base, growth, row } = unit.config;
  const form = FORMATION_TABLE[formation];

  const formAtkPct = row === "back" ? form.backAtkPct : 0;
  const formDefPct = row === "front" ? form.frontDefPct : 0;

  // Stage 1 (unfloored, exact verified rule)
  const s1Atk =
    base.baseAtk *
      (1 +
        ((growth.trAtkPct ?? 0) +
          (growth.gearAtkPct ?? 0) +
          (growth.exAtkPct ?? 0) +
          (growth.petPotAtkPct ?? 0) +
          formAtkPct) /
          100) +
    (growth.gearAtkFlat ?? 0) +
    (growth.exAtkFlat ?? 0) +
    (growth.potAtkFlat ?? 0) +
    (growth.petAtkFlat ?? 0);

  const s1Def =
    base.baseDef *
      (1 +
        ((growth.trDefPct ?? 0) +
          (growth.gearDefPct ?? 0) +
          (growth.petPotDefPct ?? 0) +
          formDefPct) /
          100) +
    (growth.gearDefFlat ?? 0) +
    (growth.exDefFlat ?? 0) +
    (growth.potDefFlat ?? 0) +
    (growth.petDefFlat ?? 0);

  const s1Hp =
    base.baseHp *
      (1 +
        ((growth.trHpPct ?? 0) +
          (growth.gearHpPct ?? 0) +
          (growth.petPotHpPct ?? 0)) /
          100) +
    (growth.gearHpFlat ?? 0) +
    (growth.exHpFlat ?? 0) +
    (growth.potHpFlat ?? 0) +
    (growth.petHpFlat ?? 0);

  // Stage 2 (battle buffs/passives/debuffs multiplier -> single floor at end)
  const atkStatKey = base.attackType === "physical" ? "phys_atk_pct" : "magic_atk_pct";
  const stage2AtkPct =
    sumModifiers(unit.modifiers, "all_atk_pct") + sumModifiers(unit.modifiers, atkStatKey);
  const stage2DefPct = sumModifiers(unit.modifiers, "def_pct");
  const stage2HpPct = sumModifiers(unit.modifiers, "hp_pct");

  const atk = Math.floor(s1Atk * Math.max(0.1, 1 + stage2AtkPct / 100));
  const def = Math.floor(s1Def * Math.max(0.1, 1 + stage2DefPct / 100));
  const maxHp = Math.floor(s1Hp * Math.max(0.1, 1 + stage2HpPct / 100));

  const dmgUpStat = base.attackType === "physical" ? "phys_dmg_up_pct" : "magic_dmg_up_pct";
  const dmgUpPct =
    sumModifiers(unit.modifiers, "dmg_up_pct") + sumModifiers(unit.modifiers, dmgUpStat);

  const critDamage =
    base.critDamage +
    (growth.gearCritDamage ?? 0) +
    sumModifiers(unit.modifiers, "crit_dmg_pct");

  const damageReduction = Math.min(
    90,
    (base.damageReduction ?? 0) +
      (growth.trDrPct ?? 0) +
      (growth.gearDrPct ?? 0) +
      sumModifiers(unit.modifiers, "dr_pct"),
  );

  const defIgnorePct =
    (growth.gearDefIgnorePct ?? 0) + sumModifiers(unit.modifiers, "def_ignore_pct");

  const weakDmgUpPct =
    (growth.gearWeakDmgUpPct ?? 0) + sumModifiers(unit.modifiers, "weak_dmg_up_pct");

  const healDownPct = Math.min(100, Math.abs(sumModifiers(unit.modifiers, "heal_down_pct")));

  return {
    atk,
    def,
    maxHp,
    critDamage,
    damageReduction,
    damageAmp: (base.damageAmp ?? 0) + (growth.exDamageAmpPct ?? 0),
    resilience: (base.resilience ?? 0) + (growth.exResiliencePct ?? 0),
    shred: (base.shred ?? 0) + (growth.exShredPct ?? 0),
    regeneration: (base.regeneration ?? 0) + (growth.exRegenPct ?? 0),
    defIgnorePct,
    dmgUpPct,
    physVulnPct: sumModifiers(unit.modifiers, "phys_vuln_pct"),
    magicVulnPct: sumModifiers(unit.modifiers, "magic_vuln_pct"),
    weakDmgUpPct,
    healDownPct,
    healBlocked: unit.modifiers.some((m) => m.stat === "heal_block"),
    buffBlocked: unit.modifiers.some((m) => m.stat === "buff_block"),
  };
}

export function computeHitDamage(
  attacker: UnitRuntimeState,
  defender: UnitRuntimeState,
  attackerForm: FormationKey,
  defenderForm: FormationKey,
  hit: AttackHitSpec,
): number {
  const atkStats = computeCombatStats(attacker, attackerForm);
  const defStats = computeCombatStats(defender, defenderForm);

  const atkCoeff = hit.atkCoeff ?? 0;
  const hpCoeff = hit.targetMaxHpCoeff ?? 0;
  const hpCap = hit.hpDmgAtkCapCoeff ?? 1.0;

  const hpPortion =
    hpCoeff > 0 ? Math.min(defender.maxHp * hpCoeff, atkStats.atk * hpCap) : 0;
  const baseDamage = atkStats.atk * atkCoeff + hpPortion;

  const ignTotal = Math.min(100, atkStats.defIgnorePct + (hit.skillDefIgnorePct ?? 0)) / 100;
  const effDef = defStats.def * (1 - ignTotal);
  const defMult = 467 / (effDef + 467);

  const dmgUpMult = 1 + atkStats.dmgUpPct / 100;
  const vulnPct =
    attacker.config.base.attackType === "physical"
      ? defStats.physVulnPct
      : defStats.magicVulnPct;
  const vulnMult = 1 + vulnPct / 100;
  const ampMult = 1 + atkStats.damageAmp / 100;
  const drMult = 1 - defStats.damageReduction / 100;

  let condMult = hit.condMult ?? 1.0;
  if (hit.useCurrentHpScaling && defender.maxHp > 0) {
    condMult *= 1 + hit.useCurrentHpScaling * (Math.max(0, defender.currentHp) / defender.maxHp);
  }

  let hitMult = 1.0;
  if (hit.isMiss) {
    hitMult = 0.8;
  } else {
    let cbMult = 1.0;
    if (hit.isCrit && !hit.isBlock) {
      cbMult = Math.max(1.0, (atkStats.critDamage - defStats.resilience) / 100);
    } else if (!hit.isCrit && hit.isBlock) {
      cbMult = 0.5;
    }
    const weakMult = hit.isWeak ? 1.3 + atkStats.weakDmgUpPct / 100 : 1.0;
    hitMult = cbMult * weakMult;
  }

  let dmg = Math.floor(
    baseDamage * defMult * dmgUpMult * vulnMult * ampMult * drMult * condMult * hitMult,
  );

  const blessingRatio = defender.config.survival?.blessingRatio;
  if (blessingRatio && !hit.isExecution) {
    dmg = Math.min(dmg, Math.floor(defender.maxHp * blessingRatio));
  }
  return Math.max(0, dmg);
}

export function computeDotDamage(
  caster: UnitRuntimeState,
  defender: UnitRuntimeState,
  casterForm: FormationKey,
  defenderForm: FormationKey,
  dotType: "atk_pct" | "target_max_hp_pct",
  coeff: number,
  attackType: "physical" | "magic",
): number {
  const casterStats = computeCombatStats(caster, casterForm);
  const defStats = computeCombatStats(defender, defenderForm);

  const base =
    dotType === "atk_pct" ? casterStats.atk * coeff : defender.maxHp * coeff;
  const ignTotal = Math.min(100, casterStats.defIgnorePct) / 100;
  const defMult = 467 / (defStats.def * (1 - ignTotal) + 467);

  const dmgUpMult = 1 + casterStats.dmgUpPct / 100;
  const vulnPct = attackType === "physical" ? defStats.physVulnPct : defStats.magicVulnPct;
  const vulnMult = 1 + vulnPct / 100;
  const drMult = 1 - defStats.damageReduction / 100;

  return Math.max(0, Math.floor(base * defMult * dmgUpMult * vulnMult * drMult));
}

export interface DamageOutcome {
  damageDealt: number;
  shieldAbsorbed: number;
  indomitableTriggered: boolean;
  authorityTriggered: boolean;
  reviveTriggered: boolean;
  died: boolean;
}

export function applyDamageToUnit(
  defender: UnitRuntimeState,
  defenderForm: FormationKey,
  amount: number,
  options?: { isExecution?: boolean; isDot?: boolean },
): DamageOutcome {
  if (!defender.alive) {
    return {
      damageDealt: 0,
      shieldAbsorbed: 0,
      indomitableTriggered: false,
      authorityTriggered: false,
      reviveTriggered: false,
      died: false,
    };
  }

  if (defender.nullifyRemaining > 0 && !options?.isDot) {
    defender.nullifyRemaining -= 1;
    return {
      damageDealt: 0,
      shieldAbsorbed: 0,
      indomitableTriggered: false,
      authorityTriggered: false,
      reviveTriggered: false,
      died: false,
    };
  }

  let remaining = amount;
  let shieldAbsorbed = 0;
  if (defender.shield > 0) {
    shieldAbsorbed = Math.min(defender.shield, remaining);
    defender.shield -= shieldAbsorbed;
    remaining -= shieldAbsorbed;
  }

  defender.currentHp = Math.max(0, defender.currentHp - remaining);

  let indomitableTriggered = false;
  let authorityTriggered = false;
  let reviveTriggered = false;
  let died = false;

  if (defender.indomitableActive) {
    if (options?.isExecution) {
      defender.indomitableActive = false;
      defender.indomitableRemaining = 0;
      defender.currentHp = 0;
      defender.alive = false;
      defender.deathCounted += 1;
      died = true;
    } else {
      defender.indomitableRemaining = Math.max(0, defender.indomitableRemaining - 1);
      if (defender.indomitableRemaining === 0) {
        defender.indomitableActive = false;
        defender.currentHp = 0;
        defender.alive = false;
        defender.deathCounted += 1;
        died = true;
      } else {
        defender.currentHp = Math.max(1, defender.currentHp);
      }
    }
  } else if (defender.currentHp <= 0) {
    if (defender.authorityReady) {
      defender.authorityReady = false;
      defender.currentHp = 1;
      authorityTriggered = true;
    } else if ((defender.config.survival?.indomitableHits ?? 0) > 0) {
      defender.indomitableActive = true;
      defender.indomitableRemaining = defender.config.survival!.indomitableHits!;
      defender.currentHp = 1;
      defender.deathCounted += 1; // Verified rule: Indomitable counts as 1 kill/death!
      indomitableTriggered = true;
      if (defender.config.survival?.indomitableHealAtkPct) {
        const stats = computeCombatStats(defender, defenderForm);
        const rawHeal = Math.floor(stats.atk * defender.config.survival.indomitableHealAtkPct);
        applyHealToUnit(defender, defenderForm, rawHeal);
      }
    } else if (defender.reviveReady) {
      defender.reviveReady = false;
      clearDebuffs(defender); // Verified rule: death clears debuffs before revive
      const ratio = defender.config.survival?.reviveHpRatio ?? 1.0;
      defender.currentHp = Math.floor(defender.maxHp * ratio);
      defender.deathCounted += 1; // Verified rule: Revive counts as 1 kill/death!
      if (defender.config.survival?.reviveAwakeningGauge) {
        defender.awakeningGauge += defender.config.survival.reviveAwakeningGauge;
      }
      reviveTriggered = true;
    } else {
      defender.currentHp = 0;
      defender.alive = false;
      defender.deathCounted += 1;
      died = true;
    }
  }

  return {
    damageDealt: amount,
    shieldAbsorbed,
    indomitableTriggered,
    authorityTriggered,
    reviveTriggered,
    died,
  };
}

export function applyHealToUnit(
  unit: UnitRuntimeState,
  formation: FormationKey,
  rawHeal: number,
): number {
  if (!unit.alive) return 0;
  const stats = computeCombatStats(unit, formation);
  if (stats.healBlocked) return 0;
  const effective = Math.floor(rawHeal * Math.max(0, 1 - stats.healDownPct / 100));
  unit.currentHp = Math.min(unit.maxHp, unit.currentHp + effective);
  return effective;
}

export function initUnitRuntime(config: UnitConfig, formation: FormationKey): UnitRuntimeState {
  const unit: UnitRuntimeState = {
    config,
    maxHp: 1,
    currentHp: 1,
    shield: 0,
    alive: true,
    deathCounted: 0,
    indomitableActive: false,
    indomitableRemaining: 0,
    authorityReady: Boolean(config.survival?.authorityReady),
    reviveReady: Boolean(config.survival?.reviveReady),
    nullifyRemaining: config.survival?.nullifyHits ?? 0,
    awakeningGauge: 0,
    modifiers: [],
  };
  const snap = computeCombatStats(unit, formation);
  unit.maxHp = snap.maxHp;
  unit.currentHp = snap.maxHp;
  return unit;
}

export function runReplay(fixture: ReplayFixture): ReplayReport {
  const units = new Map<string, UnitRuntimeState>();
  const getForm = (side: "ally" | "enemy") =>
    side === "ally" ? fixture.allyFormation : fixture.enemyFormation;

  for (const cfg of fixture.units) {
    units.set(cfg.id, initUnitRuntime(cfg, getForm(cfg.side)));
  }

  for (const initMod of fixture.initialModifiers ?? []) {
    for (const tid of initMod.targetIds) {
      const u = units.get(tid);
      if (u) addModifierToUnit(u, initMod.modifier);
    }
  }

  // Refresh maxHp after initial permanent HP% modifiers if any
  for (const u of units.values()) {
    const snap = computeCombatStats(u, getForm(u.config.side));
    u.maxHp = snap.maxHp;
    u.currentHp = snap.maxHp;
  }

  const rows: ReplayCheckRow[] = [];
  let currentTurn = 0;

  const recordNumericCheck = (
    step: string,
    time: string,
    eventLabel: string,
    target: UnitRuntimeState,
    metric: string,
    predicted: number,
    expected: number,
    tolerance = 2,
  ) => {
    const diff = predicted - expected;
    const pass = Math.abs(diff) <= tolerance;
    rows.push({
      step,
      time,
      eventLabel,
      targetName: target.config.name,
      metric,
      predicted,
      expected,
      diff: diff === 0 ? "0" : `${diff > 0 ? "+" : ""}${diff}`,
      pass,
      hpAfter: `${target.currentHp}/${target.maxHp}`,
      shieldAfter: target.shield,
    });
  };

  const recordBoolCheck = (
    step: string,
    time: string,
    eventLabel: string,
    target: UnitRuntimeState,
    metric: string,
    predicted: boolean,
    expected: boolean,
  ) => {
    rows.push({
      step,
      time,
      eventLabel,
      targetName: target.config.name,
      metric,
      predicted,
      expected,
      diff: predicted === expected ? "일치" : "불일치",
      pass: predicted === expected,
      hpAfter: `${target.currentHp}/${target.maxHp}`,
      shieldAfter: target.shield,
    });
  };

  for (const ev of fixture.events) {
    const tStr = ev.time ?? "-";
    if (ev.type === "add_modifier") {
      for (const tid of ev.targetIds) {
        const u = units.get(tid);
        if (u) addModifierToUnit(u, ev.modifier);
      }
    } else if (ev.type === "remove_modifier") {
      for (const tid of ev.targetIds) {
        const u = units.get(tid);
        if (u) u.modifiers = u.modifiers.filter((m) => m.id !== ev.modifierId);
      }
    } else if (ev.type === "hp_convert") {
      const target = units.get(ev.targetId);
      if (target && target.alive) {
        const converted = Math.floor(target.maxHp * ev.ratio);
        if (converted < target.currentHp) {
          target.currentHp = converted;
        }
      }
    } else if (ev.type === "attack") {
      const caster = units.get(ev.casterId);
      if (!caster) continue;
      if (ev.actionKind === "basic") {
        currentTurn += 1;
      }
      if (ev.expectedTurn !== undefined) {
        recordNumericCheck(
          `T${currentTurn}`,
          tStr,
          `${caster.config.name} ${ev.skillName}`,
          caster,
          "턴 번호",
          currentTurn,
          ev.expectedTurn,
          0,
        );
      }
      for (const hit of ev.hits) {
        const target = units.get(hit.targetId);
        if (!target) continue;
        const dmg = computeHitDamage(
          caster,
          target,
          getForm(caster.config.side),
          getForm(target.config.side),
          hit,
        );
        const outcome = applyDamageToUnit(target, getForm(target.config.side), dmg, {
          isExecution: hit.isExecution,
        });
        if (hit.expectedDamage !== undefined) {
          recordNumericCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.skillName}`,
            target,
            "데미지",
            outcome.damageDealt,
            hit.expectedDamage,
            hit.tolerance ?? 3,
          );
        }
        if (hit.expectedTargetDead !== undefined) {
          recordBoolCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.skillName}`,
            target,
            "사망",
            !target.alive,
            hit.expectedTargetDead,
          );
        }
        if (hit.expectedIndomitableTriggered !== undefined) {
          recordBoolCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.skillName}`,
            target,
            "불굴 발동",
            outcome.indomitableTriggered,
            hit.expectedIndomitableTriggered,
          );
        }
        if (hit.expectedAuthorityTriggered !== undefined) {
          recordBoolCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.skillName}`,
            target,
            "권능 발동",
            outcome.authorityTriggered,
            hit.expectedAuthorityTriggered,
          );
        }
        if (hit.expectedReviveTriggered !== undefined) {
          recordBoolCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.skillName}`,
            target,
            "부활 발동",
            outcome.reviveTriggered,
            hit.expectedReviveTriggered,
          );
        }
      }
    } else if (ev.type === "dot_tick") {
      const caster = units.get(ev.casterId);
      const target = units.get(ev.targetId);
      if (!caster || !target) continue;
      const dmg = computeDotDamage(
        caster,
        target,
        getForm(caster.config.side),
        getForm(target.config.side),
        ev.dotType,
        ev.coeff,
        ev.attackType,
      );
      applyDamageToUnit(target, getForm(target.config.side), dmg, { isDot: true });
      if (ev.expectedDamage !== undefined) {
        recordNumericCheck(
          ev.step,
          tStr,
          `${caster.config.name} ${ev.dotName}`,
          target,
          "도트 피해",
          dmg,
          ev.expectedDamage,
          ev.tolerance ?? 2,
        );
      }
      if (ev.expectedTargetDead !== undefined) {
        recordBoolCheck(
          ev.step,
          tStr,
          `${caster.config.name} ${ev.dotName}`,
          target,
          "사망",
          !target.alive,
          ev.expectedTargetDead,
        );
      }
    } else if (ev.type === "heal") {
      const caster = units.get(ev.casterId);
      if (!caster) continue;
      const cStats = computeCombatStats(caster, getForm(caster.config.side));
      const rawHeal =
        ev.basis === "caster_max_hp"
          ? Math.floor(caster.maxHp * ev.coeff)
          : ev.basis === "caster_atk"
            ? Math.floor(cStats.atk * ev.coeff)
            : ev.coeff;
      for (const tid of ev.targetIds) {
        const target = units.get(tid);
        if (!target) continue;
        const applied = applyHealToUnit(target, getForm(target.config.side), rawHeal);
        if (ev.expectedHeal !== undefined) {
          recordNumericCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.label}`,
            target,
            "회복",
            applied,
            ev.expectedHeal,
            ev.tolerance ?? 2,
          );
        }
      }
    } else if (ev.type === "shield") {
      const caster = units.get(ev.casterId);
      if (!caster) continue;
      const cStats = computeCombatStats(caster, getForm(caster.config.side));
      const shieldAmt =
        ev.basis === "caster_max_hp"
          ? Math.floor(caster.maxHp * ev.coeff)
          : ev.basis === "caster_atk"
            ? Math.floor(cStats.atk * ev.coeff)
            : ev.coeff;
      for (const tid of ev.targetIds) {
        const target = units.get(tid);
        if (!target || !target.alive) continue;
        target.shield = Math.max(target.shield, shieldAmt);
        if (ev.expectedShield !== undefined) {
          recordNumericCheck(
            ev.step,
            tStr,
            `${caster.config.name} ${ev.label}`,
            target,
            "보호막",
            target.shield,
            ev.expectedShield,
            ev.tolerance ?? 2,
          );
        }
      }
    } else if (ev.type === "hp_swap") {
      const src = units.get(ev.sourceId);
      const dst = units.get(ev.targetId);
      if (src && dst && dst.currentHp > src.currentHp) {
        const tmp = src.currentHp;
        src.currentHp = Math.min(src.maxHp, dst.currentHp);
        dst.currentHp = Math.min(dst.maxHp, tmp);
      }
    }
  }

  let allyDeaths = 0;
  let enemyDeaths = 0;
  for (const u of units.values()) {
    if (u.config.side === "ally") allyDeaths += u.deathCounted;
    else enemyDeaths += u.deathCounted;
  }

  const passedChecks = rows.filter((r) => r.pass).length;
  return {
    fixtureId: fixture.id,
    title: fixture.title,
    totalChecks: rows.length,
    passedChecks,
    failedChecks: rows.length - passedChecks,
    rows,
    deathCounts: { ally: allyDeaths, enemy: enemyDeaths },
  };
}
