"use client";

import React from "react";
import type {
  InterpolatedUnitState,
  PlaybackFrame,
} from "../../lib/simulator/playbackTimeline";

interface BattleStage25DProps {
  frame: PlaybackFrame;
  allyTeamSpeed: number;
  enemyTeamSpeed: number;
  timeoutSec: number;
  selectedUnitId?: string | null;
  onSelectUnit?: (unit: InterpolatedUnitState) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

function formatCompactDamage(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}만`;
  return n.toLocaleString();
}

export default function BattleStage25D({
  frame,
  allyTeamSpeed,
  enemyTeamSpeed,
  timeoutSec,
  selectedUnitId,
  onSelectUnit,
}: BattleStage25DProps) {
  const { actionCue, units, recentDotHotPopups, playheadSec, turn, queuePhase } = frame;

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

  // Left turn-order rail: alive units sorted by speed desc
  const turnOrderUnits = [...units]
    .filter((u) => u.alive)
    .sort((a, b) => (b.liveStats?.speed ?? 0) - (a.liveStats?.speed ?? 0))
    .slice(0, 8);

  const remainingClockSec = Math.max(0, timeoutSec - playheadSec);
  const isLungeWindow =
    (actionCue.isSkill || actionCue.isBasicOrCounter) &&
    actionCue.progress >= 0.04 &&
    actionCue.progress <= 0.78;
  const isImpactWindow =
    actionCue.breakdowns.length > 0 &&
    actionCue.progress >= 0.2 &&
    actionCue.progress <= 0.88;
  const showCutIn =
    actionCue.isSkill &&
    actionCue.progress >= 0.03 &&
    actionCue.progress <= 0.45 &&
    Boolean(actionCue.actorName);

  const actorUnit = actionCue.actorUnitId
    ? units.find((u) => u.unitId === actionCue.actorUnitId)
    : undefined;

  const renderStandee = (u: InterpolatedUnitState, side: "ally" | "enemy") => {
    const isActor = actionCue.actorUnitId === u.unitId;
    const unitBreakdowns = actionCue.breakdowns.filter(
      (b) => b.defenderName === u.name && (!actionCue.actorSide || u.side !== actionCue.actorSide),
    );
    const isHit = unitBreakdowns.length > 0 && isImpactWindow;
    const isSurvivalTarget =
      actionCue.isSurvival &&
      actionCue.actorName === u.name &&
      (!actionCue.actorSide || actionCue.actorSide === u.side);

    const dotHotForUnit = recentDotHotPopups.filter((p) => p.unitId === u.unitId);
    const isSelected = selectedUnitId === u.unitId;

    // Sequential multi-hit calculation from individual DamageBreakdown entries
    let visibleHits = 0;
    let activeBreakdown = unitBreakdowns[0];
    let totalUnitDmg = 0;
    if (unitBreakdowns.length > 0 && isHit) {
      const hits = unitBreakdowns.length;
      const hitNorm = Math.max(0, Math.min(1, (actionCue.progress - 0.2) / 0.6));
      visibleHits = Math.max(1, Math.min(hits, Math.ceil(hitNorm * hits)));
      activeBreakdown = unitBreakdowns[visibleHits - 1];
      totalUnitDmg = unitBreakdowns.reduce((s, b) => s + (b.finalHpLoss || b.rawDamage || 0), 0);
    }

    const lungeTransform =
      isActor && isLungeWindow
        ? side === "ally"
          ? "translateX(26px) translateY(-6px) scale(1.09)"
          : "translateX(-26px) translateY(-6px) scale(1.09)"
        : isHit
          ? side === "ally"
            ? "translateX(-5px) scale(0.97)"
            : "translateX(5px) scale(0.97)"
          : "";

    const sideBorder =
      side === "ally"
        ? isActor && isLungeWindow
          ? "border-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.55)]"
          : "border-cyan-500/50 hover:border-cyan-300"
        : isActor && isLungeWindow
          ? "border-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.55)]"
          : "border-rose-500/50 hover:border-rose-300";

    const specialTags: Array<{ label: string; color: string }> = [];
    if (u.indomitableHits > 0) specialTags.push({ label: `불굴${u.indomitableHits}`, color: "bg-amber-500/80 text-black" });
    if (u.nullifyHits > 0) specialTags.push({ label: `무효${u.nullifyHits}`, color: "bg-sky-400/80 text-black" });
    if (u.immortalityTurns > 0) specialTags.push({ label: `불사${u.immortalityTurns}`, color: "bg-purple-500/85 text-white" });
    if (u.authorityAvailable) specialTags.push({ label: "권능", color: "bg-yellow-400/85 text-black" });
    if (u.reviveAvailable) specialTags.push({ label: "부활", color: "bg-emerald-400/85 text-black" });

    return (
      <div
        key={u.unitId}
        onClick={() => onSelectUnit?.(u)}
        style={{ transform: lungeTransform }}
        className={`relative flex flex-col items-center cursor-pointer transition-transform duration-200 select-none ${
          !u.alive ? "opacity-35 grayscale scale-90" : ""
        }`}
      >
        {/* Floating Damage / Multi-Hit Popups */}
        {isHit && activeBreakdown && (
          <div className="absolute -top-9 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center">
            {activeBreakdown.hitTag.includes("MISS") ? (
              <span className="px-1.5 py-0.5 rounded bg-slate-900/90 text-slate-300 text-[11px] font-black tracking-tight shadow">
                빗나감
              </span>
            ) : (
              <>
                <div className="flex items-center gap-1">
                  {activeBreakdown.hitTag.includes("CRIT") && (
                    <span className="text-[10px] font-black text-amber-300 drop-shadow">치명</span>
                  )}
                  {activeBreakdown.hitTag.includes("WEAK") && (
                    <span className="text-[10px] font-black text-violet-300 drop-shadow">약점</span>
                  )}
                  {activeBreakdown.hitTag.includes("BLOCK") && (
                    <span className="text-[10px] font-black text-sky-300 drop-shadow">막기</span>
                  )}
                  <span
                    className={`text-sm font-black tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                      activeBreakdown.hitTag.includes("CRIT")
                        ? "text-amber-300 text-base"
                        : activeBreakdown.hitTag.includes("WEAK")
                          ? "text-violet-300"
                          : "text-white"
                    }`}
                  >
                    -{formatCompactDamage(activeBreakdown.finalHpLoss || activeBreakdown.rawDamage)}
                  </span>
                </div>
                {unitBreakdowns.length > 1 && (
                  <span className="text-[9px] font-bold text-amber-200/90 bg-black/70 px-1 rounded">
                    {visibleHits}/{unitBreakdowns.length}타 (합 {formatCompactDamage(totalUnitDmg)})
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {/* DoT / HoT Popups */}
        {dotHotForUnit.length > 0 && (
          <div className="absolute -top-6 right-0 z-30 pointer-events-none flex flex-col items-end gap-0.5">
            {dotHotForUnit.slice(0, 2).map((p) => (
              <span
                key={p.id}
                className={`px-1 py-0.5 rounded text-[10px] font-black tabular-nums shadow ${
                  p.kind === "dot"
                    ? "bg-rose-950/90 text-rose-300 border border-rose-500/40"
                    : "bg-emerald-950/90 text-emerald-300 border border-emerald-500/40"
                }`}
                style={{ opacity: Math.max(0.25, 1 - p.ageSec / 0.65) }}
              >
                {p.amountText}
              </span>
            ))}
          </div>
        )}

        {/* Survival Trigger Aura */}
        {isSurvivalTarget && (
          <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-30 px-2 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black whitespace-nowrap shadow-lg animate-bounce">
            ✨ {actionCue.title.replace(/^↳*\s*/, "")}
          </div>
        )}

        {/* HP + Shield + Awakening Bars */}
        <div className="w-[74px] sm:w-[82px] mb-1 space-y-0.5">
          <div className="relative h-2 w-full rounded-sm bg-slate-950/90 border border-white/15 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                side === "ally" ? "bg-emerald-400" : "bg-rose-500"
              }`}
              style={{ width: `${Math.round(u.hpRatio * 100)}%` }}
            />
            {u.shieldRatio > 0 && (
              <div
                className="absolute top-0 right-0 h-full bg-sky-300/80"
                style={{ width: `${Math.min(100, Math.round(u.shieldRatio * 100))}%` }}
              />
            )}
          </div>
          {u.awakeningMax > 0 && (
            <div className="h-1 w-full rounded-sm bg-slate-950/90 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  u.awakeningRatio >= 0.99 ? "bg-amber-300 shadow-[0_0_6px_#fcd34d]" : "bg-amber-500/80"
                }`}
                style={{ width: `${Math.round(u.awakeningRatio * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* 2.5D Standee Card (Neck-Up Portrait) */}
        <div
          className={`relative w-[64px] h-[64px] sm:w-[74px] sm:h-[74px] rounded-xl border-2 bg-slate-900/90 overflow-hidden transition-all ${sideBorder} ${
            isSelected ? "ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950" : ""
          } ${isHit ? "ring-2 ring-rose-400 brightness-125" : ""}`}
        >
          {u.imagePath ? (
            <img
              src={u.imagePath}
              alt={u.name}
              className="w-full h-full object-cover object-top"
              draggable={false}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-300">
              {u.name.slice(0, 3)}
            </div>
          )}

          {/* Row & Slot Pill */}
          <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/75 text-[9px] font-bold text-slate-200">
            {u.row === "front" ? "전" : "후"}{u.slot}
          </span>

          {!u.alive && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-lg">
              💀
            </div>
          )}
        </div>

        {/* Standee Ground Shadow */}
        <div className="w-12 h-2 -mt-1 rounded-full bg-black/70 blur-[2px] pointer-events-none" />

        {/* Unit Name */}
        <div className="mt-0.5 text-[10px] font-bold text-slate-100 truncate max-w-[78px] drop-shadow">
          {u.name}
        </div>

        {/* Special & FIFO Badges */}
        {(specialTags.length > 0 || u.fifoBadges.length > 0) && (
          <div className="mt-0.5 flex flex-wrap justify-center gap-0.5 max-w-[84px]">
            {specialTags.slice(0, 2).map((t, idx) => (
              <span key={idx} className={`px-1 rounded text-[8px] font-black leading-tight ${t.color}`}>
                {t.label}
              </span>
            ))}
            {u.fifoBadges.slice(0, 3).map((b, idx) => (
              <span
                key={`${b.label}-${idx}`}
                className={`px-1 rounded text-[8px] font-bold leading-tight ${
                  b.kind === "cc"
                    ? "bg-purple-600/90 text-white"
                    : b.kind === "debuff"
                      ? "bg-rose-700/90 text-white"
                      : "bg-emerald-700/90 text-white"
                }`}
                title={`${b.label}${b.valueText ? ` (${b.valueText})` : ""} · ${b.turns}턴`}
              >
                {b.label.slice(0, 3)}
                {b.turns > 0 ? b.turns : ""}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="relative rounded-2xl border border-slate-700/80 bg-gradient-to-b from-slate-950 via-[#0d1424] to-slate-950 overflow-hidden shadow-2xl">
      {/* Top In-Game Style HUD */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-950/85 border-b border-slate-800/80 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black">
            TURN {turn}
          </span>
          {queuePhase && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-[11px] font-semibold">
              {queuePhase}
            </span>
          )}
        </div>

        {/* Center Timer & Team Speed Comparison */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-bold text-cyan-300 tabular-nums">
            아군 속공 {allyTeamSpeed}
          </span>
          <div className="px-3 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-xs font-black text-white tabular-nums">
            ⏱ {formatClock(remainingClockSec)}
            <span className="ml-1.5 text-[10px] font-normal text-slate-400">
              ({playheadSec.toFixed(2)}s)
            </span>
          </div>
          <span className="text-[11px] font-bold text-rose-300 tabular-nums">
            적군 속공 {enemyTeamSpeed}
          </span>
        </div>

        {/* Active Action Pill */}
        <div className="flex items-center gap-1.5 max-w-[260px]">
          <span
            className={`px-2 py-0.5 rounded text-[11px] font-bold truncate ${
              actionCue.isAwakening
                ? "bg-amber-500/25 text-amber-200 border border-amber-400/50"
                : actionCue.isSkill
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                  : actionCue.isSurvival
                    ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
                    : "bg-slate-800 text-slate-200 border border-slate-700"
            }`}
            title={actionCue.title}
          >
            {actionCue.title}
          </span>
        </div>
      </div>

      {/* Main 2.5D Battlefield Viewport */}
      <div className="relative min-h-[340px] sm:min-h-[380px] flex items-center justify-center px-2 sm:px-4 py-4 overflow-hidden">
        {/* Background Atmospheric Glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute left-1/4 top-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="absolute right-1/4 top-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-rose-500/10 blur-3xl" />
        </div>

        {/* 2.5D Tilted Arena Floor */}
        <div
          className="absolute inset-x-6 bottom-3 top-14 pointer-events-none flex items-center justify-center"
          style={{ perspective: "950px" }}
        >
          <div
            className="w-full h-full rounded-3xl border border-indigo-400/20 bg-gradient-to-b from-slate-900/50 via-indigo-950/35 to-slate-950/75 shadow-inner"
            style={{
              transform: "rotateX(34deg)",
              transformOrigin: "center bottom",
              backgroundImage:
                "linear-gradient(to right, rgba(99,102,241,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.09) 1px, transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          >
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 rounded-full border border-indigo-400/25" />
          </div>
        </div>

        {/* Left Vertical Turn-Order Rail */}
        <div className="hidden md:flex flex-col gap-1 z-20 mr-3 py-1.5 px-1 rounded-xl bg-slate-950/80 border border-slate-800/80">
          <span className="text-[9px] font-bold text-slate-400 text-center">속공순</span>
          {turnOrderUnits.map((u) => {
            const isActive = actionCue.actorUnitId === u.unitId;
            return (
              <div
                key={`rail-${u.unitId}`}
                onClick={() => onSelectUnit?.(u)}
                title={`${u.name} (속공 ${u.liveStats?.speed ?? "-"})`}
                className={`relative w-7 h-7 rounded-full overflow-hidden border cursor-pointer transition-transform ${
                  u.side === "ally" ? "border-cyan-400" : "border-rose-400"
                } ${isActive ? "scale-115 ring-2 ring-amber-300" : "opacity-80 hover:opacity-100"}`}
              >
                {u.imagePath ? (
                  <img src={u.imagePath} alt={u.name} className="w-full h-full object-cover object-top" />
                ) : (
                  <div className="w-full h-full bg-slate-800 text-[9px] flex items-center justify-center text-white">
                    {u.name[0]}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Symmetric 5v5 Formation Grid */}
        <div className="relative z-10 flex-1 grid grid-cols-2 gap-3 sm:gap-8 items-center max-w-4xl mx-auto">
          {/* Ally Side (Left: Back -> Front) */}
          <div className="flex items-center justify-center gap-2 sm:gap-4">
            {allyBack.length > 0 && (
              <div className="flex flex-col gap-3 items-center">
                {allyBack.map((u) => renderStandee(u, "ally"))}
              </div>
            )}
            {allyFront.length > 0 && (
              <div className="flex flex-col gap-3 items-center translate-y-2">
                {allyFront.map((u) => renderStandee(u, "ally"))}
              </div>
            )}
          </div>

          {/* Enemy Side (Right: Front -> Back) */}
          <div className="flex items-center justify-center gap-2 sm:gap-4">
            {enemyFront.length > 0 && (
              <div className="flex flex-col gap-3 items-center translate-y-2">
                {enemyFront.map((u) => renderStandee(u, "enemy"))}
              </div>
            )}
            {enemyBack.length > 0 && (
              <div className="flex flex-col gap-3 items-center">
                {enemyBack.map((u) => renderStandee(u, "enemy"))}
              </div>
            )}
          </div>
        </div>

        {/* Skill / Awakening Cut-in Banner */}
        {showCutIn && (
          <div
            className={`absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 pointer-events-none flex items-center justify-center px-4`}
          >
            <div
              className={`flex items-center gap-3 px-5 py-2.5 rounded-2xl border-2 backdrop-blur-md shadow-2xl ${
                actionCue.isAwakening
                  ? "bg-gradient-to-r from-amber-950/90 via-amber-900/85 to-amber-950/90 border-amber-300 text-amber-100"
                  : actionCue.actorSide === "ally"
                    ? "bg-gradient-to-r from-cyan-950/90 via-slate-900/90 to-cyan-950/90 border-cyan-400 text-cyan-100"
                    : "bg-gradient-to-r from-rose-950/90 via-slate-900/90 to-rose-950/90 border-rose-400 text-rose-100"
              }`}
            >
              {actorUnit?.imagePath && (
                <img
                  src={actorUnit.imagePath}
                  alt={actorUnit.name}
                  className="w-12 h-12 rounded-xl object-cover object-top border border-white/30"
                />
              )}
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider opacity-85">
                  {actionCue.isAwakening ? "⚡ 각성기 발동" : "⚔️ 스킬 발동"}
                </div>
                <div className="text-sm sm:text-base font-black">
                  {actionCue.actorName} — {actionCue.skillName ?? actionCue.title}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
