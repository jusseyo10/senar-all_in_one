"use client";

import React, { useState } from "react";
import { Check, PawPrint, RotateCcw, X } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#f4f3ef] rounded-2xl shadow-2xl border border-[#d6cfc0] w-full max-w-3xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-3.5 bg-gradient-to-r from-[#eceae3] via-[#f8f7f3] to-[#eceae3] border-b border-[#dad4c6] flex items-center justify-between">
          <div className="w-6" />
          <h3 className="text-base font-black text-slate-900 tracking-wide">✦ 진형 ✦</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-black/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
          {/* Left 2x2 Formation Cards */}
          <div className="md:col-span-6 grid grid-cols-2 gap-3">
            {list.map((f) => {
              const isSel = picked.id === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPicked(f)}
                  className={`relative rounded-xl border-2 overflow-hidden text-left transition flex flex-col justify-between ${
                    isSel
                      ? "border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.35)] bg-gradient-to-b from-[#d8c9a9] to-[#bfa982]"
                      : "border-slate-300 bg-gradient-to-b from-[#c7c5be] to-[#9b9992] hover:border-slate-400"
                  }`}
                >
                  {isSel && (
                    <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded bg-slate-900 text-amber-300 grid place-items-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                  <div className="h-24 flex items-center justify-center gap-3 px-2 pt-3">
                    {/* Back (Red) */}
                    <div className="flex flex-col items-center gap-1">
                      {Array.from({ length: f.back }).map((_, i) => (
                        <span
                          key={`b-${i}`}
                          className="w-3.5 h-3.5 rotate-45 rounded-[2px] bg-rose-500 border border-white/80 shadow"
                        />
                      ))}
                    </div>
                    {/* Front (Blue) */}
                    <div className="flex flex-col items-center gap-1">
                      {Array.from({ length: f.front }).map((_, i) => (
                        <span
                          key={`f-${i}`}
                          className="w-3.5 h-3.5 rotate-45 rounded-[2px] bg-sky-500 border border-white/80 shadow"
                        />
                      ))}
                    </div>
                  </div>
                  <div className="bg-[#23252c] text-white text-center py-1.5 text-xs font-extrabold">
                    {f.name} Lv.40
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail Panel */}
          <div className="md:col-span-6 rounded-xl border border-[#cfc8b8] bg-[#faf9f5] flex flex-col overflow-hidden">
            <div className="bg-[#3a3c42] text-white text-center py-2 text-sm font-black">
              {picked.name}
            </div>
            <div className="bg-[#d7c69c] text-center py-1.5">
              <span className="px-3 py-0.5 rounded bg-[#4b4335] text-amber-100 text-xs font-black">
                Lv.40
              </span>
            </div>
            <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-2 bg-[#eceae3] rounded-full px-3 py-1.5">
                <div className="flex items-center gap-2 bg-[#23252c] text-white rounded-full px-3 py-0.5 text-xs font-bold">
                  <span>후방</span>
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: picked.back }).map((_, i) => (
                      <span key={i} className="w-2 h-2 rotate-45 bg-rose-400 inline-block" />
                    ))}
                  </span>
                </div>
                <span className="text-xs font-black text-slate-900">{picked.backEffect}</span>
              </div>

              <div className="flex items-center justify-between gap-2 bg-[#eceae3] rounded-full px-3 py-1.5">
                <div className="flex items-center gap-2 bg-[#23252c] text-white rounded-full px-3 py-0.5 text-xs font-bold">
                  <span>전방</span>
                  <span className="flex items-center gap-0.5">
                    {Array.from({ length: picked.front }).map((_, i) => (
                      <span key={i} className="w-2 h-2 rotate-45 bg-sky-400 inline-block" />
                    ))}
                  </span>
                </div>
                <span className="text-xs font-black text-slate-900">{picked.frontEffect}</span>
              </div>

              <div className="text-center text-xs font-bold text-[#7c6642] pt-3">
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
            className="px-10 py-2.5 rounded-full bg-[#23252c] hover:bg-[#111318] border-2 border-[#b9a06a] text-white text-sm font-black shadow-lg"
          >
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

  const slotted = team.slots
    .map((sl) => ({ sl, hero: heroMap.get(sl.heroId) || null }))
    .filter((x) => x.hero !== null) as Array<{
    sl: GuideTeamConfig["slots"][number];
    hero: HeroListItem;
  }>;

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

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#f4f3ef] rounded-2xl shadow-2xl border border-[#d6cfc0] w-full max-w-4xl overflow-hidden"
      >
        <div className="px-6 py-3.5 bg-gradient-to-r from-[#eceae3] via-[#f8f7f3] to-[#eceae3] border-b border-[#dad4c6] flex items-center justify-between">
          <div className="text-xs font-extrabold text-slate-600">{team.teamLabel}</div>
          <h3 className="text-base font-black text-slate-900">✦ 스킬 사전 예약 ✦</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:bg-black/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">
              스킬 아이콘을 클릭해 1~3순 스킬을 예약하세요. (현재 {team.reservedSkills.length} / 3)
            </span>
            <button
              type="button"
              onClick={() => onChangeReserved([])}
              className="px-3 py-1 rounded-full bg-[#2c2f36] hover:bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> 초기화
            </button>
          </div>

          {/* Horizontal In-Game Hero + Skills Strip */}
          <div className="rounded-2xl bg-[#dad8d1] border border-[#c4c0b5] p-5 flex flex-wrap items-center justify-center gap-5">
            {slotted.length === 0 && (
              <div className="text-xs font-bold text-slate-500 py-8">
                먼저 팀에 영웅을 배치해 주세요.
              </div>
            )}
            {slotted.map(({ sl, hero }) => {
              const targetForm = hero.forms?.find((f) => f.form === sl.form) || hero.forms?.[0];
              // In-game vertical order (top -> bottom): 각성기 -> 스킬2(위) -> 스킬1(아래)
              // i.e., bottom -> top is 스킬1 -> 스킬2 -> 각성기!
              const skillOrderRank = (sk: { slot: string; kind: string }) => {
                if (sk.kind.includes("각성") || sk.slot.includes("awak")) return 0;
                if (sk.slot.includes("skill2") || sk.slot.endsWith("2")) return 1;
                return 2;
              };
              const fSkills = (hero.skills || [])
                .filter(
                  (sk) =>
                    (!targetForm || sk.form_id === targetForm.id) &&
                    (sk.kind.includes("액티브") || sk.kind.includes("각성"))
                )
                .sort((a, b) => skillOrderRank(a) - skillOrderRank(b));
              return (
                <div key={`${sl.slot}-${hero.id}`} className="flex items-center gap-2">
                  {/* Circular Hero Portrait */}
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-16 h-16 rounded-full border-2 border-[#b9a06a] overflow-hidden bg-slate-800 shadow">
                      {hero.image_path ? (
                        <img
                          src={hero.image_path}
                          alt={hero.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-xs font-bold text-white">
                          {hero.name.slice(0, 2)}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] font-black text-slate-800">{hero.name}</span>
                  </div>

                  {/* Vertical Skill Icons */}
                  <div className="flex flex-col gap-1.5">
                    {fSkills.map((sk) => {
                      const orderIdx = team.reservedSkills.findIndex(
                        (r) => r.skillId === sk.id && r.heroId === hero.id
                      );
                      const isReserved = orderIdx !== -1;
                      return (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => toggleSkill(hero, sk)}
                          title={`${sk.name} (${sk.kind})`}
                          className={`relative w-12 h-12 rounded-xl border-2 overflow-hidden transition ${
                            isReserved
                              ? "border-amber-400 ring-2 ring-amber-300/80 scale-105"
                              : sk.kind.includes("각성")
                              ? "border-purple-400 hover:scale-105"
                              : "border-slate-500 hover:border-amber-300"
                          }`}
                        >
                          {sk.icon_path ? (
                            <img
                              src={sk.icon_path}
                              alt={sk.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-slate-800 text-[9px] font-bold text-white p-1 flex items-center justify-center text-center">
                              {sk.name.slice(0, 4)}
                            </div>
                          )}
                          {isReserved && (
                            <span className="absolute inset-x-0 bottom-0 bg-[#1a2234]/95 text-amber-200 text-[10px] font-black py-0.5 text-center border-t border-amber-400/70">
                              예약 {orderIdx + 1}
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
        </div>

        <div className="pb-5 flex justify-center">
          <button
            type="button"
            onClick={onClose}
            className="px-10 py-2 rounded-full bg-[#23252c] hover:bg-slate-900 border-2 border-[#b9a06a] text-white text-sm font-black"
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
