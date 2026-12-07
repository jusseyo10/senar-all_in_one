import type {
  BattleEventLog,
  DamageBreakdown,
  UnitMiniSnapshot,
} from "./simTypes";

export interface TimelineMarker {
  stepIdx: number;
  timeSec: number;
  kind: "skill" | "awakening" | "survival" | "death" | "basic";
  side?: "ally" | "enemy";
  label: string;
}

export interface TimelineSegment {
  stepIdx: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  log: BattleEventLog;
}

export interface PlaybackTimeline {
  segments: TimelineSegment[];
  totalDurationSec: number;
  markers: TimelineMarker[];
  stepTimeSec: Map<number, number>;
}

export interface DotHotPopup {
  id: string;
  unitId: string;
  kind: "dot" | "hot";
  label: string;
  amountText: string;
  ageSec: number;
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
  actionCue: ActiveActionCue;
  recentDotHotPopups: DotHotPopup[];
  turn: number;
  queuePhase?: string;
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
  if (!log.actorName) return undefined;
  const matched = log.snapshot.find(
    (u) => u.name === log.actorName && (!log.actorSide || u.side === log.actorSide),
  );
  return matched?.unitId;
}

function parseDotHotPopup(log: BattleEventLog, ageSec: number): DotHotPopup | null {
  if (log.kind !== "dot" && log.kind !== "hot") return null;
  const target = log.snapshot.find(
    (u) =>
      (!log.actorSide || u.side === log.actorSide) &&
      (log.actorName ? u.name === log.actorName : log.title.includes(u.name)),
  );
  if (!target) return null;
  const numMatch = log.detail.match(/(\d[\d,]*)/);
  const amountText = numMatch
    ? `${log.kind === "dot" ? "-" : "+"}${numMatch[1]}`
    : log.kind === "dot"
      ? "DoT"
      : "HoT";
  return {
    id: `${log.stepIdx}-${target.unitId}`,
    unitId: target.unitId,
    kind: log.kind,
    label: log.title.replace(/^↳*\s*/, ""),
    amountText,
    ageSec,
  };
}

export function buildPlaybackTimeline(logs: BattleEventLog[]): PlaybackTimeline {
  const segments: TimelineSegment[] = [];
  const markers: TimelineMarker[] = [];
  const stepTimeSec = new Map<number, number>();

  let prevEnd = 0;
  for (let i = 0; i < logs.length; i++) {
    const log = logs[i];
    const endSec = Math.max(prevEnd, log.elapsedSec);
    const startSec = prevEnd;
    const durationSec = Math.max(0, endSec - startSec);
    segments.push({
      stepIdx: log.stepIdx,
      startSec,
      endSec,
      durationSec,
      log,
    });
    stepTimeSec.set(log.stepIdx, endSec);
    prevEnd = endSec;

    if (log.kind === "skill") {
      const aw = isAwakeningLog(log);
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: endSec,
        kind: aw ? "awakening" : "skill",
        side: log.actorSide,
        label: extractSkillName(log) ?? log.title,
      });
    } else if (log.kind === "survival" && /(?:부활|불굴|불사)/.test(log.title) && !/감소/.test(log.title)) {
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: endSec,
        kind: "survival",
        side: log.actorSide,
        label: log.title,
      });
    } else if (log.kind === "death") {
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: endSec,
        kind: "death",
        side: log.actorSide,
        label: log.title,
      });
    } else if (log.kind === "basic") {
      markers.push({
        stepIdx: log.stepIdx,
        timeSec: endSec,
        kind: "basic",
        side: log.actorSide,
        label: log.title,
      });
    }
  }

  return {
    segments,
    totalDurationSec: Math.max(0.1, prevEnd),
    markers,
    stepTimeSec,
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

  // Interpolate unit HP, shield, awakening gauge, and cooldowns
  const prevById = new Map(prevLog.snapshot.map((u) => [u.unitId, u]));
  const units: InterpolatedUnitState[] = currLog.snapshot.map((currU) => {
    const prevU = prevById.get(currU.unitId);
    // For attacks/skills, visually drop HP/shield smoothly during [0.25, 0.85] of segment
    const dmgT = clamp01((progress - 0.25) / 0.6);
    const hp = prevU ? Math.round(lerp(prevU.hp, currU.hp, dmgT)) : currU.hp;
    const shield = prevU ? Math.round(lerp(prevU.shield, currU.shield, dmgT)) : currU.shield;
    const awakeningGauge = prevU
      ? Math.round(lerp(prevU.awakeningGauge, currU.awakeningGauge, progress))
      : currU.awakeningGauge;

    const cooldowns = currU.cooldowns.map((cd, idx) => {
      const prevCd = prevU?.cooldowns[idx];
      const remainingSec =
        prevCd && prevCd.skillName === cd.skillName && Math.abs(prevCd.remainingSec - cd.remainingSec) <= seg.durationSec + 0.5
          ? Math.max(0, Math.round(lerp(prevCd.remainingSec, cd.remainingSec, progress) * 10) / 10)
          : cd.remainingSec;
      return { ...cd, remainingSec };
    });

    return {
      ...currU,
      hp,
      shield,
      awakeningGauge,
      cooldowns,
      hpRatio: currU.maxHp > 0 ? clamp01(hp / currU.maxHp) : 0,
      shieldRatio: currU.maxHp > 0 ? clamp01(shield / currU.maxHp) : 0,
      awakeningRatio: currU.awakeningMax > 0 ? clamp01(awakeningGauge / currU.awakeningMax) : 0,
    };
  });

  // Collect recent DoT / HoT popups within 0.65s window so 0.05s ticks stay readable
  const recentDotHotPopups: DotHotPopup[] = [];
  for (let i = activeIndex; i >= 0; i--) {
    const s = segments[i];
    const ageSec = playheadSec - s.endSec;
    if (ageSec > 0.65) break;
    if (ageSec >= -0.05 && (s.log.kind === "dot" || s.log.kind === "hot")) {
      const popup = parseDotHotPopup(s.log, Math.max(0, ageSec));
      if (popup) recentDotHotPopups.push(popup);
    }
  }

  const breakdowns = currLog.breakdowns ?? [];
  const maxHitCount = Math.max(1, breakdowns.length);
  const aw = isAwakeningLog(currLog);
  const isSkill = currLog.kind === "skill";
  const isBasicOrCounter = currLog.kind === "basic";
  const isSurvival = currLog.kind === "survival";

  return {
    playheadSec,
    totalDurationSec,
    activeStepIdx: currLog.stepIdx,
    currLog,
    prevLog,
    segmentProgress: progress,
    units,
    actionCue: {
      stepIdx: currLog.stepIdx,
      kind: currLog.kind,
      actorName: currLog.actorName,
      actorSide: currLog.actorSide,
      actorUnitId: extractUnitIdFromLog(currLog),
      skillName: extractSkillName(currLog),
      isAwakening: aw,
      isSkill,
      isBasicOrCounter,
      isSurvival,
      title: currLog.title,
      detail: currLog.detail,
      progress,
      breakdowns,
      maxHitCount,
    },
    recentDotHotPopups,
    turn: currLog.turn,
    queuePhase: currLog.queuePhase,
  };
}
