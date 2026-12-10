// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 피해·방호·링크·고통 분담·생존 판정
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeSingleHitDamage, computeUnitCombatSnapshot } from "../formulas";
import { onSurvivalTriggeredHeroHook } from "../heroHooks";
import { BattleEffectNote, DamageBreakdown, UnitState } from "../simTypes";
import { modSeq } from "./unitState";
import type { BattleContext, TransferFn, TransferTally } from "./context";

export function installDamage(ctx: BattleContext): void {
  ctx.triggerOnDirectDamageReceived = (
    attacker: UnitState | null,
    receiver: UnitState,
    /** 실제 깎인 HP (보호막 흡수분 제외: 보호막에 막힌 피해는 빙극 회복 안 됨, 사용자 2026-12-09) */
    directDmgDealt: number,
    isDirectTarget: boolean
  ) => {
    if (!receiver.alive) return;

    // 1. 수정 결정 카운트 감소: 자신이 직접 대상일 때만 감소 (방호·링크 전이 피해는 제외)
    if (isDirectTarget && receiver.fifoMods.some((m) => m.stat === "crystal")) {
      ctx.decrementCrystalCounters(receiver, 1);
      if (!receiver.alive) return;
    }
    if (isDirectTarget && receiver.fifoMods.some((m) => m.stat === "debt")) ctx.decrementDebtCounters(receiver);
    // '[피격 N회]' 지속 효과(감쇄 등, 사용자 2026-12-08): 직접 피격마다 1 감소, 0 이면 사라짐
    if (isDirectTarget && receiver.fifoMods.some((m) => m.countBasis === "hit")) {
      for (const m of receiver.fifoMods) if (m.countBasis === "hit" && m.countLeft !== undefined) m.countLeft -= 1;
      receiver.fifoMods = receiver.fifoMods.filter((m) => !(m.countBasis === "hit" && (m.countLeft ?? 1) <= 0));
    }

    // 2. 오라 (피격당할 시 시전자 공격력 15% 고정 피해 — 직접·방호·링크 모두 발동)
    const auraMods = receiver.fifoMods.filter((m) => m.stat === "aura");
    for (const am of auraMods) {
      if (!receiver.alive) break;
      const auraCaster = ctx.units.find((u) => u.spec.unitId === am.sourceUnitId) ?? attacker;
      if (!auraCaster) continue;
      const cSnap = computeUnitCombatSnapshot(auraCaster);
      const auraDmg = Math.max(0, Math.floor(cSnap.atk * ((am.auraFixedAtkPct ?? ctx.mp("오라", "percentage_1", 15)) / 100)));
      if (auraDmg > 0) {
        const res = ctx.applyDirectSingleHpDamage(auraCaster, receiver, auraDmg, true, false, true); // 오라 = 고정 피해 (축복 무시)
        ctx.activeEffectNotes?.push({
          kind: "debuff",
          text: `[오라 고정 피해] ${receiver.spec.name}: ${auraDmg.toLocaleString()} (받은 피해 ${res.received.toLocaleString()})`,
        });
      }
    }

    // 3. 감전 (피격당할 시 시전자 공격력 40% 추가 피해 — 직접·방호·링크 모두 발동)
    const shockMods = receiver.fifoMods.filter((m) => m.stat === "shock");
    for (const sm of shockMods) {
      if (!receiver.alive) break;
      const shockCaster = ctx.units.find((u) => u.spec.unitId === sm.sourceUnitId) ?? attacker;
      if (!shockCaster) continue;
      const hitRes = computeSingleHitDamage({
        attacker: shockCaster,
        defender: receiver,
        atkSnap: computeUnitCombatSnapshot(shockCaster),
        defSnap: computeUnitCombatSnapshot(receiver),
        rng: ctx.rng,
        atkCoeff: ctx.mp("감전", "percentage_1", 40) / 100,
        isMiss: false,
      });
      if (hitRes.damage > 0) {
        const res = ctx.applyDirectSingleHpDamage(shockCaster, receiver, hitRes.damage, false, false);
        ctx.activeEffectNotes?.push({
          kind: "debuff",
          text: `[감전 추가 피해] ${receiver.spec.name}: ${hitRes.damage.toLocaleString()} (받은 피해 ${res.received.toLocaleString()})`,
        });
      }
    }

    // 4. 빙극 / 빙결 (적의 공격에 적중당할 시 해제 + 피해 — 직접·방호·링크 모두 발동)
    const glacialMod = receiver.fifoMods.find((m) => m.stat === "glacial_freeze");
    if (glacialMod && receiver.alive) {
      receiver.fifoMods = receiver.fifoMods.filter((m) => m.uid !== glacialMod.uid);
      if (attacker && attacker.alive && directDmgDealt > 0) {
        ctx.applyHeal(attacker, attacker, Math.floor((directDmgDealt * ctx.mp("빙극", "percentage_1", 100)) / 100), "빙극 회복");
      }
      const fCaster = ctx.units.find((u) => u.spec.unitId === glacialMod.sourceUnitId) ?? attacker;
      const fcSnap = fCaster ? ctx.statusSrcSnap(fCaster) : null;
      const rSnap = computeUnitCombatSnapshot(receiver);
      const rawGlacial = Math.floor(receiver.maxHp * (ctx.mp("빙극", "percentage_2", 60) / 100) * (467 / (rSnap.def * 0.6 + 467)));
      const capGlacial = fcSnap ? Math.floor(fcSnap.atk * 4.0) : rawGlacial;
      const gDmg = Math.max(0, Math.min(rawGlacial, capGlacial));
      if (gDmg > 0) {
        const res = ctx.applyDirectSingleHpDamage(fCaster, receiver, gDmg, false, false);
        ctx.activeEffectNotes?.push({
          kind: "debuff",
          text: `[빙극 해제 피해] ${receiver.spec.name}: ${gDmg.toLocaleString()} (받은 피해 ${res.received.toLocaleString()})`,
        });
        if (res.survivalTriggered === "권능") ctx.activeEffectNotes?.push({ kind: "survival", text: `${receiver.spec.name}: 권능 발동` });
      }
    }

    // 5. 마력 역류 (피격 시 하나마다 최대 생명력 12%(6초월 15%), 하나마다 시전자 공격력 90% 상한, 시전자 사망 시 장비·펫·진형 스탯)
    const backflows = receiver.fifoMods.filter((m) => m.stat === "mana_backflow");
    if (backflows.length && receiver.alive) {
      let bfDmg = 0;
      let bfCaster: UnitState | null = null;
      for (const bm of backflows) {
        const c = ctx.units.find((u) => u.spec.unitId === bm.sourceUnitId) ?? attacker;
        bfCaster = bfCaster ?? c;
        const bp = ctx.backflowParams(c);
        const raw = Math.floor(receiver.maxHp * (bp.pct / 100));
        bfDmg += c ? Math.min(raw, Math.floor(ctx.statusSrcSnap(c).atk * (bp.capPct / 100))) : raw;
      }
      if (bfDmg > 0) {
        const res = ctx.applyDirectSingleHpDamage(bfCaster, receiver, bfDmg, true, false);
        ctx.activeEffectNotes?.push({
          kind: "debuff",
          text: `[마력 역류 피해] ${receiver.spec.name}: ${bfDmg.toLocaleString()} (${backflows.length}개, 받은 피해 ${res.received.toLocaleString()})`,
        });
      }
    }

    const freezeMod = receiver.fifoMods.find((m) => m.stat === "freeze");
    if (freezeMod && receiver.alive) {
      receiver.fifoMods = receiver.fifoMods.filter((m) => m.uid !== freezeMod.uid);
      const fCaster = ctx.units.find((u) => u.spec.unitId === freezeMod.sourceUnitId) ?? attacker;
      const fcSnap = fCaster ? ctx.statusSrcSnap(fCaster) : null;
      const rSnap = computeUnitCombatSnapshot(receiver);
      const rawFreeze = Math.floor(receiver.maxHp * (ctx.mp("빙결", "percentage_1", 40) / 100) * (467 / (rSnap.def * (1 - ctx.mp("빙결", "percentage_2", 40) / 100) + 467)));
      const capFreeze = fcSnap ? Math.floor(fcSnap.atk * (ctx.mp("빙결", "percentage_3", 300) / 100)) : rawFreeze;
      const fDmg = Math.max(0, Math.min(rawFreeze, capFreeze));
      if (fDmg > 0) {
        const res = ctx.applyDirectSingleHpDamage(fCaster, receiver, fDmg, false, false);
        ctx.activeEffectNotes?.push({
          kind: "debuff",
          text: `[빙결 해제 피해] ${receiver.spec.name}: ${fDmg.toLocaleString()} (받은 피해 ${res.received.toLocaleString()})`,
        });
        if (res.survivalTriggered === "권능") ctx.activeEffectNotes?.push({ kind: "survival", text: `${receiver.spec.name}: 권능 발동` });
      }
    }
  };

  ctx.findAliveGuardian = (defender: UnitState): UnitState | null => {
    if (!defender.permanentMods.some((m) => m.stat === "guard_protected")) return null;
    const gSlot = defender.customCounters["guarded_by_slot"];
    if (!gSlot) return null;
    return (
      ctx.units.find(
        (u) =>
          u.alive &&
          u.spec.side === defender.spec.side &&
          u.spec.slot === gSlot &&
          u.spec.unitId !== defender.spec.unitId &&
          Boolean(u.spec.guard)
      ) ?? null
    );
  };

  ctx.applyHitOrBufferPain = (
    attacker: UnitState | null,
    target: UnitState,
    dmg: number,
    isPenetrate: boolean,
    isExecution: boolean,
    isFixedDamage: boolean,
    painBatch?: Map<string, number>,
    fixedPart = 0
  ): { blocked: boolean; shieldAbsorbed: number; hpLoss: number; received: number; survivalTriggered?: string } => {
    if (!target.alive) return { blocked: true, shieldAbsorbed: 0, hpLoss: 0, received: 0 };
    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (target.nullifyHitsRemaining > 0) {
      target.nullifyHitsRemaining -= 1;
      ctx.consumeIndomitableOnBlockedHit(target);
      return { blocked: true, shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: "피해 무효화" };
    }
    if (!isPenetrate && ctx.hasDamageImmunity(target, attacker?.spec.attackType)) {
      ctx.consumeIndomitableOnBlockedHit(target);
      return { blocked: true, shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: "피해 면역" };
    }
    if (
      painBatch &&
      !isFixedDamage &&
      !isExecution &&
      target.permanentMods.some((m) => m.stat === "pain_endurance")
    ) {
      painBatch.set(target.spec.unitId, (painBatch.get(target.spec.unitId) || 0) + Math.max(0, Math.floor(dmg)));
      return { blocked: false, shieldAbsorbed: 0, hpLoss: 0, received: 0 };
    }
    const res = ctx.applyDirectSingleHpDamage(attacker, target, dmg, true, isExecution, isFixedDamage, fixedPart);
    return { blocked: false, ...res };
  };

  ctx.flushPainBatch = (attacker: UnitState | null, painBatch: Map<string, number>) => {
    for (const [unitId, totalDmg] of painBatch.entries()) {
      const u = ctx.units.find((x) => x.spec.unitId === unitId);
      if (!u || !u.alive || totalDmg <= 0) continue;
      const pe = u.spec.survival.painEndurance ?? { thresholdPct: ctx.mp("고통 감내", "percentage_1", 10), spreadPct: ctx.mp("고통 감내", "percentage_2", 75), turns: ctx.mp("고통 감내", "duration_turns_1", 5) };
      const threshold = Math.floor(u.maxHp * (pe.thresholdPct / 100));
      if (totalDmg >= threshold) {
        const immediate = Math.floor(totalDmg * (1 - pe.spreadPct / 100));
        const deferred = totalDmg - immediate;
        const perTurn = Math.max(1, Math.floor(deferred / pe.turns));
        ctx.applyDirectSingleHpDamage(attacker, u, immediate, true, false);
        if (u.alive && perTurn > 0) {
          u.fifoMods.push({
            uid: `mod_${modSeq.n++}`,
            sourceUnitId: u.spec.unitId,
            key: `pain_endurance_tick_${modSeq.n}`,
            label: "고통 감내 분할",
            kind: "special",
            stat: "pain_endurance_tick",
            value: perTurn,
            turnsRemaining: pe.turns,
            stacks: 1,
            maxStacks: 1,
            undispellable: true,
          });
          ctx.activeEffectNotes?.push({
            kind: "buff",
            text: `[고통 감내] ${u.spec.name}: 합산 피해 ${totalDmg.toLocaleString()} → 즉시 ${immediate.toLocaleString()}, ${pe.turns}턴간 매턴 ${perTurn.toLocaleString()} 분할`,
          });
        }
      } else {
        ctx.applyDirectSingleHpDamage(attacker, u, totalDmg, true, false);
      }
    }
    painBatch.clear();
  };

  /**
   * Apply a single raw hit against one target, including:
   * Primary nullify/immunity check -> 방호(35%, fixed dmg unmitigated) or 링크(80% / N) split,
   * direct-damage reception status triggers (오라/감전/빙결/빙극/수정결정), 고통 감내 accumulation,
   * shield, lethal survival priority (권능 -> 부활 -> 불사 -> 불굴), and death processing.
   */
  /** HP 가 줄어든 순간: 'HP N% 이하' 감시에 바로 알림 (사용자 2026-12-07, 예전엔 행동 끝에만 확인) */
  ctx.hpDropped = (u: UnitState) => {
    if (u.alive) ctx.watch?.emit({ type: "hp_check", unit: u });
  };
  ctx.runTransfer = (fn: TransferFn, painBatch?: Map<string, number>) => {
    if (ctx.activeTransferDefer) ctx.activeTransferDefer.push(fn);
    else fn(painBatch ?? new Map(), () => {});
  };
  /** 피해 op 시작에 부르고, 직접 타격이 끝나면 돌려받은 함수를 부른다 (전이 피해를 macro 끝에 정산으로 올림) */
  ctx.beginTransferDefer = (caster: UnitState) => {
    const prev = ctx.activeTransferDefer;
    const list: TransferFn[] = [];
    ctx.activeTransferDefer = list;
    return () => {
      ctx.activeTransferDefer = prev;
      if (list.length === 0) return;
      const settle = () => {
        const notes: BattleEffectNote[] = [];
        const prevNotes = ctx.activeEffectNotes;
        const prevBypass = ctx.transferBypass;
        ctx.activeEffectNotes = notes;
        ctx.transferBypass = new Set(ctx.units.filter((u) => u.customCounters["authority_action_guard"]));
        const pb = new Map<string, number>();
        const sums = new Map<string, { unit: UnitState; life: number; how: string; from: Set<string>; dmg: number; shield: number; blocked: number; surv: string[] }>();
        const lifeAtStart = new Map(ctx.units.map((u) => [u, u.deathCount] as const));
        const tally: TransferTally = (u, how, from, r) => {
          const k = `${u.spec.unitId}|${how}`;
          const e = sums.get(k) ?? { unit: u, life: lifeAtStart.get(u) ?? u.deathCount, how, from: new Set<string>(), dmg: 0, shield: 0, blocked: 0, surv: [] };
          e.from.add(from);
          e.dmg += r.received; // 받은 피해(초과분 포함, 사용자 2026-12-09)
          e.shield += r.shieldAbsorbed;
          if (r.blocked && e.unit.alive) e.blocked += 1;
          if (r.survivalTriggered && !e.surv.includes(r.survivalTriggered)) e.surv.push(r.survivalTriggered);
          sums.set(k, e);
        };
        for (const fn of list) fn(pb, tally);
        ctx.flushPainBatch(caster, pb);
        ctx.transferBypass = prevBypass;
        ctx.activeEffectNotes = prevNotes;
        const parts = [...sums.values()].map((e) => {
          const bits = [`${e.dmg.toLocaleString()}`];
          if (e.shield > 0) bits.push(`보호막 ${e.shield.toLocaleString()}`);
          if (e.blocked > 0) bits.push(`막힘 ${e.blocked}회`);
          if (e.surv.length) bits.push(e.surv.join("·"));
          if (e.unit.deathCount !== e.life) bits.push("사망");
          return `${e.unit.spec.name} ${bits.join(", ")} (${e.how}: ${[...e.from].join("·")})`;
        });
        ctx.pushLog("passive_proc", `${caster.spec.name} 방호·링크 피해 정산`, parts.join(" / "), caster, undefined, notes);
      };
      if (ctx.queue.currentMacroEnd) ctx.queue.currentMacroEnd.push(Object.assign(settle, { macroEndRank: 2 }));
      else settle();
    };
  };

  ctx.applyDamageToTargetWithSurvival = (
    attacker: UnitState | null,
    defender: UnitState,
    rawDmg: number,
    isPenetrate: boolean,
    isExecution: boolean,
    baseBreakdown?: Omit<
      DamageBreakdown,
      "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "receivedDamage" | "survivalTriggered"
    >,
    isFixedDamage = false,
    painBatch?: Map<string, number>,
    /** 같은 타격에 합친 추가 고정 피해 몫 (rawDmg 에 포함, 방호 50% 감쇄·축복 상한 제외) */
    fixedPart = 0
  ): DamageBreakdown | null => {
    if (!defender.alive) return null;

    defender.hitTakenCount += 1;

    // 1. Primary target nullify / immunity BEFORE Guard / Link (방호·링크 대상이 무효화/면역으로 씹으면 전이 X)
    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (defender.nullifyHitsRemaining > 0) {
      defender.nullifyHitsRemaining -= 1;
      ctx.consumeIndomitableOnBlockedHit(defender);
      if (!baseBreakdown) return null;
      return {
        ...baseBreakdown,
        attackerUnitId: baseBreakdown.attackerUnitId ?? attacker?.spec.unitId,
        defenderUnitId: baseBreakdown.defenderUnitId ?? defender.spec.unitId,
        shieldAbsorbed: 0,
        finalHpLoss: 0,
        receivedDamage: 0,
        survivalTriggered: "피해 무효화",
      };
    }
    if (!isPenetrate && ctx.hasDamageImmunity(defender, attacker?.spec.attackType)) {
      ctx.consumeIndomitableOnBlockedHit(defender);
      if (!baseBreakdown) return null;
      return {
        ...baseBreakdown,
        attackerUnitId: baseBreakdown.attackerUnitId ?? attacker?.spec.unitId,
        defenderUnitId: baseBreakdown.defenderUnitId ?? defender.spec.unitId,
        shieldAbsorbed: 0,
        finalHpLoss: 0,
        receivedDamage: 0,
        survivalTriggered: "피해 면역",
      };
    }

    const guardian = ctx.findAliveGuardian(defender);
    const hasLink = !guardian && defender.fifoMods.some((m) => m.stat === "link");
    const alliesWithLink =
      hasLink && rawDmg > 0
        ? ctx.getAliveSide(defender.spec.side)
            .filter((u) => u.fifoMods.some((m) => m.stat === "link"))
            .sort((a, b) => a.spec.slot - b.spec.slot)
        : [];
    let primaryDmg = rawDmg;
    let guardDmg = 0;
    let guardTakeRaw = 0;
    let linkShared = 0;
    fixedPart = Math.max(0, Math.min(Math.floor(fixedPart), Math.floor(rawDmg)));
    let primaryFixed = fixedPart;
    let guardFixed = 0;
    let linkFixed = 0;

    if (guardian && rawDmg > 0) {
      guardTakeRaw = Math.floor(rawDmg * 0.35);
      primaryDmg = rawDmg - guardTakeRaw;
      guardFixed = Math.min(guardTakeRaw, Math.floor(fixedPart * 0.35));
      primaryFixed = fixedPart - guardFixed;
      // 고정데미지는 방호의 50% 추가 감쇄 미적용 (합친 추가 고정 피해 몫도)
      guardDmg = isFixedDamage ? guardTakeRaw : Math.floor((guardTakeRaw - guardFixed) * 0.5) + guardFixed;
    } else if (hasLink && alliesWithLink.length > 1 && rawDmg > 0) {
      // 링크 감소율 = 링크 효과 수치 (루디 6성 강화 20%·각성 20%, 상세 % 기준). 옛 값 1 은 20% 로
      const linkMod = defender.fifoMods.find((m) => m.stat === "link");
      const linkPct = linkMod && linkMod.value > 1 ? Math.min(100, linkMod.value) : ctx.mp("링크", "percentage_1", 20);
      const shareTotal = Math.floor(rawDmg * (1 - linkPct / 100));
      const perAlly = Math.floor(shareTotal / alliesWithLink.length);
      primaryDmg = perAlly;
      linkShared = perAlly;
      linkFixed = Math.min(perAlly, Math.floor((fixedPart * (1 - linkPct / 100)) / alliesWithLink.length));
      primaryFixed = linkFixed;
    }

    // 2. Primary target (자신) damage FIRST -> then immediate direct-hit reactions (오라/감전/빙극/빙결/수정결정)
    // (윤건 2스 + 링크: 오라 걸림 -> 자신 데미지 처리 -> 자신 오라 데미지 처리 -> 링크 데미지 처리 -> 링크 오라 데미지 처리)
    const res =
      painBatch &&
      !isFixedDamage &&
      !isExecution &&
      defender.permanentMods.some((m) => m.stat === "pain_endurance")
        ? (() => {
            painBatch.set(
              defender.spec.unitId,
              (painBatch.get(defender.spec.unitId) || 0) + Math.max(0, Math.floor(primaryDmg))
            );
            return { shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: undefined };
          })()
        : ctx.applyDirectSingleHpDamage(attacker, defender, primaryDmg, true, isExecution, isFixedDamage, primaryFixed);

    if (res.hpLoss + res.shieldAbsorbed > 0) ctx.activeHitTrack?.damaged.add(defender);
    if (defender.alive) {
      ctx.triggerOnDirectDamageReceived(attacker, defender, res.hpLoss, true);
    }

    // 3. Guard (방호) or Link (링크) 전이 피해: 이번 공격의 직접 타격이 모두 끝난 뒤 따로 정산 (사용자 2026-12-07)
    //    → 권능은 직접 타격의 남은 피해만 막고, 권능 보호막이 먼저 생긴 뒤 전이 피해가 들어감 (넘치면 사망)
    //    타수마다 적중·피격 판정은 그대로 (정산 때 타수 순서대로 하나씩)
    if (guardian && guardTakeRaw > 0) {
      // 방호로 받은 피해 = 방호자에게 별도 적중 (면역으로 0이어도, 인게임 라드그리드 '아군 N회 적중' 카운터, 사용자 2026-12-06)
      ctx.activeHitTrack?.guards.add(guardian);
      const guardedName = defender.spec.name;
      ctx.runTransfer((pb, tally) => {
        const gRes = ctx.applyHitOrBufferPain(attacker, guardian, guardDmg, false, false, isFixedDamage, pb, guardFixed);
        tally(guardian, "방호", guardedName, gRes);
        if (gRes.survivalTriggered && guardian.alive) {
          ctx.activeEffectNotes?.push({
            kind: "survival",
            text: `${guardian.spec.name}: 방호 중 ${gRes.survivalTriggered}`,
          });
        }
        if (!gRes.blocked && guardian.alive) {
          ctx.triggerOnDirectDamageReceived(attacker, guardian, gRes.hpLoss, false);
        }
      }, painBatch);
    } else if (hasLink && alliesWithLink.length > 1 && rawDmg > 0) {
      const fromName = defender.spec.name;
      for (const ally of alliesWithLink) {
        if (ally.spec.unitId !== defender.spec.unitId) {
          ctx.runTransfer((pb, tally) => {
            const lRes = ctx.applyHitOrBufferPain(attacker, ally, linkShared, false, false, isFixedDamage, pb, linkFixed);
            tally(ally, "링크", fromName, lRes);
            if (!lRes.blocked && ally.alive) {
              ctx.triggerOnDirectDamageReceived(attacker, ally, lRes.hpLoss, false);
            }
          }, painBatch);
        }
      }
    }

    if (!baseBreakdown) return null;
    return {
      ...baseBreakdown,
      attackerUnitId: baseBreakdown.attackerUnitId ?? attacker?.spec.unitId,
      defenderUnitId: baseBreakdown.defenderUnitId ?? defender.spec.unitId,
      linkSharedDamage: linkShared > 0 ? linkShared : undefined,
      shieldAbsorbed: res.shieldAbsorbed,
      finalHpLoss: res.hpLoss,
      receivedDamage: res.received,
      survivalTriggered: res.survivalTriggered,
    };
  };

  ctx.applyDirectSingleHpDamage = (
    attacker: UnitState | null,
    defender: UnitState,
    dmg: number,
    isPenetrate: boolean,
    isExecution: boolean,
    isFixedDamage = false,
    /** 같은 타격에 합친 추가 고정 피해 몫: 축복 상한은 나머지(일반 피해)에만 */
    fixedPart = 0
  ): { shieldAbsorbed: number; hpLoss: number; received: number; survivalTriggered?: string } => {
    if (!defender.alive) return { shieldAbsorbed: 0, hpLoss: 0, received: 0 };
    // PvE 공성전 3라운드 적군: 처형 면역 → 처형 판정 피해는 일반 피해로 (처형 즉사는 각 처형 자리에서 막음)
    if (isExecution && defender.spec.pve?.executeImmune) isExecution = false;

    // 생명력 고정: 피해 및 회복 차단
    if (defender.fifoMods.some((m) => m.stat === "hp_lock")) {
      return { shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: "생명력 고정" };
    }

    // 관통은 피해 면역만 무시하고 피해 무효화는 차감된다 (사용자 규칙 2026-12-05)
    if (defender.nullifyHitsRemaining > 0) {
      defender.nullifyHitsRemaining -= 1;
      ctx.consumeIndomitableOnBlockedHit(defender);
      return { shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: "피해 무효화" };
    }

    // Damage immunity (turn-based all/physical/magic, ignored by penetrate!)
    if (!isPenetrate && ctx.hasDamageImmunity(defender, attacker?.spec.attackType)) {
      ctx.consumeIndomitableOnBlockedHit(defender);
      return { shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: "피해 면역" };
    }

    // Indomitable active state at 1 HP: consumes 1 hit count per incoming hit! (Execution pierces indomitable)
    if (!isExecution && defender.indomitableHitsRemaining > 0 && defender.hp <= 1) {
      defender.indomitableHitsRemaining -= 1;
      if (defender.indomitableHitsRemaining > 0) {
        return { shieldAbsorbed: 0, hpLoss: 0, received: 0, survivalTriggered: `불굴(${defender.indomitableHitsRemaining}회 남음)` };
      }
      // When hits drop to 0, subsequent check below may kill if lethal!
    }

    // Blessing cap (from buff window blessing_cap_pct or ring/passive survival.blessingRatio), floored
    // 고정 피해는 축복으로 감소되지 않음 (인게임 도움말, 사용자 2026-12-09). 지속 피해·빙결/석화/폭탄 피해는 고정 피해 아님 → 상한 적용
    let remaining = Math.max(0, Math.floor(dmg));
    const blessingPerm = defender.permanentMods.find((m) => m.stat === "blessing_cap_pct");
    const blessing = blessingPerm
      ? Math.min(defender.spec.survival.blessingRatio ?? 1, blessingPerm.value / 100)
      : defender.spec.survival.blessingRatio;
    if (blessing && !isExecution && !isFixedDamage && defender.maxHp > 0) {
      const fp = Math.max(0, Math.min(Math.floor(fixedPart), remaining));
      remaining = Math.min(remaining - fp, Math.floor(defender.maxHp * blessing)) + fp;
    }

    // 받은 피해(초과분 포함, 사용자 2026-12-09): 축복 상한까지 적용한 뒤 보호막·HP 로 들어온 피해 전체.
    // 표시·로그 합계·통계(가한/받은 피해, PVE 점수)는 이 값. hpLoss 는 실제로 깎인 HP (흡혈 등은 그대로 hpLoss 기준)
    const received = remaining;
    let shieldAbsorbed = 0;
    if (defender.shield > 0 && remaining > 0) {
      shieldAbsorbed = Math.min(defender.shield, remaining);
      defender.shield -= shieldAbsorbed;
      remaining -= shieldAbsorbed;
      if (defender.shield <= 0) {
        defender.shieldMax = 0;
        defender.fifoMods = defender.fifoMods.filter((m) => m.stat !== "shield");
      }
      if (defender.spec.pve?.hpFloorRatio && shieldAbsorbed > 0) {
        if (attacker) attacker.totalDamageDealt += shieldAbsorbed;
        defender.totalDamageTaken += shieldAbsorbed;
      }
    }

    if (remaining <= 0) {
      return { shieldAbsorbed, hpLoss: 0, received };
    }

    const prevHp = defender.hp;
    // PvE 공성전 3라운드 적군 HP 하한 (전열 보스 20%·후열 쫄 25%): HP 는 하한에서 멈추지만 받은 피해·가한 피해(점수)는 전부 집계
    const pveFloorRatio = defender.spec.pve?.hpFloorRatio;
    if (pveFloorRatio) {
      const floorHp = Math.max(1, Math.ceil(defender.maxHp * pveFloorRatio));
      if (defender.hp - remaining < floorHp) {
        const newHp = Math.min(defender.hp, floorHp);
        const hpLoss = Math.max(0, prevHp - newHp);
        defender.hp = newHp;
        if (hpLoss > 0) ctx.hpDropped(defender);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: "생명력 하한" };
      }
    }
    const wouldDie = defender.hp - remaining <= 0;
    const hasEternalDeath = defender.fifoMods.some((m) => m.stat === "eternal_death");

    const checkSleepWakeup = (hpLost: number) => {
      if (!defender.alive || hpLost <= 0) return;
      const hasSleep = defender.fifoMods.some((m) => m.stat === "sleep" || m.stat === "deep_sleep");
      if (!hasSleep) return;
      defender.fifoMods = defender.fifoMods.filter((m) => {
        if (m.stat !== "sleep" && m.stat !== "deep_sleep") return true;
        const pct = m.stat === "deep_sleep" ? (m.value > 1 ? m.value : 30) : (m.value > 1 ? m.value : 7);
        const req = Math.floor(defender.maxHp * (pct / 100));
        const wake = hpLost >= req;
        if (wake) {
          ctx.activeEffectNotes?.push({
            kind: "dispel",
            text: `[${m.label} 해제] ${defender.spec.name}: 최대 생명력 ${pct}% 이상 피해(${hpLost.toLocaleString()} ≥ ${req.toLocaleString()})로 해제`,
          });
        }
        return !wake;
      });
    };

    if (wouldDie) {
      // Authority action guard: 권능이 이번 스킬 타격 중 이미 발동했다면, 해당 스킬의 남은 타격 데미지로는 사망하지 않음
      if (!isExecution && defender.customCounters["authority_action_guard"] && !ctx.transferBypass?.has(defender)) {
        defender.hp = 1;
        ctx.hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: "권능 유지" };
      }

      // Check 불사 active already (Execution pierces immortality)
      if (!isExecution && defender.immortalityTurnsRemaining > 0) {
        defender.hp = 1;
        ctx.hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: `불사(${defender.immortalityTurnsRemaining}턴)` };
      }

      // Check 불굴 if not yet depleted (Execution pierces indomitable)
      if (!isExecution && defender.indomitableHitsRemaining > 0) {
        defender.hp = 1;
        ctx.hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        checkSleepWakeup(hpLoss);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: `불굴 유지` };
      }

      // Survival priority strictly: 권능 -> 부활 -> 불사 -> 불굴
      // 1. 권능 (authority) — 처형·즉사는 권능 처리 없이 관통 사망하되 권능이 발동한 것으로 간주
      if (isExecution && defender.authorityAvailable) {
        defender.authorityAvailable = false;
      }
      if (!isExecution && defender.authorityAvailable) {
        defender.authorityAvailable = false;
        defender.customCounters["authority_action_guard"] = 1;
        defender.hp = 1;
        ctx.hpDropped(defender);
        const hpLoss = Math.max(0, prevHp - 1);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        checkSleepWakeup(hpLoss);

        // 스킬로 받은 권능(reviveWithAuthority 등)은 생존 칸이 없을 수 있음 → 보호막 없음
        const auth = defender.spec.survival.authority ?? { shieldAtkRatio: 0, shieldTurns: 0 };
        const snap = computeUnitCombatSnapshot(defender);
        // 원문에 '권능 발동 시 … 보호막' 이 없으면 보호막 없음. 반지 권능 = 반지 설명 수치·[해제 불가], 발동 시점 전투 공격력 기준
        const shieldVal = auth.shieldAtkRatio > 0 ? Math.max(100, Math.floor(snap.atk * auth.shieldAtkRatio)) : 0;
        const lifeAtAuthority = defender.deathCount;
        const emit = () => {
          defender.customCounters["authority_action_guard"] = 0;
          // 권능으로 버틴 뒤 같은 macro op 에서 처형 등으로 사망: 권능은 쓴 것으로 두고 보호막·'권능 발동 시' 효과는 없음 (사망 = 대기 항목 제거)
          if (!defender.alive || defender.deathCount !== lifeAtAuthority) {
            ctx.pushLog("survival", `${defender.spec.name} 권능 발동`, "생명력 1로 버텼으나 같은 공격에서 사망 → 보호막·권능 발동 시 효과 없음", defender);
            return;
          }
          const before = defender.shield;
          if (shieldVal > 0) ctx.applyShield(defender, shieldVal, auth.shieldTurns, defender.spec.unitId, "권능 보호막", Boolean(auth.shieldUndispellable));
          const got = defender.shield > before;
          ctx.pushLog(
            "survival",
            `${defender.spec.name} 권능 발동!`,
            shieldVal <= 0
              ? "생명력 1로 생존"
              : got
                ? `생명력 1로 생존 + 보호막 ${defender.shield.toLocaleString()} 획득`
                : before >= shieldVal
                  ? `생명력 1로 생존 (보호막 ${shieldVal.toLocaleString()} 은 현재 남은 보호막 ${before.toLocaleString()} 이하라 적용 안 됨)`
                  : `생명력 1로 생존 (보호막 ${shieldVal.toLocaleString()} 적용 안 됨: 버프 차단 등)`,
            defender
          );
          onSurvivalTriggeredHeroHook(ctx.hookRt, defender, "authority");
          ctx.watch?.emit({ type: "authority", unit: defender });
        };
        ctx.scheduleSurvival(defender, "authority", emit);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: "권능" };
      }

      // 2. 부활 (revive): 영멸 보유 시 발동 불가, 부활 발동도 처치/사망 1회로 카운트
      if (!hasEternalDeath && defender.reviveAvailable) {
        defender.reviveAvailable = false;
        defender.deathCount += 1;
        const rev = defender.spec.survival.revive!;
        const hpLoss = Math.max(0, prevHp);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        defender.alive = false;
        defender.hp = 0;
        ctx.wipeOnDeath(defender); // 버프도 지워짐 (사용자 2026-12-06)
        ctx.basicQueueOnDeath(defender);
        ctx.applyDeathAwakeningLoss(defender);
        ctx.emitSelfDeath(defender);
        const emit = () => {
          // 변신 등 교체 상태는 [상시]여도 사망 후 부활하면 초기화 (델론즈, 사용자 2026-12-06)
          if (defender.transformBuff) ctx.setTransform(defender, null);
          defender.alive = true;
          // 부활 시 [상시] 패시브는 유지되나 비-[상시] 시작 스택 및 누적 카운터(피격/행동/중첩 등)는 모두 초기화됨
          ctx.resetOnRevival(defender);
          defender.customCounters["revived_this_action"] = 1;
          defender.hp = Math.max(1, Math.floor(defender.maxHp * rev.hpRatio));
          ctx.applyReviveExtras(defender);
          onSurvivalTriggeredHeroHook(ctx.hookRt, defender, "revive");
          ctx.pushLog(
            "survival",
            `${defender.spec.name} 부활 발동!`,
            `생명력 ${Math.round(rev.hpRatio * 100)}%로 즉시 부활`,
            defender
          );
          ctx.watch?.emit({ type: "revive", unit: defender });
        };
        ctx.scheduleSurvival(defender, "revive", emit);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: "부활" };
      }

      // 3. 불사 (영멸에 막힘). 처형으로 죽어도 새로 발동할 수 있다 (사용자 규칙 2026-12-05: 처형도 부활·불사·불굴로 생존,
      //    이미 불사·불굴 상태면 처형이 뚫고 다음 단계로)
      if (!hasEternalDeath && defender.spec.survival.immortality) {
        const imm = defender.spec.survival.immortality;
        if (defender.immortalityTurnsRemaining === 0 && !(defender as UnitState & { _immortalityUsed?: boolean })._immortalityUsed) {
          // 불사 = 사망 후 '생명력 1 고정' 으로 부활 + 불사 버프 N턴 (사용자 2026-12-06). 부활처럼 정산 ① 까지 사망 상태,
          // 사망 순간 버프·디버프 모두 사라지고 '자신 사망 시' 발동. 불사 버프가 만료·해제·턴 감소로 끝나면 사망
          (defender as UnitState & { _immortalityUsed?: boolean })._immortalityUsed = true;
          defender.deathCount += 1;
          const hpLoss = Math.max(0, prevHp);
          if (attacker) attacker.totalDamageDealt += remaining;
          defender.totalDamageTaken += remaining;
          defender.alive = false;
          defender.hp = 0;
          ctx.wipeOnDeath(defender);
          ctx.basicQueueOnDeath(defender);
          ctx.applyDeathAwakeningLoss(defender);
          ctx.emitSelfDeath(defender);
          const emit = () => {
            if (defender.transformBuff) ctx.setTransform(defender, null); // 불사도 사망 후 부활 → 변신 초기화
            defender.alive = true;
            ctx.resetOnRevival(defender);
            defender.customCounters["revived_this_action"] = 1;
            defender.hp = 1;
            ctx.grantImmortalityBuff(defender, imm.turns);
            ctx.applyReviveExtras(defender);
            onSurvivalTriggeredHeroHook(ctx.hookRt, defender, "immortality");
            ctx.pushLog(
              "survival",
              `${defender.spec.name} 불사 발동!`,
              `사망 → 생명력 1 고정 상태로 부활, 불사 [${imm.turns}턴] (만료·해제 시 사망)`,
              defender
            );
            ctx.watch?.emit({ type: "immortal", unit: defender });
          };
          ctx.scheduleSurvival(defender, "immortality", emit);
          return { shieldAbsorbed, hpLoss, received, survivalTriggered: "불사" };
        }
      }

      // 4. 불굴 (indomitable, pierced by execution & blocked by eternal_death)
      if (!hasEternalDeath && defender.spec.survival.indomitable && !(defender as UnitState & { _indomUsed?: boolean })._indomUsed) {
        const hpLoss = Math.max(0, prevHp);
        if (attacker) attacker.totalDamageDealt += remaining;
        defender.totalDamageTaken += remaining;
        ctx.wipeOnDeath(defender); // 불굴도 사망 후 부활 (사용자 2026-12-06)
        ctx.basicQueueOnDeath(defender);
        ctx.applyDeathAwakeningLoss(defender);
        ctx.emitSelfDeath(defender);
        const emit = ctx.activateIndomitable(defender);
        ctx.scheduleSurvival(defender, "indomitable", emit);
        return { shieldAbsorbed, hpLoss, received, survivalTriggered: "불굴" };
      }

      // Actual Death
      defender.hp = 0;
      defender.alive = false;
      defender.shield = 0;
      defender.shieldMax = 0;
      defender.deathCount += 1;
      const deadBackflows = defender.fifoMods.filter((m) => m.stat === "mana_backflow");
      defender.fifoMods = [];
      if (deadBackflows.length) ctx.transferBackflow(defender, deadBackflows, "사망");
      ctx.basicQueueOnDeath(defender);
      ctx.applyDeathAwakeningLoss(defender);
      const dealtAmt = defender.spec.pve ? prevHp : remaining;
      if (attacker) {
        attacker.totalDamageDealt += dealtAmt;
        attacker.kills += 1;
      }
      defender.totalDamageTaken += dealtAmt;
      const emit = () => {
        ctx.pushLog("death", `${defender.spec.name} 사망`, `${attacker ? attacker.spec.name + "에게 " : ""}쓰러짐`, defender);
        ctx.checkSurvivorCamouflageStrip(defender.spec.side);
        if (defender.transformBuff) ctx.setTransform(defender, null); // 사망 시 교체 해제
        ctx.watch?.emit({ type: "death", unit: defender, scope: "self" });
        ctx.queue.queueDeathSettle(defender);
      };
      if (ctx.queue.activeStackQueue) ctx.queue.activeStackQueue.push({ unit: defender, run: emit });
      else emit();
      return { shieldAbsorbed, hpLoss: prevHp, received, survivalTriggered: "사망" };
    }

    // Normal non-lethal HP loss
    defender.hp -= remaining;
    ctx.hpDropped(defender);
    if (attacker) attacker.totalDamageDealt += remaining;
    defender.totalDamageTaken += remaining;
    checkSleepWakeup(remaining);
    return { shieldAbsorbed, hpLoss: remaining, received };
  };

  ctx.applyDirectFixedDamage = (
    attacker: UnitState,
    defender: UnitState,
    amount: number,
    _label: string,
    isPenetrate = false
  ): number => {
    const bd = ctx.applyDamageToTargetWithSurvival(attacker, defender, amount, isPenetrate, false, undefined, true);
    return bd ? bd.finalHpLoss : 0;
  };
}
