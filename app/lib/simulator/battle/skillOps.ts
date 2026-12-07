// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 스킬 op(Micro-Ops) 를 실행 단계로 만들기
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import {
  clampPct,
  computeDotTick,
  computeHealValue,
  computeShieldValue,
  computeSingleHitDamage,
  computeStatusSuccessPct,
  computeUnitCombatSnapshot,
  isUnitCrowdControlled,
  rollTargetHitDecision,
} from "../formulas";
import { onPostActionInterruptHooks, onSkillResolvedHeroHook, getPreHitConditionalMult } from "../heroHooks";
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
import type { BattleContext, BattleQueueOp, HitTrack } from "./context";

export function installSkillOps(ctx: BattleContext): void {
  // 패시브 Enqueue 카운터 op (자신이 N회 적중당할 시 등). 스킬 실행 경로 두 곳(buildSkillMicroOps·executeSkill)이 같이 쓴다
  ctx.buildSkillMicroOps = (
    caster: UnitState,
    skill: CompiledSkillSpec,
    opts?: {
      reasonTag?: "chain" | "counter" | "passive" | "reaction";
      overrideLabel?: string;
      powerScale?: number;
      forcedSingleTarget?: UnitState;
      shouldSkip?: () => boolean;
      onAfterComplete?: () => void;
    }
  ): BattleQueueOp[] => {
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
    const baseTitle = `${caster.spec.name} ${actionVerb}`;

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
    interface TargetHitDecision {
      unitId: string;
      hit: boolean;
      missReason?: "camouflage" | "superiority" | "blind" | "confusion" | "miss_rate";
      superiorityDebuffEnqueued: boolean;
    }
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
          // '처치 시 사망한 대상을 부활' = 행동 정산 ② (처치 시), 같은 대상 칸의 버프(효과 저항·물리 공격력 증가 등)는 부활한 아군에게 (이브, 사용자 2026-12-06)
          ctx.hookRt.pushActionIrq(2, () => {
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

    if (skill.reviveHpRatio && skill.reviveHpRatio > 0) {
      const reviveRatio = skill.reviveHpRatio;
      microSpecs.push({
        suffix: "-부활",
        tag: "revive",
        runPart: (notes) => {
          const prevNotes = ctx.activeEffectNotes;
          ctx.activeEffectNotes = notes;
          const deadPool = r.targets.filter((t) => !t.alive);
          const count = skill.reviveMaxCount ?? 1;
          const revivedNames: string[] = [];
          const revivedTexts: string[] = [];
          for (const dead of deadPool.slice(0, count)) {
            const txt = ctx.reviveUnitBySkill(dead, { hpRatio: reviveRatio, immortalTurns: ctx.skillImmortalTurnsFor(skill, dead), authority: skill.reviveWithAuthority });
            if (skill.reviveCcImmuneTurns) ctx.giveReviveCcImmune(dead, caster, skill.reviveCcImmuneTurns);
            revivedNames.push(dead.spec.name);
            revivedTexts.push(txt);
            notes.push({ kind: "heal", text: txt });
          }
          ctx.activeEffectNotes = prevNotes;
          ctx.pushLog(
            kindLog,
            `${baseTitle} -부활`,
            revivedNames.length > 0 ? revivedTexts.join(" / ") : "부활 대상 없음",
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.healCoeff && skill.healCoeff > 0 && skill.healBasis) {
      const healCoeff = skill.healCoeff;
      const healBasis = skill.healBasis;
      microSpecs.push({
        suffix: "-회복",
        runPart: (notes) => {
          const prevNotes = ctx.activeEffectNotes;
          ctx.activeEffectNotes = notes;
          const healTargets =
            skill.targetKind.startsWith("ally_") || skill.targetKind === "all_allies" || skill.targetKind === "self"
              ? r.targets
              : ctx.getAliveSide(caster.spec.side);
          for (const ht of healTargets) {
            if (!ht.alive) continue;
            const htSnap = computeUnitCombatSnapshot(ht);
            const hVal = computeHealValue({
              casterSnap: r.casterSnap,
              casterMaxHp: caster.maxHp,
              targetMaxHp: ht.maxHp,
              targetSnap: htSnap,
              basis: healBasis,
              coeff: healCoeff,
            });
            ctx.applyHeal(caster, ht, hVal, skill.name);
          }
          ctx.activeEffectNotes = prevNotes;
          ctx.pushLog(
            kindLog,
            `${baseTitle} -회복`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${healTargets.map((t) => t.spec.name).join(", ")} 대상 회복`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.shieldCoeff && skill.shieldCoeff > 0 && skill.shieldBasis) {
      const shieldCoeff = skill.shieldCoeff;
      const shieldBasis = skill.shieldBasis;
      microSpecs.push({
        suffix: "-보호막",
        runPart: (notes) => {
          const prevNotes = ctx.activeEffectNotes;
          ctx.activeEffectNotes = notes;
          const shieldTargets =
            skill.targetKind === "all_allies" || skill.targetKind === "self" ? r.targets : [caster];
          for (const st of shieldTargets) {
            const stSnap = computeUnitCombatSnapshot(st);
            const val = computeShieldValue({
              casterSnap: r.casterSnap,
              targetSnap: stSnap,
              casterMaxHp: caster.maxHp,
              basis: shieldBasis,
              coeff: shieldCoeff,
            });
            ctx.applyShield(st, val, skill.shieldTurns ?? 2, caster.spec.unitId, `${skill.name} 보호막`);
          }
          ctx.activeEffectNotes = prevNotes;
          ctx.pushLog(
            kindLog,
            `${baseTitle} -보호막`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${shieldTargets.map((t) => t.spec.name).join(", ")} 대상 보호막`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.dispelAllyDebuffCount > 0) {
      microSpecs.push({
        suffix: "-디버프 해제",
        runPart: (notes) => {
          const prevNotes = ctx.activeEffectNotes;
          ctx.activeEffectNotes = notes;
          const allyTargets =
            skill.targetKind === "all_allies" || skill.targetKind === "self"
              ? r.targets
              : ctx.getAliveSide(caster.spec.side);
          for (const a of allyTargets) {
            if (!a.alive) continue;
            const dCnt = ctx.dispelAllyDebuffs(a, skill.dispelAllyDebuffCount);
            r.totalDispelled += dCnt;
            if (dCnt > 0) {
              notes.push({ kind: "dispel", text: `${a.spec.name}: 디버프 ${dCnt}개 해제` });
            }
            // 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리 (하연 하드코딩 삭제)
            if (dCnt > 0) allyDispelledByTarget.set(a.spec.unitId, (allyDispelledByTarget.get(a.spec.unitId) ?? 0) + dCnt);
          }
          ctx.activeEffectNotes = prevNotes;
          ctx.pushLog(
            kindLog,
            `${baseTitle} -디버프 해제`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${allyTargets.map((t) => t.spec.name).join(", ")} 대상 해제 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.reduceAllyCdSec > 0) {
      microSpecs.push({
        suffix: "-쿨타임 감소",
        runPart: (notes) => {
          const prevNotes = ctx.activeEffectNotes;
          ctx.activeEffectNotes = notes;
          const allyTargets = skill.reduceCdSelfOnly || skill.reduceCdExtra
            ? ctx.cdScopeTargets(caster, skill)
            : skill.targetKind === "all_allies" || skill.targetKind === "self"
            ? r.targets
            : ctx.getAliveSide(caster.spec.side);
          for (const a of allyTargets) {
            if (!a.alive) continue;
            ctx.reduceCooldowns(a, skill.reduceAllyCdSec);
          }
          ctx.activeEffectNotes = prevNotes;
          ctx.pushLog(
            kindLog,
            `${baseTitle} -쿨타임 감소`,
            `${allyTargets.map((t) => t.spec.name).join(", ")} 쿨타임 ${skill.reduceAllyCdSec}초 감소`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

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
          // '주 스킬 대상과 동일 열 적군' 효과 = 주 대상과 같은 열(주 대상 제외) (전엔 적 전체에 걸렸음)
          const main = r.targets.find((t) => t.spec.side !== caster.spec.side);
          modTargets = main ? ctx.getAliveSide(main.spec.side).filter((u) => u.spec.unitId !== main.spec.unitId && u.spec.row === main.spec.row) : [];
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
          const pctStr = app.mod.value > 0 && app.mod.value !== 1 ? `${app.mod.value}%` : "";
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
                    text: `${mt.spec.name}: ${app.mod.label}${pctStr ? ` ${pctStr}` : ""} (${app.mod.stat === "crystal" ? `피격 ${app.mod.value}회` : app.mod.stat === "mark" ? `${mt.fifoMods.find((x) => x.key === app.mod.key)?.stacks ?? 1}중첩` : `${app.mod.turns}턴`}) 적용`,
                  });
                }
              } else {
                notes.push({
                  kind: "blocked",
                  text: `${mt.spec.name}: ${app.mod.label} 저항/실패 (성공률 ${Math.round(effPct)}%)`,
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
                  text: `${mt.spec.name}: ${app.mod.label}${pctStr ? ` ${pctStr}` : ""} (${app.mod.turns}턴) 획득`,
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

    for (const app of beforeMods) {
      const modSuffix = `-${app.mod.label}`;
      microSpecs.push({
        suffix: modSuffix,
        tag: "mod",
        modLabel: app.mod.label,
        perDispelledBuff: Boolean(app.mod.perDispelledBuff),
        runPart: (notes) => {
          applyModifiersHelper([app], notes);
          ctx.pushLog(
            kindLog,
            `${baseTitle} ${modSuffix}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 ${app.mod.label} 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.extendEnemyDebuffTurns && skill.extendEnemyDebuffTurns > 0) {
      const extTurns = skill.extendEnemyDebuffTurns;
      microSpecs.push({
        suffix: "-턴제 디버프 증가",
        tag: "turn_extend",
        runPart: (notes) => {
          for (const target of r.orderedEnemyTargets) {
            if (!target.alive) continue;
            if (!checkHitTableForOp(target).hit) continue;
            let extendedCnt = 0;
            for (const m of target.fifoMods) {
              if (
                (m.kind === "debuff" || m.kind === "cc" || m.kind === "dot") &&
                m.turnsRemaining > 0 &&
                m.turnsRemaining < 99
              ) {
                // 디버프의 본래 턴을 넘을 수 없음 (효과 사전 '턴제 디버프 증가', 사용자 2026-12-06)
                const next = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + extTurns);
                if (next > m.turnsRemaining) {
                  m.turnsRemaining = next;
                  extendedCnt += 1;
                }
              }
            }
            if (extendedCnt > 0) {
              notes.push({
                kind: "debuff",
                text: `${target.spec.name}: 턴제 디버프 +${extTurns}턴 (${extendedCnt}개)`,
              });
            }
          }
          ctx.pushLog(
            kindLog,
            `${baseTitle} -턴제 디버프 증가`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${r.orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 연장할 턴제 디버프 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (skill.extendAllyBuffTurns && skill.extendAllyBuffTurns > 0) {
      // 아군 턴제 버프 증가 (하연 봉월문, 2026-12-06): 본래 턴 초과 불가 (감시표 turn_extend 와 같은 규칙)
      const extTurns = skill.extendAllyBuffTurns;
      microSpecs.push({
        suffix: "-턴제 버프 증가",
        tag: "turn_extend",
        runPart: (notes) => {
          const allies =
            skill.targetKind === "all_allies" || skill.targetKind === "self" ? r.targets : ctx.getAliveSide(caster.spec.side);
          for (const a of allies) {
            if (!a.alive) continue;
            let cnt = 0;
            for (const m of a.fifoMods) {
              if ((m.kind === "buff" || m.kind === "hot") && m.turnsRemaining > 0 && m.turnsRemaining < 99) {
                const next = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + extTurns);
                if (next > m.turnsRemaining) {
                  m.turnsRemaining = next;
                  cnt += 1;
                }
              }
            }
            if (cnt > 0) notes.push({ kind: "buff", text: `${a.spec.name}: 턴제 버프 +${extTurns}턴 (${cnt}개, 본래 턴까지)` });
          }
          ctx.pushLog(kindLog, `${baseTitle} -턴제 버프 증가`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "늘릴 턴제 버프 없음", caster, undefined, notes);
        },
      });
    }

    if (skill.awakeningDrain && skill.awakeningDrain.amount > 0) {
      // 적 각성 게이지 감소·강탈 (이브·루디, 2026-12-06). 적중한 적만, 강탈은 실제로 뺀 만큼 자신 게이지 증가
      const drain = skill.awakeningDrain;
      const effName = drain.steal ? "각성 게이지 강탈" : "각성 게이지 감소";
      microSpecs.push({
        suffix: `-${effName}`,
        runPart: (notes) => {
          // 자원(각성 게이지): 적중 순간 적재에 등록, 실행 때 증감 (사용자 2026-12-07). 강탈은 그때 실제로 뺀 만큼 시전자에게
          for (const target of r.orderedEnemyTargets) {
            if (!target.alive || !target.spec.awakeningSkill || target.awakeningUsed) continue;
            if (!checkHitTableForOp(target).hit) continue;
            ctx.queueEffectGaugeChange(target, -drain.amount, `${caster.spec.name} ${effName}`, drain.steal ? caster : undefined);
            notes.push({ kind: "debuff", text: `${target.spec.name}: ${effName} ${drain.amount} (적재)` });
          }
          ctx.pushLog(kindLog, `${baseTitle} -${effName}`, notes.length > 0 ? notes.map((n) => n.text).join(" / ") : "줄일 각성 게이지 없음", caster, undefined, notes);
        },
      });
    }

    if (hasHpConv) {
      microSpecs.push({
        suffix: "-생명력 전환",
        runPart: (notes) => {
          const conv = skill.hpConversion!;
          let canConvert = true;
          if (conv.requireAllyRoleAtStart) {
            const req = conv.requireAllyRoleAtStart;
            const cntKey = `start_role_${req.role}`;
            if ((caster.customCounters[cntKey] || 0) < req.minCount) canConvert = false;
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
              notes.push({
                kind: "buff",
                text: `${caster.spec.name}: [${cc.labelPrefix}] ${cc.count}개 소모 (잔여 ${nextStacks}개)`,
              });
            } else {
              canConvert = false;
              notes.push({
                kind: "blocked",
                text: `${caster.spec.name}: [${cc.labelPrefix}] 부족 (${curStacks}/${cc.count})으로 생명력 전환 미발동`,
              });
            }
          }
          if (canConvert) {
            const convTargets = conv.targetOverride
              ? ctx.selectTargets(caster, conv.targetOverride, conv.targetCount ?? 1)
              : r.targets;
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
                notes.push({
                  kind: "survival",
                  text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: HP ${prevHp.toLocaleString()} → ${ct.hp.toLocaleString()}`,
                });
              } else {
                notes.push({
                  kind: "survival",
                  text: `[생명력 전환 ${conv.targetPct}%] ${ct.spec.name}: 현재 HP(${ct.hp.toLocaleString()})가 목표(${convertedHp.toLocaleString()}) 이하로 유지`,
                });
              }
            }
          }
          ctx.pushLog(
            kindLog,
            `${baseTitle} -생명력 전환`,
            `생명력 전환 ${conv.targetPct}% 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    const pushEnemyDispelOp = () => {
      if (hasEnemyDispel) {
        microSpecs.push({
          suffix: "-버프 해제",
          runPart: (notes) => {
            runDispelForEnemies(notes);
            ctx.pushLog(
              kindLog,
              `${baseTitle} -버프 해제`,
              notes.length > 0
                ? notes.map((n) => n.text).join(" / ")
                : `${r.orderedEnemyTargets.map((t) => t.spec.name).join(", ")} 대상 해제 없음`,
              caster,
              undefined,
              notes
            );
          },
        });
      }
    };

    if (skill.dispelBeforeDamage !== false) {
      pushEnemyDispelOp();
    }

    if (hasAttackPortion) {
      microSpecs.push({
        suffix: "-데미지",
        runPart: (notes) => {
          const breakdowns: DamageBreakdown[] = [];
          const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
          const prevNotes = ctx.activeEffectNotes;
          const prevStack = ctx.queue.activeStackQueue;
          const prevExtras = ctx.activeCounterEligibleExtras;
          const prevHitTrack = ctx.activeHitTrack;
          ctx.activeEffectNotes = notes;
          ctx.queue.activeStackQueue = stackQueue;
          const endTransfer = ctx.beginTransferDefer(caster);
          ctx.activeCounterEligibleExtras = counterEligibleExtras;
          ctx.activeHitTrack = hitTrack;

          const painBatch = new Map<string, number>();
          const isSkillFixed =
            (skill.fixedDamagePerHit ?? 0) > 0 &&
            skill.atkCoeffPerHit === 0 &&
            skill.defCoeffPerHit === 0 &&
            skill.casterMaxHpCoeffPerHit === 0 &&
            skill.targetMaxHpCoeffPerHit === 0;

          for (let h = 0; h < skill.hits; h++) {
            for (const target of r.orderedEnemyTargets) {
              if (!target.alive) continue;
              const hitDecision = hitTable.byTarget.get(target.spec.unitId);
              const targetHadCamouflage = target.fifoMods.some((m) => m.stat === "camouflage");
              const hitIsMiss = targetHadCamouflage || (hitDecision ? !hitDecision.hit : false);
              const defSnap = computeUnitCombatSnapshot(target);
              const hookCond = getPreHitConditionalMult(caster, target, skill, r.orderedEnemyTargets.length);
              const bonus = evalBonusDamage(caster, target, skill, h, ctx.units);

              let rawHitDmg = 0;
              let singleMiss = hitIsMiss;
              let baseBd: Omit<DamageBreakdown, "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "survivalTriggered">;

              if (isSkillFixed) {
                singleMiss = false; // 고정 피해 = 빗나감 불가 (인게임 도움말)
                rawHitDmg = Math.max(0, Math.floor((skill.fixedDamagePerHit ?? 0) * powerScale));
                baseBd = {
                  attackerName: caster.spec.name,
                  defenderName: target.spec.name,
                  atk: r.casterSnap.atk,
                  def: defSnap.def,
                  defIgnorePct: 100,
                  atkCoeff: 0,
                  hpCoeff: 0,
                  defMult: 1,
                  critDamage: r.casterSnap.critDamage,
                  resilience: defSnap.resilience,
                  cbMult: 1,
                  weakMult: 1,
                  missMult: singleMiss ? 0.8 : 1,
                  blockMult: 1,
                  condMult: 1,
                  hitMult: singleMiss ? 0.8 : 1,
                  totalMult: singleMiss ? 0.8 : 1,
                  dmgUpMult: 1,
                  vulnMult: 1,
                  ampMult: 1,
                  drMult: 1,
                  hitTag: singleMiss ? "MISS" : "NORMAL",
                  isPenetrate: hookCond.forcePenetrate,
                  rawDamage: rawHitDmg,
                };
                if (singleMiss) rawHitDmg = Math.floor(rawHitDmg * 0.8);
              } else {
                const single = computeSingleHitDamage({
                  attacker: caster,
                  defender: target,
                  atkSnap: r.casterSnap,
                  defSnap,
                  rng: ctx.rng,
                  atkCoeff: (skill.atkCoeffPerHit + hookCond.extraAtkCoeff + bonus.extraAtkCoeff) * powerScale,
                  onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                  onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
                  defCoeff: (skill.defCoeffPerHit + bonus.extraDefCoeff) * powerScale,
                  targetDefCoeff: (skill.targetDefCoeffPerHit ?? 0) * powerScale,
                  casterMaxHpCoeff: skill.casterMaxHpCoeffPerHit * powerScale,
                  targetMaxHpCoeff: (skill.targetMaxHpCoeffPerHit + bonus.extraTargetMaxHpCoeff) * powerScale,
                  targetMaxHpAtkCap: skill.targetMaxHpAtkCap,
                  skillDefIgnorePct: skill.ignoreDefensePct + hookCond.extraIgnoreDefPct,
                  condMult: hookCond.condMult,
                  isPenetrate: hookCond.forcePenetrate,
                  isGuaranteedCrit: skill.isGuaranteedCrit,
                  isGuaranteedWeak: skill.isGuaranteedWeak,
                  weakRolled: r.actionIsWeak,
                  isExecution: skill.isExecution,
                  isMiss: hitIsMiss,
                  precomputedMiss: hitIsMiss,
                  isBasicOrCounter: skill.slot === "basic" || reasonTag === "counter",
                  aoeTargetCount: r.orderedEnemyTargets.length,
                });
                rawHitDmg = single.damage;
                singleMiss = single.isMiss;
                if (!single.isMiss) ctx.judgeCounterOnStrike(caster, target, reasonTag);
                if (single.isBlock) ctx.emitBlock(target, caster, reasonTag, hookCond.forcePenetrate);
                baseBd = single.breakdown;
              }

              if (singleMiss) {
                if (
                  !isSkillFixed &&
                  defSnap.hasSuperiority &&
                  r.casterSnap.atk < defSnap.atk &&
                  !hitDecision?.superiorityDebuffEnqueued
                ) {
                  if (hitDecision) hitDecision.superiorityDebuffEnqueued = true;
                  const targetRef = target;
                  ctx.hookRt.enqueuePostAction(() => {
                    if (caster.alive && targetRef.alive) {
                      ctx.applySuperiorityGrants(caster, targetRef);
                    }
                  }, targetRef.spec.unitId, `${targetRef.spec.name} 우위 디버프 부여`);
                }
              } else if (hitDecision) {
                hitDecision.hit = true;
                hitTable.anyDamageHit = true;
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
                if (fullBreakdown.finalHpLoss > 0 && caster.alive && r.casterSnap.lifestealPct > 0) {
                  const lsHeal = Math.round((fullBreakdown.finalHpLoss * r.casterSnap.lifestealPct) / 100);
                  if (lsHeal > 0) {
                    ctx.applyHeal(caster, caster, lsHeal, "흡혈");
                  }
                }
                // 조건 대상에게 준 피해량의 N% 만큼 모든 아군 회복 (팔라누스 '[표식] 1중첩 이상일 경우 피해량의 17%')
                const dha = skill.damageHealAllies;
                const dealt = fullBreakdown.finalHpLoss + (fullBreakdown.shieldAbsorbed ?? 0);
                if (dha && dealt > 0 && caster.alive && (!dha.req || unitHasStatus(target, dha.req.name, dha.req.minStacks ?? 1))) {
                  const amt = Math.floor((dealt * dha.pct) / 100);
                  if (amt > 0) for (const a of ctx.units.filter((x) => x.alive && x.spec.side === caster.spec.side)) ctx.applyHeal(caster, a, amt, "피해량 비례 회복");
                }
                if (fullBreakdown.survivalTriggered && fullBreakdown.survivalTriggered !== "사망") {
                  notes.push({
                    kind: "survival",
                    text: `${target.spec.name}: ${fullBreakdown.survivalTriggered} 발동`,
                  });
                }
                if (target.alive && !singleMiss && skill.microOps) {
                  const dmgPerHitSubs = skill.microOps
                    .filter((mo) => mo.opKind === "damage" && mo.payload?.perHitOps?.length)
                    .flatMap((mo) => mo.payload?.perHitOps ?? []);
                  for (const sub of dmgPerHitSubs) {
                    const cleanSubName = (sub.payload?.effectName || sub.name).replace(/^-/, "").trim();
                    const matchedApp = skill.appliedModifiers.find((a) => a.mod.label === cleanSubName);
                    if (matchedApp) {
                      const subApp = {
                        ...matchedApp,
                        mod: {
                          ...matchedApp.mod,
                          baseChance: sub.chancePct ?? matchedApp.mod.baseChance,
                          turns: sub.payload?.durationValue ?? matchedApp.mod.turns,
                        },
                      };
                      applyModifiersHelper([subApp], notes, [target]);
                    }
                  }
                }
              }

              if (
                !singleMiss &&
                target.alive &&
                perHitMods.length > 0 &&
                !targetHadCamouflage
              ) {
                applyModifiersHelper(
                  perHitMods.filter((a) => a.side === "enemy"),
                  notes,
                  [target]
                );
              }
            }
          }

          for (const target of r.orderedEnemyTargets) {
            target.customCounters["attack_actions_taken"] =
              (target.customCounters["attack_actions_taken"] || 0) + 1;
            if (skill.executionSpec && target.alive && checkHitTableForOp(target).hit) {
              const ex = skill.executionSpec;
              const execTargets: UnitState[] = [target];
              // 같은 열 피해(Mac2)가 있으면 같은 열 처형은 그 피해 뒤(Mac2 끝)에서 (파이 2초월 '처형 대상 동일 열 확장', 사용자 2026-12-06)
              if (ex.expandToTargetRow && !skill.rowSplash) {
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
                const atkLim = Math.floor(r.casterSnap.atk * (ex.atkCapPct / 100));
                if (et.hp <= hpLim && et.hp <= atkLim) {
                  const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
                  notes.push({
                    kind: "survival",
                    text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}`,
                  });
                  if (!et.alive || et.deathCount > prevEtDeath) {
                    if (!killedTargets.some((k) => k.spec.unitId === et.spec.unitId)) killedTargets.push(et);
                  }
                }
              }
            }
            const prevDc = prevDeathCountMap.get(target.spec.unitId) ?? 0;
            if (
              (wasAliveMap.get(target.spec.unitId) && !target.alive) ||
              target.deathCount > prevDc
            ) {
              if (!killedTargets.some((k) => k.spec.unitId === target.spec.unitId)) killedTargets.push(target);
            }
          }

          const totalDmg = breakdowns.reduce((s, b) => s + b.finalHpLoss + b.shieldAbsorbed, 0);
          ctx.pushLog(
            kindLog,
            `${baseTitle} -데미지`,
            totalDmg > 0
              ? `${r.targets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`
              : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 발동`,
            caster,
            breakdowns,
            notes
          );

          ctx.activeEffectNotes = prevNotes;
          ctx.queue.activeStackQueue = prevStack;
          endTransfer();
          ctx.activeCounterEligibleExtras = prevExtras;
          ctx.activeHitTrack = prevHitTrack;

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
        },
      });
    }

    if (skill.dispelBeforeDamage === false) {
      pushEnemyDispelOp();
    }

    // 주 대상과 같은 열 적군 피해 (Mac2): DB 의 두 번째 피해 op 가 이 '-데미지' 를 가져가 macro_2 안 원문 순서(홍염 → 피해)로 실행
    const splash = skill.rowSplash;
    if (hasAttackPortion && splash && r.isSingleTargetSkill) {
      microSpecs.push({
        suffix: "-데미지",
        runPart: (notes) => {
          const main = r.orderedEnemyTargets[0];
          if (!main) return;
          const rowTargets = ctx.getAliveSide(main.spec.side).filter((u) => u.spec.unitId !== main.spec.unitId && u.spec.row === main.spec.row);
          if (rowTargets.length === 0) return;
          const breakdowns: DamageBreakdown[] = [];
          const stackQueue: Array<{ unit: UnitState; run: () => void }> = [];
          const prevNotes = ctx.activeEffectNotes;
          const prevStack = ctx.queue.activeStackQueue;
          ctx.activeEffectNotes = notes;
          ctx.queue.activeStackQueue = stackQueue;
          const endTransfer = ctx.beginTransferDefer(caster);
          const casterSnap = computeUnitCombatSnapshot(caster);
          const splashSkill: CompiledSkillSpec = { ...skill, mainMacroId: splash.macroGroupId };
          const wasAlive = new Map(rowTargets.map((t) => [t.spec.unitId, t.alive] as const));
          const prevDc = new Map(rowTargets.map((t) => [t.spec.unitId, t.deathCount] as const));
          for (let h = 0; h < splash.hits; h++) {
            for (const target of rowTargets) {
              if (!target.alive) continue;
              const miss = target.fifoMods.some((m) => m.stat === "camouflage");
              const defSnap = computeUnitCombatSnapshot(target);
              const bonus = evalBonusDamage(caster, target, splashSkill, h, ctx.units);
              const single = computeSingleHitDamage({
                attacker: caster,
                defender: target,
                atkSnap: casterSnap,
                defSnap,
                rng: ctx.rng,
                atkCoeff: (splash.atkCoeff + bonus.extraAtkCoeff) * powerScale,
                onCritAtkCoeff: bonus.onCritAtkCoeff * powerScale,
                onWeakAtkCoeff: bonus.onWeakAtkCoeff * powerScale,
                defCoeff: bonus.extraDefCoeff * powerScale,
                casterMaxHpCoeff: splash.casterMaxHpCoeff * powerScale,
                targetMaxHpCoeff: (splash.targetMaxHpCoeff + bonus.extraTargetMaxHpCoeff) * powerScale,
                targetMaxHpAtkCap: splash.targetMaxHpAtkCap,
                skillDefIgnorePct: skill.ignoreDefensePct,
                isPenetrate: splash.piercing,
                isMiss: miss,
                precomputedMiss: miss,
                aoeTargetCount: rowTargets.length,
              });
              if (!single.isMiss) ctx.judgeCounterOnStrike(caster, target, reasonTag);
              if (single.isBlock) ctx.emitBlock(target, caster, reasonTag, splash.piercing);
              const bd = ctx.applyDamageToTargetWithSurvival(caster, target, single.damage, splash.piercing, false, single.breakdown, false);
              if (bd) {
                breakdowns.push(bd);
                if (!hitTargets.includes(target)) hitTargets.push(target);
                if (bd.survivalTriggered && bd.survivalTriggered !== "사망") notes.push({ kind: "survival", text: `${target.spec.name}: ${bd.survivalTriggered} 발동` });
              }
            }
          }
          // 같은 열 처형 (파이 2초월 '처형 대상 동일 열 전체로 확장' = Mac2 끝 처형)
          const ex = skill.executionSpec;
          if (ex?.expandToTargetRow) {
            const atkLim = Math.floor(casterSnap.atk * (ex.atkCapPct / 100));
            for (const et of rowTargets) {
              if (!et.alive) continue;
              const hpLim = Math.floor(et.maxHp * (ex.hpPct / 100));
              if (et.hp <= hpLim && et.hp <= atkLim) {
                const exRes = ctx.applyDirectSingleHpDamage(caster, et, et.hp + 999999, true, true);
                notes.push({ kind: "survival", text: `[즉시 처형] ${et.spec.name}: 잔여 HP ≤ ${ex.hpPct}% & ≤ 시전자 공 ${ex.atkCapPct}% → ${exRes.survivalTriggered || "처형 사망"}` });
              }
            }
          }
          for (const t of rowTargets) {
            if ((wasAlive.get(t.spec.unitId) && !t.alive) || t.deathCount > (prevDc.get(t.spec.unitId) ?? 0)) {
              if (!killedTargets.some((k) => k.spec.unitId === t.spec.unitId)) killedTargets.push(t);
              splashKilled.add(t.spec.unitId);
            }
          }
          const totalDmg = breakdowns.reduce((sum, b) => sum + b.finalHpLoss + b.shieldAbsorbed, 0);
          ctx.pushLog(
            "skill",
            `${baseTitle} -데미지 (같은 열)`,
            `${rowTargets.map((t) => t.spec.name).join(", ")}에게 총 ${totalDmg.toLocaleString()} 피해`,
            caster,
            breakdowns,
            notes
          );
          ctx.activeEffectNotes = prevNotes;
          ctx.queue.activeStackQueue = prevStack;
          endTransfer();
          stackQueue.sort((a, b) => {
            const sa = computeUnitCombatSnapshot(a.unit).speed;
            const sb = computeUnitCombatSnapshot(b.unit).speed;
            if (sb !== sa) return sb - sa;
            if (a.unit.spec.slot !== b.unit.spec.slot) return a.unit.spec.slot - b.unit.spec.slot;
            return ctx.sideOrder.indexOf(a.unit.spec.side) - ctx.sideOrder.indexOf(b.unit.spec.side);
          });
          for (const item of stackQueue) item.run();
        },
      });
    }

    const hasEnemyStatusUtil =
      skill.increaseEnemyCdSec > 0 ||
      skill.detonateBombs ||
      skill.reduceInstantDeathTurns ||
      (!hasAttackPortion && (skill.dispelEnemyBuffCount > 0 || skill.reduceEnemyBuffTurns > 0));

    if (hasEnemyStatusUtil) {
      const utilLabel =
        skill.increaseEnemyCdSec > 0
          ? "-쿨타임 증가"
          : skill.detonateBombs
          ? "-폭탄 폭파"
          : skill.reduceInstantDeathTurns
          ? "-즉사 턴 감소"
          : "-버프 해제";
      microSpecs.push({
        suffix: utilLabel,
        runPart: (notes) => {
          for (const target of r.orderedEnemyTargets) {
            if (target.alive && checkHitTableForOp(target).hit) {
              if (skill.detonateBombs) {
                const bombs = target.fifoMods.filter((m) => m.stat === "bomb");
                if (bombs.length > 0) {
                  target.fifoMods = target.fifoMods.filter((m) => m.stat !== "bomb");
                  for (const bm of bombs) ctx.handleSpecialDebuffEnd(target, bm, "detonate");
                }
              }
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
              if (!hasAttackPortion) {
                if (skill.dispelEnemyBuffCount > 0) {
                  const dCnt = ctx.dispelEnemyBuffs(target, skill.dispelEnemyBuffCount, caster);
                  r.totalDispelled += dCnt;
                  if (dCnt > 0) dispelledByTarget.set(target.spec.unitId, (dispelledByTarget.get(target.spec.unitId) || 0) + dCnt);
                }
                if (skill.reduceEnemyBuffTurns > 0) {
                  ctx.reduceEnemyBuffTurns(target, skill.reduceEnemyBuffTurns, caster);
                }
              }
              if (skill.increaseEnemyCdSec > 0 && ctx.cdUpOk(caster, target, skill)) {
                ctx.increaseCooldowns(target, skill.increaseEnemyCdSec);
                notes.push({
                  kind: "cd",
                  text: `${target.spec.name}: 스킬 쿨타임 +${skill.increaseEnemyCdSec}초`,
                });
              }
            }
          }
          ctx.pushLog(
            kindLog,
            `${baseTitle} ${utilLabel}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${r.targets.map((t) => t.spec.name).join(", ")} 대상 처리`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    // 출혈 폭발 (비담): 대상 출혈 최대 N개를 터뜨려 (틱 피해 × 남은 턴) 합 × 배율, 출혈 소모. 공식은 추정(사용자 2026-12-05, 실측 전)
    if (skill.bleedExplode && hasAttackPortion) {
      const be = skill.bleedExplode;
      microSpecs.push({
        suffix: "-출혈 폭발",
        runPart: (notes) => {
          for (const target of r.orderedEnemyTargets) {
            if (!target.alive) continue;
            const bleeds = target.fifoMods.filter((m) => m.stat === "bleed" || m.stat === "split_bleed");
            if (bleeds.length === 0) continue;
            const use = bleeds.slice(0, be.max);
            const aSnap = computeUnitCombatSnapshot(target);
            let sum = 0;
            for (const mod of use) {
              const src = ctx.units.find((u) => u.spec.unitId === mod.sourceUnitId) ?? caster;
              const cSnap = ctx.statusSrcSnap(src);
              const tick = computeDotTick({
                casterSnapAtk: cSnap.atk,
                casterMaxHp: src.maxHp,
                casterDefIgnorePct: cSnap.defIgnorePct,
                casterDmgUpPct: cSnap.dmgUpPct,
                target,
                targetSnap: aSnap,
                dotBasis: mod.dotBasis ?? "atk_pct",
                coeff: (mod.value * Math.max(1, mod.stacks)) / 100,
                attackType: mod.dotAttackType ?? src.spec.attackType,
                dotStat: mod.stat,
                bleedCount: bleeds.length,
              });
              sum += Math.floor(tick * (mod.dotDmgMult ?? 1)) * Math.max(1, mod.turnsRemaining);
            }
            target.fifoMods = target.fifoMods.filter((m) => !use.includes(m));
            const dmg = Math.floor(sum * (be.pct / 100));
            notes.push({ kind: "debuff", text: `${target.spec.name}: 출혈 ${use.length}개 폭발 ${dmg.toLocaleString()} (추정 공식)` });
            ctx.applyDirectSingleHpDamage(caster, target, dmg, true, false);
          }
          if (notes.length) ctx.pushLog(kindLog, `${baseTitle} -출혈 폭발`, `출혈 폭발 ${be.pct}% [최대 ${be.max}개] (추정 공식)`, caster, undefined, notes);
        },
      });
    }

    for (const app of afterMods) {
      const modSuffix = `-${app.mod.label}`;
      microSpecs.push({
        suffix: modSuffix,
        tag: "mod",
        modLabel: app.mod.label,
        perDispelledBuff: Boolean(app.mod.perDispelledBuff),
        runPart: (notes) => {
          if (skill.hits >= 2) {
            for (const target of r.orderedEnemyTargets) {
              if (target.alive && checkHitTableForOp(target).hit) {
                for (const m of target.fifoMods) {
                  if (m.stat === "concussion") {
                    m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + 1);
                  }
                }
              }
            }
          }
          applyModifiersHelper([app], notes);
          ctx.pushLog(
            kindLog,
            `${baseTitle} ${modSuffix}`,
            notes.length > 0
              ? notes.map((n) => n.text).join(" / ")
              : `${r.targets.map((t) => t.spec.name).join(", ")} ${app.mod.label} 적용 없음`,
            caster,
            undefined,
            notes
          );
        },
      });
    }

    if (microSpecs.length === 0) {
      microSpecs.push({
        suffix: "-발동",
        runPart: (notes) => {
          ctx.pushLog(kindLog, `${baseTitle} -발동`, `${caster.spec.name} 발동`, caster, undefined, notes);
        },
      });
    }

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
        const cleanName = op.name.replace(/^-/, "").trim();
        for (let i = 0; i < microSpecs.length; i++) {
          if (usedIdx.has(i)) continue;
          const ms = microSpecs[i];
          if (op.opKind === "damage" && ms.suffix === "-데미지") {
            usedIdx.add(i);
            return ms;
          }
          if ((op.opKind === "buff_dispel" || op.opKind === "turn_reduce") && ms.suffix === "-버프 해제") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "turn_extend" && ms.tag === "turn_extend") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "revive" && ms.suffix === "-부활") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "heal" && ms.suffix === "-회복") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "shield" && ms.suffix === "-보호막") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "debuff_dispel" && ms.suffix === "-디버프 해제") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "hp_conversion" && ms.suffix === "-생명력 전환") {
            usedIdx.add(i);
            return ms;
          }
          if (op.opKind === "cd_shift" && (ms.suffix === "-쿨타임 감소" || ms.suffix === "-쿨타임 증가")) {
            usedIdx.add(i);
            return ms;
          }
          if (
            ms.modLabel &&
            (ms.modLabel === cleanName || ms.suffix === op.name || ms.suffix === `-${cleanName}`)
          ) {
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
        for (const item of grp.items) {
          item.spec.runPart([]);
          for (const intr of item.interrupts) {
            const needDispel =
              intr.spec.perDispelledBuff || intr.op.condition.includes("해제한 버프");
            if (needDispel && r.totalDispelled <= 0) continue;
            ctx.queue.pushInterruptOp(
              () => {
                if (!caster.alive) return;
                intr.spec.runPart([]);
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
            while (macroEndQ.length) macroEndQ.shift()!(); // 실행 중 더해진 것(권능 후속 → 권능 발동 시 묶음)도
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
