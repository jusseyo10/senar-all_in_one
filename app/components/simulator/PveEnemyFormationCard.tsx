"use client";

import React, { useMemo, useState } from "react";
import { ChevronRight, Search, ShieldAlert } from "lucide-react";
import HeroIcon, { heroPortraitSrc, useHeroPortraits } from "@/components/heroes/HeroIcon";
import {
  DAY_REDUCTION,
  getSiegeDay,
  SIEGE_DAY_LABEL,
  SIEGE_DAYS,
  type SiegeDay,
  type SiegeEnemyDef,
  withSiegeBossPassive,
} from "@/lib/simulator/pve/siegeData";
import { resolveSiegeEnemyVisuals } from "@/lib/simulator/pve/siege";
import { siegeEnemySkillIcon } from "@/lib/simulator/pve/siege";
import PveEnemyInfoModal, { SiegeSkillCard } from "./PveEnemyInfoModal";
import type { GlossaryDictItem } from "@/components/decks/SkillCardDisplay";

interface HeroVisualRef {
  id: string;
  name: string;
  image_path?: string | null;
  rarity_label?: string | null;
  rarity_code?: number | null;
  skills?: ReadonlyArray<{ name: string; slot: string; icon_path?: string | null }>;
}

export interface PveEnemyFormationCardProps {
  day: SiegeDay;
  onChangeDay: (day: SiegeDay) => void;
  selectedRound: 1 | 2 | 3;
  onSelectRound: (round: 1 | 2 | 3) => void;
  heroes: ReadonlyArray<HeroVisualRef>;
  /** 효과 사전 (상세 창 스킬 설명의 효과 풀이) */
  effectGlossary?: GlossaryDictItem[];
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
  effectGlossary,
}: PveEnemyFormationCardProps) {
  const [inspectEnemy, setInspectEnemy] = useState<SiegeEnemyDef | null>(null);
  // 스킬 순서 아이콘을 누르면 그 스킬 설명 카드만 (사용자 2026-12-10)
  const [inspectSkill, setInspectSkill] = useState<{ owner: SiegeEnemyDef; name: string } | null>(null);
  const heroPortraits = useHeroPortraits();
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
    const matched = vis.matchedHeroId ? heroes.find((h) => h.id === vis.matchedHeroId) : undefined;
    const isR3 = selectedRound === 3;
    // 편성 판 영웅 칸과 같은 공용 아이콘: 크롭 사진 + 직접 그린 반짝이·배경 + 별 줄 + 레벨(인게임 목록 위치 = 사진 오른쪽 아래) (사용자 2026-12-10)
    // 공성전 적은 초월 정보가 없어 테두리 없는 별 6개
    return (
      <div key={key} className="relative group">
        <div
          onClick={() => setInspectEnemy(u)}
          className={`relative w-[74px] h-[74px] overflow-hidden cursor-pointer transition shadow-md ${
            u.mainBoss ? "ring-2 ring-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.45)]" : "hover:brightness-110"
          }`}
          style={{ borderRadius: "13px 3px 13px 3px" }}
          title={`${u.name} (LV.${u.level}) — 클릭하여 스탯/스킬 확인`}
        >
          <HeroIcon
            name={u.name}
            role={u.role}
            rarityLabel={matched?.rarity_label ?? ""}
            rarityCode={matched?.rarity_code ?? undefined}
            img={heroPortraitSrc(heroPortraits, vis.matchedHeroId, vis.imagePath)}
            bg
            stars={0}
            level={u.level}
            roleIcon
            square={false}
            small
            className="w-full h-full"
          />
          {/* 보스 표시 = 왼쪽 위 */}
          {isR3 && (
            <span
              className={`absolute top-1 left-1 px-1 py-0.5 rounded text-[8px] font-black leading-none text-white ${
                u.mainBoss ? "bg-rose-600/95" : "bg-amber-600/90"
              }`}
            >
              {u.mainBoss ? "보스" : "쫄"}
            </span>
          )}
        </div>
        {/* 돋보기 = 편성 판 영웅 칸처럼 오른쪽 위 모서리 */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setInspectEnemy(u);
          }}
          aria-label={`${u.name} 상세 보기`}
          className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#17263d] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-300/80 grid place-items-center shadow transition z-10"
        >
          <Search className="w-[15px] h-[15px]" />
        </button>
      </div>
    );
  };

  // Arrange mirrored 밸런스 진형 (전3/후2) by exact slot numbers top-to-bottom:
  // Front: [3 (top), 2 (center), 1 (bottom)], Back: [5 (top), 4 (bottom)]
  const frontSlots: Array<SiegeEnemyDef | null> = [3, 2, 1].map(
    (s) => frontUnits.find((u) => u.slot === s) ?? null,
  );
  const backSlots: Array<SiegeEnemyDef | null> = [5, 4].map(
    (s) => backUnits.find((u) => u.slot === s) ?? null,
  );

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
      {/* 판 배경·테두리 = 아군·적군 편성 판(InGameTeamCard ingameFrame, 선택 안 된 상태)과 같게 (사용자 2026-12-10) */}
      <div
        className="rounded-[16px] border-[1.5px] border-[#a5a3c9]/80 shadow-[0_6px_20px_rgba(0,0,0,.35)] p-3.5 space-y-3"
        style={{ background: "linear-gradient(180deg,rgba(74,78,108,.55) 0%,rgba(40,43,64,.68) 100%)", backdropFilter: "blur(2px)" }}
      >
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
        <div className="flex items-center justify-center gap-5 py-2 px-3 rounded-xl bg-black/20 border border-white/10">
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
        <div className="rounded-lg bg-black/25 border border-white/10 px-3 py-2 space-y-1 text-[11px] text-slate-200">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200">{SIEGE_DAY_LABEL[day]} · {selectedRound}R</span>
            <span className="text-[10px] text-slate-400">돋보기 클릭 → 스탯·스킬 확인</span>
          </div>
          {roundDef.skillPriority?.length ? (
            // 스킬 순서 = 공성전 적군 전용 스킬 아이콘 → 화살표 (아군 예약 스킬 순서 줄과 같은 모양, 사용자 2026-12-10). 누르면 그 적군 정보 창
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-rose-200 font-semibold mr-0.5">스킬 순서</span>
              {roundDef.skillPriority.map((name, idx) => {
                const owner = [...roundDef.units]
                  .sort((a, b) => Number(Boolean(b.mainBoss)) - Number(Boolean(a.mainBoss)))
                  .find((u) => u.skills.some((sk) => sk.name === name));
                const sk = owner?.skills.find((x) => x.name === name);
                const icon = owner && sk ? siegeEnemySkillIcon(day, owner, sk, heroes) : null;
                return (
                  <React.Fragment key={`${name}-${idx}`}>
                    {idx > 0 && <ChevronRight className="w-4 h-4 text-amber-500 shrink-0" strokeWidth={3} />}
                    <button
                      type="button"
                      onClick={() => owner && setInspectSkill({ owner, name })}
                      title={`${idx + 1}순: ${owner?.name ?? ""} · ${name} — 눌러서 스킬 설명`}
                      className="relative w-10 h-10 rounded-lg overflow-hidden border-2 border-amber-400 shadow-[0_0_8px_rgba(251,191,36,.45)] bg-slate-800 hover:scale-105 transition shrink-0"
                    >
                      {icon ? (
                        <img src={icon} alt={name} className="w-full h-full object-cover" draggable={false} />
                      ) : (
                        <span className="w-full h-full grid place-items-center text-[9px] font-bold text-white p-0.5 text-center leading-tight">
                          {name.slice(0, 4)}
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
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
      {inspectSkill && (() => {
        const shown = inspectSkill.owner.mainBoss ? withSiegeBossPassive(day, inspectSkill.owner) : inspectSkill.owner;
        const sk = shown.skills.find((x) => x.name === inspectSkill.name);
        if (!sk) return null;
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-3"
            onClick={() => setInspectSkill(null)}
          >
            <div className="w-[720px] max-w-[94vw]" onClick={(e) => e.stopPropagation()}>
              <SiegeSkillCard
                enemyKey={shown.key}
                skill={sk}
                iconPath={siegeEnemySkillIcon(day, shown, sk, heroes)}
                effectGlossary={effectGlossary}
                onClose={() => setInspectSkill(null)}
              />
            </div>
          </div>
        );
      })()}

      {inspectEnemy && (() => {
        const vis = resolveSiegeEnemyVisuals(inspectEnemy, heroes);
        // 보스는 공성전 패시브(감쇄·광폭화) 줄을 더해서 보여 줌 (사용자 2026-12-10, 엔진 자료는 그대로)
        const shown = inspectEnemy.mainBoss ? withSiegeBossPassive(day, inspectEnemy) : inspectEnemy;
        return (
          <PveEnemyInfoModal
            enemy={shown}
            round={selectedRound}
            dayLabel={SIEGE_DAY_LABEL[day]}
            reduction={inspectEnemy.mainBoss ? reduction.boss : reduction.minion}
            matchedHeroId={vis.matchedHeroId}
            imagePath={vis.imagePath}
            skillIconBySlot={vis.skillIconBySlot}
            skillIconByName={Object.fromEntries(
              shown.skills.map((sk) => [sk.name, siegeEnemySkillIcon(day, shown, sk, heroes)]),
            )}
            effectGlossary={effectGlossary}
            onClose={() => setInspectEnemy(null)}
          />
        );
      })()}
    </div>
  );
}
