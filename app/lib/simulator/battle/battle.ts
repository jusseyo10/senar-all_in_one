// 전투 엔진 D 4단계: 한 단계씩 진행하는 입구 (Battle.step)
// - new Battle(params) 는 준비만 한다(유닛·팀 효과·감시표). 첫 step() 이 전투 시작(개전 큐)을 돌린다
// - step() 한 번 = 전투 시작 / 스킬 차례 하나 / 기본 공격 차례 하나 / 전투 끝(결과 줄) 중 하나
// - runNvsNBattle 은 step() 을 끝까지 부르는 껍데기. 계산·난수 순서는 예전 runNvsNBattle 과 한 줄도 다르지 않게 옮김
// - 순서: [준비] → start → (skill → basic → basic → 턴+1) 반복 → end

import { createWatchTable } from "../opWatch";
import { SeededRng } from "../prng";
import { BattleEventLog, BattleResult, CompiledTeamSpec, DEFAULT_SIM_TUNING, PveBattleConfig, SimSide, SimTuningConfig, UnitState } from "../simTypes";
import { registerEffectDictionary } from "../effectSubOps";
import { buildSnapshot, canCastSkill, makeUnitState } from "./unitState";
import { isUnitCrowdControlled } from "../formulas";
import type { BattleContext, BattleQueue } from "./context";
import { installEffectRules } from "./effectRules";
import { installQueue } from "./queue";
import { installLog } from "./log";
import { installMods } from "./mods";
import { installSurvival } from "./survival";
import { installRecovery } from "./recovery";
import { installDispel } from "./dispel";
import { installGauge } from "./gauge";
import { installCounters } from "./counters";
import { installDamage } from "./damage";
import { installTransform } from "./transform";
import { installTargeting } from "./targeting";
import { installSkillOps } from "./skillOps";
import { installSkillExec } from "./skillExec";
import { installPets } from "./pets";
import { installTurn } from "./turn";
import { installPve } from "./pve";
import { buildInitQueueOps } from "./battleStart";
import { runBasicTurn, runSkillTurn } from "./turnLoop";

export type BattleParams = {
  allyTeam: CompiledTeamSpec;
  /** PvE 면 1라운드 적군 */
  enemyTeam: CompiledTeamSpec;
  /** PvE(공성전): 2라운드부터의 적군·턴 상한 (lib/simulator/pve/siege.ts buildSiegeBattle). 없으면 PVP */
  pve?: PveBattleConfig;
  seed?: number;
  tuning?: Partial<SimTuningConfig>;
  captureSnapshots?: boolean;
  /** true 면 수동모드: 예약 스킬을 무시 (PvP는 아군·적군 모두 수동, PvE는 아군만 수동) */
  manualMode?: boolean;
};

/** step() 한 번이 한 일 */
export type BattleStepKind = "start" | "skill" | "basic" | "end";
export interface BattleStepResult {
  kind: BattleStepKind;
  /** 이 단계가 끝난 뒤의 턴 번호 */
  turn: number;
  /** 이 단계에서 새로 생긴 로그 줄 (사진 포함). 전체 로그는 battle.logs */
  newLogs: BattleEventLog[];
  /** true 면 전투 끝 (result() 로 결과를 받음) */
  done: boolean;
}

type Phase = "start" | "loop" | "skill" | "basic0" | "basic1" | "end" | "done";

export interface ManualSkillOption {
  side: SimSide;
  unitId: string;
  unitName: string;
  skillId: string;
  skillName: string;
  slot: "skill1" | "skill2" | "awakening";
  cooldownSec: number;
  canCast: boolean;
  failReason?: string;
}

export type AllyManualSkillOption = ManualSkillOption;

export interface ManualStepStatus {
  /** true 면 현재 pendingSide의 수동 스킬 선택 대기 중 */
  waitingForSkill: boolean;
  /** 하위 호환: waitingForSkill && pendingSide === "ally" */
  waitingForAllySkill: boolean;
  /** 현재 수동 선택 대기 중인 진영 ("ally" | "enemy" | null) */
  pendingSide: SimSide | null;
  done: boolean;
  turn: number;
  elapsedSec: number;
  round: number;
}

export class Battle {
  readonly ctx: BattleContext;
  private phase: Phase = "start";
  private finished: BattleResult | null = null;

  constructor(params: BattleParams) {
    const ctx = {} as BattleContext;
    this.ctx = ctx;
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
    installPve(ctx);
    // 효과 사전: 팀 스펙에 실려 온 것으로 등록 (컴파일과 다른 번들·워커에서 돌 때도 같게)
    ctx.dictList = [...(ctx.params.allyTeam.effectDict ?? []), ...(ctx.params.enemyTeam.effectDict ?? [])];
    if (ctx.dictList.length) registerEffectDictionary(ctx.dictList);
    // 시간 초과: 길드전 3대3 210초, 결투장 5대5 300초 (사용자 확인 2026-12-05)
    ctx.bigTeam = Math.max(ctx.params.allyTeam.units.length, ctx.params.enemyTeam.units.length) > 3;
    ctx.tuning = {
      ...DEFAULT_SIM_TUNING,
      timeoutSec: ctx.bigTeam ? 300 : 210,
      ...(ctx.params.tuning ?? {}),
      // PvE(공성전): 시간 초과 없음, 전체 라운드 통산 턴 상한(70)만
      ...(ctx.params.pve ? { timeoutSec: Number.POSITIVE_INFINITY, maxTurns: ctx.params.pve.maxTurns } : {}),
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
    // 수동모드(manualMode): PvP는 양 진영 예약 무시, PvE는 아군 예약 무시(적군은 PvE 우선순위 유지)
    const manualMode = Boolean(ctx.params.manualMode);
    const allyInitReserved =
      ctx.params.pve && ctx.params.allyTeam.reservedSkillIdsByRound
        ? (ctx.params.allyTeam.reservedSkillIdsByRound[1] ?? [])
        : ctx.params.allyTeam.reservedSkillIds;
    ctx.pendingReserved = {
      ally:
        manualMode || ctx.params.allyTeam.controlMode === "full_ai"
          ? []
          : [...allyInitReserved],
      enemy:
        (manualMode && !ctx.params.pve) || ctx.params.enemyTeam.controlMode === "full_ai"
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
     * 묶음 안 순서(사용자 2026-12-08): ① 생존 후속(부활 실행·부활/불사/불굴 시 발동·자신 사망 시·CC 걸릴 시) ② 사망·상태 변화 반응
     * (아군·적군 사망 시 등) ③ HP N% 이하·권능 후속(생명력 교환 등) ④ 공격 쪽 후속(연속 발동·처치 시). 같은 칸은 속공 높은 순 → 진형 순. 묶음에서 나온 일도 각자 하나의 행동이라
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
      // '라운드당 N회' = 라운드마다 (사용자 2026-12-09): PvE 는 공성전 라운드, PVP 는 한 라운드라 전투 전체 (예전 엔진 턴 기준 → 425판 결과 같음)
      getRound: () => ctx.pve?.round ?? 1,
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
    ctx.pveApplyEnemyBadges();
  }

  get done(): boolean {
    return this.phase === "done";
  }

  get logs(): BattleEventLog[] {
    return this.ctx.logs;
  }

  get turn(): number {
    return this.ctx.turn;
  }

  /** 다음 단계 하나를 진행한다. 이미 끝났으면 아무것도 안 하고 done=true 를 돌려줌 */
  step(): BattleStepResult {
    const ctx = this.ctx;
    const logStart = ctx.logs.length;
    let kind: BattleStepKind = "end";
    // "loop" 는 예전 while (!isBattleOver()) 확인 자리: 로그 없이 바로 다음 칸으로 넘어감
    while (this.phase !== "done") {
      const ph = this.phase;
      if (ph === "start") {
        kind = "start";
        this.runStart();
        this.phase = "loop";
        break;
      }
      if (ph === "loop") {
        // PvE: 라운드 적군 전멸이면 다음 라운드로 (새 라운드는 스킬 차례부터)
        if (ctx.pveTryNextWave()) continue;
        this.phase = ctx.isBattleOver() ? "end" : "skill";
        continue;
      }
      if (ph === "skill") {
        kind = "skill";
        runSkillTurn(ctx);
        ctx.pveRunDeferredSkills();
        // PvE: 스킬 차례에 라운드 클리어 → 턴 그대로 새 라운드 스킬 차례부터
        if (ctx.pveTryNextWave()) {
          this.phase = "loop";
          break;
        }
        // 스킬 차례 뒤 끝났으면 턴 번호를 올리지 않고 바로 끝 (예전 while 몸통의 break)
        this.phase = ctx.isBattleOver() ? "end" : "basic0";
        break;
      }
      if (ph === "basic0" || ph === "basic1") {
        kind = "basic";
        const b = ph === "basic0" ? 0 : 1;
        if (b === 1) {
          ctx.turn += 1;
          ctx.hookRt.turn = ctx.turn;
          ctx.pveOnTurn();
        }
        if (ctx.isBattleOver()) {
          // PvE: 70턴이 되면 그 턴은 아무 행동 없이 바로 끝 (턴 번호도 70 그대로, 사용자 2026-12-09)
          if (ctx.pve) {
            this.phase = "end";
            continue;
          }
          // 예전 for (b) 의 break → 턴 끝 처리 후 while 확인
          this.endRound();
          continue;
        }
        runBasicTurn(ctx);
        if (b === 0) {
          // PvE: 첫 기본 공격 차례에 라운드 클리어 → 이 턴을 쓴 것으로 치고(턴 +1) 새 라운드 스킬 차례부터
          if (ctx.pve && !ctx.units.some((u) => u.spec.side === "enemy" && u.alive) && !ctx.sideStanding("enemy") && ctx.pve.round <= ctx.pve.config.waves.length) {
            ctx.turn += 1;
            ctx.hookRt.turn = ctx.turn;
            ctx.pveOnTurn();
            this.phase = "loop";
            break;
          }
          this.phase = "basic1";
        } else this.endRound();
        break;
      }
      if (ph === "end") {
        kind = "end";
        this.finish();
        break;
      }
    }
    return { kind, turn: ctx.turn, newLogs: ctx.logs.slice(logStart), done: this.phase === "done" };
  }

  /** 끝날 때까지 진행하고 결과를 돌려줌 */
  runToEnd(): BattleResult {
    while (this.phase !== "done") this.step();
    return this.result();
  }

  /** 수동모드에서 해당 진영의 스킬 차례에 멈춰 입력을 기다려야 하는지 (PvP: 양 진영, PvE: 아군만) */
  private pausesForManualSide(side: SimSide): boolean {
    if (this.ctx.pve) return side === "ally";
    return side === "ally" || side === "enemy";
  }

  private buildManualStatus(pendingSide: SimSide | null): ManualStepStatus {
    const ctx = this.ctx;
    const waitingForSkill = pendingSide !== null;
    return {
      waitingForSkill,
      waitingForAllySkill: pendingSide === "ally",
      pendingSide,
      done: this.phase === "done",
      turn: ctx.turn,
      elapsedSec: Math.round(ctx.elapsedSec * 10) / 10,
      round: ctx.pve?.round ?? 1,
    };
  }

  /**
   * 실시간 수동 조작 (PvP: 아군+적군 모두, PvE: 아군만):
   * 선택된 스킬(또는 skip)을 실행한 뒤, 다음 수동 스킬 차례 또는 전투 종료까지 진행
   */
  stepUntilManualSkill(manualChoice?: { skillId: string } | "skip"): ManualStepStatus {
    const ctx = this.ctx;
    if (manualChoice && this.phase === "skill" && this.pausesForManualSide(ctx.nextSkillSide)) {
      ctx.manualSkillChoice = { side: ctx.nextSkillSide, choice: manualChoice };
      this.step();
    }
    let guard = 0;
    while (this.phase !== "done" && guard++ < 2000) {
      if (this.phase === "loop") {
        if (ctx.pveTryNextWave()) continue;
        this.phase = ctx.isBattleOver() ? "end" : "skill";
        continue;
      }
      if (this.phase === "skill" && this.pausesForManualSide(ctx.nextSkillSide)) {
        return this.buildManualStatus(ctx.nextSkillSide);
      }
      this.step();
    }
    return this.buildManualStatus(null);
  }

  /**
   * 수동모드 내 '자동 스킬' ON 토글용:
   * 현재 멈춰 있는 스킬 차례 1회를 AI로 자동 시전한 뒤, 다음 수동 스킬 차례(또는 전투 종료)까지 진행
   */
  stepAutoSkillTurn(): ManualStepStatus {
    const ctx = this.ctx;
    if (this.phase === "skill") {
      ctx.manualSkillChoice = null;
      this.step();
    }
    return this.stepUntilManualSkill(undefined);
  }

  /** 하위 호환: 아군 스킬 차례까지 진행 (PvE와 동일) */
  stepUntilAllySkill(manualChoice?: { skillId: string } | "skip"): ManualStepStatus {
    const ctx = this.ctx;
    if (manualChoice && this.phase === "skill" && ctx.nextSkillSide === "ally") {
      ctx.manualSkillChoice = { side: "ally", choice: manualChoice };
      this.step();
    }
    let guard = 0;
    while (this.phase !== "done" && guard++ < 2000) {
      if (this.phase === "loop") {
        if (ctx.pveTryNextWave()) continue;
        this.phase = ctx.isBattleOver() ? "end" : "skill";
        continue;
      }
      if (this.phase === "skill" && ctx.nextSkillSide === "ally") {
        return this.buildManualStatus("ally");
      }
      this.step();
    }
    return this.buildManualStatus(null);
  }

  /** 현재 시점 지정 진영(기본: 현재 대기 진영 또는 ally)의 스킬 사용 가능 여부 목록 */
  getManualOptions(side?: SimSide): ManualSkillOption[] {
    const ctx = this.ctx;
    const targetSide: SimSide = side ?? (this.phase === "skill" ? ctx.nextSkillSide : "ally");
    ctx.syncTransforms();
    const out: ManualSkillOption[] = [];
    for (const u of ctx.units) {
      if (u.spec.side !== targetSide) continue;
      const skills = [
        ...u.spec.activeSkills,
        ...(u.spec.awakeningSkill && !u.spec.awakeningSkill.isAwakeningPassive ? [u.spec.awakeningSkill] : []),
      ];
      for (const sk of skills) {
        if (sk.slot !== "skill1" && sk.slot !== "skill2" && sk.slot !== "awakening") continue;
        const cd = Math.max(0, u.cooldowns[sk.skillId] ?? 0);
        let canCast = false;
        let failReason: string | undefined;
        if (!u.alive) {
          failReason = "사망";
        } else if (isUnitCrowdControlled(u)) {
          failReason = "행동불가";
        } else if (sk.slot === "awakening" && ctx.teamAwakeningLockSkillTurns[targetSide] > 0) {
          failReason = "팀 각성기 잠금";
        } else {
          const check = canCastSkill(u, sk, ctx.units, ctx.tuning, true);
          canCast = check.ok;
          failReason = check.failReason;
        }
        out.push({
          side: targetSide,
          unitId: u.spec.unitId,
          unitName: u.spec.name,
          skillId: sk.skillId,
          skillName: sk.name,
          slot: sk.slot,
          cooldownSec: Math.round(cd * 10) / 10,
          canCast,
          failReason,
        });
      }
    }
    return out;
  }

  /** 하위 호환: 아군 스킬 사용 가능 여부 목록 */
  getAllyManualOptions(): AllyManualSkillOption[] {
    return this.getManualOptions("ally");
  }

  /** 전투 진행 중에도 현재까지의 로그·스냅샷으로 BattleResult 스냅샷을 만들어 2.5D 무대에 표시 */
  buildLiveResult(): BattleResult {
    if (this.finished) return this.finished;
    const ctx = this.ctx;
    const pveResult = ctx.pveBuildResult();
    return {
      seed: ctx.seed,
      winner: "draw",
      reason: "timeout",
      firstSkillSide: ctx.firstSkillSide,
      totalTurns: ctx.turn,
      elapsedSec: Math.round(ctx.elapsedSec * 10) / 10,
      logs: [...ctx.logs],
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
      ...(pveResult ? { pveResult } : {}),
    };
  }

  /** 전투 결과. 아직 안 끝났으면 오류 */
  result(): BattleResult {
    if (!this.finished) throw new Error("Battle.result(): 전투가 아직 끝나지 않음");
    return this.finished;
  }

  /** 기본 공격 두 번이 끝난 뒤(또는 중간에 끝난 뒤) 턴 +1, 다음은 while 확인 */
  private endRound(): void {
    const ctx = this.ctx;
    ctx.turn += 1;
    ctx.hookRt.turn = ctx.turn;
    ctx.pveOnTurn();
    this.phase = "loop";
  }

  private runStart(): void {
    const ctx = this.ctx;
    // =========================================================
    // 전투 시작 페이즈: [상시] 패시브(Pre) -> 전투 시작 시 패시브·펫 응원(Enqueue) (턴 소모 없음)
    // =========================================================
    ctx.pushLog(
      "init",
      "전투 시작",
      `아군 속공 ${ctx.allySpeed} vs 적군 속공 ${ctx.enemySpeed} -> 선공: ${ctx.firstSkillSide === "ally" ? "아군" : "적군"}`
    );

    ctx.initQueueOps = buildInitQueueOps(ctx);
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

  }

  private finish(): void {
    const ctx = this.ctx;
    const pveResult = ctx.pveBuildResult();
    if (pveResult) {
      // PvE(공성전): 승패 대신 점수(누적 피해). 모든 라운드 전멸 = 아군 승, 아군 전멸·턴 상한 = 적군 승(공략 실패)으로 둠
      const allyAlive = ctx.units.some((u) => u.spec.side === "ally" && u.alive);
      ctx.resultOutcome.winner = pveResult.allCleared && allyAlive ? "ally" : "enemy";
      ctx.pushLog(
        "end",
        pveResult.allCleared ? "공성전 클리어" : allyAlive ? "공성전 종료 (턴 상한)" : "공성전 종료 (아군 전멸)",
        `${pveResult.roundReached}라운드 · ${ctx.turn}턴 · 총 피해 ${Math.round(pveResult.totalDamage).toLocaleString()}`
      );
    } else
    ctx.pushLog(
      "end",
      ctx.resultOutcome.winner === "ally" ? "아군 승리" : ctx.resultOutcome.winner === "enemy" ? "적군 승리" : "무승부",
      `${ctx.resultOutcome.reason === "wipeout" ? "전멸" : "시간 초과"} (${ctx.turn}턴, ${Math.round(ctx.elapsedSec)}초)`
    );

    this.finished = {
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
      ...(pveResult ? { pveResult } : {}),
    };
    this.phase = "done";
  }
}
