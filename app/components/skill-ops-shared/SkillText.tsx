"use client";
/**
 * 스킬 글·op 표시 공용 부품 (도감 Micro-Ops 편집·Dev-스킬 ops·Dev-engine architecture 가 같이 씀)
 * 예전에는 dev-skill-ops/DevSkillOpsWorkspace.tsx 안에 있었음
 */
import React from "react";

export const KIND_COLOR: Record<string, string> = {
  damage: "#e03131",
  conditional_bonus_damage: "#c2255c",
  execute: "#862e9c",
  stat_mod: "#1971c2",
  status_cc: "#e8590c",
  status_dot: "#d9480f",
  heal: "#2f9e44",
  shield: "#0c8599",
  revive: "#5c940d",
  survival: "#f08c00",
  buff_dispel: "#495057",
  debuff_dispel: "#495057",
  turn_reduce: "#5f3dc4",
  turn_extend: "#5f3dc4",
  cd_shift: "#3b5bdb",
  hp_conversion: "#a61e4d",
  hp_swap: "#a61e4d",
  resource_stack: "#9c36b5",
  awakening_gauge: "#0b7285",
  skill_transform: "#c2255c",
  passive_trigger: "#364fc7",
  custom: "#868e96",
};

export function TargetIcon({ t }: { t: string }) {
  const enemy = /적/.test(t);
  const self = !enemy && /자신|본인/.test(t) && !/아군/.test(t);
  if (self)
    return (
      <svg className="w-[13px] h-[13px] mr-1 flex-none" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
      </svg>
    );
  if (!enemy)
    return (
      <svg className="w-[13px] h-[13px] mr-1 flex-none" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="9" cy="8" r="3.4" />
        <circle cx="17" cy="9" r="2.8" />
        <path d="M2 20c0-3.8 3.1-6 7-6s7 2.2 7 6z" />
        <path d="M15.5 14.2c3.7-.3 6.5 1.8 6.5 5.8h-4.5c0-2.4-.7-4.3-2-5.8z" />
      </svg>
    );
  return (
    <svg className="w-[13px] h-[13px] mr-1 flex-none" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2C7 2 4 5.5 4 10c0 2.6 1.2 4.3 2.5 5.3V19h3v-2h1.5v2h2v-2h1.5v2h3v-3.7C18.8 14.3 20 12.6 20 10c0-4.5-3-8-8-8zm-3.5 10a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm7 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" />
    </svg>
  );
}

/** 도감·스탯 DB 스킬 글씨 양식: 숫자 주황 굵게, [효과] 보라 굵게, [확률·지속 등] 묶음은 회색 + 안 숫자 주황 */
const HL_NUM = "(?<![\\w가-힣.])[-+]?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:%|회|턴|중첩|명|개|초|단계|배)?";
/** 스킬 강화로 바뀐 값 (\u0001…\u0002 로 감싼 글, skillEnhance.ts) */
const ENH_RE = "\u0001[^\u0002]*\u0002";
const enhSpan = (t: string, k: number) => (
  <span key={k} className="font-bold text-[#047857] bg-[#d1fae5] rounded px-0.5">
    {t.slice(1, -1)}
  </span>
);

export function SkillText({ text, numOnly, plainBracket }: { text: string; numOnly?: boolean; plainBracket?: boolean }) {
  const re = plainBracket
    ? new RegExp(`(${ENH_RE})`, "g")
    : numOnly
    ? new RegExp(`(${ENH_RE})|()(${HL_NUM})`, "g")
    : new RegExp(`(${ENH_RE})|(\\[[^\\]]+\\])|(${HL_NUM})`, "g");
  const out: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m[0] === "") {
      re.lastIndex++;
      continue;
    }
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (m[1]) out.push(enhSpan(t, k++));
    else if (m[2]) {
      if (/(확률|지속|상시|피격|최대|쿨타임)/.test(t))
        out.push(
          <span key={k++} className="text-[#334155]">
            <SkillText text={t} numOnly />
          </span>
        );
      else
        out.push(
          <span key={k++} className="font-bold text-[#5856d6]">
            <SkillText text={t} plainBracket />
          </span>
        );
    } else
      out.push(
        <span key={k++} className="font-bold text-[#d97706]">
          {t}
        </span>
      );
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
