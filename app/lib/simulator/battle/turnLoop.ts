// 전투 엔진: 턴 반복의 한 칸씩 (D 2단계에서 battleEngine.ts 에서 옮김, D 4단계에서 Battle.step 이 부르도록 나눔)
// 내용은 옮기기 전과 같음. 반복·턴 번호 올리기·끝 확인 순서는 battle/battle.ts 의 Battle.step 이 맡는다.
import { isUnitCrowdControlled } from "../formulas";
import { UnitState } from "../simTypes";

import type { BattleContext, BattleQueueOp } from "./context";

/** 스킬 차례 하나 (선공 → 후공 번갈아). 예전 runTurnLoop 의 while 몸통 앞부분 그대로 */
export function runSkillTurn(ctx: BattleContext): void {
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
    ctx.elapseCooldowns(
      skillChoice.skill.slot === "awakening"
        ? ctx.tuning.dtAwakeningSec
        : skillChoice.skill.slot === "skill1"
          ? (ctx.tuning.dtSkill1Sec ?? 4.5)
          : ctx.tuning.dtSkillSec,
      { unitId: scCaster.spec.unitId, skillId: scSkill.skillId, selfDt: ctx.tuning.dtSkillSelfTailSec ?? 0 }
    );
    ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
  } else {
    // 사용 가능한 스킬이 없거나 예약 스킬이 쿨타임 중이면 스킬 턴을 넘기고 글로벌 쿨타임을 진행
    if (ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] > 0) {
      ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] -= 1;
    }
    ctx.elapseCooldowns(ctx.tuning.dtSkipSec);
    ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
  }
}

/** 기본 공격 차례 하나: 기본 공격 대기열에서 다음 살아 있는 영웅을 꺼내 개인 턴 진행. 예전 for (b) 몸통 뒷부분 그대로 */
export function runBasicTurn(ctx: BattleContext): void {
  if (ctx.basicQueue.length === 0) ctx.refillBasicQueue();
  // 줄에 없는 살아 있는 영웅(있다면)은 맨 뒤에
  for (const u of ctx.units) if (u.alive && !ctx.basicQueue.includes(u.spec.unitId)) ctx.basicQueue.push(u.spec.unitId);

  // 계속 도는 줄 (사용자 2026-12-08): 맨 앞 영웅이 평타 → 맨 뒤로. 죽은 영웅은 줄에 없음(살아날 때 맨 뒤로 들어옴)
  let nextUnit: UnitState | undefined;
  while (!nextUnit && ctx.basicQueue.length > 0) {
    const uid = ctx.basicQueue.shift()!;
    const found = ctx.units.find((u) => u.spec.unitId === uid && u.alive);
    if (found) {
      ctx.basicQueue.push(uid);
      nextUnit = found;
    }
  }
  if (nextUnit) {
    ctx.phaseSeq += 1; // 기본 공격 턴
    ctx.runPersonalTurn(nextUnit);
  }
}
