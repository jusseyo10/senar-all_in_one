// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 쿨타임·각성 게이지
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeStatusSuccessPct, computeUnitCombatSnapshot } from "../formulas";
import { unitHasStatus } from "../targetStatus";
import { CompiledSkillSpec, UnitState } from "../simTypes";
import type { BattleContext } from "./context";

export function installGauge(ctx: BattleContext): void {

  /** 쿨타임 감소 대상 '자신' / '자신 + 공격력이 가장 높은 아군' / '자신 + 아군 후열 N명' */
  ctx.cdScopeTargets = (caster: UnitState, skill: CompiledSkillSpec): UnitState[] => {
    const out = [caster];
    const ex = skill.reduceCdExtra;
    if (!ex) return out;
    const others = ctx.units.filter((x) => x.alive && x.spec.side === caster.spec.side && x !== caster);
    if (ex.kind === "highest_atk") {
      others.sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk);
      out.push(...others.slice(0, ex.count));
    } else {
      out.push(...others.filter((x) => x.spec.row === "back").slice(0, ex.count));
    }
    return out;
  };
  ctx.reduceCooldowns = (target: UnitState, sec: number) => {
    for (const sk of target.spec.activeSkills) {
      target.cooldowns[sk.skillId] = Math.max(0, (target.cooldowns[sk.skillId] ?? 0) - sec);
    }
  };

  /** 쿨타임 증가의 대상 상태 조건·확률 (스쿨드 '[마법 취약] 상태일 경우 … [60% 확률]') */
  ctx.cdUpOk = (caster: UnitState, target: UnitState, skill: CompiledSkillSpec): boolean => {
    const req = skill.increaseEnemyCdReq;
    if (!req) return true;
    if (req.name && !unitHasStatus(target, req.name, req.minStacks ?? 1)) return false;
    const pct = computeStatusSuccessPct(req.chance, computeUnitCombatSnapshot(caster), computeUnitCombatSnapshot(target), false);
    return ctx.rng.chance(pct);
  };
  ctx.increaseCooldowns = (target: UnitState, sec: number) => {
    if (!target.alive || sec <= 0) return;
    for (const sk of target.spec.activeSkills) {
      target.cooldowns[sk.skillId] = Math.min(
        sk.cooldownSec + 30,
        (target.cooldowns[sk.skillId] ?? 0) + sec
      );
    }
    const cancelOnCdInc = () => {
      const ownedIds = new Set(target.spec.activeSkills.map((s) => s.skillId));
      const q = ctx.pendingReserved[target.spec.side];
      for (let i = q.length - 1; i >= 0; i--) {
        if (ownedIds.has(q[i])) {
          const removedId = q.splice(i, 1)[0];
          const skName = target.spec.activeSkills.find((s) => s.skillId === removedId)?.name ?? removedId;
          ctx.pushLog(
            "reserve_cancel",
            `${target.spec.name} 예약 취소`,
            `[${skName}] 쿨타임 증가로 스킬 예약 해제`,
            target
          );
        }
      }
    };
    ctx.queue.pushEnqueueOp(cancelOnCdInc, target.spec.unitId, `${target.spec.name} 예약 취소 (쿨증)`);
  };

  /** 각성 패시브로 건 [상시] 효과를 모두 걷고, 로그용 요약을 돌려준다 (같은 효과는 한 번만) */
  ctx.removeAwakeningPassiveMods = (owner: UnitState): string => {
    const prefix = `awakening_passive_${owner.spec.unitId}_`;
    const labels = new Set<string>();
    for (const u of ctx.units) {
      for (const m of u.permanentMods) if (m.key.startsWith(prefix)) labels.add(m.label.replace(/^.*\(|\)$/g, ""));
      u.permanentMods = u.permanentMods.filter((m) => !m.key.startsWith(prefix));
    }
    return [...labels].join(", ");
  };
  ctx.gainAwakening = (target: UnitState, amount: number, isNaturalGain = false) => {
    if (!target.alive || !target.spec.awakeningSkill || target.awakeningUsed) return;
    const awSkill = target.spec.awakeningSkill;
    if (target.awakeningPassiveActive && isNaturalGain) return;
    target.awakeningGauge = Math.max(
      0,
      Math.min(awSkill.awakeningCost, target.awakeningGauge + amount)
    );
    if (
      awSkill.isAwakeningPassive &&
      !target.awakeningPassiveActive &&
      target.awakeningGauge >= awSkill.awakeningCost
    ) {
      target.awakeningPassiveActive = true;
      ctx.pushLog(
        "skill",
        `${target.spec.name} [${awSkill.name}] 각성 패시브 발동`,
        `게이지 ${awSkill.awakeningCost} 도달로 상시 각성 패시브 활성화`,
        target
      );
      // 각성 패시브 켜질 때 효과 (원문 줄로, 영웅 이름 분기 제거 2026-12-06): 한 번만, [상시] 줄은 상시로
      {
        // [상시] 여부 = 같은 이름 op 의 지속 칸(always) (C 5단계 마무리: 원문 대신 op)
        const nkA = (x: string) => x.replace(/^-/, "").replace(/\s+/g, "");
        const isPerm = (label: string) => (awSkill.microOps ?? []).some((o) => nkA(String(o.payload?.effectName ?? o.name)) === nkA(label) && o.payload?.durationType === "always");
        const enemyApps = awSkill.appliedModifiers.filter((ap) => ap.side === "enemy");
        const enemyLabels = new Set(enemyApps.map((ap) => ap.mod.label));
        const seen = new Set<string>();
        const applied: Record<string, string[]> = {}; // 로그용: 받는 쪽 → 효과
        const note = (side: string, text: string) => (applied[side] ??= []).push(text);
        for (const ap of awSkill.appliedModifiers) {
          if (ap.side === "ally" && enemyLabels.has(ap.mod.label)) continue; // 강화 줄이 아군 머리줄 아래로 읽힌 복제
          const k = `${ap.side}|${ap.mod.label}`;
          if (seen.has(k)) continue;
          seen.add(k);
          const recv = ap.side === "self" ? [target] : ctx.units.filter((u) => u.alive && (ap.side === "enemy" ? u.spec.side !== target.spec.side : u.spec.side === target.spec.side));
          if (recv.length) note(ap.side === "self" ? "자신" : ap.side === "enemy" ? "모든 적군" : "모든 아군", `${ap.mod.label} ${ap.mod.value}%${isPerm(ap.mod.label) ? " [상시]" : ""}`);
          for (const r of recv) {
            if (isPerm(ap.mod.label)) {
              ctx.addPermMod(r, {
                key: `awakening_passive_${target.spec.unitId}_${ap.mod.stat}`,
                groupKey: `awakening_passive_${ap.mod.stat}`,
                label: `${awSkill.name} (${ap.mod.label} ${ap.mod.value}%)`,
                kind: ap.mod.kind === "buff" ? "buff" : "debuff",
                stat: ap.mod.stat,
                value: ap.mod.value,
              });
            } else {
              ctx.addFifoMod(r, target.spec.unitId, ap.mod);
            }
          }
        }
        // '모든 피해가 방어 무시 피해로 적용 [상시]' = 부가효과 상세 '방어력을 N% 무시' (사용자 확인 2026-12-05, 모든 공격)
        const ignOp = (awSkill.microOps ?? []).find((o) => String(o.payload?.effectName ?? "") === "방어 무시" && o.payload?.durationType === "always" && (o.targetSide ?? "self") === "self");
        if (ignOp) {
          const ignPct = Number(ignOp.payload?.value) || 40;
          ctx.addPermMod(target, {
            key: `awakening_passive_${target.spec.unitId}_def_ignore`,
            groupKey: "awakening_passive_def_ignore",
            label: `${awSkill.name} (방어 무시 ${ignPct}%)`,
            kind: "buff",
            stat: "def_ignore_pct",
            value: ignPct,
          });
          note("자신", `방어 무시 ${ignPct}% [상시]`);
        }
        if (Object.keys(applied).length) {
          ctx.pushLog(
            "skill",
            `${target.spec.name} [${awSkill.name}] 각성 패시브 효과 적용`,
            Object.entries(applied).map(([who, list]) => `${who}: ${list.join(", ")}`).join(" / "),
            target
          );
        }
        // 모든 아군 회복·디버프 해제는 그 행동과 거기서 생긴 반응(부활·청천벽력 등)이 끝난 뒤 = EQ (사용자 2026-12-06)
        if (awSkill.healCoeff || awSkill.dispelAllyDebuffCount > 0) {
          ctx.queue.pushEnqueueOp(() => {
            if (!target.alive) return;
            const allies = ctx.units.filter((u) => u.alive && u.spec.side === target.spec.side);
            const healAmt = awSkill.healCoeff ? Math.round(computeUnitCombatSnapshot(target).atk * awSkill.healCoeff) : 0;
            let dispelled = 0;
            for (const al of allies) {
              if (healAmt > 0) ctx.applyHeal(target, al, healAmt, awSkill.name);
              if (awSkill.dispelAllyDebuffCount > 0) dispelled += ctx.dispelAllyDebuffs(al, awSkill.dispelAllyDebuffCount);
            }
            ctx.pushLog(
              "skill",
              `${target.spec.name} [${awSkill.name}] 각성 패시브 발동 효과`,
              `모든 아군${healAmt > 0 ? ` 회복 ${healAmt.toLocaleString()}` : ""}${awSkill.dispelAllyDebuffCount > 0 ? ` · 디버프 해제 ${awSkill.dispelAllyDebuffCount}개씩 (해제 ${dispelled}개)` : ""}`,
              target
            );
          }, target.spec.unitId, `${target.spec.name} [${awSkill.name}] 회복·디버프 해제`);
        }
      }
    }
  };
}
