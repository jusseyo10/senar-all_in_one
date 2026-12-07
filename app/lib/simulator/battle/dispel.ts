// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 해제·특수 디버프 종료·턴 감소
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot } from "../formulas";
import { onFifoModifierExpired } from "../heroHooks";
import { isUndispellableMod } from "../dispelRules";
import { FifoModifier, UnitState } from "../simTypes";
import { syncUnitMaxHp } from "./unitState";
import type { BattleContext } from "./context";

export function installDispel(ctx: BattleContext): void {

  ctx.handleSpecialDebuffEnd = (
    target: UnitState,
    m: FifoModifier,
    reason: "natural_tick" | "turn_reduction" | "dispel" | "detonate"
  ) => {
    if (!target.alive) return;
    const src = ctx.units.find((u) => u.spec.unitId === m.sourceUnitId) ?? null;
    const srcSnap = src ? ctx.statusSrcSnap(src) : null;
    const tSnap = computeUnitCombatSnapshot(target);

    if (m.stat === "freeze") {
      const raw = Math.floor(target.maxHp * 0.4 * (467 / (tSnap.def * 0.6 + 467)));
      const cap = srcSnap ? Math.floor(srcSnap.atk * 3.0) : raw;
      const dmg = Math.max(0, Math.min(raw, cap));
      if (dmg > 0) ctx.applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "glacial_freeze") {
      const raw = Math.floor(target.maxHp * 0.6 * (467 / (tSnap.def * 0.6 + 467)));
      const cap = srcSnap ? Math.floor(srcSnap.atk * 4.0) : raw;
      const dmg = Math.max(0, Math.min(raw, cap));
      if (dmg > 0) ctx.applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "petrify") {
      const atk = srcSnap ? srcSnap.atk : 1000;
      const dmg = Math.max(0, Math.floor(atk * 1.2 * (467 / (tSnap.def + 467))));
      if (dmg > 0) ctx.applyDirectSingleHpDamage(src, target, dmg, false, false);
    } else if (m.stat === "instant_death" && reason !== "dispel") {
      const expireOps = ctx.getEffectOpsForEvent("즉사", "on_expire_by_turn");
      const expireMsg = expireOps[0]?.condition
        ? `즉사 지속시간 만료로 즉시 사망`
        : "즉사 지속시간 만료로 즉시 사망";
      if (target.authorityAvailable) target.authorityAvailable = false;
      ctx.killUnitFromImmortalityLoss(target, expireMsg, src);
    } else if (m.stat === "mana_backflow" && (reason === "natural_tick" || reason === "turn_reduction")) {
      ctx.transferBackflow(target, [m], "만료");
    } else if (m.stat === "bomb" && reason !== "dispel") {
      const stacks = Math.max(1, m.stacks);
      const atk = srcSnap ? srcSnap.atk : 1000;
      const dmg = Math.max(0, Math.floor(atk * 1.2 * stacks * (467 / (tSnap.def * 0.6 + 467))));
      if (dmg > 0) ctx.applyDirectSingleHpDamage(src, target, dmg, false, false);
      // 터질 때 부여 = 효과 사전 하위 부여 (턴제 버프 감소·마비, 스킬 상세 수치 우선)
      if (target.alive) {
        const done = ctx.applyEffectGrants("폭탄", target, {
          sourceUnitId: m.sourceUnitId,
          detail: ctx.detailOfUnit(src, "폭탄"),
          roll: "raw",
          keyOf: (_k, stat) => (stat === "paralysis" ? "bomb_paralysis" : `bomb_${stat}`),
          labelOf: (l) => `${l}(폭탄)`,
        });
        if (done === null) {
          ctx.reduceEnemyBuffTurns(target, 1, src);
          if (target.alive && ctx.rng.chance(60))
            ctx.addFifoMod(target, m.sourceUnitId, { key: "bomb_paralysis", label: "마비(폭탄)", kind: "cc", stat: "paralysis", value: 1, turns: 2, baseChance: 100 });
        }
      }
    }
  };

  // 해제 가능 여부: 원문 [해제 불가]·중첩형 버프·16절 편집 값 (dispelRules.ts)
  ctx.dispelRuleMap = { ...(ctx.params.enemyTeam.dispelRules ?? {}), ...(ctx.params.allyTeam.dispelRules ?? {}) };
  ctx.undisp = (m: FifoModifier) => isUndispellableMod(m, ctx.dispelRuleMap);

  ctx.cleanseCC = (target: UnitState, maxCount = 3): number => {
    let removed = 0;
    const removedMods: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (removed < maxCount && m.kind === "cc" && !ctx.undisp(m)) {
        removed++;
        removedMods.push(m);
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    for (const rm of removedMods) {
      ctx.handleSpecialDebuffEnd(target, rm, "dispel");
    }
    return removed;
  };

  ctx.dispelEnemyBuffs = (target: UnitState, count: number, killer?: UnitState | null): number => {
    if (count <= 0 || !target.alive) return 0;
    let removed = 0;
    let immortalityRemoved = false;
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      // 버프 해제는 피해 면역(물리/마법/모든) · 피해 무효화 · 권능을 해제할 수 없음
      const immuneToDispel = ctx.IMMUNITY_STATS.has(m.stat) || m.stat === "nullify";
      if (
        removed < count &&
        !ctx.undisp(m) &&
        !immuneToDispel &&
        (m.kind === "buff" || m.kind === "hot" || m.kind === "shield")
      ) {
        removed++;
        if (m.stat === "shield") target.shield = 0;
        if (m.stat === "immortality") immortalityRemoved = true;
        onFifoModifierExpired(ctx.hookRt, target, m, "dispel");
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    ctx.syncUnitImmortalityAndImmunity(target);
    if (immortalityRemoved && target.immortalityTurnsRemaining <= 0 && target.alive) {
      ctx.killUnitFromImmortalityLoss(target, "버프 해제로 불사 제거 사망", killer, true);
    }
    return removed;
  };

  ctx.reduceEnemyBuffTurns = (target: UnitState, dec: number, killer?: UnitState | null): number => {
    if (dec <= 0 || !target.alive) return 0;
    let expiredCount = 0;
    let immortalityExpired = false;
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      // 턴제 버프 감소는 피해 면역을 포함해 모든 턴제 버프(해제불가 제외)에 적용 (횟수제 무효화는 제외)
      if (
        !ctx.undisp(m) &&
        m.stat !== "nullify" &&
        (m.kind === "buff" || m.kind === "hot" || m.kind === "shield")
      ) {
        m.turnsRemaining -= dec;
        if (m.turnsRemaining <= 0) {
          expiredCount++;
          if (m.stat === "shield") target.shield = 0;
          if (m.stat === "immortality") immortalityExpired = true;
          onFifoModifierExpired(ctx.hookRt, target, m, "turn_reduction");
          continue;
        }
      }
      kept.push(m);
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    ctx.syncUnitImmortalityAndImmunity(target);
    if (immortalityExpired && target.immortalityTurnsRemaining <= 0 && target.alive) {
      ctx.killUnitFromImmortalityLoss(target, "턴제 버프 감소로 불사 만료 사망", killer, true);
    }
    return expiredCount;
  };

  ctx.dispelAllyDebuffs = (target: UnitState, count: number): number => {
    if (count <= 0 || !target.alive) return 0;
    let removed = 0;
    const removedMods: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (
        removed < count &&
        !ctx.undisp(m) &&
        (m.kind === "debuff" || m.kind === "cc" || m.kind === "dot")
      ) {
        removed++;
        removedMods.push(m);
      } else {
        kept.push(m);
      }
    }
    target.fifoMods = kept;
    syncUnitMaxHp(target);
    for (const rm of removedMods) {
      ctx.handleSpecialDebuffEnd(target, rm, "dispel");
    }
    return removed;
  };
}
