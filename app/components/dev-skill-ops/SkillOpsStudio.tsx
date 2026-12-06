"use client";

/**
 * Dev-스킬 ops 분리 탭 (2026-12-06 개편: Dev-arch 14절 새 엔진 보기·15절 발동 시점 검토를 스킬 단위 편집기로 합침)
 * - 왼쪽: 도감처럼 검색 (영웅 이름·진영·스킬 이름·원문·op 이름). 스킬이 걸리면 영웅 아래에 그 스킬을 바로 고를 수 있게 보여 줌
 * - 오른쪽: 영웅 → 형태 → 스킬 탭 → [Micro-Ops 편집 | 발동 순서 | 점검 | 새 엔진 표현]
 *   · Micro-Ops 편집 = 도감 편집기(SkillMicroOpsPanel) + op 마다 발동 단계 표시, 저장 = /api/heroes/micro-ops
 *   · 발동 순서 = 행동 흐름 0~7 단계에 op 를 놓고, 고를 수 있는 항목은 시점 저장 = /api/op-timing (엔진이 같은 값을 읽음)
 *   · 점검 = 원문 ↔ op 3열 표(문제점), 새 엔진 표현 = 14절과 같은 화면
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import SkillMicroOpsPanel from "@/components/heroes/SkillMicroOpsPanel";
import type { EditableMicroOp, HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";
import { V3SkillDetail, decodeV3, unresolvedLineCount } from "@/components/dev-engine-architecture/V3SkillView";
import { compileHeroUnit, engineSkillView, getCatalogRaw } from "@/components/dev-engine-architecture/engineCompiled";
import {
  RARS,
  SLOT_LABEL,
  SkillDetail,
  getCatalogEffects,
  getLastOverrides,
  isHM,
  loadHeroViews,
  rebuildHeroViews,
  type HeroView,
  type SkillView,
} from "./DevSkillOpsWorkspace";
import { ActionFlowView } from "./ActionFlowView";
import { buildSkillFlow } from "./actionFlow";
import { SkillHead, buildSections, callModesOf } from "./SkillUnitView";
import { ActionStagesTable } from "./ActionStagesTable";

type SubTab = "edit" | "flow" | "check" | "v3";
const SUB_TABS: Array<[SubTab, string]> = [
  ["edit", "Micro-Ops 편집"],
  ["flow", "발동 순서"],
  ["check", "예전 점검 (원문 글 규칙)"],
  ["v3", "새 엔진 표현"],
];

const norm = (t: string) => t.replace(/\s+/g, "");

/** 검색어가 걸린 스킬 (영웅 이름·진영이 걸리면 빈 배열 = 영웅 자체가 걸림) */
function matchSkills(h: HeroView, q: string): Array<{ formIdx: number; s: SkillView; where: string }> | null {
  const k = norm(q);
  if (!k) return [];
  if (norm(h.name).includes(k) || norm(h.fac).includes(k)) return [];
  const out: Array<{ formIdx: number; s: SkillView; where: string }> = [];
  h.forms.forEach((f, fi) =>
    f.skills.forEach((s) => {
      const name = norm(String(s.row.name || ""));
      if (name.includes(k)) out.push({ formIdx: fi, s, where: "이름" });
      else if (norm(s.text).includes(k)) out.push({ formIdx: fi, s, where: "원문" });
      else if (s.ops.some((o) => norm(String(o.name || "")).includes(k) || norm(String(o.coeffOrValue || "")).includes(k))) out.push({ formIdx: fi, s, where: "op" });
    })
  );
  return out.length ? out : null;
}

export default function SkillOpsStudio() {
  const [heroes, setHeroes] = useState<HeroView[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [rar, setRar] = useState("all");
  const [onlyIssue, setOnlyIssue] = useState<"all" | "unres" | "handmade" | "timing">("all");
  /** 스킬별 '확인 필요' 줄 수 = 새 분해기 + 엔진 컴파일로도 처리 안 되는 원문 줄 (14절과 같은 판정). 예전 '불가'(원문 글 규칙) 대신 */
  const [unres, setUnres] = useState<Map<string, number> | null>(null);
  const [sel, setSel] = useState("");
  const [formIdx, setFormIdx] = useState(0);
  const [skillId, setSkillId] = useState("");
  const [sub, setSub] = useState<SubTab>("edit");
  const [tr, setTr] = useState(6);
  const [overrides, setOverrides] = useState<Record<string, HeroSkillMicroOpsOverride>>({});
  const [drafts, setDrafts] = useState<Record<string, EditableMicroOp[]>>({});
  const [focusOp, setFocusOp] = useState<{ id: string; n: number } | null>(null);
  const [timing, setTiming] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  // 왼쪽 목록이 페이지 스크롤을 따라오게 (포털 main 이 overflow-x:auto 라 CSS sticky 가 안 먹음)
  const asideRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const follow = () => {
      const a = asideRef.current;
      const row = a?.parentElement;
      if (!a || !row) return;
      const r = row.getBoundingClientRect();
      const off = Math.max(0, Math.min(-r.top, r.height - a.offsetHeight));
      a.style.transform = off ? `translateY(${off}px)` : "";
    };
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    const ro = new ResizeObserver(follow);
    if (asideRef.current?.parentElement) ro.observe(asideRef.current.parentElement);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const hs = await loadHeroViews();
        setHeroes(hs);
        setOverrides(getLastOverrides());
        const first = hs.find((h) => h.name === "이브") || hs[0];
        setSel(first?.id || "");
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    })();
    fetch("/api/op-timing?only=values", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((j) => setTiming((j as { data?: { values?: Record<string, string> } }).data?.values || {}))
      .catch(() => setToast("발동 시점 저장값을 읽지 못했어요"));
  }, []);

  useEffect(() => {
    if (!heroes) return;
    const t = setTimeout(() => {
      const m = new Map<string, number>();
      const rules = (getCatalogRaw()?.dispelRules as Record<string, string> | undefined) || undefined;
      for (const h of heroes)
        for (const f of h.forms) {
          let u: ReturnType<typeof compileHeroUnit> | null = null;
          try {
            u = compileHeroUnit(h.id, f.form, { transcendence: 12, skillEnhanced: true });
          } catch {
            u = null;
          }
          for (const s of f.skills) {
            const ev = u && typeof u !== "string" ? engineSkillView(u, String(s.row.slot || ""), String(s.row.name || ""), rules) : null;
            m.set(String(s.row.id), unresolvedLineCount(decodeV3(s, h.atk), ev));
          }
        }
      setUnres(m);
    }, 50);
    return () => clearTimeout(t);
  }, [heroes]);
  const unresOf = (h: HeroView) => h.forms.reduce((n, f) => n + f.skills.reduce((k, s) => k + (unres?.get(String(s.row.id)) ?? 0), 0), 0);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const hero = heroes?.find((h) => h.id === sel) || null;
  const form = hero ? hero.forms[Math.min(formIdx, hero.forms.length - 1)] : null;
  const skill = form?.skills.find((s) => s.row.id === skillId) || form?.skills[0] || null;

  // 스킬 탭: 영웅·형태가 바뀌면 첫 스킬(또는 같은 슬롯)
  useEffect(() => {
    if (!form) return;
    if (!form.skills.some((s) => s.row.id === skillId)) setSkillId(form.skills[0]?.row.id || "");
  }, [form, skillId]);

  const timingKeysBySkill = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of Object.keys(timing)) {
      const sid = k.split("|")[0];
      m.set(sid, (m.get(sid) ?? 0) + 1);
    }
    return m;
  }, [timing]);

  const results = useMemo(() => {
    return (heroes || []).flatMap((h) => {
      if (rar !== "all" && h.rar !== rar) return [];
      if (onlyIssue === "unres" && !unresOf(h)) return [];
      if (onlyIssue === "handmade" && !h.handMade) return [];
      if (onlyIssue === "timing" && !h.forms.some((f) => f.skills.some((s) => timingKeysBySkill.has(String(s.row.id))))) return [];
      const m = matchSkills(h, q);
      if (m === null) return [];
      return [{ h, skills: m }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroes, q, rar, onlyIssue, timingKeysBySkill, unres]);

  const saveTiming = useCallback(async (key: string, v: string) => {
    setSavingKey(key);
    setTiming((prev) => {
      const next = { ...prev };
      if (v) next[key] = v;
      else delete next[key];
      return next;
    });
    try {
      const r = await fetch("/api/op-timing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ set: { [key]: v } }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setToast(v ? "발동 시점 저장 (시뮬레이터에 바로 적용)" : "기본 시점으로 되돌림");
    } catch (e) {
      setToast(`저장 실패: ${String(e)}`);
    } finally {
      setSavingKey(null);
    }
  }, []);

  const opsOf = (s: SkillView): EditableMicroOp[] => drafts[String(s.row.id)] ?? (s.ops as unknown as EditableMicroOp[]);
  const flow = useMemo(() => {
    if (!hero || !form || !skill) return null;
    return buildSkillFlow({
      heroId: hero.id,
      heroName: hero.name,
      formId: form.id,
      form: form.form,
      row: skill.row as { id: string; slot: string; name: string; raw_excerpt?: string },
      ops: opsOf(skill),
      values: timing,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hero, form, skill, drafts, timing]);

  const unit = useMemo(() => {
    if (sub !== "v3" || !hero || !form) return null;
    try {
      return compileHeroUnit(hero.id, form.form, { transcendence: tr, skillEnhanced: true });
    } catch (e) {
      return String(e);
    }
  }, [sub, hero, form, tr]);

  if (!heroes)
    return <div className="p-10 text-sm">{error ? `불러오기 실패: ${error}` : "영웅·스킬·Micro-Ops 를 불러오는 중..."}</div>;

  const pick = (h: HeroView, fi = 0, sid = "") => {
    setSel(h.id);
    setFormIdx(fi);
    setSkillId(sid || h.forms[fi]?.skills[0]?.row.id || "");
    setFocusOp(null);
  };

  return (
    <div className="-mx-7 -mt-6 -mb-12 bg-[#f3f5f8] text-[#17263d]">
      <div className="p-3 pb-0">
        <ActionStagesTable />
      </div>
    <div className="flex min-h-screen">
      {/* ── 왼쪽: 검색 ── */}
      <aside ref={asideRef} className="w-[320px] flex-none self-start bg-white border-r border-[#e3e8ef] flex flex-col h-screen relative z-10">
        <div className="p-3 space-y-2 border-b border-[#e3e8ef]">
          <div className="text-[14px] font-extrabold flex items-center justify-between">
            <span>Dev · 스킬 ops 편집</span>
            <span className="text-[11.5px] font-semibold">{unres ? `확인 필요 줄 ${[...unres.values()].reduce((a, b) => a + b, 0)}` : "판정 중…"}</span>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="영웅 · 스킬 · 효과 · 원문 검색"
              className="w-full pl-8 pr-2 py-1.5 text-[13px] border border-[#d5dde8] rounded-lg focus:outline-none focus:border-[#2f6fed]"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {["all", ...RARS].map((r) => (
              <button
                key={r}
                onClick={() => setRar(r)}
                className={`px-2 py-0.5 rounded-full text-[11.5px] font-bold border ${rar === r ? "bg-[#2f6fed] text-white border-[#2f6fed]" : "bg-white border-[#d5dde8]"}`}
              >
                {r === "all" ? "전체" : r}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1 items-center">
            {(
              [
                ["all", "모두"],
                ["unres", "확인 필요"],
                ["handmade", "직접 작성 op"],
                ["timing", "시점 고른 것"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setOnlyIssue(k)}
                className={`px-2 py-0.5 rounded-md text-[11.5px] font-bold border ${onlyIssue === k ? "bg-[#17263d] text-white border-[#17263d]" : "bg-white border-[#d5dde8]"}`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="text-[12px]">영웅 {results.length}명{q.trim() ? ` · 스킬 ${results.reduce((n, r) => n + r.skills.length, 0)}개 걸림` : ""}</div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {results.map(({ h, skills }) => (
            <div key={h.id} className={`border-b border-[#eef1f5] ${h.id === sel ? "bg-[#e8f0fe]" : ""}`}>
              <div onClick={() => pick(h)} className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${h.id === sel ? "" : "hover:bg-[#f6f8fa]"}`}>
                <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                  {h.img && <img src={h.img} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  {(() => {
                    // 도감·스탯 DB 와 같은 반짝이 (구세나 = 보라, 전설 스페셜 = 주황)
                    const sp = h.rar === "구세나" ? { img: "sparkle-legend.png", g: "rgba(175,120,255,.62)" } : h.rar === "전설 스페셜" ? { img: "sparkle-special.webp", g: "rgba(255,160,90,.55)" } : null;
                    if (!sp) return null;
                    const mask = "radial-gradient(circle at 80% 20%,#000 0%,#000 30%,transparent 62%)";
                    return (
                      <>
                        <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at 92% 7%,${sp.g} 0%,transparent 24%)`, mixBlendMode: "screen", opacity: 0.7 }} />
                        <img src={`/encyclopedia/assets/${sp.img}`} alt="" className="absolute pointer-events-none" style={{ right: -1, top: -1, width: "58%", WebkitMaskImage: mask, maskImage: mask }} />
                      </>
                    );
                  })()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold truncate">
                    {h.name}
                    {h.forms.some((f) => f.form === "각성") && <span className="ml-1 text-[10px] px-1 rounded bg-[#ede9fe] text-[#6d28d9] align-middle">각성</span>}
                  </div>
                  <div className="text-[11.5px] truncate">
                    {h.rar} · {h.role} · {h.atk}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  {unresOf(h) > 0 && (
                    <span className="px-1 rounded border border-[#f1a7a0] bg-[#fdecea] text-[10.5px] font-bold text-[#b42318]" title="새 분해기·엔진으로도 처리 안 되는 원문 줄">
                      확인 {unresOf(h)}
                    </span>
                  )}
                </div>
              </div>
              {skills.length > 0 && (
                <div className="pl-[60px] pr-3 pb-1.5 space-y-0.5">
                  {skills.slice(0, 6).map(({ formIdx: fi, s, where }) => (
                    <button
                      key={String(s.row.id)}
                      onClick={() => pick(h, fi, String(s.row.id))}
                      className={`block w-full text-left text-[12px] px-1.5 py-0.5 rounded hover:bg-white ${skillId === s.row.id ? "bg-white font-bold" : ""}`}
                    >
                      {h.forms.length > 1 && <span className="mr-1">{h.forms[fi].form}</span>}
                      {SLOT_LABEL[s.row.slot] || s.row.slot} · {s.row.name}
                      {where !== "이름" && <span className="ml-1">({where})</span>}
                    </button>
                  ))}
                  {skills.length > 6 && <div className="text-[12px] px-1.5">외 {skills.length - 6}개</div>}
                </div>
              )}
            </div>
          ))}
          {!results.length && <div className="p-6 text-center text-[12.5px]">조건에 맞는 영웅·스킬이 없어요.</div>}
        </div>
      </aside>

      {/* ── 오른쪽 ── */}
      <main className="flex-1 min-w-0 p-5 space-y-3">
        {hero && form && (
          <>
            {/* 영웅 머리 */}
            <section className="bg-white border border-[#e3e8ef] rounded-xl px-4 py-3 flex flex-wrap items-center gap-4">
              <div className="w-[64px] h-[64px] rounded-xl overflow-hidden bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee] flex-none">
                {(form.img || hero.img) && <img src={form.img || hero.img} alt="" className="w-full h-full object-cover" />}
              </div>
              <div className="min-w-0">
                <div className="text-[18px] font-extrabold leading-tight">{hero.name}</div>
                <div className="text-[12.5px]">
                  {hero.rar} · {hero.role} · {hero.atk} · {hero.fac}
                </div>
              </div>
              {hero.forms.length > 1 && (
                <div className="inline-flex rounded-lg border border-[#d5dde8] overflow-hidden">
                  {hero.forms.map((f, i) => (
                    <button
                      key={f.id}
                      onClick={() => {
                        setFormIdx(i);
                        const same = f.skills.find((x) => x.row.slot === skill?.row.slot);
                        setSkillId(String((same || f.skills[0])?.row.id || ""));
                      }}
                      className={`px-3 py-1 text-[12.5px] font-bold ${i === formIdx ? "bg-[#2f6fed] text-white" : "bg-white"}`}
                    >
                      {f.form}
                    </button>
                  ))}
                </div>
              )}
              <label className="ml-auto flex items-center gap-1.5 text-[12.5px] font-semibold">
                초월
                <select value={tr} onChange={(e) => setTr(Number(e.target.value))} className="border border-[#d1d9e0] rounded-md px-1.5 py-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((t) => (
                    <option key={t} value={t}>
                      {t}초월
                    </option>
                  ))}
                </select>
              </label>
            </section>

            {/* 스킬 탭 */}
            <nav className="flex flex-wrap gap-1.5">
              {form.skills.map((s) => {
                const on = skill?.row.id === s.row.id;
                const nT = timingKeysBySkill.get(String(s.row.id)) ?? 0;
                const dirty = overrides[String(s.row.id)]?.dirty || Number(s.row.micro_ops_dirty) === 1;
                return (
                  <button
                    key={String(s.row.id)}
                    onClick={() => {
                      setSkillId(String(s.row.id));
                      setFocusOp(null);
                    }}
                    className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg border text-left ${on ? "border-[#2f6fed] bg-[#e8f0fe]" : "border-[#d5dde8] bg-white hover:bg-[#f6f8fa]"}`}
                  >
                    {s.row.icon_path ? (
                      <img src={String(s.row.icon_path)} alt="" className="w-8 h-8 rounded-md object-cover bg-[#0f172a]" loading="lazy" />
                    ) : (
                      <div className="w-8 h-8 rounded-md bg-[#eef2f7]" />
                    )}
                    <span className="leading-tight">
                      <span className="block text-[11.5px]">{SLOT_LABEL[s.row.slot] || s.row.slot}</span>
                      <b className="block text-[13px]">{s.row.name}</b>
                    </span>
                    <span className="flex flex-col items-end gap-0.5">
                      {(unres?.get(String(s.row.id)) ?? 0) > 0 && (
                        <span className="px-1 rounded border border-[#f1a7a0] bg-[#fdecea] text-[10.5px] font-bold text-[#b42318]">확인 {unres!.get(String(s.row.id))}</span>
                      )}
                      {nT > 0 && <span className="px-1 rounded border border-[#9dbcf2] bg-[#e4efff] text-[10.5px] font-bold">시점 {nT}</span>}
                      {dirty && <span className="px-1 rounded border border-[#e7c96a] bg-[#fff3c9] text-[10.5px] font-bold">수정됨</span>}
                      {isHM(s) && <span className="px-1 rounded border border-[#d0d7de] text-[10.5px] font-bold">직접 작성</span>}
                    </span>
                  </button>
                );
              })}
            </nav>

            {skill && (
              <section className="bg-white border border-[#e3e8ef] rounded-xl">
                <div className="flex flex-wrap items-center gap-1 px-3 pt-2 border-b border-[#e3e8ef]">
                  {SUB_TABS.map(([k, l]) => (
                    <button
                      key={k}
                      onClick={() => setSub(k)}
                      className={`px-3 py-1.5 text-[13.5px] font-bold border-b-2 -mb-px ${sub === k ? "border-[#2f6fed] text-[#1d4ed8]" : "border-transparent"}`}
                    >
                      {l}
                      {k === "flow" && flow && flow.items.some((f) => f.chosen) && <span className="ml-1">●</span>}
                    </button>
                  ))}
                </div>
                <div className="p-3">
                  {/* 편집기는 다른 탭으로 가도 그대로 둠 (저장 전 편집 유지, 발동 순서에 바로 반영) */}
                  <div className={sub === "edit" ? "" : "hidden"}>
                    <SkillMicroOpsPanel
                      key={String(skill.row.id)}
                      heroId={hero.id}
                      heroName={hero.name}
                      attackType={hero.atk}
                      formId={form.id}
                      transcendence={tr}
                      skill={skill.row as never}
                      override={overrides[String(skill.row.id)]}
                      effectNames={getCatalogEffects().map((e) => e.name)}
                      catalogEffects={getCatalogEffects()}
                      defaultOpen
                      stageOf={(op) => flow?.stageText.get(op.id)}
                      onDraftChange={(ops) => setDrafts((d) => ({ ...d, [String(skill.row.id)]: ops }))}
                      focusOpId={focusOp?.id ?? null}
                      skillHead={
                        <SkillHead
                          modes={callModesOf(
                            String(skill.row.slot),
                            opsOf(skill),
                            skill.text,
                            form.skills.map((x) => ({ name: String(x.row.name), ops: opsOf(x), raw: x.text, slot: String(x.row.slot) })),
                            String(skill.row.name)
                          )}
                        />
                      }
                      sections={flow ? buildSections({ flow, slot: String(skill.row.slot), raw: skill.text, saving: savingKey, onSave: saveTiming }) : undefined}
                      onSaved={(ov) => {
                        setOverrides(ov);
                        const hs = rebuildHeroViews(ov);
                        if (hs) setHeroes(hs);
                      }}
                      onToast={setToast}
                    />
                    <p className="mt-2 text-[12.5px]">
                      발동 칸 옆 파란 표시 = 이 op 가 한 행동 안에서 실행되는 단계 (2 M1 = 타격 중 첫 macro, 4③ = 행동 정산 ③, * = 시점을 직접 고름). 고를 수 있는 묶음은 칸 머리에서 시점을 바꿔요.
                    </p>
                  </div>
                  {sub === "flow" && flow && (
                    <ActionFlowView
                      flow={flow}
                      slot={String(skill.row.slot)}
                      saving={savingKey}
                      onSave={saveTiming}
                      onPick={(id) => {
                        setSub("edit");
                        setFocusOp((p) => ({ id, n: (p?.n ?? 0) + 1 }));
                      }}
                    />
                  )}
                  {sub === "check" && (
                    <>
                      <p className="mb-2 text-[13px]">
                        예전(2026-12-05) 원문 글 규칙 판정이에요. 그 뒤 새 분해기·엔진·효과 사전으로 대부분 해결돼서, 지금 남은 것은 왼쪽·스킬 탭의 &lsquo;확인 N&rsquo;(새 엔진 표현 탭과 같은 판정)만 보면 돼요.
                      </p>
                      <SkillDetail s={skill} />
                    </>
                  )}
                  {sub === "v3" && (
                    <V3SkillDetail
                      s={skill}
                      attackType={hero.atk}
                      diffOnly={false}
                      transcendence={tr}
                      engine={
                        unit
                          ? typeof unit === "string"
                            ? unit
                            : engineSkillView(unit, String(skill.row.slot || ""), String(skill.row.name || ""), (getCatalogRaw()?.dispelRules as Record<string, string> | undefined) || undefined)
                          : undefined
                      }
                    />
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-xl bg-[#17263d] text-white text-xs font-bold shadow-lg">{toast}</div>
      )}
    </div>
    </div>
  );
}
