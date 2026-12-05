"use client";
import { registerEffectDictionary } from "@/lib/simulator/effectSubOps";

/**
 * Dev-스킬 ops 분리
 * - 왼쪽: 영웅 검색 목록 (도감·스탯 DB 와 같은 정렬)
 * - 오른쪽 위: 영웅 사진 + 스킬별 Micro-Op 요약
 * - 아래: 스킬마다 원문(구역별) ↔ 나뉜 Micro-Op 순서, 지금 op 로 표현 못 하는 부분 표시
 * 데이터는 기존 API 를 읽기만 한다 (/api/simulator/catalog, /api/heroes/micro-ops). 저장·수정 없음.
 */
import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import { OP_KIND_META, TRIGGER_TYPE_OPTIONS } from "@/lib/simulator/microOpsV2";
import { decodeSkillToMicroOps } from "@/lib/simulator/compiler";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";
import { compareHeroes } from "@/components/encyclopedia/heroReleaseDates";
import { HAND_MADE_OPS } from "./handMadeOps";
import {
  analyzeSkill,
  alignOpsToLines,
  textFromComponents,
  GAP_KINDS,
  sectionLabel,
  SEVERITY_META,
  type Finding,
  type OpLike,
  type Severity,
  type SkillAnalysis,
} from "./opsGapAnalyzer";

type Row = Record<string, any>;

const SLOT_ORDER = ["basic", "skill1", "skill2", "skill3", "skill4", "passive", "passive_2", "awakening"];
export const SLOT_LABEL: Record<string, string> = {
  basic: "기본 공격",
  skill1: "스킬 1",
  skill2: "스킬 2",
  skill3: "스킬 3",
  skill4: "스킬 4",
  passive: "패시브",
  passive_2: "패시브 2",
  awakening: "각성기",
  other: "변신 스킬",
};
const FORM_ORDER = ["각성", "6성"];
const RARS = ["구세나", "전설 스페셜", "전설", "희귀"];
const SEVS: Severity[] = ["gap", "partial", "wrong", "missing"];

const QUEUE_META: Record<string, { label: string; cls: string; desc: string }> = {
  Pre: { label: "선행", cls: "bg-sky-100 text-sky-800 border-sky-300", desc: "스킬 본체와 같은 묶음에서 순서대로 실행" },
  Interrupt: { label: "끼어들기", cls: "bg-violet-100 text-violet-800 border-violet-300", desc: "조건이 맞으면 즉시 끼어들어 실행" },
  Enqueue: { label: "적재", cls: "bg-emerald-100 text-emerald-800 border-emerald-300", desc: "조건 충족 시 대기열 뒤에 쌓여 실행" },
};
const TR_TAG: Record<string, string> = {
  base: "기본",
  upgrade: "스킬 강화",
  t2_add: "2초월 추가",
  t6_add: "6초월 추가",
  t12_add: "12초월 추가",
  t_variant: "초월별 값",
};
export const TRIGGER_LABEL: Record<string, string> = Object.fromEntries(TRIGGER_TYPE_OPTIONS.map((t) => [t.value, t.label]));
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
  passive_trigger: "#364fc7",
  custom: "#868e96",
};

function parse<T>(raw: unknown, fallback: T): T {
  if (raw == null || raw === "") return fallback;
  if (typeof raw !== "string") return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface SkillView {
  row: Row;
  ops: OpLike[];
  opsSource: "db" | "handmade" | "handmade_db" | "auto";
  text: string;
  textFromComponents: boolean;
  ana: SkillAnalysis;
}
export interface FormView {
  id: string;
  form: string;
  img: string;
  skills: SkillView[];
}
export interface HeroView {
  id: string;
  name: string;
  rar: string;
  role: string;
  atk: string;
  fac: string;
  img: string;
  forms: FormView[];
  counts: Record<Severity, number>;
  gapIds: Set<string>;
  handMade: number;
}

function buildHeroes(catalog: Row, overrides: Record<string, HeroSkillMicroOpsOverride>, portraits: Row): HeroView[] {
  const list: HeroView[] = (catalog.heroes as Row[]).map((h) => {
    const counts: Record<Severity, number> = { gap: 0, partial: 0, wrong: 0, missing: 0 };
    const gapIds = new Set<string>();
    let handMade = 0;
    const forms: FormView[] = [...((h.forms as Row[]) || [])]
      .sort((a, b) => {
        const ia = FORM_ORDER.indexOf(a.form), ib = FORM_ORDER.indexOf(b.form);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      })
      .map((f) => {
        const skills = ((h.skills as Row[]) || [])
          .filter((s) => s.form_id === f.id)
          .sort((a, b) => {
            const ia = SLOT_ORDER.indexOf(a.slot), ib = SLOT_ORDER.indexOf(b.slot);
            return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || Number(a.sort_order) - Number(b.sort_order);
          })
          .map((s) => {
            // op: DB 저장값(/api/heroes/micro-ops 또는 catalog) → 없으면 Claude 가 직접 나눈 값 → 그래도 없으면 자동 분해
            let ops: OpLike[] = [];
            let opsSource: SkillView["opsSource"] = "db";
            const ov = overrides[s.id];
            if (ov?.ops?.length) {
              ops = ov.ops as OpLike[];
              if (ops.some((o: any) => o.handMade)) {
                opsSource = "handmade_db";
                handMade++;
              }
            } else {
              ops = parse<OpLike[]>(s.micro_ops_json, []);
              if (ops.some((o: any) => o.handMade)) {
                opsSource = "handmade_db";
                handMade++;
              }
              if (!ops.length && HAND_MADE_OPS[s.id]) {
                ops = HAND_MADE_OPS[s.id];
                opsSource = "handmade";
                handMade++;
              } else if (!ops.length) {
                opsSource = "auto";
                try {
                  ops = decodeSkillToMicroOps({
                    heroId: h.id,
                    heroName: h.name,
                    attackType: String(h.attack_type || "").includes("마법") ? "magic" : "physical",
                    skill: s as any,
                    transcendence: 12,
                  }) as OpLike[];
                } catch {
                  ops = [];
                }
              }
            }
            const rawText = String(s.raw_excerpt || "").trim();
            const text = rawText || textFromComponents(s.name, s.components_json);
            const ana = analyzeSkill(text, ops);
            for (const k of SEVS) counts[k] += ana.counts[k];
            ana.gapIds.forEach((g) => gapIds.add(g));
            return { row: s, ops, opsSource, ana, text, textFromComponents: !rawText && !!text };
          });
        return { id: f.id, form: f.form, img: portraits?.form?.[f.id] || f.image_path || h.image_path || "", skills };
      });
    return {
      id: String(h.id),
      name: String(h.name),
      rar: String(h.rarity_label || ""),
      role: String(h.role || ""),
      atk: String(h.attack_type || ""),
      fac: String(h.faction || ""),
      img: portraits?.hero?.[h.id] || h.image_path || "",
      forms,
      counts,
      gapIds,
      handMade,
    };
  });
  return list.sort(compareHeroes as any);
}

/** Claude 가 직접 나눈 op (DB 에 저장된 것 포함) */
const isHM = (s: { opsSource: string }) => s.opsSource === "handmade" || s.opsSource === "handmade_db";

function SevBadge({ sev, n, small }: { sev: Severity; n?: number; small?: boolean }) {
  const m = SEVERITY_META[sev];
  return (
    <span
      title={m.desc}
      className={`inline-flex items-center gap-0.5 border rounded font-bold whitespace-nowrap ${m.cls} ${
        small ? "px-1 py-0 text-[10px]" : "px-1.5 py-0.5 text-[11px]"
      }`}
    >
      {small ? m.short : m.label}
      {n !== undefined && <span className="tabular-nums">{n}</span>}
    </span>
  );
}

function KindDot({ kind }: { kind: string }) {
  return <span className="inline-block w-2 h-2 rounded-full flex-none" style={{ background: KIND_COLOR[kind] || "#868e96" }} />;
}

function opValueText(op: OpLike): string {
  return String(op.coeffOrValue || "").replace(/^-/, "");
}

/** loadHeroViews 가 마지막으로 읽은 효과 사전 (새 분해기 입력용) */
// 모듈이 다시 불려도(화면 갱신) 비지 않도록 globalThis 에 둔다. 비어 있으면 새 분해기가 모든 효과를 '효과 사전에서 못 찾음' 으로 본다
type CatalogEffect = { name: string; category: string; aliases: string[] };
const effStore = globalThis as unknown as { __chueokCatalogEffects?: CatalogEffect[] };
let lastCatalogEffects: CatalogEffect[] = effStore.__chueokCatalogEffects ?? [];
export const getCatalogEffects = () => lastCatalogEffects;

/** 다른 Dev 탭(engine architecture)도 같은 데이터를 쓰도록 분리한 불러오기 */
export async function loadHeroViews(): Promise<HeroView[]> {
  const [cat, mo, por] = (await Promise.all([
    fetch("/api/simulator/catalog").then((r) => r.json()),
    fetch("/api/heroes/micro-ops")
      .then((r) => r.json())
      .catch(() => ({})),
    fetch("/encyclopedia/portraits.json")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({})),
  ])) as Row[];
  if (!cat?.heroes) throw new Error("영웅 데이터를 읽지 못했습니다.");
  lastCatalogEffects = ((cat.effects as Row[]) || []).map((e) => ({ name: String(e.name), category: String(e.category || ""), aliases: parse<string[]>(e.aliases_json, []) }));
  effStore.__chueokCatalogEffects = lastCatalogEffects;
  // 효과 사전 sub-op (14절 수치 칸·엔진 컴파일 보기가 사전 값을 씀)
  registerEffectDictionary(cat.effects as Array<{ name: string; detail_template?: string; sub_ops_json?: string }>);
  // 14절 엔진 컴파일 보기용 (engineCompiled.ts 가 읽음)
  (globalThis as unknown as { __chueokCatalogRaw?: Row }).__chueokCatalogRaw = cat;
  return buildHeroes(cat, (mo?.overrides as Record<string, HeroSkillMicroOpsOverride>) || {}, por);
}

/** 오른쪽 셋째 칸을 바꿔 끼우기 위한 설정 (engine architecture 탭: 문제점 대신 '새 엔진 표현') */
export interface ThirdCol {
  title: string;
  /** line: 원문 줄 (머리줄이면 isHeader, 못 맞춘 op 칸이면 undefined) */
  render: (fs: Finding[], line: SkillAnalysis["lines"][number] | undefined, s: SkillView) => React.ReactNode;
  badge?: (s: SkillView) => React.ReactNode;
}

export default function DevSkillOpsWorkspace() {
  const [heroes, setHeroes] = useState<HeroView[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [rar, setRar] = useState("all");
  const [onlyIssue, setOnlyIssue] = useState<"all" | "gap" | "wrong" | "handmade">("all");
  const [gapFilter, setGapFilter] = useState<string>("");
  const [sel, setSel] = useState<string>("");
  const [formIdx, setFormIdx] = useState(0);
  const [showCatalog, setShowCatalog] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const hs = await loadHeroViews();
        setHeroes(hs);
        const eve = hs.find((h) => h.name === "이브");
        setSel((eve || hs[0])?.id || "");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
  }, []);

  const totals = useMemo(() => {
    const t: Record<Severity, number> = { gap: 0, partial: 0, wrong: 0, missing: 0 };
    const byGap: Record<string, { lines: number; heroes: Set<string> }> = {};
    let skills = 0, skillsWithGap = 0;
    for (const h of heroes || [])
      for (const f of h.forms)
        for (const s of f.skills) {
          skills++;
          if (s.ana.counts.gap) skillsWithGap++;
          for (const k of SEVS) t[k] += s.ana.counts[k];
          for (const fd of [...s.ana.lines.flatMap((l) => l.findings), ...Object.values(s.ana.opFindings).flat()])
              if (fd.gapId) {
                const b = (byGap[fd.gapId] ||= { lines: 0, heroes: new Set() });
                b.lines++;
                b.heroes.add(h.id);
              }
        }
    return { t, byGap, skills, skillsWithGap };
  }, [heroes]);

  const filtered = useMemo(() => {
    const qq = q.trim();
    return (heroes || []).filter((h) => {
      if (rar !== "all" && h.rar !== rar) return false;
      if (onlyIssue === "gap" && !h.counts.gap) return false;
      if (onlyIssue === "wrong" && !h.counts.wrong) return false;
      if (onlyIssue === "handmade" && !h.handMade) return false;
      if (gapFilter && !h.gapIds.has(gapFilter)) return false;
      if (qq && !h.name.includes(qq) && !h.fac.includes(qq)) return false;
      return true;
    });
  }, [heroes, q, rar, onlyIssue, gapFilter]);

  const hero = heroes?.find((h) => h.id === sel) || null;
  const form = hero ? hero.forms[Math.min(formIdx, hero.forms.length - 1)] : null;

  if (!heroes)
    return <div className="p-10 text-sm text-slate-500">{error ? `불러오기 실패: ${error}` : "스킬·Micro-Ops 를 불러와 분석하는 중..."}</div>;

  return (
    <div className="-mx-7 -mt-6 -mb-12 flex min-h-[calc(100vh-0px)] bg-[#f3f5f8] text-[#17263d]">
      {/* ── 왼쪽: 영웅 검색 ── */}
      <aside className="w-[330px] flex-none bg-white border-r border-[#e3e8ef] flex flex-col h-screen sticky top-0">
        <div className="p-3 space-y-2 border-b border-[#e3e8ef]">
          <div className="text-[13px] font-extrabold flex items-center justify-between">
            <span>Dev · 스킬 ops 분리</span>
            <button
              onClick={() => setShowCatalog((v) => !v)}
              className="text-[11px] font-bold px-2 py-1 rounded-md border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
            >
              부족한 op 종류 {Object.keys(GAP_KINDS).length}개
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="영웅 이름 · 진영 검색"
              className="w-full pl-8 pr-2 py-1.5 text-[13px] border border-[#d5dde8] rounded-lg focus:outline-none focus:border-[#2f6fed]"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {["all", ...RARS].map((r) => (
              <button
                key={r}
                onClick={() => setRar(r)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                  rar === r ? "bg-[#2f6fed] text-white border-[#2f6fed]" : "bg-white text-slate-600 border-[#d5dde8]"
                }`}
              >
                {r === "all" ? "전체" : r}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 items-center">
            {(
              [
                ["all", "모두"],
                ["gap", "표현 불가 있음"],
                ["wrong", "op 오류 의심"],
                ["handmade", "직접 작성 op"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setOnlyIssue(k)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                  onlyIssue === k ? "bg-[#17263d] text-white border-[#17263d]" : "bg-white text-slate-600 border-[#d5dde8]"
                }`}
              >
                {l}
              </button>
            ))}
            {gapFilter && (
              <button
                onClick={() => setGapFilter("")}
                className="px-2 py-0.5 rounded-md text-[11px] font-bold border bg-rose-600 text-white border-rose-600"
                title="패턴 필터 해제"
              >
                {gapFilter} {GAP_KINDS[gapFilter]?.title} ✕
              </button>
            )}
          </div>
          <div className="text-[11px] text-slate-500">영웅 {filtered.length}명</div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {filtered.map((h) => (
            <div
              key={h.id}
              onClick={() => {
                setSel(h.id);
                setFormIdx(0);
              }}
              className={`flex items-center gap-2.5 px-3 py-1.5 border-b border-[#eef1f5] cursor-pointer ${
                h.id === sel ? "bg-[#e8f0fe]" : "hover:bg-[#f6f8fa]"
              }`}
            >
              <div className="w-11 h-11 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                {h.img && <img src={h.img} alt="" className="w-full h-full object-cover" loading="lazy" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold truncate">
                  {h.name}
                  {h.forms.some((f) => f.form === "각성") && (
                    <span className="ml-1 text-[9px] px-1 rounded bg-amber-100 text-amber-700 align-middle">각성</span>
                  )}
                </div>
                <div className="text-[10.5px] text-slate-500 truncate">
                  {h.rar} · {h.role} · {h.atk}
                </div>
              </div>
              <div className="flex flex-col items-end gap-0.5">
                {h.counts.gap > 0 && <SevBadge sev="gap" n={h.counts.gap} small />}
                {h.counts.wrong > 0 && <SevBadge sev="wrong" n={h.counts.wrong} small />}
                {h.handMade > 0 && (
                  <span title="DB 에 op 가 없어 Claude 가 직접 나눠 본 스킬 수" className="px-1 rounded text-[10px] font-bold bg-teal-600 text-white whitespace-nowrap">
                    직접 {h.handMade}
                  </span>
                )}
              </div>
            </div>
          ))}
          {!filtered.length && <div className="p-6 text-center text-[12px] text-slate-400">조건에 맞는 영웅이 없어요.</div>}
        </div>
      </aside>

      {/* ── 오른쪽 ── */}
      <main className="flex-1 min-w-0 p-5 space-y-4">
        {/* 전체 통계 */}
        <div className="bg-white border border-[#e3e8ef] rounded-xl px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px]">
          <span className="font-bold">전체 {totals.skills}개 스킬 자동 점검</span>
          <span className="text-slate-500">
            표현 불가 줄이 있는 스킬 <b className="text-rose-600">{totals.skillsWithGap}</b>개
          </span>
          <span className="flex gap-1.5">
            {SEVS.map((s) => (
              <SevBadge key={s} sev={s} n={totals.t[s]} />
            ))}
          </span>
          <span className="text-[11px] text-slate-400 ml-auto">원문 글 규칙으로 자동 판정 · 참고용 (DB·엔진 변경 없음)</span>
        </div>

        {showCatalog && (
          <GapCatalog
            byGap={totals.byGap}
            onPick={(id) => {
              setGapFilter(id);
              setShowCatalog(false);
            }}
          />
        )}

        {hero && form && (
          <>
            {/* 영웅 사진 + 스킬별 요약 */}
            <section className="bg-white border border-[#e3e8ef] rounded-xl p-4 flex gap-5">
              <div className="w-[150px] flex-none">
                <div className="w-[150px] h-[150px] rounded-xl overflow-hidden bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee] shadow-sm">
                  {(form.img || hero.img) && <img src={form.img || hero.img} alt="" className="w-full h-full object-cover" />}
                </div>
                <div className="mt-2 text-[17px] font-extrabold leading-tight">{hero.name}</div>
                <div className="text-[11px] text-slate-500 leading-snug">
                  {hero.rar} · {hero.role} · {hero.atk}
                  <br />
                  {hero.fac}
                </div>
                {hero.forms.length > 1 && (
                  <div className="mt-2 inline-flex rounded-lg border border-[#d5dde8] overflow-hidden">
                    {hero.forms.map((f, i) => (
                      <button
                        key={f.id}
                        onClick={() => setFormIdx(i)}
                        className={`px-2.5 py-1 text-[11px] font-bold ${
                          i === formIdx ? "bg-[#2f6fed] text-white" : "bg-white text-slate-600"
                        }`}
                      >
                        {f.form}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-[14px] font-extrabold">스킬별 Micro-Op 요약</h2>
                  <span className="text-[11px] text-slate-400">색 점 = op 종류 · 숫자 = 실행 순서</span>
                </div>
                <table className="w-full text-[12px]">
                  <tbody>
                    {form.skills.map((s) => (
                      <tr key={s.row.id} className="border-t border-[#eef1f5] align-top">
                        <td className="py-1.5 pr-2 w-[150px]">
                          <a href={`#sk-${s.row.id}`} className="font-bold hover:text-[#2f6fed]">
                            <span className="text-[10px] text-slate-400 mr-1">{SLOT_LABEL[s.row.slot] || s.row.slot}</span>
                            {s.row.name}
                          </a>
                          {isHM(s) && (
                            <div className="mt-0.5">
                              <span className="px-1 rounded text-[10px] font-bold bg-teal-600 text-white">Claude 직접 작성 op</span>
                            </div>
                          )}
                        </td>
                        <td className="py-1.5 pr-2">
                          <div className="flex flex-wrap gap-1">
                            {s.ops.map((op, i) => (
                              <span
                                key={i}
                                title={`${OP_KIND_META[op.opKind as keyof typeof OP_KIND_META]?.label || op.opKind} · ${op.target || ""} · ${opValueText(op)}`}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] ${
                                  isHM(s)
                                    ? "border-teal-500 border-dashed bg-teal-50"
                                    : s.ana.opFindings[i]
                                    ? "border-fuchsia-400 bg-fuchsia-50"
                                    : "border-[#e3e8ef] bg-[#f8fafc]"
                                }`}
                              >
                                <span className="text-[9.5px] text-slate-400 tabular-nums">{i + 1}</span>
                                <KindDot kind={op.opKind} />
                                {String(op.name || "").replace(/^-/, "")}
                              </span>
                            ))}
                            {!s.ops.length && <span className="text-[11px] text-slate-400">op 없음</span>}
                          </div>
                        </td>
                        <td className="py-1.5 w-[150px] text-right">
                          <div className="flex flex-wrap gap-1 justify-end">
                            {SEVS.map((sv) => (s.ana.counts[sv] ? <SevBadge key={sv} sev={sv} n={s.ana.counts[sv]} small /> : null))}
                            {!SEVS.some((sv) => s.ana.counts[sv]) && (
                              <span className="text-[10.5px] font-bold text-emerald-600">표현 가능</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Legend />
              </div>
            </section>

            {/* 스킬별 상세 */}
            {form.skills.map((s) => (
              <SkillDetail key={s.row.id} s={s} />
            ))}
          </>
        )}
      </main>
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 pt-2 border-t border-dashed border-[#e3e8ef] flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-slate-500">
      {SEVS.map((s) => (
        <span key={s} className="flex items-center gap-1">
          <SevBadge sev={s} small /> {SEVERITY_META[s].desc}
        </span>
      ))}
    </div>
  );
}

function GapCatalog({
  byGap,
  onPick,
}: {
  byGap: Record<string, { lines: number; heroes: Set<string> }>;
  onPick: (id: string) => void;
}) {
  return (
    <section className="bg-white border border-rose-200 rounded-xl p-4">
      <h2 className="text-[14px] font-extrabold mb-1">지금 Micro-Op 으로 표현 못 하는 패턴</h2>
      <p className="text-[11.5px] text-slate-500 mb-3">
        전체 영웅 스킬 원문을 훑어 찾은 패턴입니다. 줄을 누르면 그 패턴이 있는 영웅만 왼쪽에 보여요.
      </p>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        {Object.values(GAP_KINDS).map((g) => {
          const b = byGap[g.id];
          return (
            <button
              key={g.id}
              onClick={() => onPick(g.id)}
              className="text-left border border-[#e3e8ef] rounded-lg p-2.5 hover:border-rose-300 hover:bg-rose-50/40"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-mono text-slate-400">{g.id}</span>
                <b className="text-[12.5px]">{g.title}</b>
                <SevBadge sev={g.severity} small />
                <span className="ml-auto text-[11px] text-slate-500 whitespace-nowrap">
                  {b ? `${b.lines}줄 · 영웅 ${b.heroes.size}명` : "0"}
                </span>
              </div>
              <div className="text-[11.5px] text-slate-600 mt-1 leading-snug">{g.why}</div>
              <div className="text-[11px] mt-1 text-[#2f6fed] font-mono leading-snug">필요: {g.need}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SkillDetail({ s, third }: { s: SkillView; third?: ThirdCol }) {
  const sk = s.row;
  const gaps = s.ana.gapIds.map((id) => GAP_KINDS[id]).filter(Boolean);
  const hasIssue = SEVS.some((sv) => s.ana.counts[sv]);

  return (
    <section
      id={`sk-${sk.id}`}
      className={`bg-white rounded-[14px] overflow-hidden scroll-mt-4 p-4 ${
        isHM(s) ? "border-2 border-teal-500" : "border border-[#d1d9e0]"
      }`}
    >
      {/* 도감·스탯 DB 스킬 카드 머리 (아이콘 · 종류/쿨타임/각성 게이지 · 이름) */}
      <header className="flex items-start gap-3">
        {sk.icon_path && (
          <img src={sk.icon_path} alt="" className="w-[52px] h-[52px] rounded-xl object-cover bg-[#0f172a] border border-[#cbd5e1] flex-none" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#334155] text-[11px] font-bold">{SLOT_LABEL[sk.slot] || sk.slot}</span>
            {sk.cooldown_seconds != null && (
              <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#1e293b] text-[11px] font-semibold">⏱ {sk.cooldown_seconds}초</span>
            )}
            {sk.awakening_gauge_cost != null && (
              <span className="px-2 py-0.5 rounded bg-[#f3e8ff] text-[#6b21a8] text-[11px] font-semibold">⚡ 각성 게이지 {sk.awakening_gauge_cost}</span>
            )}
            {isHM(s) && (
              <span className="px-2 py-0.5 rounded bg-teal-600 text-white text-[11px] font-bold">
                Claude 직접 작성{s.opsSource === "handmade_db" ? " · 검토 필요" : " · DB 아님"}
              </span>
            )}
          </div>
          <h4 className="mt-0.5 text-[16px] font-semibold text-[#0f172a]">{sk.name}</h4>
        </div>
        <div className="ml-auto flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            {third?.badge ? third.badge(s) : (
              <>
                {SEVS.map((sv) => (s.ana.counts[sv] ? <SevBadge key={sv} sev={sv} n={s.ana.counts[sv]} /> : null))}
                {!hasIssue && <span className="text-[11px] font-bold text-emerald-600">문제 없음</span>}
              </>
            )}
          </div>
          <span className="text-[10.5px] text-slate-400">
            op 출처: {s.opsSource === "db" ? "DB 저장값" : s.opsSource === "handmade_db" ? "Claude 직접 작성 (DB 저장됨)" : s.opsSource === "handmade" ? "Claude 직접 작성 (DB 아님)" : "자동 분해 (DB 아님)"}
            {s.textFromComponents && " · 원문: 스킬 구성에서 복원"}
          </span>
        </div>
      </header>

      {!third && gaps.length > 0 && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-[11.5px] space-y-1">
          <div className="font-bold text-rose-700">필요한 수정</div>
          {gaps.map((g) => (
            <div key={g.id} className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 flex-none mt-0.5" />
              <span>
                <b className="text-rose-700">
                  {g.id} {g.title}
                </b>{" "}
                <span className="text-slate-600">— 필요: </span>
                <span className="font-mono text-[#2f6fed]">{g.need}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <AlignedTable s={s} third={third} />
    </section>
  );
}

/* ---------------- 스킬 | 분해 | 문제점 (줄 맞춤 3칸) ----------------
 * 왼쪽 '스킬' 칸은 도감·스탯 DB 스킬 카드 양식(대상 머리줄·'-' 줄·스킬 강화/초월 머리띠) 그대로.
 * 원문 한 줄 = 보통 op 하나라서 같은 높이에 그 줄의 op 와 문제점을 둔다.
 * 같은 대상 줄(macro op) 단위로만 묶고, 문제는 칸을 칠하지 않고 줄 앞 점 + 문제점 칸 배지로만 표시.
 */
const SEV_ORDER: Severity[] = ["wrong", "gap", "missing", "partial"];
const SEV_DOT: Record<Severity, string> = {
  gap: "bg-rose-500",
  wrong: "bg-fuchsia-500",
  missing: "bg-slate-500",
  partial: "bg-amber-400",
};
const worst = (fs: Finding[]): Severity | null => SEV_ORDER.find((sv) => fs.some((f) => f.severity === sv)) || null;
const COLS = "grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.7fr)] gap-x-3";
/** 엔진 구조 탭(넓은 화면): 분해 칸을 더 넓게 */
const COLS_WIDE = "grid grid-cols-[minmax(0,0.85fr)_minmax(0,2.1fr)_minmax(0,0.85fr)] gap-x-3";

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

/** op 의 발동 문구 (엔진이 읽는 칸 기준) */
function trigText(op: OpLike): string {
  const t = TRIGGER_LABEL[op.triggerType || ""] || op.triggerType || "";
  return `${t}${op.triggerCount ? ` ${op.triggerCount}회` : ""}${(op as any).maxPerBattle ? ` · 전투당 ${(op as any).maxPerBattle}회` : ""}`;
}
const isEnemyT = (t?: string) => /적/.test(t || "");

/** 분해 칸 안 고정 열: # | 종류 | 효과 | 수치 | 대상 | 발동·순서 | 확률  (전부 엔진이 읽는 칸) */
const OP_COLS = "grid grid-cols-[20px_80px_minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,0.7fr)_minmax(0,0.9fr)_40px] gap-x-1.5 items-baseline";
function OpHead() {
  return (
    <div className={`${OP_COLS} text-[10px] font-bold text-slate-400`}>
      <span>#</span>
      <span>종류</span>
      <span>효과</span>
      <span>수치</span>
      <span>대상</span>
      <span>발동 · 순서</span>
      <span className="text-right">확률</span>
    </div>
  );
}

/** op 한 줄: 엔진이 읽는 칸은 고정 열로, 엔진이 안 읽는 글(조건·필터)과 초월 구분은 아래 줄로 따로 */
function OpLine({ op, i, hm, sev }: { op: OpLike; i: number; hm: boolean; sev: Severity | null }) {
  const q = QUEUE_META[op.queueType || ""] || null;
  const kindLabel = OP_KIND_META[op.opKind as keyof typeof OP_KIND_META]?.label || op.opKind;
  const trig = trigText(op);
  const ns = (x: string) => x.replace(/\s+/g, "");
  // 엔진이 안 읽는 글 중 발동 칸과 같은 말·중복은 빼고 보여줌
  const cond = [...new Set([op.condition, op.triggerParam].map((x) => String(x || "").trim()))]
    .filter((x) => x && x !== "없음" && x !== "일반 판정" && ns(x) !== ns(trig) && !["상시", "즉시 실행"].includes(x))
    .join(" · ");
  const e = isEnemyT(op.target);
  const tr = op.transcendenceTag && op.transcendenceTag !== "base";
  const multi = op.variants && op.variants.length > 1;
  return (
    <div className="py-1 [&+&]:border-t [&+&]:border-dashed [&+&]:border-[#e2e8f0]">
      <div className={`${OP_COLS} text-[11.5px] leading-snug`}>
        <span className={`text-[10px] font-mono ${sev ? "font-bold text-rose-600" : "text-slate-400"}`}>{i + 1}</span>
        <span>
          <span className="px-1 rounded text-[10px] font-bold text-white whitespace-nowrap" style={{ background: KIND_COLOR[op.opKind] || "#868e96" }}>
            {kindLabel}
          </span>
        </span>
        <b className="text-[#0f172a] break-keep">
          {String(op.name || "").replace(/^-/, "")}
          {hm && <span className="ml-1 px-1 rounded text-[9px] font-bold bg-teal-600 text-white align-middle">직접</span>}
        </b>
        <span className="text-[11.5px] text-[#1d4ed8] break-keep">{opValueText(op)}</span>
        <span className={`font-semibold ${e ? "text-[#b42318]" : "text-[#1d5fae]"}`}>{op.target || "-"}</span>
        <span className="text-[#334155]">
          {trig || "-"}
          {q && (
            <span className="block text-[10px] text-slate-400" title={q.desc}>
              {q.label}
            </span>
          )}
        </span>
        <span className="text-right tabular-nums text-slate-600">{op.chancePct != null ? `${op.chancePct}%` : "-"}</span>
      </div>
      {(cond || op.targetFilter || tr || multi) && (
        <div className="mt-0.5 ml-[26px] flex flex-wrap items-center gap-1 text-[10.5px]">
          {tr && <span className="px-1.5 rounded bg-purple-100 text-purple-800 font-bold">{TR_TAG[op.transcendenceTag!] || op.transcendenceTag}</span>}
          {multi && (
            <span className="text-slate-600" title="초월 단계별 수치 (엔진이 읽음)">
              {op.variants!.map((v, vi) => (
                <span key={vi} className="mr-1.5">
                  <b>{v.minTranscendence}초+</b> {String(v.coeffOrValue || "")}
                </span>
              ))}
            </span>
          )}
          {(cond || op.targetFilter) && (
            <span className="px-1.5 rounded border border-dashed border-amber-400 bg-amber-50 text-amber-800" title="자유 글 칸 — 엔진은 읽지 않음">
              엔진 안 읽음: {op.targetFilter ? `필터 ${op.targetFilter}` : ""}
              {op.targetFilter && cond ? " · " : ""}
              {cond ? `조건 ${cond}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** 도감·스탯 DB 스킬 글씨 양식: 숫자 주황 굵게, [효과] 보라 굵게, [확률·지속 등] 묶음은 회색 + 안 숫자 주황 */
const HL_NUM = "(?<![\\w가-힣.])[-+]?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:%|회|턴|중첩|명|개|초|단계|배)?";
export function SkillText({ text, numOnly }: { text: string; numOnly?: boolean }) {
  const re = numOnly ? new RegExp(`()(${HL_NUM})`, "g") : new RegExp(`(\\[[^\\]]+\\])|(${HL_NUM})`, "g");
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
    if (m[1]) {
      if (/(확률|지속|상시|피격|최대|쿨타임)/.test(t))
        out.push(
          <span key={k++} className="text-[#334155]">
            <SkillText text={t} numOnly />
          </span>
        );
      else
        out.push(
          <span key={k++} className="font-bold text-[#5856d6]">
            {t}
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

function ProblemList({ fs }: { fs: Finding[] }) {
  if (!fs.length) return null;
  // 같은 문제(같은 G 번호·제목)는 한 번만, 설명은 마우스를 올리면
  const seen = new Map<string, { f: Finding; ops: string[]; details: string[] }>();
  for (const f of fs) {
    const m = f.title.match(/^#(\d+)\s+(.*)$/);
    const title = m ? m[2] : f.title;
    const key = `${f.severity}|${f.gapId || ""}|${title}`;
    const e = seen.get(key) || { f: { ...f, title }, ops: [], details: [] };
    if (m) e.ops.push(`#${m[1]}`);
    if (f.detail && !e.details.includes(f.detail)) e.details.push(f.detail);
    seen.set(key, e);
  }
  return (
    <div className="space-y-0.5">
      {[...seen.values()].map(({ f, ops, details }, i) => (
        <div key={i} className="flex items-start gap-1 text-[11.5px] leading-snug" title={details.join("\n")}>
          <SevBadge sev={f.severity} small />
          <span>
            <b className="text-[#17263d]">{f.title}</b>
            {f.gapId && <span className="ml-1 font-mono text-[10px] text-slate-400">{f.gapId}</span>}
            {ops.length > 0 && <span className="ml-1 text-[10px] text-slate-400">{ops.join(" ")}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

type Block = { key: string; section: string; header: string; lines: SkillAnalysis["lines"] };

/** 세 칸 각각 따로 둥근 상자처럼 보이게 하는 칸 테두리 */
function cellCls(col: 0 | 1 | 2, first: boolean, last: boolean) {
  const bg = col === 1 ? "bg-[#f8fafc]" : "bg-white";
  return `${bg} border-x border-[#e2e8f0] ${first ? "border-t rounded-t-xl overflow-hidden" : "border-t border-t-[#f1f5f9]"} ${
    last ? "border-b rounded-b-xl" : ""
  }`;
}

function SectionBar({ section, header }: { section: string; header: string }) {
  const enemy = /적/.test(header);
  const sec =
    section === "upgrade" ? (
      <div className="px-3 py-1.5 bg-[rgba(209,250,229,.7)] text-[#064e3b] text-[12px] font-semibold">스킬 강화 효과</div>
    ) : section !== "base" ? (
      <div className="px-3 py-1.5 bg-[#6741d9] text-white text-[12px] font-semibold">✦ {sectionLabel(section as any)} 효과</div>
    ) : null;
  return (
    <>
      {sec}
      {header && (
        <div className={`flex items-center px-3 py-1.5 text-[12.5px] font-semibold bg-[#f1f2f4] ${enemy ? "text-[#b42318]" : "text-[#1d5fae]"}`}>
          <TargetIcon t={header} />
          <span>{header}</span>
        </div>
      )}
    </>
  );
}

function AlignedTable({ s, third }: { s: SkillView; third?: ThirdCol }) {
  const Prob = ({ fs, line }: { fs: Finding[]; line?: SkillAnalysis["lines"][number] }) =>
    third ? <>{third.render(fs, line, s)}</> : <ProblemList fs={fs} />;
  const hm = isHM(s);
  const COLS_T = third ? COLS_WIDE : COLS;
  const { lineOps, unmatched } = useMemo(() => alignOpsToLines(s.ana.lines, s.ops), [s]);
  // macro op = 같은 구역·같은 대상 줄 아래 줄들
  const blocks: Block[] = [];
  for (const l of s.ana.lines) {
    if (l.isHeader) {
      blocks.push({ key: `${l.section}|${l.idx}`, section: l.section, header: l.text, lines: [] });
      if (l.findings.length) blocks[blocks.length - 1].lines.push(l);
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.section === l.section) last.lines.push(l);
    else blocks.push({ key: `${l.section}|${l.idx}`, section: l.section, header: "", lines: [l] });
  }
  const opFs = (idxs: number[]) => idxs.flatMap((oi) => (s.ana.opFindings[oi] || []).map((f) => ({ ...f, title: `#${oi + 1} ${f.title}` })));
  const colHead = "text-[12px] font-extrabold text-[#17263d] px-1 pb-1.5";

  return (
    <div className="mt-3">
      <div className={COLS_T}>
        <div className={colHead}>스킬</div>
        <div className={colHead}>
          분해 <span className="font-semibold text-slate-400 text-[11px]">위 줄 = 엔진이 읽는 칸 · 점선 노란 칸 = 엔진이 안 읽는 글</span>
        </div>
        <div className={colHead}>{third ? third.title : "문제점"}</div>
      </div>

      <div className="space-y-2.5">
        {blocks.map((b) => {
          const macroIds = [...new Set(b.lines.flatMap((l) => (lineOps[l.idx] || []).map((oi) => s.ops[oi]?.macroGroupId).filter(Boolean)))];
          const blockOps = b.lines.flatMap((l) => (lineOps[l.idx] || []).map((oi) => s.ops[oi])).filter(Boolean);
          const hasBar = b.section !== "base" || !!b.header || blockOps.length > 0;
          const rows = b.lines.filter((l) => !l.isHeader);
          const n = rows.length;
          return (
            <div key={b.key} className={COLS_T}>
              {/* 머리줄: 스킬 칸은 도감 양식의 대상 줄 / 구역 띠 */}
              {hasBar && (
                <>
                  <div className={cellCls(0, true, n === 0)}>
                    <SectionBar section={b.section} header={b.header} />
                  </div>
                  <div className={`${cellCls(1, true, n === 0)} px-3 pt-1.5 pb-1 flex flex-col justify-end`}>
                    {macroIds.length > 0 && <div className="text-[10px] font-mono text-slate-400 mb-0.5">macro: {macroIds.join(", ")}</div>}
                    <OpHead />
                  </div>
                  <div className={`${cellCls(2, true, n === 0)} px-3 py-1.5`}>
                    <Prob fs={b.lines.filter((l) => l.isHeader).flatMap((l) => l.findings)} line={b.lines.find((l) => l.isHeader) || { idx: -1, section: b.section as any, header: b.header, text: b.header, isHeader: true, findings: [] }} />
                  </div>
                </>
              )}
              {rows.map((l, ri) => {
                const oi = lineOps[l.idx] || [];
                const fs = [...l.findings, ...opFs(oi)];
                const w = worst(fs);
                const first = !hasBar && ri === 0;
                const last = ri === n - 1;
                return (
                  <React.Fragment key={l.idx}>
                    <div className={`${cellCls(0, first, last)} px-3 py-1.5 text-[13px] leading-[1.6] text-[#1e293b] flex items-start`}>
                      {l.isNote ? (
                        <span className="text-[12px] text-[#64748b] pl-2"><SkillText text={l.text} /></span>
                      ) : (
                        <>
                          {w && !third ? (
                            <span title={SEVERITY_META[w].label} className={`mr-1.5 mt-[0.6em] flex-none w-[7px] h-[7px] rounded-full ${SEV_DOT[w]}`} />
                          ) : (
                            <span className="mr-1.5 flex-none text-[#94a3b8]">-</span>
                          )}
                          <span><SkillText text={l.text} /></span>
                        </>
                      )}
                    </div>
                    <div className={`${cellCls(1, first, last)} px-3 py-1`}>
                      {oi.length ? (
                        oi.map((i) => <OpLine key={i} op={s.ops[i]} i={i} hm={hm} sev={worst(opFs([i]))} />)
                      ) : (
                        <span className="text-[11px] text-slate-300">—</span>
                      )}
                    </div>
                    <div className={`${cellCls(2, first, last)} px-3 py-1.5`}>
                      <Prob fs={fs} line={l} />
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          );
        })}

        {unmatched.length > 0 && (
          <div className={COLS_T}>
            <div className={`${cellCls(0, true, false)} px-3 py-1.5 text-[12px] font-semibold text-slate-500 bg-slate-50`}>맞는 원문 줄을 못 찾은 op</div>
            <div className={`${cellCls(1, true, false)}`} />
            <div className={`${cellCls(2, true, false)}`} />
            {unmatched.map((i, ri) => {
              const fs = opFs([i]);
              const last = ri === unmatched.length - 1;
              return (
                <React.Fragment key={i}>
                  <div className={`${cellCls(0, false, last)} px-3 py-1.5 text-[11.5px] text-slate-400`}>(대응 줄 없음)</div>
                  <div className={`${cellCls(1, false, last)} px-3 py-1`}>
                    <OpLine op={s.ops[i]} i={i} hm={hm} sev={worst(fs)} />
                  </div>
                  <div className={`${cellCls(2, false, last)} px-3 py-1.5`}>
                    <Prob fs={fs} />
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {!s.ops.length && <div className="mt-2 text-[12px] text-slate-400">저장된 op 가 없습니다.</div>}
      <div className={`mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-500 ${third ? "hidden" : ""}`}>
        {SEV_ORDER.map((sv) => (
          <span key={sv} className="flex items-center gap-1">
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${SEV_DOT[sv]}`} />
            {SEVERITY_META[sv].label}
          </span>
        ))}
        <span>· 줄 앞 점 = 문제 있는 줄 (색은 가장 큰 문제) · 문제점에 마우스를 올리면 전체 설명</span>
      </div>
    </div>
  );
}
