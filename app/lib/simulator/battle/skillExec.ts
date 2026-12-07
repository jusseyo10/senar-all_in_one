// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 스킬 실행(선언·적중 사건·반격 판정·스킬 본문)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import {
  clampPct,
  computeHealValue,
  computeShieldValue,
  computeSingleHitDamage,
  computeStatusSuccessPct,
  computeUnitCombatSnapshot,
} from "../formulas";
import {
  onPostActionInterruptHooks,
  onSkillResolvedHeroHook,
  pickCounterattacker,
  getPreHitConditionalMult,
} from "../heroHooks";
import { unitHasStatus } from "../targetStatus";
import { evalBonusDamage } from "../bonusDamage";
import {
  BattleEffectNote,
  BattleEventLog,
  CompiledSkillSpec,
  DamageBreakdown,
  FifoModifier,
  TargetSelectorKind,
  UnitState,
} from "../simTypes";
import { formatModValueText } from "./unitState";
import type { BattleContext, HitTrack } from "./context";

export function installSkillExec(ctx: BattleContext): void {
  /** 선언 시 무효화 증가(윤건)의 편성 조건: 개전 때 센 같은 편 형 수 (역할 지원 포함) */
  ctx.declareRoleOk = (u: UnitState) => {
    const req = u.spec.nullifyOnDeclare?.requireAllyRole;
    if (!req) return true;
    return (u.customCounters[`start_role_${req.role}`] ?? 0) >= req.minCount;
  };
  /**
   * 평타·스킬 선언 (사용자 규칙 2026-12-05): 완전한 공격(자기 차례 기본 공격·스킬, 엄호·반격·협공)만 선언한다.
   * 자기 공격 횟수 카운터는 여기서 센다. '1회 발동 시' 는 감시표가 바로(피해 전) 실행, N회·중첩형은 끝난 뒤 enqueue.
   * 연속 발동·조건 발동·스킬 호출은 선언하지 않음 → 스킬 선언은 스킬 1번에 1번
   */
  /**
   * 적중 행동 방송 (감시표 '적중당할 시' 카운터).
   * - 조건 발동·스킬 호출(passive) = 적중 X. 단 '~경우 아래 효과 부여' 피해(hitOnDamage, 라드그리드)는
   *   무효화로 막히지 않고 실제로 피해(보호막 포함)를 받은 대상에게 적중 (사용자 2026-12-06)
   * - 방호로 피해가 옮겨간 방호자는 따로 적중 1회 (guardHits)
   */
  ctx.emitHitAction = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag: "chain" | "counter" | "passive" | "reaction" | undefined,
    hitTargets: UnitState[],
    track: HitTrack
  ) => {
    if (!ctx.watch) return;
    const guardHits = [...track.guards];
    if (reasonTag !== "passive") {
      if (hitTargets.length > 0) ctx.watch.emit({ type: "hit_action", attacker: caster, hitUnits: hitTargets, tag: reasonTag, guardHits });
      return;
    }
    if (!skill.hitOnDamage) return;
    const damaged = hitTargets.filter((t) => track.damaged.has(t));
    if (damaged.length > 0 || guardHits.length > 0) ctx.watch.emit({ type: "hit_action", attacker: caster, hitUnits: damaged, tag: "below_effect", guardHits });
  };
  /**
   * 막기 성공 방송. 무효화·(관통 아닌) 면역으로 피해를 안 받으면 막기 판정 자체가 없음 → 막기 반응 X.
   * 면역이어도 관통 피해를 막으면 막기 O (아리스, 사용자 2026-12-06). 판정 순서는 피해 적용과 같게 무효화 → 면역
   */
  ctx.emitBlock = (target: UnitState, caster: UnitState, reasonTag: string | undefined, penetrate: boolean) => {
    if (target.nullifyHitsRemaining > 0) return;
    if (!penetrate && ctx.hasDamageImmunity(target, caster.spec.attackType)) return;
    ctx.watch?.emit({ type: "block", unit: target, attacker: caster, attackerTag: reasonTag });
  };
  /**
   * 반격 판정 (사용자 2026-12-07): 반격 보유자의 아군 누구든 '적중'되는 순간(그 행동의 첫 적중), 그 행동에서 편마다 한 번 판정.
   * 성공하면 그 자리에서 적재(EQ)에 등록 → 같은 타격의 막기 반응(아리스)보다 앞 (아군 리·아리스 vs 상대 아리스 반응: 리 반격 → 아리스).
   * 보유자 본인이 안 맞아도 됨. 반응 공격도 반격을 부름. 조건 발동(적중 없음)·반격 자체는 X, 연속 발동은 판단 불가 → 예전대로 X.
   * 편당 차례(큐 한 번) 1회.
   */
  ctx.judgeCounterOnStrike = (caster: UnitState, target: UnitState, reasonTag: string | undefined) => {
    if (reasonTag === "passive" || reasonTag === "chain" || reasonTag === "counter") return;
    const side = target.spec.side;
    if (side === caster.spec.side || !ctx.activeTurnCounteredSides || ctx.activeTurnCounteredSides.has(side)) return;
    const rolled = ctx.activeHitTrack?.counterRolled;
    if (!rolled || rolled.has(side)) return;
    rolled.add(side);
    if (!caster.alive) return;
    const cu = pickCounterattacker(ctx.hookRt, caster, ctx.units.filter((u) => u.alive && u.spec.side === side));
    if (!cu) return;
    ctx.activeTurnCounteredSides.add(side);
    ctx.hookRt.enqueuePostAction(() => {
      if (cu.alive && !cu.fifoMods.some((m) => m.kind === "cc")) {
        ctx.executeSkill(cu, cu.spec.counterSkill ?? cu.spec.basicSkill, "counter", "반격", 1.0, caster);
        // 반격·엄호·협공 = 완전한 기본 공격 → 각성 게이지 +15, 공격이 끝난 뒤 (사용자 2026-12-05·12-07)
        ctx.gainAwakening(cu, ctx.tuning.basicGaugeGain, true);
      }
    }, cu.spec.unitId, `${cu.spec.name} 반격`);
  };
  ctx.declareAttack = (u: UnitState, basic: boolean, active: boolean) => {
    ctx.watch?.emit({ type: "self_action", unit: u, basic, active });
  };
  ctx.executeSkillBody = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction",
    overrideLabel?: string,
    powerScale = 1.0,
    forcedSingleTarget?: UnitState
  ) => {
    if (!caster.alive) return;

    // 끼어든 행동도 자기 행동 시간을 다 쓴다 (사용자 규칙 2026-12-05): 반격·엄호·협공 = 기본 공격 시간,
    // 연속 발동·스킬 호출 = 스킬 시간. 먼저 시전한 스킬 쿨타임도 그만큼 더 줄어든다.
    // 패시브가 거는 피해·효과(합성 스킬, 칸 = passive)는 행동이 아니라 시간 없음
    if (reasonTag) {
      const isRealSkill = skill.slot === "skill1" || skill.slot === "skill2" || skill.slot === "awakening";
      if (reasonTag === "reaction") {
        // 타격 반응 공격(아리스 각성 '막기 성공 시' 피해): 완전한 공격(발동·적중 O), 반응 시간 = 기본 공격 시간
        ctx.elapseHook?.(ctx.tuning.dtBasicSec);
        ctx.declareAttack(caster, false, false);
      }
      if (reasonTag === "counter") {
        ctx.elapseHook?.(ctx.tuning.dtBasicSec);
        // 엄호·반격·협공 = 완전한 기본 공격 → 평타 선언 (윤건 무효화 포함)
        ctx.declareAttack(caster, true, false);
        const nd = caster.spec.nullifyOnDeclare;
        if (nd && nd.basic > 0 && ctx.declareRoleOk(caster)) {
          caster.nullifyHitsRemaining = Math.min(nd.max, caster.nullifyHitsRemaining + nd.basic);
          ctx.pushLog("pre_passive", `${caster.spec.name} 피해 무효화 증가`, `기본 공격 선언 → 피해 무효화 +${nd.basic} (${caster.nullifyHitsRemaining}/${nd.max})`, caster);
        }
      }
      else if (isRealSkill) ctx.elapseHook?.(ctx.tuning.dtSkillSec);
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
    const superiorityMissIds = new Set<string>();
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
    let totalDispelled = 0;

    // 1. Revive dead allies first if this is a revive skill
    if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
      const deadPool = targets.filter((t) => !t.alive);
      const count = skill.reviveMaxCount ?? 1;
      for (const dead of deadPool.slice(0, count)) {
        const txt = ctx.reviveUnitBySkill(dead, { hpRatio: skill.reviveHpRatio, immortalTurns: ctx.skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
        if (skill.reviveCcImmuneTurns) ctx.giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
        ctx.pushLog("survival", `${caster.spec.name} 부활 지원`, txt, caster);
      }
    }

    // 2. Immediate heal (healCoeff)
    if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
      const healTargets =
        skill.targetKind === "ally_lowest_hp" || skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : ctx.getAliveSide(caster.spec.side);
      for (const ht of healTargets) {
        if (!ht.alive) continue;
        const htSnap = computeUnitCombatSnapshot(ht);
        const hVal = computeHealValue({
          casterSnap,
          casterMaxHp: caster.maxHp,
          targetMaxHp: ht.maxHp,
          targetSnap: htSnap,
          basis: skill.healBasis,
          coeff: skill.healCoeff,
        });
        ctx.applyHeal(caster, ht, hVal, skill.name);
      }
    }

    // 3. Shield
    if (skill.shieldCoeff && skill.shieldCoeff > 0 && skill.shieldBasis) {
      const shieldTargets =
        skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : [caster];
      for (const st of shieldTargets) {
        const stSnap = computeUnitCombatSnapshot(st);
        const val = computeShieldValue({
          casterSnap,
          targetSnap: stSnap,
          casterMaxHp: caster.maxHp,
          basis: skill.shieldBasis,
          coeff: skill.shieldCoeff,
        });
        ctx.applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
      }
    }

    // 4. Ally debuff dispel / CD reduce
    const allyDispelledByTarget = new Map<string, number>();
    if (skill.dispelAllyDebuffCount > 0 || skill.reduceAllyCdSec > 0) {
      const allyTargets =
        skill.targetKind === "all_allies" || skill.targetKind === "self"
          ? targets
          : ctx.getAliveSide(caster.spec.side);
      for (const a of allyTargets) {
        if (!a.alive) continue;
        if (skill.dispelAllyDebuffCount > 0) {
          const dCnt = ctx.dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
          totalDispelled += dCnt;
          // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
          if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
        }
        if (skill.reduceAllyCdSec > 0 && !(skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
          ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
        }
      }
      if (skill.reduceAllyCdSec > 0 && (skill.reduceCdSelfOnly || skill.reduceCdExtra)) {
        for (const a of ctx.cdScopeTargets(caster, skill)) if (a.alive) ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
      }
    }

    // 4-B. Non-damage enemy utility (예: 플라튼 이계의 빛 - 버프 해제 후 생명력 전환)
    if (
      !hasAttackPortion &&
      (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0 || skill.increaseEnemyCdSec > 0)
    ) {
      for (const target of targets) {
        if (!target.alive || target.spec.side === caster.spec.side) continue;
        const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
        if (!isSingleTargetSkill && targetHadCamouflage) {
          missedTargetIds.add(target.spec.unitId);
          effectNotes.push({
            kind: "blocked",
            text: `[${target.spec.name} 위장] 비-데미지 부가효과 미적용`,
          });
          continue;
        }
        if (skill.dispelEnemyBuffCount > 0) {
          const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
          totalDispelled += dCnt;
          if (dCnt > 0) {
            effectNotes.push({ kind: "dispel", text: `${target.spec.name}: 버프 ${dCnt}개 해제` });
          }
        }
        if (skill.reduceEnemyBuffTurns > 0) {
          const exp = ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
          effectNotes.push({
            kind: "dispel",
            text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
          });
        }
        if (!target.alive) {
          killedTargets.push(target);
        }
        if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
          ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
          effectNotes.push({
            kind: "cd",
            text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
          });
        }
      }
    }

    // Helper to apply a single compiled modifier entry to specific targets
    const applySingleModifierGroup = (
      apps: CompiledSkillSpec["appliedModifiers"],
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
          // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 제외) (전엔 적 전체에 걸렸음)
          const main = targets.find((t) => t.spec.side !== caster.spec.side);
          modTargets = main ? ctx.getAliveSide(main.spec.side).filter((u) => u.spec.unitId !== main.spec.unitId && u.spec.row === main.spec.row) : [];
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
                  text: `${mt.spec.name}: ${app.mod.label}${pctStr ? ` ${pctStr}` : ""} (${app.mod.stat === "crystal" ? `피격 ${app.mod.value}회` : app.mod.stat === "mark" ? `${mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks ?? 1}중첩` : `${app.mod.turns}턴`}) 적용`,
                });
              }
            } else {
              effectNotes.push({
                kind: "blocked",
                text: `${mt.spec.name}: ${app.mod.label} 저항/실패 (성공률 ${Math.round(effPct)}%)`,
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
                  text: `${mt.spec.name}: ${app.mod.label}${pctStr ? ` ${pctStr}` : ""} (${app.mod.turns}턴) 획득`,
                });
              }
            }
            }
          }
        }
      }
    };

    // 4-C. Pre-damage modifiers FIRST (예: 윤건 2스 50% 이상 오라 -> 생명력 전환 39% -> 타격 시 오라 즉시 반응)
    const beforeMods = skill.appliedModifiers.filter((a) => a.mod.timing === "before_damage");
    if (beforeMods.length > 0) {
      applySingleModifierGroup(beforeMods);
    }

    // 4-D. 생명력 전환 (보호막·피해면역·무효화 무시, 효적·효저 무관 확정 적용 — 데미지 타격 직전 실행)
    if (skill.hpConversion) {
      const conv = skill.hpConversion;
      let canConvert = true;
      if (conv.requireAllyRoleAtStart) {
        const req = conv.requireAllyRoleAtStart;
        const cntKey = `start_role_${req.role}`;
        if ((caster.customCounters[cntKey] || 0) < req.minCount) {
          canConvert = false;
        }
      }
      if (canConvert && conv.consumeCounter) {
        const cc = conv.consumeCounter;
        const curStacks = caster.customCounters[cc.key] || 0;
        if (curStacks >= cc.count) {
          const nextStacks = curStacks - cc.count;
          caster.customCounters[cc.key] = nextStacks;
          caster.permanentMods = caster.permanentMods.filter((m) => m.groupKey !== cc.groupKey);
          if (nextStacks > 0) {
            ctx.addPermMod(caster, {
              key: cc.key,
              groupKey: cc.groupKey,
              label: `${cc.labelPrefix} (${nextStacks}중첩)`,
              kind: "buff",
              stat: cc.stat,
              value: nextStacks * cc.unitValue,
            });
          }
          effectNotes.push({
            kind: "buff",
            text: `${caster.spec.name}: [${cc.labelPrefix}] ${cc.count}개 소모 (잔여 ${nextStacks}개)`,
          });
        } else {
          canConvert = false;
          effectNotes.push({
            kind: "blocked",
            text: `${caster.spec.name}: [${cc.labelPrefix}] 부족 (${curStacks}/${cc.count})으로 생명력 전환 미발동`,
          });
        }
      }
      if (canConvert) {
        const convTargets = conv.targetOverride
          ? ctx.selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
          : targets;
        for (const ct of convTargets) {
          if (!ct.alive || ct.spec.side === caster.spec.side) continue;
          if (conv.requireTargetStat) {
            const hasReq =
              ct.fifoMods.some((m) => m.stat === conv.requireTargetStat) ||
              ct.permanentMods.some((m) => m.stat === conv.requireTargetStat);
            if (!hasReq) continue;
          }
          const convertedHp = Math.max(1, Math.floor(ct.maxHp * (conv.targetPct / 100)));
          if (ct.hp > convertedHp) {
            const prevHp = ct.hp;
            ct.hp = convertedHp;
                ctx.hpDropped(ct);
            effectNotes.push({
              kind: "survival",
              text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: HP ${prevHp.toLocaleString()} → ${ct.hp.toLocaleString()}`,
            });
          } else {
            effectNotes.push({
              kind: "survival",
              text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: 현재 HP(${ct.hp.toLocaleString()})가 목표(${convertedHp.toLocaleString()}) 이하로 유지`,
            });
          }
        }
      }
    }

    // 5. Enemy hits (진형 번호순 1 -> 5, 타수별 순차 처리) & dispels
    const perHitMods = skill.appliedModifiers.filter((a) => a.mod.timing === "per_hit");
    if (hasAttackPortion) {
      // 타수 루프가 바깥, 타겟(진형 번호 1->5) 루프가 안쪽 (방호·무효화·고통감내 순서 일치)
      const orderedEnemyTargets = targets
        .filter((t) => t.alive && t.spec.side !== caster.spec.side)
        .sort((a, b) => a.spec.slot - b.spec.slot);
      const wasAliveMap = new Map<string, boolean>();
      const prevDeathCountMap = new Map<string, number>();
      const targetTriggeredSuperiorityMap = new Map<string, boolean>();
      for (const target of orderedEnemyTargets) {
        hitTargets.push(target);
        wasAliveMap.set(target.spec.unitId, target.alive);
        prevDeathCountMap.set(target.spec.unitId, target.deathCount);
      }

      const painBatch = new Map<string, number>();
      const isSkillFixed = (skill.fixedDamagePerHit ?? 0) > 0 && skill.atkCoeffPerHit === 0 && skill.defCoeffPerHit === 0 && skill.casterMaxHpCoeffPerHit === 0 && skill.targetMaxHpCoeffPerHit === 0;

      for (let h = 0; h < skill.hits; h++) {
        for (const target of orderedEnemyTargets) {
          if (!target.alive) continue;
          const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
          const hitIsMiss = !isSingleTargetSkill && targetHadCamouflage;
          const defSnap = computeUnitCombatSnapshot(target);
          const hookCond = getPreHitConditionalMult(caster, target, skill, orderedEnemyTargets.length);
          const bonus = evalBonusDamage(caster, target, skill, h, ctx.units);

          let rawHitDmg = 0;
          let singleMiss = false;
          let baseBd: Omit<
            DamageBreakdown,
            "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "survivalTriggered"
          >;

          if (isSkillFixed) {
            rawHitDmg = Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale);
            // 고정 피해 = 빗나감 불가 (인게임 도움말)
            singleMiss = false;
            baseBd = {
              attackerName: caster.spec.name,
              defenderName: target.spec.name,
              atk: casterSnap.atk,
              def: defSnap.def,
              defIgnorePct: 100,
              atkCoeff: 0,
              hpCoeff: 0,
              critDamage: casterSnap.critDamage,
              resilience: defSnap.resilience,
              cbMult: 1,
              dmgUpMult: 1,
              vulnMult: 1,
              ampMult: 1,
              drMult: 1,
              hitTag: singleMiss ? "MISS" : "NORMAL",
              isPenetrate: hookCond.forcePenetrate,
              rawDamage: rawHitDmg,
            };
          } else {
            const single = computeSingleHitDamage({
              attacker: caster,
              defender: target,
              atkSnap: casterSnap,
              defSnap,
              rng: ctx.rng,
              atkCoeff: (skill.atkCoeffPerHit + hookCond.extraAtkCoeff + bonus.extraAtkCoeff) * powerScale,
                  onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                  onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
              defCoeff: (skill.defCoeffPerHit + bonus.extraDefCoeff) * powerScale,
              casterMaxHpCoeff: skill.casterMaxHpCoeffPerHit * powerScale,
              targetMaxHpCoeff: (skill.targetMaxHpCoeffPerHit + bonus.extraTargetMaxHpCoeff) * powerScale,
              targetMaxHpAtkCap: skill.targetMaxHpAtkCap,
              skillDefIgnorePct: skill.ignoreDefensePct + hookCond.extraIgnoreDefPct,
              condMult: hookCond.condMult,
              isPenetrate: hookCond.forcePenetrate,
              isGuaranteedCrit: skill.isGuaranteedCrit,
              isGuaranteedWeak: skill.isGuaranteedWeak,
              weakRolled: actionIsWeak,
              isExecution: skill.isExecution,
              isMiss: hitIsMiss,
              isBasicOrCounter: skill.slot === "basic" || reasonTag === "counter",
              aoeTargetCount: orderedEnemyTargets.length,
            });
            rawHitDmg = single.damage;
            singleMiss = single.isMiss;
            if (!single.isMiss) ctx.judgeCounterOnStrike(caster, target, reasonTag);
            if (single.isBlock) ctx.emitBlock(target, caster, reasonTag, hookCond.forcePenetrate);
            baseBd = single.breakdown;
          }

          if (singleMiss) {
            missedTargetIds.add(target.spec.unitId);
            const alreadySup = targetTriggeredSuperiorityMap.get(target.spec.unitId);
            if (!isSkillFixed && defSnap.hasSuperiority && casterSnap.atk < defSnap.atk && !alreadySup) {
              targetTriggeredSuperiorityMap.set(target.spec.unitId, true);
              const targetRef = target;
              ctx.hookRt.enqueuePostAction(() => {
                if (caster.alive && targetRef.alive) {
                  ctx.applySuperiorityGrants(caster, targetRef);
                }
              }, targetRef.spec.unitId, `${targetRef.spec.name} 우위 디버프 부여`);
              effectNotes.push({
                kind: "superiority",
                text: `[${target.spec.name} 우위 발동] ${caster.spec.name}(ATK ${casterSnap.atk.toLocaleString()}) < ${target.spec.name}(ATK ${defSnap.atk.toLocaleString()}) → 빗나감 확정 · 피해 -20% 추가 감소 · 버프해제/디버프 무효 · ${caster.spec.name}에게 방어력 감소 -36% & 빗나감 확률 증가 +60% (2턴)`,
              });
            } else if (!alreadySup && hitIsMiss) {
              targetTriggeredSuperiorityMap.set(target.spec.unitId, true);
              effectNotes.push({
                kind: "blocked",
                text: `[${target.spec.name} 위장 빗나감] 광역 타격 빗나감 (버프해제/디버프 미적용)`,
              });
            }
          } else {
            nonMissedTargetIds.add(target.spec.unitId);
          }

          const fullBreakdown = ctx.applyDamageToTargetWithSurvival(
            caster,
            target,
            rawHitDmg,
            hookCond.forcePenetrate,
            skill.executionSpec ? false : skill.isExecution,
            baseBd,
            isSkillFixed,
            painBatch
          );
          if (fullBreakdown) {
            breakdowns.push(fullBreakdown);
            if (fullBreakdown.finalHpLoss > 0 && caster.alive && casterSnap.lifestealPct > 0) {
              const lsHeal = Math.round((fullBreakdown.finalHpLoss * casterSnap.lifestealPct) / 100);
              if (lsHeal > 0) {
                ctx.applyHeal(caster, caster, lsHeal, "흡혈");
              }
            }
            if (fullBreakdown.survivalTriggered && fullBreakdown.survivalTriggered !== "사망") {
              effectNotes.push({
                kind: "survival",
                text: `${target.spec.name}: ${fullBreakdown.survivalTriggered} 발동`,
              });
            }
          }

          if (!singleMiss && target.alive && perHitMods.length > 0) {
            applySingleModifierGroup(
              perHitMods.filter((pm) => pm.side === "enemy"),
              [target]
            );
          }
        }
        // 해당 타수의 고통 감내 합산 피해 정산
        ctx.flushPainBatch(caster, painBatch);
      }

      // 혼란(confusion): 공격 시전 시 타격 횟수만큼 차감 (남아있는 동안 모든 타격에 적용)
      if (skill.hits > 0 && caster.fifoMods.some((m) => m.stat === "confusion")) {
        const keptConf: FifoModifier[] = [];
        for (const m of caster.fifoMods) {
          if (m.stat === "confusion") {
            m.value -= skill.hits;
            if (m.value > 0) keptConf.push(m);
          } else {
            keptConf.push(m);
          }
        }
        caster.fifoMods = keptConf;
      }

      for (const target of orderedEnemyTargets) {
        // 피격 횟수 카운트 (공격 액션 1회당 +1)
        target.customCounters["attack_actions_taken"] =
          (target.customCounters["attack_actions_taken"] || 0) + 1;
        // 적중(비빗나감)한 대상에게만 버프 해제 / 턴 감소 / 쿨타임 증가 적용
        const targetMissed =
          missedTargetIds.has(target.spec.unitId) && !nonMissedTargetIds.has(target.spec.unitId);
        if (target.alive && !targetMissed) {
          // 진탕(concussion): 2회 타격 이상 공격 적중 시 지속 턴 +1 (최초 적용 턴 초과 불가)
          if (skill.hits >= ctx.mp("진탕", "hit_count_1", 2)) {
            for (const m of target.fifoMods) {
              if (m.stat === "concussion") {
                m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + ctx.mp("진탕", "duration_turns_1", 1));
              }
            }
          }
          // 폭탄 폭파: 보유 폭탄 즉시 폭파 소모
          if (skill.detonateBombs) {
            const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
            if (bombs.length > 0) {
              target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
              for (const bm of bombs) {
                ctx.handleSpecialDebuffEnd(target, bm, "detonate");
              }
            }
          }
          // 즉사 턴 감소: 0 이하 내려가면 즉시 사망
          if (skill.reduceInstantDeathTurns) {
            const keptId: FifoModifier[] = [];
            let triggerDeath = false;
            for (const m of target.fifoMods) {
              if (m.stat === "instant_death") {
                m.turnsRemaining -= 1;
                if (m.turnsRemaining <= 0) {
                  triggerDeath = true;
                  continue;
                }
              }
              keptId.push(m);
            }
            target.fifoMods = keptId;
            if (triggerDeath && target.alive) {
              if (target.authorityAvailable) target.authorityAvailable = false;
              ctx.killUnitFromImmortalityLoss(target, "즉사 턴 감소로 즉시 사망", caster);
            }
          }
          if (skill.dispelEnemyBuffCount > 0) {
            const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
            totalDispelled += dCnt;
            if (dCnt > 0) {
              effectNotes.push({
                kind: "dispel",
                text: `${target.spec.name}: 버프 ${dCnt}개 해제`,
              });
            }
          }
          if (skill.reduceEnemyBuffTurns > 0) {
            const exp = ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
            effectNotes.push({
              kind: "dispel",
              text: `${target.spec.name}: 턴제 버프 ${skill.reduceEnemyBuffTurns}턴 감소 (만료 ${exp}개)`,
            });
          }
          if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
            ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
            effectNotes.push({
              kind: "cd",
              text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
            });
          }
        }

        // 처형 조건 충족 시 즉시 사망 (권능·불사·불굴·축복·보호막·면역 관통, 부활은 영멸 없을 시만 발동)
        if (skill.executionSpec && target.alive && !targetMissed) {
          const ex = skill.executionSpec;
          const execTargets: UnitState[] = [target];
          if (ex.expandToTargetRow) {
            for (const rowMate of ctx.getAliveSide(target.spec.side)) {
              if (rowMate.spec.unitId !== target.spec.unitId && rowMate.spec.row === target.spec.row) {
                execTargets.push(rowMate);
              }
            }
          }
          for (const et of execTargets) {
            if (!et.alive) continue;
            const prevEtDeath = prevDeathCountMap.get(et.spec.unitId) ?? et.deathCount;
            const hpLim = Math.floor(et.maxHp * (ex.hpPct / 100));
            const atkLim = Math.floor(casterSnap.atk * (ex.atkCapPct / 100));
            if (et.hp <= hpLim && et.hp <= atkLim) {
              const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
              effectNotes.push({
                kind: "survival",
                text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}`,
              });
              if (!et.alive || et.deathCount > prevEtDeath) {
                if (!killedTargets.some((k) => k.spec.unitId === et.spec.unitId)) {
                  killedTargets.push(et);
                }
              }
            }
          }
        }

        // 공격 대상(orderedEnemyTargets)으로 지정된 적이 사망·부활·불사·불굴 발동 시에만 처치(연속 발동) 인정 (링크·방호로 대신 죽은 비타겟은 제외)
        const prevDc = prevDeathCountMap.get(target.spec.unitId) ?? 0;
        if (
          (wasAliveMap.get(target.spec.unitId) && !target.alive) ||
          target.deathCount > prevDc
        ) {
          if (!killedTargets.some((k) => k.spec.unitId === target.spec.unitId)) {
            killedTargets.push(target);
          }
        }
      }
    }

    // 6. Apply compiled after-damage / self / ally modifiers (and non-enemy per_hit buffs)
    const afterMods = skill.appliedModifiers.filter(
      (a) =>
        !(skill.reviveOnKill && a.targetOverride === "dead_allies") &&
        ((a.mod.timing !== "before_damage" && a.mod.timing !== "per_hit") ||
          (a.mod.timing === "per_hit" && (!hasAttackPortion || a.side !== "enemy")))
    );
    if (afterMods.length > 0) {
      applySingleModifierGroup(afterMods);
    }

    const totalDmg = breakdowns.reduce((s, b) => s + b.finalHpLoss + b.shieldAbsorbed, 0);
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
      `${caster.spec.name} ${actionVerb}`,
      totalDmg > 0
        ? `${targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
        : `${targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
      caster,
      breakdowns,
      effectNotes
    );
    ctx.activeEffectNotes = prevEffectNotes;
    ctx.queue.activeStackQueue = prevStackQueue;
    endTransfer();
    ctx.activeCounterEligibleExtras = prevCounterExtras;
    ctx.activeHitTrack = prevHitTrack;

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
    onSkillResolvedHeroHook(ctx.hookRt, caster, skill, hitTargets, killedTargets, totalDispelled);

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
    while (exMacroEnd.length) exMacroEnd.shift()!();
    while (exSkillEnd.length) exSkillEnd.shift()!();
    ctx.queue.currentMacroEnd = prevMacroEnd;
    ctx.queue.currentSkillEnd = prevSkillEnd;

    // 반격 판정은 적중 순간 (judgeCounterOnStrike, 사용자 2026-12-07)
  };

  /**
   * 로그 구조 (사용자와 정함 2026-12-06): 자기 차례 = [턴 시작] → [행동] → [턴 종료].
   * 엄호·반격·협공·연속 발동·조건 발동·막기 반응 = [추가 행동: 종류] (턴 시작·종료 없음),
   * 그 안에서 찍히는 로그는 깊이만큼 '↳' 를 붙여 부모 아래로 들여 쓴다. 표시만, 동작은 같음
   */
  ctx.executeSkill = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reasonTag?: "chain" | "counter" | "passive" | "reaction",
    overrideLabel?: string,
    powerScale = 1.0,
    forcedSingleTarget?: UnitState
  ) => {
    if (reasonTag) ctx.queue.opRanAction = true;
    if (!reasonTag || !caster.alive) {
      ctx.executeSkillBody(caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
      return;
    }
    const kindName =
      reasonTag === "chain"
        ? "연속 발동"
        : reasonTag === "passive"
          ? "조건 발동"
          : reasonTag === "reaction"
            ? "막기 반응"
            : overrideLabel === "엄호" || overrideLabel === "협공" || overrideLabel === "반격"
              ? overrideLabel
              : "반격";
    // 피해 없는 패시브 효과(표식·버프 부여 등)는 행동이 아니므로 '패시브 효과' 로 표시
    const effectOnly = reasonTag === "passive" && skill.slot === "passive" && !(skill.hits > 0);
    ctx.pushLog(
      "declare",
      effectOnly ? `[패시브 효과] ${caster.spec.name}` : `[추가 행동: ${kindName}] ${caster.spec.name}`,
      `[${skill.name}] · 자기 차례 아님 (턴 시작·종료 없음)`,
      caster
    );
    ctx.logExtraDepth += 1;
    try {
      ctx.executeSkillBody(caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
    } finally {
      ctx.logExtraDepth -= 1;
    }
  };

  ctx.triggerFreeSkill = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reason: "chain" | "counter" | "passive" | "reaction",
    label: string,
    powerScale = 1.0,
    forcedTarget?: UnitState
  ) => {
    if (!caster.alive) return;
    ctx.executeSkill(caster, skill, reason, label, powerScale, forcedTarget);
  };
}
