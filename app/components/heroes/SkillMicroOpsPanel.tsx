"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { decodeSkillToMicroOps } from "@/lib/simulator/compiler";
import type {
  EditableMicroOp,
  HeroSkillMicroOpsOverride,
  MicroOpKind,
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

  const autoDecodedOps = useMemo(
    () =>
      decodeSkillToMicroOps({
        heroId,
        heroName,
        attackType: simAttackType,
        skill,
        transcendence,
      }),
    [heroId, heroName, simAttackType, skill, transcendence]
  );

  // Compare T0, T2, T6, T12 to surface any transcendence/enhance changes
  const tierDiffSummary = useMemo(() => {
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
    const sig = (ops: EditableMicroOp[]) =>
      ops.map((o) => `${o.queueType}|${o.opKind}|${o.name}|${o.target}|${o.chancePct}|${o.condition}|${o.coeffOrValue}`).join(";;");
    const t0 = byTier[0];
    const changedTiers: Array<{ tier: number; notes: string[] }> = [];
    for (let i = 1; i < byTier.length; i++) {
      const prev = byTier[i - 1];
      const cur = byTier[i];
      if (sig(prev.ops) !== sig(cur.ops)) {
        const notes: string[] = [];
        for (const co of cur.ops) {
          const matchPrev = prev.ops.find((po) => po.name === co.name && po.opKind === co.opKind);
          if (!matchPrev) {
            notes.push(`+${co.name}(${co.coeffOrValue || co.condition})`);
          } else if (
            matchPrev.coeffOrValue !== co.coeffOrValue ||
            matchPrev.chancePct !== co.chancePct ||
            matchPrev.target !== co.target ||
            matchPrev.condition !== co.condition
          ) {
            notes.push(`${co.name}: ${matchPrev.coeffOrValue}→${co.coeffOrValue}`);
          }
        }
        changedTiers.push({ tier: cur.tier, notes });
      }
    }
    return { t0Ops: t0.ops, changedTiers };
  }, [heroId, heroName, simAttackType, skill]);

  const [draftOps, setDraftOps] = useState<EditableMicroOp[]>(() =>
    override?.ops ? override.ops : autoDecodedOps
  );

  useEffect(() => {
    setDraftOps(override?.ops ? override.ops : autoDecodedOps);
  }, [override, autoDecodedOps]);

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
        setDraftOps(autoDecodedOps);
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
            {draftOps.length}개 Op (T{transcendence})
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
          {tierDiffSummary.changedTiers.length > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-[11px] text-purple-900 flex flex-wrap items-center gap-1.5">
              <span className="font-extrabold">초월/강화 변화:</span>
              {tierDiffSummary.changedTiers.map((ct) => (
                <span
                  key={ct.tier}
                  className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                    transcendence >= ct.tier
                      ? "bg-purple-600 text-white border-purple-600"
                      : "bg-white text-purple-700 border-purple-200"
                  }`}
                >
                  {ct.tier}초월: {ct.notes.join(", ") || "변경"}
                </span>
              ))}
            </div>
          )}
          {draftOps.length === 0 ? (
            <div className="text-xs text-slate-400 py-2">등록된 Micro-Op이 없습니다.</div>
          ) : (
            <div className="space-y-2">
              {draftOps.map((op, idx) => (
                <div
                  key={op.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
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
                      {transcendence > 0 &&
                        (() => {
                          const t0Match = tierDiffSummary.t0Ops.find(
                            (o) => o.name === op.name && o.opKind === op.opKind
                          );
                          const isChangedFromT0 =
                            !t0Match ||
                            t0Match.coeffOrValue !== op.coeffOrValue ||
                            t0Match.chancePct !== op.chancePct ||
                            t0Match.target !== op.target ||
                            t0Match.condition !== op.condition;
                          return isChangedFromT0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-bold">
                              {!t0Match ? `T${transcendence} 추가` : `T${transcendence} 변경`}
                            </span>
                          ) : null;
                        })()}
                    </div>
                    <div className="flex items-center gap-1">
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
                        title="삭제"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Op 이름
                      </label>
                      <input
                        value={op.name}
                        onChange={(e) => updateOp(idx, { name: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        대상
                      </label>
                      <input
                        value={op.target}
                        onChange={(e) => updateOp(idx, { target: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        확률 (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={op.chancePct}
                        onChange={(e) =>
                          updateOp(idx, { chancePct: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        조건
                      </label>
                      <input
                        value={op.condition}
                        onChange={(e) => updateOp(idx, { condition: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        계수 / 수치
                      </label>
                      <input
                        value={op.coeffOrValue}
                        onChange={(e) => updateOp(idx, { coeffOrValue: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-300 text-xs bg-white font-mono"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={addOp}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="w-3.5 h-3.5" /> Op 추가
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
