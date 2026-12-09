// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 전투 로그·상태 사진 기록
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { BattleEffectNote, BattleEventLog, DamageBreakdown, SimSide, UnitState } from "../simTypes";
import { computeUnitCombatSnapshot } from "../formulas";
import { buildSnapshot } from "./unitState";
import type { BattleContext } from "./context";

export function installLog(ctx: BattleContext): void {
  // 지금 살아 있는 유닛의 기본 공격(평타) 턴 대기열 순서 (index 0 = 다음 평타 head, 끝 = tail). 재생 화면용
  ctx.getCurrentBasicTurnQueue = (): string[] => {
    const aliveById = new Map<string, UnitState>();
    for (const u of ctx.units) {
      if (u.alive) aliveById.set(u.spec.unitId, u);
    }
    const result: string[] = [];
    const seen = new Set<string>();
    // 1. 현재 basicQueue에 남아 있는 생존 유닛 (head 우선, 기존 순서 유지)
    for (const uid of ctx.basicQueue ?? []) {
      if (aliveById.has(uid) && !seen.has(uid)) {
        result.push(uid);
        seen.add(uid);
      }
    }
    // 2. 이미 이번 사이클에 행동했거나 아직 basicQueue가 채워지기 전인 생존 유닛 (속공 내림차순, 동속 시 슬롯·선공팀 순)
    const rest: UnitState[] = [];
    for (const u of ctx.units) {
      if (u.alive && !seen.has(u.spec.unitId)) {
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
    } else if (kind === "survival" && /(?:부활|불굴|불사)/.test(title) && !/(?:감소|강화|증가|해제)/.test(title)) {
      ctx.elapseHook?.(ctx.tuning.dtSurvivalSec);
    }
    if (!ctx.captureSnapshots && ctx.logs.length > 0 && kind !== "end") {
      // Monte Carlo speed optimization when snapshots are not needed
      return;
    }
    const depthMark = ctx.logExtraDepth > 0 ? `${"↳".repeat(ctx.logExtraDepth)} ` : "";
    const phaseMark = ctx.logPhasePrefix && !title.startsWith("[") ? `${ctx.logPhasePrefix} ` : "";
    title = `${depthMark}${phaseMark}${title}`;
    const pveScore = ctx.pve
      ? ctx.units.filter((u) => u.spec.side === "ally").reduce((s, u) => s + u.totalDamageDealt, 0)
      : undefined;
    ctx.logs.push({
      stepIdx: ctx.stepIdx++,
      depth: ctx.logExtraDepth > 0 ? ctx.logExtraDepth : undefined,
      extraKind: kind === "counter" && (ctx.logExtraKind === "엄호" || ctx.logExtraKind === "협공") ? ctx.logExtraKind : undefined,
      turn: ctx.turn,
      elapsedSec: Math.round(ctx.elapsedSec * 100) / 100,
      queuePhase: kind === "init" ? "init" : kind === "end" ? "end" : ctx.queue.activeQueuePhase,
      queueSource: kind === "init" || kind === "end" || kind === "turn_start" ? "stage0" : ctx.queue.activeQueueSource,
      kind,
      actorUnitId: actor?.spec.unitId,
      actorSide: actor?.spec.side,
      actorName: actor?.spec.name,
      title,
      detail,
      breakdowns,
      effectNotes: effectNotes && effectNotes.length > 0 ? effectNotes : undefined,
      skillMeta,
      basicTurnQueue: ctx.getCurrentBasicTurnQueue(),
      ...(pveScore !== undefined ? { pveScore } : {}),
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
