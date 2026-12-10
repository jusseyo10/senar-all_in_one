"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Search, ShieldAlert } from "lucide-react";
import HeroIcon, { heroPortraitSrc, useHeroPortraits, cq, ICON_ATTACH, cornerButtonStyle, cornerBadgeStyle } from "@/components/heroes/HeroIcon";
import {
  DAY_REDUCTION,
  getSiegeDay,
  SIEGE_DAY_LABEL,
  SIEGE_DAYS,
  type SiegeDay,
  type SiegeEnemyDef,
  type SiegeRoundDef,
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
  /** 예전 라운드 탭용 (세 라운드를 한 화면에 보이게 바뀌어 지금은 안 씀) */
  selectedRound?: 1 | 2 | 3;
  onSelectRound?: (round: 1 | 2 | 3) => void;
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
  heroes,
  effectGlossary,
}: PveEnemyFormationCardProps) {
  const [inspectEnemy, setInspectEnemyRaw] = useState<SiegeEnemyDef | null>(null);
  const [inspectRound, setInspectRound] = useState<1 | 2 | 3>(1);
  // 스킬 순서 아이콘을 누르면 그 스킬 설명 카드만 (사용자 2026-12-10)
  const [inspectSkill, setInspectSkill] = useState<{ owner: SiegeEnemyDef; name: string } | null>(null);
  const heroPortraits = useHeroPortraits();
  const dayDef = useMemo(() => getSiegeDay(day), [day]);
  const reduction = DAY_REDUCTION[day];

  // 세 라운드를 한 화면에 (사용자 2026-12-10): 영웅 칸을 줄임(74 → 52px)
  const renderEnemySlot = (round: 1 | 2 | 3, u: SiegeEnemyDef | null, key: string, rowLabel: string) => {
    const setInspectEnemy = (e: SiegeEnemyDef) => {
      setInspectRound(round);
      setInspectEnemyRaw(e);
    };
    if (!u) {
      return (
        <div
          key={key}
          className="w-[52px] h-[52px] rounded-lg border border-white/15 bg-black/25 flex flex-col items-center justify-center text-[9px] font-bold text-slate-500 select-none"
        >
          <span>{rowLabel}</span>
        </div>
      );
    }
    const vis = resolveSiegeEnemyVisuals(u, heroes);
    const matched = vis.matchedHeroId ? heroes.find((h) => h.id === vis.matchedHeroId) : undefined;
    const isR3 = round === 3;
    // 편성 판 영웅 칸과 같은 공용 아이콘: 크롭 사진 + 직접 그린 반짝이·배경 + 별 줄 + 레벨(인게임 목록 위치 = 사진 오른쪽 아래) (사용자 2026-12-10)
    // 공성전 적은 초월 정보가 없어 테두리 없는 별 6개
    return (
      // 바깥 칸 = 아이콘 폭 컨테이너 → 보스·쫄 배지·돋보기도 아이콘 크기 비율 (사용자 2026-12-10 09:06Z)
      <div key={key} className="relative group w-[52px]" style={{ containerType: "inline-size" }}>
        <div
          onClick={() => setInspectEnemy(u)}
          className={`relative w-full aspect-square overflow-hidden cursor-pointer transition shadow-md ${
            u.mainBoss ? "ring-2 ring-rose-400 shadow-[0_0_12px_rgba(244,63,94,0.45)]" : "hover:brightness-110"
          }`}
          style={{ borderRadius: "10px 3px 10px 3px" }}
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
              style={cornerBadgeStyle()}
              className={`absolute px-0.5 py-px rounded font-black leading-none text-white ${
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
          className="absolute rounded-full bg-[#17263d] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-300/80 grid place-items-center shadow transition z-10"
          style={cornerButtonStyle()}
        >
          <Search style={{ width: cq(ICON_ATTACH.btnGlyph), height: cq(ICON_ATTACH.btnGlyph) }} />
        </button>
      </div>
    );
  };

  // 밸런스 진형 (전3/후2) 위→아래: 전열 3·2·1, 후열 5·4
  const slotsOf = (r: SiegeRoundDef) => ({
    front: [3, 2, 1].map((n) => r.units.find((u) => u.row === "front" && u.slot === n) ?? null),
    back: [5, 4].map((n) => r.units.find((u) => u.row === "back" && u.slot === n) ?? null),
  });

  /** 라운드 한 칸: 위 가운데 'N라운드' · 배치 · 아래 스킬 예약(랜덤 / 스킬 아이콘 > 순서). 세 칸 크기 같음 */
  const renderRound = (r: SiegeRoundDef) => {
    const rn = r.round;
    const { front, back } = slotsOf(r);
    const speed = r.units.reduce((sum, u) => sum + u.stats.speed, 0);
    return (
      <div key={rn} className="h-full min-w-0 flex flex-col gap-2 rounded-xl bg-black/20 border border-white/10 px-2 pt-2 pb-2.5">
        {/* 위 가운데: N라운드 pill, 약간 아래 편성 판과 같은 속공 pill (사용자 2026-12-10) */}
        <div className="flex flex-col items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">{rn}라운드</span>
          <span
            title="팀 속공 합계"
            className="inline-flex items-center justify-center gap-0.5 h-[26px] w-[64px] pl-0.5 pr-1.5 text-[13px] font-black text-white tabular-nums"
            style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center / 100% 100% no-repeat' }}
          >
            <img src="/sim-ui/Atl_HUD_05_Sprite_27.png" alt="속공" className="w-[19px] h-[19px] object-contain" />
            {speed}
          </span>
        </div>
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-bold text-sky-300">전열</span>
            {front.map((u, i) => renderEnemySlot(rn, u, `r${rn}-front-${i}`, "전열"))}
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="text-[9px] font-bold text-rose-300">후열</span>
            {back.map((u, i) => renderEnemySlot(rn, u, `r${rn}-back-${i}`, "후열"))}
          </div>
        </div>
        <div className="mt-auto pt-1.5 border-t border-white/10 min-h-[44px] flex flex-col items-center gap-1">
          <span className="text-[9px] font-bold text-rose-200">스킬 예약</span>
          {r.skillPriority?.length ? (
            <div className="flex flex-wrap items-center justify-center gap-0.5">
              {r.skillPriority.map((name, idx) => {
                const owner = [...r.units]
                  .sort((a, b) => Number(Boolean(b.mainBoss)) - Number(Boolean(a.mainBoss)))
                  .find((u) => u.skills.some((sk) => sk.name === name));
                const sk = owner?.skills.find((x) => x.name === name);
                const icon = owner && sk ? siegeEnemySkillIcon(day, owner, sk, heroes) : null;
                return (
                  <React.Fragment key={`${name}-${idx}`}>
                    {idx > 0 && <ChevronRight className="w-3 h-3 text-amber-500 shrink-0" strokeWidth={3} />}
                    <button
                      type="button"
                      onClick={() => owner && setInspectSkill({ owner, name })}
                      title={`${idx + 1}순: ${owner?.name ?? ""} · ${name} — 눌러서 스킬 설명`}
                      className="relative w-7 h-7 rounded-md overflow-hidden border-[1.5px] border-amber-400 shadow-[0_0_6px_rgba(251,191,36,.45)] bg-slate-800 hover:scale-110 transition shrink-0 transform-gpu [backface-visibility:hidden]"
                    >
                      {icon ? (
                        <img src={icon} alt={name} decoding="sync" className="w-full h-full object-cover" draggable={false} />
                      ) : (
                        <span className="w-full h-full grid place-items-center text-[7px] font-bold text-white leading-tight">{name.slice(0, 2)}</span>
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <span className="text-[11px] font-bold text-slate-200">랜덤</span>
          )}
        </div>
      </div>
    );
  };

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
        className="rounded-[16px] border-[1.5px] border-[#a5a3c9]/80 shadow-[0_8px_24px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.09)] p-3.5 space-y-3"
        style={{ background: "linear-gradient(180deg,rgba(58,66,100,.96) 0%,rgba(44,51,80,.96) 100%)" }}
      >
        {/* 세 라운드 한 화면: 1라운드 > 2라운드 > 3라운드, 칸 크기 같음 (사용자 2026-12-10) */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-1">
          {dayDef.rounds.map((r, i) => (
            <React.Fragment key={r.round}>
              {i > 0 && (
                <div className="flex items-center">
                  <ChevronRight className="w-4 h-4 text-amber-400" strokeWidth={3} />
                </div>
              )}
              {renderRound(r)}
            </React.Fragment>
          ))}
        </div>

        {/* 남길 것만: CC/처형 면역 · HP 하한 (사용자 2026-12-10) */}
        <div className="rounded-lg bg-black/25 border border-white/10 px-3 py-1.5 flex items-center gap-1.5 text-[11px] text-amber-300/90">
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>3R 전원 CC, 처형 면역 · HP 하한 전열 20% / 후열 25%</span>
        </div>
      </div>

      {/* Magnifying Glass Modal */}
      {inspectSkill && (() => {
        const shown = inspectSkill.owner.mainBoss ? withSiegeBossPassive(day, inspectSkill.owner) : inspectSkill.owner;
        const sk = shown.skills.find((x) => x.name === inspectSkill.name);
        if (!sk) return null;
        return createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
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
        , document.body);
      })()}

      {inspectEnemy && (() => {
        const vis = resolveSiegeEnemyVisuals(inspectEnemy, heroes);
        // 보스는 공성전 패시브(감쇄·광폭화) 줄을 더해서 보여 줌 (사용자 2026-12-10, 엔진 자료는 그대로)
        const shown = inspectEnemy.mainBoss ? withSiegeBossPassive(day, inspectEnemy) : inspectEnemy;
        return (
          <PveEnemyInfoModal
            enemy={shown}
            round={inspectRound}
            dayLabel={SIEGE_DAY_LABEL[day]}
            reduction={inspectEnemy.mainBoss ? reduction.boss : reduction.minion}
            matchedHeroId={vis.matchedHeroId}
            imagePath={vis.imagePath}
            skillIconBySlot={vis.skillIconBySlot}
            skillIconByName={Object.fromEntries(
              shown.skills.map((sk) => [sk.name, siegeEnemySkillIcon(day, shown, sk, heroes)]),
            )}
            effectGlossary={effectGlossary}
            onClose={() => setInspectEnemyRaw(null)}
          />
        );
      })()}
    </div>
  );
}
