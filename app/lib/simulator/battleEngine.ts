import { computeShieldValue, computeUnitCombatSnapshot, isUnitCrowdControlled } from "./formulas";
import { onBattleStartHeroHook } from "./heroHooks";
import { createWatchTable } from "./opWatch";
import { SeededRng } from "./prng";
import {
  BattleResult,
  CompiledSkillSpec,
  CompiledTeamSpec,
  DEFAULT_SIM_TUNING,
  SimTuningConfig,
  UnitState,
} from "./simTypes";
import { registerEffectDictionary } from "./effectSubOps";
import { buildSnapshot, makeUnitState } from "./battle/unitState";
import type { BattleContext, BattleQueue, BattleQueueOp } from "./battle/context";
import { installEffectRules } from "./battle/effectRules";
import { installQueue } from "./battle/queue";
import { installLog } from "./battle/log";
import { installMods } from "./battle/mods";
import { installSurvival } from "./battle/survival";
import { installRecovery } from "./battle/recovery";
import { installDispel } from "./battle/dispel";
import { installGauge } from "./battle/gauge";
import { installCounters } from "./battle/counters";
import { installDamage } from "./battle/damage";
import { installTransform } from "./battle/transform";
import { installTargeting } from "./battle/targeting";
import { installSkillOps } from "./battle/skillOps";
import { installSkillExec } from "./battle/skillExec";
import { installPets } from "./battle/pets";
import { installTurn } from "./battle/turn";
export { canCastSkill } from "./battle/unitState";


export function runNvsNBattle(params: {
  allyTeam: CompiledTeamSpec;
  enemyTeam: CompiledTeamSpec;
  seed?: number;
  tuning?: Partial<SimTuningConfig>;
  captureSnapshots?: boolean;
}): BattleResult {
  const ctx = {} as BattleContext;
  ctx.params = params;
  ctx.queue = {} as BattleQueue;
  // 기능별 파일의 함수를 ctx 에 등록 (함수 만들기만 하고 실행은 안 함 → 순서 무관)
  installEffectRules(ctx);
  installQueue(ctx);
  installLog(ctx);
  installMods(ctx);
  installSurvival(ctx);
  installRecovery(ctx);
  installDispel(ctx);
  installGauge(ctx);
  installCounters(ctx);
  installDamage(ctx);
  installTransform(ctx);
  installTargeting(ctx);
  installSkillOps(ctx);
  installSkillExec(ctx);
  installPets(ctx);
  installTurn(ctx);
  // 효과 사전: 팀 스펙에 실려 온 것으로 등록 (컴파일과 다른 번들·워커에서 돌 때도 같게)
  ctx.dictList = [...(ctx.params.allyTeam.effectDict ?? []), ...(ctx.params.enemyTeam.effectDict ?? [])];
  if (ctx.dictList.length) registerEffectDictionary(ctx.dictList);
  // 시간 초과: 길드전 3대3 210초, 결투장 5대5 300초 (사용자 확인 2026-12-05)
  ctx.bigTeam = Math.max(ctx.params.allyTeam.units.length, ctx.params.enemyTeam.units.length) > 3;
  ctx.tuning = {
    ...DEFAULT_SIM_TUNING,
    timeoutSec: ctx.bigTeam ? 300 : 210,
    ...(ctx.params.tuning ?? {}),
  };
  ctx.seed = ctx.params.seed ?? 12345;
  ctx.rng = new SeededRng(ctx.seed);
  ctx.captureSnapshots = ctx.params.captureSnapshots ?? true;
  ctx.snapshotDispelRules = { ...(ctx.params.enemyTeam.dispelRules ?? {}), ...(ctx.params.allyTeam.dispelRules ?? {}) };

  ctx.units = [
    ...ctx.params.allyTeam.units.map(makeUnitState),
    ...ctx.params.enemyTeam.units.map(makeUnitState),
  ];

  // Remaining pending reservations per side (mutated as cast or cancelled)
  ctx.pendingReserved = {
    ally:
      ctx.params.allyTeam.controlMode === "full_ai"
        ? []
        : [...ctx.params.allyTeam.reservedSkillIds],
    enemy:
      ctx.params.enemyTeam.controlMode === "full_ai"
        ? []
        : [...ctx.params.enemyTeam.reservedSkillIds],
  };

  ctx.logs = [];
  ctx.turn = 0;
  // 감시표(CAM): hookRt 를 만든 뒤 채운다. 사건 지점에서 watch?.emit(...) 으로 알린다
  ctx.watch = null;
  ctx.elapsedSec = 0;
  ctx.stepIdx = 0;
  /** 로그 표시용: 추가 행동(엄호·반격·연속 발동 등) 안쪽 깊이, 차례 단계 머리말 */
  ctx.logExtraDepth = 0;
  ctx.logPhasePrefix = "";
  /**
   * 행동 정산 (사용자 규칙 2026-12-06): 한 행동(자기 차례 기본 공격·스킬, 연속 발동·조건 발동·추가타·반격 등 끼어든 행동 하나하나)
   * 중에 생긴 반응은 바로 하지 않고 이 묶음에 모았다가, 그 행동이 끝난 직후 한꺼번에 큐 맨 앞(IRQ)에 올린다.
   * 묶음 안 순서: ① 생존 후속(부활 실행·부활/불사/불굴 시 발동·CC 걸릴 시) ② 공격 쪽 후속(연속 발동) ③ 상태 변화 반응
   * (아군·적군 사망 시, HP N% 이하 등). 같은 칸은 속공 높은 순 → 진형 순. 묶음에서 나온 일도 각자 하나의 행동이라
   * 거기서 생긴 반응(파생 IRQ)은 다시 맨 위로. 'N회 발동/적중당할 시'·반격·엄호·협공·'발동 시 아래 효과'는 EQ(맨 뒤).
   */
  ctx.queue.actionBatch = [];
  ctx.queue.actionSeq = 0;
  /** 턴 번호: 스킬 턴·기본 공격 턴마다 +1 (감시표 '턴당 N회') */
  ctx.phaseSeq = 0;
  ctx.reactionDepth = 0;

  ctx.activeEffectNotes = null;
  ctx.queue.activeStackQueue = null;
  // 발동 시점 검토(opTiming.ts): 지금 실행 중인 상대 스킬의 macro op 끝 / 스킬 전체 끝에 실행할 일
  ctx.queue.currentMacroEnd = null;
  ctx.queue.currentSkillEnd = null;
  ctx.queue.activeInterruptQueue = null;
  ctx.queue.activePostQueue = null;
  ctx.activeTurnCounteredSides = null;
  ctx.activeCounterEligibleExtras = null;
  /** 이번 행동의 적중 기록: 방호로 피해가 옮겨간 방호자(면역으로 0이어도), 피해를 실제로 받은 대상(보호막 포함) */
  ctx.activeHitTrack = null;
  ctx.queue.activeQueuePhase = "init";


  ctx.queue.activeQueueSource = "stage0";
  ctx.queue.activeInterruptTagged = null;
  ctx.queue.activeEnqueueTagged = null;

  ctx.queue.queueDepth = 0;
  ctx.queue.opRanAction = false;

  /**
   * 방호·링크 전이 피해 정산 (사용자 2026-12-07): 피해 op 하나의 직접 타격이 모두 끝난 뒤, 그 macro op 끝 큐에서
   * (권능 후속·HP N% 이하 반응 다음에) 타수 순서대로 넣는다. 권능의 '같은 공격 남은 피해로 사망 X' 는 직접 타격만 → 전이 피해는
   * 권능 보호막을 깎고 넘치면 사망(부활·불사·불굴로 이어짐). 정산 중에 새로 터진 권능은 정산 안의 다음 전이 피해를 막음
   */
  ctx.activeTransferDefer = null;
  /** 정산 시작 전에 이미 권능으로 버티던 영웅: 전이 피해는 권능 보호(권능 유지)를 받지 않음 */
  ctx.transferBypass = null;

  /** elapseCooldowns 는 아래에서 정의 (개전 큐에서 executeSkill 이 먼저 불릴 수 있어 훅으로 연결) */
  ctx.elapseHook = null;

  ctx.hookRt = {
    applyEffectGrants: ctx.applyEffectGrants,
    applyStatusMod: ctx.applyStatusMod,
    units: ctx.units,
    rng: ctx.rng,
    turn: ctx.turn,
    elapsedSec: ctx.elapsedSec,
    addFifoMod: ctx.addFifoMod,
    addPermMod: ctx.addPermMod,
    applyHeal: ctx.applyHeal,
    applyShield: ctx.applyShield,
    applyDirectFixedDamage: ctx.applyDirectFixedDamage,
    reduceCooldowns: ctx.reduceCooldowns,
    increaseCooldowns: ctx.increaseCooldowns,
    // 패시브·스킬 op 의 각성 게이지 증감 = 자원 → 발동 순간 적재에 등록 (opClass.ts, 사용자 2026-12-07)
    gainAwakening: (target: UnitState, amount: number, label?: string) => ctx.queueEffectGaugeChange(target, amount, label ?? "효과"),
    cleanseCC: ctx.cleanseCC,
    triggerFreeSkill: ctx.triggerFreeSkill,
    enqueueInterrupt: (fn, ownerUnitId, label) => {
      ctx.queue.pushInterruptOp(fn, ownerUnitId, label);
    },
    enqueuePostAction: (fn, ownerUnitId, label) => {
      ctx.queue.pushEnqueueOp(fn, ownerUnitId, label);
    },
    pushActionIrq: (tier, fn, ownerUnitId, label) => {
      const u = ownerUnitId ? ctx.units.find((x) => x.spec.unitId === ownerUnitId) : undefined;
      ctx.queue.pushActionIrq(tier, fn, u, label ?? "반응");
    },
    pushLog: (kind, title, detail, actor) => ctx.pushLog(kind, title, detail, actor),
    addEffectNote: (kind, text) => {
      ctx.activeEffectNotes?.push({ kind, text });
    },
  };
  ctx.watch = createWatchTable({
    ...ctx.hookRt,
    getTurn: () => ctx.turn,
    getPhase: () => ctx.phaseSeq,
    dispelAllyDebuffs: ctx.dispelAllyDebuffs,
    runAtTiming: ctx.queue.runAtTiming,
  });

  // =========================================================
  // STAGE 0: Game Start Passives -> Starting Turn Buffs -> First Turn Coin
  // =========================================================
  ctx.allySpeed = ctx.params.allyTeam.totalSpeed;
  ctx.enemySpeed = ctx.params.enemyTeam.totalSpeed;
  /* ctx.firstSkillSide 는 아래에서 채움 */
  if (ctx.allySpeed > ctx.enemySpeed) ctx.firstSkillSide = "ally";
  else if (ctx.enemySpeed > ctx.allySpeed) ctx.firstSkillSide = "enemy";
  else ctx.firstSkillSide = ctx.rng.chance(50) ? "ally" : "enemy";

  ctx.secondSkillSide = ctx.firstSkillSide === "ally" ? "enemy" : "ally";
  ctx.sideOrder =
    ctx.tuning.sameSlotOrder === "first_turn_team"
      ? [ctx.firstSkillSide, ctx.secondSkillSide]
      : ["ally", "enemy"];

  // 전투 시작 [상시] 패시브 적용 순서는 진형 슬롯 오름차순 -> sideOrder
  // 사용자 규칙: 개전 때 속공이 높은 편이 진형 순서대로 버프 → 낮은 편 버프 → 모두 끝나면 서로 개전 디버프
  ctx.initUnitsSorted = [...ctx.units].sort((a, b) => {
    const so = ctx.sideOrder.indexOf(a.spec.side) - ctx.sideOrder.indexOf(b.spec.side);
    if (so !== 0) return so;
    return a.spec.slot - b.spec.slot;
  });
  ctx.applyTeamPetAndAuras(ctx.params.allyTeam);
  ctx.applyTeamPetAndAuras(ctx.params.enemyTeam);
  // =========================================================
  // 전투 시작 페이즈: [상시] 패시브(Pre) -> 전투 시작 시 패시브·펫 응원(Enqueue) (턴 소모 없음)
  // =========================================================
  ctx.pushLog(
    "init",
    "전투 시작",
    `아군 속공 ${ctx.allySpeed} vs 적군 속공 ${ctx.enemySpeed} -> 선공: ${ctx.firstSkillSide === "ally" ? "아군" : "적군"}`
  );

  ctx.initQueueOps = [
    {
      source: "stage0",
      label: "전투 시작 · [상시] 패시브 & 팀 오라 적재 (Pre)",
      run: () => {
        ctx.applyPetTurnBasedStartMods(ctx.params.allyTeam);
        ctx.applyPetTurnBasedStartMods(ctx.params.enemyTeam);
        // 편성 조건(예: 공격형 3명 이상 편성 시)이 붙은 상시 패시브·오라: 개전 시 같은 편 형 수로 판정 (역할 지원 보너스 포함)
        const roleOkAtStart = (u: UnitState, req?: { role: string; minCount: number }) => {
          if (!req) return true;
          const allies = ctx.units.filter((x) => x.spec.side === u.spec.side);
          const raw = allies.filter((a) => a.spec.role.includes(req.role)).length;
          const sup = allies.some((a) => a.spec.hasRoleSupportBonus) && raw >= (allies.length <= 3 ? 2 : 3) ? 1 : 0;
          return raw + sup >= req.minCount;
        };
        for (const u of ctx.initUnitsSorted) {
          for (const pm of u.spec.passivePermanentMods) {
            if (pm.requireAllyRole && !roleOkAtStart(u, pm.requireAllyRole)) {
              u.permanentMods = u.permanentMods.filter((m) => m.key !== pm.key);
            }
          }
          const nReq = u.spec.survival.nullifyRequireAllyRole;
          if (nReq && !roleOkAtStart(u, nReq)) u.nullifyHitsRemaining = 0;
          // 편성 조건 축복 (여포): 형 수가 맞으면 축복 상한 (반지 축복이 더 낮으면 그 값)
          const bc = u.spec.survival.blessingConditional;
          if (bc && roleOkAtStart(u, bc.requireAllyRole)) {
            const capPct = Math.round(Math.min(u.spec.survival.blessingRatio ?? 1, bc.ratio) * 100);
            ctx.addPermMod(u, { key: "survival_blessing", groupKey: "passive_blessing", label: `축복 (피해 상한 ${capPct}%)`, kind: "buff", stat: "blessing_cap_pct", value: capPct });
          }
        }
        for (const u of ctx.initUnitsSorted) {
          for (const aura of u.spec.passiveTeamAuras) {
            if (aura.mod.requireAllyRole && !roleOkAtStart(u, aura.mod.requireAllyRole)) continue;
            const topAtk =
              aura.target === "allies_highest_atk"
                ? ctx.units
                    .filter((x) => x.spec.side === u.spec.side && (aura.includeSelf || x !== u))
                    .map((x) => ({ x, atk: computeUnitCombatSnapshot(x).atk }))
                    .sort((a, b) => b.atk - a.atk)
                    .slice(0, Math.max(1, aura.topCount ?? 1))
                    .map((e) => e.x)
                : null;
            const targets = ctx.units.filter((x) => {
              if (topAtk) return topAtk.includes(x);
              if (aura.target === "all_allies") {
                if (x.spec.side !== u.spec.side) return false;
                // '아군(자신, 방어형, 지원형)': 그 형 아군 + 자신
                if (aura.allyRoles?.length) return (aura.includeSelf && x === u) || aura.allyRoles.some((r) => x.spec.role.includes(r));
                return true;
              }
              if (aura.target === "allies_front") return x.spec.side === u.spec.side && x.spec.row === "front";
              if (aura.target === "allies_back") return x.spec.side === u.spec.side && x.spec.row === "back";
              if (aura.target === "enemies_atk_mag") {
                return x.spec.side !== u.spec.side && (x.spec.role.includes("공격") || x.spec.role.includes("마법"));
              }
              if (aura.target === "enemies_def_sup_uni") {
                return (
                  x.spec.side !== u.spec.side &&
                  (x.spec.role.includes("방어") || x.spec.role.includes("지원") || x.spec.role.includes("만능"))
                );
              }
              return x.spec.side !== u.spec.side;
            });
            for (const t of targets) {
              ctx.addPermMod(t, {
                key: `${u.spec.heroId}_aura_${aura.mod.key}`,
                groupKey: `aura_${aura.mod.stat}`,
                label: `${u.spec.name} ${aura.mod.label}`,
                kind: aura.mod.kind === "debuff" ? "debuff" : "buff",
                stat: aura.mod.stat,
                value: aura.mod.value,
              });
            }
          }
          onBattleStartHeroHook(ctx.hookRt, u);
        }
        // Record battle-start effective role counts per side (for e.g. 라드그리드 5공격형 조건)
        for (const side of ["ally", "enemy"] as const) {
          const sideUnits = ctx.units.filter((x) => x.spec.side === side);
          // 아군 역할 지원(하연·클레미스): 같은 형이 5인 3명·3인 2명 이상이면 1명 더 (상세 원문)
          const hasSupport = sideUnits.some((x) => x.spec.hasRoleSupportBonus);
          for (const role of ["공격", "마법", "방어", "지원", "만능"]) {
            const raw = sideUnits.filter((x) => x.spec.role.includes(role)).length;
            const cnt = raw + (hasSupport && raw >= (sideUnits.length <= 3 ? 2 : 3) ? 1 : 0);
            for (const u of sideUnits) {
              u.customCounters[`start_role_${role}`] = cnt;
            }
          }
          // Filter out Macro-Ops whose battle-start ally role condition is not met
          for (const u of sideUnits) {
            const filterSkillMacroCond = (sk: CompiledSkillSpec | null | undefined) => {
              if (!sk?.microOps || sk.microOps.length === 0) return;
              sk.microOps = sk.microOps.filter((op) => {
                const cond = op.macroCondition;
                if (!cond || cond.type !== "ally_role_min" || !cond.role) return true;
                const roles = cond.roles?.length ? cond.roles : [cond.role];
                return roles.every((r) => (u.customCounters[`start_role_${r.replace(/형$/, "")}`] ?? 0) >= (cond.minCount ?? 3));
              });
            };
            filterSkillMacroCond(u.spec.basicSkill);
            filterSkillMacroCond(u.spec.counterSkill);
            filterSkillMacroCond(u.spec.awakeningSkill);
            filterSkillMacroCond(u.spec.passiveSkill);
            for (const act of u.spec.activeSkills) filterSkillMacroCond(act);
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 전투 시작 시 패시브 적재 (Enqueue)",
      run: () => {
        // 전투 시작 시 영웅 고유 효과 op (독 축적 3중첩 등): 감시표가 실행
        ctx.watch?.emit({ type: "battle_start" });
        // 방호 대상 배정 (패시브 '방호 [상시]', 사용자 규칙): 진형 번호 앞 방호자부터, 이미 방호받는 대상 제외, 자신 제외
        for (const g of [...ctx.units].filter((u) => u.spec.guard).sort((a, b) => a.spec.slot - b.spec.slot)) {
          const gs = g.spec.guard!;
          let pool = ctx.units.filter(
            (a) =>
              a.alive &&
              a.spec.side === g.spec.side &&
              a !== g &&
              (gs.row === "any" || a.spec.row === gs.row) &&
              (!gs.role || a.spec.role.includes(gs.role)) &&
              !a.permanentMods.some((m) => m.stat === "guard_protected")
          );
          pool.sort((a, b) => a.spec.slot - b.spec.slot);
          if (gs.random) {
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(ctx.rng.next() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
          }
          pool = pool.slice(0, gs.count);
          if (gs.condRole) pool = pool.filter((a) => a.spec.role.includes(gs.condRole!));
          for (const a of pool) {
            a.customCounters["guarded_by_slot"] = g.spec.slot;
            a.fifoMods = a.fifoMods.filter((m) => m.stat !== "link");
            ctx.addPermMod(a, { key: `${g.spec.heroId}_guard`, groupKey: "passive_guard", label: `${g.spec.name} 방호`, kind: "buff", stat: "guard_protected", value: 1 });
          }
          if (pool.length) ctx.pushLog("passive_proc", `${g.spec.name} 방호`, pool.map((a) => a.spec.name).join(", "), g);
        }
        for (const u of ctx.initUnitsSorted) {
          const s = u.spec.survival;
          if (u.spec.hasRoleSupportBonus && !u.permanentMods.some((m) => m.stat === "role_support")) {
            ctx.addPermMod(u, { key: "role_support", groupKey: "passive_role_support", label: "아군 역할 지원", kind: "buff", stat: "role_support", value: 1 });
          }
          if (s.painEndurance && !u.permanentMods.some((m) => m.stat === "pain_endurance")) {
            ctx.addPermMod(u, { key: "survival_pain_endurance", groupKey: "passive_pain_endurance", label: "고통 감내", kind: "buff", stat: "pain_endurance", value: 1 });
          }
          if (s.blessingRatio && !u.permanentMods.some((m) => m.stat === "blessing_cap_pct")) {
            const capPct = Math.round(s.blessingRatio * 100);
            ctx.addPermMod(u, {
              key: "survival_blessing",
              groupKey: "passive_blessing",
              label: `축복 (피해 상한 ${capPct}%)`,
              kind: "buff",
              stat: "blessing_cap_pct",
              value: capPct,
            });
          }
          if (s.startingShieldRatio) {
            const snap = computeUnitCombatSnapshot(u);
            const val = computeShieldValue({
              casterSnap: snap,
              casterMaxHp: u.maxHp,
              basis:
                s.startingShieldRatio.basis === "max_hp"
                  ? "caster_max_hp"
                  : s.startingShieldRatio.basis === "def"
                  ? "caster_def"
                  : "caster_atk",
              coeff: s.startingShieldRatio.coeff,
            });
            ctx.applyShield(u, val, s.startingShieldRatio.turns, u.spec.unitId, "개시 보호막");
          }
          if (s.startingCamouflageTurns && s.startingCamouflageTurns > 0) {
            ctx.addFifoMod(u, u.spec.unitId, {
              key: "starting_camouflage",
              label: "위장",
              kind: "buff",
              stat: "camouflage",
              value: 1,
              turns: s.startingCamouflageTurns,
              baseChance: 100,
            });
          }
          if (s.startingAllImmunityTurns && s.startingAllImmunityTurns > 0) {
            ctx.addFifoMod(u, u.spec.unitId, {
              key: "starting_all_immunity",
              label: "모든 피해 면역",
              kind: "buff",
              stat: "all_immunity",
              value: 1,
              turns: s.startingAllImmunityTurns,
              baseChance: 100,
              undispellable: Boolean(s.startingAllImmunityUndispellable),
            });
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 개전 디버프 (강자 주시·전뢰의 표식)",
      run: () => {
        // 개전 버프가 모두 끝난 뒤: 그 시점 공격력이 가장 높은 적 1명에게 표식 [상시]·해제 불가, 전투 동안 고정
        for (const u of ctx.initUnitsSorted) {
          const fm = u.spec.focusMark;
          if (!fm || !u.alive) continue;
          if (fm.requireAllyRole && (u.customCounters[`start_role_${fm.requireAllyRole.role}`] || 0) < fm.requireAllyRole.minCount) continue;
          const foes = ctx.units.filter((x) => x.alive && x.spec.side !== u.spec.side);
          if (foes.length === 0) continue;
          const t = [...foes].sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk)[0];
          ctx.focusMarkTarget.set(u.spec.unitId, t);
          ctx.addPermMod(t, {
            key: `${u.spec.heroId}_focus_mark`,
            groupKey: `focus_mark_${u.spec.unitId}`,
            label: fm.name,
            kind: "debuff",
            stat: "focus_mark",
            value: 1,
          });
          for (const st of fm.stats) {
            ctx.addPermMod(t, {
              key: `${u.spec.heroId}_focus_mark_${st.stat}`,
              groupKey: `focus_mark_${st.stat}`,
              label: `${fm.name} ${st.label}`,
              kind: "debuff",
              stat: st.stat,
              value: st.value,
            });
          }
          ctx.pushLog("passive_proc", `${u.spec.name} ${fm.name}`, t.spec.name, u);
        }
      },
    },
  ];
  ctx.queue.runSingleTurnQueue(ctx.initQueueOps);

  // =========================================================
  // Skill picker: Reservation FIFO (auto-cancel uncastable) -> AI Fallback
  // =========================================================
  ctx.teamAwakeningLockSkillTurns = { ally: 0, enemy: 0 };

  ctx.elapseHook = ctx.elapseCooldowns;

  // =========================================================
  // MAIN LOOP: Skill -> Basic -> Basic (Speed Round-Robin)
  // =========================================================
  ctx.nextSkillSide = ctx.firstSkillSide;
  ctx.basicQueue = [];

  ctx.resultOutcome = {
    winner: "draw",
    reason: "timeout",
  };

  while (!ctx.isBattleOver()) {
    ctx.hookRt.turn = ctx.turn;
    ctx.phaseSeq += 1; // 스킬 턴

    // 1. Team Skill Phase (alternating sides: 선공 -> 후공 -> 선공...)
    const skillChoice = ctx.pickSkillForSide(ctx.nextSkillSide);
    if (skillChoice) {
      ctx.pushLog(
        "turn_start",
        `[스킬 차례] ${skillChoice.caster.spec.name} [${skillChoice.skill.name}]`,
        `${skillChoice.caster.spec.name} 스킬 차례 (턴 시작·종료 없음, 지속 효과는 기본 공격 차례에만 정산)`,
        skillChoice.caster
      );
      const scCaster = skillChoice.caster;
      const scSkill = skillChoice.skill;
      let skillDeclareBlocked = false;
      // 각성 패시브 영웅(아리스): 스킬로 오르는 각성 게이지는 스킬 선언 시점 → 그 스킬부터 각성 효과(방어 무시 40%) 적용.
      // 기본 공격 게이지와 다른 영웅은 그대로 턴 끝 (사용자 2026-12-06)
      // 스킬 +45 는 모든 영웅 선언 때 (사용자 2026-12-07, 예전엔 아리스만 선언·나머지 차례 끝)
      const gaugeAtDeclare = scSkill.slot !== "awakening";
      const skillStage0Ops: BattleQueueOp[] = [
        {
          source: "stage0",
          label: `${scCaster.spec.name} 스킬 선언 [${scSkill.name}]`,
          ownerUnitId: scCaster.spec.unitId,
          run: () => {
            if (!scCaster.alive || isUnitCrowdControlled(scCaster)) {
              skillDeclareBlocked = true;
              return;
            }
            ctx.pushLog("declare", `[행동] ${scCaster.spec.name} 스킬 선언 [${scSkill.name}]`, `선언 → 공격 (선언 때 효과가 있으면 이 줄과 피해 사이에 찍힘)`, scCaster);
            if (gaugeAtDeclare) ctx.gainAwakening(scCaster, ctx.tuning.skillGaugeGain, true);
            ctx.declareAttack(scCaster, false, scSkill.slot === "skill1" || scSkill.slot === "skill2" || scSkill.slot === "awakening");
            if (
              scCaster.spec.nullifyOnDeclare &&
              scCaster.spec.nullifyOnDeclare.skill > 0 &&
              ctx.declareRoleOk(scCaster) &&
              !scSkill.skillId.includes("_chain") &&
              !scSkill.skillId.includes("_yungun_aoe")
            ) {
              const nd = scCaster.spec.nullifyOnDeclare;
              ctx.hookRt.enqueueInterrupt(() => {
                if (!scCaster.alive) return;
                scCaster.nullifyHitsRemaining = Math.min(nd.max, scCaster.nullifyHitsRemaining + nd.skill);
                ctx.pushLog(
                  "pre_passive",
                  `${scCaster.spec.name} 피해 무효화 증가`,
                  `스킬 선언 → 피해 무효화 +${nd.skill} (${scCaster.nullifyHitsRemaining}/${nd.max})`,
                  scCaster
                );
              }, scCaster.spec.unitId, `${scCaster.spec.name} 피해 무효화 +${nd.skill}`);
            }
          },
        },
        ...ctx.buildSkillMicroOps(scCaster, scSkill, {
          shouldSkip: () => skillDeclareBlocked,
        }),
      ];
      if (ctx.captureSnapshots && ctx.logs.length > 0) {
        const turnLog = ctx.logs[ctx.logs.length - 1];
        if (turnLog.kind === "turn_start") {
          turnLog.queueTrace = {
            remainingOps: skillStage0Ops.map((q) => ({ label: q.label ?? q.source, source: q.source })),
          };
        }
      }
      const skillActionId = ++ctx.queue.actionSeq; // 스킬 선언 + 스킬 op 전체가 한 행동
      for (const o of skillStage0Ops) o.actionId = skillActionId;
      ctx.queue.runSingleTurnQueue(skillStage0Ops);
      if (skillChoice.skill.slot === "awakening" && !skillChoice.skill.isAwakeningPassive) {
        ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] = 2;
      } else {
        if (ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] > 0) {
          ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] -= 1;
        }
      }
      ctx.elapseCooldowns(ctx.tuning.dtSkillSec);
      ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
    } else {
      // 사용 가능한 스킬이 없거나 예약 스킬이 쿨타임 중이면 스킬 턴을 넘기고 글로벌 쿨타임을 진행
      if (ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] > 0) {
        ctx.teamAwakeningLockSkillTurns[ctx.nextSkillSide] -= 1;
      }
      ctx.elapseCooldowns(ctx.tuning.dtSkipSec);
      ctx.nextSkillSide = ctx.nextSkillSide === "ally" ? "enemy" : "ally";
    }

    if (ctx.isBattleOver()) break;

    // 2. Two Basic Attacks Phase: 1st basic on even turn (e.g. 0턴), 2nd basic on odd turn (e.g. 1턴)
    for (let b = 0; b < 2; b++) {
      if (b === 1) {
        ctx.turn += 1;
        ctx.hookRt.turn = ctx.turn;
      }
      if (ctx.isBattleOver()) break;
      if (ctx.basicQueue.length === 0) ctx.refillBasicQueue();

      let nextUnit: UnitState | undefined;
      while (ctx.basicQueue.length > 0) {
        const uid = ctx.basicQueue.shift()!;
        const found = ctx.units.find((u) => u.spec.unitId === uid && u.alive);
        if (found) {
          nextUnit = found;
          break;
        }
      }
      if (!nextUnit) {
        ctx.refillBasicQueue();
        const uid = ctx.basicQueue.shift();
        if (uid) nextUnit = ctx.units.find((u) => u.spec.unitId === uid && u.alive);
      }
      if (nextUnit) {
        ctx.phaseSeq += 1; // 기본 공격 턴
        ctx.runPersonalTurn(nextUnit);
      }
    }
    ctx.turn += 1;
    ctx.hookRt.turn = ctx.turn;
  }

  ctx.pushLog(
    "end",
    ctx.resultOutcome.winner === "ally" ? "아군 승리" : ctx.resultOutcome.winner === "enemy" ? "적군 승리" : "무승부",
    `${ctx.resultOutcome.reason === "wipeout" ? "전멸" : "시간 초과"} (${ctx.turn}턴, ${Math.round(ctx.elapsedSec)}초)`
  );

  return {
    seed: ctx.seed,
    winner: ctx.resultOutcome.winner,
    reason: ctx.resultOutcome.reason,
    firstSkillSide: ctx.firstSkillSide,
    totalTurns: ctx.turn,
    elapsedSec: Math.round(ctx.elapsedSec * 10) / 10,
    logs: ctx.logs,
    finalSnapshots: buildSnapshot(ctx.units, ctx.snapshotDispelRules),
    unitStats: ctx.units.map((u) => ({
      unitId: u.spec.unitId,
      side: u.spec.side,
      name: u.spec.name,
      imagePath: u.spec.imagePath,
      alive: u.alive,
      hpRatio: Math.round((u.hp / Math.max(1, u.maxHp)) * 1000) / 10,
      damageDealt: u.totalDamageDealt,
      healingDone: u.totalHealingDone,
      damageTaken: u.totalDamageTaken,
      kills: u.kills,
    })),
  };
}
