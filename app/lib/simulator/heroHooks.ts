import { computeUnitCombatSnapshot } from "./formulas";
import type { SeededRng } from "./prng";
import type {
  BattleEffectNote,
  BattleEventLog,
  CompiledModifierTemplate,
  CompiledSkillSpec,
  FifoModifier,
  PermanentModifier,
  UnitState,
} from "./simTypes";

export interface HookRuntime {
  units: UnitState[];
  rng: SeededRng;
  turn: number;
  elapsedSec: number;
  addFifoMod: (
    target: UnitState,
    sourceUnitId: string,
    tpl: CompiledModifierTemplate
  ) => boolean;
  addPermMod: (target: UnitState, mod: PermanentModifier) => void;
  applyHeal: (caster: UnitState, target: UnitState, amount: number, label: string) => number;
  applyShield: (
    target: UnitState,
    amount: number,
    turns: number,
    sourceUnitId: string,
    label: string
  ) => void;
  applyDirectFixedDamage: (
    attacker: UnitState,
    defender: UnitState,
    amount: number,
    label: string,
    isPenetrate?: boolean
  ) => number;
  reduceCooldowns: (target: UnitState, sec: number) => void;
  increaseCooldowns: (target: UnitState, sec: number) => void;
  gainAwakening: (target: UnitState, amount: number) => void;
  cleanseCC: (target: UnitState, maxCount?: number) => number;
  triggerFreeSkill: (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reason: "chain" | "counter" | "passive",
    label: string,
    powerScale?: number
  ) => void;
  enqueueInterrupt: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  enqueuePostAction: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  pushLog: (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState
  ) => void;
  addEffectNote?: (kind: BattleEffectNote["kind"], text: string) => void;
}

function getAllies(rt: HookRuntime, unit: UnitState, aliveOnly = true): UnitState[] {
  return rt.units.filter(
    (u) => u.spec.side === unit.spec.side && (!aliveOnly || u.alive)
  );
}

function getEnemies(rt: HookRuntime, unit: UnitState, aliveOnly = true): UnitState[] {
  return rt.units.filter(
    (u) => u.spec.side !== unit.spec.side && (!aliveOnly || u.alive)
  );
}

export function isDelayedBuff(mod: FifoModifier): boolean {
  return mod.key === "delayed_atk_nullify" || mod.label.includes("지연 버프");
}

/**
 * Trigger effect when a delayed buff expires by turn countdown or turn reduction
 * (never when directly dispelled).
 */
export function onFifoModifierExpired(
  rt: HookRuntime,
  unit: UnitState,
  mod: FifoModifier,
  reason: "natural_tick" | "turn_reduction" | "dispel"
): void {
  if (!unit.alive) return;
  if (reason === "dispel") return;

  if (isDelayedBuff(mod)) {
    unit.nullifyHitsRemaining = Math.max(unit.nullifyHitsRemaining, 3);
    rt.addFifoMod(unit, mod.sourceUnitId, {
      key: "delayed_phys_atk_25",
      label: "지연 물리 공격력 증가",
      kind: "buff",
      stat: "phys_atk_pct",
      value: 25,
      turns: 2,
      baseChance: 100,
    });
    rt.pushLog(
      "survival",
      `${unit.spec.name} 지연 버프 발동`,
      "모든 피해 무효화 3회 + 물리 공격력 25% (2턴) 획득",
      unit
    );
  }
  if (mod.stat === "guardian_spirit" || mod.key.includes("guardian_spirit") || mod.label.includes("수호령")) {
    rt.addFifoMod(unit, mod.sourceUnitId, {
      key: "guardian_spirit_all_imm",
      label: "수호령 모든 피해 면역",
      kind: "buff",
      stat: "all_immunity",
      value: 1,
      turns: 2,
      baseChance: 100,
    });
    rt.addFifoMod(unit, mod.sourceUnitId, {
      key: "guardian_spirit_cc_imm",
      label: "수호령 행동 제어 면역",
      kind: "buff",
      stat: "cc_immunity",
      value: 1,
      turns: 2,
      baseChance: 100,
    });
    rt.pushLog(
      "survival",
      `${unit.spec.name} 수호령 발동`,
      "모든 피해 면역 + 행동 제어 면역 (2턴) 획득",
      unit
    );
  }
}

/**
 * Stage 0: Game start hero-specific passives & buffs before the first turn.
 */
function getEffectiveRoleCount(rt: HookRuntime, unit: UnitState, roleKeyword: string): number {
  const allies = getAllies(rt, unit, false);
  const rawCount = allies.filter((a) => a.spec.role.includes(roleKeyword)).length;
  const hasRoleSupport = allies.some((a) => a.spec.hasRoleSupportBonus);
  if (hasRoleSupport) {
    const req = allies.length <= 3 ? 2 : 3;
    if (rawCount >= req) return rawCount + 1;
  }
  return rawCount;
}

export function onBattleStartHeroHook(rt: HookRuntime, unit: UnitState): void {
  const name = unit.spec.name;
  const allies = getAllies(rt, unit, true);
  const enemies = getEnemies(rt, unit, true);

  if (name === "카마도 탄지로") {
    // 6초월 시 전투 시작부터 내비치는 세계(관통 + 약공 100%)
    if (unit.spec.transcendence >= 6) {
      rt.addPermMod(unit, {
        key: "tanjiro_transparent_world",
        groupKey: "passive_transparent",
        label: "내비치는 세계(관통/약공)",
        kind: "buff",
        stat: "weak_rate_pct",
        value: 100,
      });
      (unit as UnitState & { _alwaysPenetrate?: boolean })._alwaysPenetrate = true;
    }
    // 공격형 아군 지연 버프(2턴)
    for (const a of allies) {
      if (a.spec.role.includes("공격")) {
        rt.addFifoMod(a, unit.spec.unitId, {
          key: "delayed_atk_nullify",
          label: "지연 버프",
          kind: "buff",
          stat: "special_delayed",
          value: 1,
          turns: 2,
          baseChance: 100,
        });
      }
    }
  } else if (name === "루디") {
    // 전열(또는 아군) 링크 부여 및 방어력 증가 오라
    const linkTargets = allies.filter((a) => a.spec.row === "front");
    const effective = linkTargets.length > 0 ? linkTargets : allies;
    for (const a of effective) {
      rt.addFifoMod(a, unit.spec.unitId, {
        key: "rudy_link",
        label: "링크",
        kind: "buff",
        stat: "link",
        value: 1,
        turns: 3,
        baseChance: 100,
      });
    }
    for (const a of allies) {
      rt.addPermMod(a, {
        key: "rudy_def_aura",
        groupKey: "aura_def_pct",
        label: "루디 방어력 증가",
        kind: "buff",
        stat: "def_pct",
        value: 24,
      });
    }
  } else if (name === "겔리두스") {
    for (const a of allies) {
      rt.addPermMod(a, {
        key: "gelidus_res",
        groupKey: "aura_effect_resist",
        label: "겔리두스 효과 저항",
        kind: "buff",
        stat: "effect_resist_pct",
        value: 30,
      });
    }
  } else if (name === "라드그리드") {
    const shieldVal = Math.floor(unit.maxHp * 0.25);
    for (const a of allies) {
      rt.applyShield(a, shieldVal, 2, unit.spec.unitId, "라드그리드 개시 보호막");
      if (a.spec.unitId !== unit.spec.unitId && a.spec.row === "back" && a.spec.role.includes("만능")) {
        if (!a.permanentMods.some((m) => m.stat === "guard_protected")) {
          a.customCounters["guarded_by_slot"] = unit.spec.slot;
          a.fifoMods = a.fifoMods.filter((m) => m.stat !== "link");
          rt.addPermMod(a, {
            key: "radgrid_guard",
            groupKey: "passive_guard",
            label: "라드그리드 방호",
            kind: "buff",
            stat: "guard_protected",
            value: 1,
          });
        }
      }
    }
  } else if (name === "토미오카 기유") {
    rt.addPermMod(unit, {
      key: "giyu_pain_endurance",
      groupKey: "passive_pain_endurance",
      label: "고통 감내",
      kind: "buff",
      stat: "pain_endurance",
      value: 1,
    });
    for (const a of allies) {
      if (a.spec.unitId !== unit.spec.unitId && a.spec.row === "back" && a.spec.role.includes("만능")) {
        if (!a.permanentMods.some((m) => m.stat === "guard_protected")) {
          a.customCounters["guarded_by_slot"] = unit.spec.slot;
          a.fifoMods = a.fifoMods.filter((m) => m.stat !== "link");
          rt.addPermMod(a, {
            key: "giyu_guard",
            groupKey: "passive_guard",
            label: "기유 방호",
            kind: "buff",
            stat: "guard_protected",
            value: 1,
          });
        }
      }
    }
  } else if (name === "하연") {
    rt.addPermMod(unit, {
      key: "hayeon_role_support",
      groupKey: "passive_role_support",
      label: "아군 역할 지원",
      kind: "buff",
      stat: "role_support",
      value: 1,
    });
    rt.addPermMod(unit, {
      key: "hayeon_cover",
      groupKey: "passive_cover",
      label: "엄호 [63%]",
      kind: "buff",
      stat: "dr_pct",
      value: 10,
    });
  } else if (name === "선란") {
    const supTurns = unit.spec.transcendence >= 6 ? 3 : 2;
    rt.addFifoMod(unit, unit.spec.unitId, {
      key: "seonran_superiority",
      label: "우위",
      kind: "buff",
      stat: "superiority",
      value: 1,
      turns: supTurns,
      baseChance: 100,
      undispellable: true,
    });
    if (unit.spec.transcendence >= 6) {
      unit.customCounters["gwimyeon_stacks"] = 3;
      rt.addPermMod(unit, {
        key: "seonran_gwimyeon_phys",
        groupKey: "passive_gwimyeon",
        label: "귀면 (3중첩)",
        kind: "buff",
        stat: "phys_atk_pct",
        value: 21,
      });
      rt.addPermMod(unit, {
        key: "seonran_gwimyeon_cdmg",
        groupKey: "passive_gwimyeon_cdmg",
        label: "귀면 치피 (3중첩)",
        kind: "buff",
        stat: "crit_dmg_pct",
        value: 30,
      });
    }
  } else if (name === "밀리아") {
    for (const a of allies) {
      if (a.spec.attackType === "magic") {
        rt.addPermMod(a, {
          key: "melia_magic_aura",
          groupKey: "aura_magic_atk",
          label: "밀리아 마법력 지원",
          kind: "buff",
          stat: "magic_atk_pct",
          value: 20,
        });
      }
    }
  } else if (name === "윤건") {
    if (getEffectiveRoleCount(rt, unit, "마법") >= 3) {
      unit.customCounters["yungun_magic3"] = 1;
      rt.addPermMod(unit, {
        key: "yungun_blessing",
        groupKey: "passive_blessing",
        label: "축복 (피해 상한 25%)",
        kind: "buff",
        stat: "blessing_cap_pct",
        value: 25,
      });
      rt.addPermMod(unit, {
        key: "yungun_crit50",
        groupKey: "passive_yungun_crit",
        label: "윤건 치명타 확률 증가",
        kind: "buff",
        stat: "crit_rate_pct",
        value: 50,
      });
      rt.addPermMod(unit, {
        key: "yungun_weak50",
        groupKey: "passive_yungun_weak",
        label: "윤건 약점 공격 확률 증가",
        kind: "buff",
        stat: "weak_rate_pct",
        value: 50,
      });
      const shieldVal = Math.floor(unit.spec.s1Atk * 1.85);
      rt.applyShield(unit, shieldVal, 3, unit.spec.unitId, "신지의 관료 보호막");
    }
  } else if (name === "아일린") {
    for (const a of allies) {
      rt.addPermMod(a, {
        key: "eileene_phys_aura",
        groupKey: "aura_phys_atk",
        label: "아일린 물리 공격력",
        kind: "buff",
        stat: "phys_atk_pct",
        value: 24,
      });
    }
  } else if (name === "연희") {
    for (const e of enemies) {
      rt.addPermMod(e, {
        key: "yeonhee_magic_vuln",
        groupKey: "debuff_magic_vuln",
        label: "연희 마법 취약",
        kind: "debuff",
        stat: "magic_vuln_pct",
        value: 20,
      });
    }
  } else if (name === "여포") {
    if (getEffectiveRoleCount(rt, unit, "공격") >= 3) {
      const capPct = 25;
      rt.addPermMod(unit, {
        key: "lubu_blessing",
        groupKey: "passive_blessing",
        label: `축복 (피해 상한 ${capPct}%)`,
        kind: "buff",
        stat: "blessing_cap_pct",
        value: capPct,
      });
    }
    for (const a of allies) {
      rt.addPermMod(a, {
        key: "lubu_yongimumo_phys",
        groupKey: "aura_phys_atk",
        label: "용이무모 (물공+31%)",
        kind: "buff",
        stat: "phys_atk_pct",
        value: 31,
      });
      rt.addPermMod(a, {
        key: "lubu_yongimumo_mag",
        groupKey: "aura_yongimumo_mag",
        label: "용이무모 (마공-90%)",
        kind: "debuff",
        stat: "magic_atk_pct",
        value: -90,
      });
    }
  } else if (name === "아가츠마 젠이츠") {
    unit.nullifyHitsRemaining = Math.max(unit.nullifyHitsRemaining, 2);
  } else if (name === "프레이야") {
    unit.nullifyHitsRemaining = Math.max(unit.nullifyHitsRemaining, 3);
    if (unit.spec.transcendence >= 2) {
      unit.customCounters["freya_divinity"] = 4;
      rt.addPermMod(unit, {
        key: "freya_divinity",
        groupKey: "passive_freya_divinity",
        label: "신성 (4중첩)",
        kind: "buff",
        stat: "magic_atk_pct",
        value: 20,
      });
    }
  }
}

/**
 * Dynamic conditional multiplier before damage hits target.
 */
export function getPreHitConditionalMult(
  attacker: UnitState,
  defender: UnitState,
  skill: CompiledSkillSpec
): { condMult: number; forcePenetrate: boolean; extraIgnoreDefPct: number; extraAtkCoeff: number } {
  const name = attacker.spec.name;
  let condMult = 1.0;
  let forcePenetrate =
    skill.isPenetrate || Boolean((attacker as UnitState & { _alwaysPenetrate?: boolean })._alwaysPenetrate);
  let extraIgnoreDefPct = 0;
  let extraAtkCoeff = 0;

  // 선란 [연환참]: 귀면 3중첩당 타격 계수 +19% (예: 기본 51% + 3중첩당 19%)
  if (name === "선란" && skill.name.includes("연환참")) {
    const gwimyeon = attacker.customCounters["gwimyeon_stacks"] ?? 0;
    extraAtkCoeff += Math.floor(gwimyeon / 3) * 0.19;
  }

  // 카마도 탄지로: 원무일섬(skill2) 디버프 1개당 4% 추가 피해(최대 8개 = +32%)
  if (name === "카마도 탄지로" && skill.slot === "skill2") {
    const debuffStacks = Math.min(
      8,
      defender.fifoMods.filter((m) => m.kind === "debuff" || m.kind === "dot" || m.kind === "cc").length
    );
    condMult += debuffStacks * 0.04;
  }

  // 코쵸우 시노부: 중독 걸린 적 대상 추가 피해
  if (name === "코쵸우 시노부") {
    const poisonStacks = defender.fifoMods
      .filter((m) => m.stat === "poison")
      .reduce((acc, m) => acc + Math.max(1, m.stacks), 0);
    if (poisonStacks > 0) {
      condMult += Math.min(0.4, poisonStacks * 0.12);
    }
  }

  // 파이 / 이브: 화상/작열 대상 추가 피해
  if (name === "파이" || name === "이브") {
    const hasBurn = defender.fifoMods.some((m) => m.stat === "burn" || m.stat === "flame");
    if (hasBurn) condMult += 0.25;
  }

  // 겔리두스: 빙결 대상 추가 피해
  if (name === "겔리두스") {
    const hasFreeze = defender.fifoMods.some((m) => m.stat === "freeze");
    if (hasFreeze) condMult += 0.3;
  }

  // 여포 / 아가츠마 젠이츠: 낮은 생명력 적 처형성 보정
  if ((name === "여포" || name === "아가츠마 젠이츠") && defender.hp / Math.max(1, defender.maxHp) <= 0.45) {
    condMult += 0.2;
  }

  // 델론즈 강림 상태 강화
  if (name === "델론즈" && attacker.transformed) {
    condMult += 0.25;
    extraIgnoreDefPct += 20;
  }

  // 밀리아 결정 폭발 / 방무 보정
  if (name === "밀리아" && skill.slot === "skill2") {
    extraIgnoreDefPct += 25;
  }

  // 대상의 현재 생명력 비율 비례 피해량 증가 (예: 윤건 신속연사 최대 50%) — 생명력 전환 후 최신 HP 반영
  if (skill.hpRatioDmgUpMaxPct && skill.hpRatioDmgUpMaxPct > 0) {
    const curHpRatio = Math.max(0, Math.min(1, defender.hp / Math.max(1, defender.maxHp)));
    condMult *= 1 + (skill.hpRatioDmgUpMaxPct / 100) * curHpRatio;
  }

  return { condMult, forcePenetrate, extraIgnoreDefPct, extraAtkCoeff };
}

/**
 * Post-skill additional hero effects (cooldown reset on kill, fixed dmg, crystal, dispel bonuses, etc.)
 */
export function onSkillResolvedHeroHook(
  rt: HookRuntime,
  caster: UnitState,
  skill: CompiledSkillSpec,
  hitTargets: UnitState[],
  killedTargets: UnitState[],
  dispelledCount: number
): void {
  const name = caster.spec.name;

  // 1. 직접 공격 대상 처치 시 스킬 쿨타임 초기화 (탄지로 원무일섬, 파이 염룡의 연주, 란드그리드, 린, 차해인 등)
  if (killedTargets.length > 0 && (skill.resetCdOnKill || skill.rawExcerpt.includes("적군 사망 시 스킬 쿨타임 초기화"))) {
    caster.cooldowns[skill.skillId] = 0;
    rt.pushLog("skill", `${name} 처치 쿨초`, `[${skill.name}] 직접 대상 처치로 쿨타임 초기화`, caster);
  }

  // 1-B. 직접 공격 대상 처치 시 연속 발동 (델론즈 죽음의 일격, 윤건, 이브, 프레이야, 여포, 브란즈&브란셀, 바엘, 실베스타, 젠이츠, 아리스, 쥬다스, 탄지로, 키리엘, 발리스타)
  // 중요: 링크·방호로 비타겟 적이 대신 죽은 경우(killedTargets 비어 있음)에는 연쇄 미발동!
  if (killedTargets.length > 0 && skill.chainOnKill && !skill.skillId.includes("_chain")) {
    const ch = skill.chainOnKill;
    const targetSkill = ch.targetSkillName
      ? caster.spec.activeSkills.find((s) => s.name === ch.targetSkillName) ?? skill
      : skill;
    const scaledSkill: CompiledSkillSpec = {
      ...targetSkill,
      skillId: `${targetSkill.skillId}_chain_${Math.round(ch.powerScale * 100)}`,
    };
    const pctLabel = Math.round(ch.powerScale * 100);
    rt.enqueuePostAction(() => {
      if (!caster.alive || caster.fifoMods.some((m) => m.kind === "cc")) return;
      rt.triggerFreeSkill(
        caster,
        scaledSkill,
        "chain",
        `${name} 연쇄 [${targetSkill.name}] (${pctLabel}% 위력)`,
        ch.powerScale
      );
    }, caster.spec.unitId, `${name} 연쇄 [${targetSkill.name}]`);
  }

  // 2. 관우 진두지휘 / 루시 신내림: 해제한 디버프 1개당 지속 회복 부여
  if ((name === "관우" || name === "루시") && dispelledCount > 0) {
    const allies = getAllies(rt, caster, true);
    for (const a of allies) {
      rt.addFifoMod(a, caster.spec.unitId, {
        key: `${name}_dispel_hot`,
        label: "지속 회복",
        kind: "hot",
        stat: "continuous_heal",
        value: 15,
        turns: 2,
        baseChance: 100,
      });
    }
    rt.pushLog(
      "hot",
      `${name} 디버프 해제 후속`,
      `디버프 ${dispelledCount}개 해제 -> 아군 지속 회복(2턴) 부여`,
      caster
    );
  }

  // 3. 밀리아: 수정 결정 / 수정 공명은 컴파일된 스킬 효과 및 피격·도트 파이프라인에서 정식 처리됨

  // 4. 클레미스 / 하연: 아군 전체 쿨타임 감소 보정
  if (name === "클레미스" && skill.reduceAllyCdSec === 0 && skill.slot !== "basic") {
    for (const a of getAllies(rt, caster, true)) {
      rt.reduceCooldowns(a, 10);
    }
  }

  // 5. 윤건 마법형 3인 2회마다 3인 관통 (무효화 획득은 평타/스킬 선언 시 인터럽트로 선처리)
  // 연쇄 스킬(_chain)은 앞선 스킬의 연장(하나의 스킬 사용)이므로 신지의 관료 2회 카운트에 추가 누적하지 않음
  if (name === "윤건") {
    if (caster.customCounters["yungun_magic3"] && !skill.skillId.includes("_chain") && !skill.skillId.includes("_yungun_aoe")) {
      if (skill.slot !== "passive") {
        const actCnt = (caster.customCounters["yungun_act_cnt"] || 0) + 1;
        if (actCnt >= 2) {
          caster.customCounters["yungun_act_cnt"] = 0;
          const yungunBonus: CompiledSkillSpec = {
            ...caster.spec.basicSkill,
            skillId: `${caster.spec.heroId}_yungun_aoe`,
            slot: "passive",
            name: "신지의 관료(추격)",
            targetKind: "enemies_n",
            targetCount: 3,
            hits: 1,
            atkCoeffPerHit: 0.75,
            defCoeffPerHit: 0,
            casterMaxHpCoeffPerHit: 0,
            targetMaxHpCoeffPerHit: 0.22,
            targetMaxHpAtkCap: 3.0,
            isPenetrate: true,
            appliedModifiers: [],
          };
          rt.enqueuePostAction(() => {
            if (!caster.alive || caster.fifoMods.some((m) => m.kind === "cc")) return;
            rt.triggerFreeSkill(caster, yungunBonus, "chain", "윤건 2회 행동 [신지의 관료] 3인 관통");
          }, caster.spec.unitId, "윤건 [신지의 관료] 추격");
        } else {
          caster.customCounters["yungun_act_cnt"] = actCnt;
        }
      }
    }
  }

  // 5-2. 겔리두스: 자신의 모든 공격(평타/스킬) 2회 발동 시 적군 3명 물리 60% + 방어 65% 피해 + 빙극 75% (2턴)
  if (
    name === "겔리두스" &&
    !skill.skillId.includes("_chain") &&
    !skill.skillId.includes("_gelidus_aoe") &&
    skill.slot !== "passive"
  ) {
    const gCnt = (caster.customCounters["gelidus_act_cnt"] || 0) + 1;
    if (gCnt >= 2) {
      caster.customCounters["gelidus_act_cnt"] = 0;
      const gelidusBonus: CompiledSkillSpec = {
        ...caster.spec.basicSkill,
        skillId: `${caster.spec.heroId}_gelidus_aoe`,
        slot: "passive",
        name: "얼음 여왕의 가호(추격)",
        targetKind: "enemies_n",
        targetCount: 3,
        hits: 1,
        atkCoeffPerHit: 0.6,
        defCoeffPerHit: 0.65,
        casterMaxHpCoeffPerHit: 0,
        targetMaxHpCoeffPerHit: 0,
        ignoreDefensePct: 0,
        isPenetrate: false,
        appliedModifiers: [
          {
            side: "enemy",
            mod: {
              key: "gelidus_passive_glacial",
              label: "빙극",
              kind: "cc",
              stat: "glacial_freeze",
              value: 1,
              turns: 2,
              baseChance: 75,
            },
          },
        ],
      };
      rt.enqueuePostAction(() => {
        if (!caster.alive || caster.fifoMods.some((m) => m.kind === "cc")) return;
        rt.triggerFreeSkill(caster, gelidusBonus, "chain", "겔리두스 2회 공격 [얼음 여왕의 가호] 3인 빙극");
      }, caster.spec.unitId, "겔리두스 [얼음 여왕의 가호] 추격");
    } else {
      caster.customCounters["gelidus_act_cnt"] = gCnt;
    }
  }

  // 5-3. 범용 DB micro_ops 기반 패시브 N회 발동 Enqueue 디스패처 (개별 훅이 없는 영웅용 경량 경로)
  const handledActionProcHeroes = new Set(["윤건", "겔리두스", "여포", "선란", "태오", "카일", "프레이야", "브란즈&브란셀"]);
  if (
    !handledActionProcHeroes.has(name) &&
    skill.slot !== "passive" &&
    !skill.skillId.includes("_chain") &&
    !skill.skillId.includes("_db_proc")
  ) {
    const pRaw = caster.spec.passiveRawText || "";
    const mAct = pRaw.match(/자신의\s*(?:모든\s*공격|기본\s*공격|스킬)\s*(\d+)회\s*(?:발동\s*시|발동마다)/);
    if (mAct) {
      const reqN = Math.max(1, Number(mAct[1]));
      const cKey = `db_passive_act_cnt_${caster.spec.heroId}`;
      const cur = (caster.customCounters[cKey] || 0) + 1;
      if (cur >= reqN) {
        caster.customCounters[cKey] = 0;
      } else {
        caster.customCounters[cKey] = cur;
      }
    }
  }

  // 6. 동영 / 바엘 / 연희 / 스쿨드 / 프레이야: 추가 스택/게이지 보정
  if (name === "프레이야" && skill.slot !== "passive" && caster.alive) {
    const prevDiv = caster.customCounters["freya_divinity"] || 0;
    if (prevDiv < 6) {
      const nextDiv = prevDiv + 1;
      caster.customCounters["freya_divinity"] = nextDiv;
      caster.permanentMods = caster.permanentMods.filter((m) => m.groupKey !== "passive_freya_divinity");
      rt.addPermMod(caster, {
        key: "freya_divinity",
        groupKey: "passive_freya_divinity",
        label: `신성 (${nextDiv}중첩)`,
        kind: "buff",
        stat: "magic_atk_pct",
        value: nextDiv * 5,
      });
    }
  }
  if (name === "스쿨드" && skill.slot !== "basic") {
    for (const t of hitTargets) {
      if (t.alive) rt.increaseCooldowns(t, 10);
    }
  }
  if (name === "바엘" && skill.slot !== "basic") {
    for (const t of hitTargets) {
      if (!t.alive) continue;
      rt.applyDirectFixedDamage(caster, t, Math.floor(t.maxHp * 0.08), "바엘 재앙 고정 피해", false);
    }
  }
  if (name === "동영" && skill.slot !== "basic") {
    rt.addFifoMod(caster, caster.spec.unitId, {
      key: "dongyoung_amp",
      label: "동영 피해 증폭",
      kind: "buff",
      stat: "damage_amp_pct",
      value: 18,
      turns: 2,
      baseChance: 100,
    });
  }
  if (name === "아리스" && skill.slot === "skill2") {
    for (const a of getAllies(rt, caster, true)) {
      rt.applyShield(a, Math.floor(caster.maxHp * 0.18), 2, caster.spec.unitId, "아리스 수호 보호막");
    }
  }
}

/**
 * React when an enemy hero dies (tanjiro / lubu indomitable stack gain, etc.)
 */
export function onAnyUnitDiedHeroHook(
  rt: HookRuntime,
  deadUnit: UnitState
): void {
  for (const u of rt.units) {
    if (!u.alive) continue;
    if (u.spec.name === "하연") {
      rt.gainAwakening(u, 11);
    }
  }
  const foesOfDead = rt.units.filter((u) => u.alive && u.spec.side !== deadUnit.spec.side);
  for (const hero of foesOfDead) {
    if (hero.spec.name === "카마도 탄지로" || hero.spec.name === "여포" || hero.spec.name === "동영") {
      const maxHits = hero.initialIndomitableHits ?? 8;
      if (hero.indomitableHitsRemaining > 0 && hero.indomitableHitsRemaining < maxHits) {
        const gain = hero.spec.transcendence >= 2 ? 2 : 1;
        hero.indomitableHitsRemaining = Math.min(maxHits, hero.indomitableHitsRemaining + gain);
        rt.pushLog(
          "survival",
          `${hero.spec.name} 불굴 강화`,
          `적군 사망으로 불굴 피격 횟수 +${gain} (잔여 ${hero.indomitableHitsRemaining}회)`,
          hero
        );
      }
    }
  }
}

/**
 * React when survival (indomitable / authority / immortality / revive) activates.
 */
export function onSurvivalTriggeredHeroHook(
  rt: HookRuntime,
  unit: UnitState,
  kind: "authority" | "revive" | "immortality" | "indomitable"
): void {
  const name = unit.spec.name;
  if (name === "아일린" && (kind === "revive" || kind === "immortality")) {
    const s2 = unit.spec.activeSkills.find((s) => s.slot === "skill2");
    if (s2) {
      rt.enqueueInterrupt(() => {
        if (!unit.alive || unit.fifoMods.some((m) => m.kind === "cc")) return;
        rt.triggerFreeSkill(
          unit,
          s2,
          "chain",
          `${unit.spec.name} ${kind === "revive" ? "부활" : "불사"} 시 [${s2.name}]`
        );
      }, unit.spec.unitId, `${unit.spec.name} [${s2.name}]`);
    }
  } else if (name === "선란" && kind === "revive") {
    rt.addFifoMod(unit, unit.spec.unitId, {
      key: "seonran_superiority",
      label: "우위",
      kind: "buff",
      stat: "superiority",
      value: 1,
      turns: 2,
      baseChance: 100,
      undispellable: true,
    });
    rt.addEffectNote?.("survival", "선란 부활 시 우위 [2턴 지속] 획득");
  } else if (name === "여포" && kind === "revive") {
    rt.reduceCooldowns(unit, 999);
    rt.addEffectNote?.("survival", "여포 부활 시 스킬 쿨타임 초기화");
  } else if (name === "이브" && kind === "authority") {
    // 원문 순서: 1. 모든 디버프 해제 -> 2. 시전자 물리 공격력 40%만큼 생명력 회복 -> 3. 생명력 고정 [2턴 지속]
    rt.enqueuePostAction(() => {
      if (!unit.alive) return;
      let cleansed = 0;
      for (const a of getAllies(rt, unit, true)) {
        cleansed += rt.cleanseCC(a, 99);
      }
      rt.pushLog(
        "passive_proc",
        `${unit.spec.name} 권능 후속 [모든 디버프 해제]`,
        `아군 전체 디버프 해제 처리 (${cleansed}건)`,
        unit
      );
    }, unit.spec.unitId, `${unit.spec.name} [모든 디버프 해제]`);
    rt.enqueuePostAction(() => {
      if (!unit.alive) return;
      const uSnap = computeUnitCombatSnapshot(unit);
      for (const a of getAllies(rt, unit, true)) {
        const aSnap = computeUnitCombatSnapshot(a);
        const healAmt = Math.max(
          0,
          Math.floor(
            uSnap.atk *
              0.4 *
              Math.max(0, 1 + (aSnap.incomingHealPct + aSnap.regeneration - aSnap.healDownPct) / 100)
          )
        );
        rt.applyHeal(unit, a, healAmt, "생명의 기원(권능)");
      }
    }, unit.spec.unitId, `${unit.spec.name} [생명력 40% 회복]`);
    rt.enqueuePostAction(() => {
      if (!unit.alive) return;
      for (const a of getAllies(rt, unit, true)) {
        rt.addFifoMod(a, unit.spec.unitId, {
          key: "eve_auth_hp_lock",
          label: "생명력 고정",
          kind: "buff",
          stat: "hp_lock",
          value: 1,
          turns: 2,
          baseChance: 100,
        });
      }
      rt.pushLog(
        "passive_proc",
        `${unit.spec.name} 권능 후속 [생명력 고정]`,
        `아군 전체 생명력 고정 [2턴 지속] 부여`,
        unit
      );
    }, unit.spec.unitId, `${unit.spec.name} [생명력 고정 2턴]`);
  } else if (name === "하연" && kind === "authority") {
    const enemies = getEnemies(rt, unit, true);
    if (enemies.length > 0) {
      const topEnemy = [...enemies].sort((a, b) => b.hp - a.hp)[0];
      const hayeonPct = unit.hp / Math.max(1, unit.maxHp);
      const enemyPct = topEnemy.hp / Math.max(1, topEnemy.maxHp);
      if (enemyPct > hayeonPct) {
        const nextHayeonHp = Math.max(1, Math.min(unit.maxHp, Math.floor(unit.maxHp * enemyPct)));
        const nextEnemyHp = Math.max(1, Math.min(topEnemy.maxHp, Math.floor(topEnemy.maxHp * hayeonPct)));
        unit.hp = nextHayeonHp;
        topEnemy.hp = nextEnemyHp;
        const canApplyDebuff = (() => {
          const cSnap = computeUnitCombatSnapshot(unit);
          if (cSnap.missRate > 0 && rt.rng.chance(Math.max(0, Math.min(100, cSnap.missRate)))) {
            if (cSnap.weakRate > 0 && rt.rng.chance(Math.max(0, Math.min(100, cSnap.weakRate)))) {
              return true;
            }
            return false;
          }
          return true;
        })();
        if (canApplyDebuff) {
          rt.addFifoMod(topEnemy, unit.spec.unitId, {
            key: "hayeon_auth_heal_block",
            label: "회복 불가",
            kind: "debuff",
            stat: "heal_block",
            value: -1,
            turns: 2,
            baseChance: 100,
          });
          rt.addFifoMod(topEnemy, unit.spec.unitId, {
            key: "hayeon_auth_buff_block",
            label: "버프 차단",
            kind: "debuff",
            stat: "buff_block",
            value: -1,
            turns: 2,
            baseChance: 100,
          });
        }
        const msg = `하연 권능 생명력 교환! ${topEnemy.spec.name}(${Math.round(enemyPct * 100)}%→${Math.round(hayeonPct * 100)}%) ↔ 하연(${Math.round(enemyPct * 100)}%) + 회복불가/버프차단 2턴`;
        rt.addEffectNote?.("survival", msg);
        rt.pushLog("survival", "하연 권능 생명력 교환", msg, unit);
      }
    }
  } else if (name === "카마도 탄지로" && kind === "indomitable") {
    (unit as UnitState & { _alwaysPenetrate?: boolean })._alwaysPenetrate = true;
    rt.addPermMod(unit, {
      key: "tanjiro_transparent_world",
      groupKey: "passive_transparent",
      label: "내비치는 세계(불굴)",
      kind: "buff",
      stat: "weak_rate_pct",
      value: 100,
    });
    rt.addFifoMod(unit, unit.spec.unitId, {
      key: "tanjiro_indom_cdmg",
      label: "불굴 치명타 피해",
      kind: "buff",
      stat: "crit_dmg_pct",
      value: 49,
      turns: 3,
      baseChance: 100,
    });
  }
}

/**
 * Stage 2 & 3 interrupt reactions: threshold passives (HP <= 50%), 1-per-battle CC cleanse,
 * count-triggered chain skills / passive counter bursts.
 */
export function onPostActionInterruptHooks(
  rt: HookRuntime,
  actor: UnitState,
  wasSkill: boolean,
  hitDefenders: UnitState[]
): void {
  const unitsBySpeedSlot = [...rt.units].sort((a, b) => {
    const sa = computeUnitCombatSnapshot(a).speed;
    const sb = computeUnitCombatSnapshot(b).speed;
    if (sb !== sa) return sb - sa;
    return a.spec.slot - b.spec.slot;
  });

  // A. Threshold passives (델론즈 강림, 오목/라드그리드/유이/하연 등 HP 50% 이하 1회)
  for (const u of unitsBySpeedSlot) {
    if (!u.alive || u.thresholdPassiveUsed) continue;
    if (u.hp <= u.maxHp * 0.5) {
      const name = u.spec.name;
      if (name === "델론즈") {
        u.thresholdPassiveUsed = true;
        u.transformed = true;
        u.nullifyHitsRemaining = Math.max(u.nullifyHitsRemaining, 2);
        rt.addFifoMod(u, u.spec.unitId, {
          key: "dellons_advent_atk",
          label: "델론즈 강림",
          kind: "buff",
          stat: "phys_atk_pct",
          value: 35,
          turns: 3,
          baseChance: 100,
          undispellable: true,
        });
        rt.pushLog("survival", "델론즈 강림 발동!", "물리 공격력 35% + 피해 무효화 2회 획득", u);
      } else if (name === "유이" || name === "하연" || name === "라드그리드") {
        u.thresholdPassiveUsed = true;
        const heal = Math.floor(u.maxHp * 0.25);
        rt.applyHeal(u, u, heal, `${name} 위기 회복`);
        rt.applyShield(u, Math.floor(u.maxHp * 0.2), 2, u.spec.unitId, `${name} 위기 보호막`);
      }
    }
  }

  // B. 1/battle self-CC-cleanse passives (윤건, 겔리두스, 아리스, 루디, 토미오카 기유, 유이)
  for (const u of unitsBySpeedSlot) {
    if (!u.alive || !u.ccCleansePassiveAvailable) continue;
    const hasCc = u.fifoMods.some((m) => m.kind === "cc");
    if (!hasCc) continue;
    if (
      u.spec.name === "윤건" ||
      u.spec.name === "겔리두스" ||
      u.spec.name === "아리스" ||
      u.spec.name === "루디" ||
      u.spec.name === "토미오카 기유" ||
      u.spec.name === "유이"
    ) {
      u.ccCleansePassiveAvailable = false;
      rt.enqueueInterrupt(() => {
        if (!u.alive) return;
        if (u.spec.name === "윤건") {
          // 윤건: 모든 디버프 해제 + 행동 제어 면역 2턴
          const before = u.fifoMods.length;
          u.fifoMods = u.fifoMods.filter(
            (m) => m.undispellable || (m.kind !== "cc" && m.kind !== "debuff" && m.kind !== "dot")
          );
          const cleared = before - u.fifoMods.length;
          rt.addFifoMod(u, u.spec.unitId, {
            key: "yungun_cc_immune",
            label: "행동 제어 면역",
            kind: "buff",
            stat: "cc_immunity",
            value: 1,
            turns: 2,
            baseChance: 100,
          });
          rt.pushLog(
            "survival",
            "윤건 상태이상 즉시 해제",
            `전투당 1회 디버프 ${cleared}개 전체 해제 + 행동 제어 면역(2턴) 획득`,
            u
          );
        } else {
          const cleared = rt.cleanseCC(u, 3);
          if (cleared > 0) {
            rt.pushLog(
              "survival",
              `${u.spec.name} 상태이상 해제 패시브`,
              `전투당 1회 CC ${cleared}개 즉시 해제`,
              u
            );
          }
        }
      });
    }
  }

  // C. 피격/행동 누적 카운트 발동 (선란 귀면 스택, 토미오카 기유 / 윤건 / 칼 헤론)
  for (const def of hitDefenders) {
    if (!def.alive) continue;
    if (def.customCounters["revived_this_action"]) {
      def.customCounters["revived_this_action"] = 0;
      continue;
    }

    // 선란: 적의 공격에 3회 적중 당할 시 귀면 1중첩 (최대 6중첩, 공격형 3명 이상 편성 시) -> 후속 enqueue
    if (def.spec.name === "선란" && getEffectiveRoleCount(rt, def, "공격") >= 3) {
      const atkHits = def.customCounters["attack_actions_taken"] || 0;
      const lastChecked = def.customCounters["gwimyeon_last_hit_checked"] || 0;
      if (atkHits >= lastChecked + 3) {
        def.customCounters["gwimyeon_last_hit_checked"] = atkHits - (atkHits % 3);
        rt.enqueuePostAction(() => {
          if (!def.alive) return;
          const curStacks = def.customCounters["gwimyeon_stacks"] || 0;
          if (curStacks < 6) {
            const nextStacks = curStacks + 1;
            def.customCounters["gwimyeon_stacks"] = nextStacks;
            const physMod = def.permanentMods.find((m) => m.key === "seonran_gwimyeon_phys");
            const cdmgMod = def.permanentMods.find((m) => m.key === "seonran_gwimyeon_cdmg");
            if (physMod) {
              physMod.value = nextStacks * 7;
              physMod.label = `귀면 (${nextStacks}중첩)`;
            } else {
              rt.addPermMod(def, {
                key: "seonran_gwimyeon_phys",
                groupKey: "passive_gwimyeon",
                label: `귀면 (${nextStacks}중첩)`,
                kind: "buff",
                stat: "phys_atk_pct",
                value: nextStacks * 7,
              });
            }
            if (cdmgMod) {
              cdmgMod.value = nextStacks * 10;
              cdmgMod.label = `귀면 치피 (${nextStacks}중첩)`;
            } else {
              rt.addPermMod(def, {
                key: "seonran_gwimyeon_cdmg",
                groupKey: "passive_gwimyeon_cdmg",
                label: `귀면 치피 (${nextStacks}중첩)`,
                kind: "buff",
                stat: "crit_dmg_pct",
                value: nextStacks * 10,
              });
            }
            rt.pushLog(
              "passive_proc",
              `선란 귀면 ${nextStacks}중첩`,
              `피격 ${atkHits}회 누적 → 귀면 ${nextStacks}중첩 (물공 +${nextStacks * 7}%, 치피 +${nextStacks * 10}%)`,
              def
            );
            if (nextStacks === 6 && !def.customCounters["gwimyeon_6_triggered"]) {
              def.customCounters["gwimyeon_6_triggered"] = 1;
              const s2 = def.spec.activeSkills.find((s) => s.slot === "skill2");
              if (s2 && !def.fifoMods.some((m) => m.kind === "cc")) {
                rt.triggerFreeSkill(def, s2, "chain", "선란 귀면 6중첩 [무영비검] 발동");
              }
            }
          }
        }, def.spec.unitId, `선란 귀면 중첩`);
      }
    }

    // 라드그리드: 아군이 적의 공격에 5회 적중당할 경우 적군 3명에게 1,485 관통 고정 피해 + 화상
    for (const rad of rt.units.filter((x) => x.alive && x.spec.side === def.spec.side && x.spec.name === "라드그리드")) {
      const teamHitCnt = (rad.customCounters["radgrid_ally_hit_cnt"] || 0) + 1;
      if (teamHitCnt >= 5) {
        rad.customCounters["radgrid_ally_hit_cnt"] = 0;
        const radFixedSkill: CompiledSkillSpec = {
          ...rad.spec.basicSkill,
          skillId: `${rad.spec.heroId}_passive_fixed`,
          slot: "passive",
          name: "준비된 병략(고정피해)",
          targetKind: "enemies_n",
          targetCount: 3,
          hits: 1,
          atkCoeffPerHit: 0,
          defCoeffPerHit: 0,
          casterMaxHpCoeffPerHit: 0,
          targetMaxHpCoeffPerHit: 0,
          fixedDamagePerHit: 1485,
          isPenetrate: true,
          appliedModifiers: [
            {
              side: "enemy",
              mod: {
                key: "burn",
                label: "화상",
                kind: "dot",
                stat: "burn",
                value: 80,
                turns: 2,
                baseChance: 35,
                timing: "after_damage",
                dotBasis: "atk_pct",
                dotAttackType: rad.spec.attackType,
              },
            },
          ],
        };
        rt.enqueuePostAction(() => {
          if (!rad.alive || rad.fifoMods.some((m) => m.kind === "cc")) return;
          rt.triggerFreeSkill(rad, radFixedSkill, "chain", "[패시브] 라드그리드 준비된 병략 고정피해");
        }, rad.spec.unitId, "라드그리드 [준비된 병략]");
      } else {
        rad.customCounters["radgrid_ally_hit_cnt"] = teamHitCnt;
      }
    }
  }

  // D-2. 여포: 기본 공격 2회 혹은 스킬 1회 발동마다 적군 전체 물리 45% 피해
  if (actor.alive && actor.spec.name === "여포" && !actor.fifoMods.some((m) => m.kind === "cc")) {
    let shouldTriggerLubu = false;
    if (wasSkill) {
      shouldTriggerLubu = true;
    } else {
      const bCnt = (actor.customCounters["lubu_basic_cnt"] || 0) + 1;
      if (bCnt >= 2) {
        actor.customCounters["lubu_basic_cnt"] = 0;
        shouldTriggerLubu = true;
      } else {
        actor.customCounters["lubu_basic_cnt"] = bCnt;
      }
    }
    if (shouldTriggerLubu) {
      const lubuAoE: CompiledSkillSpec = {
        ...actor.spec.basicSkill,
        skillId: `${actor.spec.heroId}_passive_aoe`,
        slot: "passive",
        name: "초인적인 힘",
        targetKind: "all_enemies",
        targetCount: 5,
        hits: 1,
        atkCoeffPerHit: 0.45,
        defCoeffPerHit: 0,
        casterMaxHpCoeffPerHit: 0,
        targetMaxHpCoeffPerHit: 0,
        appliedModifiers: [],
      };
      rt.enqueuePostAction(() => {
        if (!actor.alive || actor.fifoMods.some((m) => m.kind === "cc")) return;
        rt.triggerFreeSkill(actor, lubuAoE, "passive", "[패시브] 초인적인 힘 (전체 45%)");
      }, actor.spec.unitId, "여포 [초인적인 힘]");
    }
  }

  // D. 선란 스킬 2회 발동 시 우위 1턴 보충 / 시노부 연계
  if (wasSkill && actor.alive) {
    const isCCed = actor.fifoMods.some((m) => m.kind === "cc");
    if (!isCCed && actor.spec.name === "선란" && actor.skillCount > 0 && actor.skillCount % 2 === 0) {
      const maxTurns = actor.spec.transcendence >= 6 ? 3 : 2;
      const existingSup = actor.fifoMods.find((m) => m.stat === "superiority");
      if (existingSup) {
        existingSup.turnsRemaining = Math.min(maxTurns, existingSup.turnsRemaining + 1);
      } else {
        rt.addFifoMod(actor, actor.spec.unitId, {
          key: "seonran_superiority",
          label: "우위",
          kind: "buff",
          stat: "superiority",
          value: 1,
          turns: 1,
          baseChance: 100,
          undispellable: true,
        });
      }
    }
    if (!isCCed && actor.spec.name === "코쵸우 시노부" && actor.skillCount % 2 === 0) {
      rt.triggerFreeSkill(actor, actor.spec.basicSkill, "chain", `${actor.spec.name} 연계 추격`);
    }
  }
}

export function pickCounterattacker(
  rt: HookRuntime,
  attacker: UnitState,
  hitDefenders: UnitState[]
): UnitState | null {
  // 위장이 적용 중인 대상의 공격은 반격을 발동시키지 않음
  if (attacker.fifoMods.some((m) => m.stat === "camouflage")) return null;

  const seen = new Set<string>();
  const procced: UnitState[] = [];
  for (const d of hitDefenders) {
    if (seen.has(d.spec.unitId)) continue;
    seen.add(d.spec.unitId);
    if (!d.alive || d.spec.side === attacker.spec.side) continue;
    if (d.fifoMods.some((m) => m.kind === "cc")) continue;
    // 모든 영웅 기본 반격 확률은 0% — 실제 반격 패시브/버프/옵션(counter_rate_pct)이 있을 때만 발동
    let counterPct = d.fifoMods
      .filter((m) => m.stat === "counter_rate_pct")
      .reduce((s, m) => s + m.value * Math.max(1, m.stacks), 0);
    counterPct += d.permanentMods
      .filter((m) => m.stat === "counter_rate_pct")
      .reduce((s, m) => s + m.value, 0);

    if (counterPct > 0 && rt.rng.chance(Math.min(100, counterPct))) {
      procced.push(d);
    }
  }
  if (procced.length === 0) return null;
  // 동일 턴에 여러 명(예: 리 + 루디)이 동시에 반격이 터진 경우 그중 1명만 발동
  return procced.length === 1 ? procced[0] : procced[rt.rng.int(procced.length)];
}
