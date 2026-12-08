// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김, D 3단계에서 나눔): 스킬 하나를 실행 단계(BattleQueueOp)로 만들기
// 1) 실행 상태 r(skillOpRun.ts)  2) op 처리기 표(skillOpTable.ts)로 실행 단계 만들기  3) DB op 순서·macro 번호로 묶기(아래 해석기)
import { BattleEventLog, CompiledSkillSpec, UnitState } from "../simTypes";
import type { BattleContext, BattleQueueOp } from "./context";
import { createSkillOpRun, type SkillOpRunOpts } from "./skillOpRun";
import { SKILL_OP_HANDLERS, claimSpecMatches } from "./skillOpTable";

export function installSkillOps(ctx: BattleContext): void {
  // 정식 스킬 메타데이터 (DB 효과 제목·컷인 대상 여부). 재생 화면용, 기본 공격은 없음
  ctx.buildSkillMeta = (
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction"
  ): BattleEventLog["skillMeta"] | undefined => {
    if (skill.slot === "basic") return undefined;
    const isNamedActiveSlot =
      skill.slot === "skill1" ||
      skill.slot === "skill2" ||
      (skill.slot === "awakening" && !skill.isAwakeningPassive);
    const isCutInSkill =
      isNamedActiveSlot && reasonTag !== "counter" && reasonTag !== "reaction";
    return {
      skillName: skill.name,
      skillSlot: skill.slot,
      effectTitles: skill.effectTitles ?? [],
      isCutInSkill,
    };
  };

  // 패시브 Enqueue 카운터 op (자신이 N회 적중당할 시 등). 스킬 실행 경로 두 곳(buildSkillMicroOps·executeSkill)이 같이 쓴다
  ctx.buildSkillMicroOps = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    opts?: SkillOpRunOpts
  ): BattleQueueOp[] => {
    // 1) 이번 스킬 실행 상태  2) op 처리기 표를 차례로 불러 실행 단계(microSpecs) 만들기  3) DB op 순서·macro 로 묶기
    const r = createSkillOpRun(ctx, caster, skill, opts);
    for (const h of SKILL_OP_HANDLERS) h.build(r);
    const { reasonTag, baseTitle, skillEndQ, ensureInit, finalizePostHooks, microSpecs, kindLog } = r;

    // DB Micro-Ops SSOT 2계층(Macro-Op / Micro-Op) 직렬 인터프리터:
    // 1) 같은 macroGroupId를 가진 연속 Pre Micro-Ops는 하나의 Macro-Op(BattleQueueOp)로 원자 실행
    //    (사이에 외부 Interrupt / Enqueue가 절대 끼어들지 못함)
    // 2) queueType === "Interrupt" 경계에서만 별도 Macro-Op로 분리하여 pushInterruptOp로 동적 끼어들기 실행
    type SpecItem = (typeof microSpecs)[number];
    interface MacroGroupRun {
      label: string;
      items: Array<{
        spec: SpecItem;
        interrupts: Array<{ spec: SpecItem; op: NonNullable<CompiledSkillSpec["microOps"]>[number] }>;
      }>;
    }

    let macroGroups: MacroGroupRun[] = [];
    if (skill.microOps && skill.microOps.length > 0) {
      const usedIdx = new Set<number>();
      const claimSpec = (op: NonNullable<CompiledSkillSpec["microOps"]>[number]) => {
        // op 종류 → 실행 단계 짝짓기 규칙은 표(SKILL_OP_CLAIM, skillOpTable.ts)
        for (let i = 0; i < microSpecs.length; i++) {
          if (usedIdx.has(i)) continue;
          const ms = microSpecs[i];
          if (claimSpecMatches(op, ms)) {
            usedIdx.add(i);
            return ms;
          }
        }
        return null;
      };

      const orderedEntries: Array<{
        macroGroupId: string;
        spec: SpecItem;
        interrupts: Array<{ spec: SpecItem; op: NonNullable<CompiledSkillSpec["microOps"]>[number] }>;
      }> = [];

      for (const dbOp of skill.microOps) {
        if (dbOp.queueType === "Enqueue") continue;
        const matched = claimSpec(dbOp);
        if (!matched) continue;
        if (dbOp.queueType === "Interrupt" && orderedEntries.length > 0) {
          orderedEntries[orderedEntries.length - 1].interrupts.push({ spec: matched, op: dbOp });
        } else {
          orderedEntries.push({
            macroGroupId: dbOp.macroGroupId || "macro_1",
            spec: matched,
            interrupts: [],
          });
        }
      }

      // Append any remaining unmatched runtime specs into the last macro group
      const tailGroupId = orderedEntries.length > 0 ? orderedEntries[orderedEntries.length - 1].macroGroupId : "macro_1";
      for (let i = 0; i < microSpecs.length; i++) {
        if (!usedIdx.has(i)) {
          orderedEntries.push({ macroGroupId: tailGroupId, spec: microSpecs[i], interrupts: [] });
        }
      }

      // 같은 macro 번호는 원문에서 떨어져 있어도 한 묶음 (자신·아군 효과가 적군 M2 뒤에 적혀 있어도 M1 안에서). 번호 첫 등장 순서 유지
      {
        const firstAt = new Map<string, number>();
        orderedEntries.forEach((e, i) => {
          if (!firstAt.has(e.macroGroupId)) firstAt.set(e.macroGroupId, i);
        });
        const idx = new Map(orderedEntries.map((e, i) => [e, i] as const));
        orderedEntries.sort((a, b) => firstAt.get(a.macroGroupId)! - firstAt.get(b.macroGroupId)! || idx.get(a)! - idx.get(b)!);
      }
      for (const entry of orderedEntries) {
        const lastGrp = macroGroups[macroGroups.length - 1];
        const canMerge =
          lastGrp &&
          lastGrp.items.length > 0 &&
          lastGrp.items[lastGrp.items.length - 1].interrupts.length === 0 &&
          entry.macroGroupId === (orderedEntries.find((e) => e.spec === lastGrp.items[0].spec)?.macroGroupId ?? "macro_1");
        if (canMerge) {
          lastGrp.items.push({ spec: entry.spec, interrupts: entry.interrupts });
          lastGrp.label = `${baseTitle} (${lastGrp.items.length}개 Micro-Op)`;
        } else {
          macroGroups.push({
            label: `${baseTitle} ${entry.spec.suffix}`,
            items: [{ spec: entry.spec, interrupts: entry.interrupts }],
          });
        }
      }
    }

    if (macroGroups.length === 0) {
      // Legacy fallback: bundle all microSpecs into 1 atomic Macro-Op
      macroGroups = [
        {
          label:
            microSpecs.length === 1
              ? `${baseTitle} ${microSpecs[0].suffix}`
              : `${baseTitle} (${microSpecs.length}개 Micro-Op)`,
          items: microSpecs.map((ms) => ({ spec: ms, interrupts: [] })),
        },
      ];
    }

    const sourceType: BattleQueueOp["source"] =
      reasonTag === "chain" || reasonTag === "counter" || reasonTag === "passive" || reasonTag === "reaction"
        ? "enqueue"
        : "stage0";

    const skillMeta = ctx.buildSkillMeta(skill, reasonTag);
    const runPartWithMeta = (spec: SpecItem) => {
      const startIdx = ctx.logs.length;
      spec.runPart([]);
      if (skillMeta) {
        for (let li = startIdx; li < ctx.logs.length; li++) {
          const lg = ctx.logs[li];
          if (
            (lg.kind === kindLog || lg.kind === "skill") &&
            lg.actorName === caster.spec.name &&
            lg.title.includes(baseTitle) &&
            !lg.skillMeta
          ) {
            lg.skillMeta = skillMeta;
          }
        }
      }
    };

    // 이 macro 뒤에 피해 macro 가 더 남았나 (HP N% 이하·권능 후속을 macro 끝에 둘지, 행동 정산 ③ 에 둘지)
    const isDamageItem = (it: MacroGroupRun["items"][number]) => /데미지|피해|폭발/.test(it.spec.suffix);
    const laterDamage = macroGroups.map((_, idx) => macroGroups.slice(idx + 1).some((g) => g.items.some(isDamageItem)));
    return macroGroups.map((grp, idx) => ({
      source: sourceType,
      label: grp.label,
      ownerUnitId: caster.spec.unitId,
      run: () => {
        if (!caster.alive || opts?.shouldSkip?.()) return;
        ensureInit();
        // 발동 시점 검토: 이 macro op / 이 스킬 전체가 끝난 뒤 실행할 일을 모은다
        const macroEndQ: Array<() => void> = [];
        ctx.queue.currentMacroEnd = macroEndQ;
        ctx.queue.currentSkillEnd = skillEndQ;
        ctx.queue.laterDamageInAction = laterDamage[idx];
        for (const item of grp.items) {
          runPartWithMeta(item.spec);
          for (const intr of item.interrupts) {
            const needDispel =
              intr.spec.perDispelledBuff || intr.op.condition.includes("해제한 버프");
            if (needDispel && r.totalDispelled <= 0) continue;
            ctx.queue.pushInterruptOp(
              () => {
                if (!caster.alive) return;
                runPartWithMeta(intr.spec);
              },
              caster.spec.unitId,
              `${baseTitle} ${intr.spec.suffix}`
            );
          }
        }
        if (idx === macroGroups.length - 1) {
          finalizePostHooks();
        }
        const isLast = idx === macroGroups.length - 1;
        ctx.queue.pushInterruptOp(
          () => {
            ctx.queue.laterDamageInAction = laterDamage[idx];
            while (macroEndQ.length) macroEndQ.shift()!(); // 실행 중 더해진 것(권능 후속 → 권능 발동 시 묶음)도
            ctx.queue.laterDamageInAction = false;
            if (ctx.queue.currentMacroEnd === macroEndQ) ctx.queue.currentMacroEnd = null;
            if (isLast) {
              while (skillEndQ.length) skillEndQ.shift()!();
              if (ctx.queue.currentSkillEnd === skillEndQ) ctx.queue.currentSkillEnd = null;
            }
          },
          caster.spec.unitId,
          `${baseTitle} 끝 (macro op 끝 시점 효과)`
        );
      },
    }));
  };
}
