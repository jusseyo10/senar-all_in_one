// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 결정·채무 같은 카운터 효과
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeStatusSuccessPct, computeUnitCombatSnapshot } from "../formulas";
import { FifoModifier, UnitState } from "../simTypes";
import type { BattleContext } from "./context";

export function installCounters(ctx: BattleContext): void {
  ctx.decrementCrystalCounters = (target: UnitState, count: number, depth = 0) => {
    if (!target.alive || count <= 0 || depth > 12) return;
    const popped: FifoModifier[] = [];
    const kept: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (m.stat === "crystal") {
        m.value -= count;
        if (m.value <= 0) {
          popped.push(m);
          continue;
        }
      }
      kept.push(m);
    }
    if (popped.length === 0) return;
    target.fifoMods = kept;

    for (const cm of popped) {
      if (!target.alive) break;
      const srcUnit = ctx.units.find((u) => u.spec.unitId === cm.sourceUnitId) ?? null;
      const fixedDmg = cm.crystalFixedDmg ?? 2435;
      // 수정 결정 폭발은 도트/상태이상 고정 피해로 방호·링크·고통감내를 거치지 않음
      const res = ctx.applyDirectSingleHpDamage(srcUnit, target, fixedDmg, true, false, true); // 고정 피해 (축복 무시)
      ctx.activeEffectNotes?.push({
        kind: "debuff",
        text: `[수정 결정 폭발] ${target.spec.name}: ${fixedDmg.toLocaleString()} 고정 피해 (받은 피해 ${res.received.toLocaleString()})`,
      });
      ctx.pushLog(
        "dot",
        `[수정 결정 폭발] ${target.spec.name}`,
        `남은 피격 횟수를 다 채워 폭발 → ${fixedDmg.toLocaleString()} 고정 피해 (받은 피해 ${res.received.toLocaleString()}) · 이어서 스킬 쿨타임 증가 판정`,
        target
      );
      // 터질 때 쿨타임 증가 = 효과 사전 하위 부여 (값은 스킬에서 읽은 crystalCdIncSec 우선, 확률은 효과 적중·저항 반영)
      if (target.alive) {
        const cdSec = cm.crystalCdIncSec ?? 14;
        const done = ctx.applyEffectGrants("수정 결정", target, {
          sourceUnitId: cm.sourceUnitId,
          detail: ctx.detailOfUnit(srcUnit, "수정 결정"),
          roll: "status",
          override: { "쿨타임 증가": { value: cdSec } },
        });
        if (done?.length)
          ctx.activeEffectNotes?.push({ kind: "cd", text: `[수정 결정] ${target.spec.name}: 스킬 쿨타임 +${cdSec}초` });
        if (done === null && cdSec > 0 && !target.fifoMods.some((x) => x.stat === "cd_inc_immunity")) {
          const srcSnap = srcUnit ? ctx.statusSrcSnap(srcUnit) : null;
          const effPct = srcSnap ? computeStatusSuccessPct(100, srcSnap, computeUnitCombatSnapshot(target)) : 100;
          if (ctx.rng.chance(effPct)) {
            ctx.increaseCooldowns(target, cdSec);
            ctx.activeEffectNotes?.push({ kind: "cd", text: `[수정 결정] ${target.spec.name}: 스킬 쿨타임 +${cdSec}초` });
          }
        }
      }
      // 수정 결정이 터지면서 이 역시 도트 딜 처리가 되어 다른 수정 결정의 카운트를 줄임
      if (target.alive && target.fifoMods.some((m) => m.stat === "crystal")) {
        ctx.decrementCrystalCounters(target, 1, depth + 1);
      }
    }
  };

  /**
   * 악성 채무 (오르카, 사용자 2026-12-06 = 수정 결정과 같은 구조): 해제 가능한 디버프, 아이콘에 남은 피격 횟수.
   * 피격(직접 대상·지속 피해 틱)마다 1 감소, 0 이 되면 사라지고 효과 사전 하위 부여(방어력 감소·물리 취약 1중첩, 최대 2중첩, 해제 불가).
   * 최대 중첩이어도 악성 채무는 걸리지만 채워도 더 늘지 않음
   */
  ctx.decrementDebtCounters = (target: UnitState) => {
    if (!target.alive) return;
    const popped: FifoModifier[] = [];
    for (const m of target.fifoMods) {
      if (m.stat !== "debt") continue;
      m.value -= 1;
      if (m.value <= 0) popped.push(m);
    }
    if (!popped.length) return;
    target.fifoMods = target.fifoMods.filter((m) => !popped.includes(m));
    for (const dm of popped) {
      if (!target.alive) break;
      const src = ctx.units.find((u) => u.spec.unitId === dm.sourceUnitId) ?? null;
      const done = ctx.applyEffectGrants("악성 채무", target, {
        sourceUnitId: dm.sourceUnitId,
        detail: ctx.detailOfUnit(src, "악성 채무"),
        roll: "raw",
        undispellable: true,
        keyOf: (_k, stat) => `debt_${stat}`,
        labelOf: (l) => `${l}(악성 채무)`,
      });
      ctx.pushLog("passive_proc", `${target.spec.name} 악성 채무 발동`, done?.length ? done.join(" + ") : "부여 없음", target);
    }
  };
}
