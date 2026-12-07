// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 큐·행동 정산 (끼어들기·적재·행동 정산 ①②③·턴 큐 실행)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot, isUnitCrowdControlled } from "../formulas";
import { onAnyUnitDiedHeroHook } from "../heroHooks";
import { SURVIVAL_DEFAULT_TIMING, normalizeOpTiming } from "../opTiming";
import type { OpTiming, SurvivalKind } from "../opTiming";
import { EffectMicroOp, EffectTriggerEvent, SimSide, UnitState } from "../simTypes";
import type { ActionIrqTier, BattleContext, BattleQueueOp } from "./context";

export function installQueue(ctx: BattleContext): void {
  /** 포털에서 고른 시점에 fn 을 실행한다 (opTiming.ts: 사건 순간 / macro 끝 / 행동 정산 ①②③ / EQ, 예전 값은 변환) */
  ctx.runAtTiming = (timing: OpTiming | string, fn: () => void, owner: UnitState, label: string) => {
    const t = normalizeOpTiming(timing) ?? "enqueue";
    if (t === "instant") fn();
    else if (t === "after_macro") {
      if (ctx.currentMacroEnd) ctx.currentMacroEnd.push(fn);
      else ctx.hookRt.enqueueInterrupt(fn, owner.spec.unitId, label);
    } else if (t === "settle_1" || t === "settle_2" || t === "settle_3") {
      ctx.pushActionIrq(Number(t.slice(-1)) as ActionIrqTier, fn, owner, label);
    } else ctx.hookRt.enqueuePostAction(fn, owner.spec.unitId, label); // 6 EQ
  };
  /** 부활·불사·불굴 처리를 기다리는 영웅 (사망 상태지만 곧 살아남) */
  ctx.pendingRevival = new Set<UnitState>();
  ctx.markPendingRevival = (u: UnitState, fn: () => void) => {
    ctx.pendingRevival.add(u);
    return () => {
      ctx.pendingRevival.delete(u);
      fn();
    };
  };
  /** 전멸 판정용: 살아 있거나 부활·불사·불굴 대기 중인 영웅이 있는 편인가 */
  ctx.sideStanding = (side: SimSide) => ctx.units.some((u) => u.spec.side === side && (u.alive || ctx.pendingRevival.has(u)));
  ctx.SURVIVAL_NAME = { revive: "부활", immortality: "불사", indomitable: "불굴", authority: "권능" };
  /** 권능·부활·불사·불굴 후속: 설정이 없으면 권능은 macro op 끝난 뒤, 나머지는 행동 정산 ① */
  ctx.scheduleSurvival = (u: UnitState, kind: SurvivalKind, emitRaw: () => void) => {
    // 부활·불사·불굴로 살아날 예정인 영웅은 전멸 판정에서 살아 있는 것으로 본다 (마지막 1명 부활, 사용자 2026-12-07)
    const emit = kind === "authority" ? emitRaw : ctx.markPendingRevival(u, emitRaw);
    const t = u.spec.survivalTiming?.[kind] ?? SURVIVAL_DEFAULT_TIMING[kind];
    if (t) ctx.runAtTiming(t, emit, u, `${u.spec.name} ${kind} 후속`);
    // 부활 실행·불사·불굴 처리 = 행동 정산 ① (그때까지 사망 상태: 젠이츠 2스로 처치 → 부활해도 같은 스킬 방깎 안 걸림)
    else ctx.pushActionIrq(1, emit, u, `${u.spec.name} ${ctx.SURVIVAL_NAME[kind] ?? kind}`, kind);
    // 살아난 것도 '사망': 다른 영웅의 사망 반응은 죽은 행동의 정산 ③ 에서 (부활 실행 뒤 따로 세지 않음)
    if (kind !== "authority") ctx.queueDeathSettle(u);
  };

  ctx.effectOpsRegistry = {
    ...(ctx.params.enemyTeam.effectOpsByName || {}),
    ...(ctx.params.allyTeam.effectOpsByName || {}),
  };
  ctx.getEffectOpsForEvent = (effectName: string, event: EffectTriggerEvent): EffectMicroOp[] => {
    const list = ctx.effectOpsRegistry[effectName];
    if (!list || list.length === 0) return [];
    return list.filter((op) => op.triggerEvent === event);
  };

  /**
   * 사망하면 그 영웅이 걸어 둔 대기 항목은 큐에서 빠짐 (사용자 규칙 2026-12-07).
   * 넣을 때의 사망 횟수를 기억해 두고, 꺼낼 때 그사이 한 번이라도 죽었으면(부활했어도) 실행하지 않음.
   * 죽은 뒤에 넣은 항목(부활 처리·자신 사망 시·사망 반응)은 사망 횟수가 같아 그대로 실행
   */
  ctx.dropIfOwnerDied = (fn: () => void, ownerUnitId?: string, label?: string): (() => void) => {
    const owner = ownerUnitId ? ctx.units.find((u) => u.spec.unitId === ownerUnitId) : undefined;
    if (!owner) return fn;
    const life = owner.deathCount;
    return () => {
      if (owner.deathCount !== life) {
        ctx.pushLog("passive_proc", `${owner.spec.name} 대기 항목 제거`, `${label ?? "대기 op"}: 대기 중 사망 → 큐에서 제거`, owner);
        return;
      }
      fn();
    };
  };

  ctx.pushInterruptOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = ctx.dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (ctx.activeInterruptTagged) ctx.activeInterruptTagged.push({ fn, ownerUnitId, label });
    else if (ctx.activeInterruptQueue) ctx.activeInterruptQueue.push(fn);
    else fn();
  };

  ctx.pushEnqueueOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = ctx.dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (ctx.activeEnqueueTagged) ctx.activeEnqueueTagged.push({ fn, ownerUnitId, label });
    else if (ctx.activePostQueue) ctx.activePostQueue.push(fn);
    else fn();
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

  /**
   * 사망 후 부활(부활·불사·불굴, 아군 부활 스킬) 때 초기화 (사용자 2026-12-06: 부활 = 패시브 다시 훑기).
   * - 고유 효과 중첩(귀면·사냥술·독 축적 등)은 0. 패시브에 적힌 [상시] 고유 효과(탄지로 6초월 내비치는 세계)는 유지
   * - 엔진 누적 카운터(customCounters)는 0. 편성 판정·방호 배정·성진우 레벨은 유지
   * - 감시표 카운터(N회 발동·N명 사망 등)는 유지 (사용자 2026-12-07: 바엘 사망 수는 부활 뒤에도 이어짐)
   * - '(전투당 1회)' 사용 기록은 유지
   */
  ctx.resetOnRevival = (u: UnitState) => {
    const passiveKeys = new Set(u.spec.passivePermanentMods.map((m) => m.key));
    u.permanentMods = u.permanentMods.filter((m) => !m.groupKey.startsWith("custom_") || passiveKeys.has(m.key));
    const kept: Record<string, number> = {};
    for (const [ck, cv] of Object.entries(u.customCounters)) {
      if (ck.startsWith("start_role_") || ck === "guarded_by_slot" || ck === "level_up") kept[ck] = cv;
    }
    u.customCounters = kept;
    ctx.watch?.resetCounters(u);
  };
  /** 지금 행동의 정산 묶음에 넣는다 (큐 밖이면 바로 실행) */
  ctx.pushActionIrq = (tier: ActionIrqTier, fnRaw: () => void, unit: UnitState | undefined, label: string, revive?: SurvivalKind) => {
    // ② 공격 쪽 후속(연속 발동 등)은 대기 중 시전자가 죽으면 제거. ①(생존 후속)·③(사망 반응 등)은 죽어서 생기는 일이라 그대로
    const fn = tier === 2 && unit ? ctx.dropIfOwnerDied(fnRaw, unit.spec.unitId, label) : fnRaw;
    if (!ctx.activeInterruptTagged && !ctx.activeInterruptQueue) {
      fn();
      return;
    }
    ctx.actionBatch.push({ tier, unit, run: fn, label, revive });
  };
  /** 사망(부활·불사·불굴로 살아난 것 포함)에 대한 다른 영웅의 '사망 시' 반응 = 행동 정산 ③ */
  ctx.queueDeathSettle = (dead: UnitState) => {
    ctx.pushActionIrq(
      3,
      () => {
        onAnyUnitDiedHeroHook(ctx.hookRt, dead);
        ctx.watch?.emit({ type: "death", unit: dead, scope: "others" });
      },
      dead,
      `${dead.spec.name} 사망 반응`
    );
  };
  /** 행동이 끝났으면 모아 둔 반응을 ①②③ 순서로 큐 맨 앞에 올린다 */
  ctx.flushActionBatch = (queue: BattleQueueOp[]) => {
    if (ctx.actionBatch.length === 0) return;
    const batch = ctx.actionBatch;
    ctx.actionBatch = [];
    if (!ctx.sideStanding("ally") || !ctx.sideStanding("enemy")) return; // 전투 끝 (부활·불사·불굴 대기 중이면 아직 안 끝남)
    const spd = new Map<UnitState, number>();
    const speedOf = (u?: UnitState) => {
      if (!u) return 0;
      if (!spd.has(u)) spd.set(u, computeUnitCombatSnapshot(u).speed);
      return spd.get(u)!;
    };
    const keyed = batch.map((b, i) => ({ b, i }));
    keyed.sort((x, y) => {
      if (x.b.tier !== y.b.tier) return x.b.tier - y.b.tier;
      const sx = speedOf(x.b.unit);
      const sy = speedOf(y.b.unit);
      if (sy !== sx) return sy - sx;
      const px = x.b.unit?.spec.slot ?? 99;
      const py = y.b.unit?.spec.slot ?? 99;
      if (px !== py) return px - py;
      const dx = x.b.unit ? ctx.sideOrder.indexOf(x.b.unit.spec.side) : 9;
      const dy = y.b.unit ? ctx.sideOrder.indexOf(y.b.unit.spec.side) : 9;
      if (dx !== dy) return dx - dy;
      return x.i - y.i;
    });
    // ① 안에서 동시에 살아나는 영웅: 종류 순(부활 → 불사 → 불굴), 같은 종류는 진형 순 (사용자 2026-12-07, 인게임 관찰).
    // 살아나기 항목끼리만 자리를 바꾸고 다른 ① 항목(자신 사망 시 등)의 자리는 그대로
    const REVIVE_RANK: Partial<Record<SurvivalKind, number>> = { revive: 0, immortality: 1, indomitable: 2 };
    const slots = keyed.map((k, i) => (k.b.tier === 1 && k.b.revive && REVIVE_RANK[k.b.revive] !== undefined ? i : -1)).filter((i) => i >= 0);
    if (slots.length > 1) {
      const items = slots.map((i) => keyed[i]).sort((x, y) => {
        const rx = REVIVE_RANK[x.b.revive!]!;
        const ry = REVIVE_RANK[y.b.revive!]!;
        if (rx !== ry) return rx - ry;
        const px = x.b.unit?.spec.slot ?? 99;
        const py = y.b.unit?.spec.slot ?? 99;
        if (px !== py) return px - py;
        const dx = x.b.unit ? ctx.sideOrder.indexOf(x.b.unit.spec.side) : 9;
        const dy = y.b.unit ? ctx.sideOrder.indexOf(y.b.unit.spec.side) : 9;
        if (dx !== dy) return dx - dy;
        return x.i - y.i;
      });
      slots.forEach((pos, j) => (keyed[pos] = items[j]));
    }
    const tierName = ["", "①", "②", "③"];
    ctx.pushLog(
      "passive_proc",
      `[행동 정산]`,
      keyed.map((k) => `${tierName[k.b.tier]} ${k.b.label}`).join(" → ")
    );
    queue.unshift(
      ...keyed.map((k) => ({ source: "interrupt" as const, label: `[행동 정산${tierName[k.b.tier]}] ${k.b.label}`, run: k.b.run }))
    );
  };
  /**
   * 행동마다 자기 적재 (사용자 2026-12-07): 정산(①②③)이나 끼어들기에서 나간 추가 행동(연속 발동, '부활 시' 청천벽력 같은 사건형 조건 발동)이
   * 등록한 적재는 그 행동 가지(행동 + 그 정산)가 끝나면 바로 처리하고 바깥 정산으로 돌아감 (청천벽력 처치 → 태오 → 윤건 연속 발동).
   * 적재에서 나간 행동(추가타·태오·반격)의 적재는 차례 적재 줄 끝 그대로 (동영 −10% → 불굴 +40 → 태오)
   */
  ctx.SCOPE_EQ = true;
  ctx.runSingleTurnQueue = (initialOps: BattleQueueOp[]) => {
    ctx.queueDepth++;
    const prevCounterSides = ctx.activeTurnCounteredSides;
    ctx.activeTurnCounteredSides = new Set<SimSide>();
    const prevPhase = ctx.activeQueuePhase;
    const prevSource = ctx.activeQueueSource;
    const queue: BattleQueueOp[] = [...initialOps];
    let guard = 0;
    // 끼어든 행동의 적재 묶음 (행동마다 자기 적재, SCOPE_EQ)
    const eqScopes: BattleQueueOp[][] = [];

    while (queue.length > 0 && guard < 200) {
      guard++;
      const op: BattleQueueOp = queue.shift()!;
      if (op.scopeEq) {
        eqScopes.pop();
        if (op.scopeEq.length) queue.unshift(...op.scopeEq);
        continue;
      }
      const freshIrq = op.source === "interrupt" && op.actionId === undefined;
      const remainingBefore = queue.length;
      // 행동 번호: 같은 행동(자기 차례 선언 + 그 스킬 op 들, 그 안에서 생긴 끼어들기)은 같은 번호. 없으면 이 op 하나가 한 행동
      if (op.actionId === undefined) op.actionId = ++ctx.actionSeq;
      const endActionIfDone = () => {
        if (queue[0]?.actionId !== op.actionId) ctx.flushActionBatch(queue);
      };
      // 사망한 영웅의 미실행 stage0 / enqueue 오퍼레이션은 자동 클리어
      if (op.ownerUnitId && op.source !== "interrupt") {
        const owner = ctx.units.find((u) => u.spec.unitId === op.ownerUnitId);
        if (owner && !owner.alive) {
          endActionIfDone();
          continue;
        }
      }

      const startLogIdx = ctx.logs.length;
      const interrupts: Array<() => void> = [];
      const enqueues: Array<() => void> = [];
      const taggedInt: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> = [];
      const taggedEnq: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> = [];
      const prevInt = ctx.activeInterruptQueue;
      const prevPost = ctx.activePostQueue;
      const prevTaggedInt = ctx.activeInterruptTagged;
      const prevTaggedEnq = ctx.activeEnqueueTagged;

      ctx.activeInterruptQueue = interrupts;
      ctx.activePostQueue = enqueues;
      ctx.activeInterruptTagged = taggedInt;
      ctx.activeEnqueueTagged = taggedEnq;
      ctx.activeQueueSource = op.source;
      ctx.activeQueuePhase = op.source === "enqueue" ? "post" : "combat";

      ctx.opRanAction = false;
      op.run();
      const scoped = ctx.SCOPE_EQ && freshIrq && ctx.opRanAction;

      ctx.activeInterruptQueue = prevInt;
      ctx.activePostQueue = prevPost;
      ctx.activeInterruptTagged = prevTaggedInt;
      ctx.activeEnqueueTagged = prevTaggedEnq;

      // untagged interrupts/enqueues (pushed via activeInterruptQueue / activePostQueue)
      const intOps: BattleQueueOp[] = [
        ...taggedInt.map((t) => ({ source: "interrupt" as const, label: t.label ?? "끼어들기 op", ownerUnitId: t.ownerUnitId, run: t.fn, actionId: op.actionId })),
        ...interrupts.map((fn) => ({ source: "interrupt" as const, label: "끼어들기 op", ownerUnitId: op.ownerUnitId, run: fn, actionId: op.actionId })),
      ];
      const enqOps: BattleQueueOp[] = [
        ...taggedEnq.map((t) => ({ source: "enqueue" as const, label: t.label ?? "후속 enqueue op", ownerUnitId: t.ownerUnitId, run: t.fn })),
        ...enqueues.map((fn) => ({ source: "enqueue" as const, label: "후속 enqueue op", ownerUnitId: op.ownerUnitId, run: fn })),
      ];

      if (intOps.length > 0) queue.unshift(...intOps);
      if (enqOps.length > 0 && !scoped) {
        if (eqScopes.length) eqScopes[eqScopes.length - 1].push(...enqOps);
        else queue.push(...enqOps);
      }
      endActionIfDone();
      if (scoped) {
        const list = [...enqOps];
        eqScopes.push(list);
        queue.splice(queue.length - remainingBefore, 0, { source: "enqueue", label: `[적재] ${op.label ?? "추가 행동"}`, run: () => {}, scopeEq: list });
      }

      if (ctx.captureSnapshots && ctx.logs.length > startLogIdx) {
        const trace = {
          currentOp: { label: op.label ?? op.source, source: op.source },
          remainingOps: queue.map((q) => ({ label: q.label ?? q.source, source: q.source })),
          addedInterrupts: intOps.length > 0 ? intOps.map((i) => i.label ?? "끼어들기 op") : undefined,
          addedEnqueues: enqOps.length > 0 ? enqOps.map((e) => e.label ?? "후속 enqueue op") : undefined,
        };
        for (let li = startLogIdx; li < ctx.logs.length; li++) {
          ctx.logs[li].queueTrace = trace;
        }
      }
    }

    ctx.activeTurnCounteredSides = prevCounterSides;
    ctx.queueDepth--;
    ctx.cancelReservedIfCCed();
    ctx.activeQueuePhase = prevPhase;
    ctx.activeQueueSource = prevSource;
  };

  ctx.runTurnDeque = (
    initialAction: () => void,
    _onBeforePostActions?: () => void,
    actor?: UnitState
  ) => {
    ctx.runSingleTurnQueue([
      { source: "stage0", ownerUnitId: actor?.spec.unitId, run: initialAction },
    ]);
  };
}
