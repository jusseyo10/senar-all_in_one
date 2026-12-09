// 전투 엔진 (D 3단계): 스킬 하나를 실행할 때 op 처리기들이 같이 쓰는 상태(SkillOpRun)와 공용 도우미.
import { formatModValueText } from "./unitState";
// 예전 buildSkillMicroOps 맨 위의 지역 변수·내부 함수. 내용은 옮기기 전과 같음.
import { describeModApply, describeStatusChance } from "../modText";
import {
  clampPct,
  computeStatusSuccessPct,
  computeUnitCombatSnapshot,
  type UnitCombatSnapshot,
  isUnitCrowdControlled,
  rollTargetHitDecision,
} from "../formulas";
import { onPostActionInterruptHooks, onSkillResolvedHeroHook } from "../heroHooks";
import { unitHasStatus } from "../targetStatus";
import {
  BattleEffectNote,
  BattleEventLog,
  CompiledSkillSpec,
  TargetSelectorKind,
  UnitState,
} from "../simTypes";
import type { BattleContext, HitTrack } from "./context";

export type SkillOpRunOpts = {
  reasonTag?: "chain" | "counter" | "passive" | "reaction";
  overrideLabel?: string;
  powerScale?: number;
  forcedSingleTarget?: UnitState;
  shouldSkip?: () => boolean;
  onAfterComplete?: () => void;
};

export interface TargetHitDecision {
  unitId: string;
  hit: boolean;
  missReason?: "camouflage" | "superiority" | "blind" | "confusion" | "miss_rate";
  superiorityDebuffEnqueued: boolean;
}

/** 실행 단계(Micro-Op) 하나: 처리기가 만들고, 해석기(skillOps.ts)가 DB op 순서·macro 묶음대로 실행 */
export type MicroSpec = SkillOpRun["microSpecs"][number];

/** 스킬 하나 실행 상태 (처리기·해석기가 같이 씀) */
export interface SkillOpRun {
  ctx: BattleContext;
  caster: UnitState;
  skill: CompiledSkillSpec;
  opts?: SkillOpRunOpts;
  reasonTag: "chain" | "counter" | "passive" | "reaction" | undefined;
  overrideLabel: string | undefined;
  powerScale: number;
  forcedSingleTarget: UnitState | undefined;
  kindLog: BattleEventLog["kind"];
  actionVerb: string;
  baseTitle: string;
  hasAttackPortion: boolean;
  hasAllySupport: boolean;
  beforeMods: CompiledSkillSpec["appliedModifiers"];
  perHitMods: CompiledSkillSpec["appliedModifiers"];
  afterMods: CompiledSkillSpec["appliedModifiers"];
  hasBeforeMods: boolean;
  hasHpConv: boolean;
  hasEnemyDispel: boolean;
  hasAfterEffects: boolean;
  hitTargets: UnitState[];
  killedTargets: UnitState[];
  splashKilled: Set<string>;
  hitTable: { hasAttackPortion: boolean; actionIsWeak: boolean; byTarget: Map<string, TargetHitDecision>; anyDamageHit: boolean };
  checkHitTableForOp: (target: UnitState) => { hit: boolean; missLabel?: string };
  wasAliveMap: Map<string, boolean>;
  prevDeathCountMap: Map<string, number>;
  counterEligibleExtras: Set<string>;
  hitTrack: HitTrack;
  dispelledByTarget: Map<string, number>;
  allyDispelledByTarget: Map<string, number>;
  skillEndQ: Array<() => void>;
  ensureInit: () => void;
  finalizePostHooks: () => void;
  runDispelForEnemies: (notes: BattleEffectNote[]) => void;
  microSpecs: Array<{
    suffix: string;
    tag?: string;
    modLabel?: string;
    perDispelledBuff?: boolean;
    runPart: (notes: BattleEffectNote[]) => void;
  }>;
  applyModifiersHelper: (apps: CompiledSkillSpec["appliedModifiers"], notes: BattleEffectNote[], restrictedTargets?: UnitState[]) => void;
  // 실행 중 바뀌는 값
  initialized: boolean;
  casterSnap: UnitCombatSnapshot;
  actionIsWeak: boolean;
  isSingleTargetSkill: boolean;
  targets: UnitState[];
  orderedEnemyTargets: UnitState[];
  totalDispelled: number;
}

export function createSkillOpRun(ctx: BattleContext, caster: UnitState, skill: CompiledSkillSpec, opts?: SkillOpRunOpts): SkillOpRun {
  const reasonTag = opts?.reasonTag;
  const overrideLabel = opts?.overrideLabel;
  const powerScale = opts?.powerScale ?? 1.0;
  const forcedSingleTarget = opts?.forcedSingleTarget;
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
  // 조건 발동(감시표) 이름엔 이미 영웅 이름이 있음 → '윤건 윤건 [신지의 관료]' 처럼 두 번 붙지 않게
  const baseTitle = actionVerb.startsWith(`${caster.spec.name} `) ? actionVerb : `${caster.spec.name} ${actionVerb}`;

  const hasAttackPortion =
    skill.hits > 0 &&
    (skill.atkCoeffPerHit > 0 ||
      skill.defCoeffPerHit > 0 ||
      (skill.targetDefCoeffPerHit ?? 0) > 0 ||
      skill.casterMaxHpCoeffPerHit > 0 ||
      skill.targetMaxHpCoeffPerHit > 0 ||
      (skill.fixedDamagePerHit ?? 0) > 0);
  const hasAllySupport =
    (skill.reviveHpRatio ?? 0) > 0 ||
    (skill.healCoeff ?? 0) > 0 ||
    (skill.shieldCoeff ?? 0) > 0 ||
    skill.dispelAllyDebuffCount > 0 ||
    skill.reduceAllyCdSec > 0;
  const beforeMods = skill.appliedModifiers.filter((a) => a.mod.timing === "before_damage");
  const perHitMods = skill.appliedModifiers.filter((a) => a.mod.timing === "per_hit");
  const afterMods = skill.appliedModifiers.filter(
    (a) =>
      !(skill.reviveOnKill && a.targetOverride === "dead_allies") &&
      ((a.mod.timing !== "before_damage" && a.mod.timing !== "per_hit") ||
        (a.mod.timing === "per_hit" && (!hasAttackPortion || a.side !== "enemy")))
  );
  const hasBeforeMods = beforeMods.length > 0;
  const hasHpConv = Boolean(skill.hpConversion);
  const hasEnemyDispel =
    hasAttackPortion &&
    (skill.dispelEnemyBuffCount > 0 ||
      skill.reduceEnemyBuffTurns > 0);
  const hasAfterEffects =
    afterMods.length > 0 ||
    perHitMods.length > 0 ||
    skill.increaseEnemyCdSec > 0 ||
    skill.detonateBombs ||
    skill.reduceInstantDeathTurns ||
    (!hasAttackPortion &&
      (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0));
  // 이 스킬 실행 동안 바뀌는 값 (D 3a: 예전 let 변수)
  const r = {
    initialized: false,
    casterSnap: computeUnitCombatSnapshot(caster),
    actionIsWeak: false,
    isSingleTargetSkill: skill.targetKind.startsWith("single_enemy"),
    targets: [] as UnitState[],
    orderedEnemyTargets: [] as UnitState[],
    totalDispelled: 0,
  };
  const hitTargets: UnitState[] = [];
  const killedTargets: UnitState[] = [];
  /** 같은 열 피해(Mac2)·그 처형으로 죽은 적: 연속 발동은 세지만 '해당 피해로 처치 시 쿨 초기화'는 안 셈 */
  const splashKilled = new Set<string>();
  const hitTable = {
    hasAttackPortion,
    actionIsWeak: false,
    byTarget: new Map<string, TargetHitDecision>(),
    anyDamageHit: false,
  };
  const checkHitTableForOp = (target: UnitState): { hit: boolean; missLabel?: string } => {
    if (target.fifoMods.some((m) => m.stat === "camouflage")) {
      return { hit: false, missLabel: "위장" };
    }
    const dec = hitTable.byTarget.get(target.spec.unitId);
    if (dec) {
      return dec.hit
        ? { hit: true }
        : { hit: false, missLabel: dec.missReason === "superiority" ? "우위" : "빗나감" };
    }
    if (hitTable.hasAttackPortion && !hitTable.anyDamageHit) {
      return { hit: false, missLabel: "빗나감" };
    }
    return { hit: true };
  };
  const wasAliveMap = new Map<string, boolean>();
  const prevDeathCountMap = new Map<string, number>();
  const counterEligibleExtras = new Set<string>();
  const hitTrack: HitTrack = { guards: new Set(), damaged: new Set(), counterRolled: new Set() };
  const dispelledByTarget = new Map<string, number>();
  const allyDispelledByTarget = new Map<string, number>();
  const skillEndQ: Array<() => void> = [];

  const ensureInit = () => {
    if (r.initialized) return;
    r.initialized = true;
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
    r.casterSnap = computeUnitCombatSnapshot(caster);
    r.actionIsWeak =
      hasAttackPortion &&
      (skill.isGuaranteedWeak || ctx.rng.chance(clampPct(r.casterSnap.weakRate)));
    const effectiveTargetKind: TargetSelectorKind =
      r.actionIsWeak && skill.targetKind.startsWith("single_enemy")
        ? "single_enemy_lowest_hp"
        : skill.targetKind;
    r.isSingleTargetSkill = effectiveTargetKind.startsWith("single_enemy");
    r.targets =
      ((reasonTag === "counter" && r.isSingleTargetSkill) || reasonTag === "passive" || reasonTag === "reaction") && forcedSingleTarget
        ? forcedSingleTarget.alive
          ? [forcedSingleTarget]
          : []
        : ctx.selectTargets(caster, effectiveTargetKind, skill.targetCount);
    r.orderedEnemyTargets = r.targets
      .filter((t) => t.alive && t.spec.side !== caster.spec.side)
      .sort((a, b) => a.spec.slot - b.spec.slot);
    hitTable.actionIsWeak = r.actionIsWeak;
    const isBasicOrCounter = skill.slot === "basic" || reasonTag === "counter";
    for (const t of r.orderedEnemyTargets) {
      hitTargets.push(t);
      wasAliveMap.set(t.spec.unitId, t.alive);
      prevDeathCountMap.set(t.spec.unitId, t.deathCount);
      const tSnap = computeUnitCombatSnapshot(t);
      // 고정 피해만 있는 스킬은 빗나감이 없음 (인게임 도움말 '고정 피해: 치명타·막기·빗나감 불가', 사용자 2026-12-06)
      const fixedOnly =
        (skill.fixedDamagePerHit ?? 0) > 0 && skill.atkCoeffPerHit === 0 && skill.defCoeffPerHit === 0 && skill.casterMaxHpCoeffPerHit === 0 && skill.targetMaxHpCoeffPerHit === 0;
      const roll = fixedOnly ? { hit: true as const } : rollTargetHitDecision({
        attacker: caster,
        defender: t,
        atkSnap: r.casterSnap,
        defSnap: tSnap,
        rng: ctx.rng,
        hasAttackPortion,
        isBasicOrCounter,
        weakRolled: r.actionIsWeak,
      });
      hitTable.byTarget.set(t.spec.unitId, {
        unitId: t.spec.unitId,
        hit: roll.hit,
        missReason: roll.missReason,
        superiorityDebuffEnqueued: false,
      });
      if (roll.hit) hitTable.anyDamageHit = true;
    }
  };

  const finalizePostHooks = () => {
    if (killedTargets.length > 0 && skill.reviveOnKill) {
      const rok = skill.reviveOnKill;
      const roleOk =
        !rok.requireAllyRoleAtStart ||
        (caster.customCounters[`start_role_${rok.requireAllyRoleAtStart.role}`] || 0) >=
          rok.requireAllyRoleAtStart.minCount;
      if (roleOk) {
        // '처치 시 사망한 대상을 부활' = 행동 정산 ④ (처치 시), 같은 대상 칸의 버프(효과 저항·물리 공격력 증가 등)는 부활한 아군에게 (이브, 사용자 2026-12-06)
        ctx.hookRt.pushActionIrq(4, () => {
          if (!caster.alive) return;
          const deadAllies = ctx.units.filter((u) => !u.alive && u.spec.side === caster.spec.side);
          const revived = deadAllies.slice(0, rok.count);
          for (const dead of revived) {
            const txt = ctx.reviveUnitBySkill(dead, { hpRatio: rok.hpRatio, immortalTurns: rok.immortalityTurns });
            if (rok.nullifyHits) dead.nullifyHitsRemaining = Math.max(dead.nullifyHitsRemaining, rok.nullifyHits);
            ctx.pushLog("survival", `${caster.spec.name} 처치 시 부활 지원`, txt, caster);
          }
          const reviveMods = skill.appliedModifiers.filter((a) => a.targetOverride === "dead_allies");
          if (revived.length && reviveMods.length) {
            const notes: BattleEffectNote[] = [];
            applyModifiersHelper(reviveMods, notes, revived);
            if (notes.length) ctx.pushLog("skill", `${caster.spec.name} [${skill.name}] 부활한 아군 효과`, notes.map((n) => n.text).join(" / "), caster, undefined, notes);
          }
        }, caster.spec.unitId, `${caster.spec.name} 처치 시 부활`);
      }
    }
    onSkillResolvedHeroHook(ctx.hookRt, caster, skill, hitTargets, killedTargets, r.totalDispelled, killedTargets.filter((k) => !splashKilled.has(k.spec.unitId)));
    const isActiveSkillCast =
      skill.slot === "skill1" || skill.slot === "skill2" || skill.slot === "awakening";
    // 완전한 공격 규칙 (사용자 2026-12-05): 조건 발동·스킬 호출(passive) = 적중 카운터 X (피격 판정은 그대로)
    ctx.emitHitAction(caster, skill, reasonTag, hitTargets, hitTrack);
    if (reasonTag !== "passive") {
      onPostActionInterruptHooks(ctx.hookRt, caster, isActiveSkillCast, hitTargets);
    }

    // 패시브 자기 행동 N회 발동 op: 감시표(op 공용 실행기)가 실행. 적중당할 시는 위 hit_action 으로
    // 발동 카운터(self_action)는 선언 순간에 보냄 (declareAttack)
    ctx.watch?.emit({ type: "hp_check" });
    // [엄호 N%] (하연, 사용자 확인 2026-12-05): 자신이 기본 공격 시 N% 확률로 아군 1명(무작위, 행동 제어·사망 제외)이
    // 하연이 친 대상 중 1명(무작위)을 기본 공격. 반격처럼 별도 행동(쿨·각성 게이지 영향 없음), 반격·연속 발동으로 한 기본 공격에는 안 나감
    if (!reasonTag && skill.slot === "basic" && hitTargets.length > 0 && caster.alive) {
      const coverRate = caster.permanentMods.filter((m) => m.stat === "cover_rate_pct").reduce((a, m) => a + m.value, 0);
      const coverPool = [...hitTargets];
      if (coverRate > 0 && ctx.rng.chance(coverRate)) {
        const mates = ctx.units.filter(
          (u) => u.alive && u.spec.side === caster.spec.side && u !== caster && !isUnitCrowdControlled(u)
        );
        if (mates.length > 0) {
          const mate = ctx.rng.pick(mates);
          ctx.hookRt.enqueuePostAction(() => {
            if (!mate.alive || isUnitCrowdControlled(mate)) return;
            // 엄호 대상 = 하연 기본 공격이 맞힌 대상 중 살아 있는 1명 (무작위)
            const alivePool = coverPool.filter((t) => t.alive);
            if (alivePool.length === 0) return;
            const coverTarget = ctx.rng.pick(alivePool);
            ctx.pushLog("passive_proc", `${caster.spec.name} [엄호]`, `${mate.spec.name} 이(가) ${coverTarget.spec.name} 을(를) 기본 공격`, caster);
            ctx.executeSkill(mate, mate.spec.basicSkill, "counter", "엄호", 1.0, coverTarget);
            // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
            ctx.gainAwakening(mate, ctx.tuning.basicGaugeGain, true);
          }, mate.spec.unitId, `${caster.spec.name} 엄호 → ${mate.spec.name}`);
        }
      }
    }
    // 협공 (쥬리·발리스타): 아군(자신 제외)이 기본 공격 시 협공 확률로 맞힌 대상 중 1명을 협공 스킬로 공격 (별도 행동)
    if (!reasonTag && skill.slot === "basic" && hitTargets.length > 0) {
      for (const mate of ctx.units) {
        if (!mate.alive || mate === caster || mate.spec.side !== caster.spec.side || !mate.spec.coopSkill) continue;
        if (isUnitCrowdControlled(mate)) continue;
        const buff = [...mate.permanentMods, ...mate.fifoMods].filter((m) => m.stat === "coop_rate_pct").reduce((a, m) => a + m.value, 0);
        const rate = (mate.spec.coopRate ?? 0) + buff;
        if (rate <= 0 || !ctx.rng.chance(rate)) continue;
        const pool = [...hitTargets];
        ctx.hookRt.enqueuePostAction(() => {
          if (!mate.alive || isUnitCrowdControlled(mate)) return;
          const alive = pool.filter((t) => t.alive);
          if (!alive.length) return;
          const tgt = ctx.rng.pick(alive);
          ctx.pushLog("passive_proc", `${mate.spec.name} [협공]`, `${caster.spec.name} 기본 공격 → ${tgt.spec.name}`, mate);
          ctx.executeSkill(mate, mate.spec.coopSkill!, "counter", "협공", 1.0, tgt);
          // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
          ctx.gainAwakening(mate, ctx.tuning.basicGaugeGain, true);
        }, mate.spec.unitId, `${mate.spec.name} 협공`);
      }
    }
    // 반격 판정은 적중 순간 (judgeCounterOnStrike, 사용자 2026-12-07)
    opts?.onAfterComplete?.();
  };

  const runDispelForEnemies = (notes: BattleEffectNote[]) => {
    for (const target of r.orderedEnemyTargets) {
      if (!target.alive) continue;
      if (!checkHitTableForOp(target).hit) continue;
      if (skill.dispelEnemyBuffCount > 0) {
        const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
        r.totalDispelled += dCnt;
        if (dCnt > 0) {
          dispelledByTarget.set(target.spec.unitId, (dispelledByTarget.get(target.spec.unitId) || 0) + dCnt);
          notes.push({ kind: "dispel", text: `${target.spec.name}: 버프 ${dCnt}개 해제` });
        }
      }
      if (skill.reduceEnemyBuffTurns > 0) {
        const exp = ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
        notes.push({
          kind: "dispel",
          text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
        });
      }
    }
  };

  const microSpecs: Array<{
    suffix: string;
    tag?: string;
    modLabel?: string;
    perDispelledBuff?: boolean;
    runPart: (notes: BattleEffectNote[]) => void;
  }> = [];

  const applyModifiersHelper = (
    apps: CompiledSkillSpec["appliedModifiers"],
    notes: BattleEffectNote[],
    restrictedTargets?: UnitState[]
  ) => {
    for (const app of apps) {
      if (app.mod.requireAllyRole) {
        const req = app.mod.requireAllyRole;
        const cnt = caster.customCounters[`start_role_${req.role}`] || 0;
        if (cnt < req.minCount) continue;
      }
      if (app.mod.requireAllyRoles?.some((r) => (caster.customCounters[`start_role_${r.role}`] || 0) < r.minCount)) continue;
      let modTargets: UnitState[] = [];
      if (restrictedTargets) {
        modTargets = restrictedTargets;
      } else if (app.side === "self") {
        modTargets = caster.alive ? [caster] : [];
      } else if (app.rowOfMain && app.side === "enemy") {
        // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 포함, 사용자 2026-12-08) (전엔 적 전체에 걸렸음)
        const main = r.targets.find((t) => t.spec.side !== caster.spec.side);
        modTargets = main ? ctx.getAliveSide(main.spec.side).filter((u) => u.spec.row === main.spec.row) : [];
      } else if (app.targetOverride && app.targetOverride === skill.targetKind && (app.targetCount ?? 5) === skill.targetCount && app.side === "enemy") {
        // 스킬 대상과 같은 대상 칸이면 고른 주 대상 그대로 (전엔 다시 골라 다른 적에게 걸릴 수 있었음)
        modTargets = r.targets.filter((t) => t.spec.side !== caster.spec.side);
      } else if (app.targetOverride) {
        modTargets = ctx.selectTargets(caster, app.targetOverride, app.targetCount ?? 5);
      } else if (app.side === "ally") {
        modTargets = ctx.getAliveSide(caster.spec.side);
      } else {
        modTargets = r.targets.filter((t) => t.spec.side !== caster.spec.side);
      }
      if (app.targetRoles?.length && app.side === "ally")
        modTargets = modTargets.filter((u) => (!app.excludeSelf || u !== caster) && app.targetRoles!.some((r) => u.spec.role.includes(r)));
      for (const mt of modTargets) {
        // '대상이 [X] 상태일 경우' 조건 (대상마다)
        const rts = app.mod.requireTargetStatus;
        if (rts && !unitHasStatus(mt, rts.name, rts.minStacks ?? 1)) continue;
        if (!mt.alive) continue;
        if (app.mod.minTargetHpPct !== undefined) {
          const hpPct = (mt.hp / Math.max(1, mt.maxHp)) * 100;
          if (hpPct < app.mod.minTargetHpPct) continue;
        }
        if (app.side === "enemy" && !restrictedTargets) {
          const hitCheck = checkHitTableForOp(mt);
          if (!hitCheck.hit) {
            notes.push({
              kind: "blocked",
              text: `[${mt.spec.name}] ${hitCheck.missLabel ?? "빗나감"}으로 ${app.mod.label} 미적용`,
            });
            continue;
          }
        }
        const tSnap = computeUnitCombatSnapshot(mt);
        const pctStr = formatModValueText(app.mod.stat, app.mod.value) ?? "";
        if (app.side === "enemy") {
          const isDotCat =
            app.mod.kind === "dot" &&
            ["burn", "flame", "crimson_flame", "nirvana_flame", "bleed", "split_bleed", "poison", "venom", "necrosis"].includes(app.mod.stat);
          const effPct = computeStatusSuccessPct(app.mod.baseChance, r.casterSnap, tSnap, isDotCat);
          const repeatCount = app.mod.perDispelledBuff ? (dispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
          if (repeatCount <= 0) continue;
          for (let ri = 0; ri < repeatCount; ri++) {
            if (ctx.rng.chance(effPct)) {
              if (ctx.addFifoMod(mt, caster.spec.unitId, app.mod)) {
                notes.push({
                  kind: "debuff",
                  text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 적용${effPct < 100 ? ` (${describeStatusChance(effPct, app.mod.baseChance)})` : ""}`,
                });
              }
            } else {
              notes.push({
                kind: "blocked",
                text: `${mt.spec.name}: ${app.mod.label} 저항됨 (${describeStatusChance(effPct, app.mod.baseChance)})`,
              });
            }
          }
        } else {
          // 해제한 디버프 1개당 1개씩 (관우·하연 지속 회복). 해제가 없으면 안 걸림
          const allyRepeat = app.mod.perDispelledDebuff ? (allyDispelledByTarget.get(mt.spec.unitId) ?? 0) : 1;
          // '적용 없음' 이유를 로그에 남김 (사용자 2026-12-06 점검)
          if (allyRepeat <= 0) notes.push({ kind: "blocked", text: `${mt.spec.name}: 해제한 디버프 없음 → ${app.mod.label} 없음` });
          for (let ri = 0; ri < allyRepeat; ri++) {
          const modToAdd = app.mod.perDispelledDebuff ? { ...app.mod, key: `${app.mod.key}_${caster.spec.unitId}_${ri}` } : app.mod;
          if (ctx.rng.chance(app.mod.baseChance)) {
            if (ctx.addFifoMod(mt, caster.spec.unitId, modToAdd)) {
              notes.push({
                kind: "buff",
                text: `${mt.spec.name}: ${describeModApply(app.mod, { valueText: pctStr, stacks: mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks })} 획득`,
              });
            } else if (tSnap.buffBlocked && (app.mod.kind === "buff" || app.mod.kind === "hot" || app.mod.kind === "shield")) {
              notes.push({ kind: "blocked", text: `${mt.spec.name}: 버프 차단으로 ${app.mod.label} 미적용` });
            } else {
              notes.push({ kind: "blocked", text: `${mt.spec.name}: ${app.mod.label} 미적용 (같은 효과가 더 크게 있음 등)` });
            }
          }
          }
        }
      }
    }
  };

  return Object.assign(r, {
    caster,
    skill,
    opts,
    ctx,
    reasonTag,
    overrideLabel,
    powerScale,
    forcedSingleTarget,
    kindLog,
    actionVerb,
    baseTitle,
    hasAttackPortion,
    hasAllySupport,
    beforeMods,
    perHitMods,
    afterMods,
    hasBeforeMods,
    hasHpConv,
    hasEnemyDispel,
    hasAfterEffects,
    hitTargets,
    killedTargets,
    splashKilled,
    hitTable,
    checkHitTableForOp,
    wasAliveMap,
    prevDeathCountMap,
    counterEligibleExtras,
    hitTrack,
    dispelledByTarget,
    allyDispelledByTarget,
    skillEndQ,
    ensureInit,
    finalizePostHooks,
    runDispelForEnemies,
    microSpecs,
    applyModifiersHelper,
  });
}
