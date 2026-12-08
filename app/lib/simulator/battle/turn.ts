// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 턴 진행 (스킬 고르기·쿨타임 경과·개인 턴·기본 공격 순서·종료 판정)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeDotTick, computeHealValue, computeUnitCombatSnapshot, isUnitCrowdControlled } from "../formulas";
import { onFifoModifierExpired } from "../heroHooks";
import { CompiledSkillSpec, FifoModifier, SimSide, UnitState } from "../simTypes";

import type { BattleContext, BattleQueueOp } from "./context";
import { canCastSkill, syncUnitMaxHp } from "./unitState";

export function installTurn(ctx: BattleContext): void {
  ctx.pickSkillForSide = (side: SimSide): { caster: UnitState; skill: CompiledSkillSpec } | null => {
    ctx.syncTransforms();
    const queue = ctx.pendingReserved[side];

    // 1. Scan pending reserved queue from front
    while (queue.length > 0) {
      const nextSkillId = queue[0];
      let owner: UnitState | undefined;
      let skill: CompiledSkillSpec | undefined;

      for (const u of ctx.units) {
        if (u.spec.side !== side) continue;
        const found =
          u.spec.awakeningSkill?.skillId === nextSkillId
            ? u.spec.awakeningSkill
            : u.spec.activeSkills.find((s) => s.skillId === nextSkillId);
        if (found) {
          owner = u;
          skill = found;
          break;
        }
      }

      if (!owner || !skill || !owner.alive) {
        // Owner dead -> discard reservation
        queue.shift();
        continue;
      }

      if (isUnitCrowdControlled(owner)) {
        queue.shift();
        ctx.pushLog(
          "reserve_cancel",
          `${owner.spec.name} 예약 취소`,
          `[${skill.name}] 행동불가 상태로 예약 해제`,
          owner
        );
        continue;
      }

      if (skill.slot !== "awakening" && (owner.cooldowns[skill.skillId] ?? 0) > 0.01) {
        // 예약 스킬이 쿨타임 중이면 다른 스킬을 대신 사용하지 않고 해당 스킬 턴을 넘김
        return null;
      }

      if (skill.slot === "awakening" && ctx.teamAwakeningLockSkillTurns[side] > 0) {
        return null;
      }

      const check = canCastSkill(owner, skill, ctx.units, ctx.tuning, true);
      if (check.ok) {
        queue.shift();
        return { caster: owner, skill };
      } else {
        // 발동 조건 불충족 시 예약 자동 해제
        queue.shift();
        ctx.pushLog(
          "reserve_cancel",
          `${owner.spec.name} 예약 자동 해제`,
          `[${skill.name}] 발동 불가 (${check.failReason}) -> 다음 스킬로 전환`,
          owner
        );
      }
    }

    // 2. AI Priority Fallback
    const candidates: Array<{ caster: UnitState; skill: CompiledSkillSpec; tier: number }> = [];
    for (const u of ctx.units) {
      if (u.spec.side !== side || !u.alive || isUnitCrowdControlled(u)) continue;

      if (
        ctx.teamAwakeningLockSkillTurns[side] <= 0 &&
        u.spec.awakeningSkill &&
        canCastSkill(u, u.spec.awakeningSkill, ctx.units, ctx.tuning).ok
      ) {
        candidates.push({ caster: u, skill: u.spec.awakeningSkill, tier: 1 });
      }
      for (const sk of u.spec.activeSkills) {
        if (!canCastSkill(u, sk, ctx.units, ctx.tuning).ok) continue;
        // 자동 스킬 우선순위 (사용자 2026-12-06, 인게임 도움말): 예약 > 각성기 > 부활(사망 아군 있을 때) > 회복(HP 70% 이하 아군 있을 때) > 무작위.
        // 해제 스킬은 따로 우선하지 않음 (전엔 회복·부활·해제를 항상 먼저 골랐음)
        const isRevive = (sk.reviveHpRatio ?? 0) > 0 || sk.castPrecondition === "ally_revivable";
        const healNeeded =
          (sk.isImmediateHeal || sk.castPrecondition === "ally_hp_lte_75") &&
          ctx.units.some((a) => a.alive && a.spec.side === side && a.hp / Math.max(1, a.maxHp) <= ctx.tuning.healThresholdRatio);
        const revNeeded = isRevive && ctx.units.some((a) => !a.alive && a.spec.side === side);
        candidates.push({ caster: u, skill: sk, tier: revNeeded ? 2 : healNeeded ? 3 : 4 });
      }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.tier - b.tier);
    const bestTier = candidates[0].tier;
    const tierPool = candidates.filter((c) => c.tier === bestTier);
    const picked = tierPool[ctx.rng.int(tierPool.length)];
    return { caster: picked.caster, skill: picked.skill };
  };

  ctx.elapseCooldowns = (dtSec: number) => {
    ctx.elapsedSec += dtSec;
    ctx.hookRt.elapsedSec = ctx.elapsedSec;
    for (const u of ctx.units) {
      // 교체로 숨은 스킬 칸도 쿨타임은 계속 흐른다
      for (const id of Object.keys(u.cooldowns)) {
        if (u.cooldowns[id] > 0) u.cooldowns[id] = Math.max(0, u.cooldowns[id] - dtSec);
      }
    }
  };

  ctx.runPersonalTurn = (actor: UnitState) => {
    if (!actor.alive) return;
    ctx.syncTransforms();
    ctx.pushLog(
      "turn_start",
      `[턴 시작] ${actor.spec.name} 기본 공격 차례`,
      `${actor.spec.name} 자기 차례 시작 → 지속 회복·고통 감내·지속 피해 정산 → [행동] → [턴 종료]`,
      actor
    );

    const stage0Ops: BattleQueueOp[] = [];
    let ccSkipped = false;
    let turnEndDue = false;

    // 1. Stage 0: 지속 회복(HoT) -> 고통 감내 -> DoT (버프 쌓인 순서대로 개별 op 적재; 도트 사망 시 후속 op 자동 클리어)
    for (const mod of [...actor.fifoMods]) {
      if (mod.kind === "hot" && mod.stat === "continuous_heal") {
        stage0Ops.push({
          source: "stage0",
          label: `${mod.label} 회복`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            const caster = ctx.units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? actor;
            const cSnap = computeUnitCombatSnapshot(caster);
            const aSnap = computeUnitCombatSnapshot(actor);
            const healAmt = computeHealValue({
              casterSnap: cSnap,
              casterMaxHp: caster.maxHp,
              targetMaxHp: actor.maxHp,
              targetSnap: aSnap,
              basis: "caster_max_hp",
              coeff: mod.value / 100,
            });
            ctx.applyHeal(caster, actor, healAmt, mod.label);
          },
        });
      } else if (mod.stat === "pain_endurance_tick") {
        stage0Ops.push({
          source: "stage0",
          label: `고통 감내 분할 피해`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            ctx.applyDirectSingleHpDamage(actor, actor, mod.value, true, false);
            ctx.pushLog(
              "dot",
              `${actor.spec.name} 고통 감내 분할 피해`,
              `${mod.value.toLocaleString()} 분할 피해 (${mod.turnsRemaining}턴 남음)`,
              actor
            );
          },
        });
      } else if (mod.kind === "dot") {
        stage0Ops.push({
          source: "stage0",
          label: `${mod.label} 지속 피해`,
          ownerUnitId: actor.spec.unitId,
          run: () => {
            if (!actor.alive) return;
            const caster = ctx.units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? actor;
            const cSnap = ctx.statusSrcSnap(caster);
            const aSnap = computeUnitCombatSnapshot(actor);
            const bleedCnt = actor.fifoMods.filter(
              (m) => m.stat === "bleed" || m.stat === "split_bleed"
            ).length;
            const rawTickDmg = computeDotTick({
              casterSnapAtk: cSnap.atk,
              casterMaxHp: caster.maxHp,
              casterDefIgnorePct: cSnap.defIgnorePct,
              casterDmgUpPct: cSnap.dmgUpPct,
              target: actor,
              targetSnap: aSnap,
              dotBasis: mod.dotBasis ?? "atk_pct",
              coeff: (mod.value * Math.max(1, mod.stacks)) / 100,
              attackType: mod.dotAttackType ?? caster.spec.attackType,
              dotStat: mod.stat,
              bleedCount: bleedCnt,
            });
            const tickDmg = mod.dotBasis === "target_current_hp_pct" ? rawTickDmg : Math.max(0, Math.floor(rawTickDmg * (mod.dotDmgMult ?? 1)));
            ctx.pushLog(
              "dot",
              `${actor.spec.name} ${mod.label} 피해`,
              `${tickDmg.toLocaleString()} 지속 피해 (${mod.stacks}중첩)`,
              actor
            );
            // 피해 면역은 관통만 뚫는다: 출혈(관통 피해)만 관통, 화상·홍염·중독·즉사 등은 면역에 막힘 (사용자 규칙 2026-12-05)
            const dotPenetrate = mod.stat === "bleed" || mod.stat === "split_bleed";
            ctx.applyDirectSingleHpDamage(caster, actor, tickDmg, dotPenetrate, false);
            if (actor.alive && actor.fifoMods.some((m) => m.stat === "crystal")) {
              ctx.decrementCrystalCounters(actor, 1);
            }
            if (actor.alive && actor.fifoMods.some((m) => m.stat === "debt")) ctx.decrementDebtCounters(actor);
          },
        });
      }
    }

    // 로그 표시: 지속 회복·고통 감내·지속 피해 정산 줄에 [턴 시작] 머리말 (그 안에서 생긴 사망 등도 같이)
    for (const op of stage0Ops) {
      const inner = op.run;
      op.run = () => {
        const prev = ctx.logPhasePrefix;
        ctx.logPhasePrefix = "[턴 시작]";
        try {
          inner();
        } finally {
          ctx.logPhasePrefix = prev;
        }
      };
    }

    // 2. Stage 0: 평타 선언 op (행동불가 시 스킵 + 1턴 감소 atomic / 가능 시 윤건 무효화 등 선언 인터럽트 삽입)
    const basicActionStart = stage0Ops.length; // 여기부터(선언 + 기본 공격 op) 한 행동. 지속 피해·회복 틱은 각자 한 행동
    stage0Ops.push({
      source: "stage0",
      label: `${actor.spec.name} 평타 선언`,
      ownerUnitId: actor.spec.unitId,
      run: () => {
        if (!actor.alive) return;
        if (isUnitCrowdControlled(actor)) {
          const ccs = actor.fifoMods
            .filter((m) => m.kind === "cc")
            .map((m) => m.label)
            // 같은 행동 제어가 여러 개면 '감전, 감전' 대신 '감전 ×2'
            .reduce((acc: string[], l, _i, all) => (acc.some((x) => x === l || x.startsWith(`${l} ×`)) ? acc : [...acc, all.filter((y) => y === l).length > 1 ? `${l} ×${all.filter((y) => y === l).length}` : l]), [])
            .join(", ");
          ctx.cancelReservedIfCCed();
          ctx.elapseCooldowns(ctx.tuning.dtSkipSec);
          ccSkipped = true;
          ctx.pushLog("cc_skip", `[행동] ${actor.spec.name} 행동 불가`, `${ccs} 상태로 기본 공격 건너뜀`, actor);
          // 기절 등으로 건너뛰어도 평타 턴은 강제로 진행 → 턴 종료(+15·턴 감소)는 그대로 (사용자 2026-12-07)
          turnEndDue = true;
        } else {
          ctx.pushLog("declare", `[행동] ${actor.spec.name} 기본 공격 선언`, `선언 → 공격 (선언 때 효과가 있으면 이 줄과 피해 사이에 찍힘)`, actor);
          ctx.declareAttack(actor, true, false);
          const nd = actor.spec.nullifyOnDeclare;
          if (nd && nd.basic > 0 && ctx.declareRoleOk(actor)) {
            ctx.hookRt.enqueueInterrupt(() => {
              if (!actor.alive) return;
              actor.nullifyHitsRemaining = Math.min(nd.max, actor.nullifyHitsRemaining + nd.basic);
              ctx.pushLog(
                "pre_passive",
                `${actor.spec.name} 피해 무효화 증가`,
                `기본 공격 선언 → 피해 무효화 +${nd.basic} (${actor.nullifyHitsRemaining}/${nd.max})`,
                actor
              );
            }, actor.spec.unitId, `${actor.spec.name} 피해 무효화 +${nd.basic}`);
          }
        }
      },
    });

    // 3. Stage 0: 평타 micro-ops + 마지막 op에 1턴 감소·만료 atomic 결합
    const finishPersonalTurnTick = () => {
      if (!actor.alive) return;

      if (actor.awakeningPassiveActive && actor.spec.awakeningSkill) {
        // 원문 '[각성 게이지 감소] : N' (아리스 25, 인게임 정보 화면 2026-12-06), 없으면 각성 게이지의 33%
        const decay = actor.spec.awakeningSkill.awakeningPassiveDecay ?? Math.floor(actor.spec.awakeningSkill.awakeningCost * 0.33);
        actor.awakeningGauge = Math.max(0, actor.awakeningGauge - decay);
        if (actor.awakeningGauge <= 0) {
          actor.awakeningPassiveActive = false;
          actor.awakeningUsed = true;
          const removed = ctx.removeAwakeningPassiveMods(actor);
          ctx.pushLog(
            "skill",
            `${actor.spec.name} 각성 패시브 종료`,
            `게이지 소진으로 [${actor.spec.awakeningSkill.name}] 비활성화${removed ? ` · [상시] 효과 해제: ${removed}` : ""}`,
            actor
          );
        }
      }

      // 후단 처리 큐 선두: 턴제 버프 및 디버프 1턴씩 감소 (0이 된 즉사/불사 등은 끼어들기로 사망 처리)
      const prevModCount = actor.fifoMods.length;
      const nextMods: FifoModifier[] = [];
      const expiredMods: FifoModifier[] = [];
      let immortalityExpired = false;
      for (const m of actor.fifoMods) {
        m.turnsRemaining -= 1;
        if (m.turnsRemaining <= 0) {
          if (m.stat === "shield") actor.shield = 0;
          if (m.stat === "immortality") immortalityExpired = true;
          expiredMods.push(m);
          onFifoModifierExpired(ctx.hookRt, actor, m, "natural_tick");
        } else {
          nextMods.push(m);
        }
      }
      actor.fifoMods = nextMods;
      if (actor.alive) {
        const expNames = expiredMods.map((em) => em.label).slice(0, 4).join(", ");
        ctx.pushLog(
          "turn_tick",
          `[턴 종료] ${actor.spec.name} 턴제 효과 1턴 감소`,
          prevModCount > 0
            ? `턴제 효과 ${prevModCount}개 1턴 차감${expiredMods.length > 0 ? ` · 만료 ${expiredMods.length}개 (${expNames}${expiredMods.length > 4 ? " 외" : ""})` : " · 만료 없음"}`
            : "적용 중인 턴제 효과 없음",
          actor
        );
      }
      const pushPostInterrupt = (fn: () => void, label: string) => {
        ctx.queue.pushInterruptOp(fn, actor.spec.unitId, label);
      };
      for (const em of expiredMods) {
        if (em.stat === "instant_death") {
          pushPostInterrupt(() => {
            if (actor.alive) ctx.handleSpecialDebuffEnd(actor, em, "natural_tick");
          }, `${actor.spec.name} 즉사 만료 사망`);
        } else {
          ctx.handleSpecialDebuffEnd(actor, em, "natural_tick");
        }
      }
      syncUnitMaxHp(actor);
      ctx.syncUnitImmortalityAndImmunity(actor);
      if (immortalityExpired && actor.immortalityTurnsRemaining <= 0 && actor.alive) {
        pushPostInterrupt(() => {
          if (actor.alive) ctx.killUnitFromImmortalityLoss(actor, "불사 지속 턴 종료로 사망", null, true);
        }, `${actor.spec.name} 불사 만료 사망`);
      }
    };

    stage0Ops.push(
      ...ctx.buildSkillMicroOps(actor, actor.spec.basicSkill, {
        shouldSkip: () => ccSkipped,
        onAfterComplete: () => {
          ctx.elapseCooldowns(ctx.tuning.dtBasicSec);
          turnEndDue = true;
        },
      })
    );

    // 턴 진입 로그에 Stage 0 사전 적재 큐 스냅샷 기록
    if (ctx.captureSnapshots && ctx.logs.length > 0) {
      const turnLog = ctx.logs[ctx.logs.length - 1];
      if (turnLog.kind === "turn_start") {
        turnLog.queueTrace = {
          remainingOps: stage0Ops.map((q) => ({ label: q.label ?? q.source, source: q.source })),
        };
      }
    }

    const basicActionId = ++ctx.queue.actionSeq;
    for (let i = basicActionStart; i < stage0Ops.length; i++) stage0Ops[i].actionId = basicActionId;
    // 평타 턴 = 행동 + 그로 적재된 것(추가타·반격·자원 변화 등) 전부 → 턴 종료 (사용자 2026-12-07).
    // 스킬·평타는 턴 종류만 다르고 같은 구조, 평타 턴만 턴 시작·종료가 있음
    ctx.queue.runSingleTurnQueue(stage0Ops);
    ctx.queue.runSingleTurnQueue([
      {
        source: "stage0",
        label: `${actor.spec.name} 턴 종료`,
        run: () => {
          if (!turnEndDue) return;
          // 기본 공격(평타 턴) 각성 게이지 +15 = 턴 종료 때 (아리스 포함, 기절로 건너뛴 평타 턴도)
          ctx.gainAwakening(actor, ctx.tuning.basicGaugeGain, true);
          finishPersonalTurnTick();
        },
      },
    ]);
  };

  /**
   * 평타 대기열 처음 줄 세우기: 속공 순 (같으면 무작위). 사용자 2026-12-08: 대기열은 계속 도는 줄이라
   * 처음 한 번만 세우고, 그 뒤로는 평타 친 영웅·죽은 영웅이 맨 뒤로 가는 것만으로 순서가 바뀜. 죽은 영웅도 자리를 가짐
   */
  ctx.refillBasicQueue = () => {
    const alive = ctx.units.slice();
    alive.sort((a, b) => {
      const sa = computeUnitCombatSnapshot(a).speed;
      const sb = computeUnitCombatSnapshot(b).speed;
      if (sb !== sa) return sb - sa;
      return ctx.rng.next() - 0.5;
    });
    ctx.basicQueue = alive.map((u) => u.spec.unitId);
  };

  ctx.basicQueueDeaths = [];
  ctx.noteBasicQueueDeath = (u: UnitState) => {
    ctx.basicQueueDeaths.push({ u, action: ctx.queue.runningActionId ?? 0 });
  };
  /**
   * 사망(부활·불사·불굴로 살아나는 것 포함) = 평타 대기열에서 빠져 맨 뒤로 (사용자 2026-12-08).
   * 차례 끝에 한꺼번에: 먼저 죽은 행동부터, 같은 행동에서 동시에 죽으면 속공 순(같으면 진형·선공 편 순).
   * 평타로 죽이면 평타 친 영웅은 차례 시작 때 이미 맨 뒤로 갔으므로 그 뒤에 죽은 영웅
   */
  ctx.requeueDeadToBack = () => {
    if (ctx.basicQueueDeaths.length === 0) return;
    const deaths = ctx.basicQueueDeaths;
    ctx.basicQueueDeaths = [];
    if (ctx.basicQueue.length === 0) ctx.refillBasicQueue();
    const first = new Map<UnitState, { action: number; i: number }>();
    deaths.forEach((d, i) => {
      if (!first.has(d.u)) first.set(d.u, { action: d.action, i });
    });
    const speedOf = new Map<UnitState, number>();
    for (const u of first.keys()) speedOf.set(u, computeUnitCombatSnapshot(u).speed);
    const order = [...first.keys()].sort((a, b) => {
      const fa = first.get(a)!;
      const fb = first.get(b)!;
      if (fa.action !== fb.action) return fa.i - fb.i;
      const sa = speedOf.get(a)!;
      const sb = speedOf.get(b)!;
      if (sb !== sa) return sb - sa;
      if (a.spec.slot !== b.spec.slot) return a.spec.slot - b.spec.slot;
      return ctx.sideOrder.indexOf(a.spec.side) - ctx.sideOrder.indexOf(b.spec.side);
    });
    for (const u of order) {
      const at = ctx.basicQueue.indexOf(u.spec.unitId);
      if (at >= 0) ctx.basicQueue.splice(at, 1);
      ctx.basicQueue.push(u.spec.unitId);
    }
  };

  ctx.isBattleOver = (): boolean => {
    const allyAlive = ctx.getAliveSide("ally").length;
    const enemyAlive = ctx.getAliveSide("enemy").length;
    // 부활·불사·불굴 처리가 아직 남은 편은 전멸이 아님 (보통은 정산 ① 에서 이미 살아나 있음)
    const revivalPending = (allyAlive === 0 && ctx.sideStanding("ally")) || (enemyAlive === 0 && ctx.sideStanding("enemy"));
    if (revivalPending && ctx.elapsedSec < ctx.tuning.timeoutSec && ctx.turn < ctx.tuning.maxTurns) return false;
    if (allyAlive === 0 && enemyAlive === 0) {
      ctx.resultOutcome.winner = "draw";
      ctx.resultOutcome.reason = "wipeout";
      return true;
    }
    if (enemyAlive === 0) {
      ctx.resultOutcome.winner = "ally";
      ctx.resultOutcome.reason = "wipeout";
      return true;
    }
    if (allyAlive === 0) {
      ctx.resultOutcome.winner = "enemy";
      ctx.resultOutcome.reason = "wipeout";
      return true;
    }
    if (ctx.elapsedSec >= ctx.tuning.timeoutSec || ctx.turn >= ctx.tuning.maxTurns) {
      // Timeout: compare surviving count, then total HP ratio
      if (allyAlive !== enemyAlive) {
        ctx.resultOutcome.winner = allyAlive > enemyAlive ? "ally" : "enemy";
      } else {
        const allyPct =
          ctx.getAliveSide("ally").reduce((s, u) => s + u.hp / Math.max(1, u.maxHp), 0);
        const enemyPct =
          ctx.getAliveSide("enemy").reduce((s, u) => s + u.hp / Math.max(1, u.maxHp), 0);
        ctx.resultOutcome.winner = allyPct > enemyPct ? "ally" : enemyPct > allyPct ? "enemy" : "draw";
      }
      ctx.resultOutcome.reason = "timeout";
      return true;
    }
    return false;
  };


  ctx.cancelReservedForUnitIfCCed = (u: UnitState) => {
    if (!u.alive || !isUnitCrowdControlled(u)) return;
    const ccs = u.fifoMods
      .filter((m) => m.kind === "cc")
      .map((m) => m.label)
      .join(", ");
    const ownedSkillIds = new Set<string>([
      ...u.spec.activeSkills.map((s) => s.skillId),
      ...(u.spec.awakeningSkill ? [u.spec.awakeningSkill.skillId] : []),
    ]);
    const q = ctx.pendingReserved[u.spec.side];
    for (let qi = q.length - 1; qi >= 0; qi--) {
      if (ownedSkillIds.has(q[qi])) {
        const removedId = q.splice(qi, 1)[0];
        const skName =
          u.spec.awakeningSkill?.skillId === removedId
            ? u.spec.awakeningSkill.name
            : u.spec.activeSkills.find((s) => s.skillId === removedId)?.name ?? removedId;
        ctx.pushLog(
          "reserve_cancel",
          `${u.spec.name} 예약 취소`,
          `[${skName}] ${ccs} 상태로 예약 해제`,
          u
        );
      }
    }
  };

  ctx.cancelReservedIfCCed = () => {
    for (const u of ctx.units) {
      ctx.cancelReservedForUnitIfCCed(u);
    }
  };
}
