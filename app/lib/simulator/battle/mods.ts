// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 버프·디버프(상시·턴제) 붙이기와 표식
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot, isUnitCrowdControlled } from "../formulas";
import { dictStackTrigger } from "../effectSubOps";
import { CompiledModifierTemplate, PermanentModifier, UnitState } from "../simTypes";
import { modSeq, syncUnitMaxHp } from "./unitState";
import type { BattleContext } from "./context";

export function installMods(ctx: BattleContext): void {
  ctx.addPermMod = (target: UnitState, mod: PermanentModifier) => {
    if (target.permanentMods.some((m) => m.key === mod.key)) return;
    // 마법 공격 영웅에게 물리 공격력 버프(양수) 미적용, 물리 공격 영웅에게 마법 공격력 버프(양수) 미적용
    if (mod.value > 0) {
      if (
        target.spec.attackType === "magic" &&
        (mod.stat === "phys_atk_pct" || mod.stat === "phys_dmg_up_pct")
      ) {
        return;
      }
      if (
        target.spec.attackType === "physical" &&
        (mod.stat === "magic_atk_pct" || mod.stat === "magic_dmg_up_pct")
      ) {
        return;
      }
    }
    // 같은 상시 그룹/동일 스탯(aura_*)에 자기보다 높은 수치가 이미 있으면 적용 안 함
    if (mod.value > 0 && mod.groupKey.startsWith("aura_")) {
      const idx = target.permanentMods.findIndex(
        (m) => (m.groupKey === mod.groupKey || m.stat === mod.stat) && m.value > 0
      );
      if (idx >= 0) {
        if (mod.value <= target.permanentMods[idx].value) {
          return;
        }
        target.permanentMods[idx] = mod;
        syncUnitMaxHp(target);
        return;
      }
    }
    target.permanentMods.push(mod);
    syncUnitMaxHp(target);
  };

  /**
   * 표식 발동 효과 (원문 부가효과 상세내용): 효과 사전 '[표식: X]' 의 하위 부여(grant)를 그대로 실행 (영웅·효과 이름 분기 없음).
   *  - to holder(표식 보유자): 턴제 버프 감소 등은 applyEffectGrants, '추가 피해'는 시전자가 살아 있을 때만
   *  - to source(표식을 건 시전자, 원문 '자신:'): 턴 있으면 턴제 버프, 턴 없이 [최대 N중첩]이면 상시 중첩 버프 (사망 전까지 유지)
   */
  ctx.runMarkEffect = (name: string, src: UnitState | null, target: UnitState) => {
    if (!target.alive) return;
    const effect = `[표식: ${name}]`;
    const spec = dictStackTrigger(effect);
    if (!spec?.grants.length) {
      ctx.pushLog("passive_proc", `[표식: ${name}] ${spec?.triggerStacks ?? 2}중첩`, `${target.spec.name}: 효과 사전에 발동 효과(하위 부여)가 없음`, src ?? undefined);
      return;
    }
    const srcAlive = !!src && src.alive;
    const notes: string[] = [];
    const holderNotes = ctx.applyEffectGrants(effect, target, {
      sourceUnitId: src?.spec.unitId ?? "",
      grants: spec.grants.filter((g) => g.to === "holder" && (srcAlive || g.key !== "추가 피해")),
      labelOf: (l) => `${name} ${l}`,
    });
    if (holderNotes?.length) notes.push(`${target.spec.name}: ${holderNotes.join(" + ")}`);
    if (src && srcAlive) {
      const selfNotes: string[] = [];
      for (const g of spec.grants) {
        if (g.to !== "source" || !g.stat) continue;
        const value = g.value ?? 0;
        if (!value) continue;
        const key = `mark_src_${name}_${g.stat}`;
        if (g.turns !== undefined) {
          ctx.addFifoMod(src, src.spec.unitId, { key, label: g.label, kind: "buff", stat: g.stat, value, turns: g.turns, baseChance: 100 });
          selfNotes.push(`${g.label} ${value}% (${g.turns}턴)`);
        } else {
          const n = Math.min(g.maxStacks ?? 1, (src.customCounters[key] || 0) + (g.stacks ?? 1));
          src.customCounters[key] = n;
          src.permanentMods = src.permanentMods.filter((m) => m.key !== key);
          ctx.addPermMod(src, { key, groupKey: `passive_stack_${key}`, label: `${g.label} (${n}중첩)`, kind: "buff", stat: g.stat, value: value * n });
          selfNotes.push(`${g.label} ${n}중첩`);
        }
      }
      if (selfNotes.length) notes.push(`자신 ${selfNotes.join(" + ")}`);
    }
    if (notes.length) ctx.pushLog("passive_proc", `${src?.spec.name ?? ""} [표식: ${name}] 발동`.trim(), notes.join(" / "), src ?? undefined);
  };

  ctx.addFifoMod = (
    target: UnitState,
    sourceUnitId: string,
    tpl: CompiledModifierTemplate
  ): boolean => {
    if (!target.alive) return false;
    const snap = computeUnitCombatSnapshot(target);

    if (
      (tpl.kind === "buff" || tpl.kind === "hot" || tpl.kind === "shield") &&
      snap.buffBlocked
    ) {
      return false;
    }

    // PvE 공성전 3라운드 적군: 행동 제어 면역 (spec.pve.ccImmune)
    if (tpl.kind === "cc" && (target.fifoMods.some((m) => m.stat === "cc_immunity") || target.spec.pve?.ccImmune)) {
      return false;
    }
    // 'X 면역' (화상 면역·기절 면역 등): 같은 이름의 상태이상을 막음
    if ((tpl.kind === "cc" || tpl.kind === "dot" || tpl.kind === "debuff") && target.fifoMods.some((m) => m.stat === "status_immunity" && m.key === `immune_${tpl.label.replace(/\s+/g, "")}`)) {
      return false;
    }

    // 빙극 적용 중에는 일반 빙결 미적용
    if (tpl.stat === "freeze" && target.fifoMods.some((m) => m.stat === "glacial_freeze")) {
      return false;
    }

    // [표식] (사용자 규칙 2026-12-05): 부여 성공 시 1중첩씩 쌓이고 2중첩 전에는 효과 없음.
    // 2중첩이 되는 순간 표식 효과 발동, 이후 2중첩 대상에게 다시 부여에 성공하면 중첩은 그대로 두고 효과만 다시 발동.
    // 해제 불가·만료 없음, 사망하면 사라짐(사망 시 fifoMods 비움). 효과는 원문 부가효과 상세 (runMarkEffect)
    if (tpl.stat === "mark") {
      // 발동 중첩 수 = 효과 사전 '[표식: X]' 본체 규칙 value_1 (없으면 2)
      const maxSt = dictStackTrigger(`[${tpl.label}]`)?.triggerStacks ?? 2;
      const cur = target.fifoMods.find((m) => m.key === tpl.key);
      if (!cur) {
        target.fifoMods.push({
          uid: `mod_${modSeq.n++}`,
          sourceUnitId,
          key: tpl.key,
          label: tpl.label,
          kind: tpl.kind,
          stat: tpl.stat,
          value: 1,
          turnsRemaining: 9999,
          stacks: 1,
          maxStacks: maxSt,
          undispellable: true,
        });
        return true;
      }
      if ((cur.stacks ?? 1) < maxSt) cur.stacks = (cur.stacks ?? 1) + 1;
      const src = ctx.units.find((u) => u.spec.unitId === sourceUnitId) ?? null;
      ctx.runMarkEffect(tpl.label.replace(/^표식\s*:\s*/, "").trim(), src, target);
      return true;
    }

    // 즉사: 지속피해/즉사 면역 차단, 이미 즉사 보유 시 다시 걸리면 즉시 사망 (권능 발동 간주)
    if (tpl.stat === "instant_death") {
      if (target.fifoMods.some((m) => m.stat === "dot_immunity" || m.stat === "instant_death_immunity")) {
        return false;
      }
      if (target.fifoMods.some((m) => m.stat === "instant_death")) {
        if (target.authorityAvailable) target.authorityAvailable = false;
        const killer = ctx.units.find((u) => u.spec.unitId === sourceUnitId) ?? null;
        ctx.killUnitFromImmortalityLoss(target, "즉사 중첩 발동으로 즉시 사망", killer);
        return true;
      }
    }

    if (tpl.stat === "camouflage" && ctx.getAliveSide(target.spec.side).length <= 1) {
      return false;
    }

    // 도발 / 집중 공격은 팀 내 1명만 보유 가능 (상호 배타)
    if (tpl.stat === "taunt" || tpl.stat === "focus_target") {
      for (const teammate of ctx.units) {
        if (teammate.spec.side === target.spec.side) {
          teammate.fifoMods = teammate.fifoMods.filter(
            (m) => m.stat !== "taunt" && m.stat !== "focus_target"
          );
        }
      }
    }

    // 피해 무효화는 횟수제로 단일 카운터(nullifyHitsRemaining)에서 통합 관리
    if (tpl.stat === "nullify") {
      target.nullifyHitsRemaining = Math.max(target.nullifyHitsRemaining, tpl.value);
      return true;
    }

    // 방호로 보호받는 대상은 링크 효과를 받을 수 없음 (나무위키/효과 상세)
    if (tpl.stat === "link" && target.permanentMods.some((m) => m.stat === "guard_protected")) {
      return false;
    }

    // 수정 공명: 대상에게 적용된 수정 결정의 피격 횟수를 감소시킴
    if (tpl.stat === "crystal_resonance") {
      ctx.decrementCrystalCounters(target, tpl.value);
      return true;
    }

    // 수정 결정: 독립 인스턴스로 적재되어 피격/도트마다 카운트 감소 후 폭발
    if (tpl.stat === "crystal") {
      const cHits = tpl.crystalHits ?? tpl.value;
      target.fifoMods.push({
        uid: `mod_${modSeq.n++}`,
        sourceUnitId,
        key: tpl.key,
        label: tpl.label,
        kind: tpl.kind,
        stat: tpl.stat,
        value: cHits,
        turnsRemaining: tpl.turns,
        stacks: 1,
        maxStacks: 1,
        undispellable: Boolean(tpl.undispellable),
        crystalFixedDmg: tpl.crystalFixedDmg ?? 2435,
        crystalCdIncSec: tpl.crystalCdIncSec ?? 14,
      });
      return true;
    }

    // 턴제 도트딜 디버프는 갯수 한계가 있는 도트(예: 홍염 1, 화상 3, 중독 3) 제외하고는 계속 독립 인스턴스로 FIFO 큐에 쌓임
    if (tpl.kind === "dot") {
      // 홍염 1·화상 3·중독 3 개수 제한은 근거 없음 → 없앰 (사용자 확인 2026-12-05). 출혈 피해 증가 최대 5개는 computeDotTick
      const dotCap = tpl.maxStacks ?? 99;
      const currentCount = target.fifoMods.filter((m) => m.stat === tpl.stat).length;
      if (currentCount >= dotCap) {
        return false;
      }
      const srcUnit = ctx.units.find((u) => u.spec.unitId === sourceUnitId);
      const srcSnap = srcUnit ? ctx.statusSrcSnap(srcUnit) : null;
      const dotMult = Math.max(
        0,
        (1 + (srcSnap?.dotDmgUpPct ?? 0) / 100) * (1 + snap.incomingDotDmgPct / 100)
      );
      target.fifoMods.push({
        uid: `mod_${modSeq.n++}`,
        sourceUnitId,
        key: tpl.key,
        label: tpl.label,
        kind: tpl.kind,
        stat: tpl.stat,
        value: tpl.value,
        turnsRemaining: tpl.turns,
        initialTurns: tpl.turns,
        stacks: 1,
        maxStacks: dotCap,
        undispellable: Boolean(tpl.undispellable),
        dotBasis: tpl.dotBasis,
        dotAttackType: tpl.dotAttackType,
        dotDmgMult: dotMult,
      });
      syncUnitMaxHp(target);
      return true;
    }

    // 마력 역류 (사용자 2026-12-06): 하나하나 자기 지속 턴을 가진 별개 디버프, 최대 N개(툴팁 7)
    if (tpl.stat === "mana_backflow") {
      const cap = ctx.mp("마력 역류", "count_1", 7);
      if (target.fifoMods.filter((m) => m.stat === "mana_backflow").length >= cap) return false;
      tpl = { ...tpl, key: `mana_backflow_${modSeq.n}`, maxStacks: 1 };
    }
    // 운명의 실·마력 고치 (사용자 2026-12-08): 적중마다 따로 얻는 해제 가능한 턴제 버프 하나씩 (중첩형 아님, 각자 남은 턴)
    if (tpl.stat === "collect_stack") tpl = { ...tpl, key: `${tpl.key}#${modSeq.n}`, maxStacks: 1 };
    // 혼란 [타격 N회] (사용자 2026-12-08): 걸릴 때마다 남은 타격 횟수가 더해짐 (따로 아이콘이 아니라 하나에 누적)
    if (tpl.stat === "confusion") {
      const cur = target.fifoMods.find((m) => m.stat === "confusion");
      if (cur) {
        cur.value += tpl.value;
        cur.sourceUnitId = sourceUnitId;
        return true;
      }
    }
    const defaultMaxStacks =
      tpl.stat === "bomb"
        ? 3
        : tpl.maxStacks ?? 1;
    const existing = target.fifoMods.find(
      (m) =>
        m.key === tpl.key ||
        (!tpl.undispellable &&
          !m.undispellable &&
          tpl.kind === m.kind &&
          m.stat === tpl.stat &&
          defaultMaxStacks === 1 &&
          (m.maxStacks ?? 1) === 1 &&
          tpl.stat !== "shield" &&
          tpl.stat !== "status_immunity" &&
          tpl.stat !== "mana_backflow" &&
          tpl.stat !== "collect_stack" &&
          tpl.kind !== "dot" &&
          tpl.kind !== "cc")
    );
    if (existing) {
      if (defaultMaxStacks > 1) {
        existing.stacks = Math.min(defaultMaxStacks, existing.stacks + 1);
        existing.turnsRemaining = Math.max(existing.turnsRemaining, tpl.turns);
        existing.sourceUnitId = sourceUnitId;
      } else {
        // 턴제 버프·디버프 갱신 규칙: 새 수치가 기존보다 작으면 남은 턴수가 더 길어도 무시, 같거나 크면 새 효과·새 턴수로 교체
        if (Math.abs(tpl.value) < Math.abs(existing.value)) {
          return false;
        }
        existing.key = tpl.key;
        existing.label = tpl.label;
        existing.value = tpl.value;
        existing.turnsRemaining = tpl.turns;
        if (tpl.countHits) {
          existing.countLeft = tpl.countHits;
          existing.countBasis = "hit";
        } else if (existing.countLeft !== undefined) {
          existing.countLeft = undefined;
          existing.countBasis = undefined;
        }
        existing.sourceUnitId = sourceUnitId;
      }
      syncUnitMaxHp(target);
      ctx.syncUnitImmortalityAndImmunity(target);
      if (tpl.kind === "cc" && isUnitCrowdControlled(target)) {
        const task = () => ctx.cancelReservedForUnitIfCCed(target);
        ctx.queue.pushEnqueueOp(task, target.spec.unitId, `${target.spec.name} 예약 취소`);
      }
      if (tpl.kind === "cc") ctx.watch?.emit({ type: "self_cc", unit: target });
      return true;
    }

    target.fifoMods.push({
      uid: `mod_${modSeq.n++}`,
      sourceUnitId,
      key: tpl.key,
      label: tpl.label,
      kind: tpl.kind,
      stat: tpl.stat,
      value: tpl.value,
      turnsRemaining: tpl.turns,
      initialTurns: tpl.turns,
      stacks: 1,
      maxStacks: defaultMaxStacks,
      undispellable: Boolean(tpl.undispellable),
      dotBasis: tpl.dotBasis,
      dotAttackType: tpl.dotAttackType,
      crystalFixedDmg: tpl.crystalFixedDmg,
      crystalCdIncSec: tpl.crystalCdIncSec,
      auraFixedAtkPct: tpl.auraFixedAtkPct,
      ...(tpl.countHits ? { countLeft: tpl.countHits, countBasis: "hit" as const } : {}),
    });
    syncUnitMaxHp(target);
    ctx.syncUnitImmortalityAndImmunity(target);
    if (tpl.stat === "camouflage") {
      ctx.checkSurvivorCamouflageStrip(target.spec.side);
    }
    if (tpl.kind === "cc" && isUnitCrowdControlled(target)) {
      const task = () => ctx.cancelReservedForUnitIfCCed(target);
      ctx.queue.pushEnqueueOp(task, target.spec.unitId, `${target.spec.name} 예약 취소`);
    }
    if (tpl.kind === "cc") ctx.watch?.emit({ type: "self_cc", unit: target });
    return true;
  };
}
