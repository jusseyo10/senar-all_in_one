"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type {
  InterpolatedUnitState,
  PlaybackFrame,
  TimelineMarker,
} from "../../lib/simulator/playbackTimeline";
import { UnitPortraitImg } from "@/components/heroes/HeroIcon";
import type { AllyManualSkillOption } from "@/lib/simulator/battleEngine";

export interface ManualTurnState {
  waitingForAllySkill: boolean;
  pendingSide?: "ally" | "enemy";
  turn: number;
  elapsedSec: number;
  round: number;
  options: AllyManualSkillOption[];
  onCastSkill: (skillId: string) => void;
  onSkip: () => void;
  onAutoOne: () => void;
}

interface BattleTimelineScrubberProps {
  frame: PlaybackFrame;
  markers: TimelineMarker[];
  isPlaying: boolean;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onChangeSpeed: (speed: number) => void;
  onScrubSec: (sec: number, targetStepIdx?: number) => void;
  onStepDelta: (delta: -1 | 1) => void;
  onSelectUnit?: (unit: InterpolatedUnitState) => void;
  onSelectSkill?: (
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => void;
  manualTurn?: ManualTurnState | null;
  hideSkillBar?: boolean;
  isPvp?: boolean;
}

/** Always map to fixed 3-slot vertical stack: [0: awakening | null, 1: skill2, 2: skill1] so 2-skill heroes align on the exact same baseline */
function mapVerticalSkillSlots(cooldowns: InterpolatedUnitState["cooldowns"]) {
  const aw = cooldowns.find((cd) => cd.isAwakening || cd.slot === "awakening") ?? null;
  const nonAw = cooldowns.filter((cd) => !(cd.isAwakening || cd.slot === "awakening"));
  const s2 = nonAw.find((cd) => cd.slot === "skill2") ?? nonAw[1] ?? null;
  const s1 = nonAw.find((cd) => cd.slot === "skill1") ?? nonAw[0] ?? null;
  return [aw, s2, s1] as const;
}

export default function BattleTimelineScrubber({
  frame,
  markers,
  isPlaying,
  playbackSpeed,
  onTogglePlay,
  onChangeSpeed,
  onScrubSec,
  onStepDelta,
  onSelectUnit,
  onSelectSkill,
  manualTurn,
  hideSkillBar = false,
  isPvp = false,
}: BattleTimelineScrubberProps) {
  const [showEnemySkills, setShowEnemySkills] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // 2.0-second long-press circular cursor gauge for SkillDetailPopover
  const [holdState, setHoldState] = useState<{ x: number; y: number; progress: number } | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const cancelHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setHoldState(null);
  };

  useEffect(() => () => cancelHold(), []);

  const startHold = (
    e: React.PointerEvent<HTMLButtonElement>,
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    cancelHold();
    suppressClickRef.current = false;
    const startMs = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    setHoldState({ x, y, progress: 0 });
    const tick = () => {
      const elapsed = performance.now() - startMs;
      const progress = Math.min(1, elapsed / 2000);
      if (progress >= 1) {
        holdRafRef.current = null;
        setHoldState(null);
        suppressClickRef.current = true;
        onSelectSkill?.(unit, cd);
        return;
      }
      setHoldState({ x, y, progress });
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const { playheadSec, totalDurationSec, units, activeStepIdx } = frame;
  const pct = Math.max(0, Math.min(100, (playheadSec / Math.max(0.1, totalDurationSec)) * 100));

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onScrubSec(ratio * totalDurationSec);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    scrubFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    scrubFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
    }
  };

  const allies = units.filter((u) => u.side === "ally").sort((a, b) => a.slot - b.slot);
  const enemies = units.filter((u) => u.side === "enemy").sort((a, b) => a.slot - b.slot);

  const renderSkillStrip = (list: InterpolatedUnitState[], side: "ally" | "enemy") => {
    const sorted = [...list].sort((a, b) => a.slot - b.slot);
    return (
      <div className="grid grid-cols-5 gap-1.5 items-end">
        {sorted.map((u) => {
          const awPct = Math.round(u.awakeningRatio * 100);
        const awFull = u.awakeningMax > 0 && u.awakeningRatio >= 0.99;
        const verticalSlots = mapVerticalSkillSlots(u.cooldowns);
        return (
          <div
            key={`hud-${u.unitId}`}
            onClick={() => onSelectUnit?.(u)}
            className={`min-w-0 flex justify-center items-end gap-1 cursor-pointer transition-opacity ${
              !u.alive ? "opacity-40 grayscale" : "hover:brightness-110"
            }`}
          >
            {/* Left: Borderless Circular Portrait with Gold/Side Ring + HP & Purple Awakening Bars */}
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`relative w-11 h-11 sm:w-12 sm:h-12 rounded-full p-[2.5px] shadow-md ${
                  side === "ally"
                    ? "bg-gradient-to-b from-amber-200 via-yellow-400 to-blue-500"
                    : "bg-gradient-to-b from-amber-200 via-yellow-400 to-red-500"
                }`}
              >
                <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border border-slate-900">
                  {u.imagePath ? (
                    <UnitPortraitImg imagePath={u.imagePath} alt={u.name} className="w-full h-full object-cover" draggable={false} />
                  ) : (
                    <div className="w-full h-full bg-slate-800 flex items-center justify-center text-xs font-black text-white">
                      {u.name.slice(0, 2)}
                    </div>
                  )}
                  {!u.alive && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-sm">
                      💀
                    </div>
                  )}
                </div>
              </div>

              {/* Mini HP + Purple Awakening Gauge under Portrait */}
              <div className="w-11 sm:w-12 mt-1 space-y-0.5">
                <div className="h-1.5 w-full rounded-full bg-slate-950 border border-white/25 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      side === "ally" ? "bg-emerald-400" : "bg-rose-500"
                    }`}
                    style={{ width: `${Math.round(u.hpRatio * 100)}%` }}
                  />
                </div>
                <div className="h-2 w-full rounded-full bg-slate-950 border border-purple-700/80 overflow-hidden">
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
              <span className="mt-1 text-xs font-extrabold text-slate-100 truncate max-w-[72px] drop-shadow">
                {u.name}
              </span>
            </div>

            {/* Right: Fixed 3-Slot VERTICAL Skill Stack (Top: 각성기 / Spacer, Middle: 2스킬, Bottom: 1스킬) */}
            <div className="flex flex-col gap-1 shrink-0">
              {verticalSlots.map((cd, i) => {
                if (!cd) {
                  return <div key={`${u.unitId}-empty-${i}`} className="w-8 h-8 sm:w-9 sm:h-9" aria-hidden="true" />;
                }
                const ready = cd.remainingSec <= 0.05;
                const isAw = Boolean(cd.isAwakening || cd.slot === "awakening");
                const awReady = isAw && (cd.awakeningReady || u.awakeningRatio >= 0.99);
                const isCoolingDown = !isAw && !ready;
                const isAwDimmed = isAw && (!awReady || Boolean(cd.awakeningUsed));
                const cdDisplay =
                  cd.remainingSec >= 10
                    ? `${Math.ceil(cd.remainingSec)}`
                    : `${cd.remainingSec.toFixed(1)}`;
                const manualOpt =
                  side === "ally" && manualTurn?.waitingForAllySkill
                    ? manualTurn.options.find(
                        (opt) =>
                          opt.unitId === u.unitId &&
                          (opt.skillName === cd.skillName || (cd.slot && opt.slot === cd.slot)),
                      ) ?? null
                    : null;
                const isManualCastable = Boolean(manualOpt?.canCast);
                return (
                  <button
                    key={`${u.unitId}-cd-${i}`}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      startHold(e, u, cd);
                    }}
                    onPointerUp={cancelHold}
                    onPointerCancel={cancelHold}
                    onPointerLeave={cancelHold}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      if (isManualCastable && manualOpt && manualTurn) {
                        manualTurn.onCastSkill(manualOpt.skillId);
                      }
                    }}
                    title={`${cd.skillName}${isAw ? " (각성기)" : ""} · 2초 길게 누르면 상세 보기`}
                    className={`relative w-8 h-8 sm:w-9 sm:h-9 rounded-md border-2 overflow-hidden flex items-center justify-center tabular-nums shadow-md cursor-pointer hover:ring-2 hover:ring-cyan-300 transition ${
                      isManualCastable
                        ? "border-emerald-300 ring-2 ring-emerald-400/90 shadow-[0_0_14px_rgba(52,211,153,0.9)] scale-105 bg-emerald-950/60"
                        : isAw
                          ? awReady && !cd.awakeningUsed
                            ? "border-purple-300 shadow-[0_0_12px_rgba(192,132,252,0.9)] bg-purple-950/80"
                            : "border-purple-500/70 bg-slate-950"
                          : ready
                            ? "border-amber-300 bg-slate-900 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                            : "border-slate-600 bg-slate-950"
                    }`}
                  >
                    {cd.iconPath ? (
                      <img
                        src={cd.iconPath}
                        alt={cd.skillName}
                        className={`w-full h-full object-cover ${
                          isCoolingDown || isAwDimmed ? "grayscale brightness-50" : ""
                        }`}
                        draggable={false}
                      />
                    ) : (
                      <div className="w-full h-full bg-slate-900" />
                    )}

                    {/* Integrated purple fill progress inside top awakening slot */}
                    {isAw && !cd.awakeningUsed && !awReady && (
                      <div
                        className="absolute bottom-0 inset-x-0 bg-purple-500/50 pointer-events-none transition-all duration-100"
                        style={{ height: `${awPct}%` }}
                      />
                    )}

                    {/* Clean icon when ready; gray scrim + bold number on cooldown or awakening gauge */}
                    {isCoolingDown && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white text-sm font-black tracking-tight drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)]">
                        {cdDisplay}
                      </span>
                    )}
                    {isAw && cd.awakeningUsed && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-slate-300 text-xs font-black">
                        완료
                      </span>
                    )}
                    {isAw && !cd.awakeningUsed && !awReady && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-purple-100 text-xs font-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)]">
                        {awPct}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
    );
  };

  const skillBarBlock = (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
      <div className="min-w-0 rounded-xl border-2 border-blue-400/50 bg-slate-800/95 p-2 shadow-md">
        <div className="text-xs font-black text-blue-200 mb-1.5 flex items-center justify-between gap-2">
          <span>아군 스킬 쿨타임 · 각성 게이지</span>
          <span className="text-[11px] font-bold text-purple-300">상:각성 / 중:2스 / 하:1스 (2초 홀드 상세)</span>
        </div>
        {renderSkillStrip(allies, "ally")}
      </div>
      <div className="min-w-0 rounded-xl border-2 border-red-400/50 bg-slate-800/95 p-2 shadow-md">
        <div className="text-xs font-black text-red-200 mb-1.5 flex items-center justify-between gap-2">
          <span>적군 스킬 쿨타임 · 각성 게이지</span>
          <span className="text-[11px] font-bold text-purple-300">상:각성 / 중:2스 / 하:1스 (2초 홀드 상세)</span>
        </div>
        {renderSkillStrip(enemies, "enemy")}
      </div>
    </div>
  );

  return (
    <div className="space-y-2">
      {/* Live Manual Turn Banner (shown here only if skill bar is not overlaid on canvas) */}
      {!hideSkillBar && manualTurn?.waitingForAllySkill && (
        <div className="rounded-xl border-2 border-emerald-400 bg-emerald-950/90 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 shadow-lg">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-emerald-100">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span>
              실시간 수동 조작 · {manualTurn.round}R · {manualTurn.turn}턴 ({manualTurn.elapsedSec.toFixed(1)}s) — 아래 빛나는 아군 스킬을 클릭하세요!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={manualTurn.onAutoOne}
              className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold transition cursor-pointer"
            >
              AI 1회 시전
            </button>
            <button
              type="button"
              onClick={manualTurn.onSkip}
              className="px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold transition cursor-pointer"
            >
              스킬 턴 넘기기
            </button>
          </div>
        </div>
      )}

      {/* Hero Skill Cooldown Bar (hidden when overlaid inside 16:9 canvas) */}
      {!hideSkillBar && skillBarBlock}

      {/* Optional Compact Enemy Skill Strip Toggle (for PvP/non-boss inspection) */}
      {hideSkillBar && showEnemySkills && (
        <div className="rounded-xl border border-red-400/50 bg-slate-900/95 p-2 shadow-md">
          <div className="text-xs font-black text-red-200 mb-1.5 flex items-center justify-between">
            <span>적군 스킬 쿨타임 · 각성 게이지</span>
            <button
              type="button"
              onClick={() => setShowEnemySkills(false)}
              className="text-xs text-slate-300 hover:text-white px-2 py-0.5 rounded bg-slate-800"
            >
              닫기
            </button>
          </div>
          {renderSkillStrip(enemies, "enemy")}
        </div>
      )}

      {/* Video-Editor Style Draggable Timeline Scrubber (Slim bar right below 16:9 canvas) */}
      <div className="rounded-xl border border-slate-300 bg-slate-900 px-3.5 py-2 space-y-1.5 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Transport Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onStepDelta(-1)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-bold border border-slate-600 transition-colors"
              title="이전 스텝 (Q)"
            >
              ◀ Q
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className={`px-4 py-1.5 rounded-lg text-sm font-black border transition-colors ${
                isPlaying
                  ? "bg-amber-400 text-slate-950 border-amber-200 hover:bg-amber-300"
                  : "bg-cyan-400 text-slate-950 border-cyan-200 hover:bg-cyan-300"
              }`}
            >
              {isPlaying ? "⏸ 일시정지" : "▶ 재생"}
            </button>
            <button
              type="button"
              onClick={() => onStepDelta(1)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-bold border border-slate-600 transition-colors"
              title="다음 스텝 (E)"
            >
              E ▶
            </button>
          </div>

          {/* Time & Step Readout */}
          <div className="flex items-center gap-2 text-sm font-black text-slate-100 tabular-nums">
            <span className="text-cyan-300">{playheadSec.toFixed(2)}s</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-300">{totalDurationSec.toFixed(2)}s</span>
            <span className="text-xs font-bold text-slate-300">(Step #{activeStepIdx})</span>
            {hideSkillBar && !isPvp && (
              <button
                type="button"
                onClick={() => setShowEnemySkills((v) => !v)}
                className="ml-2 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-rose-200 transition"
              >
                {showEnemySkills ? "적군 스킬 숨기기" : "적군 스킬 보기"}
              </button>
            )}
          </div>

          {/* Logarithmic Speed Slider (0.5x ~ 4.0x in 0.1 steps, 4 major clickable nodes 0.5 / 1 / 2 / 4) */}
          {(() => {
            const MIN_LOG = Math.log2(0.5);
            const MAX_LOG = Math.log2(4.0);
            const SPAN = MAX_LOG - MIN_LOG;
            const clampedSpeed = Math.max(0.5, Math.min(4.0, playbackSpeed));
            const speedToPct = (s: number) =>
              Math.max(0, Math.min(100, ((Math.log2(s) - MIN_LOG) / SPAN) * 100));
            const pctToSpeed = (ratio: number) => {
              const raw = Math.pow(2, MIN_LOG + Math.max(0, Math.min(1, ratio)) * SPAN);
              return Math.max(0.5, Math.min(4.0, Math.round(raw * 10) / 10));
            };
            const curPct = speedToPct(clampedSpeed);
            const updateFromClientX = (el: HTMLDivElement, clientX: number) => {
              const rect = el.getBoundingClientRect();
              const ratio = (clientX - rect.left) / Math.max(1, rect.width);
              onChangeSpeed(pctToSpeed(ratio));
            };
            return (
              <div className="flex items-center gap-3">
                <span className="text-xs font-black text-cyan-300 tabular-nums w-10 text-right">
                  x{clampedSpeed.toFixed(1)}
                </span>
                <div className="relative w-44 sm:w-52 pt-1 pb-4 select-none">
                  <div
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateFromClientX(e.currentTarget, e.clientX);
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons !== 1) return;
                      updateFromClientX(e.currentTarget, e.clientX);
                    }}
                    className="relative h-4 flex items-center cursor-ew-resize touch-none"
                  >
                    <div className="w-full h-1.5 rounded-full bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-indigo-400"
                        style={{ width: `${curPct}%` }}
                      />
                    </div>
                    {/* 4 Major Clickable Nodes: 0.5, 1, 2, 4 */}
                    {[0.5, 1, 2, 4].map((node) => {
                      const nPct = speedToPct(node);
                      const isActive = Math.abs(clampedSpeed - node) < 0.05;
                      return (
                        <button
                          key={node}
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onChangeSpeed(node);
                          }}
                          style={{ left: `${nPct}%` }}
                          className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer"
                          title={`x${node} 배속으로 스냅`}
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full border transition ${
                              isActive
                                ? "bg-cyan-300 border-white scale-125 shadow-[0_0_6px_rgba(34,211,238,0.9)]"
                                : "bg-slate-900 border-slate-400 group-hover:border-cyan-300"
                            }`}
                          />
                          <span
                            className={`absolute top-3.5 text-[10px] font-extrabold tabular-nums whitespace-nowrap ${
                              isActive ? "text-cyan-300" : "text-slate-400 group-hover:text-slate-200"
                            }`}
                          >
                            {node}
                          </span>
                        </button>
                      );
                    })}
                    {/* Draggable Thumb */}
                    <div
                      style={{ left: `${curPct}%` }}
                      className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-cyan-400 shadow-md pointer-events-none"
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Draggable Seekbar with Event Markers */}
        <div className="pt-20 pb-1">
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="relative h-8 flex items-center cursor-ew-resize select-none touch-none"
          >
            {/* Base Track */}
            <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-indigo-400"
                style={{ width: `${pct}%` }}
              />
            </div>

            {/* Event Markers + Above-Track Rich Portrait/Skill/Death Badges */}
            {markers
              .filter((m) => m.kind !== "basic")
              .map((m, idx) => {
                const leftPct = Math.max(0, Math.min(100, (m.timeSec / Math.max(0.1, totalDurationSec)) * 100));
                const color =
                  m.kind === "awakening"
                    ? "bg-purple-400 border-purple-100 w-3 h-3 rotate-45"
                    : m.kind === "survival"
                      ? "bg-emerald-400 border-emerald-100 w-2.5 h-2.5 rounded-full"
                      : m.kind === "death"
                        ? "bg-rose-500 border-rose-100 w-2.5 h-2.5 rounded-full"
                        : m.side === "ally"
                          ? "bg-blue-400 border-blue-200 w-2.5 h-2.5 rounded-full"
                          : "bg-red-400 border-red-200 w-2.5 h-2.5 rounded-full";
                const isSkillMarker = m.kind === "skill" || m.kind === "awakening";
                const isDeathMarker = m.kind === "death" && (m.deadHeroes?.length ?? 0) > 0;
                return (
                  <div
                    key={`mk-${m.stepIdx}-${m.kind}-${idx}`}
                    style={{ left: `${leftPct}%` }}
                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center"
                  >
                    {/* Above-track Portrait-Only Skill/Awakening Badge (skill name in title tooltip) */}
                    {isSkillMarker && (m.heroImagePath || m.heroName || m.skillName) && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onScrubSec(m.timeSec, m.stepIdx);
                        }}
                        title={`${m.timeSec.toFixed(2)}s · ${m.heroName ?? ""} ${m.skillName ?? m.label}`}
                        className={`absolute bottom-full mb-2 w-7 h-7 sm:w-8 sm:h-8 rounded-md overflow-hidden border-2 shadow-lg transition-transform hover:scale-110 hover:z-30 ${
                          m.kind === "awakening"
                            ? "border-purple-300 bg-purple-950 ring-2 ring-purple-400/60"
                            : m.side === "ally"
                              ? "border-sky-300 bg-blue-950 ring-1 ring-blue-400/50"
                              : "border-rose-300 bg-rose-950 ring-1 ring-rose-400/50"
                        }`}
                      >
                        {m.heroImagePath ? (
                          <img
                            src={m.heroImagePath}
                            alt={m.heroName ?? ""}
                            className="w-full h-full object-cover object-top"
                            draggable={false}
                          />
                        ) : (
                          <span className="w-full h-full flex items-center justify-center text-xs font-black text-white">
                            {(m.heroName ?? "?").slice(0, 2)}
                          </span>
                        )}
                        <span
                          className={`absolute bottom-0 right-0 w-3 h-3 flex items-center justify-center text-[10px] font-black leading-none rounded-tl ${
                            m.kind === "awakening"
                              ? "bg-purple-400 text-slate-950"
                              : m.side === "ally"
                                ? "bg-blue-400 text-slate-950"
                                : "bg-rose-400 text-slate-950"
                          }`}
                          aria-hidden="true"
                        >
                          {m.kind === "awakening" ? "✦" : "•"}
                        </span>
                      </button>
                    )}

                    {/* Above-track Portrait-Only Death Badges (vertically stacked upward if multiple died together) */}
                    {isDeathMarker && (
                      <button
                        type="button"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onScrubSec(m.timeSec, m.stepIdx);
                        }}
                        title={`${m.timeSec.toFixed(2)}s · 사망: ${m.deadHeroes!.map((d) => d.name).join(", ")}`}
                        className="absolute bottom-full mb-2 flex flex-col-reverse items-center gap-1 hover:z-30"
                      >
                        {m.deadHeroes!.map((dh) => (
                          <div
                            key={`dead-${m.stepIdx}-${dh.unitId}`}
                            className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-md overflow-hidden border-2 border-rose-300 bg-slate-950 shadow-lg shrink-0"
                          >
                            {dh.imagePath ? (
                              <UnitPortraitImg imagePath={dh.imagePath} alt={dh.name} className="w-full h-full object-cover grayscale brightness-75" draggable={false} />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs font-black text-rose-200">
                                {dh.name.slice(0, 2)}
                              </div>
                            )}
                            <span className="absolute -bottom-0.5 -right-0.5 text-xs leading-none drop-shadow">
                              💀
                            </span>
                          </div>
                        ))}
                      </button>
                    )}

                    {/* Track Symbol */}
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onScrubSec(m.timeSec, m.stepIdx);
                      }}
                      title={`${m.timeSec.toFixed(2)}s · ${m.label}`}
                      className={`border ${color} hover:scale-150 transition-transform`}
                    />
                  </div>
                );
              })}

            {/* Playhead Thumb */}
            <div
              style={{ left: `${pct}%` }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-6 rounded-sm bg-white border-2 border-cyan-400 shadow-lg z-20 pointer-events-none"
            />
          </div>
        </div>
      </div>

      {/* 2.0s Long-Press Circular Cursor Gauge */}
      {holdState &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ left: holdState.x, top: holdState.y }}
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
                strokeDashoffset={2 * Math.PI * 18 * (1 - holdState.progress)}
                transform="rotate(-90 23 23)"
              />
            </svg>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Transparent, borderless bottom-of-canvas Hero Skill Bar Overlay (Siege 5-col Ally / PvP Dual Ally ⚔ Enemy) */
export function HeroSkillBarOverlay({
  frame,
  onSelectUnit,
  onSelectSkill,
  manualTurn,
  isPvp = false,
  allyReserved = [],
  enemyReserved = [],
}: {
  frame: PlaybackFrame;
  onSelectUnit?: (unit: InterpolatedUnitState) => void;
  onSelectSkill?: (
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => void;
  manualTurn?: ManualTurnState | null;
  isPvp?: boolean;
  allyReserved?: ReadonlyArray<{ skillName: string; heroId?: string }>;
  enemyReserved?: ReadonlyArray<{ skillName: string; heroId?: string }>;
}) {
  const [holdState, setHoldState] = useState<{ x: number; y: number; progress: number } | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);

  const cancelHold = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setHoldState(null);
  };
  useEffect(() => () => cancelHold(), []);

  const startHold = (
    e: React.PointerEvent<HTMLButtonElement>,
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    cancelHold();
    suppressClickRef.current = false;
    const startMs = performance.now();
    const x = e.clientX;
    const y = e.clientY;
    setHoldState({ x, y, progress: 0 });
    const tick = () => {
      const progress = Math.min(1, (performance.now() - startMs) / 2000);
      if (progress >= 1) {
        holdRafRef.current = null;
        setHoldState(null);
        suppressClickRef.current = true;
        onSelectSkill?.(unit, cd);
        return;
      }
      setHoldState({ x, y, progress });
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const allies = [...frame.units]
    .filter((u) => u.side === "ally")
    .sort((a, b) => a.slot - b.slot);
  const enemies = [...frame.units]
    .filter((u) => u.side === "enemy")
    .sort((a, b) => a.slot - b.slot);

  const pendingSide = manualTurn?.waitingForAllySkill
    ? (manualTurn.pendingSide ?? "ally")
    : null;
  const isCompactPvp = isPvp && Math.max(allies.length, enemies.length) <= 3;
  const isDensePvp = isPvp && Math.max(allies.length, enemies.length) > 3;

  const renderHeroCard = (u: InterpolatedUnitState, side: "ally" | "enemy") => {
    const awPct = Math.round(u.awakeningRatio * 100);
    const verticalSlots = mapVerticalSkillSlots(u.cooldowns);
    const reservedList = side === "ally" ? allyReserved : enemyReserved;
    const isManualSide = pendingSide === side;
    const portraitCls = isDensePvp
      ? "w-[50px] h-[50px] lg:w-[58px] lg:h-[58px]"
      : isCompactPvp
        ? "w-[58px] h-[58px] lg:w-[68px] lg:h-[68px]"
        : "w-16 h-16 lg:w-[72px] lg:h-[72px]";
    const skillCls = isDensePvp
      ? "w-8 h-8 lg:w-9 lg:h-9"
      : isCompactPvp
        ? "w-9 h-9 lg:w-[42px] lg:h-[42px]"
        : "w-11 h-11 lg:w-12 lg:h-12";
    const cdTextCls = isDensePvp ? "text-sm" : isCompactPvp ? "text-base" : "text-base lg:text-lg";

    return (
      <div
        key={`ov-hud-${u.unitId}`}
        onClick={() => onSelectUnit?.(u)}
        className={`min-w-0 flex justify-center items-end gap-1 cursor-pointer transition-opacity ${
          !u.alive ? "opacity-45 grayscale" : "hover:brightness-110"
        }`}
      >
        <div className="flex flex-col items-center shrink-0">
          <div
            className={`relative ${portraitCls} rounded-full p-[2.5px] shadow-lg ${
              side === "ally"
                ? "bg-gradient-to-b from-amber-200 via-yellow-400 to-blue-500"
                : "bg-gradient-to-b from-amber-200 via-yellow-400 to-rose-600"
            }`}
          >
            <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border border-slate-900">
              {u.imagePath ? (
                <UnitPortraitImg imagePath={u.imagePath} alt={u.name} className="w-full h-full object-cover" draggable={false} />
              ) : (
                <div className="w-full h-full bg-slate-800 flex items-center justify-center text-xs font-black text-white">
                  {u.name.slice(0, 2)}
                </div>
              )}
              {!u.alive && (
                <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-lg font-black text-rose-400">
                  ✕
                </div>
              )}
            </div>
          </div>
          <span className="mt-0.5 max-w-[68px] truncate text-[11px] font-black text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.95)]">
            {u.name}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 shrink-0">
          {verticalSlots.map((cd, i) => {
            if (!cd) {
              return <div key={`${u.unitId}-ov-empty-${i}`} className={skillCls} aria-hidden="true" />;
            }
            const ready = cd.remainingSec <= 0.05;
            const isAw = Boolean(cd.isAwakening || cd.slot === "awakening");
            const awReady = isAw && (cd.awakeningReady || u.awakeningRatio >= 0.99);
            const isCoolingDown = !isAw && !ready;
            const isAwDimmed = isAw && (!awReady || Boolean(cd.awakeningUsed));
            const cdDisplay = `${Math.ceil(cd.remainingSec)}`;
            const reserveIdx = reservedList.findIndex((r) => r.skillName === cd.skillName);
            const manualOpt = isManualSide && manualTurn
              ? manualTurn.options.find(
                  (opt) =>
                    opt.unitId === u.unitId &&
                    (opt.skillName === cd.skillName || (cd.slot && opt.slot === cd.slot)),
                ) ?? null
              : null;
            const isManualCastable = Boolean(manualOpt?.canCast);
            return (
              <button
                key={`${u.unitId}-ov-cd-${i}`}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  startHold(e, u, cd);
                }}
                onPointerUp={cancelHold}
                onPointerCancel={cancelHold}
                onPointerLeave={cancelHold}
                onClick={(e) => {
                  e.stopPropagation();
                  if (suppressClickRef.current) {
                    suppressClickRef.current = false;
                    return;
                  }
                  if (isManualCastable && manualOpt && manualTurn) {
                    manualTurn.onCastSkill(manualOpt.skillId);
                  }
                }}
                title={`${cd.skillName}${isAw ? " (각성기)" : ""} · 2초 길게 누르면 상세 보기`}
                className={`relative ${skillCls} rounded-md border-2 overflow-hidden flex items-center justify-center tabular-nums shadow-md cursor-pointer hover:ring-2 hover:ring-cyan-300 transition ${
                  isManualCastable
                    ? side === "ally"
                      ? "border-emerald-300 ring-2 ring-emerald-400/90 shadow-[0_0_12px_rgba(52,211,153,0.9)] scale-105 bg-emerald-950/60"
                      : "border-rose-300 ring-2 ring-rose-400/90 shadow-[0_0_12px_rgba(251,113,133,0.9)] scale-105 bg-rose-950/60"
                    : isAw
                      ? awReady && !cd.awakeningUsed
                        ? "border-purple-300 shadow-[0_0_10px_rgba(192,132,252,0.9)] bg-purple-950/80"
                        : "border-purple-500/70 bg-slate-950"
                      : ready
                        ? "border-amber-300 bg-slate-900"
                        : "border-slate-600 bg-slate-950"
                }`}
              >
                {cd.iconPath ? (
                  <img
                    src={cd.iconPath}
                    alt={cd.skillName}
                    className={`w-full h-full object-cover ${isCoolingDown || isAwDimmed ? "grayscale brightness-50" : ""}`}
                    draggable={false}
                  />
                ) : (
                  <div className="w-full h-full bg-slate-900" />
                )}
                {isAw && !cd.awakeningUsed && !awReady && (
                  <div
                    className="absolute bottom-0 inset-x-0 bg-purple-500/50 pointer-events-none"
                    style={{ height: `${awPct}%` }}
                  />
                )}
                {isCoolingDown && (
                  <span className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white ${cdTextCls} font-black drop-shadow-[0_2px_3px_rgba(0,0,0,0.98)]`}>
                    {cdDisplay}
                  </span>
                )}
                {isAw && cd.awakeningUsed && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-slate-300 text-[10px] font-black">
                    완료
                  </span>
                )}
                {isAw && !cd.awakeningUsed && !awReady && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-purple-100 text-[10px] font-black drop-shadow">
                    {awPct}%
                  </span>
                )}
                {reserveIdx >= 0 && !isCoolingDown && (
                  <span className="absolute bottom-0 inset-x-0 bg-black/75 text-amber-300 text-[9px] font-black leading-tight text-center">
                    예약{reserveIdx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-1.5">
      {manualTurn?.waitingForAllySkill && (
        <div
          className={`mx-auto max-w-2xl rounded-full border px-4 py-1 flex flex-wrap items-center justify-between gap-2 shadow-lg ${
            pendingSide === "enemy"
              ? "border-rose-400/90 bg-rose-950/90 text-rose-100"
              : "border-emerald-400/90 bg-emerald-950/90 text-emerald-100"
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-black">
            <span
              className={`inline-block w-2 h-2 rounded-full animate-ping ${
                pendingSide === "enemy" ? "bg-rose-400" : "bg-emerald-400"
              }`}
            />
            <span>
              수동 조작 ({pendingSide === "enemy" ? "적군 차례" : "아군 차례"}) · {manualTurn.round}R · {manualTurn.turn}턴 — 빛나는 스킬을 클릭하세요
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={manualTurn.onAutoOne}
              className="px-2.5 py-0.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              AI 1회
            </button>
            <button
              type="button"
              onClick={manualTurn.onSkip}
              className="px-2.5 py-0.5 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
            >
              넘기기
            </button>
          </div>
        </div>
      )}

      {isPvp ? (
        <div
          className={`grid grid-cols-[1fr_auto_1fr] items-end gap-2.5 ${
            isCompactPvp ? "max-w-[960px] mx-auto" : "w-full max-w-[96%] mx-auto"
          }`}
        >
          <div className="flex items-end justify-end gap-1.5 sm:gap-2">
            {allies.map((u) => renderHeroCard(u, "ally"))}
          </div>
          <div className="flex flex-col items-center justify-center px-1.5 pb-4 shrink-0 select-none">
            <span className="w-8 h-8 rounded-full bg-gradient-to-b from-amber-300 via-amber-500 to-rose-600 text-white text-sm font-black shadow-lg flex items-center justify-center border border-white/80">
              ⚔
            </span>
          </div>
          <div className="flex items-end justify-start gap-1.5 sm:gap-2">
            {enemies.map((u) => renderHeroCard(u, "enemy"))}
          </div>
        </div>
      ) : (
        /* Siege PvE: 5-equal-column proportional bottom skill bar (left-packed slot 1..5, centered in each 1/5 zone) */
        <div className="grid grid-cols-5 gap-2.5 items-end max-w-[920px] ml-auto">
          {allies.map((u) => renderHeroCard(u, "ally"))}
        </div>
      )}

      {holdState &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ left: holdState.x, top: holdState.y }}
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
                strokeDashoffset={2 * Math.PI * 18 * (1 - holdState.progress)}
                transform="rotate(-90 23 23)"
              />
            </svg>
          </div>,
          document.body,
        )}
    </div>
  );
}
