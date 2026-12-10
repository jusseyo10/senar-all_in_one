"use client";

import { buffClassLabel, classifyFifoBadge } from "@/lib/simulator/buffClass";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formationCounts } from "../../lib/guideCatalog";
import type {
  InterpolatedUnitState,
  PlaybackFrame,
} from "../../lib/simulator/playbackTimeline";
import DamageNumberOverlay, {
  type FloatingDamageHit,
  type FloatingPopupItem,
} from "./DamageNumberOverlay";
import { UnitPortraitImg } from "@/components/heroes/HeroIcon";

interface BattleStage25DProps {
  frame: PlaybackFrame;
  allyFormation?: string;
  enemyFormation?: string;
  allyTeamSpeed: number;
  enemyTeamSpeed: number;
  timeoutSec: number;
  playbackSpeed?: number;
  onChangeSpeed?: (speed: number) => void;
  selectedUnitId?: string | null;
  onSelectUnit?: (unit: InterpolatedUnitState) => void;
  onSelectSkill?: (
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => void;
  bottomOverlay?: React.ReactNode;
  isSiege?: boolean;
  /** 공성전 3R 보스 패시브 (상단 보스 스킬 줄 맨 오른쪽) */
  siegeBossPassive?: { name: string; iconPath: string | null } | null;
  siegeRound?: number;
  siegeMaxTurns?: number;
  siegeScore?: number;
  autoSkillMode?: "auto" | "manual";
  autoSkillOn?: boolean;
  onToggleAutoSkill?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function parsePopupNumeric(amountText: string, amountNum?: number): number {
  if (typeof amountNum === "number" && Number.isFinite(amountNum) && amountNum > 0) {
    return Math.round(amountNum);
  }
  const digits = amountText.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function hasFieldAura(u: InterpolatedUnitState): boolean {
  return u.alive && Boolean(u.fieldBadges?.some((b) => b.label.includes("오오라")));
}

function hasCamouflage(u: InterpolatedUnitState): boolean {
  if (!u.alive) return false;
  return (
    u.fifoBadges.some((b) => b.label.includes("위장")) ||
    (u.permanentBadges ?? []).some((b) => b.label.includes("위장"))
  );
}

function isIndomitableActive(u: InterpolatedUnitState): boolean {
  return (
    u.alive &&
    (u.indomitableHits > 0 || u.fifoBadges.some((b) => b.label === "생명력 고정"))
  );
}

/** Generic circular role emblem + transcendence winged dragon crest (<6 plain, 6-11 silver-blue dragon, 12+ gold dragon) */
function RoleTranscendenceCrest({
  roleType,
  transcendence = 0,
}: {
  roleType?: string;
  transcendence?: number;
}) {
  const tier: "gold" | "silver" | "none" =
    transcendence >= 12 ? "gold" : transcendence >= 6 ? "silver" : "none";

  // Role circle color + icon glyph
  let circleFill = "#6d28d9"; // 만능형 default
  if (roleType?.includes("공격")) circleFill = "#b91c1c";
  else if (roleType?.includes("마법")) circleFill = "#1d4ed8";
  else if (roleType?.includes("방어")) circleFill = "#92400e";
  else if (roleType?.includes("지원")) circleFill = "#047857";

  return (
    <div
      className="relative w-9 h-9 shrink-0 -mr-2.5 z-30 pointer-events-none select-none"
      aria-hidden="true"
    >
      <svg viewBox="0 0 44 44" className="w-full h-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.9)]">
        <defs>
          <linearGradient id="crest-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#fff7ad" />
            <stop offset="45%" stopColor="#facc15" />
            <stop offset="100%" stopColor="#c2410c" />
          </linearGradient>
          <linearGradient id="crest-silver" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="50%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#1d4ed8" />
          </linearGradient>
        </defs>

        {/* Winged dragon crest behind/around the role circle for transcendence >= 6 */}
        {tier !== "none" && (
          <g>
            {/* Left dragon wing */}
            <path
              d="M 14 26 C 6 24, 3 14, 5 7 C 9 11, 12 13, 15 14 L 11 19 L 15 22 Z"
              fill={tier === "gold" ? "url(#crest-gold)" : "url(#crest-silver)"}
              stroke="#0f172a"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Curved dragon body + neck + horned head wrapping top-right */}
            <path
              d="M 17 35 C 9 30, 8 15, 18 9 C 23 6, 28 7, 32 10 L 35 6 L 34 11 L 38 14 L 32 16 C 28 13, 22 12, 18 16 C 14 21, 15 29, 22 33 Z"
              fill={tier === "gold" ? "url(#crest-gold)" : "url(#crest-silver)"}
              stroke="#0f172a"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Dragon eye */}
            <circle cx="32.5" cy="12.5" r="1.2" fill={tier === "gold" ? "#ef4444" : "#f43f5e"} />
          </g>
        )}

        {/* Inner role circle */}
        <circle
          cx="23"
          cy="23"
          r="11.5"
          fill={circleFill}
          stroke={tier === "gold" ? "#fde047" : tier === "silver" ? "#bae6fd" : "#cbd5e1"}
          strokeWidth="1.8"
        />

        {/* Role icon inside circle */}
        {roleType?.includes("공격") ? (
          <path
            d="M 18 28 L 27 19 M 24 18 L 28 18 L 28 22 M 17 25 L 21 29"
            stroke="#ffffff"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ) : roleType?.includes("마법") ? (
          <path
            d="M 23 16 L 24.8 21.2 L 30 23 L 24.8 24.8 L 23 30 L 21.2 24.8 L 16 23 L 21.2 21.2 Z"
            fill="#ffffff"
          />
        ) : roleType?.includes("방어") ? (
          <path
            d="M 23 16.5 L 28.5 18.8 V23.5 C28.5 27 26 29.3 23 30.5 C20 29.3 17.5 27 17.5 23.5 V18.8 Z"
            fill="#ffffff"
          />
        ) : roleType?.includes("지원") ? (
          <path
            d="M 23 17.5 V28.5 M 17.5 23 H28.5"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ) : (
          /* 만능형 5-point star */
          <polygon
            points="23,16 24.9,20.4 29.6,20.8 26,23.9 27.1,28.5 23,26 18.9,28.5 20,23.9 16.4,20.8 21.1,20.4"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

/** 불사 (Immortality): Wide two-layer spinning fiery red-orange ground aura (back ring z-0 + front wrap z-20) */
function ImmortalityGroundAura() {
  return (
    <>
      {/* Back layer (z-0): wide glowing crimson floor + full tilted spinning flame ring */}
      <div
        className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[184px] h-[72px] lg:w-[204px] lg:h-[80px] pointer-events-none select-none z-0"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 rounded-full blur-[7px]"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(220,38,38,0.62) 0%, rgba(255,69,0,0.72) 56%, rgba(185,28,28,0) 84%)",
          }}
        />
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ transform: "rotateX(68deg)" }}
        >
          <svg
            viewBox="0 0 180 180"
            className="w-[184px] h-[184px] lg:w-[204px] lg:h-[204px] animate-spin drop-shadow-[0_0_12px_rgba(220,38,38,0.95)]"
            style={{ animationDuration: "2.3s" }}
          >
            <defs>
              <linearGradient id="aura-immortal-flame" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#b91c1c" />
                <stop offset="45%" stopColor="#ff3b00" />
                <stop offset="80%" stopColor="#ff8800" />
                <stop offset="100%" stopColor="#ffe14d" />
              </linearGradient>
            </defs>
            <circle
              cx="90"
              cy="90"
              r="74"
              fill="none"
              stroke="#991b1b"
              strokeWidth="14"
              strokeOpacity="0.72"
            />
            <circle
              cx="90"
              cy="90"
              r="74"
              fill="none"
              stroke="#ff2a00"
              strokeWidth="7"
              strokeOpacity="0.92"
            />
            <path
              d="M 22 64 A 74 74 0 0 1 134 26"
              fill="none"
              stroke="url(#aura-immortal-flame)"
              strokeWidth="15"
              strokeLinecap="round"
            />
            <path
              d="M 158 116 A 74 74 0 0 1 46 154"
              fill="none"
              stroke="url(#aura-immortal-flame)"
              strokeWidth="15"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {/* Front layer (z-20): glowing foreground flame arc & rising fiery wisps wrapping IN FRONT of hero's lower body */}
      <div
        className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[184px] h-[96px] lg:w-[204px] lg:h-[104px] pointer-events-none select-none z-20"
        aria-hidden="true"
      >
        <svg viewBox="0 0 200 104" className="w-full h-full drop-shadow-[0_0_8px_rgba(255,69,0,0.95)]">
          <defs>
            <linearGradient id="aura-immortal-front" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ff2a00" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#ff9900" stopOpacity="1" />
              <stop offset="100%" stopColor="#ff2a00" stopOpacity="0.95" />
            </linearGradient>
          </defs>
          {/* Front half of fiery ground ring wrapping across hero feet */}
          <path
            d="M 14 68 C 30 96, 170 96, 186 68"
            fill="none"
            stroke="#b91c1c"
            strokeWidth="12"
            strokeLinecap="round"
            strokeOpacity="0.75"
          />
          <path
            d="M 20 70 C 40 94, 160 94, 180 70"
            fill="none"
            stroke="url(#aura-immortal-front)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <path
            d="M 48 84 C 78 93, 124 93, 154 83"
            fill="none"
            stroke="#ffe14d"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />
          {/* Rising fiery wisps flanking hero's lower body */}
          <path
            d="M 22 68 Q 10 38 30 14 Q 24 38 36 62 Z"
            fill="#ff3b1f"
            fillOpacity="0.88"
          />
          <path
            d="M 178 66 Q 190 36 170 14 Q 176 38 164 62 Z"
            fill="#ff6b00"
            fillOpacity="0.86"
          />
          <circle cx="34" cy="24" r="3.5" fill="#ffd000" fillOpacity="0.95" />
          <circle cx="166" cy="26" r="3" fill="#ff7b00" fillOpacity="0.95" />
        </svg>
      </div>
    </>
  );
}

/** 필드 오오라: Wide two-layer spinning concentric emerald-cyan magic rings (back z-0 + front arc z-20) */
function FieldEmeraldGroundAura() {
  return (
    <>
      {/* Back layer (z-0) */}
      <div
        className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[184px] h-[72px] lg:w-[204px] lg:h-[80px] pointer-events-none select-none z-0"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 rounded-full blur-[8px]"
          style={{
            background:
              "radial-gradient(ellipse at center, rgba(16,185,129,0.52) 0%, rgba(45,212,191,0.38) 55%, rgba(16,185,129,0) 82%)",
          }}
        />
        <div
          className="w-full h-full flex items-center justify-center"
          style={{ transform: "rotateX(68deg)" }}
        >
          <svg
            viewBox="0 0 180 180"
            className="w-[184px] h-[184px] lg:w-[204px] lg:h-[204px] animate-spin drop-shadow-[0_0_8px_rgba(16,185,129,0.85)]"
            style={{ animationDuration: "4.2s" }}
          >
            <circle
              cx="90"
              cy="90"
              r="76"
              fill="none"
              stroke="#a7f3d0"
              strokeWidth="4.5"
              strokeDasharray="150 32 120 30"
              strokeLinecap="round"
            />
            <circle
              cx="90"
              cy="90"
              r="62"
              fill="none"
              stroke="#34d399"
              strokeWidth="5.5"
              strokeDasharray="115 35 90 30"
              strokeLinecap="round"
            />
            <circle
              cx="90"
              cy="90"
              r="48"
              fill="none"
              stroke="#2dd4bf"
              strokeWidth="3"
              strokeOpacity="0.85"
            />
          </svg>
        </div>
      </div>

      {/* Front layer (z-20): glowing emerald-cyan foreground arc wrapping across hero feet */}
      <div
        className="absolute -bottom-5 left-1/2 -translate-x-1/2 w-[184px] h-[72px] lg:w-[204px] lg:h-[80px] pointer-events-none select-none z-20"
        aria-hidden="true"
      >
        <svg viewBox="0 0 200 80" className="w-full h-full drop-shadow-[0_0_8px_rgba(52,211,153,0.95)]">
          <path
            d="M 14 40 C 32 72, 168 72, 186 40"
            fill="none"
            stroke="#a7f3d0"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M 28 44 C 46 66, 154 66, 172 44"
            fill="none"
            stroke="#34d399"
            strokeWidth="4"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />
        </svg>
      </div>
    </>
  );
}

/** 불굴 / 생명력 고정: Wide vivid ruby-crimson energy barrier sphere (z-20) enclosing the entire hero cutout */
function IndomitableBarrierSphere() {
  return (
    <div
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[168px] h-[168px] lg:w-[188px] lg:h-[188px] rounded-full pointer-events-none select-none z-20 animate-pulse border-[3px] border-rose-500/95"
      style={{
        background:
          "radial-gradient(circle at 34% 26%, rgba(255,190,210,0.22) 0%, rgba(225,29,72,0.16) 52%, rgba(225,29,72,0.62) 84%, rgba(255,15,75,0.94) 100%)",
        boxShadow:
          "0 0 32px rgba(225,29,72,0.9), 0 0 12px rgba(255,30,86,0.85), inset 0 0 30px rgba(244,63,94,0.72)",
      }}
      aria-hidden="true"
    >
      {/* Bright specular crescent highlight & crimson energy rim arcs */}
      <svg viewBox="0 0 180 180" className="w-full h-full">
        <path
          d="M 32 54 A 68 68 0 0 1 98 20"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeOpacity="0.82"
        />
        <path
          d="M 148 122 A 68 68 0 0 1 84 158"
          fill="none"
          stroke="#fda4af"
          strokeWidth="4"
          strokeLinecap="round"
          strokeOpacity="0.88"
        />
        <path
          d="M 20 94 A 70 70 0 0 0 48 144"
          fill="none"
          stroke="#ff1e56"
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.92"
        />
      </svg>
    </div>
  );
}

function BattleStage25DInner({
  frame,
  allyFormation,
  enemyFormation,
  allyTeamSpeed,
  enemyTeamSpeed,
  timeoutSec,
  playbackSpeed = 1,
  onChangeSpeed,
  selectedUnitId,
  onSelectUnit,
  onSelectSkill,
  bottomOverlay,
  isSiege = false,
  siegeBossPassive = null,
  siegeRound = 1,
  siegeMaxTurns = 70,
  siegeScore = 0,
  autoSkillMode = "auto",
  autoSkillOn = true,
  onToggleAutoSkill,
}: BattleStage25DProps) {
  const [bossHold, setBossHold] = useState<{ x: number; y: number; progress: number } | null>(null);
  const bossHoldRafRef = useRef<number | null>(null);
  const cancelBossHold = () => {
    if (bossHoldRafRef.current !== null) {
      cancelAnimationFrame(bossHoldRafRef.current);
      bossHoldRafRef.current = null;
    }
    setBossHold(null);
  };
  useEffect(() => () => cancelBossHold(), []);
  const startBossSkillHold = (
    e: React.PointerEvent<HTMLButtonElement>,
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    cancelBossHold();
    const startMs = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    setBossHold({ x, y, progress: 0 });
    const tick = () => {
      const progress = Math.min(1, (performance.now() - startMs) / 2000);
      if (progress >= 1) {
        bossHoldRafRef.current = null;
        setBossHold(null);
        onSelectSkill?.(unit, cd);
        return;
      }
      setBossHold({ x, y, progress });
      bossHoldRafRef.current = requestAnimationFrame(tick);
    };
    bossHoldRafRef.current = requestAnimationFrame(tick);
  };
  const {
    actionCue,
    units,
    recentHitPopups,
    recentDotHotPopups,
    playheadSec,
    totalDurationSec,
    turn,
    hudTurn,
    basicPips,
    skillTurnSide,
    turnTransition,
    queuePhase,
  } = frame;

  const allies = units
    .filter((u) => u.side === "ally")
    .sort((a, b) => a.slot - b.slot);
  const enemies = units
    .filter((u) => u.side === "enemy")
    .sort((a, b) => a.slot - b.slot);

  const allyFront = allies.filter((u) => u.row === "front");
  const allyBack = allies.filter((u) => u.row === "back");
  const enemyFront = enemies.filter((u) => u.row === "front");
  const enemyBack = enemies.filter((u) => u.row === "back");

  // Leader portraits for Top HUD (first alive or slot 1)
  const allyLeader = allies.find((u) => u.alive) ?? allies[0];
  const enemyLeader = enemies.find((u) => u.alive) ?? enemies[0];

  // Team HP progress for Top HUD: equal-weight average of each hero's HP% (e.g. 20% per hero in 5v5, 33.3% in 3v3)
  const allyAvgHpRatio =
    allies.reduce(
      (s, u) => s + (u.alive ? Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp))) : 0),
      0,
    ) / Math.max(1, allies.length);
  const allyHpPct = Math.max(0, Math.min(100, Math.round(allyAvgHpRatio * 100)));

  const enemyAvgHpRatio =
    enemies.reduce(
      (s, u) => s + (u.alive ? Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp))) : 0),
      0,
    ) / Math.max(1, enemies.length);
  const enemyHpPct = Math.max(0, Math.min(100, Math.round(enemyAvgHpRatio * 100)));

  // Left vertical basic-attack turn queue (head = top, tail = bottom)
  const unitById = new Map(units.map((u) => [u.unitId, u]));
  const turnQueueUnits: InterpolatedUnitState[] =
    frame.basicTurnQueue.length > 0
      ? frame.basicTurnQueue
          .map((id) => unitById.get(id))
          .filter((u): u is InterpolatedUnitState => Boolean(u && u.alive))
      : [...units]
          .filter((u) => u.alive)
          .sort((a, b) => (b.liveStats?.speed ?? 0) - (a.liveStats?.speed ?? 0));

  const isPveUnlimitedClock = !Number.isFinite(timeoutSec);
  const remainingClockSec = isPveUnlimitedClock ? playheadSec : Math.max(0, timeoutSec - playheadSec);
  // 시간 초과 (사용자 2026-12-08): 시계가 0초가 돼도 재생은 끝나지 않음. 엔진은 차례가 끝날 때 시간 초과를 판정하므로
  // 마지막 스킬·평타 차례가 끝날 때까지 시계는 00:00 에 두고 '시간 초과' 를 띄운 채 남은 애니메이션을 끝까지 재생
  const isOvertime = !isPveUnlimitedClock && playheadSec >= timeoutSec - 0.0005;
  const showCutIn = actionCue.isCutInActive && Boolean(actionCue.actorName);
  const isLungeWindow =
    !showCutIn &&
    (actionCue.isSkill || actionCue.isBasicOrCounter) &&
    actionCue.progress >= 0.04 &&
    actionCue.progress <= 0.92;

  const actorUnit = actionCue.actorUnitId
    ? units.find((u) => u.unitId === actionCue.actorUnitId)
    : undefined;

  // Smooth slide-in (0..0.15), hold (0.15..0.85), slide-out (0.85..1.0) for 3.0s skill cut-in
  const cutInMotion = (() => {
    if (!showCutIn) return { offsetPct: 100, opacity: 0 };
    const t = Math.max(0, Math.min(1, actionCue.cutInProgress));
    if (t < 0.15) {
      const easeOut = 1 - Math.pow(1 - t / 0.15, 3);
      return { offsetPct: (1 - easeOut) * 100, opacity: easeOut };
    }
    if (t > 0.85) {
      const outT = (t - 0.85) / 0.15;
      const easeIn = outT * outT;
      return { offsetPct: easeIn * 100, opacity: Math.max(0, 1 - easeIn) };
    }
    return { offsetPct: 0, opacity: 1 };
  })();

  const cyclePlaybackSpeed = () => {
    if (!onChangeSpeed) return;
    const order: number[] = [0.5, 1, 2, 4];
    const next = order.find((s) => s > playbackSpeed + 0.05) ?? order[0];
    onChangeSpeed(next);
  };

  const renderStandee = (u: InterpolatedUnitState, side: "ally" | "enemy") => {
    const isActor = actionCue.actorUnitId === u.unitId;

    // Boxless upward-floating hit popups from 2.0s game-time window (= 1.0s real time @ 2x)
    const floatingHits: FloatingDamageHit[] = recentHitPopups
      .filter((p) => p.unitId === u.unitId)
      .map((p) => {
        const b = p.breakdown;
        // 피해 면역 / 무효화 / 보호막 완전 흡수 -> 반드시 0 피해 표시
        const isZeroHit =
          b.finalHpLoss === 0 &&
          (b.receivedDamage === 0 || (b.shieldAbsorbed ?? 0) > 0 || b.rawDamage === 0);
        const dmgVal = isZeroHit
          ? 0
          : (b.receivedDamage ?? b.finalHpLoss + (b.shieldAbsorbed ?? 0)) || b.rawDamage || 0;
        return {
          id: p.id,
          amount: dmgVal,
          hitTag: b.hitTag,
          hitIndex: p.hitIndex,
          totalHits: p.totalHits,
          ageSec: p.ageSec,
          lifetimeSec: p.lifetimeSec,
        };
      });

    // Brief hit recoil only during active fresh impact (ageSec < 0.35s)
    const isFreshHit = floatingHits.some((h) => h.ageSec < 0.35);

    const isSurvivalTarget =
      actionCue.isSurvival &&
      actionCue.actorName === u.name &&
      (!actionCue.actorSide || actionCue.actorSide === u.side);

    const isSelected = selectedUnitId === u.unitId;

    // DoT / HoT / Direct Heal floating popups (2.0s game-time window)
    const floatingPopups: FloatingPopupItem[] = recentDotHotPopups
      .filter((p) => p.unitId === u.unitId)
      .map((p) => ({
        id: p.id,
        kind: p.kind,
        amount: parsePopupNumeric(p.amountText, p.amountNum),
        ageSec: p.ageSec,
        lifetimeSec: p.lifetimeSec,
      }))
      .filter((p) => (p.kind === "dot" ? p.amount >= 0 : p.amount > 0));

    const lungeTransform =
      isActor && isLungeWindow
        ? side === "ally"
          ? "translateX(34px) translateY(-8px) scale(1.07)"
          : "translateX(-34px) translateY(-8px) scale(1.07)"
        : isFreshHit
          ? side === "ally"
            ? "translateX(-7px) scale(0.97)"
            : "translateX(7px) scale(0.97)"
          : "";

    const isCamouflaged = hasCamouflage(u);
    const portraitStateFilter = !u.alive
      ? "grayscale(1) brightness(0.4) contrast(1.1) "
      : isCamouflaged
        ? "grayscale(0.6) brightness(1.05) contrast(0.9) "
        : "";
    const cutoutDropShadow = `${portraitStateFilter}${
      isSelected
        ? "drop-shadow(0 0 10px rgba(251,191,36,0.95)) drop-shadow(0 8px 12px rgba(15,23,42,0.45))"
        : isFreshHit
          ? "drop-shadow(0 0 12px rgba(244,63,94,0.95)) drop-shadow(0 6px 10px rgba(15,23,42,0.45))"
          : isActor && isLungeWindow
            ? side === "ally"
              ? "drop-shadow(0 0 14px rgba(56,189,248,0.95)) drop-shadow(0 8px 14px rgba(15,23,42,0.45))"
              : "drop-shadow(0 0 14px rgba(251,113,133,0.95)) drop-shadow(0 8px 14px rgba(15,23,42,0.45))"
            : "drop-shadow(0 6px 10px rgba(15,23,42,0.42))"
    }`;

    const showImmortalityAura = u.alive && u.immortalityTurns > 0;
    const showIndomitableSphere = isIndomitableActive(u);
    const showEmeraldAura = hasFieldAura(u);

    const specialTags: Array<{ label: string; color: string }> = [];
    if (u.indomitableHits > 0) specialTags.push({ label: `불굴${u.indomitableHits}`, color: "bg-amber-400 text-slate-950" });
    if (u.nullifyHits > 0) specialTags.push({ label: `무효${u.nullifyHits}`, color: "bg-sky-300 text-slate-950" });
    if (u.immortalityTurns > 0) specialTags.push({ label: `불사${u.immortalityTurns}`, color: "bg-purple-600 text-white" });
    if (u.authorityAvailable) specialTags.push({ label: "권능", color: "bg-yellow-400 text-slate-950" });
    if (u.reviveAvailable) specialTags.push({ label: "부활", color: "bg-emerald-500 text-white" });

    const shieldPct = Math.min(100, Math.round(u.shieldRatio * 100));
    const hpPct = Math.min(100, Math.round(u.hpRatio * 100));
    const awPct = Math.min(100, Math.round(u.awakeningRatio * 100));
    const awFull = u.awakeningMax > 0 && u.awakeningRatio >= 0.99;

    return (
      <div
        key={u.unitId}
        onClick={() => onSelectUnit?.(u)}
        style={{ transform: lungeTransform }}
        className={`relative flex flex-col items-center cursor-pointer transition-transform duration-200 select-none ${
          !u.alive ? "opacity-50 scale-90" : ""
        }`}
      >
        {/* Boxless Upward-Floating In-Game Damage & Heal Numbers */}
        <DamageNumberOverlay hits={floatingHits} popups={floatingPopups} />

        {/* Survival Trigger Aura */}
        {isSurvivalTarget && (
          <div className="absolute -top-11 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-xs font-black whitespace-nowrap shadow-lg animate-bounce">
            ✨ {actionCue.title.replace(/^↳*\s*/, "")}
          </div>
        )}

        {/* Hero Overhead Bars with Left Role/Transcendence Crest: Shield -> HP -> Purple Awakening + Lv.30 */}
        {(() => {
          const tr = u.transcendence ?? 0;
          const hpBorderClass =
            tr >= 12
              ? "border-amber-300 ring-1 ring-amber-500/80"
              : tr >= 6
                ? "border-sky-200 ring-1 ring-sky-400/80"
                : "border-slate-300 ring-1 ring-slate-600";
          return (
            <div className="mb-1 relative z-20 flex flex-col items-center">
              <div className="flex items-center">
                <RoleTranscendenceCrest roleType={u.roleType} transcendence={tr} />
                <div className="w-[84px] lg:w-[94px] space-y-[2px]">
                  {/* Top: Shield Bar (보호막) */}
                  <div
                    title={u.shield > 0 ? `보호막 ${u.shield.toLocaleString()}` : "보호막 없음"}
                    className="h-2 lg:h-2.5 w-full rounded-sm bg-slate-900/85 border border-slate-400/90 overflow-hidden shadow-sm"
                  >
                    {u.shield > 0 && (
                      <div
                        className="h-full bg-gradient-to-r from-sky-200 via-cyan-100 to-white shadow-[0_0_6px_rgba(186,230,253,0.95)] transition-all duration-100"
                        style={{ width: `${Math.max(4, shieldPct)}%` }}
                      />
                    )}
                  </div>

                  {/* Middle: Thick HP Bar (생명력) with Transcendence Border */}
                  <div
                    title={`생명력 ${u.hp.toLocaleString()} / ${u.maxHp.toLocaleString()}`}
                    className={`relative h-3 w-full rounded-full bg-slate-900 border-2 ${hpBorderClass} overflow-hidden shadow-md`}
                  >
                    <div
                      className={`h-full transition-all duration-100 ${
                        side === "ally"
                          ? "bg-gradient-to-r from-emerald-500 to-emerald-400"
                          : "bg-gradient-to-r from-rose-600 to-rose-400"
                      }`}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>

                  {/* Bottom: Purple Awakening Gauge Bar (각성 게이지) */}
                  <div
                    title={u.awakeningMax > 0 ? `각성 게이지 ${awPct}%` : "각성 게이지"}
                    className={`h-2 w-full rounded-full bg-slate-900/95 border ${hpBorderClass} overflow-hidden shadow-sm`}
                  >
                    {u.awakeningMax > 0 && (
                      <div
                        className={`h-full transition-all duration-100 ${
                          awFull
                            ? "bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.95)]"
                            : "bg-purple-500"
                        }`}
                        style={{ width: `${awPct}%` }}
                      />
                    )}
                  </div>
                </div>
              </div>
              <span className="mt-0.5 text-xs font-black text-white drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.98)] leading-none">
                Lv. 30
              </span>
            </div>
          );
        })()}

        {/* Soft-Faded Vertical-Oval Hero Cutout + Ground Auras + Indomitable Sphere (scaled ~22% down for in-game proportion) */}
        <div className="relative w-[84px] h-[90px] lg:w-[96px] lg:h-[102px] flex items-end justify-center">
          {/* Ground Auras under hero feet */}
          {showEmeraldAura && <FieldEmeraldGroundAura />}
          {showImmortalityAura && <ImmortalityGroundAura />}

          {/* Soft Elliptical Ground Shadow */}
          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-22 h-3.5 rounded-full bg-slate-950/35 blur-[4px] pointer-events-none z-0" />

          {/* Hero Cutout with Tall Vertical-Oval Soft Alpha Mask (Dead = dark charcoal gray; 위장 = pale-gray stealth) */}
          {u.imagePath ? (
            <img
              src={u.imagePath}
              alt={u.name}
              style={{
                filter: cutoutDropShadow,
                WebkitMaskImage:
                  "radial-gradient(ellipse 52% 58% at 50% 42%, #000 64%, transparent 98%)",
                maskImage:
                  "radial-gradient(ellipse 52% 58% at 50% 42%, #000 64%, transparent 98%)",
              }}
              className={`relative z-10 w-full h-full object-contain object-bottom transition-all ${
                isFreshHit ? "brightness-125" : ""
              } ${isCamouflaged ? "opacity-85" : ""}`}
              draggable={false}
            />
          ) : (
            <div className="relative z-10 w-24 h-24 rounded-full bg-slate-800/90 border-2 border-slate-500 flex items-center justify-center text-sm font-black text-slate-100 shadow-lg">
              {u.name.slice(0, 3)}
            </div>
          )}

          {/* Indomitable (불굴) Crimson Energy Barrier Sphere enveloping the hero */}
          {showIndomitableSphere && <IndomitableBarrierSphere />}

          {/* Clean Formation Slot Pill */}
          <span
            className={`absolute bottom-0.5 left-0 z-30 px-1.5 py-0.5 rounded text-xs font-black text-white leading-none shadow ${
              side === "ally" ? "bg-blue-700/90" : "bg-red-700/90"
            }`}
          >
            {u.row === "front" ? "전" : "후"}{u.slot}
          </span>

          {!u.alive && (
            <div className="absolute inset-0 z-30 flex items-center justify-center text-3xl drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
              💀
            </div>
          )}
        </div>

        {/* Compact Special & FIFO Badges (hero name hidden on battlefield; text-xs minimum) */}
        {(specialTags.length > 0 || u.fifoBadges.length > 0) && (
          <div className="mt-1 flex flex-wrap justify-center gap-1 max-w-[136px]">
            {specialTags.slice(0, 2).map((t, idx) => (
              <span key={idx} className={`px-1.5 py-0.5 rounded text-xs font-black leading-none shadow-sm ${t.color}`}>
                {t.label}
              </span>
            ))}
            {u.fifoBadges.slice(0, 2).map((b, idx) => {
              // 턴 표시는 턴제만 (예전엔 상시 효과도 9997 같은 숫자가 붙었음). 분류 = lib/simulator/buffClass.ts
              const v = classifyFifoBadge(b);
              const tail = v.turns ?? (v.countLeft !== undefined ? `[${v.countLeft}]` : v.stacks !== undefined ? `×${v.stacks}` : "");
              return (
              <span
                key={`${b.label}-${idx}`}
                className={`px-1.5 py-0.5 rounded text-xs font-bold leading-none shadow-sm ${
                  b.kind === "cc"
                    ? "bg-purple-600 text-white"
                    : b.kind === "debuff"
                      ? "bg-rose-700 text-white"
                      : "bg-emerald-700 text-white"
                }`}
                title={`${b.label}${b.valueText ? ` (${b.valueText})` : ""} · ${buffClassLabel(v)}${v.turns !== undefined ? ` · ${v.turns}턴` : ""}`}
              >
                {b.label.slice(0, 3)}
                {tail}
              </span>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="relative w-full aspect-video max-h-[820px] min-h-[680px] rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between">
      {/* Top In-Game Style HUD (Siege PvE: ZERO dark top bar, directly on white canvas; PvP: team HP + clock) */}
      {isSiege ? (
        (() => {
          const bossUnit =
            enemies.find((u) => u.maxHp >= 1_000_000) ??
            (siegeRound >= 3 ? enemies[0] : undefined);
          const bossHpPct = bossUnit
            ? Math.max(0, Math.min(100, Math.round(bossUnit.hpRatio * 100)))
            : 0;
          const livePveScore = frame.pveScore ?? siegeScore;
          return (
            <div className="absolute top-0 inset-x-0 z-20 grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] items-start gap-2 px-4 pt-3 pointer-events-none">
              {/* Top-Left: Large Score (⚔ 4,665,426) + Speed Badge + Action Cue directly on white canvas */}
              <div className="flex flex-col items-start gap-1.5 min-w-0 pointer-events-auto">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-1.5 text-slate-900 shrink-0">
                    <span className="text-amber-500 text-2xl leading-none drop-shadow-sm" aria-hidden="true">⚔</span>
                    <span className="text-2xl lg:text-3xl font-black tabular-nums tracking-tight text-slate-900">
                      {Math.round(livePveScore).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={cyclePlaybackSpeed}
                    title="재생 배속 변경"
                    className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 border-2 border-amber-200 text-white text-xs font-black shadow-md flex items-center justify-center shrink-0 transition cursor-pointer"
                  >
                    x{Number.isInteger(playbackSpeed) ? playbackSpeed : playbackSpeed.toFixed(1)}
                  </button>
                </div>
                <span
                  className="text-xs font-bold text-slate-600 truncate max-w-[240px]"
                  title={actionCue.title}
                >
                  {actionCue.title}
                </span>
              </div>

              {/* Top-Center: Large In-Game 3R Boss HUD (Portrait 56-64px + Wide HP Bar + 48-52px Skill Icons + Buffs) */}
              <div className="flex items-center justify-center pointer-events-auto">
                {bossUnit ? (
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 lg:w-16 lg:h-16 rounded-full p-[3px] bg-gradient-to-b from-amber-300 via-amber-500 to-rose-600 shadow-lg shrink-0">
                      <div className="w-full h-full rounded-full overflow-hidden bg-slate-950">
                        {bossUnit.imagePath ? (
                          <UnitPortraitImg
                            imagePath={bossUnit.imagePath}
                            alt={bossUnit.name}
                            className="w-full h-full object-cover"
                            draggable={false}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-sm font-black text-white">
                            {bossUnit.name.slice(0, 2)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-sm lg:text-base font-black text-slate-900 leading-none">
                        <span className="truncate">
                          <span className="text-purple-700 mr-1.5">Lv.100</span>
                          {bossUnit.name}
                        </span>
                        <span className="text-rose-700 tabular-nums shrink-0">{bossHpPct}%</span>
                      </div>
                      <div className="w-72 lg:w-[380px] h-3.5 rounded-sm bg-slate-900 border-2 border-amber-400/90 overflow-hidden shadow">
                        <div
                          className="h-full bg-gradient-to-r from-red-700 via-rose-500 to-amber-400 transition-all duration-150"
                          style={{ width: `${bossHpPct}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {bossUnit.cooldowns.slice(0, 3).map((cd, i) => {
                          const cooling = !cd.isAwakening && cd.remainingSec > 0.05;
                          return (
                            <button
                              key={`boss-cd-${i}`}
                              type="button"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                startBossSkillHold(e, bossUnit, cd);
                              }}
                              onPointerUp={cancelBossHold}
                              onPointerCancel={cancelBossHold}
                              onPointerLeave={cancelBossHold}
                              title={`${cd.skillName}${cooling ? ` (${Math.ceil(cd.remainingSec)}초)` : " (준비)"} · 2초 길게 누르면 상세 보기`}
                              className="relative w-12 h-12 lg:w-[52px] lg:h-[52px] rounded-md border-2 border-amber-400/90 bg-slate-950 overflow-hidden shrink-0 cursor-pointer shadow-md hover:ring-2 hover:ring-cyan-400 transition"
                            >
                              {cd.iconPath ? (
                                <img
                                  src={cd.iconPath}
                                  alt={cd.skillName}
                                  className={`w-full h-full object-cover ${cooling ? "grayscale brightness-50" : ""}`}
                                  draggable={false}
                                />
                              ) : (
                                <div className="w-full h-full bg-slate-800" />
                              )}
                              {cooling && (
                                <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-lg font-black text-white drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)] tabular-nums">
                                  {Math.ceil(cd.remainingSec)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                        {siegeBossPassive && (() => {
                          // 보스 패시브 = 스킬 줄 맨 오른쪽, 쿨타임 없음, 2초 길게 누르면 상세 (사용자 2026-12-10)
                          const pcd: InterpolatedUnitState["cooldowns"][number] = {
                            skillName: siegeBossPassive.name,
                            iconPath: siegeBossPassive.iconPath,
                            remainingSec: 0,
                          };
                          return (
                            <button
                              key="boss-passive"
                              type="button"
                              onPointerDown={(e) => {
                                e.stopPropagation();
                                startBossSkillHold(e, bossUnit, pcd);
                              }}
                              onPointerUp={cancelBossHold}
                              onPointerCancel={cancelBossHold}
                              onPointerLeave={cancelBossHold}
                              title={`${siegeBossPassive.name} (패시브) · 2초 길게 누르면 상세 보기`}
                              className="relative w-12 h-12 lg:w-[52px] lg:h-[52px] rounded-md border-2 border-amber-400/90 bg-slate-950 overflow-hidden shrink-0 cursor-pointer shadow-md hover:ring-2 hover:ring-cyan-400 transition"
                            >
                              {siegeBossPassive.iconPath ? (
                                <img src={siegeBossPassive.iconPath} alt={siegeBossPassive.name} className="w-full h-full object-cover" draggable={false} />
                              ) : (
                                <span className="w-full h-full grid place-items-center text-[9px] font-bold text-white p-0.5 text-center leading-tight bg-slate-800">
                                  {siegeBossPassive.name.slice(0, 4)}
                                </span>
                              )}
                              <span className="absolute right-0 top-0 px-1 rounded-bl bg-black/75 text-[9px] font-black text-amber-200 leading-tight">P</span>
                            </button>
                          );
                        })()}
                        <div className="flex flex-wrap items-center gap-1 max-w-[200px]">
                          {bossUnit.fifoBadges.slice(0, 6).map((b, i) => (
                            <span
                              key={`boss-b-${i}`}
                              className={`px-1.5 py-0.5 rounded text-xs font-extrabold leading-none shadow-sm ${
                                b.kind === "debuff" || b.kind === "cc"
                                  ? "bg-rose-600 text-white"
                                  : "bg-sky-600 text-white"
                              }`}
                            >
                              {b.label.slice(0, 3)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="px-4 py-1 rounded-full bg-slate-100 border border-slate-300 text-sm font-black text-slate-800 tracking-wider shadow-sm">
                    공성전 · {siegeRound}R / 3R
                  </div>
                )}
              </div>

              {/* Top-Right: Round, Elapsed Sec & In-Game 자동 스킬 Toggle directly on white canvas */}
              <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
                <div className="flex items-center justify-end gap-2.5 text-sm font-black tabular-nums">
                  <span className="text-amber-700">{siegeRound}R / 3R</span>
                  <span className="text-slate-700">{playheadSec.toFixed(2)}s</span>
                </div>
                {autoSkillMode === "auto" ? (
                  <div
                    title="자동모드에서는 자동 스킬이 고정 활성화됩니다"
                    className="inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1 rounded-full bg-slate-900/90 border border-amber-400/75 text-amber-300 text-xs font-black shadow-md select-none cursor-not-allowed"
                  >
                    <span>자동 스킬</span>
                    <span
                      className="w-6 h-6 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center text-xs shadow-inner"
                      aria-hidden="true"
                    >
                      🔒
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={onToggleAutoSkill}
                    title={autoSkillOn ? "클릭하여 수동 조작으로 전환" : "클릭하여 AI 자동 스킬 켜기"}
                    className={`inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1 rounded-full border text-xs font-black shadow-md transition cursor-pointer ${
                      autoSkillOn
                        ? "bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950"
                        : "bg-slate-800/90 hover:bg-slate-700 border-slate-500 text-slate-200"
                    }`}
                  >
                    <span>자동 스킬</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        autoSkillOn ? "bg-slate-950/20 text-slate-950" : "bg-black/40 text-slate-300"
                      }`}
                    >
                      {autoSkillOn ? "ON" : "OFF"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })()
      ) : (
      <div className="absolute top-0 inset-x-0 z-20 grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] items-start gap-2 px-4 pt-3 pointer-events-none">
        {/* Top-Left: Speed Circle + Subtle Action Cue directly on white canvas */}
        <div className="flex flex-col items-start gap-1 min-w-0 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cyclePlaybackSpeed}
              title="재생 배속 변경"
              className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 border-2 border-amber-200 text-white text-xs font-black shadow-md flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              x{Number.isInteger(playbackSpeed) ? playbackSpeed : playbackSpeed.toFixed(1)}
            </button>
            <span
              className="text-xs font-bold text-slate-600 truncate max-w-[200px]"
              title={actionCue.title}
            >
              {actionCue.title}
            </span>
          </div>
        </div>

        {/* Top-Center: Borderless Tapered Ally HP + Leader | MM:SS Clock | Enemy Leader + Tapered HP */}
        <div className="flex items-center justify-center gap-2.5 pointer-events-auto">
          {/* Ally Team Tapered HP & Integrated Speed */}
          <div className="flex flex-col items-end gap-1 w-48 lg:w-72">
            <div
              className="w-full h-4 bg-slate-900 border border-slate-400 overflow-hidden shadow-sm"
              style={{ clipPath: "polygon(3% 0, 100% 0, 100% 100%, 0 100%)" }}
            >
              <div
                className="h-full ml-auto bg-gradient-to-l from-blue-600 via-sky-500 to-cyan-200 transition-all duration-150"
                style={{ width: `${allyHpPct}%` }}
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-black tabular-nums">
              <span className="text-slate-800">아군 {allyHpPct}%</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-blue-400 text-blue-200 shadow-xs">
                ⚡ {allyTeamSpeed}
              </span>
            </div>
          </div>

          {/* Ally Leader Portrait */}
          {allyLeader && (
            <div className="hidden sm:block w-12 h-12 rounded-full p-[2.5px] bg-gradient-to-b from-amber-200 via-yellow-400 to-blue-500 shadow-md shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden bg-slate-900">
                {allyLeader.imagePath ? (
                  <UnitPortraitImg imagePath={allyLeader.imagePath} alt={allyLeader.name} className="w-full h-full object-cover" draggable={false} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-black text-white">
                    {allyLeader.name.slice(0, 2)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Center Countdown Clock */}
          <div
            className={`relative px-4 py-1.5 rounded-xl bg-slate-900 border-2 shadow-lg text-center shrink-0 ${
              isOvertime ? "border-rose-500" : "border-amber-300/90"
            }`}
          >
            <div
              className={`text-2xl lg:text-3xl font-black tracking-wider tabular-nums leading-none ${
                isOvertime ? "text-rose-400" : "text-white"
              }`}
            >
              {formatClock(remainingClockSec)}
            </div>
            {isOvertime && (
              <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 whitespace-nowrap px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-black tracking-wide shadow animate-pulse">
                {playheadSec >= totalDurationSec - 0.01 ? "시간 초과" : "시간 초과 · 마지막 차례 마무리 중"}
              </div>
            )}
          </div>

          {/* Enemy Leader Portrait */}
          {enemyLeader && (
            <div className="hidden sm:block w-12 h-12 rounded-full p-[2.5px] bg-gradient-to-b from-amber-200 via-yellow-400 to-red-500 shadow-md shrink-0">
              <div className="w-full h-full rounded-full overflow-hidden bg-slate-900">
                {enemyLeader.imagePath ? (
                  <UnitPortraitImg imagePath={enemyLeader.imagePath} alt={enemyLeader.name} className="w-full h-full object-cover" draggable={false} />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-black text-white">
                    {enemyLeader.name.slice(0, 2)}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Enemy Team Tapered HP & Integrated Speed */}
          <div className="flex flex-col items-start gap-1 w-48 lg:w-72">
            <div
              className="w-full h-4 bg-slate-900 border border-slate-400 overflow-hidden shadow-sm"
              style={{ clipPath: "polygon(0 0, 97% 0, 100% 100%, 0 100%)" }}
            >
              <div
                className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-rose-300 transition-all duration-150"
                style={{ width: `${enemyHpPct}%` }}
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-black tabular-nums">
              <span className="px-2 py-0.5 rounded-full bg-slate-900 border border-red-400 text-red-200 shadow-xs">
                ⚡ {enemyTeamSpeed}
              </span>
              <span className="text-slate-800">적군 {enemyHpPct}%</span>
            </div>
          </div>
        </div>

        {/* Top-Right: Elapsed Sec + In-Game 자동 스킬 Button */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="flex items-center justify-end gap-2 text-xs font-black tabular-nums">
            {queuePhase && (
              <span className="px-2 py-0.5 rounded bg-indigo-100 border border-indigo-300 text-indigo-800">
                {queuePhase}
              </span>
            )}
            <span className="text-slate-700">{playheadSec.toFixed(2)}s</span>
          </div>
          {autoSkillMode === "auto" ? (
            <div
              title="자동모드에서는 자동 스킬이 고정 활성화됩니다"
              className="inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1 rounded-full bg-slate-900/90 border border-amber-400/75 text-amber-300 text-xs font-black shadow-md select-none cursor-not-allowed"
            >
              <span>자동 스킬</span>
              <span
                className="w-6 h-6 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center text-xs shadow-inner"
                aria-hidden="true"
              >
                🔒
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={onToggleAutoSkill}
              title={autoSkillOn ? "클릭하여 수동 조작으로 전환" : "클릭하여 AI 자동 스킬 켜기"}
              className={`inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1 rounded-full border text-xs font-black shadow-md transition cursor-pointer ${
                autoSkillOn
                  ? "bg-amber-500 hover:bg-amber-400 border-amber-300 text-slate-950"
                  : "bg-slate-800/90 hover:bg-slate-700 border-slate-500 text-slate-200"
              }`}
            >
              <span>자동 스킬</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                  autoSkillOn ? "bg-slate-950/20 text-slate-950" : "bg-black/40 text-slate-300"
                }`}
              >
                {autoSkillOn ? "ON" : "OFF"}
              </span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Main Unified 16:9 Clean White Canvas Viewport (background art removed) */}
      <div className="relative flex-1 flex items-center justify-center px-6 sm:px-8 lg:pl-32 lg:pr-12 pt-28 pb-32 overflow-hidden bg-white">

        {/* Top-Left In-Game Overlay: Frosted 턴 / 스킬 ✦✦ Panel + 평타순 Queue Directly Underneath */}
        <div className="hidden md:flex flex-col items-start gap-2 absolute top-[76px] left-3.5 z-20">
          {/* Frosted 턴 / 스킬 ✦✦ Banner */}
          <div
            className={`flex items-center gap-3 px-3.5 py-1.5 rounded-xl border backdrop-blur-md shadow-lg transition-colors duration-200 ${
              skillTurnSide === "ally"
                ? "bg-blue-600/70 border-sky-200/80 text-white shadow-[0_4px_16px_rgba(37,99,235,0.35)]"
                : "bg-rose-600/70 border-rose-200/80 text-white shadow-[0_4px_16px_rgba(225,29,72,0.35)]"
            }`}
          >
            <div className="flex items-center gap-1.5 pr-2.5 border-r border-white/30">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-amber-200 shrink-0" fill="currentColor" aria-hidden="true">
                <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
              </svg>
              <span className="text-xs font-extrabold tracking-tight text-white/90">턴</span>
              <span className="text-base font-black tabular-nums leading-none">
                {isSiege ? `${hudTurn}/${siegeMaxTurns}` : hudTurn}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold tracking-tight text-white/95">스킬</span>
              <div className="flex items-center gap-1" aria-label={`평타 게이지 ${basicPips}/2`}>
                {[1, 2].map((pipIdx) => {
                  const lit = basicPips >= pipIdx;
                  return (
                    <svg
                      key={pipIdx}
                      viewBox="0 0 24 24"
                      className={`w-4 h-4 rotate-12 transition-all duration-150 ${
                        lit
                          ? "text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.95)] scale-110"
                          : "text-white/30 scale-95"
                      }`}
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
                    </svg>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 평타순 Portrait Queue Directly Underneath 턴 / 스킬 (60fps + scrub-deterministic) */}
          <div className="flex flex-col items-start gap-1.5 pl-1">
            <span className="px-2 py-0.5 rounded-md bg-slate-900/80 border border-slate-500/70 text-xs font-black text-slate-100 tracking-tight shadow">
              평타순
            </span>
            {(() => {
              const p = turnTransition ? Math.max(0, Math.min(1, turnTransition.progress)) : 1;
              const easeOut = 1 - Math.pow(1 - p, 3);
              const outgoingId = turnTransition?.outgoingUnitId;
              const outgoingUnit = outgoingId ? unitById.get(outgoingId) : undefined;
              const revivedSet = new Set(turnTransition?.revivedBatchIds ?? []);
              const isTransitionActive = Boolean(turnTransition && p < 1);
              return (
                <div className="relative flex flex-col items-start gap-1.5 pl-3.5">
                  {/* Vertical Rail Line */}
                  <div className="absolute left-1 top-2 bottom-2 w-0.5 bg-slate-600/70 rounded-full" aria-hidden="true" />

                  {/* Outgoing Head Ghost: glides rightward + decelerates + fades out */}
                  {isTransitionActive && outgoingUnit && (
                    <div
                      key={`basic-q-outgoing-${outgoingUnit.unitId}`}
                      style={{
                        transform: `translateX(${(easeOut * 68).toFixed(1)}px)`,
                        opacity: Math.max(0, 1 - easeOut * 1.15),
                      }}
                      className="absolute top-0 left-3.5 z-30 pointer-events-none"
                      aria-hidden="true"
                    >
                      <div
                        className={`relative w-11 h-11 rounded-tr-xl rounded-bl-2xl rounded-tl-sm rounded-br-sm border-2 overflow-hidden shrink-0 ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.9)] ${
                          outgoingUnit.side === "ally"
                            ? "bg-gradient-to-br from-blue-500/95 to-blue-800/95 border-sky-200"
                            : "bg-gradient-to-br from-rose-500/95 to-red-800/95 border-rose-200"
                        }`}
                      >
                        {outgoingUnit.imagePath ? (
                          <UnitPortraitImg imagePath={outgoingUnit.imagePath} alt={outgoingUnit.name} className="w-full h-full object-cover" draggable={false} />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-black text-white">
                            {outgoingUnit.name.slice(0, 2)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {turnQueueUnits.map((u, idx) => {
                    const isHead = idx === 0;
                    const isAlly = u.side === "ally";
                    const isRequeuedTail = isTransitionActive && outgoingId === u.unitId;
                    const isRevivedBatch = isTransitionActive && revivedSet.has(u.unitId);
                    const shiftUpSlots = isTransitionActive ? (turnTransition?.shiftUpByUnitId?.[u.unitId] ?? 0) : 0;
                    const isShiftingUp = isTransitionActive && Boolean(outgoingId) && !isRequeuedTail && !isRevivedBatch;
                    const itemStyle: React.CSSProperties | undefined = isRequeuedTail
                      ? {
                          transform: `translateY(${((1 - easeOut) * 28).toFixed(1)}px)`,
                          opacity: easeOut,
                        }
                      : isRevivedBatch
                        ? {
                            opacity: easeOut,
                          }
                        : shiftUpSlots > 0
                          ? {
                              transform: `translateY(${(shiftUpSlots * 50 * (1 - easeOut)).toFixed(1)}px)`,
                            }
                          : isShiftingUp
                            ? {
                                transform: `translateY(${((1 - easeOut) * 50).toFixed(1)}px)`,
                              }
                            : undefined;
                    return (
                      <div
                        key={`basic-q-${u.unitId}`}
                        style={itemStyle}
                        className="relative flex items-center will-change-transform"
                      >
                        {/* Diamond Node on Vertical Rail */}
                        <span
                          className={`absolute -left-3.5 w-2 h-2 rotate-45 border ${
                            isHead
                              ? "bg-amber-300 border-amber-100 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                              : isAlly
                                ? "bg-blue-400 border-blue-100"
                                : "bg-rose-400 border-rose-100"
                          }`}
                          aria-hidden="true"
                        />
                        <div
                          onClick={() => onSelectUnit?.(u)}
                          title={`${isHead ? "[다음 평타] " : ""}${u.name} (${isAlly ? "아군" : "적군"} · 속공 ${u.liveStats?.speed ?? "-"})`}
                          className={`relative w-11 h-11 rounded-tr-xl rounded-bl-2xl rounded-tl-sm rounded-br-sm border-2 overflow-hidden cursor-pointer shrink-0 shadow-md ${
                            isAlly
                              ? "bg-gradient-to-br from-blue-500/95 to-blue-800/95 border-sky-200/90"
                              : "bg-gradient-to-br from-rose-500/95 to-red-800/95 border-rose-200/90"
                          } ${
                            isHead
                              ? "ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-900 scale-105 shadow-[0_0_12px_rgba(251,191,36,0.85)]"
                              : "opacity-90 hover:opacity-100"
                          }`}
                        >
                          {u.imagePath ? (
                            <UnitPortraitImg imagePath={u.imagePath} alt={u.name} className="w-full h-full object-cover" draggable={false} />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs font-black text-white">
                              {u.name.slice(0, 2)}
                            </div>
                          )}
                          {isHead && (
                            <span className="absolute top-0 right-0 px-1 bg-amber-400 text-slate-950 text-xs font-black leading-none rounded-bl">
                              ▶
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Fixed Formation & Bottom-to-Top Slot Placement Grid (Enemy = Exact Left-Right Mirror of Ally) */}
        {(() => {
          const resolveFormation = (
            formationStr: string | undefined,
            frontList: InterpolatedUnitState[],
            backList: InterpolatedUnitState[],
          ) => {
            if (formationStr) {
              return formationCounts(formationStr);
            }
            const maxFront = frontList.reduce((m, u) => Math.max(m, u.slot), 0);
            const maxBack = backList.reduce((m, u) => Math.max(m, u.slot), 0);
            const front = Math.max(1, maxFront);
            const back = Math.max(1, maxBack > front ? maxBack - front : backList.length);
            return { front, back };
          };

          const allyDims = resolveFormation(allyFormation, allyFront, allyBack);
          const enemyDims = resolveFormation(enemyFormation, enemyFront, enemyBack);

          // Bottom-to-top slot numbers: e.g. front=3 -> [3, 2, 1] so slot 1 is ALWAYS at the bottom
          const descRange = (start: number, count: number) =>
            Array.from({ length: count }, (_, i) => start + count - 1 - i);

          // Exact geometric vertical coordinates (%) for 1..5 slots per column (top-to-bottom)
          // Guarantees e.g. 밸런스 Front [3:22%, 2:50%, 1:78%] centers slot 2 exactly between Back [5:36%, 4:64%]
          const SLOT_TOP_PCT: Record<number, number[]> = {
            1: [50],
            2: [36, 64],
            3: [22, 50, 78],
            4: [14, 38, 62, 86],
            5: [10, 30, 50, 70, 90],
          };

          const renderFormationColumn = (
            slots: number[],
            rowUnits: InterpolatedUnitState[],
            side: "ally" | "enemy",
            row: "front" | "back",
          ) => {
            const topPcts =
              SLOT_TOP_PCT[slots.length] ??
              slots.map((_, i) => ((i + 0.5) / Math.max(1, slots.length)) * 100);
            return (
              <div className="relative w-[112px] lg:w-[126px] h-[374px] lg:h-[408px] shrink-0">
                {slots.map((slotNum, idx) => {
                  const unit = rowUnits.find((u) => u.slot === slotNum);
                  // Top closer to center, bottom further apart (mirrored for enemy)
                  const centerIdx = (slots.length - 1) / 2;
                  const stepOffset = (centerIdx - idx) * 18;
                  const staggerX = side === "ally" ? stepOffset : -stepOffset;
                  const yPct = topPcts[idx] ?? 50;
                  return (
                    <div
                      key={`${side}-${row}-slot-${slotNum}`}
                      data-formation-slot={slotNum}
                      data-formation-row={row}
                      data-empty-slot={unit ? "false" : "true"}
                      style={{
                        top: `${yPct}%`,
                        left: "50%",
                        transform: `translate(-50%, -50%) translateX(${staggerX}px)`,
                        zIndex: 10 + idx,
                      }}
                      className="absolute flex items-center justify-center"
                    >
                      {unit ? (
                        renderStandee(unit, side)
                      ) : (
                        <div
                          className="w-[88px] lg:w-[98px] h-[90px] lg:h-[98px] pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          };

          const allyFrontSlots = descRange(1, allyDims.front);
          const allyBackSlots = descRange(allyDims.front + 1, allyDims.back);
          const enemyFrontSlots = descRange(1, enemyDims.front);
          const enemyBackSlots = descRange(enemyDims.front + 1, enemyDims.back);

          return (
            <div className="relative z-10 flex-1 grid grid-cols-2 gap-28 lg:gap-64 items-center max-w-none mx-auto">
              {/* Ally Side (Left: Back Column Left -> Front Column Right; slots bottom-to-top) */}
              <div className="flex items-center justify-center gap-8 sm:gap-12">
                {renderFormationColumn(allyBackSlots, allyBack, "ally", "back")}
                {renderFormationColumn(allyFrontSlots, allyFront, "ally", "front")}
              </div>

              {/* Enemy Side (Right: Exact Mirror — Front Column Left -> Back Column Right; slots bottom-to-top) */}
              <div className="flex items-center justify-center gap-8 sm:gap-12">
                {renderFormationColumn(enemyFrontSlots, enemyFront, "enemy", "front")}
                {renderFormationColumn(enemyBackSlots, enemyBack, "enemy", "back")}
              </div>
            </div>
          );
        })()}

        {/* Side-Anchored 3.0s Skill / Awakening Cut-in (Ally Left / Enemy Right) */}
        {showCutIn && (() => {
          const isAllyCutIn = actionCue.actorSide === "ally";
          const isAw = actionCue.isAwakening;
          const slideX = isAllyCutIn ? -cutInMotion.offsetPct : cutInMotion.offsetPct;
          const skillTitle = actionCue.skillName ?? actionCue.title.replace(/^↳*\s*/, "");
          const subtitle = actionCue.cutInSubtitle ?? "";

          const ribbonGradient = isAw
            ? isAllyCutIn
              ? "linear-gradient(90deg, rgba(59,7,100,0.96) 0%, rgba(126,34,206,0.92) 62%, rgba(250,204,21,0.55) 86%, rgba(250,204,21,0) 100%)"
              : "linear-gradient(270deg, rgba(59,7,100,0.96) 0%, rgba(126,34,206,0.92) 62%, rgba(250,204,21,0.55) 86%, rgba(250,204,21,0) 100%)"
            : isAllyCutIn
              ? "linear-gradient(90deg, rgba(15,23,66,0.96) 0%, rgba(29,78,216,0.92) 62%, rgba(56,189,248,0.55) 86%, rgba(56,189,248,0) 100%)"
              : "linear-gradient(270deg, rgba(69,10,24,0.96) 0%, rgba(159,18,57,0.92) 62%, rgba(251,113,133,0.55) 86%, rgba(251,113,133,0) 100%)";

          const accentLineColor = isAw
            ? "#fde047"
            : isAllyCutIn
              ? "#38bdf8"
              : "#fb7185";

          const portraitBorder = isAw
            ? "border-amber-300 shadow-[0_0_28px_rgba(250,204,21,0.7)]"
            : isAllyCutIn
              ? "border-cyan-300 shadow-[0_0_28px_rgba(56,189,248,0.65)]"
              : "border-rose-300 shadow-[0_0_28px_rgba(251,113,133,0.65)]";

          return (
            <>
              {/* Subtle arena backdrop dim during 3.0s cut-in */}
              <div
                style={{ opacity: cutInMotion.opacity }}
                className="absolute inset-0 z-25 bg-slate-950/35 pointer-events-none"
                aria-hidden="true"
              />
              <div
                style={{
                  transform: `translateY(-50%) translateX(${slideX}%)`,
                  opacity: cutInMotion.opacity,
                }}
                className={`absolute top-1/2 z-30 pointer-events-none select-none flex flex-col will-change-transform ${
                  isAllyCutIn ? "left-0 items-start" : "right-0 items-end"
                }`}
              >
              {/* Large Transparent Hero Cutout anchored to Left (Ally) or Right (Enemy) */}
              <div
                className={`relative z-20 ${
                  isAllyCutIn ? "ml-4 sm:ml-6" : "mr-4 sm:mr-6"
                } -mb-7`}
              >
                <div className="relative w-48 h-48 lg:w-56 lg:h-56 flex items-end justify-center">
                  {actorUnit?.imagePath ? (
                    <img
                      src={actorUnit.imagePath}
                      alt={actorUnit.name}
                      style={{
                        filter: `drop-shadow(0 0 18px ${accentLineColor}) drop-shadow(0 8px 14px rgba(0,0,0,0.65))`,
                      }}
                      className="w-full h-full object-contain object-bottom"
                      draggable={false}
                    />
                  ) : (
                    <div
                      className={`w-40 h-40 rounded-2xl border-[3px] bg-slate-950 flex items-center justify-center text-xl font-black text-white ${portraitBorder}`}
                    >
                      {actionCue.actorName}
                    </div>
                  )}
                </div>
              </div>

              {/* Sleek Diagonal Glowing Speed-Ribbon directly underneath the Portrait */}
              <div
                style={{
                  backgroundImage: ribbonGradient,
                  clipPath: isAllyCutIn
                    ? "polygon(0 0, 100% 14%, 92% 100%, 0 100%)"
                    : "polygon(0 14%, 100% 0, 100% 100%, 8% 100%)",
                }}
                className={`relative z-10 min-w-[340px] sm:min-w-[440px] lg:min-w-[520px] pt-7 pb-3.5 ${
                  isAllyCutIn ? "pl-7 pr-16 text-left" : "pr-7 pl-16 text-right"
                }`}
              >
                {/* Glowing Top Edge Energy Line */}
                <div
                  style={{
                    background: isAllyCutIn
                      ? `linear-gradient(90deg, #ffffff 0%, ${accentLineColor} 65%, transparent 100%)`
                      : `linear-gradient(270deg, #ffffff 0%, ${accentLineColor} 65%, transparent 100%)`,
                    boxShadow: `0 0 12px ${accentLineColor}`,
                  }}
                  className="absolute top-0 inset-x-0 h-[3px]"
                />

                {isAw && (
                  <div className="text-xs font-black tracking-wider text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] mb-0.5">
                    ⚡ 각성기
                  </div>
                )}

                <div className="text-2xl lg:text-3xl font-black italic text-white tracking-tight drop-shadow-[0_3px_6px_rgba(0,0,0,0.98)]">
                  {skillTitle}
                </div>
              </div>

              {/* Crisp Subtitle Strip directly below the Ribbon */}
              {subtitle && (
                <div
                  className={`mt-1 px-4 py-1 text-xs sm:text-sm font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)] max-w-[420px] truncate ${
                    isAllyCutIn
                      ? "pl-6 pr-10 bg-gradient-to-r from-slate-950/80 via-slate-950/55 to-transparent text-left"
                      : "pr-6 pl-10 bg-gradient-to-l from-slate-950/80 via-slate-950/55 to-transparent text-right"
                  }`}
                >
                  {subtitle}
                </div>
              )}
              </div>
            </>
          );
        })()}
        {/* Centered Floating Round Transition Badge (5.0s hold without blocking canvas) */}
        {frame.isRoundTransition && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none">
            <div className="px-7 py-2.5 rounded-full bg-slate-900/90 border-2 border-amber-300/90 text-amber-200 text-lg lg:text-xl font-black tracking-wide shadow-2xl">
              ⚔ {frame.roundTransitionLabel ?? `${siegeRound}라운드 진입`}
            </div>
          </div>
        )}
        {/* Bottom Overlaid In-Game Hero Skill Bar (transparent/borderless directly on 16:9 canvas) */}
        {bottomOverlay && (
          <div className="absolute bottom-2 inset-x-0 z-20 px-4 sm:px-6 pointer-events-auto">
            {bottomOverlay}
          </div>
        )}
      </div>

      {/* 2.0s Long-Press Circular Cursor Gauge for Top-Center Boss Skills */}
      {bossHold &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ left: bossHold.x, top: bossHold.y }}
            className="fixed -translate-x-1/2 -translate-y-1/2 z-[120] pointer-events-none"
            aria-hidden="true"
          >
            <svg width="46" height="46" viewBox="0 0 46 46" className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              <circle cx="23" cy="23" r="18" fill="rgba(15,23,42,0.72)" stroke="rgba(148,163,184,0.35)" strokeWidth="4" />
              <circle
                cx="23"
                cy="23"
                r="18"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 18}
                strokeDashoffset={2 * Math.PI * 18 * (1 - bossHold.progress)}
                transform="rotate(-90 23 23)"
              />
            </svg>
          </div>,
          document.body,
        )}
    </div>
  );
}

/**
 * 무대가 잘리지 않는 최소 폭(px). 오른쪽 로그 창을 넓혀 이보다 좁아지면
 * 무대 전체(HUD·턴 순서·영웅·HP 바·피해 숫자)를 같은 배율로 줄여서 보여 준다.
 */
export const STAGE_DESIGN_WIDTH = 1000;

/** 남은 폭에 맞춰 무대 전체를 비례 축소 (사용자 2026-12-09) */
function StageFitScaler({ children }: { children: React.ReactNode }) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [outerW, setOuterW] = useState<number>(0);
  const [innerH, setInnerH] = useState<number>(0);

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner || typeof ResizeObserver === "undefined") return;
    const sync = () => {
      setOuterW(outer.clientWidth);
      setInnerH(inner.offsetHeight);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(outer);
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  const scale = outerW > 0 && outerW < STAGE_DESIGN_WIDTH ? outerW / STAGE_DESIGN_WIDTH : 1;
  const scaled = scale < 1;
  return (
    <div
      ref={outerRef}
      data-stage-scale={scale.toFixed(3)}
      className="relative w-full"
      style={scaled && innerH > 0 ? { height: innerH * scale } : undefined}
    >
      <div
        ref={innerRef}
        style={
          scaled
            ? { width: STAGE_DESIGN_WIDTH, transform: `scale(${scale})`, transformOrigin: "top left" }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}

export default function BattleStage25D(props: BattleStage25DProps) {
  return (
    <StageFitScaler>
      <BattleStage25DInner {...props} />
    </StageFitScaler>
  );
}
