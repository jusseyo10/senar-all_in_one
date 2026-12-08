"use client";
// 전투 화면 버프·디버프 아이콘 (목업 A 배지 이식, 사용자 2026-12-08). 분류 = lib/simulator/buffClass.ts
import type { BuffBadgeView } from "@/lib/simulator/buffClass";
import { BUFF_CLASS_LABEL } from "@/lib/simulator/buffClass";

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
  const lock = b.cls === "lock_perm" || b.cls === "lock_turn" || b.cls === "lock_stack";
  const perm = b.cls === "lock_perm" || b.cls === "perm_dispellable";
  const stack = b.stacks !== undefined;
  const style: React.CSSProperties = {
    color: c.fg,
    background: perm ? "#ffffff" : c.bg,
    borderColor: lock || perm || b.cls === "hits" ? c.fg : "transparent",
    borderStyle: perm || b.cls === "hits" ? "dashed" : "solid",
  };
  const tail =
    b.hitsLeft !== undefined
      ? `피격 ${b.hitsLeft}`
      : b.turns !== undefined
      ? `${b.turns}T`
      : perm || (stack && b.turns === undefined)
      ? b.cls === "lock_stack"
        ? ""
        : "상시"
      : "";
  const title = `${b.name}${b.valueText ? ` ${b.valueText}` : ""} · ${BUFF_CLASS_LABEL[b.cls]}${
    b.turns !== undefined ? ` · ${b.turns}턴 남음` : ""
  }${stack ? ` · ${b.stacks}${b.name === "피해 무효화" ? "회" : "중첩"}` : ""}${b.hitsLeft !== undefined ? ` · 남은 피격 ${b.hitsLeft}회` : ""}`;
  return (
    <span
      title={title}
      style={style}
      className="inline-flex items-center gap-[3px] text-[12px] leading-[18px] px-1.5 rounded-[5px] border whitespace-nowrap max-w-full font-semibold"
    >
      {stack && (
        <span className="font-extrabold px-1 rounded-[3px]" style={{ background: c.fg, color: "#fff" }}>
          ×{b.stacks}
        </span>
      )}
      <em className="not-italic overflow-hidden text-ellipsis">
        {b.name}
        {b.valueText ? ` ${b.valueText}` : ""}
      </em>
      {tail && (
        <span className="font-extrabold tabular-nums" style={perm ? { color: "#59636e" } : undefined}>
          {tail}
        </span>
      )}
      {lock && <Lock />}
    </span>
  );
}

/** 아이콘 뜻 (목업 A 범례) */
export function BuffBadgeLegend() {
  const rows: Array<[BuffBadgeView, string]> = [
    [{ name: "효과 적중 증가", valueText: "+49%", kind: "buff", cls: "lock_perm" }, "해제불가 · 상시: 점선 테두리 + 자물쇠, 턴 대신 '상시'"],
    [{ name: "모든 피해 면역", kind: "buff", cls: "lock_turn", turns: 2 }, "해제불가 · 턴제: 테두리 + 자물쇠"],
    [{ name: "피해 무효화", kind: "buff", cls: "lock_stack", stacks: 3 }, "해제불가 · 스택형: 앞에 ×중첩(무효화는 남은 횟수) + 자물쇠"],
    [{ name: "방어력 감소", valueText: "-36%", kind: "debuff", cls: "turn", turns: 2 }, "해제가능 · 턴제: 기본 모양"],
    [{ name: "수정 결정", kind: "debuff", cls: "hits", hitsLeft: 5 }, "피격 횟수제(해제 가능): 점선, 턴 대신 남은 피격"],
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
