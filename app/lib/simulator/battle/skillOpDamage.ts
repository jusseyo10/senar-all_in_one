// 전투 엔진 (D 3단계): 스킬 op 처리기 — 피해(주 피해·같은 열 피해). 표는 skillOpTable.ts
// 처리기마다 (r: 이번 스킬 실행 상태) 를 받아 r.microSpecs 에 실행 단계를 넣는다. 내용은 옮기기 전과 같음.
import { computeSingleHitDamage, computeUnitCombatSnapshot } from "../formulas";
import { getPreHitConditionalMult } from "../heroHooks";
import { unitHasStatus } from "../targetStatus";
import { evalBonusDamage } from "../bonusDamage";
import { pveCritBoost, pveHitMult } from "../pve/pveRules";
import { CompiledSkillSpec, DamageBreakdown, UnitState } from "../simTypes";
import type { SkillOpRun } from "./skillOpRun";

/** damage: -데미지 (주 피해) */
export function opDamage(r: SkillOpRun): void {
  const {
    caster, skill, ctx, reasonTag, powerScale, kindLog, baseTitle, hasAttackPortion, perHitMods,
    killedTargets, hitTable, checkHitTableForOp, wasAliveMap, prevDeathCountMap, counterEligibleExtras,
    hitTrack, microSpecs, applyModifiersHelper
  } = r;
  if (hasAttackPortion) {
    microSpecs.push({
      suffix: "-데미지",
      runPart: (notes) => {
        const breakdowns: DamageBreakdown[] = [];
        const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
        const prevNotes = ctx.activeEffectNotes;
        const prevStack = ctx.queue.activeStackQueue;
        const prevExtras = ctx.activeCounterEligibleExtras;
        const prevHitTrack = ctx.activeHitTrack;
        ctx.activeEffectNotes = notes;
        ctx.queue.activeStackQueue = stackQueue;
        const endTransfer = ctx.beginTransferDefer(caster);
        ctx.activeCounterEligibleExtras = counterEligibleExtras;
        ctx.activeHitTrack = hitTrack;

        const painBatch = new Map<string, number>();
        const isSkillFixed =
          (skill.fixedDamagePerHit ?? 0) > 0 &&
          skill.atkCoeffPerHit === 0 &&
          skill.defCoeffPerHit === 0 &&
          skill.casterMaxHpCoeffPerHit === 0 &&
          skill.targetMaxHpCoeffPerHit === 0;

        for (let h = 0; h < skill.hits; h++) {
          for (const target of r.orderedEnemyTargets) {
            if (!target.alive) continue;
            const hitDecision = hitTable.byTarget.get(target.spec.unitId);
            const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
            const hitIsMiss = targetHadCamouflage || (hitDecision ? !hitDecision.hit : false);
            const defSnap = computeUnitCombatSnapshot(target);
            const hookCond = getPreHitConditionalMult(caster, target, skill, r.orderedEnemyTargets.length);
            // PvE(공성전): 감쇄·광폭화·보스 대상 피해 / 혹한의 기운·숨결·제이브 반격 치명 (PVP 는 배수 1·변화 없음)
            hookCond.condMult *= pveHitMult(caster, target, skill);
            const pveCrit = pveCritBoost(caster, skill, reasonTag === "counter");
            const bonus = evalBonusDamage(caster, target, skill, h, ctx.units);

            let rawHitDmg = 0;
            let singleMiss = hitIsMiss;
            let baseBd: Omit<DamageBreakdown, "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "receivedDamage" | "survivalTriggered">;

            if (isSkillFixed) {
              singleMiss = false; // 고정 피해 = 빗나감 불가 (인게임 도움말)
              rawHitDmg = Math.max(0, Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale));
              baseBd = {
                attackerUnitId: caster.spec.unitId,
                attackerName: caster.spec.name,
                defenderUnitId: target.spec.unitId,
                defenderName: target.spec.name,
                atk: r.casterSnap.atk,
                def: defSnap.def,
                defIgnorePct: 100,
                atkCoeff: 0,
                hpCoeff: 0,
                defMult: 1,
                critDamage: r.casterSnap.critDamage,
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
                atkSnap: pveCrit.critDmgAdd ? { ...r.casterSnap, critDamage: r.casterSnap.critDamage + pveCrit.critDmgAdd } : r.casterSnap,
                defSnap,
                rng: ctx.rng,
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
                isGuaranteedCrit: skill.isGuaranteedCrit || pveCrit.forceCrit,
                isGuaranteedWeak: skill.isGuaranteedWeak,
                weakRolled: r.actionIsWeak,
                isExecution: skill.isExecution,
                isMiss: hitIsMiss,
                precomputedMiss: hitIsMiss,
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
              if (
                !isSkillFixed &&
                defSnap.hasSuperiority &&
                r.casterSnap.atk < defSnap.atk &&
                !hitDecision?.superiorityDebuffEnqueued
              ) {
                if (hitDecision) hitDecision.superiorityDebuffEnqueued = true;
                const targetRef = target;
                ctx.hookRt.enqueuePostAction(() => {
                  if (caster.alive && targetRef.alive) {
                    ctx.applySuperiorityGrants(caster, targetRef, skill.slot === "basic" ? `${caster.spec.name} 기본 공격` : `${caster.spec.name} [${skill.name}]`);
                  }
                }, targetRef.spec.unitId, `${targetRef.spec.name} 우위 디버프 부여`);
              }
            } else if (hitDecision) {
              hitDecision.hit = true;
              hitTable.anyDamageHit = true;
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
              if (fullBreakdown.finalHpLoss > 0 && caster.alive && r.casterSnap.lifestealPct > 0) {
                const lsHeal = Math.round((fullBreakdown.finalHpLoss * r.casterSnap.lifestealPct) / 100);
                if (lsHeal > 0) {
                  ctx.applyHeal(caster, caster, lsHeal, "흡혈");
                }
              }
              // 조건 대상에게 준 피해량의 N% 만큼 모든 아군 회복 (팔라누스 '[표식] 1중첩 이상일 경우 피해량의 17%')
              const dha = skill.damageHealAllies;
              const dealt = fullBreakdown.finalHpLoss; // 보호막에 막힌 피해는 흡혈·회복 안 됨 (사용자 2026-12-09)
              if (dha && dealt > 0 && caster.alive && (!dha.req || unitHasStatus(target, dha.req.name, dha.req.minStacks ?? 1))) {
                const amt = Math.floor((dealt * dha.pct) / 100);
                if (amt > 0) for (const a of ctx.units.filter((x) => x.alive && x.spec.side === caster.spec.side)) ctx.applyHeal(caster, a, amt, "피해량 비례 회복");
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

        for (const target of r.orderedEnemyTargets) {
          target.customCounters["attack_actions_taken"] =
            (target.customCounters["attack_actions_taken"] || 0) + 1;
          if (skill.executionSpec && target.alive && checkHitTableForOp(target).hit) {
            const ex = skill.executionSpec;
            const execTargets: UnitState[] = [target];
            // 같은 열 피해(Mac2)가 있으면 같은 열 처형은 그 피해 뒤(Mac2 끝)에서 (파이 2초월 '처형 대상 동일 열 확장', 사용자 2026-12-06)
            if (ex.expandToTargetRow && !skill.rowSplash) {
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
              const atkLim = Math.floor(r.casterSnap.atk * (ex.atkCapPct / 100));
              if (et.hp <= hpLim && et.hp <= atkLim && !et.spec.pve?.executeImmune) {
                const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + et.shield, true, true) // 처형: 남은 보호막+HP 만큼 (예전 +999999 는 받은 피해 숫자에 섞여 바꿈, 2026-12-09);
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
        const totalDmg = breakdowns.reduce((s, b) => s + b.receivedDamage, 0);
        ctx.pushLog(
          kindLog,
          `${baseTitle} -데미지`,
          totalDmg > 0
            ? `${r.targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
            : r.targets.length === 0 ? `맞힐 대상 없음 (조건 발동 시점에 살아 있는 대상 없음)` : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
          caster,
          breakdowns,
          notes
        );

        ctx.activeEffectNotes = prevNotes;
        ctx.queue.activeStackQueue = prevStack;
        endTransfer();
        ctx.activeCounterEligibleExtras = prevExtras;
        ctx.activeHitTrack = prevHitTrack;

        stackQueue.sort((a, b) => {
          const sa = computeUnitCombatSnapshot(a.unit).speed;
          const sb = computeUnitCombatSnapshot(b.unit).speed;
          if (sb !== sa) return sb - sa;
          if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
          return ctx.sideOrder.indexOf(a.unit.spec.side) - ctx.sideOrder.indexOf(b.unit.spec.side);
        });
        const prevStackSource = ctx.queue.activeQueueSource;
        ctx.queue.activeQueueSource = "interrupt";
        for (const item of stackQueue) {
          item.run();
        }
        ctx.queue.activeQueueSource = prevStackSource;
      },
    });
  }
}

/** row_splash: -데미지 (주 대상과 같은 열, Mac2) */
export function opRowSplashDamage(r: SkillOpRun): void {
  const {
    caster, skill, ctx, reasonTag, powerScale, baseTitle, hasAttackPortion, hitTargets, killedTargets,
    splashKilled, microSpecs
  } = r;
  // 주 대상과 같은 열 적군 피해 (Mac2, 주 대상 포함: 사용자 2026-12-08 스파이크 1스 인게임): DB 의 두 번째 피해 op 가 이 '-데미지' 를 가져가 macro_2 안 원문 순서(홍염 → 피해)로 실행
  const splash = skill.rowSplash;
  if (hasAttackPortion && splash && r.isSingleTargetSkill) {
    microSpecs.push({
      suffix: "-데미지",
      runPart: (notes) => {
        const main = r.orderedEnemyTargets[0];
        if (!main) return;
        const rowTargets = ctx.getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row);
        if (rowTargets.length === 0) return;
        const breakdowns: DamageBreakdown[] = [];
        const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
        const prevNotes = ctx.activeEffectNotes;
        const prevStack = ctx.queue.activeStackQueue;
        ctx.activeEffectNotes = notes;
        ctx.queue.activeStackQueue = stackQueue;
        const endTransfer = ctx.beginTransferDefer(caster);
        const casterSnap = computeUnitCombatSnapshot(caster);
        const splashSkill: CompiledSkillSpec = { ...skill, mainMacroId: splash.macroGroupId };
        const wasAlive = new Map(rowTargets.map((t) => [t.spec.unitId, t.alive] as const));
        const prevDc = new Map(rowTargets.map((t) => [t.spec.unitId, t.deathCount] as const));
        for (let h = 0; h < splash.hits; h++) {
          for (const target of rowTargets) {
            if (!target.alive) continue;
            const miss = target.fifoMods.some((m) => m.stat === "camouflage");
            const defSnap = computeUnitCombatSnapshot(target);
            const bonus = evalBonusDamage(caster, target, splashSkill, h, ctx.units);
            const pveCrit = pveCritBoost(caster, skill, reasonTag === "counter");
            const pveMult = pveHitMult(caster, target, skill);
            const single = computeSingleHitDamage({
              attacker: caster,
              defender: target,
              atkSnap: pveCrit.critDmgAdd ? { ...casterSnap, critDamage: casterSnap.critDamage + pveCrit.critDmgAdd } : casterSnap,
              defSnap,
              rng: ctx.rng,
              atkCoeff: (splash.atkCoeff + bonus.extraAtkCoeff) * powerScale,
              onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
              onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
              defCoeff: bonus.extraDefCoeff * powerScale,
              casterMaxHpCoeff: splash.casterMaxHpCoeff * powerScale,
              targetMaxHpCoeff: (splash.targetMaxHpCoeff + bonus.extraTargetMaxHpCoeff) * powerScale,
              targetMaxHpAtkCap: splash.targetMaxHpAtkCap,
              skillDefIgnorePct: skill.ignoreDefensePct,
              ...(pveMult !== 1 ? { condMult: pveMult } : {}),
              ...(pveCrit.forceCrit ? { isGuaranteedCrit: true } : {}),
              isPenetrate: splash.piercing,
              isMiss: miss,
              precomputedMiss: miss,
              aoeTargetCount: rowTargets.length,
            });
            if (!single.isMiss) ctx.judgeCounterOnStrike(caster, target, reasonTag);
            if (single.isBlock) ctx.emitBlock(target, caster, reasonTag, splash.piercing);
            const splashFixed = Math.max(0, Math.floor(bonus.fixedFlat * powerScale)); // 추가 고정 피해 (같은 타격)
            const bd = ctx.applyDamageToTargetWithSurvival(caster, target, single.damage + splashFixed, splash.piercing, false, splashFixed > 0 ? { ...single.breakdown, fixedBonusDamage: splashFixed } : single.breakdown, false, undefined, splashFixed);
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
            if (et.hp <= hpLim && et.hp <= atkLim && !et.spec.pve?.executeImmune) {
              const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + et.shield, true, true) // 처형: 남은 보호막+HP 만큼 (예전 +999999 는 받은 피해 숫자에 섞여 바꿈, 2026-12-09);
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
        const totalDmg = breakdowns.reduce((sum, b) => sum + b.receivedDamage, 0);
        ctx.pushLog(
          "skill",
          `${baseTitle} -데미지 (같은 열)`,
          `${rowTargets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`,
          caster,
          breakdowns,
          notes
        );
        ctx.activeEffectNotes = prevNotes;
        ctx.queue.activeStackQueue = prevStack;
        endTransfer();
        stackQueue.sort((a, b) => {
          const sa = computeUnitCombatSnapshot(a.unit).speed;
          const sb = computeUnitCombatSnapshot(b.unit).speed;
          if (sb !== sa) return sb - sa;
          if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
          return ctx.sideOrder.indexOf(a.unit.spec.side) - ctx.sideOrder.indexOf(b.unit.spec.side);
        });
        for (const item of stackQueue) item.run();
      },
    });
  }
}
