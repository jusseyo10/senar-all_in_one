// 전투 엔진 (D 3단계): 스킬 본문(executeSkillBody) 실행 상태(SkillBodyRun)와 앞뒤 처리.
// 1) beginSkillBody = 행동 시간·시전 처리·대상 고르기·이번 행동 상자 열기  2) 처리기 표(skillBodyTable.ts)
// 3) finishSkillBody = 로그·상자 닫기  4) settleSkillBody = 끼인 스택·영웅 훅·적중 방송·macro/스킬 끝 효과.
// 내용은 옮기기 전(skillExec.ts executeSkillBody)과 같음.
import { describeModApply, describeStatusChance } from "../modText";
import {
  clampPct,
  computeStatusSuccessPct,
  computeUnitCombatSnapshot,
  type UnitCombatSnapshot,
} from "../formulas";
import { onPostActionInterruptHooks, onSkillResolvedHeroHook } from "../heroHooks";
import { unitHasStatus } from "../targetStatus";
import {
  BattleEffectNote,
  BattleEventLog,
  CompiledSkillSpec,
  DamageBreakdown,
  TargetSelectorKind,
  UnitState,
} from "../simTypes";
import { formatModValueText } from "./unitState";
import type { BattleContext, HitTrack } from "./context";

export type SkillBodyReason = "chain" | "counter" | "passive" | "reaction";

/** 스킬 본문 한 번 실행 상태 (처리기들이 같이 씀) */
export interface SkillBodyRun {
  ctx: BattleContext;
  caster: UnitState;
  skill: CompiledSkillSpec;
  reasonTag: SkillBodyReason | undefined;
  overrideLabel: string | undefined;
  powerScale: number;
  forcedSingleTarget: UnitState | undefined;
  casterSnap: UnitCombatSnapshot;
  hasAttackPortion: boolean;
  actionIsWeak: boolean;
  isSingleTargetSkill: boolean;
  /** 스킬 대상 (부활·회복·해제·피해가 같이 씀) */
  targets: UnitState[];
  breakdowns: DamageBreakdown[];
  /** 실제로 공격한 적 (피해 단계에서 채움) */
  hitTargets: UnitState[];
  killedTargets: UnitState[];
  nonMissedTargetIds: Set<string>;
  missedTargetIds: Set<string>;
  effectNotes: BattleEffectNote[];
  totalDispelled: number;
  /** 아군 대상별 해제한 디버프 수 (해제 1개당 지속 회복) */
  allyDispelledByTarget: Map<string, number>;
  // 행동 상자: 바깥 행동 값 보관 → 끝나면 되돌림
  prevEffectNotes: BattleEffectNote[] | null;
  prevMacroEnd: BattleContext["queue"]["currentMacroEnd"];
  prevSkillEnd: BattleContext["queue"]["currentSkillEnd"];
  exMacroEnd: Array<() => void>;
  exSkillEnd: Array<() => void>;
  stackQueue: Array<{ unit: UnitState; run: () => void }>;
  prevStackQueue: BattleContext["queue"]["activeStackQueue"];
  counterEligibleExtras: Set<string>;
  prevCounterExtras: BattleContext["activeCounterEligibleExtras"];
  hitTrack: HitTrack;
  prevHitTrack: BattleContext["activeHitTrack"];
  endTransfer: () => void;
}

/** 행동 시간·시전 처리(쿨타임·각성)·약점 선판정·대상 고르기, 이번 행동 상자 열기. 시전자가 죽어 있으면 null */
export function beginSkillBody(
  ctx: BattleContext,
  caster: UnitState,
  skill: CompiledSkillSpec,
  reasonTag: SkillBodyReason | undefined,
  overrideLabel: string | undefined,
  powerScale: number,
  forcedSingleTarget: UnitState | undefined
): SkillBodyRun | null {
  if (!caster.alive) return null;

  // 끼어든 행동도 자기 행동 시간을 다 쓴다 (사용자 규칙 2026-12-05): 반격·엄호·협공 = 기본 공격 시간,
  // 연속 발동·스킬 호출 = 스킬 시간. 먼저 시전한 스킬 쿨타임도 그만큼 더 줄어든다.
  // 패시브가 거는 피해·효과(합성 스킬, 칸 = passive)는 행동이 아니라 시간 없음
  if (reasonTag) {
    const isRealSkill =
      skill.slot === "skill1" ||
      skill.slot === "skill2" ||
      (skill.slot === "awakening" && !skill.isAwakeningPassive);
    if (reasonTag === "reaction") {
      // 타격 반응 공격(막기 성공 시 등): 완전한 공격(발동·적중 O), 반응 시간 = 기본 공격 시간
      ctx.elapseHook?.(ctx.tuning.dtCounterSec ?? 2.0);
      ctx.declareAttack(caster, false, false);
    } else if (reasonTag === "counter") {
      ctx.elapseHook?.(ctx.tuning.dtCounterSec ?? 1.6);
      // 엄호·반격·협공 = 완전한 기본 공격 → 평타 선언
      ctx.declareAttack(caster, true, false);
      const nd = caster.spec.nullifyOnDeclare;
      if (nd && nd.basic > 0 && ctx.declareRoleOk(caster)) {
        caster.nullifyHitsRemaining = Math.min(nd.max, caster.nullifyHitsRemaining + nd.basic);
        ctx.pushLog("pre_passive", `${caster.spec.name} 피해 무효화 증가`, `기본 공격 선언 → 피해 무효화 +${nd.basic} (${caster.nullifyHitsRemaining}/${nd.max})`, caster);
      }
    } else if (isRealSkill) {
      ctx.elapseHook?.(
        skill.slot === "awakening"
          ? ctx.tuning.dtAwakeningSec
          : skill.slot === "skill1"
            ? (ctx.tuning.dtSkill1Sec ?? 4.5)
            : ctx.tuning.dtSkillSec
      );
    } else if (
      // 패시브 조건 발동: 피해가 있는 공격만 시간을 씀. 효과만 거는 묶음(시노부 사망 시 극독, 스쿨드 보호막 감소, 여포 표식)은 0초 (사용자 2026-12-08)
      reasonTag === "passive" &&
      skill.hits > 0 &&
      (skill.atkCoeffPerHit > 0 ||
        skill.defCoeffPerHit > 0 ||
        (skill.targetDefCoeffPerHit ?? 0) > 0 ||
        skill.casterMaxHpCoeffPerHit > 0 ||
        skill.targetMaxHpCoeffPerHit > 0 ||
        (skill.fixedDamagePerHit ?? 0) > 0)
    ) {
      ctx.elapseHook?.(ctx.tuning.dtCounterSec ?? 1.6);
    }
  }

  if (!reasonTag) {
    if (skill.slot === "awakening") {
      caster.awakeningGauge = 0;
      caster.awakeningUsed = true;
      ctx.watch?.emit({ type: "skill_cast", unit: caster });
      ctx.startTransformOnCast(caster, skill);
    } else if (skill.slot !== "basic") {
      const hastePct = computeUnitCombatSnapshot(caster).hastePct;
      caster.cooldowns[skill.skillId] = Math.max(0, skill.cooldownSec * (1 - hastePct / 100));
      caster.skillCount += 1;
      ctx.watch?.emit({ type: "skill_cast", unit: caster });
      ctx.startTransformOnCast(caster, skill);
      ctx.pveOnSkillCast(caster, skill); // PvE 기믹 (혹한의 기운·숨결). PVP 는 아무것도 안 함
    } else {
      caster.basicCount += 1;
    }
  }

  const casterSnap = computeUnitCombatSnapshot(caster);
  const hasAttackPortion =
    skill.hits > 0 &&
    (skill.atkCoeffPerHit > 0 ||
      skill.defCoeffPerHit > 0 ||
      (skill.targetDefCoeffPerHit ?? 0) > 0 ||
      skill.casterMaxHpCoeffPerHit > 0 ||
      skill.targetMaxHpCoeffPerHit > 0 ||
      (skill.fixedDamagePerHit ?? 0) > 0);
  // 약점 공격: 공격 시작 전 선판정 -> 1인 공격이면 생명력 비율 적은 쪽 -> 현재 생명력 적은 쪽 우선 타겟, 2인 이상은 증폭만
  const actionIsWeak =
    hasAttackPortion &&
    (skill.isGuaranteedWeak || ctx.rng.chance(clampPct(casterSnap.weakRate)));
  const effectiveTargetKind: TargetSelectorKind =
    actionIsWeak && skill.targetKind.startsWith("single_enemy")
      ? "single_enemy_lowest_hp"
      : skill.targetKind;

  const isSingleTargetSkill = effectiveTargetKind.startsWith("single_enemy");
  const targets =
    ((reasonTag === "counter" && isSingleTargetSkill) || reasonTag === "passive" || reasonTag === "reaction") && forcedSingleTarget
      ? forcedSingleTarget.alive
        ? [forcedSingleTarget]
        : []
      : ctx.selectTargets(caster, effectiveTargetKind, skill.targetCount);
  const breakdowns: DamageBreakdown[] = [];
  const hitTargets: UnitState[] = [];
  const killedTargets: UnitState[] = [];
  const nonMissedTargetIds = new Set<string>();
  const missedTargetIds = new Set<string>();
  const effectNotes: BattleEffectNote[] = [];
  const prevEffectNotes = ctx.activeEffectNotes;
  // 발동 시점 검토: 반격·연속 발동·추격은 macro op 하나짜리로 보고 끝에서 macro 끝·스킬 끝 효과를 함께 실행
  const prevMacroEnd = ctx.queue.currentMacroEnd;
  const prevSkillEnd = ctx.queue.currentSkillEnd;
  const exMacroEnd: Array<() => void> = [];
  const exSkillEnd: Array<() => void> = [];
  ctx.queue.currentMacroEnd = exMacroEnd;
  ctx.queue.currentSkillEnd = exSkillEnd;
  const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
  const prevStackQueue = ctx.queue.activeStackQueue;
  const counterEligibleExtras = new Set<string>();
  const prevCounterExtras = ctx.activeCounterEligibleExtras;
  const hitTrack: HitTrack = { guards: new Set(), damaged: new Set(), counterRolled: new Set() };
  const prevHitTrack = ctx.activeHitTrack;
  ctx.activeEffectNotes = effectNotes;
  ctx.queue.activeStackQueue = stackQueue;
  const endTransfer = ctx.beginTransferDefer(caster);
  ctx.activeCounterEligibleExtras = counterEligibleExtras;
  ctx.activeHitTrack = hitTrack;

  return {
    ctx,
    caster,
    skill,
    reasonTag,
    overrideLabel,
    powerScale,
    forcedSingleTarget,
    casterSnap,
    hasAttackPortion,
    actionIsWeak,
    isSingleTargetSkill,
    targets,
    breakdowns,
    hitTargets,
    killedTargets,
    nonMissedTargetIds,
    missedTargetIds,
    effectNotes,
    prevEffectNotes,
    prevMacroEnd,
    prevSkillEnd,
    exMacroEnd,
    exSkillEnd,
    stackQueue,
    prevStackQueue,
    counterEligibleExtras,
    prevCounterExtras,
    hitTrack,
    prevHitTrack,
    endTransfer,
    totalDispelled: 0,
    allyDispelledByTarget: new Map<string, number>(),
  };
}

/** 효과(appliedModifiers) 묶음 하나를 대상에게 건다. restrictedTargets 가 있으면 그 대상만 (타격마다 효과) */
export function applyModGroup(
  r: SkillBodyRun,
  apps: CompiledSkillSpec["appliedModifiers"],
  restrictedTargets?: UnitState[]
): void {
  const { ctx, caster, skill, casterSnap, hasAttackPortion, isSingleTargetSkill, targets, hitTargets, nonMissedTargetIds, missedTargetIds, effectNotes, allyDispelledByTarget } = r;
  for (const app of apps) {
    if (app.mod.requireAllyRole) {
      const req = app.mod.requireAllyRole;
      const cnt = caster.customCounters[`start_role_${req.role}`] || 0;
      if (cnt < req.minCount) continue;
    }
    if (app.mod.requireAllyRoles?.some((rq) => (caster.customCounters[`start_role_${rq.role}`] || 0) < rq.minCount)) continue;
    let modTargets: UnitState[] = [];
    if (restrictedTargets) {
      modTargets = restrictedTargets;
    } else if (app.side === "self") {
      modTargets = caster.alive ? [caster] : [];
    } else if (app.rowOfMain && app.side === "enemy") {
      // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 포함, 사용자 2026-12-08) (전엔 적 전체에 걸렸음)
      const main = targets.find((t) => t.spec.side !== caster.spec.side);
      modTargets = main ? ctx.getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row) : [];
    } else if (app.targetOverride && app.targetOverride === skill.targetKind && (app.targetCount ?? 5) === skill.targetCount && app.side === "enemy") {
      // 스킬 대상과 같은 대상 칸이면 고른 주 대상 그대로 (전엔 다시 골라 다른 적에게 걸릴 수 있었음)
      modTargets = targets.filter((t) => t.spec.side !== caster.spec.side);
    } else if (app.targetOverride) {
      modTargets = ctx.selectTargets(caster, app.targetOverride, app.targetCount ?? 5);
    } else if (app.side === "ally") {
      modTargets = ctx.getAliveSide(caster.spec.side);
    } else {
      modTargets =
        hitTargets.length > 0
          ? hitTargets.filter((t) => t.alive)
          : targets.filter((t) => t.alive && t.spec.side !== caster.spec.side);
    }

    if (app.targetRoles?.length && app.side === "ally")
      modTargets = modTargets.filter((u) => (!app.excludeSelf || u !== caster) && app.targetRoles!.some((r) => u.spec.role.includes(r)));
    for (const mt of modTargets) {
      // '대상이 [X] 상태일 경우' 조건 (대상마다)
      const rts = app.mod.requireTargetStatus;
      if (rts && !unitHasStatus(mt, rts.name, rts.minStacks ?? 1)) continue;
      if (!mt.alive) continue;
      if (app.mod.minTargetHpPct !== undefined) {
        const curPct = (mt.hp / Math.max(1, mt.maxHp)) * 100;
        if (curPct < app.mod.minTargetHpPct) continue;
      }
      const pctStr = formatModValueText(app.mod.stat, app.mod.value) ?? "";
      if (app.side === "enemy") {
        if (!restrictedTargets && missedTargetIds.has(mt.spec.unitId) && !nonMissedTargetIds.has(mt.spec.unitId)) {
          continue;
        }
        // 비-데미지 또는 타격전(before_damage) 다중 타깃 효과는 위장 대상에게 미적용
        if (
          (!hasAttackPortion || app.mod.timing === "before_damage") &&
          !isSingleTargetSkill &&
          mt.fifoMods.some((m) => m.stat === "camouflage")
        ) {
          effectNotes.push({
            kind: "blocked",
            text: `[${mt.spec.name} 위장] ${app.mod.label} 미적용`,
          });
          continue;
        }
        const tSnap = computeUnitCombatSnapshot(mt);
        // 타격전(before_damage) 적군 디버프도 선란 우위(빗나감) 시 미적용
        if (
          hasAttackPortion &&
          app.mod.timing === "before_damage" &&
          tSnap.hasSuperiority &&
          casterSnap.atk < tSnap.atk
        ) {
          effectNotes.push({
            kind: "blocked",
            text: `[${mt.spec.name} 우위] ${app.mod.label} 빗나감 미적용`,
          });
          continue;
        }
        const isDotCat =
          app.mod.kind === "dot" &&
          [
            "burn",
            "flame",
            "crimson_flame",
            "nirvana_flame",
            "bleed",
            "split_bleed",
            "poison",
            "venom",
            "necrosis",
          ].includes(app.mod.stat);
        const effPct = computeStatusSuccessPct(app.mod.baseChance, casterSnap, tSnap, isDotCat);
        if (ctx.rng.chance(effPct)) {
          if (ctx.addFifoMod(mt, caster.spec.unitId, app.mod)) {
            effectNotes.push({
              kind: "debuff",
              text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 적용${effPct < 100 ? ` (${describeStatusChance(effPct, app.mod.baseChance)})` : ""}`,
            });
          }
        } else {
          effectNotes.push({
            kind: "blocked",
            text: `${mt.spec.name}: ${app.mod.label} 저항됨 (${describeStatusChance(effPct, app.mod.baseChance)})`,
          });
        }
      } else {
        // 해제한 디버프 1개당 1개씩 (관우·하연 지속 회복). 해제가 없으면 안 걸림
        const allyRepeat = app.mod.perDispelledDebuff ? (allyDispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
        for (let ri = 0; ri < allyRepeat; ri++) {
        const modToAdd = app.mod.perDispelledDebuff ? { ...app.mod, key: `${app.mod.key}_${caster.spec.unitId}_${ri}` } : app.mod;
        if (ctx.rng.chance(app.mod.baseChance)) {
          if (ctx.addFifoMod(mt, caster.spec.unitId, modToAdd)) {
            effectNotes.push({
              kind: "buff",
              text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 획득`,
            });
          }
        }
        }
      }
    }
  }
}

/** 행동 로그 한 줄 + 이번 행동 상자 닫기 (바깥 값 되돌림) */
export function finishSkillBody(r: SkillBodyRun): void {
  const { ctx, caster, skill, reasonTag, overrideLabel, targets, breakdowns, effectNotes, prevEffectNotes, prevStackQueue, prevCounterExtras, prevHitTrack, endTransfer } = r;
  const totalDmg = breakdowns.reduce((s, b) => s + b.receivedDamage, 0);
  const kindLog: BattleEventLog["kind"] =
    reasonTag === "chain"
      ? "chain"
      : reasonTag === "counter"
      ? "counter"
      : skill.slot === "basic"
      ? "basic"
      : "skill";

  const actionVerb =
    overrideLabel ??
    (skill.slot === "basic"
      ? `기본 공격`
      : skill.slot === "awakening"
      ? `[각성] ${skill.name}`
      : `[${skill.name}]`);

  ctx.pushLog(
    kindLog,
    actionVerb.startsWith(`${caster.spec.name} `) ? actionVerb : `${caster.spec.name} ${actionVerb}`,
    totalDmg > 0
      ? `${targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
      : targets.length === 0 ? `맞힐 대상 없음 (조건 발동 시점에 살아 있는 대상 없음)` : `${targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
    caster,
    breakdowns,
    effectNotes,
    ctx.buildSkillMeta(skill, reasonTag)
  );
  ctx.activeEffectNotes = prevEffectNotes;
  ctx.queue.activeStackQueue = prevStackQueue;
  endTransfer();
  ctx.activeCounterEligibleExtras = prevCounterExtras;
  ctx.activeHitTrack = prevHitTrack;
}

/** 끼인 스택(속공·진형 순) → 영웅 훅 → 적중 방송 → 행동 후 끼어들기 → macro 끝·스킬 끝 효과 */
export function settleSkillBody(r: SkillBodyRun): void {
  const { ctx, caster, skill, reasonTag, hitTargets, killedTargets, prevMacroEnd, prevSkillEnd, exMacroEnd, exSkillEnd, stackQueue, hitTrack } = r;
  // 사이에 낀 스택 처리: 동시 발동 패시브(부활/권능/불사/불굴/사망 등)는 1. 속공 내림차순 2. 진형 번호 오름차순으로 처리
  stackQueue.sort((a, b) => {
    const sa = computeUnitCombatSnapshot(a.unit).speed;
    const sb = computeUnitCombatSnapshot(b.unit).speed;
    if (sb !== sa) return sb - sa;
    if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
    return ctx.sideOrder.indexOf(a.unit.spec.side) - ctx.sideOrder.indexOf(b.unit.spec.side);
  });
  const prevStackSource = ctx.queue.activeQueueSource;
  ctx.queue.activeQueueSource = "interrupt";
  for (const item of stackQueue) {
    item.run();
  }
  ctx.queue.activeQueueSource = prevStackSource;

  // Hero post-skill hooks (kill CD reset, 관우/루시 해제 후 지속회복, 밀리아 고정피해, 윤건 70% 연속 발동 등)
  onSkillResolvedHeroHook(ctx.hookRt, caster, skill, hitTargets, killedTargets, r.totalDispelled);

  // Interrupt & Post-action reactions (CC해제 -> unshift, 카운터/여포패시브/반격 -> push)
  const isActiveSkillCast =
    skill.slot === "skill1" || skill.slot === "skill2" || skill.slot === "awakening";
  // 완전한 공격 규칙 (사용자 2026-12-05): 조건 발동·스킬 호출(passive) = 적중 카운터 X (피격 판정은 그대로)
  ctx.emitHitAction(caster, skill, reasonTag, hitTargets, hitTrack);
  // 발동 카운터(self_action)는 선언 순간에 보냄 (declareAttack)
  ctx.watch?.emit({ type: "hp_check" });
  if (reasonTag !== "passive") {
    onPostActionInterruptHooks(ctx.hookRt, caster, isActiveSkillCast, hitTargets);
  }
  ctx.queue.drainMacroEnd(exMacroEnd);
  while (exSkillEnd.length) exSkillEnd.shift()!();
  ctx.queue.currentMacroEnd = prevMacroEnd;
  ctx.queue.currentSkillEnd = prevSkillEnd;
}
