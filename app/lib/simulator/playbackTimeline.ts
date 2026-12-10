import {
  DEFAULT_SIM_TUNING,
  type BattleEventLog,
  type DamageBreakdown,
  type UnitMiniSnapshot,
} from "./simTypes";

export interface TimelineMarker {
  stepIdx: number;
  timeSec: number;
  kind: "skill" | "awakening" | "survival" | "death" | "basic";
  side?: "ally" | "enemy";
  label: string;
  heroName?: string;
  heroImagePath?: string | null;
  skillName?: string;
  deadHeroes?: Array<{ unitId: string; name: string; imagePath: string | null }>;
}

export interface TimelineSegment {
  stepIdx: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  log: BattleEventLog;
  /** Exact per-skill cut-in duration in seconds (`max(1, baseCutIn - (K - 1))` for named skills) */
  cutInDurationSec?: number;
  /** True for damage blocks whose cut-in already ran on an earlier declaration/damage segment, so damage starts immediately at startSec */
  immediateImpact?: boolean;
  /** Skill metadata for the cut-in banner (preserved on the declaration/start segment of the skill window) */
  cutInSkillMeta?: BattleEventLog["skillMeta"];
  /** Explicit caster identity for the cut-in banner (always sourced from the skill log, never a death/unrelated log) */
  cutInActor?: {
    actorName?: string;
    actorSide?: "ally" | "enemy";
    actorUnitId?: string;
  };
  /** Pre-skill snapshot log immediately before the skill window starts (used to freeze ALL hero HP/shield/buff/HP-swap state during cut-in) */
  cutInPreLog?: BattleEventLog;
  /** Pre-basic-turn snapshot log so `basicTurnQueue` keeps the attacking unit at head until the basic-attack damage block begins */
  basicQueuePreLog?: BattleEventLog;
  /** Post-cast skill snapshot log (first damage/effect log of the skill, used to start cooldowns immediately when cut-in begins) */
  cutInPostLog?: BattleEventLog;
  /** Elapsed seconds already ticked in this skill window before this segment starts (keeps cooldown countdown 100% continuous from cut-in -> Pre -> damage) */
  cooldownTickOffsetSec?: number;
  /** Total duration of this skill window in seconds (used to interpolate newly-cast skill's post-hit self-tail smoothly) */
  cooldownWindowTotalSec?: number;
  /** Pre-computed HUD state before & after this segment's transition point */
  hudTurnBefore?: number;
  hudTurnAfter?: number;
  basicPipsBefore?: 0 | 1 | 2;
  basicPipsAfter?: 0 | 1 | 2;
  skillTurnSideBefore?: "ally" | "enemy";
  skillTurnSideAfter?: "ally" | "enemy";
  hudTransitionAtSec?: number;
  /** Pre-computed turn-queue animation event starting at this segment */
  turnTransitionEvent?: {
    startSec: number;
    outgoingUnitId?: string;
    revivedBatchIds: string[];
    shiftUpByUnitId?: Record<string, number>;
    durationSec?: number;
  };
  /** unitIds whose death has not yet been reached (`~사망` block is still ahead), so they stay visually alive */
  deferredDeathUnitIds?: Set<string>;
  /** Real-time cumulative PvE Siege score at the end of this segment */
  pveScore?: number;
  /** True during a 5.0s (1x) round transition hold (`2라운드 진입`, `3라운드 진입`) where cooldowns are frozen */
  isRoundTransition?: boolean;
  /** Display label during a round transition hold (e.g. `"2라운드 진입"`, `"3라운드 진입"`) */
  roundTransitionLabel?: string;
}

export interface ScheduledHitPopup {
  id: string;
  unitId: string;
  stepIdx: number;
  hitIndex: number;
  totalHits: number;
  breakdown: DamageBreakdown;
  spawnSec: number;
  lifetimeSec: number;
}

export interface ScheduledDotHotPopup {
  id: string;
  unitId: string;
  stepIdx: number;
  kind: "dot" | "hot" | "heal";
  label: string;
  amountNum?: number;
  amountText: string;
  spawnSec: number;
  lifetimeSec: number;
}

export interface PlaybackTimeline {
  segments: TimelineSegment[];
  totalDurationSec: number;
  markers: TimelineMarker[];
  stepTimeSec: Map<number, number>;
  scheduledHitPopups: ScheduledHitPopup[];
  scheduledDotHotPopups: ScheduledDotHotPopup[];
}

export const POPUP_LIFETIME_SEC = 2.0;
export const POPUP_UNIT_STAGGER_SEC = 0.3;
/** 전투 끝 꼬리: 마지막 시간 있는 줄 뒤 0초 줄마다 주는 시간 */
export const TAIL_STEP_SEC = 0.25;
/** 전투 끝 줄 뒤 머무는 시간 (피해 숫자가 다 사라질 때까지는 더 길어짐) */
export const END_HOLD_SEC = 1.0;
export const SKILL_CUTIN_DURATION_SEC = 3.0;
export const AWAKENING_CUTIN_DURATION_SEC = 4.0;
export const ROUND_TRANSITION_HOLD_SEC = 5.0;
export const VISUAL_MICRO_STEP_SEC = 0.05;

export interface DotHotPopup {
  id: string;
  unitId: string;
  kind: "dot" | "hot" | "heal";
  label: string;
  amountNum?: number;
  amountText: string;
  ageSec: number;
  lifetimeSec: number;
}

export interface HitPopup {
  id: string;
  unitId: string;
  stepIdx: number;
  hitIndex: number;
  totalHits: number;
  breakdown: DamageBreakdown;
  ageSec: number;
  lifetimeSec: number;
}

export interface InterpolatedUnitState extends UnitMiniSnapshot {
  hpRatio: number;
  shieldRatio: number;
  awakeningRatio: number;
}

export interface ActiveActionCue {
  stepIdx: number;
  kind: BattleEventLog["kind"];
  actorName?: string;
  actorSide?: "ally" | "enemy";
  actorUnitId?: string;
  skillName?: string;
  isAwakening: boolean;
  isSkill: boolean;
  isBasicOrCounter: boolean;
  isSurvival: boolean;
  /** true during the first 3.0s cut-in window of a timed skill (durationSec >= 3.5) */
  isCutInActive: boolean;
  /** 0..1 progress across the 3.0s cut-in window */
  cutInProgress: number;
  /** Short effect/summary snippet shown under the skill name in the cut-in */
  cutInSubtitle?: string;
  title: string;
  detail: string;
  progress: number;
  breakdowns: DamageBreakdown[];
  maxHitCount: number;
}

export interface PlaybackFrame {
  playheadSec: number;
  totalDurationSec: number;
  activeStepIdx: number;
  currLog: BattleEventLog;
  prevLog: BattleEventLog;
  segmentProgress: number;
  units: InterpolatedUnitState[];
  basicTurnQueue: string[];
  actionCue: ActiveActionCue;
  recentHitPopups: HitPopup[];
  recentDotHotPopups: DotHotPopup[];
  turn: number;
  hudTurn: number;
  basicPips: 0 | 1 | 2;
  skillTurnSide: "ally" | "enemy";
  turnTransition?: {
    outgoingUnitId?: string;
    revivedBatchIds: string[];
    shiftUpByUnitId?: Record<string, number>;
    progress: number;
  };
  queuePhase?: string;
  /** Real-time cumulative PvE Siege score (1R/2R clamped to mob HP, 3R uncapped boss damage, interpolated per hit) */
  pveScore: number;
  /** True during a 5.0s (1x) round transition hold where cooldowns are frozen */
  isRoundTransition: boolean;
  /** Round transition label (e.g. `"2라운드 진입"`, `"3라운드 진입"`) */
  roundTransitionLabel?: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

function isAwakeningLog(log: BattleEventLog): boolean {
  if (log.kind !== "skill") return false;
  if (log.title.includes("각성기") || log.title.includes("각성 스킬")) return true;
  return false;
}

function extractSkillName(log: BattleEventLog): string | undefined {
  const bracket = log.title.match(/\[([^\]]+)\]/);
  if (bracket) return bracket[1];
  return undefined;
}

function extractUnitIdFromLog(log: BattleEventLog): string | undefined {
  if (log.actorUnitId) return log.actorUnitId;
  if (!log.actorName) return undefined;
  const matched = log.snapshot.find(
    (u) => u.name === log.actorName && (!log.actorSide || u.side === log.actorSide),
  );
  return matched?.unitId;
}

function parseDotHotPopup(log: BattleEventLog, ageSec: number): DotHotPopup | null {
  if (log.kind !== "dot" && log.kind !== "hot") return null;
  const target =
    (log.actorUnitId ? log.snapshot.find((u) => u.unitId === log.actorUnitId) : undefined) ??
    log.snapshot.find(
      (u) =>
        (!log.actorSide || u.side === log.actorSide) &&
        (log.actorName ? u.name === log.actorName : log.title.includes(u.name)),
    );
  if (!target) return null;
  const numMatch = log.detail.match(/(\d[\d,]*)/);
  const amountNum = numMatch ? Number(numMatch[1].replace(/,/g, "")) : undefined;
  const cleanNum = amountNum !== undefined && Number.isFinite(amountNum) ? Math.round(amountNum) : undefined;
  const amountText =
    cleanNum !== undefined
      ? log.kind === "dot"
        ? String(cleanNum)
        : `+${cleanNum}`
      : log.kind === "dot"
        ? "DoT"
        : "HoT";
  return {
    id: `${log.stepIdx}-${target.unitId}`,
    unitId: target.unitId,
    kind: log.kind,
    label: log.title.replace(/^↳*\s*/, ""),
    amountNum: cleanNum,
    amountText,
    ageSec,
    lifetimeSec: POPUP_LIFETIME_SEC,
  };
}

function resolveDefenderUnitId(log: BattleEventLog, defenderName: string): string | undefined {
  const oppositeSide = log.snapshot.find(
    (u) => u.name === defenderName && (!log.actorSide || u.side !== log.actorSide),
  );
  if (oppositeSide) return oppositeSide.unitId;
  return log.snapshot.find((u) => u.name === defenderName)?.unitId;
}

function hasSkillCutIn(seg: TimelineSegment): boolean {
  return (seg.cutInDurationSec ?? 0) > 0;
}

function computeImpactStartSec(seg: TimelineSegment): number {
  if (seg.cutInDurationSec && seg.cutInDurationSec > 0) {
    return seg.startSec + seg.cutInDurationSec;
  }
  if (seg.immediateImpact) return seg.startSec;
  if (seg.durationSec <= 0.05) return seg.endSec;
  // Basic / counter / unnamed hit: 1.0s attack motion + 1.0s damage block
  return seg.startSec + Math.min(1.0, seg.durationSec * 0.5);
}

function isDeathLogForUnit(log: BattleEventLog, u: UnitMiniSnapshot): boolean {
  if (log.kind !== "death") return false;
  if (log.actorUnitId) return log.actorUnitId === u.unitId;
  if (log.actorSide && log.actorSide !== u.side) return false;
  if (log.actorName) return log.actorName === u.name;
  return log.title.includes(u.name);
}

function isPreAttributeBlock(log: BattleEventLog, insideSkillWindow = false): boolean {
  if (log.kind === "pre_passive") return true;
  if (insideSkillWindow && (log.kind === "declare" || log.kind === "skill")) return true;
  return false;
}

function extractCutInSubtitle(log: BattleEventLog): string | undefined {
  if (log.skillMeta?.effectTitles && log.skillMeta.effectTitles.length > 0) {
    return log.skillMeta.effectTitles.join(", ");
  }
  return undefined;
}

function isPreElapsedLog(log: BattleEventLog): boolean {
  if (log.kind === "dot" || log.kind === "hot") return true;
  if (
    log.kind === "survival" &&
    /(?:부활|불굴|불사)/.test(log.title) &&
    !/(?:감소|강화|증가|해제)/.test(log.title)
  ) {
    return true;
  }
  return false;
}

function actionPriority(log: BattleEventLog): number {
  if (log.skillMeta?.isCutInSkill) {
    const hasDmg = Boolean(log.breakdowns && log.breakdowns.length > 0);
    if ((log.depth ?? 0) === 0) return hasDmg ? 6 : 5;
    return hasDmg ? 4 : 3;
  }
  if (log.kind === "basic" && (log.depth ?? 0) === 0) {
    return 3;
  }
  if (log.kind === "chain" && log.skillMeta?.isCutInSkill) {
    return 2;
  }
  return 0;
}

export function buildPlaybackTimeline(logs: BattleEventLog[]): PlaybackTimeline {
  const segments: TimelineSegment[] = [];
  const markers: TimelineMarker[] = [];
  const stepTimeSec = new Map<number, number>();

  // Pass 1: Attribute elapsedSec jumps properly.
  // In battleEngine.ts, `dot`/`hot`/`cc_skip`/`survival` advance elapsedSec BEFORE pushLog,
  // whereas `skill` (5.0s / 6.0s) and `basic` (2.0s) advance elapsedSec AFTER pushLog.
  // Therefore, when a non-pre-elapsed log sees an elapsedSec jump, attribute that duration
  // back to the preceding action log (`skill` / `basic` / `counter` / `chain`).
  const durations = new Array<number>(logs.length).fill(0);
  let prevElapsed = 0;
  let bestActionIdx = -1;
  let bestActionPrio = 0;

  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    const currElapsed = Math.max(prevElapsed, log.elapsedSec);
    const delta = Math.max(0, currElapsed - prevElapsed);

    let assignedSelf = false;
    if (delta > 0.0001) {
      if (isPreElapsedLog(log)) {
        durations[i] += delta;
        assignedSelf = true;
      } else if (
        delta <= 2.5 &&
        (log.kind === "counter" ||
          // 추가 행동 안쪽의 피해 있는 조건 발동·연속 발동 타격(컷인 없는 것)도 자기 시간을 자기 줄에 (엔진은 이 줄 전에 시간을 씀)
          ((log.depth ?? 0) > 0 &&
            (log.kind === "skill" || log.kind === "chain") &&
            !log.skillMeta?.isCutInSkill &&
            Boolean(log.breakdowns && log.breakdowns.length > 0)))
      ) {
        // Counters/reactions elapse dtCounterSec (2.0s) before pushLog; keep it on the counter itself
        // so it doesn't steal bestActionIdx from an outer skill turn!
        durations[i] += delta;
        assignedSelf = true;
      } else if (log.kind === "cc_skip") {
        // CC skip takes 0s in Pass 1 (handled by Pass 1.7 1.0s)
      } else if (bestActionIdx >= 0) {
        durations[bestActionIdx] += delta;
        bestActionIdx = -1;
        bestActionPrio = 0;
      } else if (actionPriority(log) > 0) {
        durations[i] += delta;
        assignedSelf = true;
      }
    }

    prevElapsed = currElapsed;

    if (!assignedSelf) {
      const prio = actionPriority(log);
      if (prio > 0 && prio > bestActionPrio) {
        bestActionIdx = i;
        bestActionPrio = prio;
      }
    }
  }

  // Pass 1.5: Exact skill budget allocation (5.0s normal skill / 6.0s awakening).
  // For each named skill (`isCutInSkill`) with budget B >= 4.5:
  //   - P = count of 0.05s pre/non-damage micro-blocks in its contiguous skill window (preSec = P * 0.05)
  //   - K = count of damage blocks belonging to that skill cast (K >= 1)
  //   - cutInSec = max(1.0, 4.0 - max(0, K - 1) * 1.0)
  //   - remDmg = max(0.3, B - cutInSec - preSec)
  //   - If K === 1: dmg[0] gets cutInSec + remDmg
  //   - If K >= 2: dmg[0..K-2] each get dEach = min(1.0, remDmg / K) (with dmg[0] also owning cutInSec),
  //     and dmg[K-1] gets max(0.3, remDmg - dEach * (K - 1)).
  const cutInDurations = new Array<number>(logs.length).fill(0);
  const immediateImpacts = new Array<boolean>(logs.length).fill(false);
  const cutInSkillMetas = new Array<BattleEventLog["skillMeta"] | undefined>(logs.length).fill(undefined);
  const cutInActors = new Array<TimelineSegment["cutInActor"]>(logs.length).fill(undefined);
  const cutInPreLogs = new Array<BattleEventLog | undefined>(logs.length).fill(undefined);
  const cutInPostLogs = new Array<BattleEventLog | undefined>(logs.length).fill(undefined);
  const basicQueuePreLogs = new Array<BattleEventLog | undefined>(logs.length).fill(undefined);
  const cooldownTickOffsets = new Array<number | undefined>(logs.length).fill(undefined);
  const cooldownWindowTotals = new Array<number | undefined>(logs.length).fill(undefined);
  const firstSkillDamageIndices = new Set<number>();
  const handledSkillIndices = new Set<number>();
  let activeCastKey: string | null = null;

  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    if (
      log.kind === "turn_start" ||
      log.kind === "init" ||
      log.kind === "end" ||
      log.kind === "basic" ||
      log.kind === "counter" ||
      log.kind === "chain" ||
      log.kind === "declare"
    ) {
      activeCastKey = null;
    }
    if (handledSkillIndices.has(i)) continue;
    if (!log.skillMeta?.isCutInSkill) continue;
    const castKey = `${log.turn}|${log.depth ?? 0}|${log.actorSide ?? ""}|${log.actorName ?? ""}|${log.skillMeta.skillName}`;
    // Trailing skill effect logs (e.g. -실명/-도발/-면역 after death logs of the SAME cast) must never spawn a 2nd cut-in!
    if (activeCastKey === castKey) {
      handledSkillIndices.add(i);
      continue;
    }
    activeCastKey = castKey;
    const isAwakeningSkill = log.skillMeta.skillSlot === "awakening" || isAwakeningLog(log);
    const baseSkillBudget = isAwakeningSkill
      ? DEFAULT_SIM_TUNING.dtAwakeningSec
      : log.skillMeta.skillSlot === "skill1"
        ? DEFAULT_SIM_TUNING.dtSkill1Sec
        : DEFAULT_SIM_TUNING.dtSkillSec;

    // Find contiguous skill window [winStart .. winEnd]
    // Walk backward to include `[스킬 차례]` (`turn_start`) or the start of this skill/chain cast.
    // Never cross into `death` / `survival` / `dot` / `hot` or another actor's logs!
    let winStart = i;
    while (
      winStart > 0 &&
      !handledSkillIndices.has(winStart - 1) &&
      logs[winStart - 1].kind !== "turn_start" &&
      logs[winStart - 1].kind !== "init" &&
      logs[winStart - 1].kind !== "end" &&
      logs[winStart - 1].kind !== "basic" &&
      logs[winStart - 1].kind !== "counter" &&
      logs[winStart - 1].kind !== "chain" &&
      logs[winStart - 1].kind !== "death" &&
      logs[winStart - 1].kind !== "survival" &&
      logs[winStart - 1].kind !== "dot" &&
      logs[winStart - 1].kind !== "hot" &&
      (!logs[winStart - 1].actorSide || logs[winStart - 1].actorSide === log.actorSide) &&
      (!logs[winStart - 1].actorName || logs[winStart - 1].actorName === log.actorName)
    ) {
      winStart--;
    }
    if (
      winStart > 0 &&
      !handledSkillIndices.has(winStart - 1) &&
      logs[winStart - 1].kind === "turn_start" &&
      logs[winStart - 1].title.includes("[스킬 차례]") &&
      (!logs[winStart - 1].actorSide || logs[winStart - 1].actorSide === log.actorSide) &&
      (!logs[winStart - 1].actorName || logs[winStart - 1].actorName === log.actorName)
    ) {
      winStart--;
    }

    let winEnd = i;
    while (
      winEnd + 1 < logs.length &&
      !handledSkillIndices.has(winEnd + 1) &&
      logs[winEnd + 1].kind !== "turn_start" &&
      logs[winEnd + 1].kind !== "end" &&
      logs[winEnd + 1].kind !== "death" &&
      logs[winEnd + 1].kind !== "basic" &&
      logs[winEnd + 1].kind !== "counter" &&
      logs[winEnd + 1].kind !== "survival" &&
      logs[winEnd + 1].kind !== "chain"
    ) {
      if ((logs[winEnd + 1].depth ?? 0) > 0 && logs[winEnd + 1].kind === "declare") break;
      winEnd++;
    }

    const dmgIndices: number[] = [];
    for (let m = winStart; m <= winEnd; m++) {
      if (logs[m].breakdowns && logs[m].breakdowns!.length > 0) {
        dmgIndices.push(m);
      }
    }
    if (dmgIndices.length === 0) {
      dmgIndices.push(i);
    }

    const K = dmgIndices.length;
    const preWindowLog = logs[Math.max(0, winStart - 1)];
    const preIndices: number[] = [];
    let windowRawBudget = 0;
    for (let m = winStart; m <= winEnd; m++) {
      if (!isPreElapsedLog(logs[m])) {
        windowRawBudget += durations[m];
      }
    }
    for (let m = winStart + 1; m < dmgIndices[0]; m++) {
      if (!isPreElapsedLog(logs[m])) {
        preIndices.push(m);
      }
    }
    const totalBudget = Math.max(windowRawBudget, baseSkillBudget + Math.max(0, K - 1) * 1.0);
    const baseCutInSec = isAwakeningSkill ? AWAKENING_CUTIN_DURATION_SEC : SKILL_CUTIN_DURATION_SEC;
    const cutInSec = Math.max(1.0, baseCutInSec - Math.max(0, K - 1) * 1.0);
    const remDmg = Math.max(0.3, totalBudget - cutInSec);

    // Redistribute budget across [winStart .. winEnd] (preserving any pre-elapsed dot/hot/survival durations)
    for (let m = winStart; m <= winEnd; m++) {
      handledSkillIndices.add(m);
      if (!isPreElapsedLog(logs[m])) {
        durations[m] = 0;
      }
    }
    for (const m of preIndices) {
      durations[m] = VISUAL_MICRO_STEP_SEC;
    }

    const cutInHostIdx = winStart;
    cutInDurations[cutInHostIdx] = cutInSec;
    cutInSkillMetas[cutInHostIdx] = log.skillMeta;
    cutInActors[cutInHostIdx] = {
      actorName: log.actorName,
      actorSide: log.actorSide,
      actorUnitId: extractUnitIdFromLog(log),
    };
    for (let m = winStart; m <= winEnd; m++) {
      cutInPreLogs[m] = preWindowLog;
    }
    cutInPostLogs[cutInHostIdx] = logs[dmgIndices[dmgIndices.length - 1]];
    firstSkillDamageIndices.add(dmgIndices[0]);

    const cutInSeparateFromFirstDmg = cutInHostIdx !== dmgIndices[0];
    if (cutInSeparateFromFirstDmg) {
      durations[cutInHostIdx] = cutInSec;
    }

    if (K === 1) {
      durations[dmgIndices[0]] = (cutInSeparateFromFirstDmg ? 0 : cutInSec) + remDmg;
      if (cutInSeparateFromFirstDmg) immediateImpacts[dmgIndices[0]] = true;
    } else {
      const dEach = Math.min(1.0, remDmg / K);
      let dmgAssigned = 0;
      for (let k = 0; k < K - 1; k++) {
        const d = Math.round(dEach * 1000) / 1000;
        durations[dmgIndices[k]] = (k === 0 && !cutInSeparateFromFirstDmg ? cutInSec : 0) + d;
        if (k > 0 || cutInSeparateFromFirstDmg) immediateImpacts[dmgIndices[k]] = true;
        dmgAssigned += d;
      }
      durations[dmgIndices[K - 1]] = Math.max(0.3, Math.round((remDmg - dmgAssigned) * 1000) / 1000);
      immediateImpacts[dmgIndices[K - 1]] = true;
    }

    // Track continuous cooldown offset across [winStart + 1 .. winEnd] so cooldowns never bounce back
    let accOffset = cutInSeparateFromFirstDmg ? cutInSec : 0;
    const tickStart = winStart + (cutInSeparateFromFirstDmg ? 1 : 0);
    for (let m = tickStart; m <= winEnd; m++) {
      cooldownTickOffsets[m] = Math.round(accOffset * 1000) / 1000;
      accOffset += durations[m];
    }
    const totalWinSec = Math.round(accOffset * 1000) / 1000;
    for (let m = tickStart; m <= winEnd; m++) {
      cooldownWindowTotals[m] = totalWinSec;
    }
  }

  // Pass 1.6: Basic attack (`평타`) split: 0.9s declaration/motion + 0.05s Pre blocks + 0.9s damage block.
  for (let i = 0; i < logs.length; i++) {
    if (handledSkillIndices.has(i)) continue;
    const log = logs[i];
    if (log.kind !== "basic" || durations[i] < 1.0) continue;

    // Look back for matching basic-attack `declare` block (not separated by another turn/action)
    let declIdx = -1;
    for (let j = i - 1; j >= 0; j--) {
      if (handledSkillIndices.has(j) || durations[j] > 0.0001) break;
      const lj = logs[j];
      if (lj.kind === "declare" && lj.title.includes("기본 공격 선언")) {
        declIdx = j;
        break;
      }
      if (
        lj.kind === "turn_start" ||
        lj.kind === "basic" ||
        lj.kind === "counter" ||
        lj.kind === "skill" ||
        lj.kind === "chain"
      ) {
        break;
      }
    }

    if (declIdx >= 0) {
      // Find the log immediately before this basic turn started (where the attacking unit is still at head index 0)
      let turnHeadIdx = declIdx;
      while (
        turnHeadIdx > 0 &&
        !handledSkillIndices.has(turnHeadIdx - 1) &&
        logs[turnHeadIdx - 1].kind !== "basic" &&
        logs[turnHeadIdx - 1].kind !== "skill" &&
        logs[turnHeadIdx - 1].kind !== "end"
      ) {
        turnHeadIdx--;
        if (logs[turnHeadIdx].kind === "turn_start") break;
      }
      const preBasicLog = logs[Math.max(0, turnHeadIdx - 1)];
      for (let m = turnHeadIdx; m < i; m++) {
        basicQueuePreLogs[m] = preBasicLog;
      }

      handledSkillIndices.add(declIdx);
      durations[declIdx] = 1.0;
      for (let m = declIdx + 1; m < i; m++) {
        handledSkillIndices.add(m);
        durations[m] = VISUAL_MICRO_STEP_SEC;
      }
      handledSkillIndices.add(i);
      durations[i] = 1.0;
      immediateImpacts[i] = true;
    }
  }

  // Pass 1.7: CC-skipped basic-attack turn (`cc_skip`):
  // Allocate 1.0s wait while keeping the CC'd unit at `head` (`basicQueuePreLogs`),
  // then at `seg.endSec` increment `hudTurn`, `basicPips`, and rotate `basicTurnQueue` + `turnTransition`.
  for (let i = 0; i < logs.length; i++) {
    if (handledSkillIndices.has(i)) continue;
    const log = logs[i];
    if (log.kind !== "cc_skip") continue;

    let turnHeadIdx = i;
    while (
      turnHeadIdx > 0 &&
      !handledSkillIndices.has(turnHeadIdx - 1) &&
      logs[turnHeadIdx - 1].kind !== "basic" &&
      logs[turnHeadIdx - 1].kind !== "skill" &&
      logs[turnHeadIdx - 1].kind !== "cc_skip" &&
      logs[turnHeadIdx - 1].kind !== "end"
    ) {
      turnHeadIdx--;
      if (logs[turnHeadIdx].kind === "turn_start") break;
    }
    const preBasicLog = logs[Math.max(0, turnHeadIdx - 1)];
    for (let m = turnHeadIdx; m <= i; m++) {
      basicQueuePreLogs[m] = preBasicLog;
    }
    handledSkillIndices.add(i);
    durations[i] = 1.0;
  }

  // Pass 2: Build contiguous, monotonic segments from attributed durations.
  // `dot`/`hot`/`pre_passive` 0.05s steps apply on basic-attack turns (outside skill windows),
  // while non-damage micro-logs inside a skill window take 0s so skill damage blocks stay exact (4.5s / 5.0s / 6.0s).
  const visDur = logs.map((log, i) =>
    durations[i] > 0.0001
      ? durations[i]
      : !handledSkillIndices.has(i) && isPreAttributeBlock(log, false)
        ? VISUAL_MICRO_STEP_SEC
        : 0,
  );
  // Pass 1.9: 엔진 시간에 맞추기 (2026-12-08). 위 단계들은 화면용으로 시간을 다시 나누므로 조금씩 어긋나 쌓인다
  // (시드 777: 마지막 스킬 엔진 206.9초 ↔ 재생 196.8초). 차례 시작([턴 시작]/[스킬 차례])·전투 끝 줄을 기준점으로,
  // 기준점 사이 재생 시간의 합이 엔진 시간 차이와 같도록 그 구간 안의 시간을 같은 비율로 늘리거나 줄인다.
  // 그래서 재생 바·시계·차례 시작 시각은 항상 엔진 로그 시각과 같다.
  const anchors: number[] = [0];
  for (let i = 1; i < logs.length; i++) if (logs[i].kind === "turn_start" || logs[i].kind === "end") anchors.push(i);
  for (let k = 0; k < anchors.length; k++) {
    const a = anchors[k];
    const b = k + 1 < anchors.length ? anchors[k + 1] : logs.length;
    const target = b < logs.length ? Math.max(0, logs[b].elapsedSec - logs[a].elapsedSec) : null;
    if (target === null) continue; // 마지막 구간(전투 끝 줄 뒤)은 그대로
    let sum = 0;
    for (let m = a; m < b; m++) sum += visDur[m];
    if (Math.abs(sum - target) < 0.0005) continue;
    if (sum <= 0.0001) {
      visDur[a] = target;
      continue;
    }
    const f = target / sum;
    for (let m = a; m < b; m++) {
      visDur[m] *= f;
      if (cutInDurations[m] > 0 && f < 1) cutInDurations[m] *= f; // 컷인 길이는 줄 때만 같이 줄임 (늘릴 땐 3초 그대로)
      if (cooldownTickOffsets[m] !== undefined) cooldownTickOffsets[m] = cooldownTickOffsets[m]! * f;
    }
  }

  // 전투 끝 꼬리 (2026-12-09 사용자: 시간 초과 뒤 정산이 끝까지 안 보임). 마지막 시간 있는 줄 뒤의 0초 줄들
  // (사망·방호·링크 피해 정산·행동 정산·전투 끝)이 한 시각에 몰려 재생이 그 앞 줄에서 멈춘 것처럼 보였다.
  // → 꼬리 줄마다 TAIL_STEP_SEC 를 줘서 로그가 끝 줄까지 차례로 넘어가게 한다 (엔진 끝 시각보다 그만큼 길어짐).
  {
    let t = logs.length - 1;
    while (t >= 0 && visDur[t] <= 0.0001) t--;
    for (let m = t + 1; m < logs.length - 1; m++) visDur[m] = TAIL_STEP_SEC;
  }

  // Pass 1.95: PvE Round Transition 5.0s hold (at 1x speed -> 2.5s real-time at x2) with NO cooldown ticks.
  // Applied AFTER Pass 1.9 so anchor time-rescaling does not squash the 0-elapsedSec transition hold!
  const isRoundTransitionFlags = new Array<boolean>(logs.length).fill(false);
  const roundTransitionLabels = new Array<string | undefined>(logs.length).fill(undefined);
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    if (log.kind === "init") {
      const rm = log.title.match(/^([2-9]\d*)라운드 전투 시작/);
      if (rm) {
        visDur[i] = ROUND_TRANSITION_HOLD_SEC;
        isRoundTransitionFlags[i] = true;
        roundTransitionLabels[i] = `${rm[1]}라운드 진입`;
      }
    }
  }

  // Pre-compute cumulative PvE score per log (prefers exact engine `log.pveScore`, falls back to breakdowns/DoT sum)
  const pveScoreByIdx = new Array<number>(logs.length).fill(0);
  let fallbackPveScore = 0;
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    if (typeof log.pveScore === "number") {
      pveScoreByIdx[i] = log.pveScore;
      fallbackPveScore = log.pveScore;
    } else {
      if (log.actorSide === "ally" && log.breakdowns?.length) {
        for (const bd of log.breakdowns) {
          fallbackPveScore += bd.survivalTriggered === "사망" ? (bd.finalHpLoss ?? 0) : (bd.receivedDamage ?? bd.rawDamage ?? 0);
        }
      } else if (log.kind === "dot" && log.actorSide === "enemy") {
        const dm = log.detail.match(/([\d,]+)\s*지속\s*피해/);
        if (dm) fallbackPveScore += Number(dm[1].replace(/,/g, "")) || 0;
      }
      pveScoreByIdx[i] = fallbackPveScore;
    }
  }

  let cursor = 0;
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    const durationSec = Math.round(visDur[i] * 1000) / 1000;
    const startSec = Math.round(cursor * 1000) / 1000;
    const endSec = Math.round((cursor + durationSec) * 1000) / 1000;
    cursor = endSec;
    const seg: TimelineSegment = {
      stepIdx: log.stepIdx,
      startSec,
      endSec,
      durationSec,
      log,
      cutInDurationSec: cutInDurations[i] > 0 ? cutInDurations[i] : undefined,
      immediateImpact: immediateImpacts[i] || undefined,
      cutInSkillMeta: cutInSkillMetas[i],
      cutInActor: cutInActors[i],
      cutInPreLog: cutInPreLogs[i],
      cutInPostLog: cutInPostLogs[i],
      basicQueuePreLog: basicQueuePreLogs[i],
      cooldownTickOffsetSec: cooldownTickOffsets[i],
      cooldownWindowTotalSec: cooldownWindowTotals[i],
      pveScore: pveScoreByIdx[i],
      isRoundTransition: isRoundTransitionFlags[i] || undefined,
      roundTransitionLabel: roundTransitionLabels[i],
    };
    segments.push(seg);
    stepTimeSec.set(log.stepIdx, endSec);

    if (seg.cutInDurationSec && seg.cutInDurationSec > 0) {
      const meta = seg.cutInSkillMeta ?? log.skillMeta;
      const aw = isAwakeningLog(log) || meta?.skillSlot === "awakening";
      const cName = seg.cutInActor?.actorName ?? log.actorName;
      const cSide = seg.cutInActor?.actorSide ?? log.actorSide;
      const casterUnit = cName
        ? log.snapshot.find(
            (u) => u.name === cName && (!cSide || u.side === cSide),
          )
        : undefined;
      const skName = meta?.skillName ?? extractSkillName(log) ?? log.title;
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: startSec,
        kind: aw ? "awakening" : "skill",
        side: cSide,
        label: skName,
        heroName: cName,
        heroImagePath: casterUnit?.imagePath ?? null,
        skillName: skName,
      });
    } else if (log.kind === "survival" && /(?:부활|불굴|불사)/.test(log.title) && !/(?:감소|강화|증가|해제)/.test(log.title)) {
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: endSec,
        kind: "survival",
        side: log.actorSide,
        label: log.title,
      });
    } else if (log.kind === "basic") {
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: startSec,
        kind: "basic",
        side: log.actorSide,
        label: log.title,
      });
    }
  }

  // Pass 2.2: Emit rich "death" markers on damage blocks where 1+ heroes die (or standalone death logs),
  // AND pre-compute deterministic (hudTurn, basicPips, skillTurnSide) per segment.
  const firstSkillTurnLog = logs.find(
    (l) => l.kind === "turn_start" && l.title.includes("[스킬 차례]") && l.actorSide,
  );
  let initSkillSide: "ally" | "enemy" = firstSkillTurnLog?.actorSide ?? "ally";
  if (!firstSkillTurnLog && logs[0]?.snapshot?.length) {
    let allySpd = 0;
    let enemySpd = 0;
    for (const u of logs[0].snapshot) {
      const spd = u.liveStats?.speed ?? 0;
      if (u.side === "ally") allySpd += spd;
      else enemySpd += spd;
    }
    initSkillSide = allySpd >= enemySpd ? "ally" : "enemy";
  }

  let curHudTurn = 0;
  let curBasicPips: 0 | 1 | 2 = 0;
  let curSkillTurnSide: "ally" | "enemy" = initSkillSide;
  let basicTurnCounted = false;
  const accountedDeathLogIndices = new Set<number>();

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const log = seg.log;
    if (log.kind === "turn_start" && !log.title.includes("[스킬 차례]")) {
      basicTurnCounted = false;
    }
    if (log.kind === "init" && log.title.includes("라운드 전투 시작")) {
      basicTurnCounted = false;
      curBasicPips = 0;
      if (log.detail.includes("선공: 아군")) {
        curSkillTurnSide = "ally";
      } else if (log.detail.includes("선공: 적군")) {
        curSkillTurnSide = "enemy";
      } else {
        const allySpd = log.snapshot
          .filter((u) => u.side === "ally" && u.alive)
          .reduce((s, u) => s + (u.liveStats?.speed ?? 0), 0);
        const enemySpd = log.snapshot
          .filter((u) => u.side === "enemy" && u.alive)
          .reduce((s, u) => s + (u.liveStats?.speed ?? 0), 0);
        curSkillTurnSide = allySpd >= enemySpd ? "ally" : "enemy";
      }
    }
    seg.hudTurnBefore = curHudTurn;
    seg.basicPipsBefore = curBasicPips;
    seg.skillTurnSideBefore = curSkillTurnSide;

    // Only genuine basic-turn attacks (`kind === "basic"` at `depth === 0`) or CC-skipped basic turns (`kind === "cc_skip"`)
    // increment hudTurn & basicPips. Counters/reactions/skills never trigger basic-turn head->tail rotation!
    const isBasicDmg =
      log.kind === "basic" &&
      (log.depth ?? 0) === 0 &&
      (seg.durationSec > 0.05 || Boolean(log.breakdowns && log.breakdowns.length > 0));
    const isCcSkip = log.kind === "cc_skip";
    const isSkillDmg = firstSkillDamageIndices.has(i);

    if (!basicTurnCounted && (isBasicDmg || isCcSkip)) {
      basicTurnCounted = true;
      curHudTurn += 1;
      curBasicPips = Math.min(2, curBasicPips + 1) as 0 | 1 | 2;
      seg.hudTransitionAtSec = isCcSkip ? seg.endSec : computeImpactStartSec(seg);
    } else if (isSkillDmg) {
      curBasicPips = 0;
      const castSide = log.actorSide ?? curSkillTurnSide;
      curSkillTurnSide = castSide === "ally" ? "enemy" : "ally";
      seg.hudTransitionAtSec = computeImpactStartSec(seg);
    }

    seg.hudTurnAfter = curHudTurn;
    seg.basicPipsAfter = curBasicPips;
    seg.skillTurnSideAfter = curSkillTurnSide;

    // Rich death marker on damage blocks where 1+ heroes transition from alive -> dead
    if (log.breakdowns && log.breakdowns.length > 0 && i > 0) {
      const prevSnap = segments[i - 1].log.snapshot;
      const prevAliveIds = new Set(prevSnap.filter((u) => u.alive).map((u) => u.unitId));
      const deadList: Array<{ unitId: string; name: string; imagePath: string | null }> = [];
      const seenDead = new Set<string>();

      for (const u of log.snapshot) {
        if (!u.alive && prevAliveIds.has(u.unitId) && !seenDead.has(u.unitId)) {
          seenDead.add(u.unitId);
          deadList.push({ unitId: u.unitId, name: u.name, imagePath: u.imagePath });
        }
      }
      // Also check immediate death logs before the next damage/action segment
      for (let j = i + 1; j < segments.length; j++) {
        const nextLog = segments[j].log;
        if (nextLog.kind === "death") {
          accountedDeathLogIndices.add(j);
          for (const u of nextLog.snapshot) {
            if (!u.alive && prevAliveIds.has(u.unitId) && !seenDead.has(u.unitId)) {
              seenDead.add(u.unitId);
              deadList.push({ unitId: u.unitId, name: u.name, imagePath: u.imagePath });
            }
          }
          continue;
        }
        if (
          nextLog.kind === "turn_start" ||
          nextLog.kind === "basic" ||
          nextLog.kind === "skill" ||
          nextLog.kind === "chain" ||
          (nextLog.breakdowns && nextLog.breakdowns.length > 0)
        ) {
          break;
        }
      }
      if (deadList.length > 0) {
        markers.push({
          stepIdx: log.stepIdx,
          timeSec: seg.startSec,
          kind: "death",
          side: log.actorSide,
          label: deadList.map((d) => `${d.name} 사망`).join(", "),
          deadHeroes: deadList,
        });
      }
    } else if (log.kind === "death" && !accountedDeathLogIndices.has(i)) {
      const deadUnit = log.actorName
        ? log.snapshot.find(
            (u) => u.name === log.actorName && (!log.actorSide || u.side === log.actorSide),
          )
        : undefined;
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: seg.endSec,
        kind: "death",
        side: log.actorSide,
        label: log.title,
        deadHeroes: deadUnit
          ? [{ unitId: deadUnit.unitId, name: deadUnit.name, imagePath: deadUnit.imagePath }]
          : undefined,
      });
    }
  }

  // Pass 2.3: Pre-compute deterministic turnTransition events (basic-turn head rotation + batch revivals)
  for (let i = 1; i < segments.length; i++) {
    const seg = segments[i];
    const prevSeg = segments[i - 1];
    const log = seg.log;

    // 1. Basic-attack head rotation when hudTurn increments
    if ((seg.hudTurnAfter ?? 0) > (seg.hudTurnBefore ?? 0) && seg.hudTransitionAtSec !== undefined) {
      const prevQueue = prevSeg.log.basicTurnQueue ?? [];
      const outgoingUnitId = extractUnitIdFromLog(log) ?? prevQueue[0];
      seg.turnTransitionEvent = {
        startSec: seg.hudTransitionAtSec,
        outgoingUnitId,
        revivedBatchIds: [],
      };
      continue;
    }

    // 2. Revived hero(es) entering basicTurnQueue after a survival/revive log
    const prevAlive = new Set(prevSeg.log.snapshot.filter((u) => u.alive).map((u) => u.unitId));
    const newlyRevived = log.snapshot
      .filter((u) => u.alive && !prevAlive.has(u.unitId))
      .map((u) => u.unitId);
    if (newlyRevived.length > 0) {
      seg.turnTransitionEvent = {
        startSec: seg.startSec,
        revivedBatchIds: newlyRevived,
      };
      continue;
    }

    // 3. Unit(s) removed from basicTurnQueue on death -> smooth 0.3s upward slide for surviving tiles below
    const prevQueue = prevSeg.log.basicTurnQueue ?? [];
    const currQueue = log.basicTurnQueue ?? [];
    if (prevQueue.length > currQueue.length && currQueue.length > 0) {
      const shiftUpByUnitId: Record<string, number> = {};
      for (let currIdx = 0; currIdx < currQueue.length; currIdx++) {
        const uid = currQueue[currIdx];
        const prevIdx = prevQueue.indexOf(uid);
        if (prevIdx > currIdx) {
          shiftUpByUnitId[uid] = prevIdx - currIdx;
        }
      }
      if (Object.keys(shiftUpByUnitId).length > 0) {
        seg.turnTransitionEvent = {
          startSec: seg.startSec,
          revivedBatchIds: [],
          shiftUpByUnitId,
          durationSec: 0.3,
        };
      }
    }
  }

  // Pass 2.5: Defer visual death until the unit's actual `kind === "death"` (`~사망`) block is reached.
  // If a unit becomes `alive: false` in a pre-death damage log and a `death` log for that unit exists
  // ahead before it revives, keep it visually alive (with hp dropping to 0) until that `death` block!
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    let deferred: Set<string> | undefined;
    for (const u of seg.log.snapshot) {
      if (u.alive) continue;
      if (isDeathLogForUnit(seg.log, u)) continue;
      // Check if an upcoming `death` log for this unit exists before it becomes alive again
      for (let j = i + 1; j < segments.length; j++) {
        const nextLog = segments[j].log;
        if (isDeathLogForUnit(nextLog, u)) {
          if (!deferred) deferred = new Set<string>();
          deferred.add(u.unitId);
          break;
        }
        const nextU = nextLog.snapshot.find((x) => x.unitId === u.unitId);
        if (nextU && nextU.alive) break;
      }
    }
    if (deferred) seg.deferredDeathUnitIds = deferred;
  }

  // Pass 3: Pre-compute unified per-unit de-overlapped popup schedule
  // (all HitPopups + DoT/HoT/direct-heal popups for the same unitId spaced by >= POPUP_UNIT_STAGGER_SEC = 0.6s)
  type PopupCandidate =
    | {
        type: "hit";
        unitId: string;
        stepIdx: number;
        baseSpawnSec: number;
        subOrder: number;
        id: string;
        hitIndex: number;
        totalHits: number;
        breakdown: DamageBreakdown;
      }
    | {
        type: "dotHot";
        unitId: string;
        stepIdx: number;
        baseSpawnSec: number;
        subOrder: number;
        id: string;
        kind: "dot" | "hot" | "heal";
        label: string;
        amountNum?: number;
        amountText: string;
      };

  const candidatesByUnit = new Map<string, PopupCandidate[]>();
  const addCandidate = (c: PopupCandidate) => {
    const list = candidatesByUnit.get(c.unitId);
    if (list) list.push(c);
    else candidatesByUnit.set(c.unitId, [c]);
  };

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];

    // 1. Per-hit damage popups
    if (s.log.breakdowns && s.log.breakdowns.length > 0) {
      const byUnit = new Map<string, DamageBreakdown[]>();
      for (const bd of s.log.breakdowns) {
        const uid = bd.defenderUnitId ?? resolveDefenderUnitId(s.log, bd.defenderName);
        if (!uid) continue;
        const list = byUnit.get(uid);
        if (list) list.push(bd);
        else byUnit.set(uid, [bd]);
      }

      const impactStartSec = computeImpactStartSec(s);
      for (const [uid, unitHits] of byUnit) {
        const totalHits = unitHits.length;
        for (let hitIndex = 0; hitIndex < totalHits; hitIndex++) {
          addCandidate({
            type: "hit",
            unitId: uid,
            stepIdx: s.log.stepIdx,
            baseSpawnSec: impactStartSec + hitIndex * POPUP_UNIT_STAGGER_SEC,
            subOrder: hitIndex,
            id: `${s.log.stepIdx}-hit-${uid}-${hitIndex}`,
            hitIndex,
            totalHits,
            breakdown: unitHits[hitIndex],
          });
        }
      }
    }

    // 2. DoT / HoT popups
    if (s.log.kind === "dot" || s.log.kind === "hot") {
      const parsed = parseDotHotPopup(s.log, 0);
      if (parsed) {
        addCandidate({
          type: "dotHot",
          unitId: parsed.unitId,
          stepIdx: s.log.stepIdx,
          baseSpawnSec: s.endSec,
          subOrder: 500,
          id: parsed.id,
          kind: parsed.kind,
          label: parsed.label,
          amountNum: parsed.amountNum,
          amountText: parsed.amountText,
        });
      }
      continue;
    }

    // 3. Direct heals (positive HP delta for already-alive units)
    if (s.log.kind !== "init" && i > 0) {
      const impactStartSec = computeImpactStartSec(s);
      const prevSnapLog = segments[i - 1].log;
      const prevSnapById = new Map(prevSnapLog.snapshot.map((u) => [u.unitId, u]));
      for (const currU of s.log.snapshot) {
        const prevU = prevSnapById.get(currU.unitId);
        if (!prevU || !prevU.alive || !currU.alive) continue;
        const hpDelta = Math.round(currU.hp - prevU.hp);
        if (hpDelta > 0) {
          addCandidate({
            type: "dotHot",
            unitId: currU.unitId,
            stepIdx: s.log.stepIdx,
            baseSpawnSec: impactStartSec,
            subOrder: 1000,
            id: `${s.log.stepIdx}-heal-${currU.unitId}`,
            kind: "heal",
            label: s.log.title.replace(/^↳*\s*/, ""),
            amountNum: hpDelta,
            amountText: `+${hpDelta}`,
          });
        }
      }
    }
  }

  const scheduledHitPopups: ScheduledHitPopup[] = [];
  const scheduledDotHotPopups: ScheduledDotHotPopup[] = [];

  for (const list of candidatesByUnit.values()) {
    list.sort(
      (a, b) =>
        a.baseSpawnSec - b.baseSpawnSec ||
        a.stepIdx - b.stepIdx ||
        a.subOrder - b.subOrder,
    );
    let prevSpawnSec = -Infinity;
    for (const c of list) {
      const spawnSec =
        Math.round(Math.max(c.baseSpawnSec, prevSpawnSec + POPUP_UNIT_STAGGER_SEC) * 1000) / 1000;
      prevSpawnSec = spawnSec;
      if (c.type === "hit") {
        scheduledHitPopups.push({
          id: c.id,
          unitId: c.unitId,
          stepIdx: c.stepIdx,
          hitIndex: c.hitIndex,
          totalHits: c.totalHits,
          breakdown: c.breakdown,
          spawnSec,
          lifetimeSec: POPUP_LIFETIME_SEC,
        });
      } else {
        scheduledDotHotPopups.push({
          id: c.id,
          unitId: c.unitId,
          stepIdx: c.stepIdx,
          kind: c.kind,
          label: c.label,
          amountNum: c.amountNum,
          amountText: c.amountText,
          spawnSec,
          lifetimeSec: POPUP_LIFETIME_SEC,
        });
      }
    }
  }

  scheduledHitPopups.sort(
    (a, b) => a.spawnSec - b.spawnSec || a.stepIdx - b.stepIdx || a.hitIndex - b.hitIndex,
  );
  scheduledDotHotPopups.sort((a, b) => a.spawnSec - b.spawnSec || a.stepIdx - b.stepIdx);

  // 끝 줄 뒤에도 피해 숫자가 다 떠오르고 사라질 때까지(최소 END_HOLD_SEC) 재생을 이어 간다.
  // 그 사이 시각은 어느 구간에도 안 들어가 sampleTimelineAt 이 마지막 줄(전투 끝)을 고른다.
  let popupEndSec = 0;
  for (const p of scheduledHitPopups) popupEndSec = Math.max(popupEndSec, p.spawnSec + p.lifetimeSec);
  for (const p of scheduledDotHotPopups) popupEndSec = Math.max(popupEndSec, p.spawnSec + p.lifetimeSec);
  const totalDurationSec = Math.round(Math.max(0.1, cursor + END_HOLD_SEC, popupEndSec) * 1000) / 1000;

  return {
    segments,
    totalDurationSec,
    markers,
    stepTimeSec,
    scheduledHitPopups,
    scheduledDotHotPopups,
  };
}

export function sampleTimelineAt(
  timeline: PlaybackTimeline,
  rawPlayheadSec: number,
  preferredStepIdx?: number | null,
): PlaybackFrame | null {
  const { segments, totalDurationSec } = timeline;
  if (segments.length === 0) return null;

  const playheadSec = Math.max(0, Math.min(totalDurationSec, rawPlayheadSec));

  let activeIndex = -1;
  if (preferredStepIdx != null) {
    const idx = segments.findIndex((s) => s.stepIdx === preferredStepIdx);
    if (idx >= 0) {
      const seg = segments[idx];
      if (playheadSec >= seg.startSec - 0.001 && playheadSec <= seg.endSec + 0.001) {
        activeIndex = idx;
      }
    }
  }

  if (activeIndex < 0 && playheadSec >= segments[segments.length - 1].startSec - 0.0005) {
    activeIndex = segments.length - 1; // 전투 끝 줄 (같은 시각 구간이 여럿이어도 끝 줄)
  }

  if (activeIndex < 0) {
    // Binary search for segment containing playheadSec (prefer timed segment over 0-duration tail)
    let lo = 0;
    let hi = segments.length - 1;
    let best = segments.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const seg = segments[mid];
      if (playheadSec < seg.startSec) {
        hi = mid - 1;
      } else if (playheadSec > seg.endSec) {
        lo = mid + 1;
      } else {
        best = mid;
        break;
      }
    }
    // If multiple segments share the exact timestamp, prefer one with duration > 0 if playhead < endSec
    activeIndex = best;
    if (segments[activeIndex].durationSec === 0) {
      for (let j = activeIndex; j < segments.length; j++) {
        if (segments[j].startSec > playheadSec) break;
        if (segments[j].endSec >= playheadSec) activeIndex = j;
      }
    }
  }

  const seg = segments[activeIndex];
  const prevSeg = segments[Math.max(0, activeIndex - 1)];
  const currLog = seg.log;
  const prevLog = prevSeg.log;
  const progress =
    seg.durationSec > 0.001
      ? clamp01((playheadSec - seg.startSec) / seg.durationSec)
      : 1;

  const segCutInSec = seg.cutInDurationSec ?? 0;
  const cutInEnabled = segCutInSec > 0;
  const cutInEndSec = seg.startSec + segCutInSec;
  const isCutInActive =
    cutInEnabled && playheadSec >= seg.startSec && playheadSec < cutInEndSec;
  const cutInProgress = cutInEnabled
    ? clamp01((playheadSec - seg.startSec) / segCutInSec)
    : 0;

  // Interpolate unit HP, shield, awakening gauge, and cooldowns
  // For timed skills (durationSec >= 3.5): keep dmgT = 0 during the 3.0s cut-in, then interpolate over [startSec + 3.0, endSec]
  // For basic/shorter segments: interpolate over [impactStartSec, endSec]
  const segImpactStartSec = computeImpactStartSec(seg);
  const dmgT =
    seg.durationSec > 0.05
      ? playheadSec < segImpactStartSec
        ? 0
        : clamp01((playheadSec - segImpactStartSec) / Math.max(0.01, seg.endSec - segImpactStartSec))
      : 1;

  const prevById = new Map(prevLog.snapshot.map((u) => [u.unitId, u]));
  const cutInPreById =
    isCutInActive && seg.cutInPreLog
      ? new Map(seg.cutInPreLog.snapshot.map((u) => [u.unitId, u]))
      : null;
  const cutInPostById =
    isCutInActive && seg.cutInPostLog
      ? new Map(seg.cutInPostLog.snapshot.map((u) => [u.unitId, u]))
      : null;
  const cutInElapsedSec = cutInProgress * segCutInSec;

  const units: InterpolatedUnitState[] = currLog.snapshot.map((currU) => {
    // During the skill cut-in (`isCutInActive`), freeze ALL hero HP/shield/buff/HP-swap/alive state
    // strictly at the pre-skill declaration snapshot (`cutInPreLog`),
    // EXCEPT cooldowns: the caster's used skill enters cooldown immediately at `cutInStart` and
    // all active cooldowns tick down smoothly across `[cutInStart, cutInEnd]`!
    if (isCutInActive) {
      const frozenU = cutInPreById?.get(currU.unitId) ?? prevById.get(currU.unitId) ?? currU;
      const postU = cutInPostById?.get(currU.unitId);
      const isCasterAwakeningCast =
        Boolean(postU) &&
        (seg.cutInSkillMeta?.skillSlot === "awakening" || isAwakeningLog(currLog)) &&
        (currLog.actorName === frozenU.name && (!currLog.actorSide || currLog.actorSide === frozenU.side)) &&
        postU!.awakeningGauge < frozenU.awakeningGauge;
      const awakeningGauge = isCasterAwakeningCast ? postU!.awakeningGauge : frozenU.awakeningGauge;

      const cooldowns = frozenU.cooldowns.map((cd, idx) => {
        const postCd = postU?.cooldowns[idx];
        if (postCd && postCd.skillName === cd.skillName) {
          // Newly triggered skill cooldown (0 -> >0.5s): enters full cooldown immediately at cut-in start and does NOT tick down during its own cast
          if (cd.remainingSec <= 0.05 && postCd.remainingSec > 0.5) {
            return {
              ...postCd,
            };
          }
          // Awakening used flag flipped immediately
          if (postCd.awakeningUsed && !cd.awakeningUsed) {
            return { ...postCd };
          }
        }
        // Any already-active cooldown continues ticking down smoothly during cut-in
        if (cd.remainingSec > 0.05) {
          return {
            ...cd,
            remainingSec: Math.max(0, Math.round((cd.remainingSec - cutInElapsedSec) * 10) / 10),
          };
        }
        return cd;
      });

      return {
        ...frozenU,
        awakeningGauge,
        cooldowns,
        hpRatio: frozenU.maxHp > 0 ? clamp01(frozenU.hp / frozenU.maxHp) : 0,
        shieldRatio: frozenU.maxHp > 0 ? clamp01(frozenU.shield / frozenU.maxHp) : 0,
        awakeningRatio:
          frozenU.awakeningMax > 0 ? clamp01(awakeningGauge / frozenU.awakeningMax) : 0,
      };
    }

    if (seg.isRoundTransition) {
      return {
        ...currU,
        hpRatio: currU.maxHp > 0 ? clamp01(currU.hp / currU.maxHp) : 0,
        shieldRatio: currU.maxHp > 0 ? clamp01(currU.shield / currU.maxHp) : 0,
        awakeningRatio:
          currU.awakeningMax > 0 ? clamp01(currU.awakeningGauge / currU.awakeningMax) : 0,
      };
    }

    const prevU = prevById.get(currU.unitId);
    const hp = prevU ? Math.round(lerp(prevU.hp, currU.hp, dmgT)) : currU.hp;
    const shield = prevU ? Math.round(lerp(prevU.shield, currU.shield, dmgT)) : currU.shield;
    const awakeningGauge = prevU
      ? Math.round(lerp(prevU.awakeningGauge, currU.awakeningGauge, progress))
      : currU.awakeningGauge;

    // Never show a unit as dead before its `~사망` block!
    const isDeferredDeath = Boolean(seg.deferredDeathUnitIds?.has(currU.unitId));
    const visualAlive = currU.alive ? true : isDeferredDeath ? true : false;

    const preWinU = seg.cutInPreLog?.snapshot.find((u) => u.unitId === currU.unitId);
    const cooldowns = currU.cooldowns.map((cd, idx) => {
      if (seg.cooldownTickOffsetSec !== undefined) {
        const preWinCd = preWinU?.cooldowns[idx];
        const isJustCastSelf =
          Boolean(preWinCd) &&
          preWinCd!.skillName === cd.skillName &&
          preWinCd!.remainingSec <= 0.05 &&
          cd.remainingSec > 0.5;
        if (isJustCastSelf) {
          const selfTail = DEFAULT_SIM_TUNING.dtSkillSelfTailSec ?? 0;
          if (selfTail > 0 && seg.cooldownWindowTotalSec && seg.cooldownWindowTotalSec > 0) {
            const elapsedInWin = seg.cooldownTickOffsetSec + progress * seg.durationSec;
            const tailStart = Math.max(0, seg.cooldownWindowTotalSec - selfTail);
            const selfTicked = Math.max(0, Math.min(selfTail, elapsedInWin - tailStart));
            return {
              ...cd,
              remainingSec: Math.max(0, Math.round((cd.remainingSec - selfTicked) * 100) / 100),
            };
          }
          return { ...cd };
        }
        const ticked = cd.remainingSec > 0.05
          ? Math.max(0, Math.round((cd.remainingSec - (seg.cooldownTickOffsetSec + progress * seg.durationSec)) * 10) / 10)
          : cd.remainingSec;
        return { ...cd, remainingSec: ticked };
      }
      const prevCd = prevU?.cooldowns[idx];
      const remainingSec =
        prevCd && prevCd.skillName === cd.skillName && Math.abs(prevCd.remainingSec - cd.remainingSec) <= seg.durationSec + 0.5
          ? Math.max(0, Math.round(lerp(prevCd.remainingSec, cd.remainingSec, progress) * 10) / 10)
          : cd.remainingSec;
      return { ...cd, remainingSec };
    });

    return {
      ...currU,
      alive: visualAlive,
      hp,
      shield,
      awakeningGauge,
      cooldowns,
      hpRatio: currU.maxHp > 0 ? clamp01(hp / currU.maxHp) : 0,
      shieldRatio: currU.maxHp > 0 ? clamp01(shield / currU.maxHp) : 0,
      awakeningRatio: currU.awakeningMax > 0 ? clamp01(awakeningGauge / currU.awakeningMax) : 0,
    };
  });

  // Filter pre-computed per-unit de-overlapped Hit & DoT/HoT/Heal popups (0.6s game time = 0.3s @ 2x)
  const recentHitPopups: HitPopup[] = [];
  for (const p of timeline.scheduledHitPopups) {
    const ageSec = playheadSec - p.spawnSec;
    if (ageSec < -0.0005) break;
    if (ageSec < p.lifetimeSec - 0.0005) {
      recentHitPopups.push({
        id: p.id,
        unitId: p.unitId,
        stepIdx: p.stepIdx,
        hitIndex: p.hitIndex,
        totalHits: p.totalHits,
        breakdown: p.breakdown,
        ageSec: Math.max(0, ageSec),
        lifetimeSec: p.lifetimeSec,
      });
    }
  }

  const recentDotHotPopups: DotHotPopup[] = [];
  for (const p of timeline.scheduledDotHotPopups) {
    const ageSec = playheadSec - p.spawnSec;
    if (ageSec < -0.0005) break;
    if (ageSec < p.lifetimeSec - 0.0005) {
      recentDotHotPopups.push({
        id: p.id,
        unitId: p.unitId,
        kind: p.kind,
        label: p.label,
        amountNum: p.amountNum,
        amountText: p.amountText,
        ageSec: Math.max(0, ageSec),
        lifetimeSec: p.lifetimeSec,
      });
    }
  }

  const usePreBasicQueue =
    Boolean(seg.basicQueuePreLog?.basicTurnQueue) &&
    (seg.hudTransitionAtSec === undefined || playheadSec < seg.hudTransitionAtSec);
  const rawQueueSource =
    (isCutInActive && seg.cutInPreLog?.basicTurnQueue) ||
    (usePreBasicQueue ? seg.basicQueuePreLog?.basicTurnQueue : undefined) ||
    currLog.basicTurnQueue;
  const basicTurnQueue: string[] =
    rawQueueSource !== undefined
      ? rawQueueSource
      : currLog.snapshot
          .filter((u) => u.alive)
          .sort((a, b) => {
            const sa = a.liveStats?.speed ?? 0;
            const sb = b.liveStats?.speed ?? 0;
            if (sb !== sa) return sb - sa;
            return a.slot - b.slot;
          })
          .map((u) => u.unitId);

  const breakdowns = currLog.breakdowns ?? [];
  const maxHitCount = Math.max(1, breakdowns.length);
  const activeSkillMeta = seg.cutInSkillMeta ?? currLog.skillMeta;
  const aw = isAwakeningLog(currLog) || activeSkillMeta?.skillSlot === "awakening";
  const isSkill = currLog.kind === "skill" || Boolean(activeSkillMeta?.isCutInSkill);
  const isBasicOrCounter = currLog.kind === "basic" || currLog.kind === "counter";
  const isSurvival = currLog.kind === "survival";

  const hudTransitionReached =
    seg.hudTransitionAtSec === undefined || playheadSec >= seg.hudTransitionAtSec;
  const hudTurn = (hudTransitionReached ? seg.hudTurnAfter : seg.hudTurnBefore) ?? 0;
  const basicPips = (hudTransitionReached ? seg.basicPipsAfter : seg.basicPipsBefore) ?? 0;
  const skillTurnSide =
    (hudTransitionReached ? seg.skillTurnSideAfter : seg.skillTurnSideBefore) ?? "ally";

  let turnTransition: PlaybackFrame["turnTransition"];
  const MAX_TURN_TRANSITION_DUR_SEC = 0.6;
  for (let i = activeIndex; i >= 0; i--) {
    const ev = segments[i].turnTransitionEvent;
    if (!ev) {
      if (playheadSec - segments[i].endSec > MAX_TURN_TRANSITION_DUR_SEC) break;
      continue;
    }
    const dur = ev.durationSec ?? MAX_TURN_TRANSITION_DUR_SEC;
    const elapsed = playheadSec - ev.startSec;
    if (elapsed >= 0 && elapsed < dur) {
      turnTransition = {
        outgoingUnitId: ev.outgoingUnitId,
        revivedBatchIds: ev.revivedBatchIds,
        shiftUpByUnitId: ev.shiftUpByUnitId,
        progress: clamp01(elapsed / dur),
      };
      break;
    }
    if (elapsed >= dur) break;
  }

  const pveScore = isCutInActive
    ? (seg.cutInPreLog?.pveScore ?? prevSeg.pveScore ?? 0)
    : seg.isRoundTransition
      ? (seg.pveScore ?? prevSeg.pveScore ?? 0)
      : Math.round(lerp(prevSeg.pveScore ?? 0, seg.pveScore ?? 0, dmgT));

  const resolvedActorName = seg.cutInActor?.actorName ?? currLog.actorName;
  const resolvedActorSide = seg.cutInActor?.actorSide ?? currLog.actorSide;
  const resolvedActorUnitId = seg.cutInActor?.actorUnitId ?? extractUnitIdFromLog(currLog);

  return {
    playheadSec,
    totalDurationSec,
    activeStepIdx: currLog.stepIdx,
    currLog,
    prevLog,
    segmentProgress: progress,
    units,
    basicTurnQueue,
    actionCue: {
      stepIdx: currLog.stepIdx,
      kind: currLog.kind,
      actorName: resolvedActorName,
      actorSide: resolvedActorSide,
      actorUnitId: resolvedActorUnitId,
      skillName: (seg.cutInSkillMeta ?? currLog.skillMeta)?.skillName ?? extractSkillName(currLog),
      isAwakening: aw || (seg.cutInSkillMeta?.skillSlot === "awakening"),
      isSkill,
      isBasicOrCounter,
      isSurvival,
      isCutInActive,
      cutInProgress,
      cutInSubtitle: cutInEnabled
        ? ((seg.cutInSkillMeta ?? currLog.skillMeta)?.effectTitles?.length
            ? (seg.cutInSkillMeta ?? currLog.skillMeta)!.effectTitles.join(", ")
            : extractCutInSubtitle(currLog))
        : undefined,
      title: currLog.title,
      detail: currLog.detail,
      progress,
      breakdowns,
      maxHitCount,
    },
    recentHitPopups,
    recentDotHotPopups,
    turn: currLog.turn,
    hudTurn,
    basicPips,
    skillTurnSide,
    turnTransition,
    queuePhase: currLog.queuePhase,
    pveScore,
    isRoundTransition: Boolean(seg.isRoundTransition),
    roundTransitionLabel: seg.roundTransitionLabel,
  };
}
