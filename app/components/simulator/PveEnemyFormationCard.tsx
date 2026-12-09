"use client";

import React, { useMemo, useState } from "react";
import { Search, ShieldAlert } from "lucide-react";
import { HERO_ROLE_ICONS, HeroPortraitImg } from "@/components/heroes/HeroIcon";
import {
  DAY_REDUCTION,
  getSiegeDay,
  SIEGE_DAY_LABEL,
  SIEGE_DAYS,
  type SiegeDay,
  type SiegeEnemyDef,
} from "@/lib/simulator/pve/siegeData";
import { resolveSiegeEnemyVisuals } from "@/lib/simulator/pve/siege";
import PveEnemyInfoModal from "./PveEnemyInfoModal";

interface HeroVisualRef {
  id: string;
  name: string;
  image_path?: string | null;
  skills?: ReadonlyArray<{ name: string; slot: string; icon_path?: string | null }>;
}

export interface PveEnemyFormationCardProps {
  day: SiegeDay;
  onChangeDay: (day: SiegeDay) => void;
  selectedRound: 1 | 2 | 3;
  onSelectRound: (round: 1 | 2 | 3) => void;
  heroes: ReadonlyArray<HeroVisualRef>;
}

const DAY_SHORT: Record<SiegeDay, string> = {
  mon: "월·루디",
  tue: "화·아일린",
  wed: "수·레이첼",
  thu: "목·델론즈",
  fri: "금·제이브",
  sat: "토·스파이크",
  sun: "일·크리스",
};

export default function PveEnemyFormationCard({
  day,
  onChangeDay,
  selectedRound,
  onSelectRound,
  heroes,
}: PveEnemyFormationCardProps) {
  const [inspectEnemy, setInspectEnemy] = useState<SiegeEnemyDef | null>(null);
  const dayDef = useMemo(() => getSiegeDay(day), [day]);
  const roundDef = useMemo(
    () => dayDef.rounds.find((r) => r.round === selectedRound) ?? dayDef.rounds[0],
    [dayDef, selectedRound],
  );
  const totalSpeed = useMemo(
    () => roundDef.units.reduce((s, u) => s + u.stats.speed, 0),
    [roundDef],
  );
  const reduction = DAY_REDUCTION[day];

  const frontUnits = roundDef.units.filter((u) => u.row === "front").sort((a, b) => a.slot - b.slot);
  const backUnits = roundDef.units.filter((u) => u.row === "back").sort((a, b) => a.slot - b.slot);

  const renderEnemySlot = (u: SiegeEnemyDef | null, key: string, rowLabel: string) => {
    if (!u) {
      return (
        <div
          key={key}
          className="w-[74px] h-[74px] rounded-xl border border-white/15 bg-black/25 flex flex-col items-center justify-center text-[10px] font-bold text-slate-500 select-none"
        >
          <span>{rowLabel}</span>
        </div>
      );
    }
    const vis = resolveSiegeEnemyVisuals(u, heroes);
    const roleIcon = HERO_ROLE_ICONS[u.role];
    const shortName = u.name.trim().split(/\s+/).pop() ?? u.name;
    const isR3 = selectedRound === 3;
    return (
      <div
        key={key}
        onClick={() => setInspectEnemy(u)}
        className={`relative w-[74px] h-[74px] rounded-xl overflow-hidden border-2 cursor-pointer group transition shadow-md ${
          u.mainBoss
            ? "border-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.45)]"
            : "border-amber-300/70 hover:border-amber-200"
        } bg-slate-900`}
        title={`${u.name} (LV.${u.level}) — 클릭하여 스탯/스킬 확인`}
      >
        {vis.matchedHeroId || vis.imagePath ? (
          <HeroPortraitImg
            heroId={vis.matchedHeroId}
            fallback={vis.imagePath}
            alt={u.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            draggable={false}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-rose-950 to-slate-900 flex items-center justify-center text-sm font-black text-amber-200">
            {shortName.slice(0, 2)}
          </div>
        )}

        {/* Role icon top-left */}
        {roleIcon && (
          <img
            src={roleIcon}
            alt={u.role}
            className="absolute top-1 left-1 w-4 h-4 object-contain drop-shadow"
          />
        )}

        {/* Boss badge top-right */}
        {isR3 && (
          <span
            className={`absolute top-1 right-1 px-1 py-0.5 rounded text-[8px] font-black leading-none text-white ${
              u.mainBoss ? "bg-rose-600/95" : "bg-amber-600/90"
            }`}
          >
            {u.mainBoss ? "보스" : "쫄"}
          </span>
        )}

        {/* Bottom gradient + short name & Lv */}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-1 pt-2 pb-0.5">
          <div className="text-[10px] font-black text-white leading-tight truncate pr-4">
            {shortName}
          </div>
          <div className="text-[8px] font-bold text-amber-200/90 leading-none">
            Lv.{u.level}
          </div>
        </div>

        {/* Bottom-right magnifying glass icon */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInspectEnemy(u);
          }}
          aria-label={`${u.name} 상세 보기`}
          className="absolute bottom-1 right-1 w-5 h-5 rounded-full bg-slate-900/90 border border-amber-300/80 text-amber-200 hover:bg-amber-400 hover:text-slate-950 flex items-center justify-center shadow transition cursor-pointer"
        >
          <Search className="w-3 h-3" />
        </button>
      </div>
    );
  };

  // Arrange mirrored enemy formation: Left column = Front row (faces ally), Right column = Back row
  const frontSlots: Array<SiegeEnemyDef | null> =
    selectedRound === 3
      ? [null, frontUnits[0] ?? null, null]
      : [frontUnits[0] ?? null, frontUnits[1] ?? null, frontUnits[2] ?? null];
  const backSlots: Array<SiegeEnemyDef | null> =
    selectedRound === 3
      ? [backUnits[0] ?? null, backUnits[1] ?? null]
      : [null, null];

  return (
    <div className="space-y-3">
      {/* Day Selector */}
      <div className="flex flex-wrap gap-1.5">
        {SIEGE_DAYS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onChangeDay(d)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
              day === d
                ? "bg-rose-600 text-white border-rose-400 shadow-xs"
                : "bg-black/30 text-slate-200 border-white/15 hover:bg-white/10"
            }`}
          >
            {DAY_SHORT[d]}
          </button>
        ))}
      </div>

      {/* Main Formation Card (Read-Only, No Pet, No Gear) */}
      <div className="rounded-2xl bg-[#141827]/85 border border-rose-400/35 p-3.5 space-y-3 shadow-lg">
        {/* Round Tabs + Total Speed */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg border border-white/10">
            {([1, 2, 3] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onSelectRound(r)}
                className={`px-3 py-1 rounded-md text-xs font-extrabold transition cursor-pointer ${
                  selectedRound === r
                    ? "bg-amber-400 text-slate-950 shadow-xs"
                    : "text-slate-300 hover:text-white hover:bg-white/10"
                }`}
              >
                {r}라운드
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/50 border border-amber-300/35 text-xs font-extrabold text-amber-200 tabular-nums">
            <span>속공</span>
            <span className="text-white">{totalSpeed}</span>
          </div>
        </div>

        {/* Mirrored 5-Slot Grid (Front on Left facing ally, Back on Right) */}
        <div className="flex items-center justify-center gap-5 py-2 px-3 rounded-xl bg-black/30 border border-white/8">
          <div className="flex flex-col items-center gap-2">
            <span className="text-[10px] font-bold text-sky-300">전열</span>
            <div className="flex flex-col gap-2">
              {frontSlots.map((u, i) => renderEnemySlot(u, `front-${i}`, "전열"))}
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="text-[10px] font-bold text-rose-300">후열</span>
            <div className="flex flex-col gap-2">
              {backSlots.map((u, i) => renderEnemySlot(u, `back-${i}`, "후열"))}
            </div>
          </div>
        </div>

        {/* Round Info Summary */}
        <div className="rounded-lg bg-black/35 border border-white/10 px-3 py-2 space-y-1 text-[11px] text-slate-200">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200">{SIEGE_DAY_LABEL[day]} · {selectedRound}R</span>
            <span className="text-[10px] text-slate-400">돋보기 클릭 → 스탯·스킬 확인</span>
          </div>
          {roundDef.skillPriority?.length ? (
            <div className="text-rose-200 font-semibold">
              스킬 순서: {roundDef.skillPriority.join(" → ")}
            </div>
          ) : (
            <div className="text-slate-300">스킬 AI: 사용 가능한 스킬 중 랜덤</div>
          )}
          {selectedRound === 3 && (
            <div className="flex items-center gap-1.5 text-[10px] text-amber-300/90">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>3R 전원 보스 · CC/처형 면역 · 전열 HP 하한 20% / 후열 25% · 30턴 광폭화</span>
            </div>
          )}
        </div>
      </div>

      {/* Magnifying Glass Modal */}
      {inspectEnemy && (() => {
        const vis = resolveSiegeEnemyVisuals(inspectEnemy, heroes);
        return (
          <PveEnemyInfoModal
            enemy={inspectEnemy}
            round={selectedRound}
            dayLabel={SIEGE_DAY_LABEL[day]}
            reduction={inspectEnemy.mainBoss ? reduction.boss : reduction.minion}
            matchedHeroId={vis.matchedHeroId}
            imagePath={vis.imagePath}
            skillIconBySlot={vis.skillIconBySlot}
            skillIconByName={vis.skillIconByName}
            onClose={() => setInspectEnemy(null)}
          />
        );
      })()}
    </div>
  );
}
