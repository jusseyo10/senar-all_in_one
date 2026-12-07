"use client";

import React, { useRef, useState } from "react";
import type {
  InterpolatedUnitState,
  PlaybackFrame,
  TimelineMarker,
} from "../../lib/simulator/playbackTimeline";

interface BattleTimelineScrubberProps {
  frame: PlaybackFrame;
  markers: TimelineMarker[];
  isPlaying: boolean;
  playbackSpeed: 0.5 | 1 | 2 | 4;
  onTogglePlay: () => void;
  onChangeSpeed: (speed: 0.5 | 1 | 2 | 4) => void;
  onScrubSec: (sec: number, targetStepIdx?: number) => void;
  onStepDelta: (delta: -1 | 1) => void;
  onSelectUnit?: (unit: InterpolatedUnitState) => void;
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
}: BattleTimelineScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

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

  const renderSkillStrip = (list: InterpolatedUnitState[], side: "ally" | "enemy") => (
    <div className="flex flex-wrap gap-1.5">
      {list.map((u) => (
        <div
          key={`hud-${u.unitId}`}
          onClick={() => onSelectUnit?.(u)}
          className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg border cursor-pointer transition-colors ${
            !u.alive
              ? "opacity-40 grayscale border-slate-800 bg-slate-950/60"
              : side === "ally"
                ? "border-cyan-500/30 bg-slate-900/80 hover:border-cyan-400/60"
                : "border-rose-500/30 bg-slate-900/80 hover:border-rose-400/60"
          }`}
        >
          {/* Mini Portrait */}
          <div className="relative w-8 h-8 rounded-md overflow-hidden border border-white/15 shrink-0">
            {u.imagePath ? (
              <img src={u.imagePath} alt={u.name} className="w-full h-full object-cover object-top" />
            ) : (
              <div className="w-full h-full bg-slate-800 flex items-center justify-center text-[10px] text-white">
                {u.name[0]}
              </div>
            )}
            <div className="absolute bottom-0 inset-x-0 h-1 bg-black/70">
              <div
                className={`h-full ${side === "ally" ? "bg-emerald-400" : "bg-rose-400"}`}
                style={{ width: `${Math.round(u.hpRatio * 100)}%` }}
              />
            </div>
          </div>

          {/* Skill Cooldowns */}
          <div className="flex items-center gap-1">
            {u.cooldowns.map((cd, i) => {
              const ready = cd.remainingSec <= 0.05;
              const isAw = Boolean(cd.isAwakening || cd.slot === "awakening");
              const awReady = isAw && (cd.awakeningReady || u.awakeningRatio >= 0.99);
              return (
                <div
                  key={`${u.unitId}-cd-${i}`}
                  title={`${cd.skillName}${isAw ? " (각성기)" : ""} · ${
                    isAw
                      ? cd.awakeningUsed
                        ? "사용완료"
                        : awReady
                          ? "각성 준비!"
                          : `게이지 ${Math.round(u.awakeningRatio * 100)}%`
                      : ready
                        ? "사용 가능"
                        : `${cd.remainingSec.toFixed(1)}초`
                  }`}
                  className={`relative w-7 h-7 rounded border overflow-hidden flex items-center justify-center text-[9px] font-black tabular-nums ${
                    isAw
                      ? awReady && !cd.awakeningUsed
                        ? "border-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.65)] bg-amber-950/60 text-amber-200"
                        : "border-amber-700/40 bg-slate-950 text-slate-400"
                      : ready
                        ? "border-emerald-400/70 bg-slate-900 text-emerald-300"
                        : "border-slate-700 bg-slate-950 text-slate-300"
                  }`}
                >
                  {cd.iconPath ? (
                    <img
                      src={cd.iconPath}
                      alt={cd.skillName}
                      className={`w-full h-full object-cover ${
                        !ready && !awReady ? "opacity-35 grayscale" : ""
                      }`}
                    />
                  ) : null}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/45 drop-shadow">
                    {isAw
                      ? cd.awakeningUsed
                        ? "완료"
                        : awReady
                          ? "MAX"
                          : `${Math.round(u.awakeningRatio * 100)}%`
                      : ready
                        ? "OK"
                        : `${cd.remainingSec.toFixed(1)}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-2.5">
      {/* Video-Editor Style Draggable Timeline Scrubber */}
      <div className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Transport Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onStepDelta(-1)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
              title="이전 스텝 (Q)"
            >
              ◀ Q
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className={`px-3 py-1 rounded-lg text-xs font-black border transition-colors ${
                isPlaying
                  ? "bg-amber-500 text-slate-950 border-amber-300 hover:bg-amber-400"
                  : "bg-cyan-500 text-slate-950 border-cyan-300 hover:bg-cyan-400"
              }`}
            >
              {isPlaying ? "⏸ 일시정지" : "▶ 재생"}
            </button>
            <button
              type="button"
              onClick={() => onStepDelta(1)}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
              title="다음 스텝 (E)"
            >
              E ▶
            </button>
          </div>

          {/* Time & Step Readout */}
          <div className="text-xs font-bold text-slate-200 tabular-nums">
            <span className="text-cyan-300">{playheadSec.toFixed(2)}s</span>
            <span className="text-slate-500 mx-1">/</span>
            <span className="text-slate-400">{totalDurationSec.toFixed(2)}s</span>
            <span className="ml-2 text-[11px] text-slate-400">(Step #{activeStepIdx})</span>
          </div>

          {/* Speed Selector */}
          <div className="flex items-center gap-1">
            {([0.5, 1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors ${
                  playbackSpeed === spd
                    ? "bg-indigo-500 text-white border-indigo-300"
                    : "bg-slate-900 text-slate-400 border-slate-700 hover:text-slate-200"
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>

        {/* Draggable Seekbar with Event Markers */}
        <div
          ref={trackRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative h-7 flex items-center cursor-ew-resize select-none touch-none"
        >
          {/* Base Track */}
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden border border-slate-700/80">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-indigo-400"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Event Markers */}
          {markers
            .filter((m) => m.kind !== "basic")
            .map((m) => {
              const leftPct = Math.max(0, Math.min(100, (m.timeSec / Math.max(0.1, totalDurationSec)) * 100));
              const color =
                m.kind === "awakening"
                  ? "bg-amber-300 border-amber-500 w-2.5 h-2.5 rotate-45"
                  : m.kind === "survival"
                    ? "bg-emerald-400 border-emerald-200 w-2 h-2 rounded-full"
                    : m.kind === "death"
                      ? "bg-rose-500 border-rose-200 w-2 h-2 rounded-full"
                      : m.side === "ally"
                        ? "bg-cyan-300 border-cyan-500 w-1.5 h-1.5 rounded-full"
                        : "bg-rose-300 border-rose-500 w-1.5 h-1.5 rounded-full";
              return (
                <button
                  key={`mk-${m.stepIdx}`}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onScrubSec(m.timeSec, m.stepIdx);
                  }}
                  title={`${m.timeSec.toFixed(2)}s · ${m.label}`}
                  style={{ left: `${leftPct}%` }}
                  className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 border ${color} hover:scale-150 transition-transform z-10`}
                />
              );
            })}

          {/* Playhead Thumb */}
          <div
            style={{ left: `${pct}%` }}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-5 rounded-sm bg-white border-2 border-cyan-400 shadow-lg z-20 pointer-events-none"
          />
        </div>
      </div>

      {/* Bottom In-Game Style Hero Skill Cooldown Bar */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        <div className="rounded-xl border border-cyan-900/50 bg-slate-950/80 p-2">
          <div className="text-[10px] font-bold text-cyan-300 mb-1.5">아군 스킬 쿨타임 / 각성 게이지</div>
          {renderSkillStrip(allies, "ally")}
        </div>
        <div className="rounded-xl border border-rose-900/50 bg-slate-950/80 p-2">
          <div className="text-[10px] font-bold text-rose-300 mb-1.5">적군 스킬 쿨타임 / 각성 게이지</div>
          {renderSkillStrip(enemies, "enemy")}
        </div>
      </div>
    </div>
  );
}
