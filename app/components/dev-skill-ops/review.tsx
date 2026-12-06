"use client";

/**
 * Dev-스킬 ops 탭 스킬별 '검토 완료' (사용자 2026-12-06, 예전 Dev-engine architecture 13절과 같은 방식)
 * - 저장: /api/skill-review (portal_meta skill_review_v1 + seed/skill-review.seed.json) 그대로
 * - 키: 'ops|영웅id|형태|slot|스킬이름' (13절 키 '영웅id|…'·'v3|…' 와 따로: 새 편집기에서 op 를 다시 보는 검토라서)
 */
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Minus } from "lucide-react";

export type ReviewMap = Record<string, boolean>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type HeroLike = { id: any; forms: Array<{ form: any; skills: Array<{ row: any }> }> };

export const opsReviewKey = (heroId: string, form: string, slot: string, name: string) => `ops|${heroId}|${form}|${slot}|${name}`;

export function heroReviewState(h: HeroLike, rv: ReviewMap): "done" | "partial" | "none" {
  let all = 0;
  let done = 0;
  for (const f of h.forms)
    for (const s of f.skills) {
      all++;
      if (rv[opsReviewKey(String(h.id), String(f.form), String(s.row.slot), String(s.row.name))]) done++;
    }
  if (all > 0 && done === all) return "done";
  return done > 0 ? "partial" : "none";
}

export function ReviewIcon({ st }: { st: "done" | "partial" | "none" }) {
  if (st === "done")
    return (
      <span title="모든 스킬 검토 완료" className="w-5 h-5 rounded-full bg-[#1a7f37] flex items-center justify-center flex-none">
        <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
      </span>
    );
  if (st === "partial")
    return (
      <span title="일부 스킬만 검토" className="w-5 h-5 flex items-center justify-center flex-none">
        <AlertTriangle className="w-5 h-5 text-[#1f2328] fill-[#f5c518]" strokeWidth={2} />
      </span>
    );
  return (
    <span title="검토 안 함" className="w-5 h-5 rounded-full bg-[#d0d7de] flex items-center justify-center flex-none">
      <Minus className="w-3.5 h-3.5 text-white" strokeWidth={3} />
    </span>
  );
}

export function useSkillReview() {
  const [rv, setRv] = useState<ReviewMap>({});
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/skill-review", { cache: "no-store" })
      .then(async (r) => {
        const j = (await r.json()) as { data?: ReviewMap };
        if (!r.ok || !j.data) throw new Error("load");
        setRv(j.data);
      })
      .catch(() => setErr("검토 기록을 불러오지 못했어요"));
  }, []);
  const setReview = useCallback((k: string, v: boolean) => {
    setRv((p) => ({ ...p, [k]: v }));
    fetch("/api/skill-review", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: { [k]: v } }) })
      .then((r) => {
        if (!r.ok) throw new Error("save");
        setErr("");
      })
      .catch(() => {
        setRv((p) => ({ ...p, [k]: !v }));
        setErr("검토 기록 저장 실패");
      });
  }, []);
  return { rv, setReview, err };
}
