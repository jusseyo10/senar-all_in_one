// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 전투 로그·상태 사진 기록
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { BattleEffectNote, BattleEventLog, DamageBreakdown, SimSide, UnitState } from "../simTypes";
import { computeUnitCombatSnapshot } from "../formulas";
import { buildSnapshot } from "./unitState";
import type { BattleContext } from "./context";

export function installLog(ctx: BattleContext): void {
  const prevAliveMap = new Map<string, boolean>();
  let revivedTailOrder: string[] = [];
  let prevQueueLen = 0;

  const syncRevivedTail = () => {
    const basicQueueLen = ctx.basicQueue?.length ?? 0;
    // If basicQueue was just refilled (length jumped up), clear revivedTailOrder for the new cycle
    if (basicQueueLen > prevQueueLen + 1) {
      revivedTailOrder = [];
    }
    prevQueueLen = basicQueueLen;

    for (const u of ctx.units) {
      const uid = u.spec.unitId;
      const wasAlive = prevAliveMap.get(uid);
      if (wasAlive === undefined) {
        prevAliveMap.set(uid, u.alive);
        continue;
      }
      if (wasAlive && !u.alive) {
        revivedTailOrder = revivedTailOrder.filter((id) => id !== uid);
      } else if (!wasAlive && u.alive) {
        if (!revivedTailOrder.includes(uid)) {
          revivedTailOrder.push(uid);
        }
      }
      prevAliveMap.set(uid, u.alive);
    }
  };

  // 지금 살아 있는 유닛의 기본 공격(평타) 턴 대기열 순서 (index 0 = 다음 평타 head, 끝 = tail). 재생 화면용
  ctx.getCurrentBasicTurnQueue = (): string[] => {
    syncRevivedTail();
    const aliveById = new Map<string, UnitState>();
    for (const u of ctx.units) {
      if (u.alive) aliveById.set(u.spec.unitId, u);
    }
    const revivedSet = new Set(revivedTailOrder.filter((id) => aliveById.has(id)));
    const result: string[] = [];
    const seen = new Set<string>();
    // 1. 현재 basicQueue에 남아 있는 생존 유닛 (방금 부활해 tail로 간 유닛 제외, head 우선)
    for (const uid of ctx.basicQueue ?? []) {
      if (aliveById.has(uid) && !revivedSet.has(uid) && !seen.has(uid)) {
        result.push(uid);
        seen.add(uid);
      }
    }
    // 2. 이미 이번 사이클에 행동했거나 아직 basicQueue가 채워지기 전인 생존 유닛 (속공 내림차순, 동속 시 슬롯·선공팀 순)
    const rest: UnitState[] = [];
    for (const u of ctx.units) {
      if (u.alive && !revivedSet.has(u.spec.unitId) && !seen.has(u.spec.unitId)) {
        rest.push(u);
      }
    }
    const spd = new Map<string, number>();
    const speedOf = (u: UnitState) => {
      let s = spd.get(u.spec.unitId);
      if (s === undefined) {
        s = computeUnitCombatSnapshot(u).speed;
        spd.set(u.spec.unitId, s);
      }
      return s;
    };
    rest.sort((a, b) => {
      const sa = speedOf(a);
      const sb = speedOf(b);
      if (sb !== sa) return sb - sa;
      if (a.spec.slot !== b.spec.slot) return a.spec.slot - b.spec.slot;
      const order = ctx.sideOrder ?? [];
      return order.indexOf(a.spec.side) - order.indexOf(b.spec.side);
    });
    for (const u of rest) {
      result.push(u.spec.unitId);
      seen.add(u.spec.unitId);
    }
    // 3. 방금 부활한 유닛들은 tail에 속공 내림차순 -> 진형 번호 오름차순(1->5) -> 선공팀 순으로 배치
    const revivedUnits: UnitState[] = [];
    for (const uid of revivedTailOrder) {
      const ru = aliveById.get(uid);
      if (ru && !seen.has(uid)) {
        revivedUnits.push(ru);
      }
    }
    revivedUnits.sort((a, b) => {
      const sa = speedOf(a);
      const sb = speedOf(b);
      if (sb !== sa) return sb - sa;
      if (a.spec.slot !== b.spec.slot) return a.spec.slot - b.spec.slot;
      const order = ctx.sideOrder ?? [];
      return order.indexOf(a.spec.side) - order.indexOf(b.spec.side);
    });
    for (const ru of revivedUnits) {
      result.push(ru.spec.unitId);
      seen.add(ru.spec.unitId);
    }
    return result;
  };

  ctx.pushLog = (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState,
    breakdowns?: DamageBreakdown[],
    effectNotes?: BattleEffectNote[],
    skillMeta?: BattleEventLog["skillMeta"]
  ) => {
    if (kind === "dot" || kind === "hot") {
      ctx.elapseHook?.(ctx.tuning.dtDotHotSec);
    } else if (kind === "survival" && /(?:부활|불굴|불사)/.test(title) && !/감소/.test(title)) {
      ctx.elapseHook?.(ctx.tuning.dtSurvivalSec);
    }
    if (!ctx.captureSnapshots && ctx.logs.length > 0 && kind !== "end") {
      // Monte Carlo speed optimization when snapshots are not needed
      return;
    }
    const depthMark = ctx.logExtraDepth > 0 ? `${"↳".repeat(ctx.logExtraDepth)} ` : "";
    const phaseMark = ctx.logPhasePrefix && !title.startsWith("[") ? `${ctx.logPhasePrefix} ` : "";
    title = `${depthMark}${phaseMark}${title}`;
    ctx.logs.push({
      stepIdx: ctx.stepIdx++,
      depth: ctx.logExtraDepth > 0 ? ctx.logExtraDepth : undefined,
      turn: ctx.turn,
      elapsedSec: Math.round(ctx.elapsedSec * 100) / 100,
      queuePhase: kind === "init" ? "init" : kind === "end" ? "end" : ctx.queue.activeQueuePhase,
      queueSource: kind === "init" || kind === "end" || kind === "turn_start" ? "stage0" : ctx.queue.activeQueueSource,
      kind,
      actorSide: actor?.spec.side,
      actorName: actor?.spec.name,
      title,
      detail,
      breakdowns,
      effectNotes: effectNotes && effectNotes.length > 0 ? effectNotes : undefined,
      skillMeta,
      basicTurnQueue: ctx.getCurrentBasicTurnQueue(),
      snapshot: ctx.captureSnapshots ? buildSnapshot(ctx.units, ctx.snapshotDispelRules) : [],
    });
  };

  ctx.getAliveSide = (side: SimSide) =>
    ctx.units.filter((u) => u.spec.side === side && u.alive);

  ctx.checkSurvivorCamouflageStrip = (side: SimSide) => {
    const alive = ctx.getAliveSide(side);
    if (
      alive.length > 0 &&
      alive.every((u) => u.fifoMods.some((m) => m.stat === "camouflage"))
    ) {
      let strippedAny = false;
      for (const survivor of alive) {
        const before = survivor.fifoMods.length;
        survivor.fifoMods = survivor.fifoMods.filter((m) => m.stat !== "camouflage");
        if (survivor.fifoMods.length !== before) {
          strippedAny = true;
          ctx.pushLog(
            "survival",
            `${survivor.spec.name} 위장 해제`,
            "팀 내 위장 외 공격 대상이 없어 위장 상태가 해제됨",
            survivor
          );
        }
      }
      void strippedAny;
    }
  };
}
