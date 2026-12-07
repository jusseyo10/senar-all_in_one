// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 전투 로그·상태 사진 기록
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { BattleEffectNote, BattleEventLog, DamageBreakdown, SimSide, UnitState } from "../simTypes";
import { buildSnapshot } from "./unitState";
import type { BattleContext } from "./context";

export function installLog(ctx: BattleContext): void {

  ctx.pushLog = (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState,
    breakdowns?: DamageBreakdown[],
    effectNotes?: BattleEffectNote[]
  ) => {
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
      elapsedSec: Math.round(ctx.elapsedSec * 10) / 10,
      queuePhase: kind === "init" ? "init" : kind === "end" ? "end" : ctx.queue.activeQueuePhase,
      queueSource: kind === "init" || kind === "end" || kind === "turn_start" ? "stage0" : ctx.queue.activeQueueSource,
      kind,
      actorSide: actor?.spec.side,
      actorName: actor?.spec.name,
      title,
      detail,
      breakdowns,
      effectNotes: effectNotes && effectNotes.length > 0 ? effectNotes : undefined,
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
