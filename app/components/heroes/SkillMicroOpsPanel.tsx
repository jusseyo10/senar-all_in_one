"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GitBranchPlus, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { decodeSkillToMicroOps } from "@/lib/simulator/compiler";
import type {
  EditableMicroOp,
  HeroSkillMicroOpsOverride,
  MicroOpKind,
  MicroOpTranscendenceTag,
  MicroOpVariant,
  SimAttackType,
} from "@/lib/simulator/simTypes";

const OP_KIND_LABELS: Record<MicroOpKind, string> = {
  damage: "데미지",
  buff_dispel: "버프 해제",
  debuff_dispel: "디버프 해제",
  turn_reduce: "턴제 감소",
  cd_shift: "쿨타임 증감",
  hp_conversion: "생명력 전환",
  heal: "회복",
  shield: "보호막",
  revive: "부활",
  status_cc: "행동제어(CC)",
  status_dot: "지속피해(DoT)",
  stat_mod: "스탯 버프/디버프",
  survival: "생존기",
  passive_trigger: "패시브/연쇄",
  custom: "기타",
};

const TR_TAG_LABELS: Record<MicroOpTranscendenceTag, { label: string; cls: string }> = {
  base: { label: "기본/공통", cls: "bg-slate-100 text-slate-700 border-slate-300" },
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
  };
  override?: HeroSkillMicroOpsOverride;
  onSaved: (overrides: Record<string, HeroSkillMicroOpsOverride>) => void;
  onToast: (msg: string) => void;
}

export default function SkillMicroOpsPanel({
  heroId,
  heroName,
  attackType,
  formId,
  transcendence,
  skill,
  override,
  onSaved,
  onToast,
}: Props) {
  const [open, setOpen] = useState(true);
  const [saving, setSaving] = useState(false);

  const simAttackType: SimAttackType = attackType?.includes("마법") ? "magic" : "physical";

  // Auto-decode across T0, T2, T6, T12 and group variants of the same logical Op into one block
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
            });
            prevSig = curSig;
          }
        }
      }
      if (variants.length > 1) {
        blocks.push({
          ...baseOp,
          transcendenceTag: "t_variant",
          variants,
        });
      } else {
        blocks.push({
          ...baseOp,
          transcendenceTag: "base",
        });
      }
    }

    // Check ops newly added at T2, T6, T12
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
          blocks.push({
            ...op,
            transcendenceTag: tag,
          });
        }
      }
    }

    return blocks;
  }, [heroId, heroName, simAttackType, skill]);

  const [draftOps, setDraftOps] = useState<EditableMicroOp[]>(() =>
    override?.ops ? override.ops : autoGroupedOps
  );

  useEffect(() => {
    setDraftOps(override?.ops ? override.ops : autoGroupedOps);
  }, [override, autoGroupedOps]);

  const isDirty = Boolean(override?.dirty);

  const moveOp = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draftOps.length) return;
    const copy = [...draftOps];
    const [picked] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, picked);
    setDraftOps(copy);
  };

  const updateOp = (idx: number, patch: Partial<EditableMicroOp>) => {
    setDraftOps((prev) => prev.map((op, i) => (i === idx ? { ...op, ...patch } : op)));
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
        });
        return { ...op, transcendenceTag: "t_variant", variants: baseRows };
      })
    );
  };

  const updateVariantRow = (opIdx: number, varIdx: number, patch: Partial<MicroOpVariant>) => {
    setDraftOps((prev) =>
      prev.map((op, i) => {
        if (i !== opIdx || !op.variants) return op;
        const nextVars = op.variants.map((v, vi) => (vi === varIdx ? { ...v, ...patch } : v));
        const first = nextVars[0];
        return {
          ...op,
          name: first?.name ?? op.name,
          target: first?.target ?? op.target,
          chancePct: first?.chancePct ?? op.chancePct,
          condition: first?.condition ?? op.condition,
          coeffOrValue: first?.coeffOrValue ?? op.coeffOrValue,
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
            variants: undefined,
          };
        }
        return { ...op, variants: nextVars };
      })
    );
  };

  const removeOp = (idx: number) => {
    setDraftOps((prev) => prev.filter((_, i) => i !== idx));
  };

  const addOp = () => {
    setDraftOps((prev) => [
      ...prev,
      {
        id: `${skill.id}_custom_${Date.now()}`,
        queueType: "Pre",
        opKind: "custom",
        transcendenceTag: "base",
        name: "-새 Op",
        target: "단일 적군",
        chancePct: 100,
        condition: "없음",
        coeffOrValue: "",
      },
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
        <span className="flex items-center gap-2">
          <span>Micro-Ops 검증 · 편집</span>
          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
            {draftOps.length}개 블럭 (현재 T{transcendence})
          </span>
          {isDirty && (
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-extrabold">
              DIRTY (수정됨)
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
            <div className="space-y-2">
              {draftOps.map((op, idx) => {
                const tag: MicroOpTranscendenceTag = op.transcendenceTag ?? "base";
                const tagMeta = TR_TAG_LABELS[tag];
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
                        },
                      ];
                // Determine which variant row is active at current `transcendence`
                let activeVarIdx = 0;
                for (let vi = 0; vi < rows.length; vi++) {
                  if (transcendence >= rows[vi].minTranscendence) activeVarIdx = vi;
                }
                const isAddTagInactive =
                  (tag === "t2_add" && transcendence < 2) ||
                  (tag === "t6_add" && transcendence < 6) ||
                  (tag === "t12_add" && transcendence < 12);

                return (
                  <div
                    key={op.id}
                    className={`p-2.5 rounded-lg border space-y-2 ${
                      isAddTagInactive
                        ? "border-slate-200 bg-slate-50/40 opacity-65"
                        : "border-slate-200 bg-slate-50/70"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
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
                          <option value="Pre">Pre (사전)</option>
                          <option value="Interrupt">Interrupt (끼어들기)</option>
                          <option value="Enqueue">Enqueue (후속)</option>
                        </select>
                        <select
                          value={op.opKind}
                          onChange={(e) =>
                            updateOp(idx, { opKind: e.target.value as MicroOpKind })
                          }
                          className="px-2 py-0.5 rounded border border-slate-300 text-[11px] font-semibold bg-white"
                        >
                          {Object.entries(OP_KIND_LABELS).map(([k, lbl]) => (
                            <option key={k} value={k}>
                              {lbl}
                            </option>
                          ))}
                        </select>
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
                      <div className="flex items-center gap-1">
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
                        return (
                          <div
                            key={`${op.id}_v_${vIdx}`}
                            className={`p-2 rounded border text-xs grid grid-cols-1 sm:grid-cols-12 gap-1.5 items-end ${
                              isMulti && isActiveRow
                                ? "bg-indigo-50/50 border-indigo-300"
                                : "bg-white border-slate-200"
                            }`}
                          >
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
                            <div className={isMulti ? "sm:col-span-2" : "sm:col-span-2"}>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Op 이름
                              </label>
                              <input
                                value={vr.name}
                                onChange={(e) =>
                                  isMulti
                                    ? updateVariantRow(idx, vIdx, { name: e.target.value })
                                    : updateOp(idx, { name: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white font-semibold"
                              />
                            </div>
                            <div className={isMulti ? "sm:col-span-2" : "sm:col-span-3"}>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                대상
                              </label>
                              <input
                                value={vr.target}
                                onChange={(e) =>
                                  isMulti
                                    ? updateVariantRow(idx, vIdx, { target: e.target.value })
                                    : updateOp(idx, { target: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                              />
                            </div>
                            <div className="sm:col-span-1">
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                확률(%)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={vr.chancePct}
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  if (isMulti) updateVariantRow(idx, vIdx, { chancePct: val });
                                  else updateOp(idx, { chancePct: val });
                                }}
                                className="w-full px-1.5 py-1 rounded border border-slate-300 text-xs bg-white"
                              />
                            </div>
                            <div className={isMulti ? "sm:col-span-2" : "sm:col-span-3"}>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                조건
                              </label>
                              <input
                                value={vr.condition}
                                onChange={(e) =>
                                  isMulti
                                    ? updateVariantRow(idx, vIdx, { condition: e.target.value })
                                    : updateOp(idx, { condition: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                              />
                            </div>
                            <div className={isMulti ? "sm:col-span-2" : "sm:col-span-3"}>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                계수 / 수치
                              </label>
                              <input
                                value={vr.coeffOrValue}
                                onChange={(e) =>
                                  isMulti
                                    ? updateVariantRow(idx, vIdx, { coeffOrValue: e.target.value })
                                    : updateOp(idx, { coeffOrValue: e.target.value })
                                }
                                className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white font-mono"
                              />
                            </div>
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
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={addOp}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" /> Op 블럭 추가
            </button>
            <div className="flex items-center gap-2">
              {isDirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> 자동 디코드 초기화
                </button>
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
