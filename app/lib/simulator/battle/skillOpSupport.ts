// 전투 엔진 (D 3단계): 스킬 op 처리기 — 아군 지원·자원·효과(mod) 쪽. 표는 skillOpTable.ts
// 처리기마다 (r: 이번 스킬 실행 상태) 를 받아 r.microSpecs 에 실행 단계를 넣는다. 내용은 옮기기 전과 같음.
import { computeHealValue, computeShieldValue, computeUnitCombatSnapshot } from "../formulas";
import { pveFloorHp } from "../pve/pveRules";
import type { SkillOpRun } from "./skillOpRun";

/** revive: -부활 (죽은 아군 부활) */
export function opRevive(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, microSpecs } = r;
  if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
    const reviveRatio = skill.reviveHpRatio;
    microSpecs.push({
      suffix: "-부활",
      tag: "revive",
      runPart: (notes) => {
        const prevNotes = ctx.activeEffectNotes;
        ctx.activeEffectNotes = notes;
        const deadPool = r.targets.filter((t) => !t.alive);
        const count = skill.reviveMaxCount ?? 1;
        const revivedNames: string[] = [];
        const revivedTexts: string[] = [];
        for (const dead of deadPool.slice(0, count)) {
          const txt = ctx.reviveUnitBySkill(dead, { hpRatio: reviveRatio, immortalTurns: ctx.skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
          if (skill.reviveCcImmuneTurns) ctx.giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
          revivedNames.push(dead.spec.name);
          revivedTexts.push(txt);
          notes.push({ kind: "heal", text: txt });
        }
        ctx.activeEffectNotes = prevNotes;
        ctx.pushLog(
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
}

/** heal: -회복 */
export function opHeal(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, microSpecs } = r;
  if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
    const healCoeff = skill.healCoeff;
    const healBasis = skill.healBasis;
    microSpecs.push({
      suffix: "-회복",
      runPart: (notes) => {
        const prevNotes = ctx.activeEffectNotes;
        ctx.activeEffectNotes = notes;
        const healTargets =
          skill.targetKind.startsWith("ally_") || skill.targetKind === "all_allies" || skill.targetKind === "self"
            ? r.targets
            : ctx.getAliveSide(caster.spec.side);
        for (const ht of healTargets) {
          if (!ht.alive) continue;
          const htSnap = computeUnitCombatSnapshot(ht);
          const hVal = computeHealValue({
            casterSnap: r.casterSnap,
            casterMaxHp: caster.maxHp,
            targetMaxHp: ht.maxHp,
            targetSnap: htSnap,
            basis: healBasis,
            coeff: healCoeff,
          });
          ctx.applyHeal(caster, ht, hVal, skill.name);
        }
        ctx.activeEffectNotes = prevNotes;
        ctx.pushLog(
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
}

/** shield: -보호막 */
export function opShield(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, microSpecs } = r;
  if (skill.shieldCoeff && skill.shieldCoeff > 0 && skill.shieldBasis) {
    const shieldCoeff = skill.shieldCoeff;
    const shieldBasis = skill.shieldBasis;
    microSpecs.push({
      suffix: "-보호막",
      runPart: (notes) => {
        const prevNotes = ctx.activeEffectNotes;
        ctx.activeEffectNotes = notes;
        const shieldTargets =
          skill.targetKind === "all_allies" || skill.targetKind === "self" ? r.targets : [caster];
        for (const st of shieldTargets) {
          const stSnap = computeUnitCombatSnapshot(st);
          const val = computeShieldValue({
            casterSnap: r.casterSnap,
            targetSnap: stSnap,
            casterMaxHp: caster.maxHp,
            basis: shieldBasis,
            coeff: shieldCoeff,
          });
          ctx.applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
        }
        ctx.activeEffectNotes = prevNotes;
        ctx.pushLog(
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
}

/** debuff_dispel: -디버프 해제 (아군) */
export function opAllyDebuffDispel(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, allyDispelledByTarget, microSpecs } = r;
  if (skill.dispelAllyDebuffCount > 0) {
    microSpecs.push({
      suffix: "-디버프 해제",
      runPart: (notes) => {
        const prevNotes = ctx.activeEffectNotes;
        ctx.activeEffectNotes = notes;
        const allyTargets =
          skill.targetKind === "all_allies" || skill.targetKind === "self"
            ? r.targets
            : ctx.getAliveSide(caster.spec.side);
        for (const a of allyTargets) {
          if (!a.alive) continue;
          const dCnt = ctx.dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
          r.totalDispelled += dCnt;
          if (dCnt > 0) {
            notes.push({ kind: "dispel", text: `${a.spec.name}: 디버프 ${dCnt}개 해제` });
          }
          // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
          if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
        }
        ctx.activeEffectNotes = prevNotes;
        ctx.pushLog(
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
}

/** cd_reduce: -쿨타임 감소 (아군) */
export function opAllyCdReduce(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, microSpecs } = r;
  if (skill.reduceAllyCdSec > 0) {
    microSpecs.push({
      suffix: "-쿨타임 감소",
      runPart: (notes) => {
        const prevNotes = ctx.activeEffectNotes;
        ctx.activeEffectNotes = notes;
        const allyTargets = skill.reduceCdSelfOnly || skill.reduceCdExtra
          ? ctx.cdScopeTargets(caster, skill)
          : skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? r.targets
          : ctx.getAliveSide(caster.spec.side);
        for (const a of allyTargets) {
          if (!a.alive) continue;
          ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
        }
        ctx.activeEffectNotes = prevNotes;
        ctx.pushLog(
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
}

/** before_mods: 피해 전 효과 (before_damage) */
export function opBeforeDamageMods(r: SkillOpRun): void {
  const { caster, ctx, kindLog, baseTitle, beforeMods, microSpecs, applyModifiersHelper } = r;
  for (const app of beforeMods) {
    const modSuffix = `-${app.mod.label}`;
    microSpecs.push({
      suffix: modSuffix,
      tag: "mod",
      modLabel: app.mod.label,
      perDispelledBuff: Boolean(app.mod.perDispelledBuff),
      runPart: (notes) => {
        applyModifiersHelper([app], notes);
        ctx.pushLog(
          kindLog,
          `${baseTitle} ${modSuffix}`,
          notes.length > 0
            ? notes.map((n) => n.text).join(" / ")
            : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 ${app.mod.label} 처리`,
          caster,
          undefined,
          notes
        );
      },
    });
  }
}

/** turn_extend_enemy: -턴제 디버프 증가 (적) */
export function opEnemyDebuffExtend(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, checkHitTableForOp, microSpecs } = r;
  if (skill.extendEnemyDebuffTurns && skill.extendEnemyDebuffTurns > 0) {
    const extTurns = skill.extendEnemyDebuffTurns;
    microSpecs.push({
      suffix: "-턴제 디버프 증가",
      tag: "turn_extend",
      runPart: (notes) => {
        for (const target of r.orderedEnemyTargets) {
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
        ctx.pushLog(
          kindLog,
          `${baseTitle} -턴제 디버프 증가`,
          notes.length > 0
            ? notes.map((n) => n.text).join(" / ")
            : `${r.orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 연장할 턴제 디버프 없음`,
          caster,
          undefined,
          notes
        );
      },
    });
  }
}

/** turn_extend_ally: -턴제 버프 증가 (아군) */
export function opAllyBuffExtend(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, microSpecs } = r;
  if (skill.extendAllyBuffTurns && skill.extendAllyBuffTurns > 0) {
    // 아군 턴제 버프 증가 (하연 봉월문, 2026-12-06): 본래 턴 초과 불가 (감시표 turn_extend 와 같은 규칙)
    const extTurns = skill.extendAllyBuffTurns;
    microSpecs.push({
      suffix: "-턴제 버프 증가",
      tag: "turn_extend",
      runPart: (notes) => {
        const allies =
          skill.targetKind === "all_allies" || skill.targetKind === "self" ? r.targets : ctx.getAliveSide(caster.spec.side);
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
        ctx.pushLog(kindLog, `${baseTitle} -턴제 버프 증가`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "늘릴 턴제 버프 없음", caster, undefined, notes);
      },
    });
  }
}

/** awakening_drain: -각성 게이지 감소·강탈 */
export function opAwakeningDrain(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, checkHitTableForOp, microSpecs } = r;
  if (skill.awakeningDrain && skill.awakeningDrain.amount > 0) {
    // 적 각성 게이지 감소·강탈 (이브·루디, 2026-12-06). 적중한 적만, 강탈은 실제로 뺀 만큼 자신 게이지 증가
    const drain = skill.awakeningDrain;
    const effName = drain.steal ? "각성 게이지 강탈" : "각성 게이지 감소";
    microSpecs.push({
      suffix: `-${effName}`,
      runPart: (notes) => {
        // 자원(각성 게이지): 적중 순간 적재에 등록, 실행 때 증감 (사용자 2026-12-07). 강탈은 그때 실제로 뺀 만큼 시전자에게
        for (const target of r.orderedEnemyTargets) {
          if (!target.alive || !target.spec.awakeningSkill || target.awakeningUsed) continue;
          if (!checkHitTableForOp(target).hit) continue;
          ctx.queueEffectGaugeChange(target, -drain.amount, `${caster.spec.name} ${effName}`, drain.steal ? caster : undefined);
          notes.push({ kind: "debuff", text: `${target.spec.name}: ${effName} ${drain.amount} (적재)` });
        }
        ctx.pushLog(kindLog, `${baseTitle} -${effName}`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "줄일 각성 게이지 없음", caster, undefined, notes);
      },
    });
  }
}

/** hp_conversion: -생명력 전환 */
export function opHpConversion(r: SkillOpRun): void {
  const { caster, skill, ctx, kindLog, baseTitle, hasHpConv, microSpecs } = r;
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
              ctx.addPermMod(caster, {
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
            ? ctx.selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
            : r.targets;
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
        ctx.pushLog(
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
}

/** after_mods: 피해 후 효과 (그 밖의 timing) */
export function opAfterDamageMods(r: SkillOpRun): void {
  const {
    caster, skill, ctx, kindLog, baseTitle, afterMods, checkHitTableForOp, microSpecs, applyModifiersHelper
  } = r;
  for (const app of afterMods) {
    const modSuffix = `-${app.mod.label}`;
    microSpecs.push({
      suffix: modSuffix,
      tag: "mod",
      modLabel: app.mod.label,
      perDispelledBuff: Boolean(app.mod.perDispelledBuff),
      runPart: (notes) => {
        if (skill.hits >= 2) {
          for (const target of r.orderedEnemyTargets) {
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
        ctx.pushLog(
          kindLog,
          `${baseTitle} ${modSuffix}`,
          notes.length > 0
            ? notes.map((n) => n.text).join(" / ")
            : `${r.targets.map((t) => t.spec.name).join(", ")} ${app.mod.label} 적용 없음`,
          caster,
          undefined,
          notes
        );
      },
    });
  }
}

/** fallback: -발동 (만들 op 가 하나도 없을 때) */
export function opFallbackCast(r: SkillOpRun): void {
  const { caster, ctx, kindLog, baseTitle, microSpecs } = r;
  if (microSpecs.length === 0) {
    microSpecs.push({
      suffix: "-발동",
      runPart: (notes) => {
        ctx.pushLog(kindLog, `${baseTitle} -발동`, `${caster.spec.name} 발동`, caster, undefined, notes);
      },
    });
  }
}
