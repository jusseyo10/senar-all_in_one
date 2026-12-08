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
  onSelectSkill?: (
    unit: InterpolatedUnitState,
    cd: InterpolatedUnitState["cooldowns"][number],
  ) => void;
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
    <div className="flex flex-wrap items-end gap-4">
      {list.map((u) => {
        const awPct = Math.round(u.awakeningRatio * 100);
        const awFull = u.awakeningMax > 0 && u.awakeningRatio >= 0.99;
        const verticalSlots = mapVerticalSkillSlots(u.cooldowns);
        return (
          <div
            key={`hud-${u.unitId}`}
            onClick={() => onSelectUnit?.(u)}
            className={`flex items-center gap-2 cursor-pointer transition-opacity ${
              !u.alive ? "opacity-40 grayscale" : "hover:brightness-110"
            }`}
          >
            {/* Left: Borderless Circular Portrait with Gold/Side Ring + HP & Purple Awakening Bars */}
            <div className="flex flex-col items-center shrink-0">
              <div
                className={`relative w-16 h-16 rounded-full p-[3px] shadow-lg ${
                  side === "ally"
                    ? "bg-gradient-to-b from-amber-200 via-yellow-400 to-blue-500"
                    : "bg-gradient-to-b from-amber-200 via-yellow-400 to-red-500"
                }`}
              >
                <div className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border border-slate-900">
                  {u.imagePath ? (
                    <img
                      src={u.imagePath}
                      alt={u.name}
                      className="w-full h-full object-cover object-top"
                      draggable={false}
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-800 flex items-center justify-center text-sm font-black text-white">
                      {u.name.slice(0, 2)}
                    </div>
                  )}
                  {!u.alive && (
                    <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-lg">
                      💀
                    </div>
                  )}
                </div>
              </div>

              {/* Mini HP + Purple Awakening Gauge under Portrait */}
              <div className="w-16 mt-1.5 space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-950 border border-white/25 overflow-hidden">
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
            <div className="flex flex-col gap-1.5 shrink-0">
              {verticalSlots.map((cd, i) => {
                if (!cd) {
                  return <div key={`${u.unitId}-empty-${i}`} className="w-11 h-11" aria-hidden="true" />;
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
                return (
                  <button
                    key={`${u.unitId}-cd-${i}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectSkill?.(u, cd);
                    }}
                    title={`${cd.skillName}${isAw ? " (각성기)" : ""} · ${
                      isAw
                        ? cd.awakeningUsed
                          ? "사용완료"
                          : awReady
                            ? "각성 준비!"
                            : `각성 게이지 ${awPct}%`
                        : ready
                          ? "사용 가능"
                          : `${cd.remainingSec.toFixed(1)}초`
                    }`}
                    className={`relative w-11 h-11 rounded-lg border-2 overflow-hidden flex items-center justify-center tabular-nums shadow-md cursor-pointer hover:ring-2 hover:ring-cyan-300 transition ${
                      isAw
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

  return (
    <div className="space-y-3">
      {/* Video-Editor Style Draggable Timeline Scrubber */}
      <div className="rounded-xl border border-slate-300 bg-slate-900 px-4 py-3 space-y-2.5 shadow-md">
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
          <div className="text-sm font-black text-slate-100 tabular-nums">
            <span className="text-cyan-300">{playheadSec.toFixed(2)}s</span>
            <span className="text-slate-500 mx-1.5">/</span>
            <span className="text-slate-300">{totalDurationSec.toFixed(2)}s</span>
            <span className="ml-2.5 text-xs font-bold text-slate-300">(Step #{activeStepIdx})</span>
          </div>

          {/* Speed Selector */}
          <div className="flex items-center gap-1.5">
            {([0.5, 1, 2, 4] as const).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => onChangeSpeed(spd)}
                className={`px-3 py-1 rounded-md text-xs font-black border transition-colors ${
                  playbackSpeed === spd
                    ? "bg-indigo-500 text-white border-indigo-300 shadow"
                    : "bg-slate-800 text-slate-200 border-slate-600 hover:text-white hover:border-slate-400"
                }`}
              >
                x{spd}
              </button>
            ))}
          </div>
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
                              <img
                                src={dh.imagePath}
                                alt={dh.name}
                                className="w-full h-full object-cover object-top grayscale brightness-75"
                                draggable={false}
                              />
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

      {/* Bottom In-Game Style Hero Skill Cooldown Bar (Portrait Left + Vertical 3-Skill Stack Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        <div className="rounded-xl border-2 border-blue-400/50 bg-slate-800/95 p-3 shadow-md">
          <div className="text-sm font-black text-blue-200 mb-2.5 flex items-center justify-between">
            <span>아군 스킬 쿨타임 · 각성 게이지</span>
            <span className="text-xs font-bold text-purple-300">상:각성 / 중:2스 / 하:1스</span>
          </div>
          {renderSkillStrip(allies, "ally")}
        </div>
        <div className="rounded-xl border-2 border-red-400/50 bg-slate-800/95 p-3 shadow-md">
          <div className="text-sm font-black text-red-200 mb-2.5 flex items-center justify-between">
            <span>적군 스킬 쿨타임 · 각성 게이지</span>
            <span className="text-xs font-bold text-purple-300">상:각성 / 중:2스 / 하:1스</span>
          </div>
          {renderSkillStrip(enemies, "enemy")}
        </div>
      </div>
    </div>
  );
}
