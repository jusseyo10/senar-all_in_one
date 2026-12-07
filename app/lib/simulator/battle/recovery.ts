// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 회복·보호막
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot, sumUnitStatModsPair } from "../formulas";
import { UnitState } from "../simTypes";
import type { BattleContext } from "./context";

export function installRecovery(ctx: BattleContext): void {

  ctx.applyHeal = (
    caster: UnitState,
    target: UnitState,
    amount: number,
    _label: string
  ): number => {
    if (!target.alive || amount <= 0) return 0;
    if (ctx.isHpFixedSurvival(target)) return 0; // 불사·불굴 중 회복 X
    const tSnap = computeUnitCombatSnapshot(target);
    if (tSnap.healBlocked || tSnap.hpLocked) return 0;
    const prevHp = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const healed = Math.max(0, target.hp - prevHp);
    caster.totalHealingDone += healed;
    return healed;
  };

  ctx.applyShield = (
    target: UnitState,
    amount: number,
    turns: number,
    sourceUnitId: string,
    label: string,
    undispellable = false
  ) => {
    if (!target.alive || amount <= 0) return;
    // 불사 상태(생명력 1 고정)에선 보호막이 의미 없어 생기지 않음 (사용자 2026-12-06)
    if (ctx.isHpFixedSurvival(target)) return;
    const snap = computeUnitCombatSnapshot(target);
    if (snap.buffBlocked) return;
    // 받는 보호막 감소 (이브 6초월·스쿨드): 받는 보호막량이 N% 줄어듦, 최대 100%
    const shieldDown = Math.min(100, Math.abs(sumUnitStatModsPair(target, "shield_down_pct", "shield_down_pct")));
    if (shieldDown > 0) amount = Math.floor(amount * (1 - shieldDown / 100));
    if (amount <= 0) return;
    // 보호막은 하나 (사용자 규칙 2026-12-07): 새 보호막이 '현재 남은 수치'보다 높을 때만 수치·턴·해제 속성(해제 불가/가능)을 전부 덮어씀.
    // 해제 불가 권능 보호막이라도 남은 수치가 더 낮으면 해제 가능 보호막으로 바뀜. 같거나 낮으면 무시
    if (amount > target.shield) {
      target.shield = amount;
      target.shieldMax = amount;
      target.fifoMods = target.fifoMods.filter((m) => m.key !== "active_shield");
      ctx.addFifoMod(target, sourceUnitId, {
        key: "active_shield",
        label,
        kind: "shield",
        stat: "shield",
        value: amount,
        turns,
        baseChance: 100,
        ...(undispellable ? { undispellable: true } : {}),
      });
    }
  };
}
