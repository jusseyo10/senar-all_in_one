"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Link2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { EffectMicroOp, EffectTriggerEvent, MicroOpKind } from "@/lib/simulator/simTypes";
import type { EffectSubOpsRecord } from "@/lib/simulator/effectSubOps";
import EffectSubOpsEditor from "./EffectSubOpsEditor";

export interface EffectRecord {
  id: string;
  name: string;
  category: string;
  category_order: number;
  effect_order: number;
  detail_template: string;
  application_templates_json: string;
  aliases_json: string;
  is_missing_core: number;
  ops_json?: string;
  ops_dirty?: number;
  sub_ops_json?: string | null;
  sub_ops_dirty?: number;
  status: string;
  notes: string;
  updated_at: string;
}

export interface CandidateRecord {
  id: string;
  kind: "application" | "detail" | "unmapped_detail" | "condition";
  effect_id: string | null;
  name: string;
  template_text: string;
  edited_template: string;
  parameters_json: string;
  examples_json: string;
  observation_count: number;
  has_typo_hint: number;
  suggested_fix: string;
  decision: "pending" | "approved" | "rejected" | "merged";
  notes: string;
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface UsageSkillEntry {
  skillId: string;
  formId: string;
  form: string;
  skillName: string;
  kind: string;
  slot: string;
  iconPath: string | null;
  sectionTag: string;
  snippet: string;
}

interface UsageHeroGroup {
  heroId: string;
  name: string;
  role: string;
  rarityLabel: string;
  imagePath: string | null;
  hasAwakening: boolean;
  skills: UsageSkillEntry[];
}

export default function EffectsWorkspace({
  onChanged,
  onNavigateToHero,
}: {
  onChanged?: () => void;
  onNavigateToHero?: (heroId: string, formName?: string, skillId?: string) => void;
}) {
  const [effects, setEffects] = useState<EffectRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  // Usage (heroes & skills holding selected effect)
  const [usageHeroes, setUsageHeroes] = useState<UsageHeroGroup[]>([]);
  const [usageLoading, setUsageLoading] = useState(false);
  const [usageQuery, setUsageQuery] = useState("");
  const [usageRole, setUsageRole] = useState("전체");
  const [usageForm, setUsageForm] = useState<"전체" | "각성" | "6성">("전체");
  const [usageExpanded, setUsageExpanded] = useState(false);

  // Sub-mode following our 4-step workflow
  const [subMode, setSubMode] = useState<"dictionary" | "unmapped" | "typos" | "conditions">("dictionary");
  const [filterMode, setFilterMode] = useState<"all" | "missing_detail" | "pending" | "approved">("all");
  const [catFilter, setCatFilter] = useState<string>("전체");
  const [query, setQuery] = useState("");
  const [selectedEffectId, setSelectedEffectId] = useState<string>("");

  // Editable draft state for selected canonical effect
  const [draftDetail, setDraftDetail] = useState("");
  const [draftApps, setDraftApps] = useState<string[]>([]);
  const [newAppText, setNewAppText] = useState("");
  const [draftAliases, setDraftAliases] = useState<string[]>([]);
  const [newAlias, setNewAlias] = useState("");
  const [draftStatus, setDraftStatus] = useState("pending");
  const [draftNotes, setDraftNotes] = useState("");
  const [draftOps, setDraftOps] = useState<EffectMicroOp[]>([]);
  const [draftSubOps, setDraftSubOps] = useState<EffectSubOpsRecord | null>(null);
  const [subOpsChanged, setSubOpsChanged] = useState(false);
  const [checkedAppIds, setCheckedAppIds] = useState<Record<string, boolean>>({});
  const [mapTargetByCand, setMapTargetByCand] = useState<Record<string, string>>({});

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  }

  async function loadAll(preserveSelected = true) {
    setLoading(true);
    try {
      const res = await fetch("/api/effects");
      const data = await res.json();
      const effs: EffectRecord[] = data.effects || [];
      const cands: CandidateRecord[] = data.candidates || [];
      setEffects(effs);
      setCandidates(cands);
      if ((!preserveSelected || !selectedEffectId) && effs.length > 0) {
        selectEffect(effs[0]);
      } else if (selectedEffectId) {
        const cur = effs.find((e) => e.id === selectedEffectId);
        if (cur) selectEffect(cur);
      }
    } finally {
      setLoading(false);
    }
  }

  function selectEffect(eff: EffectRecord) {
    setSelectedEffectId(eff.id);
    setDraftDetail(eff.detail_template || "");
    setDraftApps(safeJson<string[]>(eff.application_templates_json, []));
    setDraftAliases(safeJson<string[]>(eff.aliases_json, []));
    setDraftStatus(eff.status || "pending");
    setDraftNotes(eff.notes || "");
    setDraftOps(safeJson<EffectMicroOp[]>(eff.ops_json || "[]", []));
    setDraftSubOps(safeJson<EffectSubOpsRecord | null>(eff.sub_ops_json || "null", null));
    setSubOpsChanged(false);
    setCheckedAppIds({});
  }

  useEffect(() => {
    loadAll(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedEffectId) {
      setUsageHeroes([]);
      return;
    }
    let cancelled = false;
    setUsageLoading(true);
    setUsageQuery("");
    setUsageRole("전체");
    setUsageForm("전체");
    setUsageExpanded(false);
    (async () => {
      try {
        const res = await fetch(`/api/effects/usage?effectId=${encodeURIComponent(selectedEffectId)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setUsageHeroes(data.heroes || []);
      } finally {
        if (!cancelled) setUsageLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedEffectId]);

  const filteredUsageHeroes = useMemo(() => {
    const q = usageQuery.trim().toLowerCase();
    return usageHeroes
      .filter((h) => {
        if (usageRole !== "전체" && h.role !== usageRole) return false;
        if (usageForm === "각성" && !h.skills.some((s) => s.form === "각성")) return false;
        if (usageForm === "6성" && !h.skills.some((s) => s.form === "6성")) return false;
        if (!q) return true;
        return (
          h.name.toLowerCase().includes(q) ||
          h.skills.some((s) => s.skillName.toLowerCase().includes(q))
        );
      })
      .map((h) => ({
        ...h,
        skills:
          usageForm === "전체" ? h.skills : h.skills.filter((s) => s.form === usageForm),
      }));
  }, [usageHeroes, usageQuery, usageRole, usageForm]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    effects.forEach((e) => set.add(e.category));
    return ["전체", ...Array.from(set)];
  }, [effects]);

  const filteredEffects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return effects.filter((e) => {
      if (catFilter !== "전체" && e.category !== catFilter) return false;
      if (filterMode === "missing_detail" && e.detail_template.trim() !== "") return false;
      if (filterMode === "pending" && e.status === "approved") return false;
      if (filterMode === "approved" && e.status !== "approved") return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.aliases_json.toLowerCase().includes(q)
      );
    });
  }, [effects, catFilter, filterMode, query]);

  const selectedEffect = useMemo(
    () => effects.find((e) => e.id === selectedEffectId) || null,
    [effects, selectedEffectId]
  );

  const effectDetailCands = useMemo(
    () => candidates.filter((c) => c.effect_id === selectedEffectId && c.kind === "detail"),
    [candidates, selectedEffectId]
  );

  const effectAppCands = useMemo(
    () => candidates.filter((c) => c.effect_id === selectedEffectId && c.kind === "application"),
    [candidates, selectedEffectId]
  );

  const unmappedCands = useMemo(
    () => candidates.filter((c) => c.kind === "unmapped_detail" && c.decision === "pending"),
    [candidates]
  );

  const typoCands = useMemo(
    () => candidates.filter((c) => c.has_typo_hint === 1 && c.decision === "pending"),
    [candidates]
  );

  const conditionCands = useMemo(
    () => candidates.filter((c) => c.kind === "condition"),
    [candidates]
  );

  async function saveCurrentEffect(nextStatus?: string) {
    if (!selectedEffect) return;
    setSaving(true);
    try {
      const statusToSave = nextStatus || draftStatus;
      await fetch("/api/effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_effect",
          id: selectedEffect.id,
          detailTemplate: draftDetail,
          applicationTemplates: draftApps,
          aliases: draftAliases,
          status: statusToSave,
          notes: draftNotes,
          ops: draftOps,
          opsDirty: true,
          ...(subOpsChanged && draftSubOps ? { subOps: draftSubOps } : {}),
        }),
      });
      setDraftStatus(statusToSave);
      showToast(`'${selectedEffect.name}' 효과가 DB에 저장되었습니다.`);
      await loadAll(true);
      onChanged?.();
    } finally {
      setSaving(false);
    }
  }

  async function decideCandidates(
    ids: string[],
    decision: "approved" | "rejected" | "pending",
    editedTemplate?: string,
    overwriteDetail?: boolean
  ) {
    if (!ids.length) return;
    setSaving(true);
    try {
      await fetch("/api/effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "decide_candidates",
          candidateIds: ids,
          decision,
          editedTemplate,
          overwriteDetail,
        }),
      });
      showToast(`${ids.length}건 상태가 '${decision}'(으)로 반영되었습니다.`);
      await loadAll(true);
      onChanged?.();
    } finally {
      setSaving(false);
    }
  }

  async function mapUnmapped(candId: string) {
    const targetId = mapTargetByCand[candId];
    if (!targetId) return;
    setSaving(true);
    try {
      await fetch("/api/effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "map_unmapped",
          candidateId: candId,
          targetEffectId: targetId,
        }),
      });
      showToast("선택한 공식 효과의 별칭 및 상세 후보로 병합했습니다.");
      await loadAll(true);
      onChanged?.();
    } finally {
      setSaving(false);
    }
  }

  async function promoteUnmapped(cand: CandidateRecord) {
    setSaving(true);
    try {
      await fetch("/api/effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_effect",
          name: cand.name,
          category: "특수/기타",
          detailTemplate: cand.edited_template || cand.template_text,
          fromCandidateId: cand.id,
        }),
      });
      showToast(`'${cand.name}'을(를) 신규 공식 효과로 등록했습니다.`);
      await loadAll(true);
      onChanged?.();
    } finally {
      setSaving(false);
    }
  }

  async function applyAllTypos() {
    setSaving(true);
    try {
      await fetch("/api/effects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply_typo_fixes" }),
      });
      showToast("자동 탐지된 오타 교정안을 일괄 반영했습니다.");
      await loadAll(true);
      onChanged?.();
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="panel-card p-8 text-slate-500">효과 사전 및 후보 데이터를 불러오는 중...</div>;
  }

  const missingDetailCount = effects.filter((e) => !e.detail_template.trim()).length;
  const approvedCount = effects.filter((e) => e.status === "approved").length;
  const selectedBulkIds = Object.entries(checkedAppIds)
    .filter(([, v]) => v)
    .map(([k]) => k);

  return (
    <div className="space-y-4">
      {/* Top Workflow Bar */}
      <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSubMode("dictionary")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
              subMode === "dictionary"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            ① 공식 효과 사전 정비 ({approvedCount}/{effects.length} 완료 · 상세누락 {missingDetailCount})
          </button>
          <button
            onClick={() => setSubMode("unmapped")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
              subMode === "unmapped"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            ② 미매핑 후보 병합/등록 ({unmappedCands.length}건)
          </button>
          <button
            onClick={() => setSubMode("typos")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
              subMode === "typos"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            ③ 오타 · 괄호 보정 큐 ({typoCands.length}건)
          </button>
          <button
            onClick={() => setSubMode("conditions")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition ${
              subMode === "conditions"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            ④ 조건 문형 후보 ({conditionCands.length}건 · 시뮬레이터용)
          </button>
        </div>

        {toast && (
          <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {toast}
          </div>
        )}
      </div>

      {/* SUBMODE 1: DICTIONARY */}
      {subMode === "dictionary" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Effect List */}
          <div className="lg:col-span-4 panel-card p-3.5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="효과명, 카테고리, 별칭 검색..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { key: "all", label: `전체 (${effects.length})` },
                { key: "missing_detail", label: `상세 누락 (${missingDetailCount})` },
                { key: "pending", label: "미승인" },
                { key: "approved", label: `승인됨 (${approvedCount})` },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setFilterMode(t.key as typeof filterMode)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                    filterMode === t.key
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium bg-slate-50"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  분류: {c}
                </option>
              ))}
            </select>

            <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {filteredEffects.map((eff) => {
                const isSel = eff.id === selectedEffectId;
                const appCnt = safeJson<string[]>(eff.application_templates_json, []).length;
                return (
                  <button
                    key={eff.id}
                    onClick={() => selectEffect(eff)}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 transition ${
                      isSel ? "bg-blue-50/90" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-800 truncate">{eff.name}</span>
                        {!eff.detail_template.trim() && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            정의누락
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {eff.category} · 적용문형 {appCnt}개
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        eff.status === "approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : eff.status === "in_review"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {eff.status === "approved" ? "승인" : eff.status === "in_review" ? "검토중" : "대기"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Effect Detail & Approval Editor */}
          <div className="lg:col-span-8 space-y-4">
            {selectedEffect ? (
              <>
                <div className="panel-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                    <div>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-xs font-semibold">
                        {selectedEffect.category}
                      </span>
                      <h2 className="text-xl font-extrabold text-slate-900 mt-1">{selectedEffect.name}</h2>
                      <p className="text-xs text-slate-500 mt-0.5">ID: {selectedEffect.id}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={draftStatus}
                        onChange={(e) => setDraftStatus(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                      >
                        <option value="pending">대기 (미정비)</option>
                        <option value="in_review">검토 중</option>
                        <option value="approved">승인 완료</option>
                      </select>
                      <button
                        disabled={saving}
                        onClick={() => saveCurrentEffect()}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                      >
                        저장
                      </button>
                      <button
                        disabled={saving}
                        onClick={() => saveCurrentEffect("approved")}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" /> 승인 완료로 저장
                      </button>
                    </div>
                  </div>

                  {/* Aliases */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      별칭 (원문에서 동일 효과로 인식할 표기)
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {draftAliases.map((al) => (
                        <span
                          key={al}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
                        >
                          {al}
                          <button
                            onClick={() => setDraftAliases(draftAliases.filter((x) => x !== al))}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                      <div className="inline-flex items-center gap-1">
                        <input
                          value={newAlias}
                          onChange={(e) => setNewAlias(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && newAlias.trim()) {
                              e.preventDefault();
                              if (!draftAliases.includes(newAlias.trim())) {
                                setDraftAliases([...draftAliases, newAlias.trim()]);
                              }
                              setNewAlias("");
                            }
                          }}
                          placeholder="+ 별칭 추가 후 Enter"
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs w-40"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Detail Template */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700">
                        확정 상세 효과 문형 (스킬 우측 상세 설명 기준 문구)
                      </label>
                      {!draftDetail.trim() && (
                        <span className="text-[11px] text-amber-700 font-semibold">
                          * 현재 상세 문형이 비어 있습니다. 직접 작성하거나 아래 후보를 채택하세요.
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={3}
                      value={draftDetail}
                      onChange={(e) => setDraftDetail(e.target.value)}
                      placeholder="예: 대상을 행동 불가 상태로 만들며, 피격 시 해제되고 치명타가 확정 적용됩니다."
                      className="w-full p-3 rounded-lg border border-slate-300 text-sm focus:outline-none focus:border-blue-500"
                    />
                    <EffectSubOpsEditor
                      effectName={selectedEffect.name}
                      value={draftSubOps}
                      dirty={selectedEffect.sub_ops_dirty === 1 || subOpsChanged}
                      onChange={(next) => {
                        setDraftSubOps(next);
                        setSubOpsChanged(true);
                      }}
                    />
                    {/* Effect Micro-Ops Editor */}
                    <div className="mt-4 p-3 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-indigo-900">
                            효과 동작 Micro-Ops ({draftOps.length}개)
                          </span>
                          {selectedEffect.ops_dirty === 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              DIRTY
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftOps([
                              ...draftOps,
                              {
                                id: `${selectedEffect.id}_op_${Date.now()}`,
                                triggerEvent: "passive_stat",
                                queueType: "Pre",
                                opKind: "stat_mod",
                                name: `-${selectedEffect.name}`,
                                target: "자신",
                                chancePct: 100,
                                condition: "상시 / 발동 시",
                                coeffOrValue: "",
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
                        >
                          <Plus className="w-3 h-3" /> Op 추가
                        </button>
                      </div>
                      {draftOps.length === 0 ? (
                        <div className="text-[11px] text-slate-500">등록된 Micro-Op이 없습니다.</div>
                      ) : (
                        <div className="space-y-2">
                          {draftOps.map((op, idx) => (
                            <div
                              key={op.id || idx}
                              className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5 text-xs"
                            >
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10px] text-slate-400">#{idx + 1}</span>
                                <select
                                  value={op.triggerEvent}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, triggerEvent: e.target.value as EffectTriggerEvent };
                                    setDraftOps(next);
                                  }}
                                  className="px-1.5 py-1 rounded border border-slate-200 bg-slate-50 text-[11px]"
                                >
                                  <option value="passive_stat">상시/선언(passive_stat)</option>
                                  <option value="on_apply">적용즉시(on_apply)</option>
                                  <option value="on_turn_start">매턴시작(on_turn_start)</option>
                                  <option value="on_hit_received">피격시(on_hit_received)</option>
                                  <option value="on_expire_by_turn">턴만료시(on_expire_by_turn)</option>
                                  <option value="on_lethal_damage">사망피해시(on_lethal_damage)</option>
                                  <option value="on_stack_reached">중첩도달시(on_stack_reached)</option>
                                  <option value="on_action_trigger">행동트리거(on_action_trigger)</option>
                                </select>
                                <select
                                  value={op.queueType}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, queueType: e.target.value as "Pre" | "Interrupt" | "Enqueue" };
                                    setDraftOps(next);
                                  }}
                                  className="px-1.5 py-1 rounded border border-slate-200 bg-slate-50 text-[11px]"
                                >
                                  <option value="Pre">Pre (사전)</option>
                                  <option value="Interrupt">Interrupt (끼어들기)</option>
                                  <option value="Enqueue">Enqueue (적재)</option>
                                </select>
                                <select
                                  value={op.opKind}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, opKind: e.target.value as MicroOpKind };
                                    setDraftOps(next);
                                  }}
                                  className="px-1.5 py-1 rounded border border-slate-200 bg-slate-50 text-[11px]"
                                >
                                  <option value="stat_mod">스탯/버프/디버프</option>
                                  <option value="status_cc">행동제어(CC)</option>
                                  <option value="status_dot">지속피해(DoT)</option>
                                  <option value="damage">데미지</option>
                                  <option value="survival">생존/면역</option>
                                  <option value="heal">회복</option>
                                  <option value="shield">보호막</option>
                                  <option value="revive">부활</option>
                                  <option value="buff_dispel">버프해제</option>
                                  <option value="debuff_dispel">디버프해제</option>
                                  <option value="passive_trigger">패시브트리거</option>
                                  <option value="custom">사용자정의</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => setDraftOps(draftOps.filter((_, i) => i !== idx))}
                                  className="ml-auto text-slate-400 hover:text-red-600 p-0.5"
                                  title="삭제"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                                <input
                                  value={op.name}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, name: e.target.value };
                                    setDraftOps(next);
                                  }}
                                  placeholder="Op 이름"
                                  className="px-2 py-1 rounded border border-slate-200"
                                />
                                <input
                                  value={op.target}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, target: e.target.value };
                                    setDraftOps(next);
                                  }}
                                  placeholder="대상"
                                  className="px-2 py-1 rounded border border-slate-200"
                                />
                                <input
                                  type="number"
                                  value={op.chancePct}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, chancePct: Number(e.target.value) || 0 };
                                    setDraftOps(next);
                                  }}
                                  placeholder="확률(%)"
                                  className="px-2 py-1 rounded border border-slate-200"
                                />
                                <input
                                  value={op.condition}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, condition: e.target.value };
                                    setDraftOps(next);
                                  }}
                                  placeholder="조건"
                                  className="px-2 py-1 rounded border border-slate-200"
                                />
                                <input
                                  value={op.coeffOrValue}
                                  onChange={(e) => {
                                    const next = [...draftOps];
                                    next[idx] = { ...op, coeffOrValue: e.target.value };
                                    setDraftOps(next);
                                  }}
                                  placeholder="계수/수치"
                                  className="px-2 py-1 rounded border border-slate-200"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    {effectDetailCands.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-500">
                          추출된 상세 문형 후보 ({effectDetailCands.length}건)
                        </div>
                        {effectDetailCands.map((dc) => (
                          <div
                            key={dc.id}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-start justify-between gap-2"
                          >
                            <div className="text-xs text-slate-700 leading-relaxed">
                              <span className="font-semibold text-blue-700 mr-1.5">[{dc.name}]</span>
                              {dc.edited_template || dc.template_text}
                              <span className="ml-2 text-[11px] text-slate-400">
                                (관측 {dc.observation_count}회)
                              </span>
                            </div>
                            <button
                              onClick={() => setDraftDetail(dc.edited_template || dc.template_text)}
                              className="shrink-0 px-2.5 py-1 rounded bg-blue-600 text-white text-[11px] font-bold"
                            >
                              문구 채택
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Approved Application Templates */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      확정 효과 적용 문형 ({draftApps.length}개)
                    </label>
                    <div className="space-y-1.5 mb-2">
                      {draftApps.map((ap, idx) => (
                        <div
                          key={`${ap}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-slate-800"
                        >
                          <span className="font-mono">{ap}</span>
                          <button
                            onClick={() => setDraftApps(draftApps.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        value={newAppText}
                        onChange={(e) => setNewAppText(e.target.value)}
                        placeholder="직접 적용 문형 추가 (예: {{probability_1}} 확률로 {{turns_1}} 동안 기절)"
                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                      />
                      <button
                        onClick={() => {
                          if (!newAppText.trim()) return;
                          if (!draftApps.includes(newAppText.trim())) {
                            setDraftApps([...draftApps, newAppText.trim()]);
                          }
                          setNewAppText("");
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> 추가
                      </button>
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">검수 메모</label>
                    <input
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="시뮬레이터 구현 시 주의할 중첩/해제 조건 등을 메모하세요"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs"
                    />
                  </div>
                </div>

                {/* Heroes & Skills Holding This Effect (adaptive for few vs many heroes) */}
                <div className="panel-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        이 효과를 보유한 영웅 · 스킬 ({usageHeroes.length}명)
                      </h3>
                      <p className="text-xs text-slate-500">
                        영웅이나 스킬을 클릭하면 해당 영웅 도감 페이지의 정확한 형태·스킬 위치로 이동합니다.
                      </p>
                    </div>
                    {usageHeroes.length > 12 && (
                      <button
                        onClick={() => setUsageExpanded((v) => !v)}
                        className="px-3 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
                      >
                        {usageExpanded
                          ? "12명만 간략히 보기"
                          : `전체 ${filteredUsageHeroes.length}명 펼치기`}
                      </button>
                    )}
                  </div>

                  {/* Show compact filter toolbar automatically when 7+ heroes hold this effect */}
                  {usageHeroes.length >= 7 && (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                      <input
                        value={usageQuery}
                        onChange={(e) => setUsageQuery(e.target.value)}
                        placeholder="영웅 또는 스킬명 필터..."
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs w-44 focus:outline-none focus:border-blue-500"
                      />
                      <div className="flex items-center gap-1">
                        {(["전체", "각성", "6성"] as const).map((fm) => (
                          <button
                            key={fm}
                            onClick={() => setUsageForm(fm)}
                            className={`px-2 py-1 rounded text-[11px] font-bold ${
                              usageForm === fm
                                ? "bg-[#17263d] text-white"
                                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {fm}
                          </button>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {["전체", "공격형", "마법형", "방어형", "지원형", "만능형"].map((rl) => (
                          <button
                            key={rl}
                            onClick={() => setUsageRole(rl)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold ${
                              usageRole === rl
                                ? "bg-blue-600 text-white"
                                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {rl}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {usageLoading ? (
                    <div className="text-xs text-slate-400 py-3">보유 영웅·스킬을 조회하는 중...</div>
                  ) : filteredUsageHeroes.length === 0 ? (
                    <div className="p-3.5 rounded-lg bg-slate-50 text-xs text-slate-500">
                      {usageHeroes.length === 0
                        ? "현재 영웅 스킬 DB에서 이 효과를 직접 보유한 영웅이 없습니다."
                        : "현재 필터 조건에 해당하는 영웅이 없습니다."}
                    </div>
                  ) : (
                    <>
                      <div
                        className={`grid gap-2.5 ${
                          filteredUsageHeroes.length <= 2
                            ? "grid-cols-1"
                            : "grid-cols-1 md:grid-cols-2"
                        }`}
                      >
                        {(usageExpanded
                          ? filteredUsageHeroes
                          : filteredUsageHeroes.slice(0, 12)
                        ).map((h) => (
                          <div
                            key={h.heroId}
                            className="p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-300 transition space-y-2"
                          >
                            <button
                              onClick={() =>
                                onNavigateToHero?.(
                                  h.heroId,
                                  h.skills[0]?.form,
                                  h.skills[0]?.skillId
                                )
                              }
                              className="w-full flex items-center gap-2.5 text-left group"
                            >
                              {h.imagePath ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={h.imagePath}
                                  alt={h.name}
                                  className="w-9 h-9 rounded-lg object-cover border border-slate-200 bg-slate-100 shrink-0"
                                />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-slate-200 grid place-items-center text-[11px] font-bold text-slate-600 shrink-0">
                                  {h.name.slice(0, 2)}
                                </div>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-extrabold text-sm text-slate-900 group-hover:text-blue-600 truncate">
                                    {h.name}
                                  </span>
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {h.role}
                                  </span>
                                  <span className="text-[10px] text-slate-400">{h.rarityLabel}</span>
                                </div>
                              </div>
                            </button>

                            <div className="flex flex-wrap gap-1.5">
                              {h.skills.map((sk) => (
                                <button
                                  key={sk.skillId}
                                  title={sk.snippet}
                                  onClick={() =>
                                    onNavigateToHero?.(h.heroId, sk.form, sk.skillId)
                                  }
                                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-xs transition text-left"
                                >
                                  {sk.iconPath && (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={sk.iconPath}
                                      alt={sk.skillName}
                                      className="w-4 h-4 rounded object-cover bg-slate-900 shrink-0"
                                    />
                                  )}
                                  <span
                                    className={`text-[10px] font-extrabold px-1 rounded ${
                                      sk.form === "각성"
                                        ? "bg-purple-100 text-purple-800"
                                        : "bg-slate-200 text-slate-700"
                                    }`}
                                  >
                                    {sk.form}
                                  </span>
                                  <span className="font-bold text-slate-800">{sk.skillName}</span>
                                  {sk.sectionTag !== "기본" && (
                                    <span className="text-[10px] font-bold text-indigo-600">
                                      ({sk.sectionTag})
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      {!usageExpanded && filteredUsageHeroes.length > 12 && (
                        <button
                          onClick={() => setUsageExpanded(true)}
                          className="w-full py-2 rounded-lg border border-dashed border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                          + 나머지 {filteredUsageHeroes.length - 12}명 더 보기
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Extracted Application Pattern Candidates */}
                <div className="panel-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        원문 추출 적용 문형 후보 ({effectAppCands.length}건)
                      </h3>
                      <p className="text-xs text-slate-500">
                        반복 관측된 문형을 체크해 한 번에 일괄 승인하면 위 확정 목록에 자동 편입됩니다.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const next: Record<string, boolean> = {};
                          effectAppCands
                            .filter((c) => c.decision === "pending")
                            .forEach((c) => (next[c.id] = true));
                          setCheckedAppIds(next);
                        }}
                        className="px-2.5 py-1 rounded border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        대기 전체선택
                      </button>
                      <button
                        disabled={!selectedBulkIds.length || saving}
                        onClick={() => decideCandidates(selectedBulkIds, "approved")}
                        className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold"
                      >
                        선택 일괄 승인 ({selectedBulkIds.length})
                      </button>
                      <button
                        disabled={!selectedBulkIds.length || saving}
                        onClick={() => decideCandidates(selectedBulkIds, "rejected")}
                        className="px-3 py-1 rounded bg-red-50 text-red-700 border border-red-200 text-xs font-bold"
                      >
                        선택 제외
                      </button>
                    </div>
                  </div>

                  {effectAppCands.length === 0 ? (
                    <div className="p-4 rounded-lg bg-slate-50 text-xs text-slate-500">
                      현재 스킬 DB에서 관측된 적용 문형 후보가 없습니다. 위 입력창에서 직접 작성할 수 있습니다.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                      {effectAppCands.map((ac) => {
                        const examples = safeJson<Array<{ skill?: string; source_text?: string }>>(
                          ac.examples_json,
                          []
                        );
                        return (
                          <div
                            key={ac.id}
                            className={`p-3 rounded-lg border text-xs ${
                              ac.decision === "approved"
                                ? "bg-emerald-50/40 border-emerald-200"
                                : ac.decision === "rejected"
                                ? "bg-slate-50 border-slate-200 opacity-60"
                                : "bg-white border-slate-200"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <label className="flex items-start gap-2 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={!!checkedAppIds[ac.id]}
                                  onChange={(e) =>
                                    setCheckedAppIds({ ...checkedAppIds, [ac.id]: e.target.checked })
                                  }
                                  className="mt-0.5"
                                />
                                <div>
                                  <div className="font-mono font-semibold text-slate-800">
                                    {ac.edited_template || ac.template_text}
                                  </div>
                                  {examples.length > 0 && (
                                    <div className="text-[11px] text-slate-500 mt-1">
                                      예시: <span className="font-semibold">{examples[0].skill}</span> —{" "}
                                      {examples[0].source_text}
                                    </div>
                                  )}
                                </div>
                              </label>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                                  {ac.observation_count}회
                                </span>
                                {ac.decision !== "approved" && (
                                  <button
                                    onClick={() => decideCandidates([ac.id], "approved")}
                                    className="px-2 py-0.5 rounded bg-emerald-600 text-white font-bold"
                                  >
                                    승인
                                  </button>
                                )}
                                {ac.decision !== "rejected" && (
                                  <button
                                    onClick={() => decideCandidates([ac.id], "rejected")}
                                    className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold"
                                  >
                                    제외
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* SUBMODE 2: UNMAPPED 74 */}
      {subMode === "unmapped" && (
        <div className="panel-card p-5 space-y-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              미매핑 상세 효과 후보 정리 ({unmappedCands.length}건 남음)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              나무위키 상세 설명에 등장했으나 기존 122개 공식 효과명과 자동 연결되지 않은 표제어입니다. 기존 효과의 별칭으로 흡수하거나, 고유 효과라면 신규 공식 효과로 등록하세요.
            </p>
          </div>

          <div className="space-y-2.5">
            {unmappedCands.map((uc) => (
              <div key={uc.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-bold">
                      {uc.name}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">관측 {uc.observation_count}회</span>
                    <p className="text-xs text-slate-700 mt-1.5">{uc.edited_template || uc.template_text}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={mapTargetByCand[uc.id] || ""}
                      onChange={(e) => setMapTargetByCand({ ...mapTargetByCand, [uc.id]: e.target.value })}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-slate-50"
                    >
                      <option value="">병합할 공식 효과 선택...</option>
                      {effects.map((ef) => (
                        <option key={ef.id} value={ef.id}>
                          [{ef.category}] {ef.name}
                        </option>
                      ))}
                    </select>
                    <button
                      disabled={!mapTargetByCand[uc.id] || saving}
                      onClick={() => mapUnmapped(uc.id)}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Link2 className="w-3.5 h-3.5" /> 별칭 병합
                    </button>
                    <button
                      disabled={saving}
                      onClick={() => promoteUnmapped(uc)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> 신규 효과 등록
                    </button>
                    <button
                      disabled={saving}
                      onClick={() => decideCandidates([uc.id], "rejected")}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold"
                    >
                      제외
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBMODE 3: TYPOS */}
      {subMode === "typos" && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                원문 오타 · 괄호 불일치 검수 큐 ({typoCands.length}건)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                &apos;디저프&apos;, &apos;공겨력&apos;, &apos;시전자자&apos; 등 알려진 오타나 짝이 안 맞는 괄호가 포함된 후보입니다.
              </p>
            </div>
            <button
              disabled={saving || typoCands.length === 0}
              onClick={applyAllTypos}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" /> 자동 교정안 일괄 적용
            </button>
          </div>

          <div className="space-y-2.5">
            {typoCands.map((tc) => (
              <div key={tc.id} className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">
                    [{tc.kind}] {tc.name}
                  </span>
                  <button
                    onClick={() =>
                      decideCandidates(
                        [tc.id],
                        "approved",
                        tc.suggested_fix || tc.edited_template || tc.template_text
                      )
                    }
                    className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold"
                  >
                    교정본으로 승인
                  </button>
                </div>
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-red-700">원문:</span> {tc.template_text}
                </div>
                {tc.suggested_fix && (
                  <div className="text-xs text-emerald-800">
                    <span className="font-semibold">추천 교정:</span> {tc.suggested_fix}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBMODE 4: CONDITIONS */}
      {subMode === "conditions" && (
        <div className="panel-card p-5 space-y-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              발동 조건 문형 후보 ({conditionCands.length}건 · 전투 시뮬레이터 단계용)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              덱 빌딩과 도감 정리에는 당장 필수가 아니며, 추후 3단계 시뮬레이터 트리거 엔진 연결 시 확정합니다.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[560px] overflow-y-auto">
            {conditionCands.map((cc) => (
              <div key={cc.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50/60 text-xs space-y-1">
                <div className="font-bold text-slate-800">{cc.name}</div>
                <div className="font-mono text-blue-700">{cc.template_text}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
