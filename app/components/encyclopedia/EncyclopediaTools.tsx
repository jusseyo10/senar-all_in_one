"use client";

/**
 * 도감·스탯 DB 에 붙는 편집 도구들 (예전 "영웅 도감 · 스탯 DB" 탭의 기능을 옮김)
 * - NamuImporter: 나무위키 표 파싱으로 새 영웅 추가 / 기존 영웅 형태 갱신
 * - HeroMetaEditor: 진영 · 검수 상태 · 메모 저장, 나무위키 원문 링크
 * - SkillTextEditor: 스킬명 · 쿨타임 · 각성 게이지 · 검수 상태 · 원문(사족 제거 · 자동 재파싱) 저장
 * 쓰는 API 는 예전 탭과 같다: /api/namu-import, PATCH /api/heroes/[id]
 */
import React, { useEffect, useState } from "react";
import { DownloadCloud, ExternalLink, Pencil, Save, Sparkles, X } from "lucide-react";
import { ParsedSkillComponent, parseSkillBlock } from "@/lib/skillParser";

type Row = Record<string, any>;

const inputCls =
  "w-full px-2 py-1 rounded-md border border-slate-300 bg-white text-[12px] text-slate-800 focus:outline-none focus:border-blue-500";
const labelCls = "block text-[11px] font-semibold text-slate-500 mb-0.5";

/* ---------------- 나무위키 파싱 · 추가 ---------------- */
export function NamuImporter({
  heroes,
  onImported,
  onToast,
}: {
  heroes: Array<{ id: string; name: string; faction: string; rarity_label: string }>;
  onImported: (heroId: string, formName: string) => void;
  onToast: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [heroId, setHeroId] = useState("");
  const [faction, setFaction] = useState("심연의 사도");
  const [rarity, setRarity] = useState("전설 스페셜");
  const [form, setForm] = useState("각성");
  const [busy, setBusy] = useState(false);

  // 기존 영웅의 이미 있는 형태: 스킬 행을 지우고 새로 만들지 않고, 같은 칸(slot) 스킬의 원문·파싱 결과만 고친다.
  // (예전 방식은 형태 id 를 `영웅id-각성` 으로 새로 만들어 '100596-awakened' 같은 기존 형태 옆에 중복 형태가 생기고,
  //  스킬을 지웠다 다시 넣어 Micro-Ops·검토 표시가 사라졌음)
  async function updateExisting(hid: string): Promise<boolean> {
    const detail = (await (await fetch(`/api/heroes/${hid}`)).json()) as Row;
    const formRow = (detail.forms || []).find((f: Row) => f.form === form);
    if (!formRow) return false; // 이 형태가 아직 없으면 새로 등록하는 예전 방식 그대로
    const res = await fetch("/api/namu-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "fetch_namu", namuUrlOrTitle: url, save: false }),
    });
    const data = (await res.json()) as Row;
    if (!data.preview) throw new Error(String(data.error || "preview_failed"));
    const pv = data.preview as Row;
    const skillsBySlot = new Map<string, Row>();
    for (const sk of detail.skills || []) if (sk.form_id === formRow.id) skillsBySlot.set(sk.slot, sk);
    const patch = (body: Row) =>
      fetch(`/api/heroes/${hid}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

    let updated = 0;
    const missing: string[] = [];
    for (const sk of (pv.skills || []) as Row[]) {
      const cur = skillsBySlot.get(sk.slot);
      if (!cur) {
        missing.push(sk.name || sk.slot);
        continue;
      }
      await patch({
        target: "skill",
        skillId: cur.id,
        name: sk.name,
        cooldownSeconds: sk.cooldown_seconds ?? null,
        awakeningGaugeCost: sk.awakening_gauge_cost ?? null,
        rawExcerpt: sk.clean_excerpt,
        components: sk.components,
        reviewStatus: "나무위키 표 파싱 완료",
      });
      updated++;
    }
    const stats = (pv.stats || {}) as Record<string, number>;
    if (Number(stats.hp) > 0 && Number(stats.defense) > 0) {
      let base: Row = {};
      try {
        base = JSON.parse(formRow.base_stats_json || "{}");
      } catch {}
      await patch({ target: "form", formId: formRow.id, baseStats: { ...base, ...stats }, reviewStatus: "나무위키 표 파싱 완료" });
    }
    onToast(
      `'${name} (${form})' 스킬 ${updated}개의 원문·파싱 결과를 갱신했습니다. Micro-Ops 는 그대로 둡니다.` +
        (missing.length ? ` DB 에 없는 칸이라 건너뜀: ${missing.join(", ")}` : "")
    );
    return true;
  }

  async function run() {
    if (!url.trim() || !name.trim()) return;
    setBusy(true);
    try {
      if (heroId && (await updateExisting(heroId))) {
        setOpen(false);
        onImported(heroId, form);
        return;
      }
      const res = await fetch("/api/namu-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "fetch_namu",
          namuUrlOrTitle: url,
          heroId: heroId || `kr-${Date.now()}`,
          heroName: name,
          faction,
          rarityLabel: rarity,
          formName: form,
          save: true,
        }),
      });
      const data = (await res.json()) as Row;
      if (data.ok) {
        onToast(`'${name} (${form})' 스킬 ${data.skillCount}개를 파싱·저장했습니다.`);
        setOpen(false);
        onImported(String(data.heroId), form);
      } else {
        onToast(`파싱 실패: ${data.error}`);
      }
    } catch (e) {
      onToast(`파싱 실패: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full px-3 py-1.5 rounded-lg border text-[12px] font-bold flex items-center justify-center gap-1.5 transition ${
          open ? "bg-[#17263d] text-white border-[#17263d]" : "bg-white text-slate-700 border-slate-300 hover:border-blue-500 hover:text-blue-700"
        }`}
      >
        <DownloadCloud className="w-3.5 h-3.5" /> 나무위키에서 영웅 추가 · 갱신
      </button>
      {open && (
        <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-blue-200 space-y-2">
          <div>
            <label className={labelCls}>나무위키 주소 또는 문서명</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="예: 밀리아(세븐나이츠 리버스)/각성"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className={labelCls}>영웅 이름</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 밀리아" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>저장 위치</label>
              <select
                value={heroId}
                onChange={(e) => {
                  const hid = e.target.value;
                  setHeroId(hid);
                  const found = heroes.find((h) => h.id === hid);
                  if (found) {
                    setName(found.name);
                    setFaction(found.faction || "");
                    setRarity(found.rarity_label);
                  }
                }}
                className={inputCls}
              >
                <option value="">+ 새 영웅으로 등록</option>
                {heroes.map((h) => (
                  <option key={h.id} value={h.id}>
                    기존: {h.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label className={labelCls}>진영</label>
              <input value={faction} onChange={(e) => setFaction(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>등급</label>
              <select value={rarity} onChange={(e) => setRarity(e.target.value)} className={inputCls}>
                <option value="전설 스페셜">전설 스페셜</option>
                <option value="구세나">구세나</option>
                <option value="전설">전설</option>
                <option value="희귀">희귀</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>형태</label>
              <select value={form} onChange={(e) => setForm(e.target.value)} className={inputCls}>
                <option value="각성">각성</option>
                <option value="6성">6성</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            disabled={busy || !url.trim() || !name.trim()}
            onClick={run}
            className="w-full py-1.5 rounded-lg bg-blue-600 text-white text-[12px] font-bold disabled:opacity-40"
          >
            {busy ? "나무위키 표 읽는 중..." : "사족 제거 후 DB에 바로 저장"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- 영웅 정보 (진영 · 검수 상태 · 메모) ---------------- */
const REVIEW_OPTIONS = ["미검수", "계수 확인 필요", "검수 완료"];

export function HeroMetaEditor({
  hero,
  onSaved,
  onToast,
}: {
  hero: Row;
  onSaved: (patch: { faction: string; review_status: string; notes: string }) => void;
  onToast: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [faction, setFaction] = useState(hero.faction || "");
  const [review, setReview] = useState(hero.review_status || "");
  const [notes, setNotes] = useState(hero.notes || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFaction(hero.faction || "");
    setReview(hero.review_status || "");
    setNotes(hero.notes || "");
    setOpen(false);
  }, [hero.id, hero.faction, hero.review_status, hero.notes]);

  async function save() {
    setSaving(true);
    try {
      await fetch(`/api/heroes/${hero.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: "hero", faction, reviewStatus: review, notes }),
      });
      onSaved({ faction, review_status: review, notes });
      onToast(`'${hero.name}' 영웅 정보가 DB에 저장되었습니다.`);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const reviewOptions = REVIEW_OPTIONS.includes(review) || !review ? REVIEW_OPTIONS : [review, ...REVIEW_OPTIONS];

  return (
    <div className="mt-2 pt-2 border-t border-slate-200 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {hero.review_status && (
          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10.5px] font-semibold" title="검수 상태">
            {hero.review_status}
          </span>
        )}
        {hero.namu_url && (
          <a
            href={hero.namu_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-0.5 text-[11px] text-blue-600 hover:underline"
          >
            나무위키 원문 <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
      {hero.notes && !open && <div className="text-[11px] text-slate-500 leading-snug">{hero.notes}</div>}
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full px-2 py-1 rounded-md border border-slate-300 bg-white text-[11.5px] font-semibold text-slate-600 hover:border-blue-500 hover:text-blue-700 flex items-center justify-center gap-1"
        >
          <Pencil className="w-3 h-3" /> 영웅 정보 수정
        </button>
      ) : (
        <div className="space-y-1.5">
          <div>
            <label className={labelCls}>소속 진영</label>
            <input value={faction} onChange={(e) => setFaction(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>검수 상태</label>
            <select value={review} onChange={(e) => setReview(e.target.value)} className={inputCls}>
              {!review && <option value="">(없음)</option>}
              {reviewOptions.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>비고 · 세팅 메모</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="예: 길드전 주력 속공 딜러"
              className={inputCls}
            />
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex-1 px-2 py-1 rounded-md border border-slate-300 bg-white text-[11.5px] text-slate-600"
            >
              취소
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="flex-1 px-2 py-1 rounded-md bg-[#17263d] text-white text-[11.5px] font-bold flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <Save className="w-3 h-3" /> 저장
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 스킬 원문 편집 ---------------- */
export function SkillTextEditor({
  heroId,
  skill,
  onSaved,
  onToast,
}: {
  heroId: string;
  skill: Row;
  onSaved: () => Promise<void> | void;
  onToast: (msg: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<{
    name: string;
    cooldownSeconds: string;
    awakeningGaugeCost: string;
    rawExcerpt: string;
    reviewStatus: string;
    parsedComponents?: ParsedSkillComponent[];
  }>({ name: "", cooldownSeconds: "", awakeningGaugeCost: "", rawExcerpt: "", reviewStatus: "" });

  function start() {
    setDraft({
      name: skill.name || "",
      cooldownSeconds: skill.cooldown_seconds != null ? String(skill.cooldown_seconds) : "",
      awakeningGaugeCost: skill.awakening_gauge_cost != null ? String(skill.awakening_gauge_cost) : "",
      rawExcerpt: skill.raw_excerpt || "",
      reviewStatus: skill.review_status || "",
    });
    setOpen(true);
  }

  function reparse() {
    const p = parseSkillBlock(draft.rawExcerpt);
    setDraft({
      ...draft,
      name: p.name || draft.name,
      cooldownSeconds: p.cooldown_seconds !== null ? String(p.cooldown_seconds) : draft.cooldownSeconds,
      awakeningGaugeCost: p.awakening_gauge_cost !== null ? String(p.awakening_gauge_cost) : draft.awakeningGaugeCost,
      rawExcerpt: p.clean_excerpt,
      parsedComponents: p.components,
      reviewStatus: "원문 파싱 완료",
    });
    onToast(`사족 제거 및 구성요소 ${p.components.length}개 구조화 완료! '스킬 변경 저장'을 누르세요.`);
  }

  async function save() {
    setSaving(true);
    try {
      await fetch(`/api/heroes/${heroId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "skill",
          skillId: skill.id,
          name: draft.name,
          cooldownSeconds: draft.cooldownSeconds.trim() === "" ? null : Number(draft.cooldownSeconds),
          awakeningGaugeCost: draft.awakeningGaugeCost.trim() === "" ? null : Number(draft.awakeningGaugeCost),
          rawExcerpt: draft.rawExcerpt,
          components: draft.parsedComponents,
          reviewStatus: draft.reviewStatus,
        }),
      });
      await onSaved();
      onToast("스킬 정보가 DB에 업데이트되었습니다.");
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={start}
          className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11.5px] font-semibold text-slate-500 hover:border-blue-500 hover:text-blue-700 flex items-center gap-1"
          title="스킬명 · 쿨타임 · 각성 게이지 · 원문 고치기"
        >
          <Pencil className="w-3 h-3" /> 스킬 원문 편집
          {skill.review_status ? <span className="ml-1 text-[10.5px] text-slate-400">· {skill.review_status}</span> : null}
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-blue-200 bg-slate-50 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-bold text-slate-800">스킬 원문 편집</span>
        <button type="button" onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-700" title="닫기">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <div>
          <label className={labelCls}>스킬명</label>
          <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>쿨타임(초)</label>
          <input
            type="number"
            value={draft.cooldownSeconds}
            onChange={(e) => setDraft({ ...draft, cooldownSeconds: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>각성 게이지</label>
          <input
            type="number"
            value={draft.awakeningGaugeCost}
            onChange={(e) => setDraft({ ...draft, awakeningGaugeCost: e.target.value })}
            className={inputCls}
          />
        </div>
        <div>
          <label className={labelCls}>검수 상태</label>
          <input
            value={draft.reviewStatus}
            onChange={(e) => setDraft({ ...draft, reviewStatus: e.target.value })}
            className={inputCls}
          />
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-semibold text-slate-500">
            스킬 원문 (나무위키 글을 사족째로 붙여넣어도 자동 정리됩니다)
          </label>
          <button
            type="button"
            onClick={reparse}
            className="px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-bold flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" /> 사족 제거 · 자동 재파싱
          </button>
        </div>
        <textarea
          rows={7}
          value={draft.rawExcerpt}
          onChange={(e) => setDraft({ ...draft, rawExcerpt: e.target.value })}
          className={`${inputCls} font-mono leading-relaxed`}
        />
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-3 py-1 rounded-md border border-slate-300 bg-white text-[12px] text-slate-600"
        >
          취소
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={save}
          className="px-3.5 py-1 rounded-md bg-blue-600 text-white text-[12px] font-bold disabled:opacity-50"
        >
          {saving ? "저장 중..." : "스킬 변경 저장"}
        </button>
      </div>
    </div>
  );
}
