// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 턴 반복 (스킬 턴 → 기본 공격 턴, 끝날 때까지)
// 내용은 옮기기 전과 같음. 모든 값·함수는 ctx(전투 상황 상자)로 읽고 쓴다.
import { isUnitCrowdControlled } from "../formulas";
import { UnitState } from "../simTypes";

import type { BattleContext, BattleQueueOp } from "./context";

export function runTurnLoop(ctx: BattleContext): void {
  while (!ctx.isBattleOver()) {
    ctx.hookRt.turn = ctx.turn;
    ctx.phaseSeq += 1; // 스킬 턴

    // 1. Team Skill Phase (alternating sides: 선공 -> 후공 -> 선공...)
    const skillChoice = ctx.pickSkillForSide(ctx.nextSkillSide);
    if (skillChoice) {
      ctx.pushLog(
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
            ctx.pushLog("declare", `[행동] ${scCaster.spec.name} 스킬 선언 [${scSkill.name}]`, `선언 → 공격 (선언 때 효과가 있으면 이 줄과 피해 사이에 찍힘)`, scCaster);
            if (gaugeAtDeclare) ctx.gainAwakening(scCaster, ctx.tuning.skillGaugeGain, true);
            ctx.declareAttack(scCaster, false, scSkill.slot === "skill1" || scSkill.slot === "skill2" || scSkill.slot === "awakening");
            if (
              scCaster.spec.nullifyOnDeclare &&
              scCaster.spec.nullifyOnDeclare.skill > 0 &&
              ctx.declareRoleOk(scCaster) &&
              !scSkill.skillId.includes("_chain") &&
              !scSkill.skillId.includes("_yungun_aoe")
            ) {
              const nd = scCaster.spec.nullifyOnDeclare;
              ctx.hookRt.enqueueInterrupt(() => {
                if (!scCaster.alive) return;
                scCaster.nullifyHitsRemaining = Math.min(nd.max, scCaster.nullifyHitsRemaining + nd.skill);
                ctx.pushLog(
                  "pre_passive",
                  `${scCaster.spec.name} 피해 무효화 증가`,
                  `스킬 선언 → 피해 무효화 +${nd.skill} (${scCaster.nullifyHitsRemaining}/${nd.max})`,
                  scCaster
                );
              }, scCaster.spec.unitId, `${scCaster.spec.name} 피해 무효화 +${nd.skill}`);
            }
          },
        },
        ...ctx.buildSkillMicroOps(scCaster, scSkill, {
          shouldSkip: () => skillDeclareBlocked,
        }),
      ];
      if (ctx.captureSnapshots && ctx.logs.length > 0) {
        const turnLog = ctx.logs[ctx.logs.length - 1];
        if (turnLog.kind === "turn_start") {
          turnLog.queueTrace = {
            remainingOps: skillStage0Ops.map((q) => ({ label: q.label ?? q.source, source: q.source })),
          };
        }
      }
      const skillActionId = ++ctx.queue.actionSeq; // 스킬 선언 + 스킬 op 전체가 한 행동
      for (const o of skillStage0Ops) o.actionId = skillActionId;
      ctx.queue.runSingleTurnQueue(skillStage0Ops);
      if (skillChoice.skill.slot === "awakening" && !skillChoice.skill.isAwakeningPassive) {
        ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] = 2;
      } else {
        if (ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] > 0) {
          ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] -= 1;
        }
      }
      ctx.elapseCooldowns(ctx.tuning.dtSkillSec);
      ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
    } else {
      // 사용 가능한 스킬이 없거나 예약 스킬이 쿨타임 중이면 스킬 턴을 넘기고 글로벌 쿨타임을 진행
      if (ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] > 0) {
        ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] -= 1;
      }
      ctx.elapseCooldowns(ctx.tuning.dtSkipSec);
      ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
    }

    if (ctx.isBattleOver()) break;

    // 2. Two Basic Attacks Phase: 1st basic on even turn (e.g. 0턴), 2nd basic on odd turn (e.g. 1턴)
    for (let b = 0; b < 2; b++) {
      if (b === 1) {
        ctx.turn += 1;
        ctx.hookRt.turn = ctx.turn;
      }
      if (ctx.isBattleOver()) break;
      if (ctx.basicQueue.length === 0) ctx.refillBasicQueue();

      let nextUnit: UnitState | undefined;
      while (ctx.basicQueue.length > 0) {
        const uid = ctx.basicQueue.shift()!;
        const found = ctx.units.find((u) => u.spec.unitId === uid && u.alive);
        if (found) {
          nextUnit = found;
          break;
        }
      }
      if (!nextUnit) {
        ctx.refillBasicQueue();
        const uid = ctx.basicQueue.shift();
        if (uid) nextUnit = ctx.units.find((u) => u.spec.unitId === uid && u.alive);
      }
      if (nextUnit) {
        ctx.phaseSeq += 1; // 기본 공격 턴
        ctx.runPersonalTurn(nextUnit);
      }
    }
    ctx.turn += 1;
    ctx.hookRt.turn = ctx.turn;
  }
}
