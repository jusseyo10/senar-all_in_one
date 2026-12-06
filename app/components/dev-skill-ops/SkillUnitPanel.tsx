"use client";

/**
 * 스킬 단위 Micro-Ops 편집기 (도감·스탯 DB 탭용 감싸개).
 * SkillMicroOpsPanel 에 호출 방식 속성 머리·단계/macro 칸·발동 단계 표시를 붙인다 (Dev-스킬 ops 탭과 같은 화면).
 * 발동 시점 저장값은 /api/op-timing?only=values 를 한 번 읽어 모든 패널이 같이 쓴다.
 */
import React, { useEffect, useMemo, useState } from "react";
import SkillMicroOpsPanel from "@/components/heroes/SkillMicroOpsPanel";
import type { EditableMicroOp } from "@/lib/simulator/simTypes";
import { buildSkillFlow } from "./actionFlow";
import { SkillHead, buildSections, callModesOf, gaugeInfoOf } from "./SkillUnitView";

type PanelProps = React.ComponentProps<typeof SkillMicroOpsPanel>;
type SiblingRow = { name: string; slot: string; raw_excerpt?: string | null; micro_ops_json?: string | null };

/* 발동 시점 저장값: 패널끼리 공유 */
let timingCache: Record<string, string> | null = null;
let timingLoad: Promise<Record<string, string>> | null = null;
const listeners = new Set<(v: Record<string, string>) => void>();
function loadTiming(): Promise<Record<string, string>> {
  if (timingCache) return Promise.resolve(timingCache);
  timingLoad ??= fetch("/api/op-timing?only=values", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { data: { values: {} } }))
    .then((j) => (timingCache = ((j as { data?: { values?: Record<string, string> } }).data?.values ?? {})))
    .catch(() => (timingCache = {}));
  return timingLoad;
}
function setTimingShared(next: Record<string, string>) {
  timingCache = next;
  listeners.forEach((f) => f(next));
}

const parseOps = (j?: string | null): EditableMicroOp[] => {
  try {
    const v = JSON.parse(j || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export default function SkillUnitPanel(props: Omit<PanelProps, "siblings"> & { formName: string; siblings: SiblingRow[] }) {
  const { formName, siblings, ...panel } = props;
  const [timing, setTiming] = useState<Record<string, string>>(timingCache ?? {});
  const [draft, setDraft] = useState<EditableMicroOp[] | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    listeners.add(setTiming);
    loadTiming().then(setTiming);
    return () => {
      listeners.delete(setTiming);
    };
  }, []);

  const ops = draft ?? (panel.override?.ops as EditableMicroOp[] | undefined) ?? parseOps(panel.skill.micro_ops_json);
  const flow = useMemo(
    () =>
      buildSkillFlow({
        heroId: panel.heroId,
        heroName: panel.heroName,
        formId: panel.formId,
        form: formName,
        row: panel.skill,
        ops,
        values: timing,
      }),
    [panel.heroId, panel.heroName, panel.formId, formName, panel.skill, ops, timing]
  );

  const save = async (key: string, v: string) => {
    setSaving(key);
    const next = { ...(timingCache ?? timing) };
    if (v) next[key] = v;
    else delete next[key];
    setTimingShared(next);
    try {
      const r = await fetch("/api/op-timing", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: { [key]: v } }) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      panel.onToast(v ? "발동 시점 저장 (시뮬레이터에 바로 적용)" : "기본 시점으로 되돌림");
    } catch (e) {
      panel.onToast(`저장 실패: ${String(e)}`);
    } finally {
      setSaving(null);
    }
  };

  const raw = String(panel.skill.raw_excerpt || "");
  const sib = siblings.map((s) => ({ name: s.name, slot: s.slot, raw: String(s.raw_excerpt || ""), ops: s.name === panel.skill.name ? ops : parseOps(s.micro_ops_json) }));
  return (
    <SkillMicroOpsPanel
      {...panel}
      siblings={siblings.map((s) => ({ name: s.name, slot: s.slot, kind: (s as { kind?: string | null }).kind ?? null }))}
      stageOf={(op) => flow.stageText.get(op.id)}
      onDraftChange={setDraft}
      skillHead={<SkillHead modes={callModesOf(panel.skill.slot, ops, raw, sib, panel.skill.name)} />}
      sections={buildSections({ flow, slot: panel.skill.slot, raw, saving, onSave: save, gauge: gaugeInfoOf(sib) })}
    />
  );
}
