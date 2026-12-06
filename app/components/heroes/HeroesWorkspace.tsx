"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, DownloadCloud, Edit3, ExternalLink, RotateCcw, Save, Search, Sliders, Sparkles } from "lucide-react";
import {
  AccessoryItem,
  ARMOR_MAIN_OPTIONS,
  calculateFinalHeroStats,
  calculateHeroStats,
  createDefaultLoadout,
  EMPTY_SUB_OPTIONS,
  GEAR_MAX_FIXED,
  GearSetItem,
  HeroLoadoutConfig,
  maxPotentialLevel,
  PetItem,
  PetPotentialItem,
  PetPotentialSlot,
  PotentialsData,
  SubOptionTotals,
  TranscendenceEntry,
  WEAPON_MAIN_OPTIONS,
} from "@/lib/growth";
import { ParsedDamageTerm, ParsedSkillComponent, parseSkillBlock } from "@/lib/skillParser";
import SkillCardDisplay, { GlossaryDictItem } from "@/components/decks/SkillCardDisplay";
import HeroStatTable from "@/components/heroes/HeroStatTable";
import SkillMicroOpsPanel from "@/components/heroes/SkillMicroOpsPanel";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";

export interface HeroListItem {
  id: string;
  name: string;
  role: string;
  rarity_code: number;
  rarity_label: string;
  legendary_tier: number | null;
  faction: string;
  weapon_type: number | null;
  attack_type: string;
  image_path: string | null;
  namu_url: string | null;
  review_status: string;
  notes: string;
  forms: Array<{ id: string; hero_id: string; form: string; image_path: string | null }>;
  skills: Array<{
    id: string;
    form_id: string;
    hero_id: string;
    slot: string;
    kind: string;
    name: string;
    cooldown_seconds: number | null;
    awakening_gauge_cost: number | null;
    icon_path: string | null;
  }>;
}

interface FormDetail {
  id: string;
  hero_id: string;
  form: string;
  image_path: string | null;
  base_stats_json: string;
  transcendence_json: string;
  potentials_json: string;
  review_status: string;
}

interface SkillComponent {
  section?: string;
  section_level?: number | null;
  target_selector_text?: string;
  source_text?: string;
  damage_components?: ParsedDamageTerm[];
  attack_forms?: string[];
  parameters?: Array<{ type: string; value: number | string; unit: string }>;
}

interface SkillDetail {
  id: string;
  form_id: string;
  hero_id: string;
  sort_order: number;
  slot: string;
  kind: string;
  name: string;
  cooldown_seconds: number | null;
  awakening_gauge_cost: number | null;
  icon_path: string | null;
  components_json: string;
  raw_excerpt: string;
  review_status: string;
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function HeroesWorkspace({
  heroes,
  gearSets = [],
  accessories = [],
  pets = [],
  petPotentials = [],
  initialFocus,
  onReloadHeroes,
}: {
  heroes: HeroListItem[];
  gearSets?: GearSetItem[];
  accessories?: AccessoryItem[];
  pets?: PetItem[];
  petPotentials?: PetPotentialItem[];
  initialFocus?: { heroId: string; formName?: string; skillId?: string; nonce: number } | null;
  onReloadHeroes: () => void;
}) {
  const [query, setQuery] = useState("");
  const [rarityFilter, setRarityFilter] = useState("전체");
  const [roleFilter, setRoleFilter] = useState("전체");
  const [dirtyOnly, setDirtyOnly] = useState(false);
  const [microOpsOverrides, setMicroOpsOverrides] = useState<Record<string, HeroSkillMicroOpsOverride>>({});
  const [selectedId, setSelectedId] = useState<string>("");
  const [highlightSkillId, setHighlightSkillId] = useState<string | null>(null);

  const [detailHero, setDetailHero] = useState<HeroListItem | null>(null);
  const [forms, setForms] = useState<FormDetail[]>([]);
  const [skills, setSkills] = useState<SkillDetail[]>([]);
  const [effectGlossary, setEffectGlossary] = useState<GlossaryDictItem[]>([]);
  const [activeFormName, setActiveFormName] = useState<string>("6성");

  // Growth calculator controls
  const [transcendence, setTranscendence] = useState<number>(6);
  const [potAtk, setPotAtk] = useState<number>(0);
  const [potDef, setPotDef] = useState<number>(0);
  const [potHp, setPotHp] = useState<number>(0);

  // Gear / Accessory / Pet loadout simulation (+15 / 6★ max)
  const [showLoadout, setShowLoadout] = useState<boolean>(false);
  const [loadout, setLoadout] = useState<HeroLoadoutConfig>(() => createDefaultLoadout());

  // Edit states
  const [heroReview, setHeroReview] = useState("");
  const [heroNotes, setHeroNotes] = useState("");
  const [heroFaction, setHeroFaction] = useState("");
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [skillDraft, setSkillDraft] = useState<{
    name: string;
    cooldownSeconds: string;
    awakeningGaugeCost: string;
    rawExcerpt: string;
    reviewStatus: string;
    parsedComponents?: ParsedSkillComponent[];
  }>({ name: "", cooldownSeconds: "", awakeningGaugeCost: "", rawExcerpt: "", reviewStatus: "" });
  const [showImporter, setShowImporter] = useState(false);
  const [impUrl, setImpUrl] = useState("");
  const [impName, setImpName] = useState("");
  const [impHeroId, setImpHeroId] = useState("");
  const [impFaction, setImpFaction] = useState("심연의 사도");
  const [impRarity, setImpRarity] = useState("전설 스페셜");
  const [impForm, setImpForm] = useState("각성");
  const [impBusy, setImpBusy] = useState(false);
  const [toast, setToast] = useState("");

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  useEffect(() => {
    if (initialFocus?.heroId) {
      setSelectedId(initialFocus.heroId);
      if (initialFocus.formName) setActiveFormName(initialFocus.formName);
      if (initialFocus.skillId) setHighlightSkillId(initialFocus.skillId);
      return;
    }
    if (!selectedId && heroes.length > 0) {
      const sunran = heroes.find((h) => h.name === "선란") || heroes[0];
      setSelectedId(sunran.id);
    }
  }, [heroes, selectedId, initialFocus]);

  useEffect(() => {
    if (!selectedId) return;
    (async () => {
      const res = await fetch(`/api/heroes/${selectedId}`);
      if (!res.ok) return;
      const data = await res.json();
      setDetailHero(data.hero);
      setHeroReview(data.hero.review_status || "");
      setHeroNotes(data.hero.notes || "");
      setHeroFaction(data.hero.faction || "");
      const fList: FormDetail[] = data.forms || [];
      setForms(fList);
      setSkills(data.skills || []);
      setEffectGlossary(data.effectGlossary || []);
      const desiredForm =
        initialFocus && initialFocus.heroId === selectedId && initialFocus.formName
          ? fList.find((f) => f.form === initialFocus.formName)?.form
          : undefined;
      const hasAwk = fList.some((f) => f.form === "각성");
      setActiveFormName(desiredForm || (hasAwk ? "각성" : fList[0]?.form || "6성"));
      setEditingSkillId(null);

      if (initialFocus && initialFocus.heroId === selectedId && initialFocus.skillId) {
        const targetSkillId = initialFocus.skillId;
        setTimeout(() => {
          const el = document.getElementById(`skill-${targetSkillId}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 120);
        setTimeout(() => setHighlightSkillId(null), 2600);
      }
    })();
  }, [selectedId, initialFocus]);

  useEffect(() => {
    fetch("/api/heroes/micro-ops")
      .then((r) => r.json())
      .then((raw) => {
        const d = raw as { overrides?: Record<string, HeroSkillMicroOpsOverride> };
        if (d.overrides) setMicroOpsOverrides(d.overrides);
      })
      .catch(() => {});
  }, []);

  const dirtyHeroIds = useMemo(() => {
    const s = new Set<string>();
    for (const ov of Object.values(microOpsOverrides)) {
      if (ov.dirty && ov.heroId) s.add(ov.heroId);
    }
    return s;
  }, [microOpsOverrides]);

  const filteredHeroes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return heroes.filter((h) => {
      if (dirtyOnly && !dirtyHeroIds.has(h.id)) return false;
      if (rarityFilter !== "전체" && h.rarity_label !== rarityFilter) return false;
      if (roleFilter !== "전체" && h.role !== roleFilter) return false;
      if (!q) return true;
      return h.name.toLowerCase().includes(q) || (h.faction || "").toLowerCase().includes(q);
    });
  }, [heroes, query, rarityFilter, roleFilter, dirtyOnly, dirtyHeroIds]);

  const activeForm = useMemo(
    () => forms.find((f) => f.form === activeFormName) || forms[0] || null,
    [forms, activeFormName]
  );

  const calcResult = useMemo(() => {
    if (!activeForm || !detailHero) return null;
    const baseStats = safeJson<Record<string, number | null>>(activeForm.base_stats_json, {});
    const transcendenceStats = safeJson<TranscendenceEntry[]>(activeForm.transcendence_json, []);
    const potentials = safeJson<PotentialsData>(activeForm.potentials_json, {
      stage_rules: [],
      levels: [],
    });
    return calculateHeroStats({
      weaponType: detailHero.weapon_type,
      baseStats,
      transcendenceStats,
      potentials,
      transcendence,
      potentialSelections: { attack: potAtk, defense: potDef, hp: potHp },
    });
  }, [activeForm, detailHero, transcendence, potAtk, potDef, potHp]);

  const finalCalc = useMemo(() => {
    if (!activeForm || !detailHero) return null;
    const baseStats = safeJson<Record<string, number | null>>(activeForm.base_stats_json, {});
    const transcendenceStats = safeJson<TranscendenceEntry[]>(activeForm.transcendence_json, []);
    const potentials = safeJson<PotentialsData>(activeForm.potentials_json, {
      stage_rules: [],
      levels: [],
    });
    return calculateFinalHeroStats({
      weaponType: detailHero.weapon_type,
      baseStats,
      transcendenceStats,
      potentials,
      transcendence,
      potentialSelections: { attack: potAtk, defense: potDef, hp: potHp },
      loadout,
      gearSets,
      accessories,
      pets,
    });
  }, [activeForm, detailHero, transcendence, potAtk, potDef, potHp, loadout, gearSets, accessories, pets]);

  const maxPot = useMemo(() => {
    if (!activeForm) return 0;
    const potentials = safeJson<PotentialsData>(activeForm.potentials_json, {
      stage_rules: [],
      levels: [],
    });
    return maxPotentialLevel(potentials, transcendence);
  }, [activeForm, transcendence]);

  const activeSkills = useMemo(
    () => (activeForm ? skills.filter((s) => s.form_id === activeForm.id) : []),
    [skills, activeForm]
  );

  async function saveHeroMeta() {
    if (!detailHero) return;
    await fetch(`/api/heroes/${detailHero.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target: "hero",
        faction: heroFaction,
        reviewStatus: heroReview,
        notes: heroNotes,
      }),
    });
    showToast(`'${detailHero.name}' 기본 정보가 DB에 저장되었습니다.`);
    onReloadHeroes();
  }

  async function saveSkillEdit(skillId: string) {
    if (!detailHero) return;
    await fetch(`/api/heroes/${detailHero.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target: "skill",
        skillId,
        name: skillDraft.name,
        cooldownSeconds:
          skillDraft.cooldownSeconds.trim() === "" ? null : Number(skillDraft.cooldownSeconds),
        awakeningGaugeCost:
          skillDraft.awakeningGaugeCost.trim() === "" ? null : Number(skillDraft.awakeningGaugeCost),
        rawExcerpt: skillDraft.rawExcerpt,
        components: skillDraft.parsedComponents,
        reviewStatus: skillDraft.reviewStatus,
      }),
    });
    setEditingSkillId(null);
    const res = await fetch(`/api/heroes/${detailHero.id}`);
    const data = await res.json();
    setSkills(data.skills || []);
    showToast("스킬 정보가 DB에 업데이트되었습니다.");
    onReloadHeroes();
  }

  async function importFromNamu() {
    if (!impUrl.trim() || !impName.trim()) return;
    setImpBusy(true);
    try {
      const res = await fetch("/api/namu-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "fetch_namu",
          namuUrlOrTitle: impUrl,
          heroId: impHeroId || `kr-${Date.now()}`,
          heroName: impName,
          faction: impFaction,
          rarityLabel: impRarity,
          formName: impForm,
          save: true,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast(`'${impName} (${impForm})' 스킬 ${data.skillCount}개를 사족 없이 파싱·저장했습니다!`);
        setShowImporter(false);
        onReloadHeroes();
        setSelectedId(data.heroId);
      } else {
        showToast(`파싱 실패: ${data.error}`);
      }
    } finally {
      setImpBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left Roster */}
      <div className="lg:col-span-4 panel-card p-3.5 space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:flex lg:flex-col">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-slate-800">영웅 DB ({heroes.length}명)</span>
          <button
            onClick={() => setShowImporter(!showImporter)}
            className="px-2.5 py-1 rounded-lg bg-[#17263d] text-[#efcf8d] text-[11px] font-bold flex items-center gap-1"
          >
            <DownloadCloud className="w-3.5 h-3.5" /> 나무위키 파싱·추가
          </button>
        </div>

        {showImporter && (
          <div className="p-3 rounded-xl bg-slate-50 border border-blue-200 space-y-2 text-xs">
            <div className="font-bold text-slate-800">나무위키 표 전용 파서 (사족 원천 차단)</div>
            <input
              value={impUrl}
              onChange={(e) => setImpUrl(e.target.value)}
              placeholder="URL 또는 문서명 (예: 밀리아(세븐나이츠 리버스)/각성)"
              className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <input
                value={impName}
                onChange={(e) => setImpName(e.target.value)}
                placeholder="영웅 이름 (예: 밀리아)"
                className="px-2.5 py-1.5 rounded border border-slate-300 bg-white"
              />
              <select
                value={impHeroId}
                onChange={(e) => {
                  const hid = e.target.value;
                  setImpHeroId(hid);
                  const found = heroes.find((h) => h.id === hid);
                  if (found) {
                    setImpName(found.name);
                    setImpFaction(found.faction || "");
                    setImpRarity(found.rarity_label);
                  }
                }}
                className="px-2 py-1.5 rounded border border-slate-300 bg-white"
              >
                <option value="">+ 신규 영웅 등록</option>
                {heroes.map((h) => (
                  <option key={h.id} value={h.id}>
                    기존: {h.name} ({h.id})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                value={impFaction}
                onChange={(e) => setImpFaction(e.target.value)}
                placeholder="진영"
                className="px-2 py-1 rounded border border-slate-300 bg-white"
              />
              <select
                value={impRarity}
                onChange={(e) => setImpRarity(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 bg-white"
              >
                <option value="전설 스페셜">전설 스페셜</option>
                <option value="구세나">구세나</option>
                <option value="전설">전설</option>
                <option value="희귀">희귀</option>
              </select>
              <select
                value={impForm}
                onChange={(e) => setImpForm(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 bg-white"
              >
                <option value="각성">각성</option>
                <option value="6성">6성</option>
              </select>
            </div>
            <button
              disabled={impBusy || !impUrl.trim() || !impName.trim()}
              onClick={importFromNamu}
              className="w-full py-1.5 rounded-lg bg-blue-600 text-white font-bold"
            >
              {impBusy ? "나무위키 표 읽는 중..." : "사족 제거 후 DB에 즉시 저장"}
            </button>
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="영웅 이름 또는 소속 진영 검색..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={rarityFilter}
            onChange={(e) => setRarityFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-slate-50"
          >
            <option value="전체">등급: 전체 ({heroes.length})</option>
            <option value="구세나">구세나</option>
            <option value="전설 스페셜">전설 스페셜</option>
            <option value="전설">전설</option>
            <option value="희귀">희귀</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-slate-50"
          >
            <option value="전체">역할군: 전체</option>
            <option value="공격형">공격형</option>
            <option value="마법형">마법형</option>
            <option value="방어형">방어형</option>
            <option value="지원형">지원형</option>
            <option value="만능형">만능형</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setDirtyOnly((v) => !v)}
          className={`w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold transition flex items-center justify-between ${
            dirtyOnly
              ? "bg-amber-100 border-amber-400 text-amber-900"
              : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
          }`}
        >
          <span>Micro-Ops 수정됨(Dirty)만 보기</span>
          <span className="px-1.5 py-0.5 rounded bg-white/80 text-[10px] font-extrabold">
            {dirtyHeroIds.size}명
          </span>
        </button>

        <div className="max-h-[680px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
          {filteredHeroes.map((h) => {
            const hasAwk = h.forms?.some((f) => f.form === "각성");
            const isSel = h.id === selectedId;
            return (
              <button
                key={h.id}
                onClick={() => setSelectedId(h.id)}
                className={`w-full px-3 py-2 flex items-center gap-3 text-left transition ${
                  isSel ? "bg-blue-50" : "hover:bg-slate-50"
                }`}
              >
                {h.image_path ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={h.image_path}
                    alt={h.name}
                    className="w-10 h-10 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-slate-200 grid place-items-center text-xs font-bold text-slate-600 shrink-0">
                    {h.name.slice(0, 2)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-900 truncate">{h.name}</span>
                    {hasAwk && (
                      <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                        각성
                      </span>
                    )}
                    {dirtyHeroIds.has(h.id) && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold">
                        DIRTY
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {h.rarity_label} · {h.role} · {h.attack_type}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Detail + Growth Calculator + Skills Editor */}
      <div className="lg:col-span-8 space-y-4">
        {detailHero ? (
          <>
            {/* Hero Header */}
            <div className="panel-card p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  {detailHero.image_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={detailHero.image_path}
                      alt={detailHero.name}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-200 bg-slate-100"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-slate-200 grid place-items-center font-extrabold text-slate-600">
                      {detailHero.name}
                    </div>
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 text-xs font-bold">
                        {detailHero.rarity_label}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-semibold">
                        {detailHero.role} ({detailHero.attack_type})
                      </span>
                      {detailHero.namu_url && (
                        <a
                          href={detailHero.namu_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline ml-1"
                        >
                          나무위키 원문 <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <h2 className="text-2xl font-extrabold text-slate-900 mt-1">{detailHero.name}</h2>
                  </div>
                </div>

                {/* Form Toggle */}
                <div className="flex items-center gap-2">
                  {forms.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setActiveFormName(f.form)}
                      className={`px-4 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                        activeFormName === f.form
                          ? "bg-[#17263d] text-white border-[#17263d]"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {f.form}
                    </button>
                  ))}
                </div>
              </div>

              {toast && (
                <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {toast}
                </div>
              )}

              {/* Quick DB Meta Edit */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">소속 진영</label>
                  <input
                    value={heroFaction}
                    onChange={(e) => setHeroFaction(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">검수 상태</label>
                  <select
                    value={heroReview}
                    onChange={(e) => setHeroReview(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                  >
                    <option value="미검수">미검수</option>
                    <option value="계수 확인 필요">계수 확인 필요</option>
                    <option value="검수 완료">검수 완료</option>
                  </select>
                </div>
                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">영웅 비고 / 세팅 메모</label>
                  <input
                    value={heroNotes}
                    onChange={(e) => setHeroNotes(e.target.value)}
                    placeholder="예: 길드전 주력 속공 딜러, 공식 공지 대조 완료"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <div className="md:col-span-2 flex items-end">
                  <button
                    onClick={saveHeroMeta}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" /> 저장
                  </button>
                </div>
              </div>
            </div>

            {/* Growth & Potential Calculator */}
            {calcResult && (
              <div className="panel-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-blue-600" />
                    Lv.30 +5 성장 · 초월 · 잠재능력 스탯 계산기 ({activeFormName})
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    검증된 내림 공식 적용 · 잠재 해금 상한 Lv.{maxPot}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>초월 단계</span>
                      <span className="text-blue-600">{transcendence}초월</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      value={transcendence}
                      onChange={(e) => setTranscendence(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>공격력 잠재</span>
                      <span className="text-blue-600">
                        Lv.{calcResult.clampedLevels.attack} (+{calcResult.selectedBonuses.attack})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={calcResult.clampedLevels.attack}
                      disabled={maxPot === 0}
                      onChange={(e) => setPotAtk(Math.min(Number(e.target.value), maxPot))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>방어력 잠재</span>
                      <span className="text-blue-600">
                        Lv.{calcResult.clampedLevels.defense} (+{calcResult.selectedBonuses.defense})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={calcResult.clampedLevels.defense}
                      disabled={maxPot === 0}
                      onChange={(e) => setPotDef(Math.min(Number(e.target.value), maxPot))}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>생명력 잠재</span>
                      <span className="text-blue-600">
                        Lv.{calcResult.clampedLevels.hp} (+{calcResult.selectedBonuses.hp})
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      value={calcResult.clampedLevels.hp}
                      disabled={maxPot === 0}
                      onChange={(e) => setPotHp(Math.min(Number(e.target.value), maxPot))}
                      className="w-full"
                    />
                  </div>
                </div>

                <HeroStatTable
                  values={{
                    attackLabel: detailHero.weapon_type === 102 ? "마법 공격력" : "물리 공격력",
                    attack: calcResult.stats[calcResult.attackField],
                    defense: calcResult.stats.defense,
                    hp: calcResult.stats.hp,
                    speed: calcResult.stats.speed,
                    crit_rate: calcResult.stats.crit_rate,
                    crit_damage: calcResult.stats.crit_damage,
                    weak_attack_rate: calcResult.stats.weak_attack_rate,
                    block_rate: calcResult.stats.block_rate,
                    effect_hit: calcResult.stats.effect_hit,
                    effect_resist: calcResult.stats.effect_resist,
                    damage_reduction: calcResult.stats.damage_reduction,
                    damage_amplification: calcResult.stats.damage_amplification ?? calcResult.stats.penetration ?? 0,
                  }}
                />

                {/* Collapsible Gear / Accessory / Pet Simulator (+15 / 6★ Max) */}
                {finalCalc && gearSets.length > 0 && (
                  <div className="pt-3 border-t border-slate-200/80 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        onClick={() => setShowLoadout((v) => !v)}
                        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition"
                      >
                        {showLoadout ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        장비(+15) · 장신구(4~6성 풀강) · 펫(6성+5) 최종 스탯 시뮬레이터
                      </button>

                      {showLoadout && (
                        <button
                          onClick={() => setLoadout(createDefaultLoadout())}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800 px-2 py-1 rounded border border-slate-200 bg-white"
                        >
                          <RotateCcw className="w-3 h-3" /> 기본 세팅 초기화
                        </button>
                      )}
                    </div>

                    {showLoadout && (
                      <div className="space-y-3 bg-slate-50/80 p-3.5 rounded-xl border border-slate-200">
                        {/* 4 Gear Slots (2 Weapons + 2 Armors) */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {([0, 1] as const).map((idx) => {
                            const slot = loadout.weapons[idx];
                            return (
                              <div
                                key={`w-${idx}`}
                                className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                                  <span>무기 {idx + 1} (6성 +15)</span>
                                  <span className="text-blue-600">고정 공 +{GEAR_MAX_FIXED.weaponAtk}</span>
                                </div>
                                <div className="grid grid-cols-12 gap-1.5">
                                  <select
                                    value={slot.setId}
                                    onChange={(e) => {
                                      const next = [...loadout.weapons] as [typeof slot, typeof slot];
                                      next[idx] = { ...slot, setId: e.target.value };
                                      setLoadout({ ...loadout, weapons: next });
                                    }}
                                    className="col-span-4 px-2 py-1 rounded border border-slate-200 text-xs font-semibold bg-slate-50"
                                  >
                                    {gearSets.map((gs) => (
                                      <option key={gs.id} value={gs.id}>
                                        {gs.name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={slot.mainOptionKey}
                                    onChange={(e) => {
                                      const opt = WEAPON_MAIN_OPTIONS.find((o) => o.key === e.target.value);
                                      const next = [...loadout.weapons] as [typeof slot, typeof slot];
                                      next[idx] = {
                                        ...slot,
                                        mainOptionKey: e.target.value,
                                        mainOptionValue: opt ? opt.defaultValue : slot.mainOptionValue,
                                      };
                                      setLoadout({ ...loadout, weapons: next });
                                    }}
                                    className="col-span-5 px-2 py-1 rounded border border-slate-200 text-xs bg-white"
                                  >
                                    {WEAPON_MAIN_OPTIONS.map((o) => (
                                      <option key={o.key} value={o.key}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    value={slot.mainOptionValue}
                                    onChange={(e) => {
                                      const next = [...loadout.weapons] as [typeof slot, typeof slot];
                                      next[idx] = { ...slot, mainOptionValue: Number(e.target.value) || 0 };
                                      setLoadout({ ...loadout, weapons: next });
                                    }}
                                    className="col-span-3 px-2 py-1 rounded border border-slate-200 text-xs font-bold text-right"
                                  />
                                </div>
                              </div>
                            );
                          })}

                          {([0, 1] as const).map((idx) => {
                            const slot = loadout.armors[idx];
                            return (
                              <div
                                key={`a-${idx}`}
                                className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5"
                              >
                                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                                  <span>방어구 {idx + 1} (6성 +15)</span>
                                  <span className="text-emerald-700">
                                    방 +{GEAR_MAX_FIXED.armorDef} · 생 +{GEAR_MAX_FIXED.armorHp.toLocaleString()}
                                  </span>
                                </div>
                                <div className="grid grid-cols-12 gap-1.5">
                                  <select
                                    value={slot.setId}
                                    onChange={(e) => {
                                      const next = [...loadout.armors] as [typeof slot, typeof slot];
                                      next[idx] = { ...slot, setId: e.target.value };
                                      setLoadout({ ...loadout, armors: next });
                                    }}
                                    className="col-span-4 px-2 py-1 rounded border border-slate-200 text-xs font-semibold bg-slate-50"
                                  >
                                    {gearSets.map((gs) => (
                                      <option key={gs.id} value={gs.id}>
                                        {gs.name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    value={slot.mainOptionKey}
                                    onChange={(e) => {
                                      const opt = ARMOR_MAIN_OPTIONS.find((o) => o.key === e.target.value);
                                      const next = [...loadout.armors] as [typeof slot, typeof slot];
                                      next[idx] = {
                                        ...slot,
                                        mainOptionKey: e.target.value,
                                        mainOptionValue: opt ? opt.defaultValue : slot.mainOptionValue,
                                      };
                                      setLoadout({ ...loadout, armors: next });
                                    }}
                                    className="col-span-5 px-2 py-1 rounded border border-slate-200 text-xs bg-white"
                                  >
                                    {ARMOR_MAIN_OPTIONS.map((o) => (
                                      <option key={o.key} value={o.key}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    value={slot.mainOptionValue}
                                    onChange={(e) => {
                                      const next = [...loadout.armors] as [typeof slot, typeof slot];
                                      next[idx] = { ...slot, mainOptionValue: Number(e.target.value) || 0 };
                                      setLoadout({ ...loadout, armors: next });
                                    }}
                                    className="col-span-3 px-2 py-1 rounded border border-slate-200 text-xs font-bold text-right"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Accessories & Pet */}
                        {(() => {
                          const ringFamilies: Array<{
                            base_name: string;
                            category: string;
                            byGrade: Record<number, AccessoryItem>;
                          }> = [];
                          const famMap = new Map<string, (typeof ringFamilies)[number]>();
                          for (const a of accessories) {
                            let f = famMap.get(a.base_name);
                            if (!f) {
                              f = { base_name: a.base_name, category: a.category, byGrade: {} };
                              famMap.set(a.base_name, f);
                              ringFamilies.push(f);
                            }
                            f.byGrade[a.grade] = a;
                          }
                          const mainObj = accessories.find((a) => a.id === loadout.mainAccessoryId) || null;
                          const refObj = accessories.find((a) => a.id === loadout.refinedAccessoryId) || null;

                          return (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                                <label className="block text-[11px] font-bold text-slate-600">
                                  메인 장신구 (6성 10% · 5성 7% · 4성 5%)
                                </label>
                                <div className="flex gap-1.5">
                                  <select
                                    value={mainObj?.base_name || ""}
                                    onChange={(e) => {
                                      const bn = e.target.value;
                                      if (!bn) {
                                        setLoadout({ ...loadout, mainAccessoryId: "" });
                                        return;
                                      }
                                      const fam = famMap.get(bn);
                                      const g = mainObj?.grade || 6;
                                      const picked = fam?.byGrade[g] || fam?.byGrade[6];
                                      setLoadout({ ...loadout, mainAccessoryId: picked?.id || "" });
                                    }}
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 text-xs bg-white"
                                  >
                                    <option value="">-- 미착용 --</option>
                                    {ringFamilies.map((f) => (
                                      <option key={f.base_name} value={f.base_name}>
                                        [{f.category.replace(" 장신구", "")}] {f.base_name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    disabled={!mainObj}
                                    value={mainObj?.grade || 6}
                                    onChange={(e) => {
                                      if (!mainObj) return;
                                      const g = Number(e.target.value);
                                      const picked = famMap.get(mainObj.base_name)?.byGrade[g];
                                      if (picked) setLoadout({ ...loadout, mainAccessoryId: picked.id });
                                    }}
                                    className="w-16 px-1.5 py-1.5 rounded border border-slate-200 text-xs font-bold bg-slate-50 disabled:opacity-40"
                                  >
                                    <option value={6}>6성</option>
                                    <option value={5}>5성</option>
                                    <option value={4}>4성</option>
                                  </select>
                                </div>
                              </div>

                              <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                                <label className="block text-[11px] font-bold text-slate-600">
                                  세공 장신구 (부가 효과만 적용)
                                </label>
                                <div className="flex gap-1.5">
                                  <select
                                    value={refObj?.base_name || ""}
                                    onChange={(e) => {
                                      const bn = e.target.value;
                                      if (!bn) {
                                        setLoadout({ ...loadout, refinedAccessoryId: "" });
                                        return;
                                      }
                                      const fam = famMap.get(bn);
                                      const g = refObj?.grade || 6;
                                      const picked = fam?.byGrade[g] || fam?.byGrade[6];
                                      setLoadout({ ...loadout, refinedAccessoryId: picked?.id || "" });
                                    }}
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 text-xs bg-white"
                                  >
                                    <option value="">-- 미착용 --</option>
                                    {ringFamilies.map((f) => (
                                      <option key={f.base_name} value={f.base_name}>
                                        [{f.category.replace(" 장신구", "")}] {f.base_name}
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    disabled={!refObj}
                                    value={refObj?.grade || 6}
                                    onChange={(e) => {
                                      if (!refObj) return;
                                      const g = Number(e.target.value);
                                      const picked = famMap.get(refObj.base_name)?.byGrade[g];
                                      if (picked) setLoadout({ ...loadout, refinedAccessoryId: picked.id });
                                    }}
                                    className="w-16 px-1.5 py-1.5 rounded border border-slate-200 text-xs font-bold bg-slate-50 disabled:opacity-40"
                                  >
                                    <option value={6}>6성</option>
                                    <option value={5}>5성</option>
                                    <option value={4}>4성</option>
                                  </select>
                                </div>
                              </div>

                              <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                                <label className="block text-[11px] font-bold text-slate-600">
                                  동행 펫 (6성+5 · 스킬 0~3강)
                                </label>
                                <div className="flex gap-1.5">
                                  <select
                                    value={loadout.petId}
                                    onChange={(e) => setLoadout({ ...loadout, petId: e.target.value })}
                                    className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 text-xs bg-white"
                                  >
                                    <option value="">-- 미착용 --</option>
                                    {pets.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        [{p.rarity}] {p.name} ({p.cheer_target})
                                      </option>
                                    ))}
                                  </select>
                                  <select
                                    disabled={!loadout.petId}
                                    value={loadout.petSkillLevel}
                                    onChange={(e) =>
                                      setLoadout({
                                        ...loadout,
                                        petSkillLevel: Number(e.target.value) as 0 | 1 | 2 | 3,
                                      })
                                    }
                                    className="w-16 px-1.5 py-1.5 rounded border border-slate-200 text-xs font-bold bg-slate-50 disabled:opacity-40"
                                  >
                                    <option value={3}>3강</option>
                                    <option value={2}>2강</option>
                                    <option value={1}>1강</option>
                                    <option value={0}>0강</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Pet Potentials (4 slots, shown when pet is selected) */}
                        {finalCalc.selectedPet && (() => {
                          const rarity = finalCalc.selectedPet.rarity;
                          const vals = petPotentials
                            .filter((pp) => pp.pet_rarity === rarity && pp.stat_key === "attack_pct")
                            .map((pp) => pp.value);
                          const valueChoices = vals.length > 0 ? vals : rarity === "전설" ? [7, 9, 11, 13, 15, 18] : [3, 4, 5, 6, 8, 10];
                          const maxVal = valueChoices[valueChoices.length - 1];
                          return (
                            <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-amber-900">
                                  펫 잠재능력 4슬롯 ({rarity} · {rarity === "전설" ? "별의 결정 7~18%" : "별의 조각 3~10%"})
                                </span>
                                <div className="flex gap-1.5">
                                  <button
                                    onClick={() =>
                                      setLoadout({
                                        ...loadout,
                                        petPotentials: [
                                          { statKey: "attack_pct", value: maxVal },
                                          { statKey: "attack_pct", value: maxVal },
                                          { statKey: "attack_pct", value: maxVal },
                                          { statKey: "attack_pct", value: maxVal },
                                        ],
                                      })
                                    }
                                    className="px-2 py-0.5 rounded bg-amber-200/80 hover:bg-amber-300/80 text-[10px] font-bold text-amber-950"
                                  >
                                    올공 {maxVal}%×4
                                  </button>
                                  <button
                                    onClick={() =>
                                      setLoadout({
                                        ...loadout,
                                        petPotentials: [
                                          { statKey: "", value: 0 },
                                          { statKey: "", value: 0 },
                                          { statKey: "", value: 0 },
                                          { statKey: "", value: 0 },
                                        ],
                                      })
                                    }
                                    className="px-2 py-0.5 rounded bg-white border border-amber-200 text-[10px] font-bold text-slate-600"
                                  >
                                    초기화
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
                                {([0, 1, 2, 3] as const).map((idx) => {
                                  const slot = loadout.petPotentials[idx];
                                  return (
                                    <div key={idx} className="flex gap-1 bg-white p-1.5 rounded border border-amber-200/80">
                                      <select
                                        value={slot.statKey}
                                        onChange={(e) => {
                                          const sk = e.target.value as PetPotentialSlot["statKey"];
                                          const next = [...loadout.petPotentials] as HeroLoadoutConfig["petPotentials"];
                                          next[idx] = {
                                            statKey: sk,
                                            value: sk ? (slot.value && valueChoices.includes(slot.value) ? slot.value : maxVal) : 0,
                                          };
                                          setLoadout({ ...loadout, petPotentials: next });
                                        }}
                                        className="flex-1 min-w-0 px-1 py-0.5 rounded border border-slate-200 text-[11px] bg-white"
                                      >
                                        <option value="">슬롯 {idx + 1}</option>
                                        <option value="attack_pct">모공%</option>
                                        <option value="defense_pct">방어%</option>
                                        <option value="hp_pct">생명%</option>
                                      </select>
                                      <select
                                        disabled={!slot.statKey}
                                        value={slot.value || valueChoices[0]}
                                        onChange={(e) => {
                                          const next = [...loadout.petPotentials] as HeroLoadoutConfig["petPotentials"];
                                          next[idx] = { ...slot, value: Number(e.target.value) };
                                          setLoadout({ ...loadout, petPotentials: next });
                                        }}
                                        className="w-14 px-1 py-0.5 rounded border border-slate-200 text-[11px] font-bold bg-slate-50 disabled:opacity-40"
                                      >
                                        {valueChoices.map((v) => (
                                          <option key={v} value={v}>
                                            +{v}%
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Sub-option Totals */}
                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold text-slate-700">
                              4부위 부옵션 합계 입력 (선택)
                            </span>
                            <button
                              onClick={() => setLoadout({ ...loadout, subOptions: { ...EMPTY_SUB_OPTIONS } })}
                              className="text-[10px] font-bold text-slate-400 hover:text-slate-700"
                            >
                              부옵션 0으로
                            </button>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-1.5">
                            {(
                              [
                                ["speed", "속공"],
                                ["attack_pct", "모공%"],
                                ["defense_pct", "방어%"],
                                ["hp_pct", "생명%"],
                                ["crit_rate", "치확%"],
                                ["crit_damage", "치피%"],
                                ["weak_attack_rate", "약공%"],
                                ["block_rate", "막기%"],
                                ["effect_hit", "효적%"],
                                ["effect_resist", "효저%"],
                                ["attack_flat", "모공+"],
                                ["defense_flat", "방어+"],
                                ["hp_flat", "생명+"],
                              ] as Array<[keyof SubOptionTotals, string]>
                            ).map(([k, lbl]) => (
                              <label key={k} className="block">
                                <span className="block text-[10px] text-slate-500 font-semibold">{lbl}</span>
                                <input
                                  type="number"
                                  value={loadout.subOptions[k] || ""}
                                  placeholder="0"
                                  onChange={(e) =>
                                    setLoadout({
                                      ...loadout,
                                      subOptions: {
                                        ...loadout.subOptions,
                                        [k]: Number(e.target.value) || 0,
                                      },
                                    })
                                  }
                                  className="w-full px-1.5 py-1 rounded border border-slate-200 text-xs font-bold text-right"
                                />
                              </label>
                            ))}
                          </div>
                        </div>

                        {/* Active Sets & Passive Badges */}
                        <div className="flex flex-wrap gap-1.5">
                          {finalCalc.activeSets.map((s) => (
                            <span
                              key={`${s.set.id}-${s.pieces}`}
                              className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900 text-[11px] font-extrabold"
                            >
                              {s.set.name} {s.pieces}세트: {s.text.replace(/\n/g, " · ")}
                            </span>
                          ))}
                          {finalCalc.activePassiveBadges.map((b, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-1 rounded-lg bg-amber-100/80 text-amber-900 text-[11px] font-bold"
                            >
                              [{b.source}] {b.label} — {b.detail.replace(/\n/g, " ")}
                            </span>
                          ))}
                        </div>

                        {/* Final Combat Stats Result Grid */}
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-indigo-900">
                              최종 전투 스탯 (성장 + 장비 + 장신구 + 펫 합산)
                            </span>
                            <span className="text-[11px] text-slate-500">
                              공 +{finalCalc.pctTotals.attack}% / 방 +{finalCalc.pctTotals.defense}% / 생 +{finalCalc.pctTotals.hp}%
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                            {[
                              {
                                label: detailHero.weapon_type === 102 ? "최종 마공" : "최종 물공",
                                val: finalCalc.finalStats[finalCalc.attackField],
                                base: Number(calcResult.stats[calcResult.attackField] ?? 0),
                                highlight: true,
                              },
                              {
                                label: "최종 방어력",
                                val: finalCalc.finalStats.defense,
                                base: Number(calcResult.stats.defense ?? 0),
                                highlight: true,
                              },
                              {
                                label: "최종 생명력",
                                val: finalCalc.finalStats.hp,
                                base: Number(calcResult.stats.hp ?? 0),
                                highlight: true,
                              },
                              {
                                label: "최종 속공",
                                val: finalCalc.finalStats.speed,
                                base: Number(calcResult.stats.speed ?? 0),
                                highlight: true,
                              },
                              { label: "치명타 확률", val: finalCalc.finalStats.crit_rate, suffix: "%" },
                              { label: "치명타 피해", val: finalCalc.finalStats.crit_damage, suffix: "%" },
                              { label: "약점 공격", val: finalCalc.finalStats.weak_attack_rate, suffix: "%" },
                              { label: "막기 확률", val: finalCalc.finalStats.block_rate, suffix: "%" },
                              { label: "효과 적중", val: finalCalc.finalStats.effect_hit, suffix: "%" },
                              { label: "효과 저항", val: finalCalc.finalStats.effect_resist, suffix: "%" },
                              { label: "받피감", val: finalCalc.finalStats.damage_reduction, suffix: "%" },
                              { label: "피해 증폭", val: finalCalc.finalStats.damage_amplification, suffix: "%" },
                            ].map((st) => {
                              const diff =
                                st.base !== undefined ? Math.round((st.val - st.base) * 100) / 100 : 0;
                              return (
                                <div
                                  key={st.label}
                                  className={`p-2 rounded-lg border ${
                                    st.highlight
                                      ? "bg-indigo-50/70 border-indigo-200"
                                      : "bg-white border-slate-200"
                                  }`}
                                >
                                  <div className="text-[10px] font-bold text-slate-500">{st.label}</div>
                                  <div className="text-sm font-black text-slate-900 mt-0.5">
                                    {Number(st.val || 0).toLocaleString()}
                                    {st.suffix || ""}
                                  </div>
                                  {diff > 0 && (
                                    <div className="text-[10px] font-bold text-emerald-700">
                                      +{diff.toLocaleString()}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Skills List & Inline Editor */}
            <div className="space-y-3">
              {activeSkills.map((sk) => {
                const comps = safeJson<SkillComponent[]>(sk.components_json, []);
                const isEditing = editingSkillId === sk.id;
                return (
                  <div
                    key={sk.id}
                    id={`skill-${sk.id}`}
                    className={
                      highlightSkillId === sk.id
                        ? "rounded-2xl ring-2 ring-blue-500 ring-offset-2 transition"
                        : ""
                    }
                  >
                    <SkillCardDisplay
                      skill={sk}
                      components={comps}
                      effectGlossary={effectGlossary}
                      transcendence={transcendence}
                      isEditing={isEditing}
                    onToggleEdit={() => {
                      if (isEditing) {
                        setEditingSkillId(null);
                      } else {
                        setEditingSkillId(sk.id);
                        setSkillDraft({
                          name: sk.name,
                          cooldownSeconds:
                            sk.cooldown_seconds !== null ? String(sk.cooldown_seconds) : "",
                          awakeningGaugeCost:
                            sk.awakening_gauge_cost !== null ? String(sk.awakening_gauge_cost) : "",
                          rawExcerpt: sk.raw_excerpt || "",
                          reviewStatus: sk.review_status || "",
                        });
                      }
                    }}
                    editorSlot={
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">스킬명</label>
                            <input
                              value={skillDraft.name}
                              onChange={(e) => setSkillDraft({ ...skillDraft, name: e.target.value })}
                              className="w-full px-2.5 py-1 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">쿨타임(초)</label>
                            <input
                              type="number"
                              value={skillDraft.cooldownSeconds}
                              onChange={(e) =>
                                setSkillDraft({ ...skillDraft, cooldownSeconds: e.target.value })
                              }
                              className="w-full px-2.5 py-1 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">각성 게이지</label>
                            <input
                              type="number"
                              value={skillDraft.awakeningGaugeCost}
                              onChange={(e) =>
                                setSkillDraft({ ...skillDraft, awakeningGaugeCost: e.target.value })
                              }
                              className="w-full px-2.5 py-1 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">검수 상태</label>
                            <input
                              value={skillDraft.reviewStatus}
                              onChange={(e) =>
                                setSkillDraft({ ...skillDraft, reviewStatus: e.target.value })
                              }
                              className="w-full px-2.5 py-1 rounded border border-slate-300 text-xs bg-white"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-bold text-slate-600">
                              스킬 원문 (나무위키 텍스트를 사족째로 붙여넣어도 자동 정제됩니다)
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                const p = parseSkillBlock(skillDraft.rawExcerpt);
                                setSkillDraft({
                                  ...skillDraft,
                                  name: p.name || skillDraft.name,
                                  cooldownSeconds:
                                    p.cooldown_seconds !== null
                                      ? String(p.cooldown_seconds)
                                      : skillDraft.cooldownSeconds,
                                  awakeningGaugeCost:
                                    p.awakening_gauge_cost !== null
                                      ? String(p.awakening_gauge_cost)
                                      : skillDraft.awakeningGaugeCost,
                                  rawExcerpt: p.clean_excerpt,
                                  parsedComponents: p.components,
                                  reviewStatus: "원문 파싱 완료",
                                });
                                showToast(
                                  `사족 제거 및 구성요소 ${p.components.length}개 구조화 완료! '스킬 변경 저장'을 누르세요.`
                                );
                              }}
                              className="px-2.5 py-1 rounded bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1"
                            >
                              <Sparkles className="w-3 h-3" /> 사족 제거 · 자동 재파싱
                            </button>
                          </div>
                          <textarea
                            rows={5}
                            value={skillDraft.rawExcerpt}
                            onChange={(e) => setSkillDraft({ ...skillDraft, rawExcerpt: e.target.value })}
                            className="w-full p-2.5 rounded border border-slate-300 text-xs bg-white font-mono"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditingSkillId(null)}
                            className="px-3 py-1 rounded border border-slate-300 text-xs bg-white"
                          >
                            취소
                          </button>
                          <button
                            onClick={() => saveSkillEdit(sk.id)}
                            className="px-3.5 py-1 rounded bg-blue-600 text-white text-xs font-bold"
                          >
                            스킬 변경 저장
                          </button>
                        </div>
                      </div>
                    }
                    />
                    {detailHero && activeForm && (
                      <SkillMicroOpsPanel
                        heroId={detailHero.id}
                        heroName={detailHero.name}
                        attackType={detailHero.attack_type}
                        formId={activeForm.id}
                        transcendence={transcendence}
                        skill={sk}
                        override={microOpsOverrides[sk.id]}
                        effectNames={effectGlossary.map((e) => e.name)}
                        siblings={activeSkills.map((x) => ({ name: x.name, slot: x.slot, kind: (x as { kind?: string | null }).kind ?? null }))}
                        onSaved={(ov) => setMicroOpsOverrides(ov)}
                        onToast={showToast}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
