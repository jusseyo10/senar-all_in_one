// 전투 엔진 (D 3단계): 스킬 op 처리기 — 적 버프 해제·적 상태 조작·출혈 폭발. 표는 skillOpTable.ts
// 처리기마다 (r: 이번 스킬 실행 상태) 를 받아 r.microSpecs 에 실행 단계를 넣는다. 내용은 옮기기 전과 같음.
import { computeDotTick, computeUnitCombatSnapshot } from "../formulas";
import { FifoModifier } from "../simTypes";
import type { SkillOpRun } from "./skillOpRun";

/** 적 버프 해제 op 하나 만들기 (피해 전·후 두 곳에서 부름) */
export function pushEnemyDispelOp(r: SkillOpRun): void {
  const { caster, ctx, kindLog, baseTitle, hasEnemyDispel, runDispelForEnemies, microSpecs } = r;
    if (hasEnemyDispel) {
      microSpecs.push({
        suffix: "-버프 해제",
        runPart: (notes) => {
          runDispelForEnemies(notes);
          ctx.pushLog(
            kindLog,
            `${baseTitle} -버프 해제`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${r.orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 대상 해제 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }
}

/** buff_dispel_before: -버프 해제 (피해 전, 기본) */
export function opEnemyBuffDispelBefore(r: SkillOpRun): void {
  const { skill } = r;
  if (skill.dispelBeforeDamage !== false) {
    pushEnemyDispelOp(r);
  }
}

/** buff_dispel_after: -버프 해제 (피해 후, dispelBeforeDamage=false) */
export function opEnemyBuffDispelAfter(r: SkillOpRun): void {
  const { skill } = r;
  if (skill.dispelBeforeDamage === false) {
    pushEnemyDispelOp(r);
  }
}

/** enemy_util: -쿨타임 증가 / 폭탄 폭파 / 즉사 턴 감소 / 버프 해제(피해 없는 스킬) */
export function opEnemyStatusUtil(r: SkillOpRun): void {
  const {
    caster, skill, ctx, kindLog, baseTitle, hasAttackPortion, checkHitTableForOp, dispelledByTarget,
    microSpecs
  } = r;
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
        for (const target of r.orderedEnemyTargets) {
          if (target.alive && checkHitTableForOp(target).hit) {
            if (skill.detonateBombs) {
              const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
              if (bombs.length > 0) {
                target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
                for (const bm of bombs) ctx.handleSpecialDebuffEnd(target, bm, "detonate");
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
                ctx.killUnitFromImmortalityLoss(target, "즉사 턴 감소로 즉시 사망", caster);
              }
            }
            if (!hasAttackPortion) {
              if (skill.dispelEnemyBuffCount > 0) {
                const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
                r.totalDispelled += dCnt;
                if (dCnt > 0) dispelledByTarget.set(target.spec.unitId, (dispelledByTarget.get(target.spec.unitId) || 0) + dCnt);
              }
              if (skill.reduceEnemyBuffTurns > 0) {
                ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
              }
            }
            if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
              ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
              notes.push({
                kind: "cd",
                text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
              });
            }
          }
        }
        ctx.pushLog(
          kindLog,
          `${baseTitle} ${utilLabel}`,
          notes.length > 0
            ? notes.map((n) => n.text).join(" / ")
            : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 처리`,
          caster,
          undefined,
          notes
        );
      },
    });
  }
}

/** bleed_explode: -출혈 폭발 */
export function opBleedExplode(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, hasAttackPortion, microSpecs } = r;
  // 출혈 폭발 (비담): 대상 출혈 최대 N개를 터뜨려 (틱 피해 × 남은 턴) 합 × 배율, 출혈 소모. 공식은 추정(사용자 2026-12-05, 실측 전)
  if (skill.bleedExplode && hasAttackPortion) {
    const be = skill.bleedExplode;
    microSpecs.push({
      suffix: "-출혈 폭발",
      runPart: (notes) => {
        for (const target of r.orderedEnemyTargets) {
          if (!target.alive) continue;
          const bleeds = target.fifoMods.filter((m) => m.stat === "bleed" || m.stat === "split_bleed");
          if (bleeds.length === 0) continue;
          const use = bleeds.slice(0, be.max);
          const aSnap = computeUnitCombatSnapshot(target);
          let sum = 0;
          for (const mod of use) {
            const src = ctx.units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? caster;
            const cSnap = ctx.statusSrcSnap(src);
            const tick = computeDotTick({
              casterSnapAtk: cSnap.atk,
              casterMaxHp: src.maxHp,
              casterDefIgnorePct: cSnap.defIgnorePct,
              casterDmgUpPct: cSnap.dmgUpPct,
              casterDamageAmp: cSnap.damageAmp,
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
          ctx.applyDirectSingleHpDamage(caster, target, dmg, true, false);
        }
        if (notes.length) ctx.pushLog(kindLog, `${baseTitle} -출혈 폭발`, `출혈 폭발 ${be.pct}% [최대 ${be.max}개] (추정 공식)`, caster, undefined, notes);
      },
    });
  }
}
