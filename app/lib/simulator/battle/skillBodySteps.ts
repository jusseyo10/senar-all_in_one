// 전투 엔진 (D 3단계): 스킬 본문 처리기 (피해 단계 말고 나머지). 순서는 skillBodyTable.ts 의 표.
// 내용은 옮기기 전(skillExec.ts executeSkillBody)과 같음.
import { computeHealValue, computeShieldValue, computeUnitCombatSnapshot } from "../formulas";
import { pveFloorHp } from "../pve/pveRules";
import { applyModGroup, type SkillBodyRun } from "./skillBodyRun";

/** 1. 부활 (죽은 아군) */
export function stepRevive(r: SkillBodyRun): void {
  const { ctx, caster, skill, targets } = r;
  // 1. Revive dead allies first if this is a revive skill
  if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
    const deadPool = targets.filter((t) => !t.alive);
    const count = skill.reviveMaxCount ?? 1;
    for (const dead of deadPool.slice(0, count)) {
      const txt = ctx.reviveUnitBySkill(dead, { hpRatio: skill.reviveHpRatio, immortalTurns: ctx.skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
      if (skill.reviveCcImmuneTurns) ctx.giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
      ctx.pushLog("survival", `${caster.spec.name} 부활 지원`, txt, caster);
    }
  }
}

/** 2. 즉시 회복 (healCoeff) */
export function stepHeal(r: SkillBodyRun): void {
  const { ctx, caster, skill, casterSnap, targets } = r;
  // 2. Immediate heal (healCoeff)
  if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
    const healTargets =
      skill.targetKind === "ally_lowest_hp" || skill.targetKind === "all_allies" || skill.targetKind === "self"
        ? targets
        : ctx.getAliveSide(caster.spec.side);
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
      ctx.applyHeal(caster, ht, hVal, skill.name);
    }
  }
}

/** 3. 보호막 */
export function stepShield(r: SkillBodyRun): void {
  const { ctx, caster, skill, casterSnap, targets } = r;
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
      ctx.applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
    }
  }
}

/** 4. 아군 디버프 해제·쿨타임 감소 */
export function stepAllyDispelCd(r: SkillBodyRun): void {
  const { ctx, caster, skill, targets, allyDispelledByTarget } = r;
  // 4. Ally debuff dispel / CD reduce
  if (skill.dispelAllyDebuffCount > 0 || skill.reduceAllyCdSec > 0) {
    const allyTargets =
      skill.targetKind === "all_allies" || skill.targetKind === "self"
        ? targets
        : ctx.getAliveSide(caster.spec.side);
    for (const a of allyTargets) {
      if (!a.alive) continue;
      if (skill.dispelAllyDebuffCount > 0) {
        const dCnt = ctx.dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
        r.totalDispelled += dCnt;
        // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
        if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
      }
      if (skill.reduceAllyCdSec > 0 && !(skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
        ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
      }
    }
    if (skill.reduceAllyCdSec > 0 && (skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
      for (const a of ctx.cdScopeTargets(caster, skill)) if (a.alive) ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
    }
  }
}

/** 4-B. 피해 없는 스킬의 적 버프 해제·턴 감소·쿨타임 증가 */
export function stepEnemyUtilNoDamage(r: SkillBodyRun): void {
  const { ctx, caster, skill, hasAttackPortion, isSingleTargetSkill, targets, killedTargets, missedTargetIds, effectNotes } = r;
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
        const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
        r.totalDispelled += dCnt;
        if (dCnt > 0) {
          effectNotes.push({ kind: "dispel", text: `${target.spec.name}: 버프 ${dCnt}개 해제` });
        }
      }
      if (skill.reduceEnemyBuffTurns > 0) {
        const exp = ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
        effectNotes.push({
          kind: "dispel",
          text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
        });
      }
      if (!target.alive) {
        killedTargets.push(target);
      }
      if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
        ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
        effectNotes.push({
          kind: "cd",
          text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
        });
      }
    }
  }
}

/** 4-C. 피해 전 효과 (before_damage) */
export function stepBeforeMods(r: SkillBodyRun): void {
  const { skill } = r;
  // 4-C. Pre-damage modifiers FIRST (예: 윤건 2스 50% 이상 오라 -> 생명력 전환 39% -> 타격 시 오라 즉시 반응)
  const beforeMods = skill.appliedModifiers.filter((a) => a.mod.timing === "before_damage");
  if (beforeMods.length > 0) {
    applyModGroup(r, beforeMods);
  }
}

/** 4-D. 생명력 전환 */
export function stepHpConversion(r: SkillBodyRun): void {
  const { ctx, caster, skill, targets, effectNotes } = r;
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
          ctx.addPermMod(caster, {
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
        ? ctx.selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
        : targets;
      for (const ct of convTargets) {
        if (!ct.alive || ct.spec.side === caster.spec.side) continue;
        if (conv.requireTargetStat) {
          const hasReq =
            ct.fifoMods.some((m) => m.stat === conv.requireTargetStat) ||
            ct.permanentMods.some((m) => m.stat === conv.requireTargetStat);
          if (!hasReq) continue;
        }
        const convertedHp = Math.max(1, Math.floor(ct.maxHp * (conv.targetPct / 100)), pveFloorHp(ct)); // PvE HP 하한 밑으로는 전환 X
        if (ct.hp > convertedHp) {
          const prevHp = ct.hp;
          ct.hp = convertedHp;
              ctx.hpDropped(ct);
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
}

/** 6. 피해 후·자신·아군 효과 */
export function stepAfterMods(r: SkillBodyRun): void {
  const { skill, hasAttackPortion } = r;
  // 6. Apply compiled after-damage / self / ally modifiers (and non-enemy per_hit buffs)
  const afterMods = skill.appliedModifiers.filter(
    (a) =>
      !(skill.reviveOnKill && a.targetOverride === "dead_allies") &&
      ((a.mod.timing !== "before_damage" && a.mod.timing !== "per_hit") ||
        (a.mod.timing === "per_hit" && (!hasAttackPortion || a.side !== "enemy")))
  );
  if (afterMods.length > 0) {
    applyModGroup(r, afterMods);
  }
}
