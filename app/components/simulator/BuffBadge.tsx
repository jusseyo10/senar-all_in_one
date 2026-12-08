"use client";
// 전투 화면 버프·디버프 아이콘 (목업 A 배지 이식, 사용자 2026-12-08). 분류 = lib/simulator/buffClass.ts
import type { BuffBadgeView } from "@/lib/simulator/buffClass";
import { abbrevBuffName, buffClassLabel } from "@/lib/simulator/buffClass";
import { useContext, useState } from "react";
import { createPortal } from "react-dom";
import { EffectGlossaryContext, effectDescription, findEffect, findEffectSlots, findPetCheer } from "./effectTooltip";

const KIND_COLOR: Record<string, { bg: string; fg: string }> = {
  buff: { bg: "#ddf4ff", fg: "#0969da" },
  debuff: { bg: "#ffebe9", fg: "#cf222e" },
  cc: { bg: "#fbefff", fg: "#8250df" },
  dot: { bg: "#fff1e5", fg: "#bc4c00" },
  hot: { bg: "#dafbe1", fg: "#1a7f37" },
  shield: { bg: "#e0f7f9", fg: "#0a7c86" },
  special: { bg: "#f6f8fa", fg: "#59636e" },
};

function Lock() {
  return (
    <svg viewBox="0 0 10 11" width={10} height={11} aria-label="해제 불가" className="flex-none">
      <rect x="1" y="5" width="8" height="6" rx="1.2" fill="currentColor" />
      <path d="M3 5V3.5a2 2 0 0 1 4 0V5" stroke="currentColor" strokeWidth="1.4" fill="none" />
    </svg>
  );
}

export function BuffBadge({ b }: { b: BuffBadgeView }) {
  const c = KIND_COLOR[b.kind] ?? KIND_COLOR.special;
  const perm = b.duration === "permanent";
  const style: React.CSSProperties = {
    color: c.fg,
    background: perm ? "#ffffff" : c.bg,
    // 해제불가 = 실선 테두리(+자물쇠), 상시 = 점선 테두리
    borderColor: b.undispellable || perm ? c.fg : "transparent",
    borderStyle: perm ? "dashed" : "solid",
    ...(b.check ? { outline: "2px dotted #9a6700", outlineOffset: 1 } : {}),
  };
  const countTxt =
    b.duration === "stack" && b.countLeft !== undefined ? `${b.countBasis === "strike" ? "타격" : "피격"} ${b.countLeft}회` : "";
  // 상시는 자물쇠·점선·'상시' 칸으로 이미 보이므로 글씨 없음 (사용자 2026-12-08)
  const tail = b.duration === "turn" ? `${b.turns}T` : "";
  const title = `${b.name}${b.valueText ? ` ${b.valueText}` : ""} · ${buffClassLabel(b)}${
    b.duration === "turn" ? ` · ${b.turns}턴 남음` : ""
  }${countTxt ? ` · 남은 ${countTxt}` : ""}${b.stacks ? ` · ${b.stacks}중첩` : ""}${b.check ? " · 해제가능인데 턴 제한 없음(엔진·DB 확인 필요)" : ""}`;
  const glossary = useContext(EffectGlossaryContext);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const eff = tip ? findEffect(glossary.effects, b.name) : null;
  const slots = eff ? findEffectSlots(glossary.heroes, b.sourceName, eff) : null;
  return (
    <span
      onMouseEnter={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTip({ x: r.left, y: r.bottom });
      }}
      onMouseLeave={() => setTip(null)}
      style={style}
      className="inline-flex items-center gap-[3px] text-[12px] leading-[18px] px-1.5 rounded-[5px] border whitespace-nowrap max-w-full font-semibold"
    >
      {b.stacks !== undefined && (
        <span className="font-extrabold px-1 rounded-[3px]" style={{ background: c.fg, color: "#fff" }}>
          ×{b.stacks}
        </span>
      )}
      <em className="not-italic overflow-hidden text-ellipsis">
        {abbrevBuffName(b.name)}
        {b.valueText ? ` ${b.valueText}` : ""}
      </em>
      {countTxt && <span className="font-extrabold tabular-nums">[{countTxt}]</span>}
      {tail && (
        <span className="font-extrabold tabular-nums">
          {tail}
        </span>
      )}
      {b.undispellable && <Lock />}
      {tip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ left: Math.max(8, Math.min(tip.x, window.innerWidth - 328)), top: tip.y + 6 }}
            className="fixed z-[100] w-[320px] rounded-lg border border-slate-300 bg-white shadow-xl p-2.5 text-[11px] leading-relaxed text-slate-700 pointer-events-none"
          >
            <div className="font-extrabold text-slate-900 text-[12px]">
              {b.name}
              {b.valueText ? ` ${b.valueText}` : ""}
            </div>
            <div className="text-[10px] font-bold text-slate-500 mb-1">{title.slice(title.indexOf(" · ") + 3)}</div>
            {eff ? (
              <>
                {(eff.name.replace(/[\[\]]/g, "") !== b.name || b.sourceName) && (
                  <div className="text-[10px] text-slate-400">
                    {eff.name.replace(/[\[\]]/g, "") !== b.name ? `효과 사전: ${eff.name}` : ""}
                    {b.sourceName ? `${eff.name.replace(/[\[\]]/g, "") !== b.name ? " · " : ""}건 영웅: ${b.sourceName}${slots ? "" : " (스킬 수치 없음)"}` : ""}
                  </div>
                )}
                <div className="whitespace-pre-wrap">{effectDescription(eff, b.valueText, slots)}</div>
              </>
            ) : (
              <div className="text-slate-400">효과 사전에 설명이 없어요.</div>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}

/** 전장 칸 펫 배지: 마우스 올리면 펫 응원 효과(이번 판 스킬 강화 단계 글) */
export function PetBadge({ label, valueText, kind }: { label: string; valueText?: string; kind: "buff" | "debuff" }) {
  const g = useContext(EffectGlossaryContext);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const info = tip ? findPetCheer(g.pets, g.petLevels, label) : null;
  return (
    <span
      onMouseEnter={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setTip({ x: r.left, y: r.bottom });
      }}
      onMouseLeave={() => setTip(null)}
      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border cursor-default ${
        kind === "buff" ? "bg-white text-indigo-800 border-indigo-200" : "bg-rose-50 text-rose-800 border-rose-200"
      }`}
    >
      {label}
      {valueText ? ` ${valueText}` : ""}
      {tip &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            style={{ left: Math.max(8, Math.min(tip.x, window.innerWidth - 328)), top: tip.y + 6 }}
            className="fixed z-[100] w-[320px] rounded-lg border border-slate-300 bg-white shadow-xl p-2.5 text-[11px] leading-relaxed text-slate-700 pointer-events-none"
          >
            <div className="font-extrabold text-slate-900 text-[12px]">
              {label}
              {valueText ? ` ${valueText}` : ""}
            </div>
            {info ? (
              <>
                <div className="text-[10px] font-bold text-slate-500 mb-1">
                  펫 {info.pet.name} · 대상 {info.pet.cheer_target}
                  {info.level !== null ? ` · ${info.level}스강` : ""}
                </div>
                <div className="whitespace-pre-wrap">{info.text || "응원 글이 없어요."}</div>
              </>
            ) : (
              <div className="text-slate-400">펫 데이터에 없는 효과예요.</div>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}

/** 아이콘 뜻 (목업 A 범례) */
export function BuffBadgeLegend() {
  const rows: Array<[BuffBadgeView, string]> = [
    [{ name: "효과 적중 증가", valueText: "+49%", kind: "buff", undispellable: true, duration: "permanent" }, "해제불가 · 상시: 점선 테두리 + 자물쇠"],
    [{ name: "우위", kind: "buff", undispellable: true, duration: "turn", turns: 2 }, "해제불가 · 턴제: 실선 테두리 + 자물쇠, 남은 턴"],
    [{ name: "피해 무효화", kind: "buff", undispellable: true, duration: "stack", countLeft: 3, countBasis: "hit" }, "해제불가 · 스택형(피격 횟수): [피격 N회] + 자물쇠"],
    [{ name: "방어력 감소", valueText: "-36%", kind: "debuff", undispellable: false, duration: "turn", turns: 2 }, "해제가능 · 턴제: 기본 모양"],
    [{ name: "수정 결정", kind: "debuff", undispellable: false, duration: "stack", countLeft: 5, countBasis: "hit" }, "해제가능 · 스택형(피격 횟수)"],
    [{ name: "혼란", kind: "debuff", undispellable: false, duration: "stack", countLeft: 2, countBasis: "strike" }, "해제가능 · 스택형(타격 횟수): 1회라도 남으면 그 공격 모든 타격에 적용"],
    [{ name: "방어력 감소", valueText: "-32%", kind: "debuff", undispellable: false, duration: "turn", turns: 2, stacks: 4 }, "×N = 같은 효과 중첩 수 (특성과 따로)"],
  ];
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 items-center text-[11px] text-slate-600">
      {rows.map(([b, t]) => (
        <div key={t} className="contents">
          <div>
            <BuffBadge b={b} />
          </div>
          <div>{t}</div>
        </div>
      ))}
    </div>
  );
}
