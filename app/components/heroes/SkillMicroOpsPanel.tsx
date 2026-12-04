"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, GitBranchPlus, MessageSquare, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { decodeSkillToMicroOps } from "@/lib/simulator/compiler";
import {
  ALLY_ROLE_OPTIONS,
  formatPayloadSummary,
  formatTargetV2ToText,
  hydrateMicroOpV2,
  OP_KIND_META,
  OP_NAME_PRESETS,
  SCALING_BASIS_OPTIONS,
  STATUS_CONDITION_OPTIONS,
  TARGET_SELECTOR_OPTIONS,
  TARGET_SIDE_OPTIONS,
  TRIGGER_TYPE_OPTIONS,
} from "@/lib/simulator/microOpsV2";
import type {
  EditableMicroOp,
  HeroSkillMicroOpsOverride,
  MacroStartCondition,
  MicroOpDamageScaling,
  MicroOpKind,
  MicroOpPayload,
  MicroOpScalingBasis,
  MicroOpTargetSelector,
  MicroOpTargetSide,
  MicroOpTranscendenceTag,
  MicroOpTriggerType,
  MicroOpVariant,
  SimAttackType,
} from "@/lib/simulator/simTypes";

const TR_TAG_LABELS: Record<MicroOpTranscendenceTag, { label: string; cls: string }> = {
  base: { label: "기본/공통", cls: "bg-slate-100 text-slate-700 border-slate-300" },
  upgrade: { label: "스킬 강화", cls: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  t2_add: { label: "2초월 추가", cls: "bg-purple-100 text-purple-800 border-purple-300" },
  t6_add: { label: "6초월 추가", cls: "bg-purple-100 text-purple-900 border-purple-400" },
  t12_add: { label: "12초월 추가", cls: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300" },
  t_variant: { label: "초월 변경(분기)", cls: "bg-indigo-100 text-indigo-800 border-indigo-300" },
};

function variantSig(v: Pick<MicroOpVariant, "name" | "target" | "chancePct" | "condition" | "coeffOrValue">): string {
  return `${v.name}|${v.target}|${v.chancePct}|${v.condition}|${v.coeffOrValue}`;
}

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
  onSaved: (overrides: Record<string, HeroSkillMicroOpsOverride>) => void;
  onToast: (msg: string) => void;
  /** 처음에 펼쳐 둘지 (기본 true). 도감·스탯 DB 화면에서는 접어 둔 채로 시작 */
  defaultOpen?: boolean;
}

export default function SkillMicroOpsPanel({
  heroId,
  heroName,
  attackType,
  formId,
  transcendence,
  skill,
  override,
  effectNames = [],
  onSaved,
  onToast,
  defaultOpen = true,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [saving, setSaving] = useState(false);

  const simAttackType: SimAttackType = attackType?.includes("마법") ? "magic" : "physical";

  const dbOps = useMemo<EditableMicroOp[] | null>(() => {
    if (override?.ops && override.ops.length > 0) {
      return override.ops.map(hydrateMicroOpV2);
    }
    if (skill.micro_ops_json) {
      try {
        const parsed = JSON.parse(skill.micro_ops_json) as EditableMicroOp[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(hydrateMicroOpV2);
        }
      } catch {
        // fallback below
      }
    }
    return null;
  }, [override, skill.micro_ops_json]);

  const autoGroupedOps = useMemo(() => {
    const tiers = [0, 2, 6, 12] as const;
    const byTier = tiers.map((t) => ({
      tier: t,
      ops: decodeSkillToMicroOps({
        heroId,
        heroName,
        attackType: simAttackType,
        skill,
        transcendence: t,
      }),
    }));

    const t0Ops = byTier[0].ops;
    const blocks: EditableMicroOp[] = [];

    for (const baseOp of t0Ops) {
      const variants: MicroOpVariant[] = [
        {
          minTranscendence: 0,
          name: baseOp.name,
          target: baseOp.target,
          chancePct: baseOp.chancePct,
          condition: baseOp.condition,
          coeffOrValue: baseOp.coeffOrValue,
          targetSide: baseOp.targetSide,
          targetSelector: baseOp.targetSelector,
          targetCount: baseOp.targetCount,
          triggerType: baseOp.triggerType,
          triggerCount: baseOp.triggerCount,
          triggerParam: baseOp.triggerParam,
          payload: baseOp.payload,
        },
      ];
      let prevSig = variantSig(baseOp);
      for (let i = 1; i < byTier.length; i++) {
        const t = byTier[i].tier;
        const match = byTier[i].ops.find(
          (o) => o.opKind === baseOp.opKind && o.name === baseOp.name
        );
        if (match) {
          const curSig = variantSig(match);
          if (curSig !== prevSig) {
            variants.push({
              minTranscendence: t,
              name: match.name,
              target: match.target,
              chancePct: match.chancePct,
              condition: match.condition,
              coeffOrValue: match.coeffOrValue,
              targetSide: match.targetSide,
              targetSelector: match.targetSelector,
              targetCount: match.targetCount,
              triggerType: match.triggerType,
              triggerCount: match.triggerCount,
              triggerParam: match.triggerParam,
              payload: match.payload,
            });
            prevSig = curSig;
          }
        }
      }
      if (variants.length > 1) {
        blocks.push(
          hydrateMicroOpV2({
            ...baseOp,
            transcendenceTag: "t_variant",
            variants,
          })
        );
      } else {
        blocks.push(
          hydrateMicroOpV2({
            ...baseOp,
            transcendenceTag: "base",
          })
        );
      }
    }

    const seenAdded = new Set<string>();
    for (let i = 1; i < byTier.length; i++) {
      const t = byTier[i].tier;
      for (const op of byTier[i].ops) {
        const key = `${op.opKind}::${op.name}`;
        const existedInT0 = t0Ops.some((o) => o.opKind === op.opKind && o.name === op.name);
        if (!existedInT0 && !seenAdded.has(key)) {
          seenAdded.add(key);
          const tag: MicroOpTranscendenceTag =
            t === 2 ? "t2_add" : t === 6 ? "t6_add" : "t12_add";
          blocks.push(
            hydrateMicroOpV2({
              ...op,
              transcendenceTag: tag,
            })
          );
        }
      }
    }

    return blocks;
  }, [heroId, heroName, simAttackType, skill]);

  const [draftOps, setDraftOps] = useState<EditableMicroOp[]>(() =>
    dbOps ?? autoGroupedOps
  );
  const [commentDraft, setCommentDraft] = useState<string>(
    () => override?.comment ?? skill.micro_ops_comment ?? ""
  );

  useEffect(() => {
    setDraftOps(dbOps ?? autoGroupedOps);
  }, [dbOps, autoGroupedOps]);

  useEffect(() => {
    setCommentDraft(override?.comment ?? skill.micro_ops_comment ?? "");
  }, [override?.comment, skill.micro_ops_comment]);

  const isDirty = Boolean(override?.dirty || skill.micro_ops_dirty === 1);

  const moveOp = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draftOps.length) return;
    const copy = [...draftOps];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    setDraftOps(copy);
  };

  const updateOp = (idx: number, patch: Partial<EditableMicroOp>) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== idx) return op;
        const next = { ...op, ...patch };
        if (
          patch.targetSide !== undefined ||
          patch.targetSelector !== undefined ||
          patch.targetCount !== undefined ||
          patch.targetFilter !== undefined
        ) {
          next.target = formatTargetV2ToText(
            next.targetSide ?? "enemy",
            next.targetSelector ?? "single",
            next.targetCount ?? 1,
            next.targetFilter
          );
        }
        return next;
      })
    );
  };

  const updateOpPayload = (
    idx: number,
    vIdx: number | null,
    payloadPatch: Partial<MicroOpPayload>
  ) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== idx) return op;
        if (vIdx !== null && op.variants && op.variants[vIdx]) {
          const nextVars = op.variants.map((v, vi) => {
            if (vi !== vIdx) return v;
            const nextPay = { ...(v.payload ?? {}), ...payloadPatch };
            return {
              ...v,
              payload: nextPay,
              coeffOrValue: formatPayloadSummary(op.opKind, nextPay),
            };
          });
          return {
            ...op,
            ...(vIdx === 0
              ? { payload: nextVars[0].payload, coeffOrValue: nextVars[0].coeffOrValue }
              : {}),
            variants: nextVars,
          };
        }
        const nextPay = { ...(op.payload ?? {}), ...payloadPatch };
        return {
          ...op,
          payload: nextPay,
          coeffOrValue: formatPayloadSummary(op.opKind, nextPay),
        };
      })
    );
  };

  const addVariantRow = (idx: number) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== idx) return op;
        const baseRows: MicroOpVariant[] =
          op.variants && op.variants.length > 0
            ? [...op.variants]
            : [
                {
                  minTranscendence: 0,
                  name: op.name,
                  target: op.target,
                  chancePct: op.chancePct,
                  condition: op.condition,
                  coeffOrValue: op.coeffOrValue,
                  targetSide: op.targetSide,
                  targetSelector: op.targetSelector,
                  targetCount: op.targetCount,
                  triggerType: op.triggerType,
                  triggerCount: op.triggerCount,
                  triggerParam: op.triggerParam,
                  payload: op.payload,
                },
              ];
        const nextMin: 0 | 2 | 6 | 12 =
          !baseRows.some((r) => r.minTranscendence === 6)
            ? 6
            : !baseRows.some((r) => r.minTranscendence === 2)
            ? 2
            : 12;
        baseRows.push({
          minTranscendence: nextMin,
          name: op.name,
          target: op.target,
          chancePct: op.chancePct,
          condition: op.condition,
          coeffOrValue: op.coeffOrValue,
          targetSide: op.targetSide,
          targetSelector: op.targetSelector,
          targetCount: op.targetCount,
          triggerType: op.triggerType,
          triggerCount: op.triggerCount,
          triggerParam: op.triggerParam,
          payload: op.payload,
        });
        return { ...op, transcendenceTag: "t_variant", variants: baseRows };
      })
    );
  };

  const updateVariantRow = (opIdx: number, varIdx: number, patch: Partial<MicroOpVariant>) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== opIdx || !op.variants) return op;
        const nextVars = op.variants.map((v, vi) => {
          if (vi !== varIdx) return v;
          const next = { ...v, ...patch };
          if (
            patch.targetSide !== undefined ||
            patch.targetSelector !== undefined ||
            patch.targetCount !== undefined ||
            patch.targetFilter !== undefined
          ) {
            next.target = formatTargetV2ToText(
              next.targetSide ?? "enemy",
              next.targetSelector ?? "single",
              next.targetCount ?? 1,
              next.targetFilter
            );
          }
          return next;
        });
        const first = nextVars[0];
        return {
          ...op,
          name: first?.name ?? op.name,
          target: first?.target ?? op.target,
          chancePct: first?.chancePct ?? op.chancePct,
          condition: first?.condition ?? op.condition,
          coeffOrValue: first?.coeffOrValue ?? op.coeffOrValue,
          targetSide: first?.targetSide ?? op.targetSide,
          targetSelector: first?.targetSelector ?? op.targetSelector,
          targetCount: first?.targetCount ?? op.targetCount,
          triggerType: first?.triggerType ?? op.triggerType,
          payload: first?.payload ?? op.payload,
          variants: nextVars,
        };
      })
    );
  };

  const removeVariantRow = (opIdx: number, varIdx: number) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== opIdx || !op.variants) return op;
        const nextVars = op.variants.filter((_, vi) => vi !== varIdx);
        if (nextVars.length <= 1) {
          const single = nextVars[0];
          return {
            ...op,
            transcendenceTag: "base",
            name: single?.name ?? op.name,
            target: single?.target ?? op.target,
            chancePct: single?.chancePct ?? op.chancePct,
            condition: single?.condition ?? op.condition,
            coeffOrValue: single?.coeffOrValue ?? op.coeffOrValue,
            targetSide: single?.targetSide ?? op.targetSide,
            targetSelector: single?.targetSelector ?? op.targetSelector,
            targetCount: single?.targetCount ?? op.targetCount,
            triggerType: single?.triggerType ?? op.triggerType,
            payload: single?.payload ?? op.payload,
            variants: undefined,
          };
        }
        return { ...op, variants: nextVars };
      })
    );
  };

  const addPerHitOp = (idx: number, vIdx: number | null) => {
    const newSub: EditableMicroOp = hydrateMicroOpV2({
      id: `${skill.id}_perhit_${Date.now()}`,
      queueType: "Interrupt",
      opKind: "status_dot",
      name: "-타격당 효과",
      target: "적군",
      chancePct: 100,
      condition: "타격당",
      coeffOrValue: "",
      targetSide: "enemy",
      targetSelector: "single",
      targetCount: 1,
      triggerType: "immediate",
    });
    const curPay =
      vIdx !== null && draftOps[idx]?.variants?.[vIdx]
        ? draftOps[idx].variants![vIdx].payload
        : draftOps[idx]?.payload;
    updateOpPayload(idx, vIdx, {
      perHitOps: [...(curPay?.perHitOps ?? []), newSub],
    });
  };

  const removePerHitOp = (idx: number, vIdx: number | null, subIdx: number) => {
    const curPay =
      vIdx !== null && draftOps[idx]?.variants?.[vIdx]
        ? draftOps[idx].variants![vIdx].payload
        : draftOps[idx]?.payload;
    const nextSubs = (curPay?.perHitOps ?? []).filter((_, si) => si !== subIdx);
    updateOpPayload(idx, vIdx, { perHitOps: nextSubs });
  };

  const removeOp = (idx: number) => {
    setDraftOps((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateMacroCondition = (macroGroupId: string, cond: MacroStartCondition) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        const gId = op.macroGroupId || `macro_${i + 1}`;
        if (gId !== macroGroupId) return op;
        return {
          ...op,
          macroCondition: cond.type === "none" ? undefined : cond,
        };
      })
    );
  };

  const addMicroToMacro = (
    macroGroupId: string,
    queueType: EditableMicroOp["queueType"],
    insertAfterIdx: number
  ) => {
    const newOp = hydrateMicroOpV2({
      id: `${skill.id}_micro_${Date.now()}`,
      macroGroupId,
      queueType,
      opKind: "stat_mod",
      transcendenceTag: "base",
      name: "-새 Micro-Op",
      target: "단일 적군",
      chancePct: 100,
      condition: "즉시",
      coeffOrValue: "",
      targetSide: "enemy",
      targetSelector: "single",
      targetCount: 1,
      triggerType: "immediate",
    });
    setDraftOps((prev) => {
      const next = [...prev];
      next.splice(insertAfterIdx + 1, 0, newOp);
      return next;
    });
  };

  const moveMacroGroup = (macroGroupId: string, dir: -1 | 1) => {
    setDraftOps((prev) => {
      const groups: Array<{ id: string; items: EditableMicroOp[] }> = [];
      for (let i = 0; i < prev.length; i++) {
        const gId = prev[i].macroGroupId || `macro_${i + 1}`;
        const last = groups[groups.length - 1];
        if (last && last.id === gId) last.items.push(prev[i]);
        else groups.push({ id: gId, items: [prev[i]] });
      }
      const gIdx = groups.findIndex((g) => g.id === macroGroupId);
      const nextGIdx = gIdx + dir;
      if (gIdx < 0 || nextGIdx < 0 || nextGIdx >= groups.length) return prev;
      const [picked] = groups.splice(gIdx, 1);
      groups.splice(nextGIdx, 0, picked);
      return groups.flatMap((g) => g.items);
    });
  };

  const addOp = () => {
    setDraftOps((prev) => [
      ...prev,
      hydrateMicroOpV2({
        id: `${skill.id}_custom_${Date.now()}`,
        macroGroupId: `macro_${Date.now() % 100000}`,
        queueType: "Pre",
        opKind: "stat_mod",
        transcendenceTag: "base",
        name: "-새 Macro-Op",
        target: "단일 적군",
        chancePct: 100,
        condition: "즉시",
        coeffOrValue: "",
        targetSide: "enemy",
        targetSelector: "single",
        targetCount: 1,
        triggerType: "immediate",
      }),
    ]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/heroes/micro-ops", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          skillId: skill.id,
          heroId,
          heroName,
          formId,
          slot: skill.slot,
          skillName: skill.name,
          comment: commentDraft,
          ops: draftOps,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, HeroSkillMicroOpsOverride>;
      };
      if (data.ok && data.overrides) {
        onSaved(data.overrides);
        onToast(`[${skill.name}] Micro-Ops 저장 완료 (Dirty 표시됨)`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleClearDirty = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/heroes/micro-ops", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "clear_dirty",
          skillId: skill.id,
          comment: "",
          ops: draftOps,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, HeroSkillMicroOpsOverride>;
      };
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
      const res = await fetch("/api/heroes/micro-ops", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          skillId: skill.id,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        overrides?: Record<string, HeroSkillMicroOpsOverride>;
      };
      if (data.ok && data.overrides) {
        setCommentDraft("");
        onSaved(data.overrides);
        setDraftOps(autoGroupedOps);
        onToast(`[${skill.name}] 자동 디코드로 초기화 완료`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
      >
        <span className="flex flex-wrap items-center gap-2">
          <span>Micro-Ops 검증 · 편집 (DB SSOT)</span>
          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
            {draftOps.length}개 블럭 (현재 T{transcendence})
          </span>
          {isDirty && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold">
              DIRTY (검토 필요)
            </span>
          )}
          {commentDraft && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold max-w-xs truncate">
              <MessageSquare className="w-2.5 h-2.5 shrink-0" /> {commentDraft}
            </span>
          )}
        </span>
        <span className="text-[11px] text-slate-500">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>

      {open && (
        <div className="p-3 border-t border-slate-200 bg-white space-y-2.5">
          {draftOps.length === 0 ? (
            <div className="text-xs text-slate-400 py-2">등록된 Micro-Op이 없습니다.</div>
          ) : (
            <div className="space-y-3">
              {(() => {
                const macroBuckets: Array<{
                  macroGroupId: string;
                  queueType: EditableMicroOp["queueType"];
                  items: Array<{ op: EditableMicroOp; idx: number }>;
                }> = [];
                draftOps.forEach((op, idx) => {
                  const gId = op.macroGroupId || `macro_${idx + 1}`;
                  const last = macroBuckets[macroBuckets.length - 1];
                  if (last && last.macroGroupId === gId) {
                    last.items.push({ op, idx });
                  } else {
                    macroBuckets.push({
                      macroGroupId: gId,
                      queueType: op.queueType,
                      items: [{ op, idx }],
                    });
                  }
                });
                return macroBuckets.map((bucket, gIdx) => {
                  const lastIdxInBucket = bucket.items[bucket.items.length - 1].idx;
                  const bucketCond: MacroStartCondition =
                    bucket.items[0]?.op.macroCondition ?? { type: "none" };
                  const queueBadgeCls =
                    bucket.queueType === "Interrupt"
                      ? "bg-amber-100 text-amber-800 border-amber-300"
                      : bucket.queueType === "Enqueue"
                      ? "bg-sky-100 text-sky-800 border-sky-300"
                      : "bg-indigo-100 text-indigo-800 border-indigo-300";
                  return (
                    <div
                      key={`${bucket.macroGroupId}_${gIdx}`}
                      className="rounded-xl border-2 border-indigo-200/80 bg-indigo-50/20 p-2.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-indigo-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-extrabold text-indigo-900">
                            Macro-Op #{gIdx + 1}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${queueBadgeCls}`}>
                            {bucket.queueType}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500">
                            {bucket.items.length}개 Micro-Op
                          </span>
                          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-indigo-200 text-[10px]">
                            <span className="font-bold text-slate-600">활성 조건:</span>
                            <select
                              value={bucketCond.type}
                              onChange={(e) => {
                                const t = e.target.value as MacroStartCondition["type"];
                                updateMacroCondition(
                                  bucket.macroGroupId,
                                  t === "ally_role_min"
                                    ? { type: "ally_role_min", role: "만능형", minCount: 3 }
                                    : { type: "none" }
                                );
                              }}
                              className="px-1.5 py-0.5 rounded border border-slate-300 bg-white font-semibold"
                            >
                              <option value="none">항상 활성</option>
                              <option value="ally_role_min">전투 시작 아군 편성</option>
                            </select>
                            {bucketCond.type === "ally_role_min" && (
                              <>
                                <select
                                  value={bucketCond.role ?? "만능형"}
                                  onChange={(e) =>
                                    updateMacroCondition(bucket.macroGroupId, {
                                      type: "ally_role_min",
                                      role: e.target.value as MacroStartCondition["role"],
                                      minCount: bucketCond.minCount ?? 3,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded border border-amber-300 bg-amber-50 font-bold text-amber-900"
                                >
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
                                  value={bucketCond.minCount ?? 3}
                                  onChange={(e) =>
                                    updateMacroCondition(bucket.macroGroupId, {
                                      type: "ally_role_min",
                                      role: bucketCond.role ?? "만능형",
                                      minCount: Math.max(1, Number(e.target.value) || 1),
                                    })
                                  }
                                  className="w-10 px-1 py-0.5 rounded border border-amber-300 bg-amber-50 font-bold text-center"
                                />
                                <span className="font-bold text-amber-900">명+</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              addMicroToMacro(bucket.macroGroupId, bucket.queueType, lastIdxInBucket)
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-300 bg-white text-indigo-700 hover:bg-indigo-50 text-[10px] font-bold"
                          >
                            <Plus className="w-3 h-3" /> 이 Macro에 Micro 추가
                          </button>
                          <button
                            type="button"
                            disabled={gIdx === 0}
                            onClick={() => moveMacroGroup(bucket.macroGroupId, -1)}
                            className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                            title="Macro-Op 위로"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={gIdx === macroBuckets.length - 1}
                            onClick={() => moveMacroGroup(bucket.macroGroupId, 1)}
                            className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                            title="Macro-Op 아래로"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {bucket.items.map(({ op, idx }) => {
                const tag: MicroOpTranscendenceTag = op.transcendenceTag ?? "base";
                const tagMeta = TR_TAG_LABELS[tag] ?? TR_TAG_LABELS.base;
                const kindMeta = OP_KIND_META[op.opKind] ?? OP_KIND_META.custom;
                const rows: MicroOpVariant[] =
                  op.variants && op.variants.length > 0
                    ? op.variants
                    : [
                        {
                          minTranscendence: 0,
                          name: op.name,
                          target: op.target,
                          chancePct: op.chancePct,
                          condition: op.condition,
                          coeffOrValue: op.coeffOrValue,
                          targetSide: op.targetSide,
                          targetSelector: op.targetSelector,
                          targetCount: op.targetCount,
                          targetFilter: op.targetFilter,
                          triggerType: op.triggerType,
                          triggerCount: op.triggerCount,
                          triggerParam: op.triggerParam,
                          payload: op.payload,
                        },
                      ];
                let activeVarIdx = 0;
                for (let vi = 0; vi < rows.length; vi++) {
                  if (transcendence >= rows[vi].minTranscendence) activeVarIdx = vi;
                }
                const isAddTagInactive =
                  (tag === "t2_add" && transcendence < 2) ||
                  (tag === "t6_add" && transcendence < 6) ||
                  (tag === "t12_add" && transcendence < 12);

                const curMacroId = op.macroGroupId || `macro_${idx + 1}`;
                const prevMacroId = idx > 0 ? draftOps[idx - 1].macroGroupId || `macro_${idx}` : null;
                const isSameMacroAsPrev = Boolean(prevMacroId && prevMacroId === curMacroId);

                return (
                  <div
                    key={op.id}
                    className={`p-2.5 rounded-lg border space-y-2 ${
                      isSameMacroAsPrev ? "border-l-4 border-l-indigo-500 -mt-1" : "border-l-4 border-l-slate-300"
                    } ${
                      isAddTagInactive
                        ? "border-slate-200 bg-slate-50/40 opacity-65"
                        : "border-slate-200 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-mono font-bold text-indigo-700">
                          {curMacroId}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-500">
                          #{idx + 1}
                        </span>
                        <select
                          value={op.queueType}
                          onChange={(e) =>
                            updateOp(idx, {
                              queueType: e.target.value as EditableMicroOp["queueType"],
                            })
                          }
                          className="px-2 py-0.5 rounded border border-slate-300 text-[11px] font-bold bg-white"
                        >
                          <option value="Pre">Pre (순서 실행)</option>
                          <option value="Interrupt">Interrupt (끼어들기)</option>
                          <option value="Enqueue">Enqueue (조건부 후속)</option>
                        </select>
                        <select
                          value={op.opKind}
                          onChange={(e) => {
                            const nextKind = e.target.value as MicroOpKind;
                            const firstPreset = OP_NAME_PRESETS[nextKind]?.[0] ?? "효과";
                            const nextPay: MicroOpPayload =
                              nextKind === "damage" || nextKind === "conditional_bonus_damage"
                                ? {
                                    damageKind: simAttackType,
                                    scalings: [{ basis: simAttackType === "magic" ? "magic_atk" : "phys_atk", coeffPct: 100 }],
                                    hits: 1,
                                    ...(nextKind === "conditional_bonus_damage" ? { requireTargetStatus: "화상" } : {}),
                                  }
                                : nextKind === "execute"
                                ? { value: 24, valueUnit: "%" }
                                : op.payload ?? {};
                            updateOp(idx, {
                              opKind: nextKind,
                              name: `-${firstPreset}`,
                              chancePct: 100,
                              triggerType:
                                nextKind === "damage" || nextKind === "conditional_bonus_damage"
                                  ? "on_hit"
                                  : op.triggerType,
                              payload: nextPay,
                              coeffOrValue: formatPayloadSummary(nextKind, nextPay),
                            });
                          }}
                          className="px-2 py-0.5 rounded border border-slate-300 text-[11px] font-semibold bg-white"
                        >
                          {(Object.keys(OP_KIND_META) as MicroOpKind[]).map((k) => (
                            <option key={k} value={k}>
                              {OP_KIND_META[k].label}
                            </option>
                          ))}
                        </select>
                        <span className="text-[10px] text-slate-500 hidden sm:inline">
                          ({kindMeta.desc})
                        </span>
                        <select
                          value={tag}
                          onChange={(e) =>
                            updateOp(idx, {
                              transcendenceTag: e.target.value as MicroOpTranscendenceTag,
                            })
                          }
                          className={`px-2 py-0.5 rounded border text-[11px] font-bold ${tagMeta.cls}`}
                        >
                          {Object.entries(TR_TAG_LABELS).map(([tk, tm]) => (
                            <option key={tk} value={tk}>
                              {tm.label}
                            </option>
                          ))}
                        </select>
                        {isAddTagInactive && (
                          <span className="text-[10px] font-semibold text-slate-400">
                            (현재 T{transcendence} 미적용)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {idx > 0 && !isSameMacroAsPrev && (
                          <button
                            type="button"
                            onClick={() =>
                              updateOp(idx, {
                                macroGroupId: draftOps[idx - 1].macroGroupId || `macro_${idx}`,
                              })
                            }
                            className="px-1.5 py-0.5 rounded border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50 text-[10px] font-bold"
                            title="이전 Op와 같은 원자적 Macro-Op로 묶기"
                          >
                            이전과 묶기
                          </button>
                        )}
                        {isSameMacroAsPrev && (
                          <button
                            type="button"
                            onClick={() =>
                              updateOp(idx, { macroGroupId: `macro_split_${idx + 1}_${Date.now() % 1000}` })
                            }
                            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 text-[10px] font-bold"
                            title="새 Macro-Op 경계로 분리"
                          >
                            Macro 분리
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => addVariantRow(idx)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[10px] font-bold"
                          title="같은 블럭 내 초월 조건 분기 줄 추가"
                        >
                          <GitBranchPlus className="w-3 h-3" /> 분기 추가
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveOp(idx, -1)}
                          className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                          title="위로"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draftOps.length - 1}
                          onClick={() => moveOp(idx, 1)}
                          className="p-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
                          title="아래로"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeOp(idx)}
                          className="p-1 rounded border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          title="블럭 삭제"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {rows.map((vr, vIdx) => {
                        const isMulti = Boolean(op.variants && op.variants.length > 0);
                        const isActiveRow = !isAddTagInactive && (!isMulti || vIdx === activeVarIdx);
                        const curSide: MicroOpTargetSide = vr.targetSide ?? "enemy";
                        const curSelector: MicroOpTargetSelector = vr.targetSelector ?? "single";
                        const curCount: number = vr.targetCount ?? 1;
                        const curTrigger: MicroOpTriggerType = vr.triggerType ?? "immediate";
                        const pay = vr.payload ?? {};

                        const setRowField = (patch: Partial<MicroOpVariant>) => {
                          if (isMulti) updateVariantRow(idx, vIdx, patch);
                          else updateOp(idx, patch);
                        };

                        return (
                          <div
                            key={`${op.id}_v_${vIdx}`}
                            className={`p-2 rounded border text-xs space-y-2 ${
                              isMulti && isActiveRow
                                ? "bg-indigo-50/50 border-indigo-300"
                                : "bg-white border-slate-200"
                            }`}
                          >
                            {/* Row 1: opKind별 꼭 필요한 공통 열만 표시 (드롭다운 기반) */}
                            {(() => {
                              const isDmgKind =
                                op.opKind === "damage" || op.opKind === "conditional_bonus_damage";
                              const isExecKind = op.opKind === "execute";
                              const hideNameInput = isDmgKind || isExecKind;
                              const showChanceCol =
                                !isDmgKind &&
                                !isExecKind &&
                                op.opKind !== "heal" &&
                                op.opKind !== "shield" &&
                                op.opKind !== "revive" &&
                                op.opKind !== "hp_conversion" &&
                                op.opKind !== "hp_swap";
                              const showTriggerCol = !isDmgKind && !isExecKind;
                              const isFreeTextName =
                                op.opKind === "passive_trigger" || op.opKind === "custom";
                              const cleanCurName = vr.name.replace(/^-/, "").trim();
                              const basePresets = OP_NAME_PRESETS[op.opKind] ?? [];
                              const mergedOptions = Array.from(
                                new Set([
                                  ...(cleanCurName ? [cleanCurName] : []),
                                  ...basePresets,
                                  ...(op.opKind === "stat_mod" ||
                                  op.opKind === "status_cc" ||
                                  op.opKind === "status_dot" ||
                                  op.opKind === "survival" ||
                                  op.opKind === "resource_stack"
                                    ? effectNames
                                    : []),
                                ])
                              );

                              return (
                                <div className="grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end">
                                  {isMulti && (
                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-indigo-700 mb-0.5">
                                        적용 초월 {isActiveRow ? "(선택됨)" : ""}
                                      </label>
                                      <select
                                        value={vr.minTranscendence}
                                        onChange={(e) =>
                                          updateVariantRow(idx, vIdx, {
                                            minTranscendence: Number(e.target.value) as 0 | 2 | 6 | 12,
                                          })
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs font-bold bg-white"
                                      >
                                        <option value={0}>0초+ (기본)</option>
                                        <option value={2}>2초월+</option>
                                        <option value={6}>6초월+</option>
                                        <option value={12}>12초월+</option>
                                      </select>
                                    </div>
                                  )}

                                  {!hideNameInput && (
                                    <div className="sm:col-span-3">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        효과 / Op 선택
                                      </label>
                                      {isFreeTextName ? (
                                        <input
                                          value={vr.name}
                                          onChange={(e) => setRowField({ name: e.target.value })}
                                          className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white font-semibold"
                                        />
                                      ) : (
                                        <select
                                          value={cleanCurName}
                                          onChange={(e) => {
                                            const picked = e.target.value;
                                            setRowField({ name: `-${picked}` });
                                            updateOpPayload(idx, isMulti ? vIdx : null, {
                                              effectName: picked,
                                            });
                                          }}
                                          className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white font-semibold"
                                        >
                                          {mergedOptions.map((opt) => (
                                            <option key={opt} value={opt}>
                                              {opt}
                                            </option>
                                          ))}
                                        </select>
                                      )}
                                    </div>
                                  )}

                                  <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                      대상 진영
                                    </label>
                                    <select
                                      value={curSide}
                                      onChange={(e) =>
                                        setRowField({ targetSide: e.target.value as MicroOpTargetSide })
                                      }
                                      className={`w-full px-1.5 py-1 rounded border text-xs font-bold ${
                                        curSide === "ally"
                                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                                          : curSide === "self"
                                          ? "bg-sky-50 border-sky-300 text-sky-800"
                                          : "bg-rose-50 border-rose-300 text-rose-800"
                                      }`}
                                    >
                                      {TARGET_SIDE_OPTIONS.map((o) => (
                                        <option key={o.value} value={o.value}>
                                          {o.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="sm:col-span-2">
                                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                      선택 기준
                                    </label>
                                    <select
                                      value={curSelector}
                                      onChange={(e) =>
                                        setRowField({
                                          targetSelector: e.target.value as MicroOpTargetSelector,
                                        })
                                      }
                                      className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                                    >
                                      {TARGET_SELECTOR_OPTIONS.map((o) => (
                                        <option key={o.value} value={o.value}>
                                          {o.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="sm:col-span-1">
                                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                      인원
                                    </label>
                                    <input
                                      type="number"
                                      min={1}
                                      max={5}
                                      value={curCount}
                                      onChange={(e) =>
                                        setRowField({
                                          targetCount: Math.max(1, Number(e.target.value) || 1),
                                        })
                                      }
                                      className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                                    />
                                  </div>

                                  {showChanceCol && (
                                    <div className="sm:col-span-1">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        확률(%)
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={vr.chancePct}
                                        onChange={(e) =>
                                          setRowField({ chancePct: Number(e.target.value) || 0 })
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                                      />
                                    </div>
                                  )}

                                  {showTriggerCol && (
                                    <div className="sm:col-span-2">
                                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                        발동 트리거
                                      </label>
                                      <select
                                        value={curTrigger}
                                        onChange={(e) =>
                                          setRowField({
                                            triggerType: e.target.value as MicroOpTriggerType,
                                          })
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                                      >
                                        {TRIGGER_TYPE_OPTIONS.map((o) => (
                                          <option key={o.value} value={o.value}>
                                            {o.label}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  {op.opKind === "conditional_bonus_damage" && (
                                    <div className="sm:col-span-3">
                                      <label className="block text-[10px] font-bold text-amber-700 mb-0.5">
                                        추가 피해 조건 (대상 상태)
                                      </label>
                                      <select
                                        value={pay.requireTargetStatus ?? "화상"}
                                        onChange={(e) =>
                                          updateOpPayload(idx, isMulti ? vIdx : null, {
                                            requireTargetStatus: e.target.value,
                                          })
                                        }
                                        className="w-full px-1.5 py-1 rounded border border-amber-300 bg-amber-50/50 text-xs font-bold text-amber-900"
                                      >
                                        {STATUS_CONDITION_OPTIONS.map((st) => (
                                          <option key={st} value={st}>
                                            [{st}] 상태일 경우
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}

                                  {isExecKind && (
                                    <div className="sm:col-span-3">
                                      <label className="block text-[10px] font-bold text-rose-700 mb-0.5">
                                        처형 기준 HP(%) 이하
                                      </label>
                                      <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={pay.value ?? 24}
                                        onChange={(e) =>
                                          updateOpPayload(idx, isMulti ? vIdx : null, {
                                            value: Number(e.target.value) || 24,
                                            valueUnit: "%",
                                          })
                                        }
                                        className="w-full px-2 py-1 rounded border border-rose-300 bg-rose-50/40 text-xs font-bold"
                                      />
                                    </div>
                                  )}

                                  {isMulti && (
                                    <div className="sm:col-span-1 flex justify-end">
                                      <button
                                        type="button"
                                        onClick={() => removeVariantRow(idx, vIdx)}
                                        className="p-1.5 rounded border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                                        title="분기 줄 삭제"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Row 2: opKind별 전용 커스터마이징 빌더 */}
                            {(op.opKind === "damage" || op.opKind === "conditional_bonus_damage") && (
                              <div className="pt-1.5 border-t border-slate-100 space-y-2">
                                {/* 계수 목록 (공/방/HP/고정 다중 조합 자유 추가) */}
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                    <span className="font-bold text-slate-600">
                                      피해 계수 조합 (요약: <span className="font-mono text-indigo-700">{vr.coeffOrValue || "-"}</span>)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const curScales: MicroOpDamageScaling[] = pay.scalings ?? [];
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          scalings: [
                                            ...curScales,
                                            {
                                              basis: simAttackType === "magic" ? "magic_atk" : "phys_atk",
                                              coeffPct: 100,
                                            },
                                          ],
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[10px] font-bold"
                                    >
                                      <Plus className="w-2.5 h-2.5" /> 계수 추가
                                    </button>
                                  </div>
                                  {(pay.scalings && pay.scalings.length > 0
                                    ? pay.scalings
                                    : [{ basis: simAttackType === "magic" ? ("magic_atk" as const) : ("phys_atk" as const), coeffPct: 100 }]
                                  ).map((sc, scIdx) => (
                                    <div
                                      key={scIdx}
                                      className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-1.5 rounded border border-slate-200 text-[11px]"
                                    >
                                      <select
                                        value={
                                          sc.basis === "atk"
                                            ? simAttackType === "magic"
                                              ? "magic_atk"
                                              : "phys_atk"
                                            : sc.basis
                                        }
                                        onChange={(e) => {
                                          const baseArr =
                                            pay.scalings && pay.scalings.length > 0
                                              ? pay.scalings
                                              : [sc];
                                          const nextSc = baseArr.map((item, i) =>
                                            i === scIdx
                                              ? { ...item, basis: e.target.value as MicroOpScalingBasis }
                                              : item
                                          );
                                          updateOpPayload(idx, isMulti ? vIdx : null, {
                                            scalings: nextSc,
                                          });
                                        }}
                                        className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs font-semibold"
                                      >
                                        {SCALING_BASIS_OPTIONS.map((b) => (
                                          <option key={b.value} value={b.value}>
                                            {b.label}
                                          </option>
                                        ))}
                                      </select>
                                      <input
                                        type="number"
                                        value={sc.coeffPct}
                                        onChange={(e) => {
                                          const baseArr =
                                            pay.scalings && pay.scalings.length > 0
                                              ? pay.scalings
                                              : [sc];
                                          const nextSc = baseArr.map((item, i) =>
                                            i === scIdx
                                              ? { ...item, coeffPct: Number(e.target.value) || 0 }
                                              : item
                                          );
                                          updateOpPayload(idx, isMulti ? vIdx : null, {
                                            scalings: nextSc,
                                          });
                                        }}
                                        className="w-20 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs font-mono"
                                      />
                                      <span>{sc.basis === "fixed" ? "고정" : "%"}</span>
                                      {(sc.basis === "target_max_hp" || sc.basis === "target_cur_hp") && (
                                        <label className="inline-flex items-center gap-1 text-[10px] text-slate-600">
                                          공격력 상한(%)
                                          <input
                                            type="number"
                                            value={sc.atkCapPct ?? 0}
                                            onChange={(e) => {
                                              const baseArr =
                                                pay.scalings && pay.scalings.length > 0
                                                  ? pay.scalings
                                                  : [sc];
                                              const nextSc = baseArr.map((item, i) =>
                                                i === scIdx
                                                  ? {
                                                      ...item,
                                                      atkCapPct: Number(e.target.value) || undefined,
                                                    }
                                                  : item
                                              );
                                              updateOpPayload(idx, isMulti ? vIdx : null, {
                                                scalings: nextSc,
                                              });
                                            }}
                                            className="w-16 px-1 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                            placeholder="예: 450"
                                          />
                                        </label>
                                      )}
                                      {(pay.scalings?.length ?? 0) > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const nextSc = (pay.scalings ?? []).filter(
                                              (_, i) => i !== scIdx
                                            );
                                            updateOpPayload(idx, isMulti ? vIdx : null, {
                                              scalings: nextSc,
                                            });
                                          }}
                                          className="ml-auto p-1 text-rose-600 hover:text-rose-800"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>

                                {/* 타수 / 특수 태그 */}
                                <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
                                  <label className="inline-flex items-center gap-1">
                                    총 타수
                                    <input
                                      type="number"
                                      min={1}
                                      max={20}
                                      value={pay.hits ?? 1}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          hits: Math.max(1, Number(e.target.value) || 1),
                                        })
                                      }
                                      className="w-12 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs font-bold"
                                    />
                                  </label>
                                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(pay.piercing)}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          piercing: e.target.checked,
                                        })
                                      }
                                    />
                                    관통
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    방어무시(%)
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={pay.ignoreDefensePct ?? 0}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          ignoreDefensePct: Number(e.target.value) || 0,
                                        })
                                      }
                                      className="w-14 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    치확+(%)
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={pay.critRateBonusPct ?? 0}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          critRateBonusPct: Number(e.target.value) || 0,
                                        })
                                      }
                                      className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </label>
                                  <label className="inline-flex items-center gap-1">
                                    약공+(%)
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={pay.weakRateBonusPct ?? 0}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          weakRateBonusPct: Number(e.target.value) || 0,
                                        })
                                      }
                                      className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </label>
                                  <label className="inline-flex items-center gap-1 cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(pay.ignoreMiss)}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          ignoreMiss: e.target.checked,
                                        })
                                      }
                                    />
                                    빗나감 무시
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => addPerHitOp(idx, isMulti ? vIdx : null)}
                                    className="ml-auto inline-flex items-center gap-1 px-2 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[10px] font-bold"
                                  >
                                    <Plus className="w-2.5 h-2.5" /> 타격당 효과 추가
                                  </button>
                                </div>

                                {/* 타격당 효과 목록 (드롭다운 선택) */}
                                {pay.perHitOps && pay.perHitOps.length > 0 && (
                                  <div className="pl-3 border-l-2 border-amber-300 space-y-1">
                                    {pay.perHitOps.map((sub, sIdx) => {
                                      const cleanSub = sub.name.replace(/^-/, "").trim();
                                      const subPresets = Array.from(
                                        new Set([
                                          ...(cleanSub ? [cleanSub] : []),
                                          ...(OP_NAME_PRESETS[sub.opKind] ?? []),
                                        ])
                                      );
                                      return (
                                        <div
                                          key={sub.id}
                                          className="flex flex-wrap items-center gap-1.5 bg-amber-50/60 p-1.5 rounded border border-amber-200 text-[11px]"
                                        >
                                          <span className="font-bold text-amber-800">[타격당]</span>
                                          <select
                                            value={sub.opKind}
                                            onChange={(e) => {
                                              const nk = e.target.value as MicroOpKind;
                                              const fp = OP_NAME_PRESETS[nk]?.[0] ?? "효과";
                                              const nextSubs = (pay.perHitOps ?? []).map((s, si) =>
                                                si === sIdx ? { ...s, opKind: nk, name: `-${fp}` } : s
                                              );
                                              updateOpPayload(idx, isMulti ? vIdx : null, {
                                                perHitOps: nextSubs,
                                              });
                                            }}
                                            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-[11px] font-semibold"
                                          >
                                            <option value="status_cc">행동 제어(CC)</option>
                                            <option value="status_dot">지속 피해(DoT)</option>
                                            <option value="stat_mod">스탯 버프/디버프</option>
                                            <option value="resource_stack">고유 중첩/표식</option>
                                            <option value="heal">생명력 회복</option>
                                          </select>
                                          <select
                                            value={cleanSub}
                                            onChange={(e) => {
                                              const nextSubs = (pay.perHitOps ?? []).map((s, si) =>
                                                si === sIdx ? { ...s, name: `-${e.target.value}` } : s
                                              );
                                              updateOpPayload(idx, isMulti ? vIdx : null, {
                                                perHitOps: nextSubs,
                                              });
                                            }}
                                            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-[11px] font-semibold"
                                          >
                                            {subPresets.map((sp) => (
                                              <option key={sp} value={sp}>
                                                {sp}
                                              </option>
                                            ))}
                                          </select>
                                          <input
                                            type="number"
                                            value={sub.chancePct}
                                            onChange={(e) => {
                                              const nextSubs = (pay.perHitOps ?? []).map((s, si) =>
                                                si === sIdx
                                                  ? { ...s, chancePct: Number(e.target.value) || 0 }
                                                  : s
                                              );
                                              updateOpPayload(idx, isMulti ? vIdx : null, {
                                                perHitOps: nextSubs,
                                              });
                                            }}
                                            className="px-1.5 py-0.5 rounded border border-slate-300 bg-white w-12"
                                          />
                                          <span>%</span>
                                          <label className="inline-flex items-center gap-1">
                                            턴
                                            <input
                                              type="number"
                                              min={1}
                                              value={sub.payload?.durationValue ?? 2}
                                              onChange={(e) => {
                                                const val = Math.max(1, Number(e.target.value) || 1);
                                                const nextSubs = (pay.perHitOps ?? []).map((s, si) =>
                                                  si === sIdx
                                                    ? {
                                                        ...s,
                                                        payload: {
                                                          ...(s.payload ?? {}),
                                                          durationType: "turn" as const,
                                                          durationValue: val,
                                                        },
                                                      }
                                                    : s
                                                );
                                                updateOpPayload(idx, isMulti ? vIdx : null, {
                                                  perHitOps: nextSubs,
                                                });
                                              }}
                                              className="px-1 py-0.5 rounded border border-slate-300 bg-white w-11"
                                            />
                                          </label>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              removePerHitOp(idx, isMulti ? vIdx : null, sIdx)
                                            }
                                            className="ml-auto p-1 text-rose-600 hover:text-rose-800"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                            {(op.opKind === "buff_dispel" ||
                              op.opKind === "debuff_dispel" ||
                              op.opKind === "turn_reduce" ||
                              op.opKind === "turn_extend" ||
                              op.opKind === "cd_shift" ||
                              op.opKind === "hp_conversion") && (
                              <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-bold text-slate-600">
                                  {op.opKind === "buff_dispel" || op.opKind === "debuff_dispel"
                                    ? "해제 개수 (99=전체):"
                                    : op.opKind === "turn_reduce"
                                    ? "감소 턴 수:"
                                    : op.opKind === "turn_extend"
                                    ? "증가 턴 수:"
                                    : op.opKind === "cd_shift"
                                    ? "쿨타임 증감(초, 음수=감소 / 999=초기화):"
                                    : "전환 목표 HP(%):"}
                                </span>
                                <input
                                  type="number"
                                  value={
                                    op.opKind === "hp_conversion"
                                      ? pay.value ?? 50
                                      : pay.amount ?? 1
                                  }
                                  onChange={(e) => {
                                    const num = Number(e.target.value) || 0;
                                    updateOpPayload(
                                      idx,
                                      isMulti ? vIdx : null,
                                      op.opKind === "hp_conversion"
                                        ? { value: num, valueUnit: "%" }
                                        : { amount: num }
                                    );
                                  }}
                                  className="w-20 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs font-mono"
                                />
                              </div>
                            )}

                            {(op.opKind === "heal" || op.opKind === "shield" || op.opKind === "revive") && (
                              <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-bold text-slate-600">회복/보호막 상세:</span>
                                <select
                                  value={pay.basis ?? "atk"}
                                  onChange={(e) =>
                                    updateOpPayload(idx, isMulti ? vIdx : null, {
                                      basis: e.target.value as MicroOpScalingBasis,
                                    })
                                  }
                                  className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                >
                                  {SCALING_BASIS_OPTIONS.map((b) => (
                                    <option key={b.value} value={b.value}>
                                      {b.label}
                                    </option>
                                  ))}
                                </select>
                                <label className="inline-flex items-center gap-1">
                                  계수(%)
                                  <input
                                    type="number"
                                    value={pay.value ?? 0}
                                    onChange={(e) =>
                                      updateOpPayload(idx, isMulti ? vIdx : null, {
                                        value: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="w-16 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                  />
                                </label>
                                {op.opKind === "shield" && (
                                  <label className="inline-flex items-center gap-1">
                                    지속(턴)
                                    <input
                                      type="number"
                                      value={pay.durationValue ?? 2}
                                      onChange={(e) =>
                                        updateOpPayload(idx, isMulti ? vIdx : null, {
                                          durationType: "turn",
                                          durationValue: Number(e.target.value) || 1,
                                        })
                                      }
                                      className="w-12 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                    />
                                  </label>
                                )}
                              </div>
                            )}

                            {(op.opKind === "stat_mod" ||
                              op.opKind === "status_cc" ||
                              op.opKind === "status_dot" ||
                              op.opKind === "survival" ||
                              op.opKind === "resource_stack") && (
                              <div className="pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[11px]">
                                <span className="font-bold text-slate-600">효과 상세:</span>
                                <label className="inline-flex items-center gap-1">
                                  수치
                                  <input
                                    type="number"
                                    value={pay.value ?? 0}
                                    onChange={(e) =>
                                      updateOpPayload(idx, isMulti ? vIdx : null, {
                                        value: Number(e.target.value) || 0,
                                      })
                                    }
                                    className="w-16 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                  />
                                </label>
                                <label className="inline-flex items-center gap-1">
                                  지속
                                  <select
                                    value={pay.durationType ?? "turn"}
                                    onChange={(e) =>
                                      updateOpPayload(idx, isMulti ? vIdx : null, {
                                        durationType: e.target.value as MicroOpPayload["durationType"],
                                      })
                                    }
                                    className="px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                  >
                                    <option value="turn">턴</option>
                                    <option value="count">횟수</option>
                                    <option value="always">상시</option>
                                    <option value="instant">즉시</option>
                                  </select>
                                  {(pay.durationType ?? "turn") !== "always" &&
                                    (pay.durationType ?? "turn") !== "instant" && (
                                      <input
                                        type="number"
                                        min={1}
                                        value={pay.durationValue ?? 2}
                                        onChange={(e) =>
                                          updateOpPayload(idx, isMulti ? vIdx : null, {
                                            durationValue: Number(e.target.value) || 1,
                                          })
                                        }
                                        className="w-12 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                      />
                                    )}
                                </label>
                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={Boolean(pay.unremovable)}
                                    onChange={(e) =>
                                      updateOpPayload(idx, isMulti ? vIdx : null, {
                                        unremovable: e.target.checked,
                                      })
                                    }
                                  />
                                  해제 불가
                                </label>
                                <label className="inline-flex items-center gap-1">
                                  최대 중첩
                                  <input
                                    type="number"
                                    min={0}
                                    value={pay.maxStacks ?? 0}
                                    onChange={(e) =>
                                      updateOpPayload(idx, isMulti ? vIdx : null, {
                                        maxStacks: Number(e.target.value) || undefined,
                                      })
                                    }
                                    className="w-12 px-1.5 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                    placeholder="0"
                                  />
                                </label>
                                {(curTrigger.endsWith("_count") ||
                                  curTrigger === "on_hp_below" ||
                                  curTrigger === "on_stack_reached" ||
                                  curTrigger === "on_kill") && (
                                  <>
                                    <label className="inline-flex items-center gap-1">
                                      카운터 N/%
                                      <input
                                        type="number"
                                        min={1}
                                        value={vr.triggerCount ?? 1}
                                        onChange={(e) =>
                                          setRowField({ triggerCount: Number(e.target.value) || 1 })
                                        }
                                        className="w-12 px-1.5 py-0.5 rounded border border-indigo-300 bg-indigo-50/40 text-xs"
                                      />
                                    </label>
                                    <label className="inline-flex items-center gap-1">
                                      전투당
                                      <input
                                        type="number"
                                        min={0}
                                        value={op.maxPerBattle ?? 0}
                                        onChange={(e) =>
                                          updateOp(idx, {
                                            maxPerBattle: Number(e.target.value) || undefined,
                                          })
                                        }
                                        className="w-11 px-1 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                        placeholder="무한"
                                      />
                                    </label>
                                    <label className="inline-flex items-center gap-1">
                                      라운드당
                                      <input
                                        type="number"
                                        min={0}
                                        value={op.maxPerRound ?? 0}
                                        onChange={(e) =>
                                          updateOp(idx, {
                                            maxPerRound: Number(e.target.value) || undefined,
                                          })
                                        }
                                        className="w-11 px-1 py-0.5 rounded border border-slate-300 bg-white text-xs"
                                        placeholder="무한"
                                      />
                                    </label>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
                        })}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}

          {/* 코멘트 기반 Dirty 워크플로우 바 */}
          <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="수정 요청 코멘트 입력 (예: 아군 2명으로 변경 필요, 타격당 출혈 추가 등)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
              />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={addOp}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" /> 새 Macro-Op 추가
              </button>
              {isDirty && (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleClearDirty}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-emerald-50 text-xs font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Dirty 해제
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleReset}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> 초기화
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-50"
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
