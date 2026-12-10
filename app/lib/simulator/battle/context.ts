// 전투 엔진 (D 2단계): 전투 상황 상자(BattleContext) 타입. 모든 기능별 파일이 이 상자를 받아 쓴다.
import { type UnitCombatSnapshot } from "../formulas";
import { HookRuntime, type EffectGrantOpts } from "../heroHooks";
import { createWatchTable } from "../opWatch";
import type { OpTiming, SurvivalKind } from "../opTiming";
import { type EffectDetail } from "../effectDetail";
import { SeededRng } from "../prng";
import {
  BattleEffectNote,
  BattleEventLog,
  CompiledModifierTemplate,
  CompiledSkillSpec,
  CompiledTeamSpec,
  DamageBreakdown,
  EffectMicroOp,
  EffectTriggerEvent,
  FifoModifier,
  PermanentModifier,
  SimAttackType,
  SimSide,
  SimTuningConfig,
  TargetSelectorKind,
  UnitState,
  PveBattleConfig,
  PveResult,
} from "../simTypes";

// D 1단계: runNvsNBattle 안에 있던 타입 (BattleContext 에서 씀)
/** 행동 정산 칸 (사용자 2026-12-08): 1 생존 후속 → 2 사망·상태 반응 → 3 HP N% 이하·권능 후속 → 4 연속 발동·처치 시 */
export type ActionIrqTier = 1 | 2 | 3 | 4;
export type HitTrack = { guards: Set<UnitState>; damaged: Set<UnitState>; counterRolled?: Set<SimSide> };
export interface BattleQueueOp {
  source: "stage0" | "declare" | "interrupt" | "enqueue";
  label?: string;
  ownerUnitId?: string;
  run: () => void;
  /** 같은 행동에 속한 op 끼리 같은 번호 (행동 정산 시점 판정) */
  actionId?: number;
  /** 행동 하나의 적재 묶음 표시(끝나면 이 목록을 큐 앞에) */
  scopeEq?: BattleQueueOp[];
  /** 행동 정산 칸 번호 (화면 표시용) */
  settleTier?: number;
}
export type TransferTally = (u: UnitState, how: "방호" | "링크", from: string, r: { blocked: boolean; shieldAbsorbed: number; hpLoss: number; received: number; survivalTriggered?: string }) => void;
export type TransferFn = (pb: Map<string, number>, tally: TransferTally) => void;

/**
 * 큐 객체 (D 2c): 끼어들기(IRQ)·적재(EQ)·행동 정산 묶음(①②③④)·macro/스킬 끝 대기열과 그 함수들을 한곳에.
 * 함수 본체는 battle/queue.ts. ctx.queue.<이름> 으로 쓴다 (예전 ctx.<이름> 과 같은 값·같은 순서).
 */
export interface BattleQueue {
  actionBatch: Array<{ tier: ActionIrqTier; unit?: UnitState; run: () => void; label: string; revive?: SurvivalKind }>;
  actionSeq: number;
  activeInterruptQueue: Array<() => void> | null;
  activePostQueue: Array<() => void> | null;
  activeInterruptTagged: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> | null;
  activeEnqueueTagged: Array<{ fn: () => void; ownerUnitId?: string; label?: string }> | null;
  activeQueuePhase: BattleEventLog["queuePhase"];
  activeQueueSource: BattleEventLog["queueSource"];
  queueDepth: number;
  opRanAction: boolean;
  activeStackQueue: Array<{ unit: UnitState; run: () => void }> | null;
  currentMacroEnd: Array<() => void> | null;
  /** macro 끝 목록 실행 (권능·권능 보호막 등 → 방호·링크 전이 피해 순) */
  drainMacroEnd: (q: Array<() => void>) => void;
  currentSkillEnd: Array<() => void> | null;
  SCOPE_EQ: true;
  runAtTiming: (timing: OpTiming | string, fn: () => void, owner: UnitState, label: string) => void;
  dropIfOwnerDied: (fn: () => void, ownerUnitId?: string, label?: string) => (() => void);
  pushInterruptOp: (fnRaw: () => void, ownerUnitId?: string, label?: string) => void;
  pushEnqueueOp: (fnRaw: () => void, ownerUnitId?: string, label?: string) => void;
  pushActionIrq: (tier: ActionIrqTier, fnRaw: () => void, unit: UnitState | undefined, label: string, revive?: SurvivalKind) => void;
  queueDeathSettle: (dead: UnitState) => void;
  flushActionBatch: (queue: BattleQueueOp[]) => void;
  runSingleTurnQueue: (initialOps: BattleQueueOp[]) => void;
  runTurnDeque: (initialAction: () => void, _onBeforePostActions?: () => void, actor?: UnitState) => void;
}

/**
 * 전투 상황 상자 (D 1단계): runNvsNBattle 안에서 여러 내부 함수가 같이 읽고 바꾸던 변수들.
 * 예전엔 함수 안 let 변수였고, 지금은 ctx.<이름> 으로 읽고 쓴다. 값·순서는 그대로(동작 변화 없음).
 */
export interface BattleContext {
  turn: number;
  watch: ReturnType<typeof createWatchTable> | null;
  elapsedSec: number;
  stepIdx: number;
  logExtraDepth: number;
  /** 지금 실행 중인 추가 기본 공격의 종류 (엄호·협공·반격) → 로그 extraKind */
  logExtraKind?: string;
  logPhasePrefix: string;
  phaseSeq: number;
  reactionDepth: number;
  activeEffectNotes: BattleEffectNote[] | null;
  activeTurnCounteredSides: Set<SimSide> | null;
  activeCounterEligibleExtras: Set<string> | null;
  activeHitTrack: HitTrack | null;
  activeTransferDefer: TransferFn[] | null;
  transferBypass: Set<UnitState> | null;
  elapseHook: ((dtSec: number) => void) | null;
  firstSkillSide: SimSide;
  nextSkillSide: SimSide;
  /** 평타 대기열 (계속 도는 줄, 살아 있는 영웅만). 0 = 다음 평타 */
  basicQueue: string[];
  basicQueueOnDeath: (u: UnitState) => void;
  basicQueueOnRevive: (u: UnitState) => void;
  // D 2a: 예전 runNvsNBattle 안 const·함수
  params: {
    allyTeam: CompiledTeamSpec;
    enemyTeam: CompiledTeamSpec;
    seed?: number;
    tuning?: Partial<SimTuningConfig>;
    captureSnapshots?: boolean;
    /** PvE(공성전) 설정. 없으면 PVP 그대로 */
    pve?: PveBattleConfig;
    /** true 면 수동모드: 예약 스킬을 무시 (PvP는 양 진영 수동, PvE는 아군만 수동) */
    manualMode?: boolean;
  };
  dictList: { name: string; detail_template?: string | null; sub_ops_json?: string | null; }[];
  bigTeam: boolean;
  tuning: SimTuningConfig;
  seed: number;
  rng: SeededRng;
  captureSnapshots: boolean;
  snapshotDispelRules: { [x: string]: string; };
  units: UnitState[];
  pendingReserved: Record<SimSide, string[]>;
  /** 실시간 수동 조작 모드: 현재 스킬 차례(아군 또는 PvP 적군)에 강제 실행할 스킬 ID 또는 'skip' */
  manualSkillChoice?: { side: SimSide; choice: { skillId: string } | "skip" } | null;
  logs: BattleEventLog[];
  mechCache: Map<string, Record<string, number>>;
  mp: (effect: string, slot: string, def: number) => number;
  superiorityGrantMods: () => CompiledModifierTemplate[];
  applySuperiorityGrants: (caster: UnitState, holder: UnitState, via?: string) => void;
  GRANT_CC_STATS: Record<string, string>;
  GRANT_IMMUNITY_STATS: Record<string, string>;
  statusSrcSnap: (u: UnitState) => UnitCombatSnapshot;
  backflowParams: (src: UnitState | null | undefined) => { pct: number; capPct: number; count: number; chance: number; };
  applyStatusMod: (src: UnitState, target: UnitState, tpl: CompiledModifierTemplate) => boolean;
  transferBackflow: (holder: UnitState, mods: FifoModifier[], why: string) => void;
  detailOfUnit: (src: UnitState | null | undefined, effect: string) => EffectDetail | null;
  applyEffectGrants: (effect: string, holder: UnitState, opts: EffectGrantOpts) => string[] | null;
  pendingRevival: Set<UnitState>;
  markPendingRevival: (u: UnitState, fn: () => void) => () => void;
  sideStanding: (side: SimSide) => boolean;
  SURVIVAL_NAME: Partial<Record<SurvivalKind, string>>;
  scheduleSurvival: (u: UnitState, kind: SurvivalKind, emitRaw: () => void) => void;
  effectOpsRegistry: Record<string, EffectMicroOp[]>;
  getEffectOpsForEvent: (effectName: string, event: EffectTriggerEvent) => EffectMicroOp[];
  cancelReservedForUnitIfCCed: (u: UnitState) => void;
  cancelReservedIfCCed: () => void;
  resetOnRevival: (u: UnitState) => void;
  pushLog: (kind: BattleEventLog["kind"], title: string, detail: string, actor?: UnitState, breakdowns?: DamageBreakdown[], effectNotes?: BattleEffectNote[], skillMeta?: BattleEventLog["skillMeta"]) => void;
  getCurrentBasicTurnQueue: () => string[];
  buildSkillMeta: (skill: CompiledSkillSpec, reasonTag?: "chain" | "counter" | "passive" | "reaction") => BattleEventLog["skillMeta"] | undefined;
  getAliveSide: (side: SimSide) => UnitState[];
  checkSurvivorCamouflageStrip: (side: SimSide) => void;
  addPermMod: (target: UnitState, mod: PermanentModifier) => void;
  runMarkEffect: (name: string, src: UnitState | null, target: UnitState) => void;
  addFifoMod: (target: UnitState, sourceUnitId: string, tpl: CompiledModifierTemplate) => boolean;
  syncUnitImmortalityAndImmunity: (u: UnitState) => void;
  grantImmortalityBuff: (target: UnitState, turns: number) => void;
  isHpFixedSurvival: (u: UnitState) => boolean;
  consumeIndomitableOnBlockedHit: (u: UnitState, isExecution?: boolean) => void;
  IMMUNITY_STATS: Set<string>;
  hasDamageImmunity: (defender: UnitState, attackType?: SimAttackType) => boolean;
  activateIndomitable: (defender: UnitState) => (() => void);
  wipeOnDeath: (u: UnitState) => void;
  applyAwakeningLossNow: (u: UnitState, amount: number) => void;
  enqueueResourceChange: (fn: () => void, label: string) => void;
  applyDeathAwakeningLoss: (u: UnitState) => void;
  queueEffectGaugeChange: (u: UnitState, amount: number, label: string, stealTo?: UnitState) => void;
  SELF_DEATH_ON_IMMORTALITY_END: true;
  reviveUnitBySkill: (dead: UnitState, o: { hpRatio: number; immortalTurns?: number; authority?: boolean; }) => string;
  giveReviveCcImmune: (dead: UnitState, caster: UnitState, turns: number) => void;
  skillImmortalTurnsFor: (skill: CompiledSkillSpec, dead: UnitState) => number | undefined;
  applyReviveExtras: (u: UnitState) => void;
  emitSelfDeath: (u: UnitState) => void | undefined;
  killUnitFromImmortalityLoss: (target: UnitState, reasonDetail: string, killer?: UnitState | null, immortalityEnd?: boolean) => void;
  applyHeal: (caster: UnitState, target: UnitState, amount: number, _label: string) => number;
  applyShield: (target: UnitState, amount: number, turns: number, sourceUnitId: string, label: string, undispellable?: boolean) => void;
  handleSpecialDebuffEnd: (target: UnitState, m: FifoModifier, reason: "natural_tick" | "turn_reduction" | "dispel" | "detonate") => void;
  dispelRuleMap: { [x: string]: string; };
  undisp: (m: FifoModifier) => boolean;
  cleanseCC: (target: UnitState, maxCount?: number) => number;
  dispelEnemyBuffs: (target: UnitState, count: number, killer?: UnitState | null) => number;
  reduceEnemyBuffTurns: (target: UnitState, dec: number, killer?: UnitState | null) => number;
  dispelAllyDebuffs: (target: UnitState, count: number) => number;
  cdScopeTargets: (caster: UnitState, skill: CompiledSkillSpec) => UnitState[];
  reduceCooldowns: (target: UnitState, sec: number) => void;
  cdUpOk: (caster: UnitState, target: UnitState, skill: CompiledSkillSpec) => boolean;
  increaseCooldowns: (target: UnitState, sec: number) => void;
  removeAwakeningPassiveMods: (owner: UnitState) => string;
  gainAwakening: (target: UnitState, amount: number, isNaturalGain?: boolean) => void;
  decrementCrystalCounters: (target: UnitState, count: number, depth?: number) => void;
  decrementDebtCounters: (target: UnitState) => void;
  triggerOnDirectDamageReceived: (attacker: UnitState | null, receiver: UnitState, directDmgDealt: number, isDirectTarget: boolean) => void;
  findAliveGuardian: (defender: UnitState) => UnitState | null;
  applyHitOrBufferPain: (attacker: UnitState | null, target: UnitState, dmg: number, isPenetrate: boolean, isExecution: boolean, isFixedDamage: boolean, painBatch?: Map<string, number>, fixedPart?: number) => { blocked: boolean; shieldAbsorbed: number; hpLoss: number; received: number; survivalTriggered?: string; };
  flushPainBatch: (attacker: UnitState | null, painBatch: Map<string, number>) => void;
  hpDropped: (u: UnitState) => void;
  runTransfer: (fn: TransferFn, painBatch?: Map<string, number>) => void;
  beginTransferDefer: (caster: UnitState) => () => void;
  applyDamageToTargetWithSurvival: (attacker: UnitState | null, defender: UnitState, rawDmg: number, isPenetrate: boolean, isExecution: boolean, baseBreakdown?: Omit<DamageBreakdown, "linkSharedDamage" | "shieldAbsorbed" | "finalHpLoss" | "receivedDamage" | "survivalTriggered">, isFixedDamage?: boolean, painBatch?: Map<string, number>, fixedPart?: number) => DamageBreakdown | null;
  applyDirectSingleHpDamage: (attacker: UnitState | null, defender: UnitState, dmg: number, isPenetrate: boolean, isExecution: boolean, isFixedDamage?: boolean, fixedPart?: number) => { shieldAbsorbed: number; hpLoss: number; received: number; survivalTriggered?: string; };
  applyDirectFixedDamage: (attacker: UnitState, defender: UnitState, amount: number, _label: string, isPenetrate?: boolean) => number;
  hasTransformBuff: (u: UnitState, name: string) => boolean;
  setTransform: (u: UnitState, tf: import("../simTypes").SkillTransformSpec | null) => void;
  consumeStacksOnCast: (u: UnitState, skill: CompiledSkillSpec) => void;
  startTransformOnCast: (u: UnitState, skill: CompiledSkillSpec) => void;
  syncTransforms: () => void;
  focusMarkTarget: Map<string, UnitState>;
  selectTargets: (caster: UnitState, kind: TargetSelectorKind, count: number) => UnitState[];
  buildSkillMicroOps: (caster: UnitState, skill: CompiledSkillSpec, opts?: { reasonTag?: "chain" | "counter" | "passive" | "reaction"; overrideLabel?: string; powerScale?: number; forcedSingleTarget?: UnitState; shouldSkip?: () => boolean; onAfterComplete?: () => void; }) => BattleQueueOp[];
  declareRoleOk: (u: UnitState) => boolean;
  emitHitAction: (caster: UnitState, skill: CompiledSkillSpec, reasonTag: "chain" | "counter" | "passive" | "reaction" | undefined, hitTargets: UnitState[], track: HitTrack) => void;
  emitBlock: (target: UnitState, caster: UnitState, reasonTag: string | undefined, penetrate: boolean) => void;
  judgeCounterOnStrike: (caster: UnitState, target: UnitState, reasonTag: string | undefined) => void;
  declareAttack: (u: UnitState, basic: boolean, active: boolean) => void;
  executeSkillBody: (caster: UnitState, skill: CompiledSkillSpec, reasonTag?: "chain" | "counter" | "passive" | "reaction", overrideLabel?: string, powerScale?: number, forcedSingleTarget?: UnitState) => void;
  executeSkill: (caster: UnitState, skill: CompiledSkillSpec, reasonTag?: "chain" | "counter" | "passive" | "reaction", overrideLabel?: string, powerScale?: number, forcedSingleTarget?: UnitState) => void;
  triggerFreeSkill: (caster: UnitState, skill: CompiledSkillSpec, reason: "chain" | "counter" | "passive" | "reaction", label: string, powerScale?: number, forcedTarget?: UnitState) => void;
  hookRt: HookRuntime;
  allySpeed: number;
  enemySpeed: number;
  secondSkillSide: SimSide;
  sideOrder: SimSide[];
  initUnitsSorted: UnitState[];
  applyTeamPetAndAuras: (team: CompiledTeamSpec) => void;
  applyPetTurnBasedStartMods: (team: CompiledTeamSpec) => void;
  initQueueOps: BattleQueueOp[];
  teamAwakeningLockSkillTurns: Record<SimSide, number>;
  pickSkillForSide: (side: SimSide) => { caster: UnitState; skill: CompiledSkillSpec; } | null;
  elapseCooldowns: (dtSec: number, exclude?: { unitId: string; skillId: string; selfDt?: number }) => void;
  runPersonalTurn: (actor: UnitState) => void;
  refillBasicQueue: () => void;
  resultOutcome: { winner: SimSide | "draw"; reason: "wipeout" | "timeout" };
  isBattleOver: () => boolean;
  /** 큐 객체 (D 2c): 끼어들기·적재·행동 정산 상태와 큐 함수 */
  queue: BattleQueue;
  /** PvE(공성전) 진행 상태 (battle/pve.ts). PVP 는 null */
  pve: PveState | null;
  /** PvE: 적군 쪽 전투 시작 배지(공성전 감쇄·보스) 붙이기 */
  pveApplyEnemyBadges: () => void;
  /** PvE: 턴이 바뀔 때 (광폭화 갱신) */
  pveOnTurn: () => void;
  /** PvE: 지금 라운드 적군이 전멸했고 다음 라운드가 있으면 넘어가고 true */
  pveTryNextWave: () => boolean;
  /** PvE: 스킬 시전 순간 (혹한의 기운·숨결 부여) */
  pveOnSkillCast: (caster: UnitState, skill: CompiledSkillSpec) => void;
  /** PvE: 결과 요약 (라운드별·영웅별 누적 피해) */
  pveBuildResult: () => PveResult | undefined;
  /** PvE: 라운드 개전 중 미룬 조건 발동 스킬을 실행 (새 라운드 첫 스킬 차례 뒤) */
  pveRunDeferredSkills: () => void;
}

export interface PveState {
  config: PveBattleConfig;
  /** 지금 라운드 (1부터) */
  round: number;
  /** 라운드마다: 시작 턴, 클리어 턴, 그 라운드 시작 때 영웅별 누적 가한 피해 */
  rounds: Array<{ round: number; startTurn: number; clearedTurn?: number; startDealt: Record<string, number>; endDealt?: Record<string, number> }>;
  /** 라운드 개전 큐를 도는 중 (이때 조건 발동 스킬은 deferredSkills 로 미룸) */
  deferring?: boolean;
  deferredSkills?: Array<{ caster: UnitState; skill: CompiledSkillSpec; reason: "chain" | "counter" | "passive" | "reaction"; label: string; powerScale: number }>;
}
