// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 생존(불사·불굴·부활·권능)·사망 처리·사망 시 각성 게이지
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeHealValue, computeUnitCombatSnapshot } from "../formulas";
import { onSurvivalTriggeredHeroHook } from "../heroHooks";
import { SURVIVAL_DEFAULT_TIMING } from "../opTiming";
import type { SurvivalKind } from "../opTiming";
import { CompiledSkillSpec, SimAttackType, SimSide, UnitState } from "../simTypes";

import type { BattleContext } from "./context";
import { modSeq, syncUnitMaxHp } from "./unitState";

export function installSurvival(ctx: BattleContext): void {
  ctx.syncUnitImmortalityAndImmunity = (u: UnitState) => {
    u.allDamageImmuneTurns = u.fifoMods
      .filter((m) => m.stat === "all_immunity")
      .reduce((mx, m) => Math.max(mx, m.turnsRemaining), 0);
    u.immortalityTurnsRemaining = u.fifoMods
      .filter((m) => m.stat === "immortality")
      .reduce((mx, m) => Math.max(mx, m.turnsRemaining), 0);
  };

  ctx.grantImmortalityBuff = (target: UnitState, turns: number) => {
    target.fifoMods = target.fifoMods.filter((m) => m.stat !== "immortality");
    target.fifoMods.push({
      uid: `mod_${modSeq.n++}`,
      sourceUnitId: target.spec.unitId,
      key: "immortality_buff",
      label: "불사",
      kind: "buff",
      stat: "immortality",
      value: 1,
      turnsRemaining: turns,
      stacks: 1,
      maxStacks: 1,
      undispellable: false,
    });
    ctx.syncUnitImmortalityAndImmunity(target);
  };

  /**
   * 불사·불굴 상태(생명력 1 고정으로 부활한 상태)에선 회복·보호막이 적용되지 않음. 피해 무효화·피해 면역은 그대로 적용·차감 (사용자 2026-12-06)
   */
  ctx.isHpFixedSurvival = (u: UnitState) => u.immortalityTurnsRemaining > 0 || u.indomitableHitsRemaining > 0;
  /** 불굴은 피격 횟수: 무효화·면역으로 막힌 피격도 1회 차감 (사용자 2026-12-06) */
  ctx.consumeIndomitableOnBlockedHit = (u: UnitState, isExecution = false) => {
    if (!isExecution && u.indomitableHitsRemaining > 0) u.indomitableHitsRemaining -= 1;
  };

  ctx.IMMUNITY_STATS = new Set(["all_immunity", "phys_immunity", "magic_immunity"]);

  ctx.hasDamageImmunity = (defender: UnitState, attackType?: SimAttackType): boolean => {
    if (defender.allDamageImmuneTurns > 0) return true;
    return defender.fifoMods.some(
      (m) =>
        m.stat === "all_immunity" ||
        (attackType === "physical" && m.stat === "phys_immunity") ||
        (attackType === "magic" && m.stat === "magic_immunity")
    );
  };

  /**
   * 불굴 발동 (피해로 사망 / 불사 상태에서 버프 제거·만료로 사망 둘 다). 불굴 부활도 '사망' 이라
   * 다른 영웅의 '사망 시' 반응은 스킬 끝 정산 때 (사용자 2026-12-06). emit 은 부른 쪽이 시점에 맞춰 실행
   */
  ctx.activateIndomitable = (defender: UnitState): (() => void) => {
        (defender as UnitState & { _indomUsed?: boolean })._indomUsed = true;
        defender.deathCount += 1;
        const ind = defender.spec.survival.indomitable!;
        defender.indomitableHitsRemaining = Math.max(1, ind.hits);
        defender.initialIndomitableHits = defender.indomitableHitsRemaining;
        // 불굴 = 생명력 1 고정으로 부활. '불굴 발동 시 시전자 공격력 N% 회복'(동영·카구라)은 아군 전체 회복,
        // 본인은 불굴 중이라 회복 X(생명력 1 유지) (사용자 2026-12-06)
        // 부활·불사처럼 정산 ① 까지 사망 상태: 같은 스킬의 남은 타격을 맞지 않아 불굴 횟수가 깎이지 않음 (사용자 2026-12-06)
        defender.alive = false;
        defender.hp = 0;
        const emit = () => {
          defender.alive = true;
          defender.hp = 1;
          if (defender.transformBuff) ctx.setTransform(defender, null); // 불굴도 사망 후 부활 → 변신 초기화
          ctx.resetOnRevival(defender);
          ctx.applyReviveExtras(defender);
          onSurvivalTriggeredHeroHook(ctx.hookRt, defender, "indomitable");
          const healed: string[] = [];
          if (ind.healAtkCoeff && ind.healAtkCoeff > 0) {
            const cSnap = computeUnitCombatSnapshot(defender);
            for (const a of ctx.units) {
              if (!a.alive || a.spec.side !== defender.spec.side) continue;
              const v = computeHealValue({ casterSnap: cSnap, casterMaxHp: defender.maxHp, targetMaxHp: a.maxHp, targetSnap: computeUnitCombatSnapshot(a), basis: "caster_atk", coeff: ind.healAtkCoeff });
              const fixed = ctx.isHpFixedSurvival(a);
              const got = ctx.applyHeal(defender, a, v, "불굴 발동 시 회복");
              // 회복량과 실제로 오른 생명력(최대 생명력에서 잘림)을 같이 보여 줌 (사용자 2026-12-06)
              healed.push(fixed ? `${a.spec.name} (불사·불굴 상태, 변동 없음)` : got === v ? `${a.spec.name} +${got.toLocaleString()}` : `${a.spec.name} ${v.toLocaleString()} (실제 +${got.toLocaleString()})`);
            }
          }
          ctx.pushLog(
            "survival",
            `${defender.spec.name} 불굴 발동!`,
            `생명력 1로 부활 (피격 ${defender.indomitableHitsRemaining}회 버팀)${healed.length ? ` · 아군 회복: ${healed.join(", ")}` : ""}`,
            defender
          );
          ctx.watch?.emit({ type: "indomitable", unit: defender });
        };
        return emit;
  };

  /**
   * 사망 순간 정리 (부활·불사·불굴로 다시 살아나는 사망 포함, 사용자 2026-12-06):
   * 턴제 버프·디버프·보호막은 모두 사라짐(마력 역류는 실제 사망처럼 넘김). 살아난 뒤 받는 효과(불사 버프 등)는 그 뒤에 붙음
   */
  ctx.wipeOnDeath = (u: UnitState) => {
    const backflows = u.fifoMods.filter((m) => m.stat === "mana_backflow");
    u.fifoMods = [];
    u.shield = 0;
    u.shieldMax = 0;
    syncUnitMaxHp(u);
    ctx.syncUnitImmortalityAndImmunity(u);
    if (backflows.length) ctx.transferBackflow(u, backflows, "사망");
  };
  /**
   * 각성 게이지 = '자원'(opClass.ts). 자원 변화는 생긴 순간 적재(EQ)에 등록되고 등록 순서대로 실행 (판정 순서 설계
   * docs/ENGINE_RESOLUTION_ORDER.md, 사용자 2026-12-07). 상한·패시브 판정은 실행할 때 그 자리에서.
   *  - 사망 −10%: 사망 판정 순간 등록, 양 = 그 순간 게이지의 10%(내림). 부활·불사·불굴로 살아나는 사망 포함, 권능은 사망 아님
   *  - 효과 증감(부활·불사·불굴 발동 시 증가, 피격·사망 반응 증가, 이브·루디 감소·강탈): 효과가 발동하는 순간 등록
   * 사례: 윤건 'N회 발동' 추가타(선언 때 등록) → 아리스 −10%(사망 때 등록) / 동영 −10% → 불굴 +40 → 태오 '4명 사망 시' 스킬(반응 블록 등록)
   *       / 파이 −10% → 부활 +180 (가득)
   */
  ctx.applyAwakeningLossNow = (u: UnitState, amount: number) => {
    const aw = u.spec.awakeningSkill;
    if (!aw || u.awakeningUsed || amount <= 0) return;
    u.awakeningGauge = Math.max(0, Math.min(aw.awakeningCost, u.awakeningGauge - amount));
    if (u.awakeningPassiveActive && u.awakeningGauge < aw.awakeningCost) {
      u.awakeningPassiveActive = false;
      const removed = ctx.removeAwakeningPassiveMods(u);
      ctx.pushLog("skill", `${u.spec.name} 각성 패시브 종료`, `사망으로 게이지 감소 → [${aw.name}] 비활성화${removed ? ` · [상시] 효과 해제: ${removed}` : ""}`, u);
    }
  };
  /** 자원 변화 등록: 턴 큐 안이면 적재(EQ) 맨 뒤, 밖이면 바로. 죽은 영웅 것도 지우지 않음(나중에 스킬 부활해도 반영) */
  ctx.enqueueResourceChange = (fn: () => void, label: string) => {
    if (!ctx.queue.queueDepth) {
      fn();
      return;
    }
    ctx.queue.pushEnqueueOp(fn, undefined, label);
  };
  ctx.applyDeathAwakeningLoss = (u: UnitState) => {
    const aw = u.spec.awakeningSkill;
    if (!aw || u.awakeningUsed || u.awakeningGauge <= 0) return;
    const amount = Math.floor(u.awakeningGauge * 0.1);
    if (amount <= 0) return;
    ctx.enqueueResourceChange(() => {
      if (!u.spec.awakeningSkill || u.awakeningUsed) return;
      const before = u.awakeningGauge;
      const after = Math.max(0, before - amount);
      ctx.pushLog("survival", `${u.spec.name} 사망 각성 게이지 감소`, `사망 시 10% 감소 −${amount}: ${Math.round(before)} → ${Math.round(after)}`, u);
      ctx.applyAwakeningLossNow(u, amount);
    }, `${u.spec.name} 사망 각성 게이지 −${amount}`);
  };
  /** 효과로 인한 각성 게이지 증감 (자원): 발동 순간 적재에 등록. 강탈은 실행 때 실제로 뺀 만큼 시전자에게 */
  ctx.queueEffectGaugeChange = (u: UnitState, amount: number, label: string, stealTo?: UnitState) => {
    if (!amount) return;
    ctx.enqueueResourceChange(() => {
      if (!u.spec.awakeningSkill || u.awakeningUsed) return;
      const before = u.awakeningGauge;
      ctx.gainAwakening(u, amount);
      const diff = u.awakeningGauge - before;
      let stealNote = "";
      if (stealTo && diff < 0) {
        const b = stealTo.awakeningGauge;
        ctx.gainAwakening(stealTo, -diff);
        stealNote = ` · ${stealTo.spec.name} ${Math.round(b)} → ${Math.round(stealTo.awakeningGauge)} (강탈)`;
      }
      ctx.pushLog("passive_proc", `${u.spec.name} 각성 게이지 ${amount > 0 ? "증가" : "감소"}`, `${label} ${amount > 0 ? "+" : ""}${amount}: ${Math.round(before)} → ${Math.round(u.awakeningGauge)}${stealNote}`, u);
    }, `${u.spec.name} 각성 게이지 ${amount > 0 ? "+" : ""}${amount}`);
  };
  /** '자신 사망 시' 효과는 죽는 순간 (살아나는 사망 포함): 정산 ① 에서 부활·연속 발동보다 먼저 (사용자 2026-12-06, 시노부 극독) */
  /**
   * 불사가 만료·해제로 끝나 다시 죽을 때도 '자신 사망 시' 효과를 또 발동할지 (사용자 인게임 실험 대기, 2026-12-06).
   * 지금은 '사망은 사망' 으로 보고 발동. 실험 결과가 '안 나감' 이면 false 로
   */
  ctx.SELF_DEATH_ON_IMMORTALITY_END = true;
  /**
   * 스킬로 사망 아군 부활 (로지·유이·카린·클레미스 각성기·이브 처치 시). 불사 상태로 부활 = 생명력 1 고정 + 불사 버프,
   * '부활 시' 와 '불사 발동 시' 둘 다 발동(immortal 사건). 그냥 부활 = 생명력 N%, '부활 시' 만 (사용자 2026-12-06)
   */
  ctx.reviveUnitBySkill = (dead: UnitState, o: { hpRatio: number; immortalTurns?: number; authority?: boolean }): string => {
    dead.alive = true;
    dead.fifoMods = [];
    ctx.resetOnRevival(dead);
    syncUnitMaxHp(dead);
    if (o.authority) dead.authorityAvailable = true;
    if (o.immortalTurns) {
      dead.hp = 1;
      ctx.grantImmortalityBuff(dead, o.immortalTurns);
      ctx.watch?.emit({ type: "immortal", unit: dead });
      return `${dead.spec.name} 불사 상태로 부활 (생명력 1 고정, 불사 ${o.immortalTurns}턴)`;
    }
    dead.hp = Math.max(1, Math.floor(dead.maxHp * o.hpRatio));
    ctx.watch?.emit({ type: "revive", unit: dead });
    return `${dead.spec.name} 생명력 ${Math.round(o.hpRatio * 100)}%로 부활`;
  };
  /** 클레미스 각성기 '부활 시 / 불사 발동 시 행동 제어 면역': 살아난 아군에게만 */
  ctx.giveReviveCcImmune = (dead: UnitState, caster: UnitState, turns: number) => {
    ctx.addFifoMod(dead, caster.spec.unitId, { key: "revive_cc_immunity", label: "행동 제어 면역", kind: "buff", stat: "cc_immunity", value: 1, turns, baseChance: 100 });
  };
  /** 클레미스 각성기: 불사 부활은 공격형·마법형만, 나머지 형은 생명력 N% 부활 */
  ctx.skillImmortalTurnsFor = (skill: CompiledSkillSpec, dead: UnitState): number | undefined =>
    skill.reviveWithImmortalityTurns && (!skill.reviveImmortalRoles?.length || skill.reviveImmortalRoles.includes(String(dead.spec.role).replace(/형$/, "")))
      ? skill.reviveWithImmortalityTurns
      : undefined;
  /**
   * 패시브 '자신 부활 시' 자기 효과(무효화·각성 게이지·위장, 생존 칸 survival.revive): 부활·불사·불굴 어느 쪽으로 살아나도 (사용자 2026-12-06).
   * 대부분 원문이 전투당 1회라 한 번만 (부활 패시브는 어차피 1회)
   */
  ctx.applyReviveExtras = (u: UnitState) => {
    const rev = u.spec.survival.revive;
    const flag = u as UnitState & { _reviveExtrasUsed?: boolean };
    if (!rev || flag._reviveExtrasUsed) return;
    flag._reviveExtrasUsed = true;
    if (rev.nullifyHits) u.nullifyHitsRemaining = Math.max(u.nullifyHitsRemaining, rev.nullifyHits);
    if (rev.awGaugeGain) ctx.queueEffectGaugeChange(u, rev.awGaugeGain, "부활 시 각성 게이지 증가");
    if (rev.camouflageTurns) {
      ctx.addFifoMod(u, u.spec.unitId, {
        key: "revive_camouflage",
        label: "위장",
        kind: "buff",
        stat: "camouflage",
        value: 1,
        turns: rev.camouflageTurns,
        baseChance: 100,
      });
    }
  };
  ctx.emitSelfDeath = (u: UnitState) => ctx.watch?.emit({ type: "death", unit: u, scope: "self" });

  ctx.killUnitFromImmortalityLoss = (
    target: UnitState,
    reasonDetail: string,
    killer?: UnitState | null,
    /** 불사 버프가 만료·해제·턴 감소로 끝나 죽는 경우 (즉사 등은 false) */
    immortalityEnd = false
  ) => {
    if (!target.alive) return;
    // PvE 공성전 3라운드 적군: HP 하한이 있으면 즉사·불사 해제 등으로도 죽지 않고 하한에서 멈춤
    const pveFloor = target.spec.pve?.hpFloorRatio;
    if (pveFloor) {
      target.hp = Math.min(target.hp, Math.max(1, Math.ceil(target.maxHp * pveFloor)));
      ctx.pushLog("survival", `${target.spec.name} 생명력 하한`, `${reasonDetail} → 최대 생명력 ${Math.round(pveFloor * 100)}%에서 멈춤 (사망 없음)`, target);
      return;
    }
    // 불사가 버프 제거·만료로 풀려 사망 → 아직 불굴이 남아 있으면 사망 후 불굴로 부활 (사용자 2026-12-06)
    if (
      target.spec.survival.indomitable &&
      !(target as UnitState & { _indomUsed?: boolean })._indomUsed &&
      !target.fifoMods.some((m) => m.stat === "eternal_death")
    ) {
      target.immortalityTurnsRemaining = 0;
      ctx.wipeOnDeath(target);
      ctx.basicQueueOnDeath(target);
      ctx.applyDeathAwakeningLoss(target);
      ctx.pushLog("death", `${target.spec.name} 불사 해제`, `${reasonDetail} → 불굴로 부활`, target);
      if (!immortalityEnd || ctx.SELF_DEATH_ON_IMMORTALITY_END) ctx.emitSelfDeath(target);
      const emitInd = ctx.activateIndomitable(target);
      ctx.queue.pushActionIrq(1, ctx.markPendingRevival(target, emitInd), target, `${target.spec.name} 불굴`, "indomitable");
      ctx.queue.queueDeathSettle(target);
      return;
    }
    target.hp = 0;
    target.alive = false;
    target.shield = 0;
    target.shieldMax = 0;
    target.immortalityTurnsRemaining = 0;
    target.allDamageImmuneTurns = 0;
    target.deathCount += 1;
    const deadBackflows = target.fifoMods.filter((m) => m.stat === "mana_backflow");
    target.fifoMods = [];
    if (deadBackflows.length) ctx.transferBackflow(target, deadBackflows, "사망");
    ctx.basicQueueOnDeath(target);
    ctx.applyDeathAwakeningLoss(target);
    if (killer) killer.kills += 1;
    const emit = () => {
      ctx.pushLog("death", `${target.spec.name} 사망`, reasonDetail, target);
      ctx.checkSurvivorCamouflageStrip(target.spec.side);
      if (target.transformBuff) ctx.setTransform(target, null); // 사망 시 교체 해제
      if (!immortalityEnd || ctx.SELF_DEATH_ON_IMMORTALITY_END) ctx.watch?.emit({ type: "death", unit: target, scope: "self" });
      ctx.queue.queueDeathSettle(target);
    };
    if (ctx.queue.activeStackQueue) ctx.queue.activeStackQueue.push({ unit: target, run: emit });
    else emit();
  };

  /** 부활·불사·불굴 처리를 기다리는 영웅 (사망 상태지만 곧 살아남) */
  ctx.pendingRevival = new Set<UnitState>();
  ctx.markPendingRevival = (u: UnitState, fn: () => void) => {
    ctx.pendingRevival.add(u);
    return () => {
      ctx.pendingRevival.delete(u);
      fn();
    };
  };
  /** 전멸 판정용: 살아 있거나 부활·불사·불굴 대기 중인 영웅이 있는 편인가 */
  ctx.sideStanding = (side: SimSide) => ctx.units.some((u) => u.spec.side === side && (u.alive || ctx.pendingRevival.has(u)));
  ctx.SURVIVAL_NAME = { revive: "부활", immortality: "불사", indomitable: "불굴", authority: "권능" };
  /** 권능·부활·불사·불굴 후속: 설정이 없으면 권능은 macro op 끝난 뒤, 나머지는 행동 정산 ① */
  ctx.scheduleSurvival = (u: UnitState, kind: SurvivalKind, emitRaw: () => void) => {
    // 부활·불사·불굴로 살아날 예정인 영웅은 전멸 판정에서 살아 있는 것으로 본다 (마지막 1명 부활, 사용자 2026-12-07)
    const emit = kind === "authority" ? emitRaw : ctx.markPendingRevival(u, emitRaw);
    const t = u.spec.survivalTiming?.[kind] ?? SURVIVAL_DEFAULT_TIMING[kind];
    if (t) ctx.queue.runAtTiming(t, emit, u, `${u.spec.name} ${kind} 후속`);
    // 부활 실행·불사·불굴 처리 = 행동 정산 ① (그때까지 사망 상태: 젠이츠 2스로 처치 → 부활해도 같은 스킬 방깎 안 걸림)
    else ctx.queue.pushActionIrq(1, emit, u, `${u.spec.name} ${ctx.SURVIVAL_NAME[kind] ?? kind}`, kind);
    // 살아난 것도 '사망': 다른 영웅의 사망 반응은 죽은 행동의 정산 ② 에서 (부활 실행 뒤 따로 세지 않음)
    if (kind !== "authority") ctx.queue.queueDeathSettle(u);
  };

  /**
   * 사망 후 부활(부활·불사·불굴, 아군 부활 스킬) 때 초기화 (사용자 2026-12-06: 부활 = 패시브 다시 훑기).
   * - 고유 효과 중첩(귀면·사냥술·독 축적 등)은 0. 패시브에 적힌 [상시] 고유 효과(탄지로 6초월 내비치는 세계)는 유지
   * - 엔진 누적 카운터(customCounters)는 0. 편성 판정·방호 배정·성진우 레벨은 유지
   * - 감시표 카운터(N회 발동·N명 사망 등)는 유지 (사용자 2026-12-07: 바엘 사망 수는 부활 뒤에도 이어짐)
   * - '(전투당 1회)' 사용 기록은 유지
   */
  ctx.resetOnRevival = (u: UnitState) => {
    ctx.basicQueueOnRevive(u); // 전장에 돌아온 순서대로 평타 대기열 맨 뒤 (사용자 2026-12-08)
    const passiveKeys = new Set(u.spec.passivePermanentMods.map((m) => m.key));
    u.permanentMods = u.permanentMods.filter((m) => !m.groupKey.startsWith("custom_") || passiveKeys.has(m.key));
    const kept: Record<string, number> = {};
    for (const [ck, cv] of Object.entries(u.customCounters)) {
      if (ck.startsWith("start_role_") || ck === "guarded_by_slot" || ck === "level_up") kept[ck] = cv;
    }
    u.customCounters = kept;
    ctx.watch?.resetCounters(u);
  };
}
