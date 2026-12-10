"use client";

import React, { useState } from "react";
import { Shield, Sparkles, Star, Swords, X } from "lucide-react";
import { HERO_ROLE_ICONS, HeroPortraitImg } from "@/components/heroes/HeroIcon";
import type { SiegeEnemyDef, SiegeReduction } from "@/lib/simulator/pve/siegeData";

export interface PveEnemyInfoModalProps {
  enemy: SiegeEnemyDef;
  round: number;
  dayLabel: string;
  reduction?: SiegeReduction;
  matchedHeroId: string | null;
  imagePath: string | null;
  skillIconBySlot: Record<string, string | null>;
  skillIconByName: Record<string, string | null>;
  onClose: () => void;
}

function splitName(fullName: string): { epithet: string; shortName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length <= 1) return { epithet: "", shortName: fullName };
  return {
    epithet: parts.slice(0, -1).join(" "),
    shortName: parts[parts.length - 1],
  };
}

export default function PveEnemyInfoModal({
  enemy,
  round,
  dayLabel,
  reduction,
  matchedHeroId,
  imagePath,
  skillIconBySlot,
  skillIconByName,
  onClose,
}: PveEnemyInfoModalProps) {
  const [selectedSkillIdx, setSelectedSkillIdx] = useState<number>(0);
  const { epithet, shortName } = splitName(enemy.name);
  const roleIcon = HERO_ROLE_ICONS[enemy.role];
  const isR3 = round === 3;
  const activeSkill = enemy.skills[selectedSkillIdx] ?? enemy.skills[0] ?? null;

  const leftStats: Array<{ label: string; value: string }> = [
    { label: "물리 공격력", value: enemy.stats.atk.toLocaleString() },
    { label: "방어력", value: enemy.stats.def.toLocaleString() },
    { label: "생명력", value: enemy.stats.hp.toLocaleString() },
    { label: "속공", value: String(enemy.stats.speed) },
    { label: "치명타 확률", value: `${enemy.stats.critRate ?? 0}%` },
    { label: "치명타 피해", value: `${enemy.stats.critDamage ?? 150}%` },
    { label: "약점 공격 확률", value: "0%" },
    { label: "막기 확률", value: "0%" },
  ];

  const rightStats: Array<{ label: string; value: string }> = [
    { label: "효과 적중", value: `${enemy.stats.effectHit ?? 0}%` },
    { label: "효과 저항", value: "0%" },
    { label: "받는 피해 감소", value: "0%" },
    { label: "피해 증폭", value: "0%" },
    { label: "파쇄", value: "0%" },
    { label: "탄성", value: "0%" },
    { label: "재생", value: "0%" },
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[560px] rounded-2xl bg-[#221f1c] border border-amber-200/20 text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header — matches in-game boss info card */}
        <div className="relative px-5 pt-5 pb-4 bg-gradient-to-b from-[#2e2923] to-[#221f1c] border-b border-white/10">
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-4">
            {/* Square cropped portrait */}
            <div className="relative w-20 h-20 rounded-xl overflow-hidden border-2 border-amber-400/70 bg-slate-900 shrink-0 shadow-lg">
              {matchedHeroId || imagePath ? (
                <HeroPortraitImg
                  heroId={matchedHeroId}
                  fallback={imagePath}
                  alt={enemy.name}
                  className="w-full h-full object-cover"
                  draggable={false}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-xl font-black text-amber-200">
                  {shortName.slice(0, 2)}
                </div>
              )}
              {isR3 && (
                <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-rose-600/95 text-[9px] font-black text-white leading-none shadow">
                  BOSS
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-200/80 font-semibold">
                <span>{epithet || `${round}라운드 적군`}</span>
                <span className="text-white/30">·</span>
                <span className="text-slate-400">{dayLabel} {round}R</span>
              </div>
              <div className="text-2xl font-black tracking-tight text-white leading-tight">
                {shortName}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {roleIcon && (
                  <img src={roleIcon} alt={enemy.role} className="w-5 h-5 object-contain" />
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-black/80 border border-white/15 text-xs font-extrabold text-white tracking-wide">
                  LV.{enemy.level}
                </span>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-amber-400 text-amber-300" />
                  ))}
                </div>
                {isR3 && (
                  <span className="px-2 py-0.5 rounded bg-rose-950/90 border border-rose-500/40 text-[10px] font-bold text-rose-200">
                    HP 하한 {enemy.mainBoss ? "20%" : "25%"} · CC/처형 면역
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 2-Column Stats Grid (No Gear / No Pet) */}
        <div className="px-5 py-4 grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
          <div className="space-y-1.5">
            {leftStats.map((st) => (
              <div
                key={st.label}
                className="flex items-center justify-between px-2.5 py-1 rounded-md bg-black/35 border border-white/5"
              >
                <span className="text-xs font-semibold text-slate-300">{st.label}</span>
                <span className="text-xs font-extrabold tabular-nums text-white">{st.value}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {rightStats.map((st) => (
              <div
                key={st.label}
                className="flex items-center justify-between px-2.5 py-1 rounded-md bg-black/35 border border-white/5"
              >
                <span className="text-xs font-semibold text-slate-300">{st.label}</span>
                <span className="text-xs font-extrabold tabular-nums text-white">{st.value}</span>
              </div>
            ))}
            {reductionSummary.length > 0 && (
              <div className="px-2.5 py-1.5 rounded-md bg-indigo-950/50 border border-indigo-400/30">
                <div className="text-[10px] font-bold text-indigo-300">공성전 감쇄</div>
                <div className="text-[11px] font-semibold text-indigo-100 leading-snug mt-0.5">
                  {reductionSummary.join(" · ")}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Skills Bar Section */}
        <div className="px-5 pb-5 space-y-3">
          <div className="flex items-center justify-center py-1.5 rounded-lg bg-[#38332e] border border-white/10 text-xs font-extrabold text-amber-100 tracking-wider">
            스킬
          </div>

          <div className="flex items-center justify-center gap-3">
            {enemy.skills.map((sk, idx) => {
              const icon = skillIconByName[sk.name] ?? skillIconBySlot[sk.slot] ?? null;
              const isSelected = idx === selectedSkillIdx;
              const slotBadge =
                sk.slot === "basic" ? "평" : sk.slot === "passive" ? "P" : sk.slot === "skill1" ? "1" : "2";
              return (
                <button
                  key={`${sk.slot}-${sk.name}-${idx}`}
                  type="button"
                  onClick={() => setSelectedSkillIdx(idx)}
                  className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 transition cursor-pointer flex items-center justify-center bg-slate-900 ${
                    isSelected
                      ? "border-amber-400 ring-2 ring-amber-400/50 scale-105 shadow-lg"
                      : "border-white/20 hover:border-amber-300/70 opacity-85 hover:opacity-100"
                  }`}
                  title={sk.name}
                >
                  {icon ? (
                    <img src={icon} alt={sk.name} className="w-full h-full object-cover" draggable={false} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-amber-200">
                      {sk.slot === "passive" ? (
                        <Shield className="w-5 h-5" />
                      ) : sk.slot === "basic" ? (
                        <Swords className="w-5 h-5" />
                      ) : (
                        <Sparkles className="w-5 h-5" />
                      )}
                    </div>
                  )}
                  <span
                    className={`absolute top-0.5 right-0.5 px-1 rounded text-[9px] font-black leading-tight ${
                      sk.slot === "passive"
                        ? "bg-rose-700/90 text-white"
                        : sk.slot === "basic"
                          ? "bg-slate-800/90 text-slate-200"
                          : "bg-indigo-600/95 text-white"
                    }`}
                  >
                    {slotBadge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Skill Detail Box */}
          {activeSkill && (
            <div className="rounded-xl bg-[#171513] border border-white/12 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-amber-200">{activeSkill.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold text-slate-300">
                    {activeSkill.slot === "basic"
                      ? "기본 공격"
                      : activeSkill.slot === "passive"
                        ? "패시브"
                        : activeSkill.slot === "skill1"
                          ? "1스킬"
                          : "2스킬"}
                  </span>
                </div>
                {typeof activeSkill.cooldown === "number" && (
                  <span className="text-xs font-extrabold text-sky-300 tabular-nums">
                    쿨타임 {activeSkill.cooldown}초
                  </span>
                )}
              </div>
              <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-200">
                {activeSkill.text}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
