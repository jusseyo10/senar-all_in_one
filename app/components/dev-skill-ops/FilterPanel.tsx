"use client";

import React, { useEffect, useRef } from "react";
import { Filter, RotateCcw, X } from "lucide-react";

export type FilterState = { rar: string[]; atk: string[]; role: string[]; eff: string[]; check: string[] };
export const EMPTY_FILTER: FilterState = { rar: [], atk: [], role: [], eff: [], check: [] };
export type FilterKey = keyof FilterState;

export const RAR_OPTS: Array<[string, string]> = [
  ["구세나", "구세나"],
  ["전설 스페셜", "전스"],
  ["전설", "전설"],
  ["희귀", "희귀"],
];
export const ATK_OPTS: Array<[string, string]> = [
  ["물리", "물리"],
  ["마법", "마법"],
];
export const ROLE_OPTS: Array<[string, string]> = ["공격형", "마법형", "만능형", "방어형", "지원형"].map((r) => [r, r]);
export const CHECK_OPTS: Array<[string, string]> = [
  ["unres", "확인 필요"],
  ["handmade", "직접 작성 op"],
  ["timing", "시점 고른 것"],
  ["namu", "나무위키 대조 X"],
];

export type EffOpt = { id: string; name: string; cat: string; co: number; n: number };

export const filterCount = (f: FilterState) => f.rar.length + f.atk.length + f.role.length + f.eff.length + f.check.length;

/** 고른 조건 칩 (✕ 로 하나씩 취소) */
export function ActiveFilterChips({ f, effName, onToggle, onReset }: { f: FilterState; effName: (id: string) => string; onToggle: (k: FilterKey, v: string) => void; onReset: () => void }) {
  if (!filterCount(f)) return null;
  const lab = (k: FilterKey, v: string) =>
    k === "eff" ? effName(v) : k === "check" ? CHECK_OPTS.find((o) => o[0] === v)?.[1] ?? v : k === "rar" ? RAR_OPTS.find((o) => o[0] === v)?.[1] ?? v : v;
  const tone: Record<FilterKey, string> = {
    rar: "border-[#c4b5fd] bg-[#f3efff]",
    atk: "border-[#9dbcf2] bg-[#e4efff]",
    role: "border-[#9dbcf2] bg-[#e4efff]",
    eff: "border-[#f1c27a] bg-[#fff4e0]",
    check: "border-[#d0d7de] bg-[#f6f8fa]",
  };
  return (
    <div className="flex flex-wrap gap-1 items-center">
      {(Object.keys(f) as FilterKey[]).flatMap((k) =>
        f[k].map((v) => (
          <button key={k + v} onClick={() => onToggle(k, v)} className={`inline-flex items-center gap-0.5 pl-1.5 pr-1 py-0.5 rounded-full border text-[11.5px] font-semibold ${tone[k]}`}>
            {lab(k, v)}
            <X className="w-3 h-3" />
          </button>
        ))
      )}
      <button onClick={onReset} className="text-[11.5px] font-semibold underline ml-1">
        초기화
      </button>
    </div>
  );
}

function Opt({ on, label, n, onClick }: { on: boolean; label: string; n?: number; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={label}
      className={`flex items-center justify-between gap-1 px-2 py-1 rounded-md border text-[12px] font-semibold text-left truncate ${on ? "bg-[#2f6fed] text-white border-[#2f6fed]" : "bg-white border-[#d5dde8] hover:bg-[#f6f8fa]"}`}
    >
      <span className="truncate">{label}</span>
      {n !== undefined && <span className={`text-[10.5px] ${on ? "text-white" : "text-[#57606a]"}`}>{n}</span>}
    </button>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[96px_1fr] gap-3 py-2.5 border-t border-[#eef1f4] first:border-t-0">
      <div className="text-[12.5px] font-extrabold pt-1">
        {title}
        {hint && <div className="text-[11px] font-semibold mt-0.5">{hint}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

/** 깔대기 버튼 + 펼침 판 (희귀도 · 피해 속성 · 유형 · 효과 · 점검) */
export function FilterPanel({
  open,
  setOpen,
  f,
  onToggle,
  onReset,
  counts,
  effOpts,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  f: FilterState;
  onToggle: (k: FilterKey, v: string) => void;
  onReset: () => void;
  counts: { rar: Record<string, number>; atk: Record<string, number>; role: Record<string, number>; check: Record<string, number> };
  effOpts: EffOpt[];
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open, setOpen]);
  const n = filterCount(f);
  const cats = [...new Set(effOpts.map((e) => e.cat))].sort(
    (a, b) => (effOpts.find((e) => e.cat === a)?.co ?? 99) - (effOpts.find((e) => e.cat === b)?.co ?? 99)
  );
  const opts = (k: Exclude<FilterKey, "eff">, list: Array<[string, string]>, cols: string) => (
    <div className={`grid ${cols} gap-1.5`}>
      {list.map(([v, l]) => (
        <Opt key={v} on={f[k].includes(v)} label={l} n={counts[k][v] ?? 0} onClick={() => onToggle(k, v)} />
      ))}
    </div>
  );
  return (
    <div ref={ref} className="relative flex-none">
      <button
        onClick={() => setOpen(!open)}
        title="필터"
        className={`h-[32px] px-2 inline-flex items-center gap-1 rounded-lg border text-[12px] font-bold ${n ? "bg-[#2f6fed] text-white border-[#2f6fed]" : "bg-white border-[#d5dde8] hover:bg-[#f6f8fa]"}`}
      >
        <Filter className="w-4 h-4" />
        {n > 0 && <span>{n}</span>}
      </button>
      {open && (
        <div className="absolute z-40 left-0 top-[38px] w-[860px] bg-white border border-[#d0d7de] rounded-xl shadow-[0_12px_32px_rgba(23,38,61,.18)]">
          <div className="flex items-center px-4 py-2.5 border-b border-[#e3e8ef]">
            <b className="text-[14px]">필터</b>
            <span className="ml-2 text-[12px]">같은 칸 안에서 여럿 고르면 그중 하나라도 · 효과는 고른 것을 모두 가진 영웅</span>
            <button onClick={onReset} className="ml-auto inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#d5dde8] text-[12px] font-bold hover:bg-[#f6f8fa]">
              <RotateCcw className="w-3.5 h-3.5" /> 필터 초기화
            </button>
            <button onClick={() => setOpen(false)} className="ml-1 p-1 rounded-md hover:bg-[#f6f8fa]" title="닫기">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-4 pb-2 max-h-[70vh] overflow-y-auto">
            <Section title="희귀도">{opts("rar", RAR_OPTS, "grid-cols-5")}</Section>
            <Section title="피해 속성">{opts("atk", ATK_OPTS, "grid-cols-5")}</Section>
            <Section title="유형">{opts("role", ROLE_OPTS, "grid-cols-5")}</Section>
            <Section title="효과" hint="숫자 = 영웅 수">
              <div className="space-y-2">
                {cats.map((c) => (
                  <div key={c}>
                    <div className="text-[11.5px] font-bold mb-1">{c || "기타"}</div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {effOpts
                        .filter((e) => e.cat === c)
                        .map((e) => (
                          <Opt key={e.id} on={f.eff.includes(e.id)} label={e.name} n={e.n} onClick={() => onToggle("eff", e.id)} />
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>
            <Section title="점검">{opts("check", CHECK_OPTS, "grid-cols-5")}</Section>
          </div>
        </div>
      )}
    </div>
  );
}
