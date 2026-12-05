"use client";

import React from "react";

export type HeroStatRowKey =
  | "attack"
  | "defense"
  | "hp"
  | "speed"
  | "crit_rate"
  | "crit_damage"
  | "weak_attack_rate"
  | "block_rate"
  | "effect_hit"
  | "effect_resist"
  | "damage_reduction"
  | "damage_amplification"
  | "shred"
  | "resilience"
  | "regeneration";

export const CAPPED_100_STAT_KEYS = new Set<HeroStatRowKey>([
  "crit_rate",
  "weak_attack_rate",
  "block_rate",
  "effect_hit",
  "effect_resist",
]);

export interface HeroStatValues {
  attackLabel: string;
  attack: number | null | undefined;
  defense: number | null | undefined;
  hp: number | null | undefined;
  speed: number | null | undefined;
  crit_rate: number | null | undefined;
  crit_damage: number | null | undefined;
  weak_attack_rate: number | null | undefined;
  block_rate: number | null | undefined;
  effect_hit: number | null | undefined;
  effect_resist: number | null | undefined;
  damage_reduction: number | null | undefined;
  damage_amplification: number | null | undefined;
  shred?: number | null | undefined;
  resilience?: number | null | undefined;
  regeneration?: number | null | undefined;
}

export function formatCappedStatValue(
  key: HeroStatRowKey,
  val: number | null | undefined,
  suffix = ""
): { display: string; excess: number } {
  if (val === null || val === undefined) return { display: "미확인", excess: 0 };
  const rounded = Math.round(Number(val) * 10) / 10;
  if (CAPPED_100_STAT_KEYS.has(key) && rounded > 100) {
    const excess = Math.round((rounded - 100) * 10) / 10;
    return { display: `100${suffix}`, excess };
  }
  return { display: `${rounded.toLocaleString()}${suffix}`, excess: 0 };
}

/**
 * Single-hue progressive gradient intensity:
 * The more main/sub/exclusive options are invested into a stat (pts: 1..24+),
 * the deeper and more saturated the indigo-blue gradient becomes.
 */
function progressiveGradientStyle(pts: number): {
  style?: React.CSSProperties;
  className: string;
  labelClass: string;
  valueClass: string;
} {
  if (pts <= 0) {
    return {
      className: "bg-slate-100/90 border-slate-200/80",
      labelClass: "text-slate-600 font-semibold",
      valueClass: "text-slate-900 font-black",
    };
  }
  // Normalize pts from 1..36 with a smooth power curve so low/mid/high/peak investments are clearly distinct
  const t = Math.min(1, Math.pow(Math.min(36, pts) / 36, 0.82));
  const aLeft = (0.04 + t * 0.46).toFixed(3);
  const aMid = (0.02 + t * 0.32).toFixed(3);
  const aRight = (0.01 + t * 0.16).toFixed(3);
  const aBorder = (0.16 + t * 0.72).toFixed(3);

  return {
    style: {
      backgroundImage: `linear-gradient(90deg, rgba(79, 70, 229, ${aLeft}) 0%, rgba(99, 102, 241, ${aMid}) 55%, rgba(129, 140, 248, ${aRight}) 100%)`,
      borderColor: `rgba(79, 70, 229, ${aBorder})`,
    },
    className: "border",
    labelClass: t >= 0.45 ? "text-indigo-950 font-extrabold" : "text-slate-800 font-bold",
    valueClass: "text-indigo-950 font-black",
  };
}

export default function HeroStatTable({
  values,
  statWeights,
  compact = false,
}: {
  values: HeroStatValues;
  statWeights?: Partial<Record<HeroStatRowKey, number>>;
  compact?: boolean;
}) {
  const leftRows: Array<{
    key: HeroStatRowKey;
    iconImg: string;
    label: string;
    rawVal: number | null | undefined;
    suffix: string;
  }> = [
    { key: "attack", iconImg: "/icons/stat-swords.png", label: values.attackLabel, rawVal: values.attack, suffix: "" },
    { key: "defense", iconImg: "/icons/stat-shield.png", label: "방어력", rawVal: values.defense, suffix: "" },
    { key: "hp", iconImg: "/icons/stat-heart.png", label: "생명력", rawVal: values.hp, suffix: "" },
    { key: "speed", iconImg: "/icons/stat-speed.png", label: "속공", rawVal: values.speed, suffix: "" },
    { key: "crit_rate", iconImg: "/icons/stat-crit.png", label: "치명타 확률", rawVal: values.crit_rate, suffix: "%" },
    { key: "crit_damage", iconImg: "/icons/stat-critDamage.png", label: "치명타 피해", rawVal: values.crit_damage, suffix: "%" },
    { key: "weak_attack_rate", iconImg: "/icons/stat-target.png", label: "약점 공격 확률", rawVal: values.weak_attack_rate, suffix: "%" },
    { key: "block_rate", iconImg: "/icons/stat-block.png", label: "막기 확률", rawVal: values.block_rate, suffix: "%" },
  ];

  const rightRows: Array<{
    key: HeroStatRowKey;
    iconImg: string;
    label: string;
    rawVal: number | null | undefined;
    suffix: string;
  }> = [
    { key: "effect_hit", iconImg: "/icons/stat-stars.png", label: "효과 적중", rawVal: values.effect_hit, suffix: "%" },
    { key: "effect_resist", iconImg: "/icons/stat-resist.png", label: "효과 저항", rawVal: values.effect_resist, suffix: "%" },
    { key: "damage_reduction", iconImg: "/icons/stat-reduce.png", label: "받는 피해 감소", rawVal: values.damage_reduction, suffix: "%" },
    { key: "damage_amplification", iconImg: "/icons/stat-amplify.png", label: "피해 증폭", rawVal: values.damage_amplification, suffix: "%" },
    { key: "shred", iconImg: "/icons/stat-shred.png", label: "파쇄", rawVal: values.shred ?? 0, suffix: "%" },
    { key: "resilience", iconImg: "/icons/stat-resilience.png", label: "탄성", rawVal: values.resilience ?? 0, suffix: "%" },
    { key: "regeneration", iconImg: "/icons/stat-regen.png", label: "재생", rawVal: values.regeneration ?? 0, suffix: "%" },
  ];

  const rowPad = compact ? "px-2.5 py-1 text-[12px]" : "px-3 py-1.5 text-[13px]";

  const renderRow = (r: {
    key: HeroStatRowKey;
    iconImg: string;
    label: string;
    rawVal: number | null | undefined;
    suffix: string;
  }) => {
    const pts = statWeights?.[r.key] || 0;
    const st = progressiveGradientStyle(pts);
    const { display, excess } = formatCappedStatValue(r.key, r.rawVal, r.suffix);

    return (
      <div
        key={r.key}
        style={st.style}
        title={
          excess > 0
            ? `${r.label}: 최대 100% 상한 적용 (초과분 +${excess}% 미적용)`
            : pts > 0
            ? `${r.label} 옵션 집중도: ${pts}pt`
            : r.label
        }
        className={`flex items-center justify-between gap-1 rounded-full transition-colors ${st.className} ${rowPad}`}
      >
        <span className={`truncate flex items-center gap-1.5 min-w-0 ${st.labelClass}`}>
          <img src={r.iconImg} alt="" className="w-3.5 h-3.5 object-contain shrink-0 opacity-85" />
          <span className="truncate">{r.label}</span>
        </span>
        <span className="flex items-center gap-1 shrink-0 tabular-nums">
          <span className={st.valueClass}>{display}</span>
          {excess > 0 && (
            <span
              className="text-[10px] font-black text-amber-600 bg-amber-100/90 border border-amber-300/80 px-1 rounded leading-tight"
              title={`100% 상한 초과 +${excess}% (인게임 미적용)`}
            >
              ▲{excess}%
            </span>
          )}
        </span>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-1.5">
      <div className="space-y-1">{leftRows.map(renderRow)}</div>
      <div className="space-y-1">{rightRows.map(renderRow)}</div>
    </div>
  );
}
