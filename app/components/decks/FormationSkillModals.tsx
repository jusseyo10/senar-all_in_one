"use client";

import React, { useState } from "react";
import { Check, PawPrint, RotateCcw, X } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import FormationIcon from "@/components/decks/FormationIcon";
import { useHeroPortraits } from "@/components/heroes/HeroIcon";
import { PetItem, PetPotentialSlot } from "@/lib/growth";
import {
  FORMATION_INFOS_5,
  FormationInfo,
  GuideSkillStep,
  GuideTeamConfig,
} from "@/lib/guideCatalog";

/* ============================================================================
 * 1. In-Game Formation Picker Modal (Lv.40 — Always 5-Slot Formations incl. GW)
 * ============================================================================ */
export function FormationModal({
  currentFormation,
  onSelect,
  onClose,
}: {
  currentFormation: string;
  teamSize?: 3 | 5;
  onSelect: (formationLabel: string) => void;
  onClose: () => void;
}) {
  const list = FORMATION_INFOS_5;
  const initial = list.find((f) => f.label === currentFormation) || list[0];
  const [picked, setPicked] = useState<FormationInfo>(initial);

  // "모든 공격력(%) +18%" → ["모든 공격력(%)", "18%"] (인게임은 항목·수치를 따로 표시)
  const splitEffect = (t: string): [string, string] => {
    const m = t.match(/^(.*?)\s*\+?\s*(-?\d+(?:\.\d+)?%)\s*$/);
    return m ? [m[1], m[2]] : [t, ""];
  };
  const sparkles = (n: number, kind: "back" | "front") => (
    <span className="flex items-center -space-x-0.5">
      {Array.from({ length: n }).map((_, i) => (
        <img
          key={i}
          src={kind === "back" ? "/sim-ui/Atl_TeamDeck_01_Sprite_Deck_S_05.png" : "/sim-ui/Atl_TeamDeck_01_Sprite_Deck_S_06.png"}
          alt=""
          className="w-[15px] h-[15px]"
        />
      ))}
    </span>
  );
  const statRow = (kind: "back" | "front", count: number, effect: string) => {
    const [label, value] = splitEffect(effect);
    return (
      <div className="relative flex items-center h-9">
        {/* 뒤 연회색 줄 = Atl_UI-PopUP_06_Sprite_63 (흰 그라데이션, 회색으로 눌러 씀) */}
        <img
          src="/sim-ui/Atl_UI-PopUP_06_Sprite_63.png"
          alt=""
          className="absolute inset-y-0 left-8 right-0 h-full pointer-events-none"
          style={{ width: "calc(100% - 2rem)", filter: "brightness(.9) sepia(.15)" }}
        />
        {/* 후방/전방 알약 = Atl_UI-Kit_01_Sprite_164 */}
        <div
          className="relative z-10 flex items-center gap-3 h-9 pl-5 pr-4 min-w-[150px]"
          style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center / 100% 100% no-repeat' }}
        >
          <span className={`text-[15px] font-black ${kind === "back" ? "text-[#ff6b7d]" : "text-[#6f95ff]"}`}>
            {kind === "back" ? "후방" : "전방"}
          </span>
          <span className="ml-auto">{sparkles(count, kind)}</span>
        </div>
        <span className="relative flex-1 text-center text-[14px] font-bold text-slate-800">{label}</span>
        <span className="relative w-20 text-[15px] font-black text-slate-900">{value}</span>
      </div>
    );
  };
  // ◇○○✦ 장식 = Atl_UI-PopUP_06_Sprite_9 (반대쪽은 좌우 뒤집기)
  const ornament = (flip?: boolean, className = "h-[20px]") => (
    <img
      src="/sim-ui/Atl_UI-PopUP_06_Sprite_9.png"
      alt=""
      className={`${className} w-auto pointer-events-none`}
      style={flip ? undefined : { transform: "scaleX(-1)" }}
    />
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl overflow-hidden rounded-xl shadow-2xl border-y-2 border-[#e9e6df]"
        style={{
          background:
            "linear-gradient(115deg,#f7f6f3 0%,#e7e5e0 22%,#f6f5f2 38%,#e2e0da 55%,#f4f3f0 72%,#e6e4de 100%)",
        }}
      >
        {/* Title (◆ = 드라이브 Atl_UI-PopUP_06_Sprite_3, 물음표는 뺌 — 사용자 2026-12-09) */}
        <img
          src="/sim-ui/Atl_UI-PopUP_06_Sprite_3.png"
          alt=""
          className="absolute left-1/2 -translate-x-1/2 -top-1 w-9 h-9 pointer-events-none"
        />
        <div className="relative pt-7 pb-3 flex items-center justify-center gap-6">
          {ornament(true)}
          <h3 className="text-lg font-black text-slate-900 tracking-wide">진형</h3>
          {ornament()}
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-1 rounded-lg text-slate-500 hover:bg-black/10"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-[#9d988c] to-transparent" />

        {/* Body */}
        <div className="px-8 pt-5 pb-4 grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          {/* Left 2x2 Formation Cards (진형 그림 = Atl_TeamDeck_01_Sprite_Deck_01~04) */}
          <div className="md:col-span-6 grid grid-cols-2 gap-3">
            {list.map((f) => {
              const isSel = picked.id === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPicked(f)}
                  className="relative text-left transition hover:brightness-105"
                >
                  <div
                    className="relative overflow-hidden flex flex-col"
                    style={{
                      borderRadius: "14px 4px 14px 4px",
                      background: isSel
                        ? "linear-gradient(180deg,#e9d8ae 0%,#cfb27a 55%,#b48d4f 100%)"
                        : "linear-gradient(180deg,#d5d3cd 0%,#b5b3ad 55%,#8f8d88 100%)",
                      boxShadow: "inset 0 0 0 1px rgba(255,255,255,.35), 0 1px 3px rgba(0,0,0,.3)",
                    }}
                  >
                    <div className="h-[104px] flex items-center justify-center px-2 pt-2">
                      <FormationIcon formation={f.label} variant="large" className="h-full" />
                    </div>
                    <div className="bg-gradient-to-b from-[#2c2e33] to-[#17181c] text-white text-center py-1.5 text-[13px] font-extrabold">
                      {f.name} Lv.40
                    </div>
                  </div>
                  {/* 선택 금빛 테두리 = Atl_TeamDeck_01_Sprite_27 (9분할) */}
                  {isSel && (
                    <div
                      aria-hidden="true"
                      className="absolute -inset-[5px] pointer-events-none"
                      style={{
                        borderStyle: "solid",
                        borderWidth: 14,
                        borderImage: 'url("/sim-ui/Atl_TeamDeck_01_Sprite_27.png") 40 / 14px / 0 stretch',
                      }}
                    />
                  )}
                  {/* 체크 = Atl_TeamDeck_02_Sprite_21 */}
                  {isSel && (
                    <img
                      src="/sim-ui/Atl_TeamDeck_02_Sprite_21.png"
                      alt="선택됨"
                      className="absolute top-1 left-1.5 w-7 h-7 z-10"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Detail Panel (판 = Atl_UI-PopUP_06_Sprite_34, 흰 판+얇은 금테 9분할) */}
          <div
            className="md:col-span-6 flex flex-col overflow-hidden"
            style={{
              borderStyle: "solid",
              borderWidth: 10,
              borderImage: 'url("/sim-ui/Atl_UI-PopUP_06_Sprite_34.png") 22 fill / 10px / 0 stretch',
            }}
          >
            {/* 머리 띠 = Atl_UI-PopUP_06_Sprite_6 (어둡게) + 양옆 Sprite_9 */}
            <div className="relative -mx-[6px] -mt-[6px] h-11 flex items-center justify-center">
              <img
                src="/sim-ui/Atl_UI-PopUP_06_Sprite_6.png"
                alt=""
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={{ filter: "brightness(.38) contrast(1.15)" }}
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-70">{ornament(true, "h-[16px]")}</span>
              <span className="relative text-white text-[17px] font-black">{picked.name}</span>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 opacity-70">{ornament(false, "h-[16px]")}</span>
            </div>
            {/* Lv 띠 = Item_GradeBG00 체크 무늬를 베이지로 물들여 반복 + 가운데 Sprite_72 원 장식 + Lv 알약 TeamDeck_02_Sprite_20 */}
            <div
              className="relative -mx-[6px] h-12 flex items-center justify-center overflow-hidden"
              style={{ background: 'url("/sim-ui/formation-lv-band-tile.png") center / auto 100% repeat-x' }}
            >
              <img
                src="/sim-ui/Atl_UI-PopUP_06_Sprite_72.png"
                alt=""
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[86px] h-[86px] opacity-70 pointer-events-none"
              />
              <span
                className="relative flex items-center justify-center h-[30px] min-w-[72px] px-3 text-[#f2ead6] text-[15px] font-black"
                style={{ background: 'url("/sim-ui/Atl_TeamDeck_02_Sprite_20.png") center / 100% 100% no-repeat' }}
              >
                Lv.40
              </span>
            </div>
            <div className="px-3 pt-5 pb-3 space-y-2.5 flex-1 flex flex-col">
              {statRow("back", picked.back, picked.backEffect)}
              {statRow("front", picked.front, picked.frontEffect)}
              {/* ◆ 구분선 = 가는 선 + Atl_UI-PopUP_06_Sprite_7 (검정 ✦) */}
              <div className="flex items-center gap-2 pt-3">
                <span className="flex-1 h-px bg-gradient-to-r from-transparent to-[#a9a294]" />
                <img src="/sim-ui/Atl_UI-PopUP_06_Sprite_7.png" alt="" className="w-[13px] h-[13px] opacity-60" />
                <span className="flex-1 h-px bg-gradient-to-l from-transparent to-[#a9a294]" />
              </div>
              <div className="flex-1 flex items-center justify-center text-[15px] font-bold text-[#4a3f33] py-2">
                최고 레벨 달성!
              </div>
            </div>
          </div>
        </div>

        {/* Footer Select Button */}
        <div className="pb-5 flex justify-center">
          <button
            type="button"
            onClick={() => {
              onSelect(picked.label);
              onClose();
            }}
            className="relative w-64 h-[56px] flex items-center justify-center gap-2 hover:brightness-125 text-white text-base font-black"
            style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_193.png") center / 100% 100% no-repeat' }}
          >
            {/* 선택 버튼 = Atl_UI-Kit_01_Sprite_193 + 왼쪽 Atl_UI-Kit_01_Sprite_93 */}
            <img src="/sim-ui/Atl_UI-Kit_01_Sprite_93.png" alt="" className="w-7 h-7" />
            선택
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. In-Game Skill Pre-Reservation Modal (Up to 3 Skills)
 * ============================================================================ */
/** 선택된(예약된) 스킬 아이콘 테두리를 도는 금빛 반짝임 (사용자 2026-12-09) */
export function GoldSpinBorder({
  active,
  awakening = false,
  children,
  className,
  radius = 6,
}: {
  active: boolean;
  /** 각성기 = 보라 테두리, 상대적으로 굵게 (인게임) */
  awakening?: boolean;
  children: React.ReactNode;
  className?: string;
  radius?: number;
}) {
  // 인게임 스킬 칸: 바깥 얇은 밝은 테두리 + 안쪽 어두운 선. 선택 = 차분한 연금색 (사용자 2026-12-09)
  const pad = active ? 3 : awakening ? 2 : 1; // 사용자 07:52Z: 전부 얇게, 08:38Z: 선택 금빛 회전만 약간 굵게
  const frame = active
    ? "linear-gradient(160deg,#f6ecc8 0%,#dcc690 45%,#c9b07a 100%)"
    : awakening
      ? "linear-gradient(160deg,#c6a2ff 0%,#9a63ee 55%,#7b45d6 100%)"
      : "linear-gradient(160deg,#f2f0eb 0%,#d9d6cf 100%)";
  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{
        borderRadius: radius,
        padding: pad,
        background: frame,
        boxShadow: active
          ? "0 0 0 0.5px rgba(120,100,60,.5), 0 0 6px rgba(235,215,160,.6)"
          : "0 0 0 0.5px rgba(70,64,56,.35), 0 1px 2px rgba(0,0,0,.2)",
      }}
    >
      {active && (
        <div
          aria-hidden="true"
          className="absolute pointer-events-none"
          style={{
            inset: "-60%",
            background:
              "conic-gradient(from 0deg, transparent 0deg, transparent 210deg, rgba(255,250,230,.0) 230deg, #fffaf0 268deg, #efe0b4 290deg, transparent 330deg)",
            animation: "skill-gold-spin 2.4s linear infinite",
          }}
        />
      )}
      <div
        className="relative w-full h-full overflow-hidden"
        style={{ borderRadius: Math.max(0, radius - 1) }}
      >
        {children}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{ borderRadius: Math.max(0, radius - 2), boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,.5)" }}
        />
      </div>
      <style>{`@keyframes skill-gold-spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );
}

/** 인게임 화면 순서(위→아래): 각성기 → 2스킬 → 1스킬 */
export function reserveSkillRank(sk: { slot: string; kind: string }) {
  if (sk.kind.includes("각성") || sk.slot.includes("awak")) return 0;
  if (sk.slot.includes("skill2") || sk.slot.endsWith("2")) return 1;
  return 2;
}

export function SkillReserveModal({
  team,
  heroes,
  onChangeReserved,
  onClose,
}: {
  team: GuideTeamConfig;
  heroes: HeroListItem[];
  onChangeReserved: (next: GuideSkillStep[]) => void;
  onClose: () => void;
}) {
  const heroMap = new Map<string, HeroListItem>();
  heroes.forEach((h) => heroMap.set(h.id, h));
  const portraits = useHeroPortraits();

  // 인게임처럼 칸 순서대로, 빈 칸은 빈 원으로
  const cells = team.slots.map((sl) => ({ sl, hero: heroMap.get(sl.heroId) || null }));

  function toggleSkill(
    hero: HeroListItem,
    sk: { id: string; name: string; icon_path: string | null }
  ) {
    const existingIdx = team.reservedSkills.findIndex(
      (r) => r.skillId === sk.id && r.heroId === hero.id
    );
    if (existingIdx !== -1) {
      const next = team.reservedSkills
        .filter((_, i) => i !== existingIdx)
        .map((r, i) => ({ ...r, step: i + 1 }));
      onChangeReserved(next);
      return;
    }
    if (team.reservedSkills.length >= 3) return;
    onChangeReserved([
      ...team.reservedSkills,
      {
        step: team.reservedSkills.length + 1,
        heroId: hero.id,
        skillId: sk.id,
        skillName: sk.name,
        iconPath: sk.icon_path,
        note: "",
      },
    ]);
  }

  const ornament = (
    <span className="text-[#b9b3a6] text-xs tracking-[0.2em] select-none">✧ ○○</span>
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-6xl overflow-hidden rounded-xl shadow-2xl border-y-2 border-[#e9e6df]"
        style={{
          background:
            "linear-gradient(115deg,#f7f6f3 0%,#e7e5e0 22%,#f6f5f2 38%,#e2e0da 55%,#f4f3f0 72%,#e6e4de 100%)",
        }}
      >
        {/* Title (◆ 장식 = 드라이브 Atl_UI-PopUP_06_Sprite_3) */}
        <img
          src="/sim-ui/Atl_UI-PopUP_06_Sprite_3.png"
          alt=""
          className="absolute left-1/2 -translate-x-1/2 -top-1 w-9 h-9 pointer-events-none"
        />
        <div className="relative pt-7 pb-3 flex items-center justify-center gap-6">
          {ornament}
          <h3 className="text-lg font-black text-slate-900 tracking-wide">스킬 사전 예약</h3>
          <span className="text-[#b9b3a6] text-xs tracking-[0.2em] select-none">○○ ✧</span>
          <div className="absolute left-0 top-3.5 text-[11px] font-extrabold text-slate-500 pl-5 truncate max-w-[220px]">
            {team.teamLabel}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-1 rounded-lg text-slate-500 hover:bg-black/10"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-[#9d988c] to-transparent" />

        <div className="px-8 pt-4 pb-3 space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onChangeReserved([])}
              className="h-9 pl-3 pr-5 text-white text-sm font-black inline-flex items-center gap-2 hover:brightness-125 transition"
              style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center/100% 100% no-repeat' }}
            >
              <img src="/sim-ui/Atl_UI-Kit_01_Sprite_69.png" alt="" className="w-5 h-5" /> 초기화
            </button>
          </div>

          {/* Hero + Skills Strip */}
          <div className="rounded-md bg-[#d6d4cd]/90 px-6 py-6 flex flex-wrap items-center justify-center gap-x-7 gap-y-6">
            {cells.map(({ sl, hero }) => {
              const targetForm = hero ? hero.forms?.find((f) => f.form === sl.form) || hero.forms?.[0] : undefined;
              const fSkills = hero
                ? (hero.skills || [])
                    .filter(
                      (sk) =>
                        (!targetForm || sk.form_id === targetForm.id) &&
                        (sk.kind.includes("액티브") || sk.kind.includes("각성"))
                    )
                    .sort((a, b) => reserveSkillRank(a) - reserveSkillRank(b))
                : [];
              const img = hero
                ? (targetForm && portraits?.form[targetForm.id]) ||
                  portraits?.hero[hero.id] ||
                  targetForm?.image_path ||
                  hero.image_path ||
                  ""
                : "";
              return (
                <div key={sl.slot} className="flex items-center">
                  {/* Circular Portrait with gold ring */}
                  <div className="relative w-[92px] h-[92px] shrink-0" title={hero?.name}>
                    {/* 금색 원호 = 드라이브 Atl_UI-PopUP_04_Sprite_1 */}
                    <img
                      src="/sim-ui/Atl_UI-PopUP_04_Sprite_1.png"
                      alt=""
                      className="absolute -inset-[12px] w-[calc(100%+24px)] h-[calc(100%+24px)] max-w-none pointer-events-none"
                    />
                    {/* 왼쪽 아래 점 달린 원호 = Atl_TeamDeck_01_Sprite_13, 오른쪽 아래 선+점 = 01_Sprite_11·_14 (인게임 빈 칸 장식) */}
                    <img
                      src="/sim-ui/Atl_TeamDeck_01_Sprite_13.png"
                      alt=""
                      className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none opacity-80"
                    />
                    <img
                      src="/sim-ui/Atl_TeamDeck_01_Sprite_11.png"
                      alt=""
                      className="absolute -right-[22px] bottom-[2px] w-[40px] h-auto rotate-[40deg] pointer-events-none opacity-80"
                    />
                    <img
                      src="/sim-ui/Atl_TeamDeck_01_Sprite_14.png"
                      alt=""
                      className="absolute right-[-30px] -bottom-[14px] w-[56px] h-auto rotate-[40deg] pointer-events-none opacity-70"
                    />
                    <div
                      className={`absolute inset-0 rounded-full overflow-hidden border-[3px] ${
                        hero ? "border-[#f3ead6] bg-gradient-to-b from-[#e9e6e0] to-[#bdb9b0]" : "border-[#e7e4dd] bg-gradient-to-b from-[#ecebe7] via-[#c4c3bf] to-[#8f8e8b]"
                      } shadow-[inset_0_2px_6px_rgba(0,0,0,.25)]`}
                    >
                      {hero && img && (
                        <img src={img} alt={hero.name} className="w-full h-full object-cover" draggable={false} />
                      )}
                    </div>
                  </div>

                  {/* Vertical Skill Icons */}
                  <div className="flex flex-col gap-1 -ml-2 relative z-10">
                    {hero
                      ? fSkills.map((sk) => {
                          const orderIdx = team.reservedSkills.findIndex(
                            (r) => r.skillId === sk.id && r.heroId === hero.id
                          );
                          const isReserved = orderIdx !== -1;
                          const isAw = sk.kind.includes("각성");
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              onClick={() => toggleSkill(hero, sk)}
                              title={`${sk.name} (${sk.kind}) — 클릭: 예약/취소`}
                              className="relative block"
                            >
                              <GoldSpinBorder
                                active={isReserved}
                                awakening={isAw}
                                className="w-[48px] h-[48px]"
                                radius={6}
                              >
                                {sk.icon_path ? (
                                  <img src={sk.icon_path} alt={sk.name} className="w-full h-full object-cover" draggable={false} />
                                ) : (
                                  <div className="w-full h-full bg-slate-800 text-[9px] font-bold text-white p-1 flex items-center justify-center text-center">
                                    {sk.name.slice(0, 4)}
                                  </div>
                                )}
                              </GoldSpinBorder>
                              {isReserved && (
                                <span className="absolute left-1/2 -translate-x-1/2 -bottom-1.5 px-2 rounded-full bg-[#1d2a44] border border-[#7d95c4] text-white text-[10px] font-black whitespace-nowrap shadow z-10">
                                  예약 {orderIdx + 1}
                                </span>
                              )}
                            </button>
                          );
                        })
                      : [0, 1].map((k) => (
                          // 빈 스킬 칸: Atl_UI-PopUP_06_Sprite_57(반투명 회색 칸) 을 어두운 회색 판 위에 (인게임 캡처 색)
                          <span
                            key={k}
                            className="block w-[48px] h-[48px] rounded-[7px] shadow-[0_0_0_2px_rgba(255,255,255,.45),inset_0_1px_3px_rgba(0,0,0,.35)]"
                            style={{ background: 'url("/sim-ui/Atl_UI-PopUP_06_Sprite_57.png") center / 100% 100% no-repeat, #6f6e6b' }}
                          />
                        ))}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-center text-sm font-bold text-slate-700 pt-1">
            스킬 아이콘을 눌러 1~3순으로 예약하세요. 다시 누르면 취소돼요. (현재 {team.reservedSkills.length} / 3)
          </p>
        </div>

        <div className="pb-5 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="px-12 py-2 rounded-full bg-[#23252c] hover:bg-slate-900 border-2 border-[#b9a06a] text-white text-sm font-black"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. In-Game Hero Filter Modal
 * ============================================================================ */
export interface HeroRosterFilter {
  form: "모두" | "각성" | "6성";
  rarity: string;
  role: string;
}

export function HeroFilterModal({
  filter,
  onChange,
  onClose,
}: {
  filter: HeroRosterFilter;
  onChange: (next: HeroRosterFilter) => void;
  onClose: () => void;
}) {
  const formOpts: HeroRosterFilter["form"][] = ["모두", "각성", "6성"];
  const rarityOpts = ["모두", "구세나", "전설 스페셜", "전설", "희귀"];
  const roleOpts = ["모두", "공격형", "마법형", "방어형", "지원형", "만능형"];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#f4f3ef] rounded-2xl shadow-2xl border border-[#d6cfc0] w-full max-w-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-[#eceae3] border-b border-[#dad4c6] flex items-center justify-between">
          <button
            type="button"
            onClick={() => onChange({ form: "모두", rarity: "모두", role: "모두" })}
            className="px-3 py-1 rounded-full bg-[#2c2f36] text-white text-xs font-bold inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" /> 초기화
          </button>
          <h3 className="text-base font-black text-slate-900">영웅 필터</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-black/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <div className="text-center text-xs font-extrabold text-white bg-[#9b9890] rounded-lg py-1">
              성급 / 각성
            </div>
            <div className="grid grid-cols-3 gap-2">
              {formOpts.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChange({ ...filter, form: opt })}
                  className={`py-2 rounded-lg text-xs font-extrabold border transition ${
                    filter.form === opt
                      ? "bg-[#2c2a27] text-amber-200 border-amber-400"
                      : "bg-[#e3e1da] text-slate-700 border-transparent hover:bg-[#d7d4cb]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-center text-xs font-extrabold text-white bg-[#9b9890] rounded-lg py-1">
              등급
            </div>
            <div className="grid grid-cols-3 gap-2">
              {rarityOpts.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChange({ ...filter, rarity: opt })}
                  className={`py-2 rounded-lg text-xs font-extrabold border transition ${
                    filter.rarity === opt
                      ? "bg-[#2c2a27] text-amber-200 border-amber-400"
                      : "bg-[#e3e1da] text-slate-700 border-transparent hover:bg-[#d7d4cb]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-center text-xs font-extrabold text-white bg-[#9b9890] rounded-lg py-1">
              역할
            </div>
            <div className="grid grid-cols-3 gap-2">
              {roleOpts.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => onChange({ ...filter, role: opt })}
                  className={`py-2 rounded-lg text-xs font-extrabold border transition ${
                    filter.role === opt
                      ? "bg-[#2c2a27] text-amber-200 border-amber-400"
                      : "bg-[#e3e1da] text-slate-700 border-transparent hover:bg-[#d7d4cb]"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pb-5 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="px-10 py-2 rounded-full bg-[#23252c] hover:bg-slate-900 border-2 border-[#b9a06a] text-white text-sm font-black"
          >
            적용
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. Pet Detail Settings Modal (0~3 Skill Enhancement + 4 Potential Slots)
 * ============================================================================ */
export function PetDetailModal({
  pet,
  skillLevel,
  potentials,
  onChangeSkillLevel,
  onChangePotentials,
  onClose,
}: {
  pet: PetItem;
  skillLevel: 0 | 1 | 2 | 3;
  potentials: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot];
  onChangeSkillLevel: (lv: 0 | 1 | 2 | 3) => void;
  onChangePotentials: (
    next: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot]
  ) => void;
  onClose: () => void;
}) {
  const valueChoices = pet.rarity === "전설" ? [7, 9, 11, 13, 15, 18] : [3, 4, 5, 6, 8, 10];
  const maxVal = valueChoices[valueChoices.length - 1];
  const lvMap = pet.skill_levels || {};
  const curText = lvMap[String(skillLevel)]?.text || pet.cheer_text;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 bg-[#17263d] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl border overflow-hidden grid place-items-center shrink-0 ${
                pet.rarity === "전설"
                  ? "bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 border-amber-300"
                  : pet.rarity === "희귀"
                  ? "bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-800 border-purple-300"
                  : "bg-gradient-to-b from-emerald-400 via-emerald-600 to-green-800 border-emerald-300"
              }`}
            >
              {pet.image_path ? (
                <img src={pet.image_path} alt={pet.name} className="w-full h-full object-contain p-0.5" />
              ) : (
                <PawPrint className="w-5 h-5 text-white" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-bold text-[#efcf8d]">
                {pet.rarity} 6성 +5 · 공 +{pet.attack_bonus} / 방 +{pet.defense_bonus} / 생 +
                {pet.hp_bonus.toLocaleString()}
              </span>
              <h3 className="text-base font-black">{pet.name} 세부 설정</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Skill Enhancement 0~3 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800">펫 스킬 강화 (기본 3강)</span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                {([0, 1, 2, 3] as const).map((lv) => {
                  const hasLv = Boolean(lvMap[String(lv)]) || lv === 0;
                  return (
                    <button
                      key={lv}
                      type="button"
                      disabled={!hasLv}
                      onClick={() => onChangeSkillLevel(lv)}
                      className={`px-3 py-1 rounded-md text-xs font-extrabold transition ${
                        skillLevel === lv
                          ? "bg-[#17263d] text-[#efcf8d]"
                          : hasLv
                          ? "text-slate-600 hover:text-slate-900"
                          : "text-slate-300 cursor-not-allowed"
                      }`}
                    >
                      {lv}강
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200 text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              <div className="text-[10px] font-extrabold text-blue-700 mb-0.5">
                [{pet.cheer_target}] 펫의 응원 ({skillLevel}강)
              </div>
              {curText}
            </div>
          </div>

          {/* 4 Pet Potential Slots */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-800">
                펫 잠재능력 4슬롯 ({pet.rarity === "전설" ? "별의 결정 7~18%" : "별의 조각 3~10%"})
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangePotentials([
                      { statKey: "attack_pct", value: maxVal },
                      { statKey: "attack_pct", value: maxVal },
                      { statKey: "attack_pct", value: maxVal },
                      { statKey: "attack_pct", value: maxVal },
                    ])
                  }
                  className="px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold"
                >
                  올공 {maxVal}%×4
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangePotentials([
                      { statKey: "", value: 0 },
                      { statKey: "", value: 0 },
                      { statKey: "", value: 0 },
                      { statKey: "", value: 0 },
                    ])
                  }
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold"
                >
                  초기화
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {([0, 1, 2, 3] as const).map((idx) => {
                const sl = potentials[idx] || { statKey: "", value: 0 };
                return (
                  <div
                    key={idx}
                    className="flex gap-1.5 p-2 rounded-lg border border-slate-200 bg-slate-50"
                  >
                    <select
                      value={sl.statKey}
                      onChange={(e) => {
                        const sk = e.target.value as PetPotentialSlot["statKey"];
                        const next = [...potentials] as typeof potentials;
                        next[idx] = {
                          statKey: sk,
                          value: sk ? (sl.value && valueChoices.includes(sl.value) ? sl.value : maxVal) : 0,
                        };
                        onChangePotentials(next);
                      }}
                      className="flex-1 min-w-0 px-1.5 py-1 rounded border border-slate-200 text-xs bg-white font-semibold"
                    >
                      <option value="">슬롯 {idx + 1} (미설정)</option>
                      <option value="attack_pct">모든 공격력(%)</option>
                      <option value="defense_pct">방어력(%)</option>
                      <option value="hp_pct">생명력(%)</option>
                    </select>
                    <select
                      disabled={!sl.statKey}
                      value={sl.value || valueChoices[0]}
                      onChange={(e) => {
                        const next = [...potentials] as typeof potentials;
                        next[idx] = { ...sl, value: Number(e.target.value) };
                        onChangePotentials(next);
                      }}
                      className="w-20 px-2 py-1 rounded border border-slate-200 text-xs font-extrabold bg-white disabled:opacity-40 shrink-0"
                    >
                      {valueChoices.map((v) => (
                        <option key={v} value={v}>
                          +{v}%
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-[#17263d] hover:bg-[#243b5e] text-white text-xs font-extrabold"
          >
            적용 완료
          </button>
        </div>
      </div>
    </div>
  );
}
