"use client";

/**
 * Micro-Ops 편집기 (원문 대조형, 2026-12-05 개편)
 * - 14절 '새 분해기 보기'와 같은 모양: 원문 블록(대상·조건) 안에서 왼쪽 = 원문 줄, 오른쪽 = 그 줄의 op
 * - op 줄을 누르면 원문 줄 바로 아래에 편집 칸이 열림 (한 번에 하나)
 * - 묶음(Macro): 같은 macroGroupId 로 이어진 op 는 왼쪽 세로선으로 이어 보여 줌. 위 Sub-macro에 묶기·Sub-macro op 나누기
 * - 딸린 op(타격당 효과·횟수 다 차면)로 넣기·꺼내기, 다른 원문 줄로 옮기기, 줄마다 op 추가
 * - 저장 형식은 기존 micro_ops_json 그대로. op 가 붙은 원문 줄은 payload.srcLine 에 남김(엔진은 무시)
 * - 원문 글(coeffOrValue·condition)은 엔진이 읽는 곳이 있어 수치를 바꿔도 자동으로 덮지 않음
 */
import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, MessageSquare, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { enhancedLineTexts } from "@/components/dev-skill-ops/skillEnhance";
import { decodeComponentsToMicroOps, type DecodeEffectDef, type DecodeLine } from "@/lib/simulator/componentOpsDecoder";
import { ALLY_ROLE_OPTIONS, fillMissingMacroGroups, hydrateMicroOpV2 } from "@/lib/simulator/microOpsV2";
import type { EditableMicroOp, HeroSkillMicroOpsOverride, MacroStartCondition, MicroOpTranscendenceTag, MicroOpVariant } from "@/lib/simulator/simTypes";
import { KIND_COLOR, SkillText, TargetIcon } from "@/components/dev-skill-ops/DevSkillOpsWorkspace";
import OpForm, { BTN, BTN_DEL, F, INPUT, Row } from "@/components/heroes/microOpsEditor/OpForm";
import { placeOps, srcOf, type Dec } from "@/components/heroes/microOpsEditor/placeOps";
import {
  VARIANT_KEYS,
  chanceText,
  cleanName,
  fixLine,
  kindLabel,
  newId,
  parseTriggerParam,
  targetText,
  trigText,
  valueText,
  setMainHitsForDisplay,
  variantFromOp,
  variantText,
} from "@/components/heroes/microOpsEditor/opModel";

const ADD_BG = "#e4efff";
const ADD_BD = "#9dbcf2";
const MOD_BG = "#fff3c9";
const MOD_BD = "#e7c96a";

const TAG_LABEL: Record<MicroOpTranscendenceTag, string> = {
  base: "기본",
  upgrade: "스킬 강화",
  t2_add: "2초월부터 추가",
  t6_add: "6초월부터 추가",
  t12_add: "12초월부터 추가",
  t_variant: "초월 분기",
};

interface Props {
  heroId: string;
  heroName: string;
  attackType: string;
  formId: string;
  transcendence: number;
  skill: {
    id: string;
    slot: string;
    kind: string;
    name: string;
    cooldown_seconds: number | null;
    awakening_gauge_cost: number | null;
    icon_path: string | null;
    raw_excerpt: string;
    components_json: string;
    micro_ops_json?: string;
    micro_ops_dirty?: number;
    micro_ops_comment?: string;
  };
  override?: HeroSkillMicroOpsOverride;
  effectNames?: string[];
  /** 새 분해기(원문 줄 나누기)용 효과 사전. 없으면 효과 이름 연결 없이 줄만 나눔 */
  catalogEffects?: DecodeEffectDef[];
  onSaved: (overrides: Record<string, HeroSkillMicroOpsOverride>) => void;
  onToast: (msg: string) => void;
  /** 처음에 펼쳐 둘지 (기본 true). 도감·스탯 DB 화면에서는 접어 둔 채로 시작 */
  defaultOpen?: boolean;
  /** Dev-스킬 ops 탭: op 마다 발동 단계 표시 (예: '2 macro 실행 M1', '4③') */
  stageOf?: (op: EditableMicroOp) => string | undefined;
  /** Dev-스킬 ops 탭: 저장 전 편집 내용을 발동 순서 보기에 바로 반영 */
  onDraftChange?: (ops: EditableMicroOp[]) => void;
  /** 바깥에서 고른 op 를 펼쳐 둠 (발동 순서 보기에서 op 를 누르면) */
  focusOpId?: string | null;
  /** 스킬 단위 보기 (Dev-스킬 ops 탭): 머리(호출 방식·속성) + 칸(단계·macro 묶음)마다 op. 없으면 원문 줄 단위 보기 */
  skillHead?: React.ReactNode;
  /** 같은 형태의 다른 스킬 (스킬 변환 op 가 바뀌는 스킬 이름을 찾을 때) */
  siblings?: Array<{ name: string; slot: string; kind?: string | null }>;
  /** 원문 칸에 스킬 강화 줄 값을 넣어 보여 줌 (Dev-스킬 ops, 표시 전용) */
  skillEnhanced?: boolean;
  sections?: (ops: EditableMicroOp[]) => Array<{ key: string; head: React.ReactNode; opIds: string[]; tail?: React.ReactNode; tone?: "stage" | "macro" | "item" | "empty"; add?: Partial<EditableMicroOp> | null; group?: string }>;
}

const gidOf = (op: EditableMicroOp) => op.macroGroupId || `solo_${op.id}`;

/** sub-macro(M1, M2 …) 묶음 색: 중괄호·라벨·macro 실행 머리 (차분한 파스텔) */
// 각성(보라)·스킬 강화(초록)·6성(노랑)·초월(보라) 색과 겹치지 않게: 파랑 → 주황 → 장미 → 회갈 (사용자 2026-12-06)
const GROUP_TONE = [
  { text: "#1d4ed8", line: "#9db4dd", head: "#eef3ff" },
  { text: "#c2410c", line: "#f0b48f", head: "#fdf0e7" },
  { text: "#be185d", line: "#eaa7c4", head: "#fcedf3" },
  { text: "#6b5444", line: "#c7b5a6", head: "#f4efea" },
];

export default function SkillMicroOpsPanel({
  heroId,
  heroName,
  attackType,
  formId,
  transcendence,
  skill,
  override,
  effectNames = [],
  catalogEffects = [],
  onSaved,
  onToast,
  defaultOpen = true,
  stageOf,
  onDraftChange,
  focusOpId,
  skillHead,
  sections,
  siblings,
  skillEnhanced = false,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [saving, setSaving] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [lineView, setLineView] = useState(false);
  const simAttackType: "physical" | "magic" = attackType?.includes("마법") ? "magic" : "physical";

  const dec = useMemo<Dec>(() => {
    try {
      const r = decodeComponentsToMicroOps({ skill, effects: catalogEffects, attackType: simAttackType, siblings });
      return { ops: r.ops, lines: r.lines };
    } catch {
      return { ops: [], lines: [] };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skill.id, skill.components_json, skill.raw_excerpt, catalogEffects, simAttackType, (siblings || []).map((x) => `${x.slot}:${x.name}`).join("|")]);

  const enhLines = useMemo(() => (skillEnhanced ? enhancedLineTexts(dec.lines) : new Map<number, string>()), [skillEnhanced, dec]);
  const lineText = (li: number) => enhLines.get(li) ?? dec.lines[li].text;

  const dbOps = useMemo<EditableMicroOp[] | null>(() => {
    if (override?.ops && override.ops.length > 0) return fillMissingMacroGroups(override.ops, /^passive/.test(skill.slot)).map(hydrateMicroOpV2);
    if (skill.micro_ops_json) {
      try {
        const parsed = JSON.parse(skill.micro_ops_json) as EditableMicroOp[];
        // 손으로 만든 op 는 macro 칸이 비어 있을 수 있음 → 대상 규칙으로 채워 보여 줌 (엔진 compiler 와 같은 규칙)
        if (Array.isArray(parsed) && parsed.length > 0) return fillMissingMacroGroups(parsed, /^passive/.test(skill.slot)).map(hydrateMicroOpV2);
      } catch {
        // 아래로
      }
    }
    return null;
  }, [override, skill.micro_ops_json]);

  const initial = () => placeOps(dbOps ?? dec.ops.map(hydrateMicroOpV2), dec).ops;
  const [draft, setDraftRaw] = useState<EditableMicroOp[]>(initial);
  // 조건부 계수 추가 표시(+ / 각 타격에 + / 첫 타격에만 +)는 이 스킬 주 피해 타수를 봄
  setMainHitsForDisplay(draft);
  const [commentDraft, setCommentDraft] = useState<string>(() => override?.comment ?? skill.micro_ops_comment ?? "");
  useEffect(() => {
    setDraftRaw(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbOps, dec]);
  useEffect(() => {
    setCommentDraft(override?.comment ?? skill.micro_ops_comment ?? "");
  }, [override?.comment, skill.micro_ops_comment]);

  const placed = useMemo(() => placeOps(draft, dec), [draft, dec]);
  const ops = placed.ops;
  useEffect(() => {
    onDraftChange?.(ops);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ops]);
  useEffect(() => {
    if (focusOpId) {
      setOpen(true);
      setOpenId(focusOpId);
    }
  }, [focusOpId]);
  const lineOf = placed.lineOf;
  const setDraft = (fn: (prev: EditableMicroOp[]) => EditableMicroOp[]) => setDraftRaw((prev) => placeOps(fn(placeOps(prev, dec).ops), dec).ops);

  const isDirty = Boolean(override?.dirty || skill.micro_ops_dirty === 1);

  /* ---------- 묶음 번호 ---------- */
  const groupNo: number[] = [];
  const groupStart: boolean[] = [];
  const groupEnd: boolean[] = [];
  const groupSize = new Map<number, number>();
  // 묶음 번호 = macro 칸 첫 등장 순서 (원문에서 떨어져 있어도 같은 macro 면 같은 번호)
  const gidNo = new Map<string, number>();
  ops.forEach((op, i) => {
    const same = i > 0 && gidOf(ops[i - 1]) === gidOf(op);
    if (!gidNo.has(gidOf(op))) gidNo.set(gidOf(op), gidNo.size + 1);
    groupNo[i] = gidNo.get(gidOf(op))!;
    groupStart[i] = !same;
    groupSize.set(groupNo[i], (groupSize.get(groupNo[i]) ?? 0) + 1);
  });
  ops.forEach((_, i) => (groupEnd[i] = i === ops.length - 1 || groupNo[i + 1] !== groupNo[i]));
  const groupIdx = (i: number) => ops.map((_, j) => j).filter((j) => groupNo[j] === groupNo[i]);

  /* ---------- 편집 동작 ---------- */
  const patchOp = (id: string, patch: Partial<EditableMicroOp>) =>
    setDraft((prev) =>
      prev.map((op) => {
        if (op.id !== id) return op;
        const next = { ...op, ...patch };
        // 0초월 분기가 있으면 기본 칸과 같이 고침 (예전 편집기와 같은 규칙)
        if (op.variants?.[0]?.minTranscendence === 0) {
          const v0: Record<string, unknown> = { ...op.variants[0] };
          for (const k of VARIANT_KEYS) if (k in patch) v0[k] = (patch as Record<string, unknown>)[k];
          next.variants = [v0 as unknown as MicroOpVariant, ...op.variants.slice(1)];
        }
        return next;
      })
    );
  const patchVariant = (id: string, vi: number, patch: Partial<EditableMicroOp>) =>
    setDraft((prev) =>
      prev.map((op) => {
        if (op.id !== id || !op.variants) return op;
        const vars = op.variants.map((v, j) => {
          if (j !== vi) return v;
          const nv: Record<string, unknown> = { ...v };
          for (const [k, val] of Object.entries(patch)) if ((VARIANT_KEYS as readonly string[]).includes(k) || k === "minTranscendence") nv[k] = val;
          return nv as unknown as MicroOpVariant;
        });
        const first = vars[0];
        return first?.minTranscendence === 0 ? { ...op, ...Object.fromEntries(VARIANT_KEYS.filter((k) => k in patch).map((k) => [k, (first as unknown as Record<string, unknown>)[k]])), variants: vars } : { ...op, variants: vars };
      })
    );
  const setVariants = (id: string, vars: MicroOpVariant[] | undefined) =>
    setDraft((prev) =>
      prev.map((op) =>
        op.id !== id
          ? op
          : {
              ...op,
              variants: vars && vars.length ? vars : undefined,
              transcendenceTag: vars && vars.length ? (op.transcendenceTag === "base" || !op.transcendenceTag ? "t_variant" : op.transcendenceTag) : op.transcendenceTag === "t_variant" ? "base" : op.transcendenceTag,
            }
      )
    );

  const moveOp = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= ops.length) return;
    if (lineOf[j] !== lineOf[i]) {
      // 다른 원문 줄로 넘어감
      const target = lineOf[j] >= 0 ? dec.lines[lineOf[j]].text : undefined;
      setDraft((prev) => {
        const arr = placeOps(prev, dec).ops.map((op) => (op.id === ops[i].id ? withSrc(op, target) : op));
        return arr;
      });
      return;
    }
    setDraft((prev) => {
      const arr = [...placeOps(prev, dec).ops];
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return arr;
    });
  };
  const withSrc = (op: EditableMicroOp, text: string | undefined): EditableMicroOp => {
    const pay: Record<string, unknown> = { ...(op.payload || {}) };
    if (text) pay.srcLine = text;
    else pay.srcLine = "(붙지 않음)";
    // 원문 글이 예전 줄 글 그대로였으면 새 줄 글로 바꿈
    const old = srcOf(op);
    const coeff = text && old && fixLine(op.coeffOrValue) === fixLine(old) ? text : op.coeffOrValue;
    return { ...op, coeffOrValue: coeff, payload: pay };
  };
  const bindUp = (i: number) => {
    if (i <= 0) return;
    const prevOp = ops[i - 1];
    const g = prevOp.macroGroupId || newId("macro");
    setDraft((prev) =>
      prev.map((op) => (op.id === prevOp.id ? { ...op, macroGroupId: g } : op.id === ops[i].id ? { ...op, macroGroupId: g, macroCondition: prevOp.macroCondition } : op))
    );
  };
  const splitHere = (i: number) => {
    const ids = new Set(groupIdx(i).filter((j) => j >= i).map((j) => ops[j].id));
    const g = newId("macro");
    setDraft((prev) => prev.map((op) => (ids.has(op.id) ? { ...op, macroGroupId: g } : op)));
  };
  const setGroupCond = (i: number, cond: MacroStartCondition) => {
    const ids = new Set(groupIdx(i).map((j) => ops[j].id));
    setDraft((prev) => prev.map((op) => (ids.has(op.id) ? { ...op, macroCondition: cond.type === "none" ? undefined : cond } : op)));
  };
  const removeOp = (id: string) => {
    setDraft((prev) => prev.filter((op) => op.id !== id));
    setOpenId(null);
  };
  const nestIntoPrev = (i: number, key: "perHitOps" | "onExpireOps") => {
    const parent = ops[i - 1];
    const child = ops[i];
    const { srcLine: _s, ...cp } = (child.payload || {}) as Record<string, unknown>;
    void _s;
    const sub = { ...child, payload: cp } as EditableMicroOp;
    setDraft((prev) =>
      prev
        .filter((op) => op.id !== child.id)
        .map((op) => (op.id === parent.id ? { ...op, payload: { ...(op.payload || {}), [key]: [...(op.payload?.[key] || []), sub] } } : op))
    );
    setOpenId(parent.id);
  };
  const extractSub = (parentId: string, key: "perHitOps" | "onExpireOps", si: number) => {
    setDraft((prev) => {
      const out: EditableMicroOp[] = [];
      for (const op of prev) {
        if (op.id !== parentId) {
          out.push(op);
          continue;
        }
        const subs = [...(op.payload?.[key] || [])];
        const [sub] = subs.splice(si, 1);
        out.push({ ...op, payload: { ...(op.payload || {}), [key]: subs.length ? subs : undefined } });
        if (sub) out.push({ ...sub, macroGroupId: op.macroGroupId, payload: { ...(sub.payload || {}), srcLine: srcOf(op) } as EditableMicroOp["payload"] });
      }
      return out;
    });
  };
  /** 실행 순서 단계 머리 '+ op': 그 단계 발동 칸으로 새 op */
  const addOpAtStage = (preset: Partial<EditableMicroOp>) => {
    const id = newId(`${skill.id}_op`);
    const op = hydrateMicroOpV2({
      id,
      macroGroupId: preset.macroGroupId ?? newId("macro"),
      queueType: "Pre",
      opKind: "stat_mod",
      transcendenceTag: "base",
      name: "-새 효과",
      target: "단일 적군",
      chancePct: 100,
      condition: "즉시",
      coeffOrValue: "",
      targetSide: "enemy",
      targetSelector: "single",
      targetCount: 1,
      ...preset,
      payload: { effectName: "새 효과", durationType: "turn", durationValue: 2, srcLine: "(붙지 않음)" } as EditableMicroOp["payload"],
    } as EditableMicroOp);
    setDraft((prev) => [...prev, op]);
    setOpenId(id);
  };
  const stageAddBtn = (preset: Partial<EditableMicroOp> | null | undefined) =>
    preset === undefined ? null : (
      <button
        type="button"
        disabled={!preset}
        onClick={() => preset && addOpAtStage(preset)}
        title={preset ? "이 단계에 새 op 추가 (발동 칸이 이 단계로 맞춰짐)" : "엔진에 이 단계에서 발동하는 조건이 없어요"}
        className="ml-auto shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-[#d0d7de] bg-white text-[11.5px] font-semibold hover:border-[#2f6fed] disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <Plus className="w-3 h-3" /> op
      </button>
    );
  const addOpToLine = (li: number) => {
    const l = li >= 0 ? dec.lines[li] : undefined;
    const sameBlock = ops.find((_, j) => lineOf[j] >= 0 && l && dec.lines[lineOf[j]].header === l.header);
    const id = newId(`${skill.id}_op`);
    const op = hydrateMicroOpV2({
      id,
      macroGroupId: newId("macro"),
      queueType: "Pre",
      opKind: "stat_mod",
      transcendenceTag: l?.section === "transcendence" ? (l.level === 2 ? "t2_add" : l.level === 6 ? "t6_add" : "t12_add") : l?.section === "upgrade" ? "upgrade" : "base",
      name: "-새 효과",
      target: sameBlock?.target ?? "단일 적군",
      chancePct: 100,
      condition: l?.conditions.join(" · ") || "즉시",
      coeffOrValue: l?.text ?? "",
      targetSide: sameBlock?.targetSide ?? "enemy",
      targetSelector: sameBlock?.targetSelector ?? "single",
      targetCount: sameBlock?.targetCount ?? 1,
      targetFilter: sameBlock?.targetFilter,
      triggerType: sameBlock?.triggerType ?? "immediate",
      triggerParam: sameBlock?.triggerParam,
      payload: { effectName: "새 효과", durationType: "turn", durationValue: 2, ...(l ? { srcLine: l.text } : {}) } as EditableMicroOp["payload"],
    });
    setDraft((prev) => [...prev, op]);
    setOpenId(id);
  };

  /* ---------- 저장 ---------- */
  const put = async (body: Record<string, unknown>) => {
    const res = await fetch("/api/heroes/micro-ops", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return (await res.json()) as { ok?: boolean; overrides?: Record<string, HeroSkillMicroOpsOverride> };
  };
  const handleSave = async () => {
    setSaving(true);
    try {
      const data = await put({ action: "save", skillId: skill.id, heroId, heroName, formId, slot: skill.slot, skillName: skill.name, comment: commentDraft, ops });
      if (data.ok && data.overrides) {
        onSaved(data.overrides);
        onToast(`[${skill.name}] μ-Ops 저장 완료 (Dirty 표시됨)`);
      }
    } finally {
      setSaving(false);
    }
  };
  const handleClearDirty = async () => {
    setSaving(true);
    try {
      const data = await put({ action: "clear_dirty", skillId: skill.id, comment: "", ops });
      if (data.ok && data.overrides) {
        setCommentDraft("");
        onSaved(data.overrides);
        onToast(`[${skill.name}] Dirty 해제 완료`);
      }
    } finally {
      setSaving(false);
    }
  };
  const handleReset = async () => {
    setSaving(true);
    try {
      const auto = placeOps(dec.ops.map(hydrateMicroOpV2), dec).ops;
      await put({ action: "reset", skillId: skill.id });
      const data = await put({ action: "clear_dirty", skillId: skill.id, comment: "", ops: auto });
      if (data.ok && data.overrides) {
        setCommentDraft("");
        setDraftRaw(auto);
        onSaved(data.overrides);
        onToast(`[${skill.name}] 원문 자동 분해 결과로 되돌림`);
      }
    } finally {
      setSaving(false);
    }
  };

  /* ---------- 블록 ---------- */
  type Block = { key: string; section: DecodeLine["section"]; level: number; header: string; conds: string[]; lis: number[] };
  const blocks: Block[] = [];
  dec.lines.forEach((l, li) => {
    const key = `${l.section}|${l.level}|${l.header}|${l.conditions.join("|")}`;
    const last = blocks[blocks.length - 1];
    if (last && last.key === key) last.lis.push(li);
    else blocks.push({ key, section: l.section, level: l.level, header: l.header, conds: l.conditions, lis: [li] });
  });
  const orphanIdx = ops.map((_, i) => i).filter((i) => lineOf[i] < 0);
  const opNo = new Map(ops.map((op, i) => [op.id, i + 1]));

  const inactive = (op: EditableMicroOp) =>
    (op.transcendenceTag === "t2_add" && transcendence < 2) || (op.transcendenceTag === "t6_add" && transcendence < 6) || (op.transcendenceTag === "t12_add" && transcendence < 12);

  const renderOpRows = (idxs: number[], noGroup = false) =>
    idxs.map((i) => {
      const op = ops[i];
      const actV = (op.variants || []).filter((v) => v.minTranscendence > 0 && transcendence >= v.minTranscendence).sort((a, b) => b.minTranscendence - a.minTranscendence)[0];
      // 조건부 추가 피해는 엔진처럼 원래 문장(각 공격마다 등)을 유지 (compiler variant 적용과 같음)
      const actM = actV ? ({ ...op, ...actV, opKind: op.opKind, variants: undefined, ...(op.opKind === "conditional_bonus_damage" ? { coeffOrValue: op.coeffOrValue } : {}) } as EditableMicroOp) : null;
      const strike = (now: string, base: string) => (actM && now !== base ? "line-through decoration-[#7c3aed] opacity-60" : "");
      const addTag =
        op.transcendenceTag === "t2_add" ? 2 : op.transcendenceTag === "t6_add" ? 6 : op.transcendenceTag === "t12_add" ? 12 : 0;
      const multi = (groupSize.get(groupNo[i]) ?? 1) > 1;
      const sel = openId === op.id;
      return (
        <div key={op.id} className={inactive(op) ? "opacity-55" : ""}>
          <button
            type="button"
            onClick={() => setOpenId(sel ? null : op.id)}
            className={`relative w-full text-left ${noGroup ? OP_COLS_NG : OP_COLS} pl-1 pr-3 py-1.5 text-[12.5px] leading-snug ${sel ? "bg-[#e4efff]" : addTag ? "bg-[#f3efff] hover:bg-[#ebe4ff]" : op.transcendenceTag === "upgrade" ? "bg-[#ecfdf3] hover:bg-[#dcfce7]" : "hover:bg-[#eef2f7]"}`}
          >
            <span className="relative self-stretch">
              {!noGroup && multi && (
                <span
                  className="absolute left-[9px] w-[3px] bg-[#8fa9e8]"
                  style={{ top: groupStart[i] ? 6 : -6, bottom: groupEnd[i] ? 6 : -6, borderRadius: 2 }}
                />
              )}
              {!noGroup && groupStart[i] && <span className={`relative ml-[16px] text-[11px] font-bold ${multi ? "text-[#2f55b5]" : "text-[#57606a]"}`}>M{groupNo[i]}</span>}
            </span>
            <span className="text-[13.5px] font-extrabold text-[#1f2328] pl-1">{i + 1}</span>
            <span className="flex flex-wrap items-start gap-1 min-w-0">
              <span className="px-1 rounded text-[10.5px] font-bold text-white whitespace-nowrap" style={{ background: KIND_COLOR[op.opKind] || "#868e96" }}>
                {kindLabel(op.opKind)}
              </span>
              {addTag > 0 && (
                <span
                  className={`px-1 rounded text-[10.5px] font-bold whitespace-nowrap ${transcendence >= addTag ? "bg-[#7c3aed] text-white" : "border border-[#a78bfa] text-[#6d28d9] bg-white"}`}
                  title={transcendence >= addTag ? `${addTag}초월 달성: 추가된 효과` : `${addTag}초월 미달성: 달성하면 추가`}
                >
                  {addTag}초월
                </span>
              )}
              {op.transcendenceTag === "upgrade" && <span className="px-1 rounded text-[10.5px] font-bold whitespace-nowrap bg-[#d1fae5] text-[#064e3b] border border-[#6ee7b7]" title="스킬 강화로 추가된 효과">강화</span>}
            </span>
            <b className="text-[#0f172a] break-keep">{cleanName(op.name)}</b>
            <span className={`text-[#1d4ed8] break-keep ${actM ? strike(valueText(actM, actV?.payload || {}), valueText(op)) : ""}`}>{valueText(op)}</span>
            <span className={`font-semibold break-keep ${op.targetSide === "enemy" ? "text-[#b42318]" : "text-[#1d5fae]"} ${actM ? strike(targetText(actM), targetText(op)) : ""}`}>{targetText(op)}</span>
            <span className="text-[#1f2328] break-keep">
              <span className={actM ? strike(trigText(actM), trigText(op)) : ""}>{trigText(op)}</span>
              {/* 스킬 단위 보기에선 칸 묶음이 단계를 보여 주니, 시점을 직접 고른 op(*)만 표시 */}
              {stageOf?.(op) && (lineView || !sections || String(stageOf(op)).includes("*")) && (
                <span className="ml-1 inline-block px-1 rounded border border-[#9dbcf2] bg-[#e4efff] text-[11px] font-semibold whitespace-nowrap" title="발동 순서 단계 (* = 시점을 직접 고름)">
                  {stageOf(op)}
                </span>
              )}
            </span>
            <span className="text-right tabular-nums whitespace-nowrap">{chanceText(op)}</span>
          </button>
          {(() => {
            // 초월로 바뀌는 값 = 표 칸 그대로 보라색 줄로 미리 적어 둠. 달성하면 진하게(바뀐 칸만 위 기본 값에 취소선), 미달이면 흐리게
            const vars = (op.variants || []).filter((v) => v.minTranscendence > 0).sort((a, b) => a.minTranscendence - b.minTranscendence);
            if (!vars.length) return null;
            const activeVr = [...vars].reverse().find((v) => transcendence >= v.minTranscendence);
            return vars.map((vr, k) => {
              const merged = { ...op, ...vr, opKind: op.opKind, variants: undefined, ...(op.opKind === "conditional_bonus_damage" ? { coeffOrValue: op.coeffOrValue } : {}) } as EditableMicroOp;
              const on = vr === activeVr;
              const reached = transcendence >= vr.minTranscendence;
              const dv = valueText(merged, vr.payload || {});
              const dt = targetText(merged);
              const dg = trigText(merged);
              const dc = chanceText(merged);
              const cell = (val: string, base: string, cls = "") => <span className={`break-keep ${val !== base ? `font-semibold ${cls}` : "text-[#8c959f]"}`}>{val !== base ? val : "〃"}</span>;
              return (
                <div
                  key={k}
                  title={reached ? (on ? `${vr.minTranscendence}초월 달성: 지금 이 값으로 계산` : `${vr.minTranscendence}초월 달성 (더 높은 초월 값이 덮음)`) : `${vr.minTranscendence}초월 미달성: 달성하면 이 값`}
                  className={`${noGroup ? OP_COLS_NG : OP_COLS} pl-1 pr-3 py-1 text-[12.5px] leading-snug ${on ? "bg-[#f3efff]" : reached ? "bg-[#faf8ff] opacity-70" : "bg-[#faf8ff] opacity-45"}`}
                >
                  <span />
                  <span className="font-mono text-[11px] text-[#57606a]">↳</span>
                  <span>
                    <span className={`px-1 rounded text-[10.5px] font-bold whitespace-nowrap ${reached ? "bg-[#7c3aed] text-white" : "border border-[#a78bfa] text-[#6d28d9] bg-white"}`}>
                      {vr.minTranscendence}초월
                    </span>
                  </span>
                  <span />
                  {cell(dv, valueText(op), "text-[#1d4ed8]")}
                  {cell(dt, targetText(op), merged.targetSide === "enemy" ? "text-[#b42318]" : "text-[#1d5fae]")}
                  {cell(dg, trigText(op), "text-[#1f2328]")}
                  <span className="text-right tabular-nums whitespace-nowrap">{dc !== chanceText(op) ? dc : <span className="text-[#8c959f]">〃</span>}</span>
                </div>
              );
            });
          })()}
          {(["perHitOps", "onExpireOps"] as const).map((key) =>
            (op.payload?.[key] || []).map((sub, k) => {
              const so = { ...op, ...sub, payload: sub.payload ?? sub, variants: undefined } as unknown as EditableMicroOp;
              return (
                <button
                  key={`${key}${k}`}
                  type="button"
                  onClick={() => setOpenId(op.id)}
                  className={`w-full text-left ${noGroup ? OP_COLS_NG : OP_COLS} pl-1 pr-3 py-1 text-[12.5px] leading-snug hover:bg-[#eef2f7]`}
                >
                  <span />
                  <span className="text-[12.5px] font-bold text-[#1f2328] pl-1">
                    {i + 1}.{k + 1}
                  </span>
                  <span>
                    <span className="px-1 rounded text-[10.5px] font-bold text-white whitespace-nowrap" style={{ background: KIND_COLOR[sub.opKind ?? ""] || "#868e96" }}>
                      {kindLabel(String(sub.opKind || ""))}
                    </span>
                  </span>
                  <b className="text-[#0f172a] break-keep">{cleanName(sub.name)}</b>
                  <span className="text-[#1d4ed8] break-keep">{valueText(sub as EditableMicroOp)}</span>
                  <span className={`font-semibold break-keep ${so.targetSide === "enemy" ? "text-[#b42318]" : "text-[#1d5fae]"}`}>{sub.targetSelector || sub.targetSide ? targetText(so) : "〃"}</span>
                  <span className="text-[#1f2328] break-keep">{key === "perHitOps" ? "타격마다" : `${cleanName(op.name)} 터질 때`}</span>
                  <span className="text-right tabular-nums whitespace-nowrap">{chanceText(sub as EditableMicroOp)}</span>
                </button>
              );
            })
          )}
        </div>
      );
    });

  const renderEditor = (i: number) => {
    const op = ops[i];
    const prevOp = i > 0 ? ops[i - 1] : null;
    const sameAsPrev = prevOp && gidOf(prevOp) === gidOf(op);
    const cond: MacroStartCondition = op.macroCondition ?? { type: "none" };
    const vars = op.variants || [];
    return (
      <div className="col-span-2 border-t border-[#c9d6ee] bg-[#f7f9fc] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5 pb-1.5 mb-1 border-b border-[#e3e8ef]">
          <b className="text-[13px] mr-1">#{i + 1} 편집</b>
          <button type="button" className={BTN} disabled={i === 0} onClick={() => moveOp(i, -1)} title="위로">
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button type="button" className={BTN} disabled={i === ops.length - 1} onClick={() => moveOp(i, 1)} title="아래로">
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          {prevOp && !sameAsPrev && (
            <button type="button" className={BTN} onClick={() => bindUp(i)} title="이 op 를 바로 위 op 의 sub-macro(같은 macro 묶음)에 넣음">
              위 Sub-macro에 묶기
            </button>
          )}
          {sameAsPrev && (
            <button type="button" className={BTN} onClick={() => splitHere(i)} title="이 op 부터 새 sub-macro 로 나눔 (위 op 들과 다른 macro 묶음)">
              Sub-macro op 나누기
            </button>
          )}
          {prevOp && (prevOp.opKind === "damage" || prevOp.opKind === "conditional_bonus_damage") && (
            <button type="button" className={BTN} onClick={() => nestIntoPrev(i, "perHitOps")}>
              #{i}의 타격당 효과로 넣기
            </button>
          )}
          {prevOp && prevOp.payload?.durationType === "count" && (
            <button type="button" className={BTN} onClick={() => nestIntoPrev(i, "onExpireOps")}>
              #{i}의 터질 때 효과로 넣기
            </button>
          )}
          <span className="flex-1" />
          <button type="button" className={BTN_DEL} onClick={() => removeOp(op.id)} title="op 삭제">
            <Trash2 className="w-3.5 h-3.5" /> 삭제
          </button>
          <button type="button" className={BTN} onClick={() => setOpenId(null)} title="닫기">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <Row label="원문 줄">
          <select
            value={lineOf[i]}
            onChange={(e) => {
              const li = Number(e.target.value);
              setDraft((prev) => prev.map((o) => (o.id === op.id ? withSrc(o, li >= 0 ? dec.lines[li].text : undefined) : o)));
            }}
            className={`${INPUT} w-[520px] max-w-full`}
          >
            <option value={-1}>원문 줄에 붙이지 않음</option>
            {dec.lines.map((l, li) => (
              <option key={li} value={li}>
                {l.section === "transcendence" ? `${l.level}초월 · ` : l.section === "upgrade" ? "강화 · " : ""}
                {l.text.length > 70 ? `${l.text.slice(0, 70)}…` : l.text}
              </option>
            ))}
          </select>
        </Row>
        <Row label="묶음">
          <span className="font-semibold">M{groupNo[i]}</span>
          <F label="큐">
            <select value={op.queueType} onChange={(e) => patchOp(op.id, { queueType: e.target.value as EditableMicroOp["queueType"] })} className={INPUT}>
              <option value="Pre">Pre 선행</option>
              <option value="Interrupt">Interrupt 끼어들기</option>
              <option value="Enqueue">Enqueue 적재</option>
            </select>
          </F>
          <F label="적용">
            <select value={op.transcendenceTag ?? "base"} onChange={(e) => patchOp(op.id, { transcendenceTag: e.target.value as MicroOpTranscendenceTag })} className={INPUT}>
              {(Object.keys(TAG_LABEL) as MicroOpTranscendenceTag[]).map((t) => (
                <option key={t} value={t}>
                  {TAG_LABEL[t]}
                </option>
              ))}
            </select>
          </F>
          <F label="활성 조건">
            <select
              value={cond.type}
              onChange={(e) => setGroupCond(i, e.target.value === "ally_role_min" ? { type: "ally_role_min", role: "만능형", minCount: 3 } : { type: "none" })}
              className={INPUT}
            >
              <option value="none">항상</option>
              <option value="ally_role_min">아군 편성 (형 N명 이상)</option>
            </select>
            {cond.type === "ally_role_min" && (
              <>
                <select value={cond.role ?? "만능형"} onChange={(e) => setGroupCond(i, { ...cond, role: e.target.value as MacroStartCondition["role"] })} className={INPUT}>
                  {ALLY_ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={cond.minCount ?? 3}
                  onChange={(e) => setGroupCond(i, { ...cond, minCount: Math.max(1, Number(e.target.value) || 1) })}
                  className={`${INPUT} w-14`}
                />
                <span>명 이상</span>
              </>
            )}
          </F>
        </Row>

        <OpForm op={op} mode="op" attackType={simAttackType} effectNames={effectNames} onChange={(patch) => patchOp(op.id, patch)} />

        {(["perHitOps", "onExpireOps"] as const).some((k) => (op.payload?.[k] || []).length) && (
          <Row label="꺼내기">
            {(["perHitOps", "onExpireOps"] as const).map((k) =>
              (op.payload?.[k] || []).map((s, si) => (
                <button key={`${k}${si}`} type="button" className={BTN} onClick={() => extractSub(op.id, k, si)}>
                  {cleanName(s.name)} 를 따로 op 로
                </button>
              ))
            )}
          </Row>
        )}

        <Row label="초월 분기">
          <div className="w-full space-y-1">
            {vars.map((vr, vi) => (
              <VariantRow
                key={vi}
                op={op}
                vr={vr}
                active={vars.filter((v) => transcendence >= v.minTranscendence).sort((a, b) => b.minTranscendence - a.minTranscendence)[0] === vr}
                onMin={(m) => patchVariant(op.id, vi, { minTranscendence: m } as Partial<EditableMicroOp>)}
                onPatch={(patch) => patchVariant(op.id, vi, patch)}
                onRemove={() => setVariants(op.id, vars.filter((_, j) => j !== vi))}
                attackType={simAttackType}
                effectNames={effectNames}
              />
            ))}
            <button
              type="button"
              className={BTN}
              onClick={() => {
                const last = vars[vars.length - 1];
                const used = new Set(vars.map((v) => v.minTranscendence));
                const m = ([2, 6, 12] as const).find((t) => !used.has(t)) ?? 12;
                const base = last ? ({ ...op, ...last, opKind: op.opKind } as EditableMicroOp) : op;
                setVariants(op.id, [...vars, variantFromOp(base, m)]);
              }}
            >
              <Plus className="w-3.5 h-3.5" /> 초월 분기 추가
            </button>
          </div>
        </Row>
      </div>
    );
  };

  const lineRows = (lis: number[], orphan = false) => {
    const rows = orphan ? [{ li: -1, idxs: orphanIdx }] : lis.map((li) => ({ li, idxs: ops.map((_, i) => i).filter((i) => lineOf[i] === li) }));
    return rows.map(({ li, idxs }, ri) => {
      const l = li >= 0 ? dec.lines[li] : undefined;
      const openHere = idxs.find((i) => ops[i].id === openId);
      const changed = l && (l.mode === "change" || l.mode === "call") ? l.opIds.map((id) => placed.decToDraft.get(id) ?? id).filter((id) => opNo.has(id)) : [];
      return (
        <React.Fragment key={`${li}_${ri}`}>
          <div className={`group px-3 py-1.5 text-[13px] leading-[1.6] ${ri ? "border-t border-[#eaeef2]" : ""}`}>
            {l ? (
              <>
                <span className="mr-1.5 text-[#94a3b8]">-</span>
                <SkillText text={lineText(li)} />
              </>
            ) : (
              <span>원문 줄을 정하지 않은 op</span>
            )}
            {l && l.mode !== "skill" && (
              <button type="button" onClick={() => addOpToLine(li)} className="ml-2 inline-flex items-center gap-0.5 px-1.5 rounded border border-[#d0d7de] bg-white text-[11.5px] font-semibold align-middle hover:bg-[#f3f4f6] opacity-0 group-hover:opacity-100 focus:opacity-100" title="이 줄에 op 추가">
                <Plus className="w-3 h-3" /> op
              </button>
            )}
          </div>
          <div className={`bg-[#f8fafc] ${ri ? "border-t border-[#eaeef2]" : ""}`}>
            {renderOpRows(idxs)}
            {changed.map((id) => {
              const op = ops.find((o) => o.id === id)!;
              const vr = l!.level ? (op.variants || []).find((x) => x.minTranscendence === l!.level && fixLine(x.coeffOrValue) === fixLine(l!.text)) || (op.variants || []).find((x) => x.minTranscendence === l!.level) : undefined;
              return (
                <button key={id} type="button" onClick={() => setOpenId(id)} className="block w-full text-left px-3 py-1.5 text-[12.5px] hover:bg-[#eef2f7]">
                  → <b>#{opNo.get(id)} {cleanName(op.name)}</b>{" "}
                  {l!.mode === "call"
                    ? "가 실행하는 스킬의 설명 줄"
                    : l!.level === 0
                    ? "에 강화 값으로 반영"
                    : vr
                    ? `${l!.level}초월부터 ${variantText(op, vr)}`
                    : (() => {
                        const ru = parseTriggerParam(op).roundUp;
                        return ru && ru.tr === l!.level ? `${ru.tr}초월부터 라운드당 ${ru.n}회` : "에 반영";
                      })()}
                </button>
              );
            })}
            {l?.mode === "skill" && <div className="px-3 py-1.5 text-[12.5px]">스킬 쿨타임 칸 (op 아님)</div>}
            {l && !idxs.length && !changed.length && l.mode !== "skill" && (() => {
              // '별개 취급' 줄은 스킬 호출 op 의 칸
              const call = /별개\s*취급/.test(l.text) ? ops.find((o) => parseTriggerParam(o).separateCast) : undefined;
              return call ? (
                <button type="button" onClick={() => setOpenId(call.id)} className="block w-full text-left px-3 py-1.5 text-[12.5px] hover:bg-[#eef2f7]">
                  → <b>#{opNo.get(call.id)} {cleanName(call.name)}</b> 의 별개 취급 칸
                </button>
              ) : (
                <div className="px-3 py-1.5 text-[12.5px]">op 없음</div>
              );
            })()}
          </div>
          {openHere !== undefined && renderEditor(openHere)}
        </React.Fragment>
      );
    });
  };

  /** 스킬 단위 보기: op 하나 = 한 줄 (왼쪽 = 그 op 의 원문 줄) */
  const opLineRows = (idxs: number[]) =>
    idxs.map((i, ri) => {
      const op = ops[i];
      const l = lineOf[i] >= 0 ? dec.lines[lineOf[i]] : undefined;
      return (
        <React.Fragment key={op.id}>
          <div className={`px-3 py-1.5 text-[13px] leading-[1.6] ${ri ? "border-t border-[#eaeef2]" : ""} ${inactive(op) ? "opacity-45" : ""}`}>
            {l ? (
              <>
                {/* 초월·강화로 추가된 줄은 종류 칸 태그로 충분 → 원문 앞 pill 없음 */}
                <SkillText text={lineText(lineOf[i])} />
              </>
            ) : (
              <span>원문 줄 없음</span>
            )}
          </div>
          <div className={`bg-[#f8fafc] ${ri ? "border-t border-[#eaeef2]" : ""}`}>{renderOpRows([i], true)}</div>
          {openId === op.id && renderEditor(i)}
        </React.Fragment>
      );
    });

  const blockBox = (key: string, band: React.ReactNode, head: React.ReactNode, body: React.ReactNode) => (
    <div key={key} className="border border-[#d0d7de] rounded-xl overflow-hidden bg-white">
      {band}
      {head}
      <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
        <div className="px-3 pt-1.5 pb-1 text-[12px] font-semibold text-[#1f2328] border-b border-[#eaeef2]">원문 줄</div>
        <div className="pt-1.5 pb-1 border-b border-[#eaeef2] bg-[#f8fafc]">
          <div className={`${OP_COLS} pl-1 pr-3 text-[12px] font-semibold text-[#1f2328]`}>
            <span className="pl-[16px]">묶음</span>
            <span className="whitespace-nowrap">μ-ops #</span>
            <span>종류</span>
            <span>효과</span>
            <span>수치</span>
            <span>대상</span>
            <span>발동</span>
            <span className="text-right">확률</span>
          </div>
        </div>
        {body}
      </div>
    </div>
  );

  const hasLines = dec.lines.length > 0;

  return (
    <div className="mt-1.5 rounded-xl border border-[#d0d7de] bg-white overflow-hidden">
      <button type="button" onClick={() => setOpen((v) => !v)} className="w-full px-3 py-2 flex items-center justify-between text-[13px] font-semibold text-[#1f2328] hover:bg-[#f6f8fa]">
        <span className="flex flex-wrap items-center gap-2">
          <span>Ops 편집</span>
          {/* 항목마다 옅은 테두리 칩: 이름(보통) + 개수(굵게) (사용자 2026-12-06: 뭐가 몇 개인지 구분) */}
          {(
            [
              ["Sub Macro-op", `${gidNo.size}개`],
              ["μ-ops", `${ops.length}개`],
            ] as Array<[string, string]>
          ).map(([k, v]) => (
            <span key={k} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[#d0d7de] bg-[#f6f8fa] text-[12.5px]">
              <span className="font-normal">{k}</span>
              <b className="font-extrabold">{v}</b>
            </span>
          ))}
          {/* 초월 = 'N초월', 각성 형태 파스텔 보라 / 6성 형태 파스텔 노랑 (사용자 2026-12-06) */}
          {(() => {
            const awk = /각성|awakened/i.test(String(formId || ""));
            return (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[12.5px] font-extrabold ${awk ? "border-[#c9b8f0] bg-[#efe9fc] text-[#5b3fa8]" : "border-[#ecd58a] bg-[#fdf6d8] text-[#7a5d00]"}`}
                title={awk ? "각성 형태" : "6성 형태"}
              >
                {transcendence}초월
              </span>
            );
          })()}
          {isDirty && (
            <span className="px-1.5 rounded text-[11.5px] font-bold" style={{ background: MOD_BG, border: `1px solid ${MOD_BD}` }}>
              수정됨 (검토 필요)
            </span>
          )}
          {commentDraft && (
            <span className="inline-flex items-center gap-1 px-1.5 rounded text-[11.5px] max-w-xs truncate" style={{ background: ADD_BG, border: `1px solid ${ADD_BD}` }}>
              <MessageSquare className="w-3 h-3 shrink-0" /> {commentDraft}
            </span>
          )}
        </span>
        <span className="text-[12px] font-normal">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>

      {open && (
        <div className="p-3 border-t border-[#d0d7de] bg-[#fbfcfd] space-y-2.5">
          <div className="overflow-x-auto">
            <div className="space-y-2.5 min-w-[760px]">
              {sections && (
                <div className="flex items-center gap-2 text-[12.5px]">
                  <button type="button" className={BTN} onClick={() => setLineView((v) => !v)}>
                    {lineView ? "스킬 단위로 보기" : "원문 줄 단위로 보기"}
                  </button>
                  <span>{lineView ? "원문 구역 순서 (예전 보기)" : "호출 방식 → 단계·macro 묶음 순서 (엔진 실행 순서)"}</span>
                </div>
              )}
              {sections && !lineView && skillHead}
              {sections && !lineView && (() => {
                const secs = sections(ops);
                const used = new Set(secs.flatMap((x) => x.opIds));
                const idxOf = new Map(ops.map((o, i) => [o.id, i]));
                const rest = ops.map((_, i) => i).filter((i) => !used.has(ops[i].id));
                return (
                  <>
                    {/* 위 = 호출 방식·속성 표, 여기부터 = 실제 실행 순서 */}
                    <div className="mt-5 mb-1 flex items-center gap-2">
                      <span className="text-[14px] font-extrabold whitespace-nowrap">실행 순서</span>
                      <span className="flex-1 border-t-2 border-[#2f6fed]/40" />
                    </div>
                    {(() => {
                      const renderSec = (sec: (typeof secs)[number], gc?: (typeof GROUP_TONE)[number]) => {
                      const idxs = sec.opIds.map((id) => idxOf.get(id)).filter((x): x is number => x !== undefined);
                      // 이 단계 op 가 전부 아직 안 열린 초월 추가 op 면 단계 전체를 비활성처럼 (바엘 2초월 연속 발동 등)
                      const allOff = idxs.length > 0 && idxs.every((i) => inactive(ops[i]));
                      if (sec.tone === "empty")
                        return (
                          <div key={sec.key} className="border border-dashed border-[#d0d7de] rounded-xl px-3 py-1 text-[12.5px] flex items-center gap-2">
                            <div className="opacity-50 min-w-0">{sec.head}</div>
                            {stageAddBtn(sec.add)}
                          </div>
                        );
                      const headCls =
                        sec.tone === "macro" ? (gc ? "" : "bg-[#eef3ff]") : sec.tone === "item" ? "bg-[#e6ebf2] border-b border-[#cfd8e3]" : "bg-[#f1f2f4]";
                      return (
                        <div key={sec.key} className="border border-[#d0d7de] rounded-xl overflow-hidden bg-white">
                          <div className={`px-3 py-1.5 text-[13px] ${headCls} flex items-center gap-2`} style={gc && sec.tone === "macro" ? { background: gc.head } : undefined}>
                            <div className={`min-w-0 flex-1 ${allOff ? "opacity-45" : ""}`}>{sec.head}</div>
                            {stageAddBtn(sec.add)}
                          </div>
                          {idxs.length > 0 && (
                            <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">
                              {/* 표 머리줄 = 내용과 구분만 (연한 배경·아래 선), 강조는 상자 머리 조건에 (사용자 2026-12-06) */}
                              <div className="px-3 pt-1 pb-0.5 text-[11.5px] text-[#8c959f] border-b border-[#eaeef2]">원문 줄</div>
                              <div className="pt-1 pb-0.5 border-b border-[#eaeef2]">
                                <div className={`${OP_COLS_NG} pl-1 pr-3 text-[11.5px] text-[#8c959f]`}>
                                  <span />
                                  <span className="whitespace-nowrap">μ-ops #</span>
                                  <span>종류</span>
                                  <span>효과</span>
                                  <span>수치</span>
                                  <span>대상</span>
                                  <span>발동</span>
                                  <span className="text-right">확률</span>
                                </div>
                              </div>
                              {opLineRows(idxs)}
                            </div>
                          )}
                          {sec.tail && <div className="px-3 py-1.5 border-t border-[#eaeef2] text-[12.5px]">{sec.tail}</div>}
                        </div>
                      );
                    };
                      // 같은 macro(M1, M2 …)의 'macro 실행'·'macro 끝' 표는 왼쪽 중괄호로 묶음 (사용자 2026-12-06 손그림)
                      const runs: Array<{ group?: string; items: typeof secs }> = [];
                      for (const sec of secs) {
                        const last = runs[runs.length - 1];
                        if (sec.group && last && last.group === sec.group) last.items.push(sec);
                        else runs.push({ group: sec.group, items: [sec] });
                      }
                      return runs.map((r, ri) =>
                        r.group ? (
                          (() => {
                            // sub-macro 마다 차분한 색 (M1 파랑, M2 초록, M3 주황, M4 보라 …)
                            const gc = GROUP_TONE[(Number(r.group.replace(/\D/g, "")) - 1 + GROUP_TONE.length) % GROUP_TONE.length];
                            return (
                              <div key={`g${ri}`} className="flex items-stretch gap-1.5">
                                <div className="w-[30px] flex-none flex items-center justify-end gap-0.5" title={`${r.group} = sub-macro 한 묶음 (대상·처치 판정·macro 끝 단위)`}>
                                  <span className="text-[13px] font-extrabold" style={{ color: gc.text }}>{r.group}</span>
                                  <span className="self-stretch w-[7px] my-1 border-y-2 border-l-2 rounded-l-md" style={{ borderColor: gc.line }} />
                                </div>
                                <div className="flex-1 min-w-0 space-y-2.5">{r.items.map((x) => renderSec(x, gc))}</div>
                              </div>
                            );
                          })()
                        ) : (
                          <div key={`s${ri}`}>{renderSec(r.items[0])}</div>
                        )
                      );
                    })()}
                    {rest.length > 0 && (
                      <div className="border border-[#d0d7de] rounded-xl overflow-hidden bg-white">
                        <div className="px-3 py-1.5 text-[13px] font-semibold bg-[#f1f2f4]">어느 단계에도 안 들어간 op</div>
                        <div className="grid grid-cols-[minmax(0,0.85fr)_minmax(0,2.4fr)]">{opLineRows(rest)}</div>
                      </div>
                    )}
                  </>
                );
              })()}
              {(!sections || lineView) && !hasLines && <div className="text-[13px]">원문 구성 데이터가 없어 줄을 나눌 수 없어요. 아래에서 op 를 바로 고칠 수 있어요.</div>}
              {(!sections || lineView) && blocks.map((b, bi) => {
                const enemy = /적/.test(b.header);
                const band =
                  b.section === "upgrade" ? (
                    <div className="px-3 py-1.5 bg-[rgba(209,250,229,.7)] text-[#064e3b] text-[12.5px] font-semibold">스킬 강화 효과</div>
                  ) : b.section === "transcendence" ? (
                    <div className="px-3 py-1.5 bg-[#6741d9] text-white text-[12.5px] font-semibold">✦ {b.level}초월 효과</div>
                  ) : null;
                const head = (
                  <div className={`flex flex-wrap items-center gap-x-2 px-3 py-1.5 text-[13px] font-semibold bg-[#f1f2f4] ${enemy ? "text-[#b42318]" : "text-[#1d5fae]"}`}>
                    <span className="flex items-center">
                      <TargetIcon t={b.header || "자신"} />
                      {b.header || "대상 없음"}
                    </span>
                    {b.conds.length > 0 && <span className="text-[#1f2328] font-normal">조건: {b.conds.join(" · ")}</span>}
                  </div>
                );
                return blockBox(`${bi}|${b.key}`, band, head, lineRows(b.lis));
              })}
              {(!sections || lineView) && (orphanIdx.length > 0 || !hasLines) &&
                blockBox(
                  "orphan",
                  null,
                  <div className="px-3 py-1.5 text-[13px] font-semibold bg-[#f1f2f4]">원문 줄에 붙지 않은 op</div>,
                  lineRows([], true)
                )}
            </div>
          </div>

          <div className="pt-2 border-t border-[#e3e8ef] flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <input value={commentDraft} onChange={(e) => setCommentDraft(e.target.value)} placeholder="수정 요청 코멘트" className={`${INPUT} w-full h-8`} />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button type="button" className={BTN} onClick={() => addOpToLine(-1)}>
                <Plus className="w-3.5 h-3.5" /> 새 op
              </button>
              {isDirty && (
                <>
                  <button type="button" disabled={saving} onClick={handleClearDirty} className={BTN}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> 검토 완료 (Dirty 해제)
                  </button>
                  <button type="button" disabled={saving} onClick={handleReset} className={BTN} title="원문 자동 분해 결과로 되돌림">
                    <RotateCcw className="w-3.5 h-3.5" /> 초기화
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 h-8 px-3 rounded-md bg-[#2f6fdb] text-white text-[12.5px] font-bold hover:bg-[#245ec2] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" /> 저장 (Dirty 표시)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const OP_COLS = "grid grid-cols-[46px_52px_92px_minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,0.95fr)_minmax(0,1fr)_42px] gap-x-2 items-baseline";
/** 스킬 단위 보기: macro 묶음은 바깥 상자라 '묶음' 칸 없음 */
const OP_COLS_NG = "grid grid-cols-[2px_52px_92px_minmax(0,1fr)_minmax(0,1.35fr)_minmax(0,0.95fr)_minmax(0,1fr)_42px] gap-x-2 items-baseline";

function VariantRow({
  op,
  vr,
  active,
  onMin,
  onPatch,
  onRemove,
  attackType,
  effectNames,
}: {
  op: EditableMicroOp;
  vr: MicroOpVariant;
  active: boolean;
  onMin: (m: MicroOpVariant["minTranscendence"]) => void;
  onPatch: (p: Partial<EditableMicroOp>) => void;
  onRemove: () => void;
  attackType: "physical" | "magic";
  effectNames: string[];
}) {
  const [open, setOpen] = useState(false);
  const merged = { ...op, ...vr, opKind: op.opKind, variants: undefined } as EditableMicroOp;
  return (
    <div className="rounded-md border border-[#d0d7de] bg-white" style={active ? { background: ADD_BG, borderColor: ADD_BD } : undefined}>
      <div className="flex flex-wrap items-center gap-2 px-2 py-1">
        <select value={vr.minTranscendence} onChange={(e) => onMin(Number(e.target.value) as MicroOpVariant["minTranscendence"])} className={INPUT}>
          {[0, 2, 6, 12].map((t) => (
            <option key={t} value={t}>
              {t}초월부터
            </option>
          ))}
        </select>
        <button type="button" onClick={() => setOpen((v) => !v)} className="flex-1 min-w-0 text-left truncate">
          {variantText(op, vr) || "기본과 같음"}
          {active && <b className="ml-2">현재 적용</b>}
        </button>
        <button type="button" className={BTN} onClick={() => setOpen((v) => !v)}>
          {open ? "닫기" : "편집"}
        </button>
        <button type="button" className={BTN_DEL} onClick={onRemove} title="분기 삭제">
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {open && (
        <div className="border-t border-[#eaeef2] px-2 py-1 bg-[#fbfcfd]">
          <OpForm op={merged} mode="variant" attackType={attackType} effectNames={effectNames} onChange={onPatch} />
        </div>
      )}
    </div>
  );
}
