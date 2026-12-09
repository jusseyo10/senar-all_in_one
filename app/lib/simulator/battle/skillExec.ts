// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김, D 3단계에서 나눔): 스킬 실행(선언·적중 사건·반격 판정·스킬 본문)
// 스킬 본문(executeSkillBody) = 실행 상태 skillBodyRun.ts + 처리기 표 skillBodyTable.ts (처리기 skillBodySteps/Damage.ts)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { pickCounterattacker } from "../heroHooks";
import { CompiledSkillSpec, UnitState } from "../simTypes";
import { beginSkillBody, finishSkillBody, settleSkillBody } from "./skillBodyRun";
import { SKILL_BODY_STEPS } from "./skillBodyTable";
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
    // 반격 = 적중뿐 아니라 피격도 (사용자 2026-12-08 13:24Z: 아일린 부활 청천벽력에 맞고 밀리아 반격 → 윤건 연속 발동).
    // 조건 발동(passive: 청천벽력 같은 복제 스킬·추가타)은 적중은 아니지만 피격이라 반격 O. 연속 발동·반격 자체는 그대로 X
    if (reasonTag === "chain" || reasonTag === "counter") return;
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
    // 1) 행동 시간·시전·대상 고르기(실행 상태 r)  2) 처리기 표(skillBodyTable.ts) 차례로  3) 로그·상자 닫기  4) 정산
    const r = beginSkillBody(ctx, caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
    if (!r) return;
    for (const step of SKILL_BODY_STEPS) step.run(r);
    finishSkillBody(r);
    settleSkillBody(r);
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
    const prevExtraKind = ctx.logExtraKind;
    if (reasonTag === "counter") ctx.logExtraKind = kindName;
    try {
      ctx.executeSkillBody(caster, skill, reasonTag, overrideLabel, powerScale, forcedSingleTarget);
    } finally {
      ctx.logExtraDepth -= 1;
      ctx.logExtraKind = prevExtraKind;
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
    // PvE 라운드 개전 중 조건 발동 스킬(귀면 6중첩 등)은 새 라운드 첫 스킬 차례 뒤로 (사용자 2026-12-09)
    if (ctx.pve?.deferring) {
      (ctx.pve.deferredSkills ??= []).push({ caster, skill, reason, label, powerScale });
      ctx.pushLog("passive_proc", `${label} 대기`, `라운드 시작 처리 중 발동 → 새 라운드 첫 스킬 차례 뒤에 실행`, caster);
      return;
    }
    ctx.executeSkill(caster, skill, reason, label, powerScale, forcedTarget);
  };
}
