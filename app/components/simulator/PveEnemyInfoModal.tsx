"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import HeroIcon, { HERO_ROLE_ICONS, heroPortraitSrc, useHeroPortraits } from "@/components/heroes/HeroIcon";
import SkillCardDisplay, { type GlossaryDictItem, type SkillCompItem } from "@/components/decks/SkillCardDisplay";
import {
  DRAWN_PANEL_STYLE,
  DRAWN_PILL_STYLE,
  DrawnCloseRing,
  DrawnStar,
  drawnBandStyle,
} from "@/components/heroes/HeroInfoDrawn";
import { useUrlFlag } from "@/components/decks/DrawnDecor";
import type { SiegeEnemyDef, SiegeReduction } from "@/lib/simulator/pve/siegeData";

/**
 * 공성전 적군 상세 창 — 영웅 상세 창(HeroInfoModal)과 같은 양식 (사용자 2026-12-10):
 * 잎 모양 판·초상화(인게임 등급 배경)·소속/이름·역할·LV 알약·별, 끝이 둥근 스탯 줄 15개, '스킬' 띠 + 아이콘,
 * 아이콘을 누르면 다른 스킬 설명과 같은 SkillCardDisplay 창. 장비 칸은 없음(공성전 적군은 고정 스탯)
 */
export interface PveEnemyInfoModalProps {
  enemy: SiegeEnemyDef;
  round: number;
  dayLabel: string;
  reduction?: SiegeReduction;
  matchedHeroId: string | null;
  imagePath: string | null;
  skillIconBySlot: Record<string, string | null>;
  skillIconByName: Record<string, string | null>;
  /** 효과 사전 (스킬 설명의 [효과] 풀이). 없으면 풀이 없이 원문만 */
  effectGlossary?: GlossaryDictItem[];
  onClose: () => void;
}

const HI = "/sim-ui/hero-info/";

function splitName(fullName: string): { epithet: string; shortName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return { epithet: "", shortName: fullName };
  return { epithet: parts.slice(0, -1).join(" "), shortName: parts[parts.length - 1] };
}

/**
 * 공성전 원문(첫 줄 이름, [쿨타임] 줄, 대상 머리줄, '- 효과' 줄, 부가효과 상세내용)을 SkillCardDisplay 의 기본 칸(대상별 묶음)으로 바꿈.
 * 영웅 스킬처럼 '대상 머리 → 효과 줄' 모양으로 보이게 (사용자 2026-12-10: 다른 스킬 설명 양식 그대로)
 */
function siegeTextToComponents(text: string): SkillCompItem[] {
  const lines = text.split("\n").map((l) => l.trim());
  const out: SkillCompItem[] = [];
  let target = "대상";
  for (let i = 1; i < lines.length; i++) {
    const l = lines[i];
    if (!l || l.startsWith("[쿨타임]")) continue;
    if (l.startsWith("부가효과 상세내용")) break;
    if (l.startsWith("-")) out.push({ section: "base", target_selector_text: target, source_text: l.replace(/^-\s*/, "") });
    else target = l;
  }
  return out;
}

const SLOT_KIND: Record<SiegeEnemyDef["skills"][number]["slot"], string> = {
  basic: "기본 공격",
  skill1: "액티브",
  skill2: "액티브",
  passive: "패시브",
};

export default function PveEnemyInfoModal({
  enemy,
  round,
  dayLabel,
  reduction,
  matchedHeroId,
  imagePath,
  skillIconBySlot,
  skillIconByName,
  effectGlossary = [],
  onClose,
}: PveEnemyInfoModalProps) {
  const drawnInfo = !useUrlFlag("info", "client");
  const heroPortraits = useHeroPortraits();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const { epithet, shortName } = splitName(enemy.name);
  const isR3 = round === 3;
  const selected = selectedIdx != null ? enemy.skills[selectedIdx] ?? null : null;
  const iconOf = (sk: SiegeEnemyDef["skills"][number]) => skillIconByName[sk.name] ?? skillIconBySlot[sk.slot] ?? null;

  const pct = (v: number | undefined) => `${v ?? 0}%`;
  const leftStats = [
    { icon: "/icons/stat-swords.png", label: "물리 공격력", value: enemy.stats.atk.toLocaleString() },
    { icon: "/icons/stat-shield.png", label: "방어력", value: enemy.stats.def.toLocaleString() },
    { icon: "/icons/stat-heart.png", label: "생명력", value: enemy.stats.hp.toLocaleString() },
    { icon: "/icons/stat-speed.png", label: "속공", value: String(enemy.stats.speed) },
    { icon: "/icons/stat-crit.png", label: "치명타 확률", value: pct(enemy.stats.critRate) },
    { icon: "/icons/stat-critDamage.png", label: "치명타 피해", value: `${enemy.stats.critDamage ?? 150}%` },
    { icon: "/icons/stat-target.png", label: "약점 공격 확률", value: "0%" },
    { icon: "/icons/stat-block.png", label: "막기 확률", value: "0%" },
  ];
  const rightStats = [
    { icon: "/icons/stat-stars.png", label: "효과 적중", value: pct(enemy.stats.effectHit) },
    { icon: "/icons/stat-resist.png", label: "효과 저항", value: "0%" },
    { icon: "/icons/stat-reduce.png", label: "받는 피해 감소", value: "0%" },
    { icon: "/icons/stat-amplify.png", label: "피해 증폭", value: "0%" },
    { icon: "/icons/stat-shred.png", label: "파쇄", value: "0%" },
    { icon: "/icons/stat-resilience.png", label: "탄성", value: "0%" },
    { icon: "/icons/stat-regen.png", label: "재생", value: "0%" },
  ];

  const reductionSummary = reduction
    ? [
        reduction.physicalPct ? `물리 피해 ${reduction.physicalPct}% 감소` : "",
        reduction.magicPct ? `마법 피해 ${reduction.magicPct}% 감소` : "",
        reduction.singlePct ? `1인기 ${reduction.singlePct}% 감소` : "",
        reduction.fivePct ? `5인기 ${reduction.fivePct}% 감소` : "",
        reduction.allPct ? `모든 피해 ${reduction.allPct}% 감소` : "",
      ].filter(Boolean)
    : [];

  const portrait = heroPortraitSrc(heroPortraits, matchedHeroId, imagePath) || imagePath || "";

  return (
    <div
      onClick={() => {
        if (selected) setSelectedIdx(null);
        else onClose();
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (selected) setSelectedIdx(null);
        }}
        className="w-full max-w-[700px] text-white relative shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
        style={
          drawnInfo
            ? DRAWN_PANEL_STYLE
            : {
                borderStyle: "solid",
                borderWidth: 0,
                borderImage: `url("${HI}Atl_UI-PopUP_06_Sprite_86.png") 58 fill / 46px stretch`,
                borderRadius: 46,
              }
        }
      >
        {/* 머리: 초상화 · 소속(별칭 · 요일 라운드) · 이름 · 역할 · LV · 별 */}
        <div className="pl-6 pr-5 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className="relative w-[96px] h-[96px] overflow-hidden shrink-0 shadow-[0_2px_8px_rgba(0,0,0,.6)]"
              style={{ borderRadius: "19px 4px 19px 4px" }}
            >
              {portrait ? (
                <HeroIcon name={shortName} role="" rarityLabel="전설" img={portrait} ingameBg rarityCode={5} className="w-full h-full" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 grid place-items-center text-xl font-black text-amber-200">
                  {shortName.slice(0, 2)}
                </div>
              )}
              {isR3 && (
                <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-rose-600/95 text-[9px] font-black text-white leading-none shadow">
                  {enemy.mainBoss ? "BOSS" : "3R"}
                </span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="text-[15px] font-semibold text-[#d9d2c8] leading-tight truncate">
                {epithet || `${round}라운드 적군`}
                <span className="ml-1.5 text-[12px] text-[#a9a196]">· {dayLabel} {round}R</span>
              </div>
              <div className="text-[25px] font-extrabold tracking-tight text-white leading-tight truncate">{shortName}</div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {HERO_ROLE_ICONS[enemy.role] && (
                  <img src={HERO_ROLE_ICONS[enemy.role]} alt={enemy.role} title={enemy.role} className="w-[24px] h-[24px] shrink-0" />
                )}
                <span
                  className="inline-flex items-center px-3.5 h-[27px] text-[15px] font-extrabold leading-none tabular-nums text-white"
                  style={
                    drawnInfo
                      ? DRAWN_PILL_STYLE
                      : { borderStyle: "solid", borderWidth: 0, borderImage: `url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") 23 fill / 13px stretch` }
                  }
                >
                  LV.{enemy.level}
                </span>
                <span className="flex items-center ml-0.5">
                  {Array.from({ length: 6 }, (_, i) =>
                    drawnInfo ? (
                      <DrawnStar key={i} kind={1} awakened={false} size={22} style={{ marginLeft: i > 0 ? -7 : 0, flexShrink: 0 }} />
                    ) : (
                      <img key={i} src={`${HI}Atl_Symbol_Star_M01.png`} alt="" className={`w-[22px] h-[22px] shrink-0 ${i > 0 ? "-ml-[7px]" : ""}`} />
                    ),
                  )}
                </span>
                {isR3 && (
                  <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/40 text-[11px] font-bold text-rose-200">
                    HP 하한 {enemy.mainBoss ? "20%" : "25%"} · CC/처형 면역
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            title="닫기"
            className="relative w-[46px] h-[46px] grid place-items-center shrink-0 hover:brightness-125 transition"
          >
            {drawnInfo ? (
              <DrawnCloseRing className="absolute inset-0 w-full h-full" />
            ) : (
              <img src={`${HI}Atl_HeroInfoMain_01_Sprite_27.png`} alt="" className="absolute inset-0 w-full h-full" />
            )}
            <X className="relative w-5 h-5 text-[#efe1aa]" strokeWidth={3} />
          </button>
        </div>

        {/* 스탯 15줄 (영웅 상세와 같은 끝이 둥근 검정 줄 + 아이콘) */}
        <div className="px-5 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-x-3">
          {[leftStats, rightStats].map((col, ci) => (
            <div key={ci} className="space-y-[4px]">
              {col.map((st) => (
                <div key={st.label} className="flex items-center justify-between gap-2 pl-2.5 pr-3.5 h-[31px] rounded-full bg-[#1a1918]">
                  <span className="flex items-center gap-2 text-[15px] font-bold text-[#efe9e1] truncate">
                    <img src={st.icon} alt="" className="w-[22px] h-[22px] object-contain shrink-0" />
                    <span className="truncate">{st.label}</span>
                  </span>
                  <span className="text-[16px] font-bold text-white tabular-nums shrink-0">{st.value}</span>
                </div>
              ))}
              {ci === 1 && reductionSummary.length > 0 && (
                <div className="px-3.5 py-1.5 rounded-[14px] bg-[#1a1918] border border-indigo-400/35">
                  <div className="text-[11px] font-bold text-indigo-300">공성전 감쇄</div>
                  <div className="text-[12px] font-semibold text-indigo-100 leading-snug">{reductionSummary.join(" · ")}</div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 스킬 띠 + 아이콘 (영웅 상세와 같은 모양) */}
        <div className="px-5 pb-6 pt-1">
          <div className="rounded-[10px] bg-black/25 relative flex flex-col overflow-hidden">
            <div
              className="h-[34px] grid place-items-center text-[16px] font-bold text-[#f3ede5]"
              style={
                drawnInfo
                  ? drawnBandStyle()
                  : {
                      borderStyle: "solid",
                      borderWidth: 0,
                      borderImage: `url("${HI}Atl_UI-Kit_01_Sprite_236.png") 30 62 fill / 17px 34px stretch`,
                      backgroundColor: "rgba(140,134,128,.55)",
                    }
              }
            >
              스킬
            </div>
            <div className="px-2 py-5 flex items-center justify-center gap-[7px]">
              {enemy.skills.map((sk, idx) => {
                const icon = iconOf(sk);
                const isSel = selectedIdx === idx;
                return (
                  <button
                    key={`${sk.slot}-${sk.name}-${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedIdx((prev) => (prev === idx ? null : idx));
                    }}
                    title={`${sk.name} — 클릭하여 상세 정보 보기`}
                    className={`relative w-[56px] h-[56px] rounded-[7px] cursor-pointer transition hover:scale-105 shrink-0 ${
                      isSel ? "ring-2 ring-amber-300 scale-105 shadow-lg" : ""
                    }`}
                  >
                    <span className="absolute inset-0 rounded-[7px] overflow-hidden border border-[#5a534c] bg-[#2a2520]">
                      {icon ? (
                        <img src={icon} alt={sk.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="w-full h-full grid place-items-center text-[10px] font-bold text-slate-200 p-0.5 text-center">
                          {sk.name.slice(0, 4)}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 스킬 설명 = 다른 스킬 설명과 같은 SkillCardDisplay (영웅 상세 창의 스킬 팝업과 같은 자리·모양) */}
        {selected && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-1/2 -translate-x-1/2 bottom-[150px] z-50 w-[720px] max-w-[94vw]"
          >
            <SiegeSkillCard
              enemyKey={enemy.key}
              skill={selected}
              iconPath={iconOf(selected)}
              effectGlossary={effectGlossary}
              onClose={() => setSelectedIdx(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** 공성전 적군 스킬 설명 카드 하나 (SkillCardDisplay + 닫기). 상세 창 안 팝업·스킬 순서 아이콘 팝업에서 같이 씀 */
export function SiegeSkillCard({
  enemyKey,
  skill,
  iconPath,
  effectGlossary = [],
  onClose,
}: {
  enemyKey: string;
  skill: SiegeEnemyDef["skills"][number];
  iconPath: string | null;
  effectGlossary?: GlossaryDictItem[];
  onClose: () => void;
}) {
  return (
    <div className="max-h-[415px] overflow-y-auto rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] border-2 border-[#c7bdb1] bg-[#f8f9fb] text-slate-900">
      <button
        type="button"
        onClick={onClose}
        title="닫기"
        className="sticky top-2 float-right mr-2 z-10 w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 text-white grid place-items-center"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      <div className="p-2">
        <SkillCardDisplay
          skill={{
            id: `siege-${enemyKey}-${skill.slot}-${skill.name}`,
            slot: skill.slot,
            kind: SLOT_KIND[skill.slot],
            name: skill.name,
            cooldown_seconds: skill.cooldown ?? null,
            awakening_gauge_cost: null,
            icon_path: iconPath,
            raw_excerpt: skill.text,
            review_status: "parsed",
          }}
          components={siegeTextToComponents(skill.text)}
          effectGlossary={effectGlossary}
          transcendence={0}
          isEditing={false}
          onToggleEdit={() => {}}
          hideEditButton
        />
      </div>
    </div>
  );
}
