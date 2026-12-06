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
  getCatalogEffects,
  getLastOverrides,
  isHM,
  loadHeroViews,
  rebuildHeroViews,
  type HeroView,
  type SkillView,
  getLastCatalog,
} from "./heroViews";
import { SkillDetail } from "./SkillDetail";
import { ActionFlowView } from "./ActionFlowView";
import { buildSkillFlow } from "./actionFlow";
import { CallModesTable, SkillHead, buildSections, callModesOf, gaugeInfoOf } from "./SkillUnitView";
import { ActionStagesTable } from "./ActionStagesTable";
import { namuStateOf } from "./namuCheck";
import { ReviewIcon, heroReviewState, opsReviewKey, useSkillReview } from "./review";
import { hasUpgradeLines } from "@/components/skill-ops-shared/skillEnhance";
import { ActiveFilterChips, EMPTY_FILTER, FilterPanel, type EffOpt, type FilterKey, type FilterState } from "./FilterPanel";

type SubTab = "edit" | "flow" | "check" | "v3";
const SUB_TABS: Array<[SubTab, string]> = [
  ["edit", "μ-Ops 편집"],
  ["flow", "발동 순서"],
  ["v3", "새 엔진 표현"],
  ["check", "(구)엔진"],
];

const norm = (t: string) => t.replace(/\s+/g, "");

/** 검색어가 걸린 스킬 (영웅 이름·진영이 걸리면 빈 배열 = 영웅 자체가 걸림) */
/** 도감·스탯 DB 와 같은 반짝이 (구세나 = 보라, 전설 스페셜 = 주황) */
function Sparkle({ rar }: { rar: string }) {
  const sp = rar === "구세나" ? { img: "sparkle-legend.png", g: "rgba(175,120,255,.62)" } : rar === "전설 스페셜" ? { img: "sparkle-special.webp", g: "rgba(255,160,90,.55)" } : null;
  if (!sp) return null;
  const mask = "radial-gradient(circle at 80% 20%,#000 0%,#000 30%,transparent 62%)";
  return (
    <>
      <div className="absolute inset-0 pointer-events-none" style={{ background: `radial-gradient(circle at 92% 7%,${sp.g} 0%,transparent 24%)`, mixBlendMode: "screen", opacity: 0.7 }} />
      <img src={`/encyclopedia/assets/${sp.img}`} alt="" className="absolute pointer-events-none" style={{ right: -1, top: -1, width: "58%", WebkitMaskImage: mask, maskImage: mask }} />
    </>
  );
}
/** 도감과 같은 유형 아이콘 */
const ROLE_ICON: Record<string, string> = {
  공격형: "/encyclopedia/assets/role-attack.webp",
  만능형: "/encyclopedia/assets/role-universal.webp",
  마법형: "/encyclopedia/assets/role-magic.webp",
  지원형: "/encyclopedia/assets/role-support.webp",
  방어형: "/encyclopedia/assets/role-defense.webp",
};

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
  const [filt, setFilt] = useState<FilterState>(EMPTY_FILTER);
  const [filtOpen, setFiltOpen] = useState(false);
  const toggleFilt = useCallback(
    (k: FilterKey, v: string) => setFilt((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] })),
    []
  );
  /** 스킬별 '확인 필요' 줄 수 = 새 분해기 + 엔진 컴파일로도 처리 안 되는 원문 줄 (14절과 같은 판정). 예전 '불가'(원문 글 규칙) 대신 */
  const [unres, setUnres] = useState<Map<string, number> | null>(null);
  const [sel, setSel] = useState("");
  const [formIdx, setFormIdx] = useState(0);
  const [skillId, setSkillId] = useState("");
  const [sub, setSub] = useState<SubTab>("edit");
  /** 스킬 강화 끔 (스킬 id → true = 끔). 기본은 모두 강화 (원문 칸 표시용) */
  const [enhOff, setEnhOff] = useState<Record<string, boolean>>({});
  /** 초월 = 영웅·형태마다 따로 (기본 6) */
  const [trMap, setTrMap] = useState<Record<string, number>>({});
  const [overrides, setOverrides] = useState<Record<string, HeroSkillMicroOpsOverride>>({});
  const [drafts, setDrafts] = useState<Record<string, EditableMicroOp[]>>({});
  const [focusOp, setFocusOp] = useState<{ id: string; n: number } | null>(null);
  const [timing, setTiming] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const { rv, setReview, err: rvErr } = useSkillReview();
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
  const trKey = hero && form ? `${hero.id}|${form.form}` : "";
  const tr = trMap[trKey] ?? 6;
  const setTr = (v: number) => trKey && setTrMap((m) => ({ ...m, [trKey]: v }));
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

  // 스킬별 보유 효과 (도감 키워드와 같은 기준: 원문 구성 applied_effect_ids + condition_effect_ids)
  const effData = useMemo(() => {
    const skillKw = new Map<string, string[]>();
    const heroKw = new Map<string, Set<string>>();
    const effOpts: EffOpt[] = [];
    if (!heroes) return { skillKw, heroKw, effOpts, effName: new Map<string, string>() };
    const effects = ((getLastCatalog()?.effects as Array<Record<string, unknown>>) || []).map((e) => ({
      id: String(e.id),
      name: String(e.name),
      cat: String(e.category || ""),
      co: Number(e.category_order ?? 99),
      eo: Number(e.effect_order ?? 99),
    }));
    const known = new Set(effects.map((e) => e.id));
    for (const h of heroes) {
      const hs = new Set<string>();
      for (const f of h.forms)
        for (const s of f.skills) {
          let comps: Array<Record<string, unknown>> = [];
          try {
            comps = JSON.parse(String(s.row.components_json || "[]"));
          } catch {
            comps = [];
          }
          const kw: string[] = [];
          for (const c of comps || [])
            for (const id of [...((c.applied_effect_ids as string[]) || []), ...((c.condition_effect_ids as string[]) || [])])
              if (known.has(String(id)) && !kw.includes(String(id))) kw.push(String(id));
          skillKw.set(String(s.row.id), kw);
          kw.forEach((k) => hs.add(k));
        }
      heroKw.set(h.id, hs);
    }
    const cnt = new Map<string, number>();
    heroKw.forEach((set) => set.forEach((k) => cnt.set(k, (cnt.get(k) ?? 0) + 1)));
    for (const e of effects.sort((a, b) => a.co - b.co || a.eo - b.eo)) if (cnt.get(e.id)) effOpts.push({ id: e.id, name: e.name, cat: e.cat, co: e.co, n: cnt.get(e.id)! });
    return { skillKw, heroKw, effOpts, effName: new Map(effects.map((e) => [e.id, e.name])) };
  }, [heroes]);

  const checkOf = (h: HeroView, k: string) =>
    k === "unres" ? unresOf(h) > 0 : k === "handmade" ? h.handMade > 0 : k === "namu" ? h.forms.some((f) => namuStateOf(String(f.id))?.ok === false) : k === "reviewed" ? heroReviewState(h, rv) === "done" : k === "unreviewed" ? heroReviewState(h, rv) !== "done" : h.forms.some((f) => f.skills.some((s) => timingKeysBySkill.has(String(s.row.id))));

  const results = useMemo(() => {
    return (heroes || []).flatMap((h) => {
      if (filt.rar.length && !filt.rar.includes(h.rar)) return [];
      if (filt.atk.length && !filt.atk.includes(h.atk)) return [];
      if (filt.role.length && !filt.role.includes(h.role)) return [];
      if (filt.eff.length && !filt.eff.every((e) => effData.heroKw.get(h.id)?.has(e))) return [];
      if (filt.check.length && !filt.check.every((k) => checkOf(h, k))) return [];
      const m = matchSkills(h, q);
      if (m === null) return [];
      return [{ h, skills: m }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroes, q, filt, effData, timingKeysBySkill, unres, rv]);

  // 선택지 옆 숫자 = 그 칸만 빼고 나머지 조건을 다 맞춘 영웅 수가 아니라, 단순히 그 값을 가진 전체 영웅 수
  const filtCounts = useMemo(() => {
    const c = { rar: {} as Record<string, number>, atk: {} as Record<string, number>, role: {} as Record<string, number>, check: {} as Record<string, number> };
    for (const h of heroes || []) {
      c.rar[h.rar] = (c.rar[h.rar] ?? 0) + 1;
      c.atk[h.atk] = (c.atk[h.atk] ?? 0) + 1;
      c.role[h.role] = (c.role[h.role] ?? 0) + 1;
      for (const k of ["unres", "handmade", "timing", "namu", "reviewed", "unreviewed"]) if (checkOf(h, k)) c.check[k] = (c.check[k] ?? 0) + 1;
    }
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heroes, unres, timingKeysBySkill, rv]);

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
    <div className="-mx-7 -mt-6 -mb-12 bg-[#e3e8ef] text-[#17263d]">
      <div className="px-4 pt-4 pb-5 space-y-3">
        <ActionStagesTable />
        <CallModesTable />
      </div>
    <div className="flex min-h-screen pl-4">
      {/* ── 왼쪽: 검색 ── */}
      <aside ref={asideRef} className="w-[320px] flex-none self-start bg-white border border-[#cfd8e3] rounded-xl shadow-[0_1px_4px_rgba(23,38,61,.10)] flex flex-col h-screen relative z-10">
        <div className="p-3 space-y-2 border-b border-[#e3e8ef]">
          <div className="text-[14px] font-extrabold flex items-center justify-between">
            <span>Dev · 스킬 ops 편집</span>
          </div>
          <div className="flex gap-1.5 items-start">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="영웅 · 스킬 · 효과 · 원문 검색"
                className="w-full pl-8 pr-2 py-1.5 text-[13px] border border-[#d5dde8] rounded-lg focus:outline-none focus:border-[#2f6fed]"
              />
            </div>
            <FilterPanel open={filtOpen} setOpen={setFiltOpen} f={filt} onToggle={toggleFilt} onReset={() => setFilt(EMPTY_FILTER)} counts={filtCounts} effOpts={effData.effOpts} />
          </div>
          <ActiveFilterChips f={filt} effName={(id) => effData.effName.get(id) ?? id} onToggle={toggleFilt} onReset={() => setFilt(EMPTY_FILTER)} />
          <div className="text-[12px]">{`${results.length}/${(heroes || []).length}명`}{q.trim() ? ` · 스킬 ${results.reduce((n, r) => n + r.skills.length, 0)}개 걸림` : ""}</div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {results.map(({ h, skills }) => (
            <div key={h.id} className={`border-b border-[#eef1f5] ${h.id === sel ? "bg-[#e8f0fe]" : ""}`}>
              <div onClick={() => pick(h)} className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${h.id === sel ? "" : "hover:bg-[#f6f8fa]"}`}>
                <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                  {h.img && <img src={h.img} alt="" className="w-full h-full object-cover" loading="lazy" />}
                  <Sparkle rar={h.rar} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-bold truncate">
                    {h.name}
                    {h.forms.some((f) => f.form === "각성") && <span className="ml-1 text-[10px] px-1 rounded bg-[#ede9fe] text-[#6d28d9] align-middle">각성</span>}
                    {h.forms.some((f) => namuStateOf(String(f.id))?.ok === false) && (
                      <span
                        className="ml-1 text-[10px] px-1 rounded border border-[#fca5a5] text-[#b42318] align-middle"
                        title={h.forms.filter((f) => namuStateOf(String(f.id))?.ok === false).map((f) => `${f.form}: ${namuStateOf(String(f.id))!.why}`).join("\n")}
                      >
                        나무위키 X
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] truncate">
                    {h.rar} · {h.role} · {h.atk}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <ReviewIcon st={heroReviewState(h, rv)} />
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
                      {rv[opsReviewKey(h.id, h.forms[fi].form, s.row.slot, s.row.name)] && <span className="ml-1 text-[#1a7f37] font-bold">✓</span>}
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
            <section className="bg-white border border-[#cfd8e3] rounded-xl shadow-[0_1px_4px_rgba(23,38,61,.10)] px-4 py-3 flex flex-wrap items-center gap-4">
              {/* 사진 = 도감처럼 반짝이 + 왼쪽 아래 유형 아이콘 (사용자 2026-12-06) */}
              <div className="relative w-[84px] h-[84px] rounded-xl overflow-hidden bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee] flex-none">
                {(form.img || hero.img) && <img src={form.img || hero.img} alt="" className="w-full h-full object-cover" />}
                <Sparkle rar={hero.rar} />
                {ROLE_ICON[hero.role] && <img src={ROLE_ICON[hero.role]} alt={hero.role} title={hero.role} className="absolute left-[3px] bottom-[3px] w-[26%] pointer-events-none" />}
              </div>
              <div className="min-w-0">
                <div className="text-[19px] font-extrabold leading-tight">{hero.name}</div>
                <div className="text-[12.5px]">
                  {hero.rar} · {hero.role} · {hero.atk} · {hero.fac}
                </div>
              </div>
            </section>

            {/* 형태 스위치·초월 슬라이더 = 스킬 버튼 위 한 줄 (사용자 2026-12-06) */}
            <div className="flex flex-wrap items-center gap-3">
              {hero.forms.length > 1 && (
                <div className="inline-flex h-[32px] rounded-lg border border-[#cfd8e3] overflow-hidden bg-white">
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
                      {namuStateOf(String(f.id)) && (
                        <span className="ml-1 text-[10.5px] font-semibold opacity-80" title={namuStateOf(String(f.id))!.why}>
                          {namuStateOf(String(f.id))!.ok === false ? "· 나무위키 X" : "· DB 유지"}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {/* 초월 = 도감과 같은 슬라이더 (영웅·형태마다 따로 기억) */}
              <div className="w-[320px] h-[32px] px-3 flex items-center gap-3 bg-white border border-[#cfd8e3] rounded-lg">
                <span className="text-[12px] flex-none">초월</span>
                <input
                  type="range"
                  min={0}
                  max={12}
                  step={1}
                  value={tr}
                  onChange={(e) => setTr(Number(e.target.value))}
                  className="dso-range flex-1 min-w-0"
                  style={{ ["--p" as string]: `${(tr / 12) * 100}%` }}
                />
                <b className="text-[13px] flex-none w-[44px] text-right">{tr}초월</b>
              </div>
            </div>

            {/* 스킬 탭 */}
            <nav className="flex flex-wrap gap-1.5">
              {form.skills.map((s) => {
                const on = skill?.row.id === s.row.id;
                const nT = timingKeysBySkill.get(String(s.row.id)) ?? 0;
                const dirty = overrides[String(s.row.id)]?.dirty || Number(s.row.micro_ops_dirty) === 1;
                // 효과 필터로 찾았으면 그 효과를 가진 스킬을 살짝 강조
                const effHit = filt.eff.filter((e) => effData.skillKw.get(String(s.row.id))?.includes(e));
                return (
                  <button
                    key={String(s.row.id)}
                    onClick={() => {
                      setSkillId(String(s.row.id));
                      setFocusOp(null);
                    }}
                    className={`flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-lg border text-left ${on ? "border-[#2f6fed] bg-[#e8f0fe]" : effHit.length ? "border-[#f1c27a] bg-[#fff8eb] hover:bg-[#fff1d6]" : "border-[#d5dde8] bg-white hover:bg-[#f6f8fa]"} ${effHit.length ? "ring-2 ring-[#f5b544]/60" : ""}`}
                  >
                    {s.row.icon_path ? (
                      <img src={String(s.row.icon_path)} alt="" className="w-8 h-8 rounded-md object-cover bg-[#0f172a]" loading="lazy" />
                    ) : (
                      <div className="w-8 h-8 rounded-md bg-[#eef2f7]" />
                    )}
                    <span className="leading-tight">
                      <span className="block text-[11.5px]">{SLOT_LABEL[s.row.slot] || s.row.slot}</span>
                      <b className="block text-[13px]">{s.row.name}</b>
                      {effHit.length > 0 && <span className="block text-[10.5px] font-bold text-[#b45309]">{effHit.map((e) => effData.effName.get(e)).join(" · ")}</span>}
                    </span>
                    {(() => {
                      // 검토 체크 (글씨 없이 체크 표시만, 누르면 탭 선택 없이 토글)
                      const rk = opsReviewKey(hero.id, form.form, s.row.slot, s.row.name);
                      const done = !!rv[rk];
                      return (
                        <span
                          role="checkbox"
                          aria-checked={done}
                          title={done ? "검토 완료 (누르면 해제)" : "검토 완료로 표시"}
                          onClick={(e) => {
                            e.stopPropagation();
                            setReview(rk, !done);
                          }}
                          className={`w-[18px] h-[18px] flex-none rounded border-2 flex items-center justify-center text-[12px] font-black leading-none ${done ? "bg-[#1a7f37] border-[#1a7f37] text-white" : "bg-white border-[#b6c0cc] text-transparent hover:border-[#1a7f37]"}`}
                        >
                          ✓
                        </span>
                      );
                    })()}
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
              <section className="bg-white border border-[#cfd8e3] rounded-xl shadow-[0_1px_4px_rgba(23,38,61,.10)]">
                <div className="flex flex-wrap items-center gap-1 px-3 pt-2 border-b border-[#e3e8ef]">
                  {SUB_TABS.map(([k, l]) => (
                    <React.Fragment key={k}>
                    <button
                      key={k}
                      onClick={() => setSub(k)}
                      className={`px-3 py-1.5 text-[13.5px] font-bold border-b-2 -mb-px ${k === "check" ? "font-medium " : ""}${sub === k ? (k === "check" ? "border-[#9aa4b2] text-[#57606a]" : "border-[#2f6fed] text-[#1d4ed8]") : k === "check" ? "border-transparent text-[#9aa4b2]" : "border-transparent"}`}
                    >
                      {l}
                      {k === "flow" && flow && flow.items.some((f) => f.chosen) && <span className="ml-1">●</span>}
                    </button>
                    </React.Fragment>
                  ))}
                    {(() => {
                      const rk = opsReviewKey(hero.id, form.form, skill.row.slot, skill.row.name);
                      const on = !!rv[rk];
                      return (
                        <label className={`ml-2 mb-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer text-[13px] font-bold ${on ? "border-[#86d3a0] bg-[#dcfce7] text-[#1a7f37]" : "border-[#d0d7de] bg-white"}`}>
                          <input type="checkbox" checked={on} onChange={(e) => setReview(rk, e.target.checked)} className="w-4 h-4 accent-[#1a7f37]" />
                          검토 완료
                          {rvErr && <span className="text-[11.5px] text-[#b42318] font-semibold">{rvErr}</span>}
                        </label>
                      );
                    })()}

                </div>
                <div className="p-3">
                  {/* 스킬 강화 on/off: 각성 형태는 각성기만 (나머지는 항상 강화), 6성은 강화 줄 있는 스킬 전부 (사용자 2026-12-06) */}
                  {sub === "edit" &&
                    (() => {
                      const togg = form.skills.filter((x) => hasUpgradeLines(String(x.row.components_json)) && (form.form !== "각성" || x.row.slot === "awakening"));
                      if (!togg.length) return null;
                      return (
                        <div className="mb-3 flex flex-wrap items-center gap-1.5">
                          <b className="mr-1 text-[13px]">스킬 강화</b>
                          {togg.map((x) => {
                            const id = String(x.row.id);
                            const on = !enhOff[id];
                            const cur = id === String(skill.row.id);
                            return (
                              <button
                                key={id}
                                type="button"
                                onClick={() => setEnhOff((m) => ({ ...m, [id]: on }))}
                                className={`inline-flex items-center gap-1.5 pl-2 pr-1 py-0.5 rounded-full border text-[12.5px] font-semibold ${cur ? "ring-2 ring-[#2f6fed]/35" : ""} ${on ? "border-[#86d3a0] bg-[#ecfdf3] text-[#047857]" : "border-[#d0d7de] bg-white text-[#57606a]"}`}
                              >
                                {SLOT_LABEL[x.row.slot] || x.row.slot}
                                <span className={`px-1.5 rounded-full text-[11px] font-bold ${on ? "bg-[#10b981] text-white" : "bg-[#e5e7eb] text-[#57606a]"}`}>{on ? "ON" : "OFF"}</span>
                              </button>
                            );
                          })}
                        </div>
                      );
                    })()}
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
                      skillEnhanced={!enhOff[String(skill.row.id)]}
                      siblings={form.skills.map((x) => ({ name: String(x.row.name), slot: String(x.row.slot), kind: (x.row as { kind?: string | null }).kind ?? null }))}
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
                      sections={flow ? buildSections({ flow, slot: String(skill.row.slot), raw: skill.text, saving: savingKey, onSave: saveTiming, gauge: gaugeInfoOf(form.skills.map((x) => ({ slot: String(x.row.slot), raw: x.text }))) }) : undefined}
                      onSaved={(ov) => {
                        setOverrides(ov);
                        const hs = rebuildHeroViews(ov);
                        if (hs) setHeroes(hs);
                      }}
                      onToast={setToast}
                    />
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
