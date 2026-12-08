// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 큐·행동 정산 (끼어들기·적재·행동 정산 ①②③④·턴 큐 실행)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot } from "../formulas";
import { onAnyUnitDiedHeroHook } from "../heroHooks";
import { normalizeOpTiming, SETTLE_TIER } from "../opTiming";
import type { OpTiming, SurvivalKind } from "../opTiming";
import { SimSide, UnitState } from "../simTypes";

import type { ActionIrqTier, BattleContext, BattleQueueOp } from "./context";

export function installQueue(ctx: BattleContext): void {
  /** 포털에서 고른 시점에 fn 을 실행한다 (opTiming.ts: 사건 순간 / macro 끝 / 행동 정산 ①②③④ / EQ, 예전 값은 변환) */
  ctx.queue.runAtTiming = (timing: OpTiming | string, fn: () => void, owner: UnitState, label: string) => {
    const t = normalizeOpTiming(timing) ?? "enqueue";
    if (t === "instant") fn();
    else if (t === "after_macro") {
      if (ctx.queue.currentMacroEnd) ctx.queue.currentMacroEnd.push(fn);
      else ctx.hookRt.enqueueInterrupt(fn, owner.spec.unitId, label);
    } else if (t === "settle_hp" && ctx.queue.currentMacroEnd && ctx.queue.laterDamageInAction) {
      // HP N% 이하·권능 후속 (사용자 2026-12-08): 같은 행동에 피해 macro 가 더 남았으면 그 macro 끝 바로 (다음 피해 전에 면역·무효화·회복),
      // 마지막 피해 macro 에서 생겼으면 행동 정산 ③ (부활·사망 반응 뒤, 연속 발동 앞: 윤건 2스·하연 사례).
      // macro 끝 안에서도 정산 순서 그대로: 권능·권능 보호막 → HP N% 이하·권능 후속 → 방호·링크 전이 피해 (drainMacroEnd)
      ctx.queue.currentMacroEnd.push(Object.assign(fn, { macroEndRank: 1 }));
    } else if (t in SETTLE_TIER) {
      ctx.queue.pushActionIrq(SETTLE_TIER[t as keyof typeof SETTLE_TIER], fn, owner, label);
    } else ctx.hookRt.enqueuePostAction(fn, owner.spec.unitId, label); // 6 EQ
  };

  /**
   * macro 끝 목록 실행: 정산 순서대로 (사용자 2026-12-08, 사례 C15). 0 = 권능 등 macro 끝 효과 → 1 = HP N% 이하·권능 후속 → 2 = 방호·링크 전이 피해.
   * 같은 순위는 들어온 순서. 실행 중 더해진 것(권능 → 권능 발동 시 묶음)도 같은 규칙으로
   */
  ctx.queue.drainMacroEnd = (q: Array<() => void>) => {
    const rank = (f: () => void) => (f as { macroEndRank?: number }).macroEndRank ?? 0;
    while (q.length) {
      let best = 0;
      for (let i = 1; i < q.length; i++) if (rank(q[i]) < rank(q[best])) best = i;
      q.splice(best, 1)[0]();
    }
  };

  /**
   * 사망하면 그 영웅이 걸어 둔 대기 항목은 큐에서 빠짐 (사용자 규칙 2026-12-07).
   * 넣을 때의 사망 횟수를 기억해 두고, 꺼낼 때 그사이 한 번이라도 죽었으면(부활했어도) 실행하지 않음.
   * 죽은 뒤에 넣은 항목(부활 처리·자신 사망 시·사망 반응)은 사망 횟수가 같아 그대로 실행
   */
  ctx.queue.dropIfOwnerDied = (fn: () => void, ownerUnitId?: string, label?: string): (() => void) => {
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

  ctx.queue.pushInterruptOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = ctx.queue.dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (ctx.queue.activeInterruptTagged) ctx.queue.activeInterruptTagged.push({ fn, ownerUnitId, label });
    else if (ctx.queue.activeInterruptQueue) ctx.queue.activeInterruptQueue.push(fn);
    else fn();
  };

  ctx.queue.pushEnqueueOp = (fnRaw: () => void, ownerUnitId?: string, label?: string) => {
    const fn = ctx.queue.dropIfOwnerDied(fnRaw, ownerUnitId, label);
    if (ctx.queue.activeEnqueueTagged) ctx.queue.activeEnqueueTagged.push({ fn, ownerUnitId, label });
    else if (ctx.queue.activePostQueue) ctx.queue.activePostQueue.push(fn);
    else fn();
  };
  /** 지금 행동의 정산 묶음에 넣는다 (큐 밖이면 바로 실행) */
  ctx.queue.pushActionIrq = (tier: ActionIrqTier, fnRaw: () => void, unit: UnitState | undefined, label: string, revive?: SurvivalKind) => {
    // ④ 공격 쪽 후속(연속 발동 등)은 대기 중 시전자가 죽으면 제거. ①(생존 후속)·②(사망 반응 등)·③(HP N% 이하·권능 후속, 꺼낼 때 따로 확인)은 그대로
    const fn = tier === 4 && unit ? ctx.queue.dropIfOwnerDied(fnRaw, unit.spec.unitId, label) : fnRaw;
    if (!ctx.queue.activeInterruptTagged && !ctx.queue.activeInterruptQueue) {
      fn();
      return;
    }
    ctx.queue.actionBatch.push({ tier, unit, run: fn, label, revive });
  };
  /** 사망(부활·불사·불굴로 살아난 것 포함)에 대한 다른 영웅의 '사망 시' 반응 = 행동 정산 ② */
  ctx.queue.queueDeathSettle = (dead: UnitState) => {
    ctx.queue.pushActionIrq(
      2,
      () => {
        onAnyUnitDiedHeroHook(ctx.hookRt, dead);
        ctx.watch?.emit({ type: "death", unit: dead, scope: "others" });
      },
      dead,
      `${dead.spec.name} 사망 반응`
    );
  };
  /**
   * 행동이 끝났으면 모아 둔 반응을 ①②③④ 순서로 큐 맨 앞에 올린다 (사용자 2026-12-08, 윤건 2스·하연 권능 인게임):
   * ① 생존 후속(부활·불사·불굴, 부활/불사/불굴 시, 자신 사망 시, CC 걸릴 시) → ② 사망·상태 반응(파이 무효화 증가 등)
   * → ③ HP N% 이하(하연 50% 회복·보호막)·권능 후속(생명력 교환 등) → ④ 연속 발동·처치 시
   */
  ctx.queue.flushActionBatch = (queue: BattleQueueOp[]) => {
    if (ctx.queue.actionBatch.length === 0) return;
    const batch = ctx.queue.actionBatch;
    ctx.queue.actionBatch = [];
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
    // ① 안에서 동시에 살아나는 영웅: 종류 순(부활+위장 → 부활 → 불사 → 불굴), 같은 종류는 진형 순 (사용자 2026-12-07·12-08, 인게임 관찰).
    // 부활+위장 = '자신 부활 시 위장' 이 있는 부활(시노부): 같은 행동에 부활 영웅이 여럿이면 가장 먼저 (사용자 2026-12-08).
    // 살아나는 영웅의 다른 ① 항목(자신 사망 시 등)은 그 영웅의 살아나기와 함께 움직임(영웅 안 순서는 그대로). 나머지 ① 항목 자리는 그대로
    const REVIVE_RANK: Partial<Record<SurvivalKind, number>> = { revive: 1, immortality: 2, indomitable: 3 };
    type BatchItem = (typeof keyed)[number]["b"];
    const reviveRank = (b: BatchItem) =>
      b.revive === "revive" && b.unit?.spec.survival?.revive?.camouflageTurns ? 0 : REVIVE_RANK[b.revive!]!;
    const reviving = new Map<UnitState, { rank: number; first: number }>();
    keyed.forEach((k, i) => {
      if (k.b.tier !== 1 || !k.b.unit || !k.b.revive || REVIVE_RANK[k.b.revive] === undefined) return;
      const prev = reviving.get(k.b.unit);
      const rank = reviveRank(k.b);
      reviving.set(k.b.unit, { rank: prev ? Math.min(prev.rank, rank) : rank, first: prev ? prev.first : i });
    });
    if (reviving.size > 1) {
      const slots = keyed.map((k, i) => (k.b.tier === 1 && k.b.unit && reviving.has(k.b.unit) ? i : -1)).filter((i) => i >= 0);
      const order = [...reviving.keys()].sort((ux, uy) => {
        const rx = reviving.get(ux)!;
        const ry = reviving.get(uy)!;
        if (rx.rank !== ry.rank) return rx.rank - ry.rank;
        if (ux.spec.slot !== uy.spec.slot) return ux.spec.slot - uy.spec.slot;
        const dx = ctx.sideOrder.indexOf(ux.spec.side);
        const dy = ctx.sideOrder.indexOf(uy.spec.side);
        if (dx !== dy) return dx - dy;
        return rx.first - ry.first;
      });
      const items = order.flatMap((u) => slots.map((i) => keyed[i]).filter((k) => k.b.unit === u));
      slots.forEach((pos, j) => (keyed[pos] = items[j]));
    }
    const tierName = ["", "①", "②", "③", "④"];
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
   * 행동마다 자기 적재 (사용자 2026-12-07): 정산(①②③④)이나 끼어들기에서 나간 추가 행동(연속 발동, '부활 시' 청천벽력 같은 사건형 조건 발동)이
   * 등록한 적재는 그 행동 가지(행동 + 그 정산)가 끝나면 바로 처리하고 바깥 정산으로 돌아감 (청천벽력 처치 → 태오 → 윤건 연속 발동).
   * 적재에서 나간 행동(추가타·태오·반격)의 적재는 차례 적재 줄 끝 그대로 (동영 −10% → 불굴 +40 → 태오)
   */
  ctx.queue.SCOPE_EQ = true;
  ctx.queue.runSingleTurnQueue = (initialOps: BattleQueueOp[]) => {
    ctx.queue.queueDepth++;
    const prevCounterSides = ctx.activeTurnCounteredSides;
    ctx.activeTurnCounteredSides = new Set<SimSide>();
    const prevPhase = ctx.queue.activeQueuePhase;
    const prevSource = ctx.queue.activeQueueSource;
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
      if (op.actionId === undefined) op.actionId = ++ctx.queue.actionSeq;
      const endActionIfDone = () => {
        if (queue[0]?.actionId !== op.actionId) ctx.queue.flushActionBatch(queue);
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
      const prevInt = ctx.queue.activeInterruptQueue;
      const prevPost = ctx.queue.activePostQueue;
      const prevTaggedInt = ctx.queue.activeInterruptTagged;
      const prevTaggedEnq = ctx.queue.activeEnqueueTagged;

      ctx.queue.activeInterruptQueue = interrupts;
      ctx.queue.activePostQueue = enqueues;
      ctx.queue.activeInterruptTagged = taggedInt;
      ctx.queue.activeEnqueueTagged = taggedEnq;
      ctx.queue.activeQueueSource = op.source;
      ctx.queue.activeQueuePhase = op.source === "enqueue" ? "post" : "combat";

      ctx.queue.opRanAction = false;
      op.run();
      const scoped = ctx.queue.SCOPE_EQ && freshIrq && ctx.queue.opRanAction;

      ctx.queue.activeInterruptQueue = prevInt;
      ctx.queue.activePostQueue = prevPost;
      ctx.queue.activeInterruptTagged = prevTaggedInt;
      ctx.queue.activeEnqueueTagged = prevTaggedEnq;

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
    ctx.queue.queueDepth--;
    ctx.cancelReservedIfCCed();
    ctx.queue.activeQueuePhase = prevPhase;
    ctx.queue.activeQueueSource = prevSource;
  };

  ctx.queue.runTurnDeque = (
    initialAction: () => void,
    _onBeforePostActions?: () => void,
    actor?: UnitState
  ) => {
    ctx.queue.runSingleTurnQueue([
      { source: "stage0", ownerUnitId: actor?.spec.unitId, run: initialAction },
    ]);
  };
}
