// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 효과 사전 규칙 도우미 (사전 수치·우위·하위 부여·상태이상 적중·마력 역류)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeStatusSuccessPct, computeUnitCombatSnapshot } from "../formulas";
import { type EffectGrantOpts } from "../heroHooks";
import { dictMechanicParams, dictGrants } from "../effectSubOps";
import { detailFor, type EffectDetail } from "../effectDetail";
import { CompiledModifierTemplate, EffectMicroOp, EffectTriggerEvent, FifoModifier, UnitState } from "../simTypes";

import type { BattleContext } from "./context";

export function installEffectRules(ctx: BattleContext): void {
  /** 효과 사전 엔진 규칙 수치 (사전에 없으면 기본값). 사전 수치를 포털 효과 탭에서 고치면 엔진에 반영 */
  ctx.mechCache = new Map<string, Record<string, number>>();
  ctx.mp = (effect: string, slot: string, def: number): number => {
    let rec = ctx.mechCache.get(effect);
    if (!rec) {
      rec = dictMechanicParams(effect);
      ctx.mechCache.set(effect, rec);
    }
    const v = rec[slot];
    return typeof v === "number" && Number.isFinite(v) ? v : def;
  };
  // 우위 하위 부여 (사용자 2026-12-06 '본체 규칙 + 하위 부여'): 효과 사전 grant sub-op 대로 공격자에게 부여.
  // 같은 공격 1회 제한·확정 빗나감·피해 감소는 본체 규칙(호출하는 쪽)이 맡는다. 사전에 부여가 없으면 예전 기본값
  ctx.superiorityGrantMods = (): CompiledModifierTemplate[] => {
    const gs = dictGrants("우위").filter((g) => g.to === "attacker" && g.stat);
    if (!gs.length)
      return [
        { key: "superiority_def_down", label: "방어력 감소(우위)", kind: "debuff", stat: "def_pct", value: -ctx.mp("우위", "probability_percent_1", 36), turns: ctx.mp("우위", "duration_turns_1", 2), baseChance: ctx.mp("우위", "probability_percent_2", 100) },
        { key: "superiority_miss_up", label: "빗나감 확률 증가(우위)", kind: "debuff", stat: "miss_rate_pct", value: ctx.mp("우위", "percentage_2", 60), turns: ctx.mp("우위", "duration_turns_1", 2), baseChance: ctx.mp("우위", "probability_percent_2", 100) },
      ];
    return gs.map((g) => ({
      key: g.stat === "def_pct" ? "superiority_def_down" : g.stat === "miss_rate_pct" ? "superiority_miss_up" : `superiority_${g.stat}`,
      label: `${g.label}(우위)`,
      kind: "debuff" as const,
      stat: g.stat!,
      value: g.value ?? 0,
      turns: g.turns ?? 2,
      baseChance: g.chance ?? 100,
    }));
  };
  ctx.applySuperiorityGrants = (caster: UnitState, holder: UnitState, via?: string) => {
    const mods = ctx.superiorityGrantMods();
    for (const m of mods) ctx.addFifoMod(caster, holder.spec.unitId, m);
    ctx.pushLog(
      "passive_proc",
      `${holder.spec.name} 우위 디버프 부여`,
      `${caster.spec.name}에게 ${mods.map((m) => `${m.label.replace(/\(우위\)$/, "")} ${m.value > 0 ? "+" : ""}${m.value}% (${m.turns}턴)`).join(" · ")}${via ? ` (${via} 빗나감)` : ""}`,
      holder
    );
  };
  // 효과 사전 하위 부여(grant) 공통 실행 (사용자 2026-12-06): 폭탄·수정 결정·지연 버프·수호령·운명의 실·마력 고치 등
  // '언제' 는 본체 규칙(호출하는 쪽: 만료·폭발·N개 소모)이 정하고, '무엇을 얼마나' 는 사전 부여 칸(+ 스킬 상세·op 칸 덮어쓰기)
  ctx.GRANT_CC_STATS = { 마비: "paralysis", 기절: "stun", 빙결: "freeze", 석화: "petrify", 수면: "sleep" };
  ctx.GRANT_IMMUNITY_STATS = { "모든 피해 면역": "all_immunity", "행동 제어 면역": "cc_immunity" };
  /**
   * 상태이상 피해·적용 확률에 쓰는 시전자 스탯 (사용자 2026-12-06): 살아 있으면 지금 스탯,
   * 죽었으면 장비(세트·반지 포함 1단계 스탯)·펫·진형만 남기고 다른 버프·[상시] 효과는 모두 뺀다
   */
  ctx.statusSrcSnap = (u: UnitState) =>
    u.alive
      ? computeUnitCombatSnapshot(u)
      : computeUnitCombatSnapshot({
          ...u,
          fifoMods: [],
          permanentMods: u.permanentMods.filter((m) => (m.groupKey.startsWith("pet_") && !m.groupKey.startsWith("pet_enemy_")) || m.groupKey.startsWith("formation_")),
        });
  /** 마력 역류 수치: 피해 %·상한 %·전이 인원·전이 확률 (op 칸 > 스킬 상세 > 사전. 6초월 '피해량 15%·전이 대상 4명' 은 op 변형) */
  ctx.backflowParams = (src: UnitState | null | undefined) => {
    const det = ctx.detailOfUnit(src, "마력 역류");
    const mpS = dictMechanicParams("마력 역류", det);
    const g = dictGrants("마력 역류", det).find((x) => x.key === "마력 역류");
    let pct = mpS.percentage_1 ?? 12;
    let count = g?.count ?? 3;
    const bop = src
      ? [src.spec.basicSkill, ...src.spec.activeSkills, src.spec.passiveSkill, src.spec.awakeningSkill]
          .flatMap((k) => k?.microOps ?? [])
          .find((o) => o.payload?.effectName === "마력 역류" && (Number(o.payload?.value) > 0 || Number((o.payload as { transferCount?: number }).transferCount) > 0))
      : undefined;
    if (bop && Number(bop.payload?.value) > 0) pct = Number(bop.payload!.value);
    if (bop && Number((bop.payload as { transferCount?: number }).transferCount) > 0) count = Number((bop.payload as { transferCount?: number }).transferCount);
    return { pct, capPct: mpS.percentage_2 ?? 90, count, chance: g?.chance ?? 100 };
  };
  /** 상태이상 부여: 시전자 효과 적중 vs 대상 효과 저항 (시전자 사망 시 장비·펫·진형 스탯) */
  ctx.applyStatusMod = (src: UnitState, target: UnitState, tpl: CompiledModifierTemplate): boolean => {
    if (!target.alive) return false;
    const pct = computeStatusSuccessPct(tpl.baseChance, ctx.statusSrcSnap(src), computeUnitCombatSnapshot(target));
    if (!ctx.rng.chance(pct)) return false;
    return ctx.addFifoMod(target, src.spec.unitId, { ...tpl, baseChance: 100 });
  };
  /**
   * 마력 역류 전이 (사용자 2026-12-06): 만료(턴·턴 감소)되거나 보유자 사망 시, 하나마다 같은 팀 N명(보유자 제외)에게
   * 각자 확률(멜키르 효과 적중 vs 받는 쪽 효과 저항)로 전이, 원래 지속 턴으로 새로 시작. 시전자가 죽어도 계속
   */
  ctx.transferBackflow = (holder: UnitState, mods: FifoModifier[], why: string) => {
    for (const bm of mods) {
      const src = ctx.units.find((u) => u.spec.unitId === bm.sourceUnitId) ?? null;
      if (!src) continue;
      const bp = ctx.backflowParams(src);
      const pool = ctx.units.filter((u) => u.alive && u !== holder && u.spec.side === holder.spec.side);
      const picked: UnitState[] = [];
      while (pool.length && picked.length < bp.count) picked.push(pool.splice(ctx.rng.int(pool.length), 1)[0]);
      const got: string[] = [];
      for (const r of picked) {
        const ok = ctx.applyStatusMod(src, r, { key: "mana_backflow", label: bm.label || "마력 역류", kind: "debuff", stat: "mana_backflow", value: bm.value, turns: bm.initialTurns || 2, baseChance: bp.chance });
        got.push(`${r.spec.name} ${ok ? "전이" : "실패"}`);
      }
      ctx.pushLog("expire_proc", `${holder.spec.name} 마력 역류 전이 (${why})`, got.length ? got.join(" / ") : "전이할 대상 없음", holder);
    }
  };
  /** 시전자 스킬 op 의 그 효과 상세 칸 (상세 수치가 사전보다 우선) */
  ctx.detailOfUnit = (src: UnitState | null | undefined, effect: string): EffectDetail | null => {
    if (!src) return null;
    for (const k of [src.spec.basicSkill, ...src.spec.activeSkills, src.spec.passiveSkill, src.spec.awakeningSkill]) {
      const d = detailFor(k?.effectDetails, effect);
      if (d) return d;
    }
    return null;
  };
  ctx.applyEffectGrants = (effect: string, holder: UnitState, opts: EffectGrantOpts): string[] | null => {
    const gs = opts.grants ?? dictGrants(effect, opts.detail).filter((g) => g.to === "holder");
    if (!gs.length) return null;
    const src = ctx.units.find((u) => u.spec.unitId === opts.sourceUnitId) ?? null;
    const notes: string[] = [];
    const keyOf = opts.keyOf ?? ((k: string, stat: string) => `grant_${effect}_${stat || k}`);
    const labelOf = opts.labelOf ?? ((l: string) => `${l}(${effect})`);
    for (const g of gs) {
      if (!holder.alive) break;
      const ov = opts.override?.[g.key] ?? {};
      const value = ov.value ?? g.value ?? 0;
      // 턴 없는 중첩 부여(악성 채무 '방어력 감소 20% 1중첩 [최대 2중첩]')는 지속
      const turns = ov.turns ?? g.turns ?? (g.maxStacks && g.maxStacks > 1 ? 99 : 2);
      const chance = g.chance ?? 100;
      if (g.key === "쿨타임 증가" && (value <= 0 || holder.fifoMods.some((x) => x.stat === "cd_inc_immunity"))) continue;
      if (opts.roll === "status") {
        const pct = src ? computeStatusSuccessPct(chance, ctx.statusSrcSnap(src), computeUnitCombatSnapshot(holder)) : chance;
        if (!ctx.rng.chance(pct)) continue;
      } else if (chance < 100 && !ctx.rng.chance(chance)) continue;
      if (g.key === "피해 무효화") {
        if (value <= 0) continue;
        holder.nullifyHitsRemaining = opts.nullify === "add" ? holder.nullifyHitsRemaining + value : Math.max(holder.nullifyHitsRemaining, value);
        notes.push(`모든 피해 무효화 ${value}회`);
      } else if (g.key === "턴제 버프 감소") {
        ctx.reduceEnemyBuffTurns(holder, value, src);
        notes.push(`턴제 버프 감소 ${value}턴`);
      } else if (g.key === "추가 피해") {
        // 표식 등 '시전자 공격력의 N%만큼 추가 고정 피해' / '대상 최대 생명력의 N%만큼 추가 피해 (시전자 공격력의 M% 제한)'
        if (!src || !src.alive || value <= 0) continue;
        const sSnap = ctx.statusSrcSnap(src);
        let dmg = g.basis === "target_max_hp" ? holder.maxHp * (value / 100) : sSnap.atk * (value / 100);
        if (g.cap !== undefined) dmg = Math.min(dmg, sSnap.atk * (g.cap / 100));
        dmg = Math.floor(dmg);
        ctx.applyDirectFixedDamage(src, holder, dmg, labelOf(g.label));
        notes.push(`${g.label} ${dmg.toLocaleString()}`);
      } else if (g.key === "쿨타임 증가") {
        ctx.increaseCooldowns(holder, value);
        notes.push(`쿨타임 +${value}초`);
      } else if (g.key === "행동 제어 해제") {
        ctx.cleanseCC(holder, 99);
        notes.push("행동 제어 해제");
      } else if (ctx.GRANT_CC_STATS[g.key]) {
        const stat = ctx.GRANT_CC_STATS[g.key];
        ctx.addFifoMod(holder, opts.sourceUnitId, { key: keyOf(g.key, stat), label: labelOf(g.label), kind: "cc", stat, value: 1, turns, baseChance: 100 });
        notes.push(`${g.label} ${turns}턴`);
      } else if (ctx.GRANT_IMMUNITY_STATS[g.key]) {
        const stat = ctx.GRANT_IMMUNITY_STATS[g.key];
        ctx.addFifoMod(holder, opts.sourceUnitId, { key: keyOf(g.key, stat), label: labelOf(g.label), kind: "buff", stat, value: 1, turns, baseChance: 100 });
        notes.push(`${g.label} ${turns}턴`);
      } else if (g.stat) {
        const kind = value < 0 || /취약/.test(g.key) ? "debuff" : "buff";
        const tpl: CompiledModifierTemplate = { key: keyOf(g.key, g.stat), label: labelOf(g.label), kind, stat: g.stat, value, turns, baseChance: 100 };
        if (g.maxStacks && g.maxStacks > 1) tpl.maxStacks = g.maxStacks;
        if (opts.undispellable) tpl.undispellable = true;
        ctx.addFifoMod(holder, opts.sourceUnitId, tpl);
        const cur = holder.fifoMods.find((x) => x.key === tpl.key);
        notes.push(g.maxStacks && g.maxStacks > 1 ? `${g.label} ${value}% (${cur?.stacks ?? 1}/${g.maxStacks}중첩)` : `${g.label} ${value}% (${turns}턴)`);
      }
    }
    return notes;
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
}
