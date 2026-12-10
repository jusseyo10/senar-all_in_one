// 전투 엔진 (D 3단계): 스킬 본문 처리기 — 적 타격 단계 (타수 루프·빗나감/우위·피해 적용·흡혈, 타격 뒤 해제·처형·처치 판정).
// 내용은 옮기기 전(skillExec.ts executeSkillBody 5번)과 같음.
import { computeSingleHitDamage, computeUnitCombatSnapshot } from "../formulas";
import { getPreHitConditionalMult } from "../heroHooks";
import { evalBonusDamage } from "../bonusDamage";
import { pveCritBoost, pveHitMult } from "../pve/pveRules";
import type { DamageBreakdown, FifoModifier, UnitState } from "../simTypes";
import { applyModGroup, type SkillBodyRun } from "./skillBodyRun";

/** 5. 적 타격 (타수 바깥·진형 번호 안쪽), 타격 뒤 해제·처형·처치 판정 */
export function stepDamage(r: SkillBodyRun): void {
  const { ctx, caster, skill, reasonTag, powerScale, casterSnap, hasAttackPortion, actionIsWeak, isSingleTargetSkill, targets, breakdowns, hitTargets, killedTargets, nonMissedTargetIds, missedTargetIds, effectNotes } = r;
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
        // PvE(공성전): 감쇄·광폭화·보스 대상 피해 / 혹한의 기운·숨결·제이브 반격 치명 (PVP 는 배수 1·변화 없음)
        hookCond.condMult *= pveHitMult(caster, target, skill);
        const pveCrit = pveCritBoost(caster, skill, reasonTag === "counter");
        const bonus = evalBonusDamage(caster, target, skill, h, ctx.units);

        let rawHitDmg = 0;
        let singleMiss = false;
        let baseBd: Omit<
          DamageBreakdown,
          "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "receivedDamage" | "survivalTriggered"
        >;

        if (isSkillFixed) {
          rawHitDmg = Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale);
          // 고정 피해 = 빗나감 불가 (인게임 도움말)
          singleMiss = false;
          baseBd = {
            attackerUnitId: caster.spec.unitId,
            attackerName: caster.spec.name,
            defenderUnitId: target.spec.unitId,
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
            atkSnap: pveCrit.critDmgAdd ? { ...casterSnap, critDamage: casterSnap.critDamage + pveCrit.critDmgAdd } : casterSnap,
            defSnap,
            rng: ctx.rng,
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
            isGuaranteedCrit: skill.isGuaranteedCrit || pveCrit.forceCrit,
            isGuaranteedWeak: skill.isGuaranteedWeak,
            weakRolled: actionIsWeak,
            isExecution: skill.isExecution,
            isMiss: hitIsMiss,
            isBasicOrCounter: skill.slot === "basic" || reasonTag === "counter",
            aoeTargetCount: skill.targetKind === "all_enemies" || skill.targetCount >= 5 ? 5 : skill.targetCount,
          });
          rawHitDmg = single.damage;
          singleMiss = single.isMiss;
          if (!single.isMiss) ctx.judgeCounterOnStrike(caster, target, reasonTag);
          if (single.isBlock) ctx.emitBlock(target, caster, reasonTag, hookCond.forcePenetrate);
          baseBd = single.breakdown;
        }

        if (singleMiss) {
          missedTargetIds.add(target.spec.unitId);
          const alreadySup = targetTriggeredSuperiorityMap.get(target.spec.unitId);
          if (!isSkillFixed && defSnap.hasSuperiority && casterSnap.atk < defSnap.atk && !alreadySup) {
            targetTriggeredSuperiorityMap.set(target.spec.unitId, true);
            const targetRef = target;
            ctx.hookRt.enqueuePostAction(() => {
              if (caster.alive && targetRef.alive) {
                ctx.applySuperiorityGrants(caster, targetRef, skill.slot === "basic" ? `${caster.spec.name} 기본 공격` : `${caster.spec.name} [${skill.name}]`);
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

        // 추가 고정 피해: 같은 타격에 더함 (방어·치명·막기·감소·축복 없음, 사용자 2026-12-09)

        const fixedAdd = Math.max(0, Math.floor(bonus.fixedFlat * powerScale));

        if (fixedAdd > 0) baseBd = { ...baseBd, fixedBonusDamage: fixedAdd };

        const fullBreakdown = ctx.applyDamageToTargetWithSurvival(
          caster,
          target,
          rawHitDmg + fixedAdd,
          hookCond.forcePenetrate,
          skill.executionSpec ? false : skill.isExecution,
          baseBd,
          isSkillFixed,
          painBatch,

          fixedAdd
        );
        if (fullBreakdown) {
          breakdowns.push(fullBreakdown);
          if (fullBreakdown.finalHpLoss > 0 && caster.alive && casterSnap.lifestealPct > 0) {
            const lsHeal = Math.round((fullBreakdown.finalHpLoss * casterSnap.lifestealPct) / 100);
            if (lsHeal > 0) {
              ctx.applyHeal(caster, caster, lsHeal, "흡혈");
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
          applyModGroup(r,
            perHitMods.filter((pm) => pm.side === "enemy"),
            [target]
          );
        }
      }
      // 해당 타수의 고통 감내 합산 피해 정산
      ctx.flushPainBatch(caster, painBatch);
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
        if (skill.hits >= ctx.mp("진탕", "hit_count_1", 2)) {
          for (const m of target.fifoMods) {
            if (m.stat === "concussion") {
              m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + ctx.mp("진탕", "duration_turns_1", 1));
            }
          }
        }
        // 폭탄 폭파: 보유 폭탄 즉시 폭파 소모
        if (skill.detonateBombs) {
          const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
          if (bombs.length > 0) {
            target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
            for (const bm of bombs) {
              ctx.handleSpecialDebuffEnd(target, bm, "detonate");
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
            ctx.killUnitFromImmortalityLoss(target, "즉사 턴 감소로 즉시 사망", caster);
          }
        }
        if (skill.dispelEnemyBuffCount > 0) {
          const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
          r.totalDispelled += dCnt;
          if (dCnt > 0) {
            effectNotes.push({
              kind: "dispel",
              text: `${target.spec.name}: 버프 ${dCnt}개 해제`,
            });
          }
        }
        if (skill.reduceEnemyBuffTurns > 0) {
          const exp = ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
          effectNotes.push({
            kind: "dispel",
            text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
          });
        }
        if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
          ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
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
          for (const rowMate of ctx.getAliveSide(target.spec.side)) {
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
          if (et.hp <= hpLim && et.hp <= atkLim && !et.spec.pve?.executeImmune) {
            const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + et.shield, true, true) // 처형: 남은 보호막+HP 만큼 (예전 +999999 는 받은 피해 숫자에 섞여 바꿈, 2026-12-09);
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
}
