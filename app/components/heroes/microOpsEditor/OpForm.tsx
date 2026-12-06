"use client";

/**
 * op 하나(또는 초월 분기·딸린 op)의 편집 칸.
 * 원문 글(coeffOrValue·condition)은 엔진이 직접 읽는 곳이 있어서 수치를 바꿔도 자동으로 덮지 않는다.
 */
import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  OP_KIND_META,
  OP_NAME_PRESETS,
  SCALING_BASIS_OPTIONS,
  STATUS_CONDITION_OPTIONS,
  TARGET_SELECTOR_OPTIONS,
  TARGET_SIDE_OPTIONS,
  formatTargetV2ToText,
  hydrateMicroOpV2,
} from "@/lib/simulator/microOpsV2";
import type { EditableMicroOp, MicroOpKind, MicroOpPayload } from "@/lib/simulator/simTypes";
import {
  KNOWN_PAYLOAD_KEYS,
  TRIGGER_CHOICES,
  applyTriggerChoice,
  chanceText,
  cleanName,
  isCallSkill,
  kindLabel,
  needsCount,
  newId,
  parseTriggerParam,
  serializeTriggerParam,
  targetText,
  trigText,
  triggerChoiceOf,
  triggerN,
  valueText,
} from "./opModel";

export const INPUT = "h-7 px-2 rounded-md border border-[#d0d7de] bg-white text-[12.5px] text-[#1f2328] focus:outline-none focus:border-[#4f7ee8]";
/** 삭제 버튼 = 빨간 글씨·아이콘 (사용자 2026-12-06) */
export const BTN_DEL = "inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#f3c4c0] bg-white text-[12.5px] font-semibold text-[#d1242f] hover:bg-[#fff1f0] disabled:opacity-40 disabled:hover:bg-white";
export const BTN = "inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-[#d0d7de] bg-white text-[12.5px] font-semibold text-[#1f2328] hover:bg-[#f3f4f6] disabled:opacity-40 disabled:hover:bg-white";

const EFFECT_KINDS = new Set<MicroOpKind>(["stat_mod", "status_cc", "status_dot", "survival", "resource_stack"]);
const DMG_KINDS = new Set<MicroOpKind>(["damage", "conditional_bonus_damage"]);
const TARGET_FILTERS = ["자신 제외", "후열 우선", "전열 우선", "주 대상과 같은 열", "공격형", "마법형", "방어형", "지원형", "만능형", "공격형, 마법형", "최대 생명력이 가장 높은 적군"];

const num = (v: string): number | undefined => (v.trim() === "" ? undefined : Number(v));

export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-x-2 items-start py-1">
      <div className="pt-1 text-[12.5px] font-semibold text-[#1f2328]">{label}</div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">{children}</div>
    </div>
  );
}
export function F({ label, children }: { label?: string; children: React.ReactNode }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[12.5px] text-[#1f2328]">
      {label && <span>{label}</span>}
      {children}
    </label>
  );
}
function NumIn({ value, onChange, w = "w-16", ph }: { value: number | undefined; onChange: (n: number | undefined) => void; w?: string; ph?: string }) {
  return <input type="number" value={value ?? ""} placeholder={ph} onChange={(e) => onChange(num(e.target.value))} className={`${INPUT} ${w} tabular-nums`} />;
}
function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (b: boolean) => void }) {
  return (
    <label className="inline-flex items-center gap-1.5 text-[12.5px] text-[#1f2328] cursor-pointer select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-3.5 h-3.5 accent-[#3b6fd8]" />
      {label}
    </label>
  );
}

/** 종류를 바꿀 때 payload 기본값 (예전 편집기와 같은 규칙) */
function payloadForKind(kind: MicroOpKind, attackType: "physical" | "magic", prev: MicroOpPayload | undefined): MicroOpPayload {
  const srcLine = (prev as { srcLine?: string } | undefined)?.srcLine;
  const keep = srcLine ? { srcLine } : {};
  if (DMG_KINDS.has(kind))
    return {
      ...keep,
      damageKind: attackType,
      scalings: [{ basis: attackType === "magic" ? "magic_atk" : "phys_atk", coeffPct: 100 }],
      hits: 1,
      ...(kind === "conditional_bonus_damage" ? { requireTargetStatus: "화상" } : {}),
    };
  if (kind === "execute") return { ...keep, value: 30, valueUnit: "%" };
  return prev ?? {};
}

export function newSubOp(baseId: string, kind: MicroOpKind = "status_dot"): EditableMicroOp {
  return hydrateMicroOpV2({
    id: newId(baseId),
    queueType: "Interrupt",
    opKind: kind,
    name: "-효과",
    target: "적군",
    chancePct: 100,
    condition: "즉시",
    coeffOrValue: "",
    targetSide: "enemy",
    targetSelector: "single",
    targetCount: 1,
    triggerType: "immediate",
    payload: { effectName: "효과", durationType: "turn", durationValue: 2 },
  });
}

export interface OpFormProps {
  op: EditableMicroOp;
  onChange: (patch: Partial<EditableMicroOp>) => void;
  mode: "op" | "variant" | "sub";
  attackType: "physical" | "magic";
  effectNames: string[];
}

export default function OpForm({ op, onChange, mode, attackType, effectNames }: OpFormProps) {
  const p = op.payload || {};
  const kind = op.opKind;
  const setPay = (patch: Partial<MicroOpPayload>) => {
    const next: Record<string, unknown> = { ...p, ...patch };
    for (const k of Object.keys(patch)) if (next[k] === undefined) delete next[k];
    onChange({ payload: next as MicroOpPayload });
  };
  const setTarget = (patch: Partial<EditableMicroOp>) => {
    const n = { ...op, ...patch };
    onChange({ ...patch, target: formatTargetV2ToText(n.targetSide ?? "enemy", n.targetSelector ?? "single", n.targetCount ?? 1, n.targetFilter) });
  };
  const tp = parseTriggerParam(op);
  const setTp = (patch: Partial<ReturnType<typeof parseTriggerParam>>) => onChange({ triggerParam: serializeTriggerParam({ ...tp, ...patch }) });
  const choice = triggerChoiceOf(op);
  const known = TRIGGER_CHOICES.some((c) => c.value === choice);
  const groups = [...new Set(TRIGGER_CHOICES.map((c) => c.group))];
  const call = isCallSkill(op);
  const namePresets = [...new Set([cleanName(op.name), ...(OP_NAME_PRESETS[kind] ?? []), ...(EFFECT_KINDS.has(kind) ? effectNames : [])].filter(Boolean))];
  const listId = `names_${op.id}_${mode}`;

  return (
    <div className="text-[12.5px]">
      {mode !== "variant" && (
        <Row label="종류">
          <select
            value={kind}
            onChange={(e) => {
              const k = e.target.value as MicroOpKind;
              const first = OP_NAME_PRESETS[k]?.[0] ?? "효과";
              const pay = payloadForKind(k, attackType, op.payload);
              onChange({ opKind: k, name: DMG_KINDS.has(k) || k === "execute" ? `-${first}` : op.name, payload: pay });
            }}
            className={INPUT}
          >
            {(Object.keys(OP_KIND_META) as MicroOpKind[]).map((k) => (
              <option key={k} value={k}>
                {OP_KIND_META[k].label}
              </option>
            ))}
          </select>
          {mode === "sub" && (
            <F label="큐">
              <select value={op.queueType} onChange={(e) => onChange({ queueType: e.target.value as EditableMicroOp["queueType"] })} className={INPUT}>
                <option value="Pre">Pre 선행</option>
                <option value="Interrupt">Interrupt 끼어들기</option>
                <option value="Enqueue">Enqueue 적재</option>
              </select>
            </F>
          )}
        </Row>
      )}

      <Row label={EFFECT_KINDS.has(kind) ? "효과" : "이름"}>
        <input
          list={listId}
          value={cleanName(op.name)}
          onChange={(e) => {
            const v = e.target.value;
            onChange({ name: `-${v}`, ...(EFFECT_KINDS.has(kind) ? { payload: { ...p, effectName: v } } : {}) });
          }}
          className={`${INPUT} w-60`}
        />
        <datalist id={listId}>
          {namePresets.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </Row>

      <Row label="대상">
        <select value={op.targetSide ?? "enemy"} onChange={(e) => setTarget({ targetSide: e.target.value as EditableMicroOp["targetSide"] })} className={INPUT}>
          {TARGET_SIDE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select value={op.targetSelector ?? "single"} onChange={(e) => setTarget({ targetSelector: e.target.value as EditableMicroOp["targetSelector"] })} className={INPUT}>
          {TARGET_SELECTOR_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <F label="인원">
          <NumIn value={op.targetCount} onChange={(n) => setTarget({ targetCount: Math.max(1, n ?? 1) })} w="w-14" />
        </F>
        <F label="대상 조건">
          <input list={`tf_${op.id}`} value={op.targetFilter ?? ""} onChange={(e) => setTarget({ targetFilter: e.target.value || undefined })} className={`${INPUT} w-48`} />
          <datalist id={`tf_${op.id}`}>
            {TARGET_FILTERS.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </F>
      </Row>

      <Row label="발동">
        <select value={known ? choice : "code:"} onChange={(e) => onChange(applyTriggerChoice(op, e.target.value))} className={`${INPUT} max-w-[300px]`}>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {TRIGGER_CHOICES.filter((c) => c.group === g).map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {!known && <span>코드 {tp.code}</span>}
        {needsCount(op) && (
          <F label="N">
            <NumIn
              value={triggerN(op)}
              w="w-14"
              onChange={(n) => {
                const v = Math.max(1, n ?? 1);
                if (op.triggerType === "condition") onChange({ triggerCount: v, triggerParam: serializeTriggerParam({ ...tp, codeCount: v }) });
                else onChange({ triggerCount: v });
              }}
            />
          </F>
        )}
        {op.triggerType === "condition" && tp.code === "on_stack_reached" && (
          <F label="고유 효과">
            <input value={tp.stack ?? ""} onChange={(e) => setTp({ stack: e.target.value || undefined })} className={`${INPUT} w-28`} />
          </F>
        )}
        {op.triggerType === "on_hp_below" && (
          <F label="생명력 %">
            <NumIn value={tp.hpPct ?? 50} w="w-14" onChange={(n) => setTp({ hpPct: n ?? 50 })} />
          </F>
        )}
        {op.triggerType === "on_basic_count" && (
          <F label="혹은 스킬 M회">
            <NumIn value={tp.orSkill} w="w-14" ph="없음" onChange={(n) => setTp({ orSkill: n || undefined })} />
          </F>
        )}
        {op.triggerType === "condition" && !tp.code && (
          <F label="조건 글">
            <input value={op.condition ?? ""} onChange={(e) => onChange({ condition: e.target.value })} className={`${INPUT} w-56`} />
          </F>
        )}
      </Row>

      <Row label="조건·제한">
        <F label="확률 %">
          <NumIn value={op.chancePct} w="w-16" onChange={(n) => onChange({ chancePct: n ?? 100 })} />
        </F>
        {!(p.valueUnit === "count" && p.requireTargetStatus && kind !== "conditional_bonus_damage") && (
          <F label="대상 상태">
            <input
              list="mo_status_list"
              value={p.requireTargetStatus ?? ""}
              placeholder="없음"
              onChange={(e) => setPay({ requireTargetStatus: e.target.value || undefined })}
              className={`${INPUT} w-28`}
            />
          </F>
        )}
        <F label="전투당">
          <NumIn value={op.maxPerBattle} w="w-14" ph="없음" onChange={(n) => onChange({ maxPerBattle: n || undefined })} />
        </F>
        {mode !== "variant" && (
          <F label="라운드당">
            <NumIn value={op.maxPerRound} w="w-14" ph="없음" onChange={(n) => onChange({ maxPerRound: n || undefined })} />
          </F>
        )}
        <F label="초월부터 라운드당">
          <select
            value={tp.roundUp?.tr ?? ""}
            onChange={(e) => setTp({ roundUp: e.target.value ? { tr: Number(e.target.value), n: tp.roundUp?.n ?? 2 } : undefined })}
            className={INPUT}
          >
            <option value="">없음</option>
            {[2, 6, 12].map((t) => (
              <option key={t} value={t}>
                {t}초월
              </option>
            ))}
          </select>
          {tp.roundUp && <NumIn value={tp.roundUp.n} w="w-14" onChange={(n) => setTp({ roundUp: { tr: tp.roundUp!.tr, n: n ?? 1 } })} />}
          {tp.roundUp && <span>회</span>}
        </F>
      </Row>
      <datalist id="mo_status_list">
        {STATUS_CONDITION_OPTIONS.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {call && (
        <Row label="스킬 호출">
          <F label="스킬">
            <input
              value={tp.callSkill === "self" ? "" : tp.callSkill ?? ""}
              placeholder="이 스킬"
              onChange={(e) => onChange({ triggerParam: serializeTriggerParam({ ...tp, callSkill: e.target.value || "self" }), payload: { ...p, effectName: "callSkill" } })}
              className={`${INPUT} w-44`}
            />
          </F>
          <F label="위력 %">
            <NumIn value={p.value} w="w-16" ph="100" onChange={(n) => setPay({ value: n, valueUnit: n ? "%" : undefined })} />
          </F>
          <F label="최대 횟수">
            <NumIn value={p.amount} w="w-14" ph="1" onChange={(n) => setPay({ amount: n })} />
          </F>
          <Check label="별개 취급" checked={tp.separateCast} onChange={(b) => setTp({ separateCast: b })} />
        </Row>
      )}
      {!call && (kind === "passive_trigger" || kind === "custom") && mode !== "variant" && (
        <Row label="스킬 호출">
          <button type="button" className={BTN} onClick={() => onChange({ triggerParam: serializeTriggerParam({ ...tp, callSkill: "self" }), payload: { ...p, effectName: "callSkill" } })}>
            스킬 호출 op 로 바꾸기
          </button>
        </Row>
      )}

      {DMG_KINDS.has(kind) && <DamageFields p={p} setPay={setPay} />}

      {kind === "execute" && (
        <Row label="처형">
          <F label="생명력">
            <NumIn value={p.value} w="w-14" onChange={(n) => setPay({ value: n, valueUnit: "%" })} />
            <span>% 이하</span>
          </F>
          <F label="현재 생명력 ≤ 공격력의">
            <NumIn value={p.executeAtkCapPct} w="w-16" ph="없음" onChange={(n) => setPay({ executeAtkCapPct: n })} />
            <span>%</span>
          </F>
        </Row>
      )}

      {(kind === "heal" || kind === "shield" || kind === "revive") && (
        <Row label="수치">
          <select value={p.basis ?? "atk"} onChange={(e) => setPay({ basis: e.target.value as MicroOpPayload["basis"] })} className={INPUT}>
            <option value="atk">공격력</option>
            {SCALING_BASIS_OPTIONS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
          <F label="%">
            <NumIn value={p.value} w="w-16" onChange={(n) => setPay({ value: n })} />
          </F>
          {kind === "shield" && (
            <F label="지속 턴">
              <NumIn value={p.durationValue} w="w-14" onChange={(n) => setPay({ durationType: "turn", durationValue: n })} />
            </F>
          )}
          {kind === "revive" && (
            <F label="부활 방식">
              <select value={p.reviveState ?? ""} onChange={(e) => setPay({ reviveState: (e.target.value || undefined) as MicroOpPayload["reviveState"] })} className={INPUT}>
                <option value="">생명력 % 부활</option>
                <option value="불굴">불굴 상태</option>
                <option value="불사">불사 상태</option>
              </select>
            </F>
          )}
        </Row>
      )}

      {EFFECT_KINDS.has(kind) && !call && <EffectFields p={p} setPay={setPay} />}

      {(kind === "buff_dispel" || kind === "debuff_dispel" || kind === "turn_reduce" || kind === "turn_extend" || kind === "cd_shift" || kind === "awakening_gauge") && (
        <Row label="수치">
          <F label={kind.endsWith("dispel") ? "해제 개수 (99=전체)" : kind === "cd_shift" ? "쿨타임 초 (음수=감소, 999=초기화)" : kind === "turn_reduce" ? "감소 턴" : kind === "awakening_gauge" ? "게이지 양" : "증가 턴"}>
            <NumIn value={p.amount} w="w-16" onChange={(n) => setPay({ amount: n })} />
          </F>
        </Row>
      )}
      {kind === "hp_conversion" && (
        <Row label="수치">
          <F label="생명력을">
            <NumIn value={p.value} w="w-16" onChange={(n) => setPay({ value: n, valueUnit: "%" })} />
            <span>%로</span>
          </F>
        </Row>
      )}
      {(kind === "passive_trigger" || kind === "custom") && !call && (
        <Row label="수치">
          <F label="수치">
            <NumIn value={p.value} w="w-16" onChange={(n) => setPay({ value: n })} />
          </F>
          <F label="개수·횟수">
            <NumIn value={p.amount} w="w-16" onChange={(n) => setPay({ amount: n })} />
          </F>
        </Row>
      )}

      {DMG_KINDS.has(kind) && (
        <SubList title="타격당 효과" subs={p.perHitOps || []} onSubs={(s) => setPay({ perHitOps: s.length ? s : undefined })} baseId={op.id} attackType={attackType} effectNames={effectNames} />
      )}
      {(p.durationType === "count" || (p.onExpireOps && p.onExpireOps.length > 0)) && (
        <SubList
          title="횟수 다 차면"
          subs={p.onExpireOps || []}
          onSubs={(s) => setPay({ onExpireOps: s.length ? s : undefined })}
          baseId={op.id}
          attackType={attackType}
          effectNames={effectNames}
        />
      )}

      <OtherFields p={p} setPay={setPay} />

      <Row label="원문 글">
        <F label="수치 글">
          <input value={op.coeffOrValue ?? ""} onChange={(e) => onChange({ coeffOrValue: e.target.value })} className={`${INPUT} w-[420px] max-w-full`} />
        </F>
        <F label="조건 글">
          <input value={op.condition ?? ""} onChange={(e) => onChange({ condition: e.target.value })} className={`${INPUT} w-48`} />
        </F>
      </Row>
    </div>
  );
}

function DamageFields({ p, setPay }: { p: MicroOpPayload; setPay: (x: Partial<MicroOpPayload>) => void }) {
  const sc = p.scalings ?? [];
  return (
    <>
      <Row label="피해">
        <select value={p.damageKind ?? "physical"} onChange={(e) => setPay({ damageKind: e.target.value as MicroOpPayload["damageKind"] })} className={INPUT}>
          <option value="physical">물리 피해</option>
          <option value="magic">마법 피해</option>
          <option value="fixed">고정 피해</option>
        </select>
        <F label="타수">
          <NumIn value={p.hits} w="w-14" onChange={(n) => setPay({ hits: n })} />
        </F>
        <Check label="관통" checked={Boolean(p.piercing)} onChange={(b) => setPay({ piercing: b || undefined })} />
        <Check label="빗나감 무시" checked={Boolean(p.ignoreMiss)} onChange={(b) => setPay({ ignoreMiss: b || undefined })} />
      </Row>
      <Row label="계수">
        <div className="w-full space-y-1.5">
          {sc.map((s, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select
                value={s.basis}
                onChange={(e) => setPay({ scalings: sc.map((x, j) => (j === i ? { ...x, basis: e.target.value as typeof s.basis } : x)) })}
                className={INPUT}
              >
                <option value="atk">공격력</option>
                {SCALING_BASIS_OPTIONS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
              <NumIn value={s.coeffPct} w="w-20" onChange={(n) => setPay({ scalings: sc.map((x, j) => (j === i ? { ...x, coeffPct: n ?? 0 } : x)) })} />
              <span>{s.basis === "fixed" ? "" : "%"}</span>
              {(s.basis === "target_max_hp" || s.basis === "target_cur_hp" || s.atkCapPct != null) && (
                <F label="공격력 상한 %">
                  <NumIn
                    value={s.atkCapPct}
                    w="w-16"
                    ph="없음"
                    onChange={(n) => setPay({ scalings: sc.map((x, j) => (j === i ? { ...x, atkCapPct: n } : x)) })}
                  />
                </F>
              )}
              <button type="button" className={BTN_DEL} onClick={() => setPay({ scalings: sc.filter((_, j) => j !== i) })} title="계수 삭제">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button type="button" className={BTN} onClick={() => setPay({ scalings: [...sc, { basis: "atk", coeffPct: 0 }] })}>
            <Plus className="w-3.5 h-3.5" /> 계수 추가
          </button>
        </div>
      </Row>
      <Row label="추가 적용">
        <F label="방어 무시 %">
          <NumIn value={p.ignoreDefensePct} w="w-14" onChange={(n) => setPay({ ignoreDefensePct: n })} />
        </F>
        <F label="치명타 확률 +">
          <NumIn value={p.critRateBonusPct} w="w-14" onChange={(n) => setPay({ critRateBonusPct: n })} />
        </F>
        <F label="치명타 피해 +">
          <NumIn value={p.critDmgBonusPct} w="w-14" onChange={(n) => setPay({ critDmgBonusPct: n })} />
        </F>
        <F label="대상 현재 HP 비례 최대 +%">
          <NumIn value={p.hpRatioUpMaxPct} w="w-14" onChange={(n) => setPay({ hpRatioUpMaxPct: n })} />
        </F>
        <F label="HP 비례 대상 조건">
          <input className="border rounded px-1 w-24 text-[12px]" value={p.hpRatioUpReq ?? ""} placeholder="예: 물리 취약" onChange={(e) => setPay({ hpRatioUpReq: e.target.value || undefined })} />
        </F>
        <F label="약점 공격 확률 +">
          <NumIn value={p.weakRateBonusPct} w="w-14" onChange={(n) => setPay({ weakRateBonusPct: n })} />
        </F>
      </Row>
    </>
  );
}

function EffectFields({ p, setPay }: { p: MicroOpPayload; setPay: (x: Partial<MicroOpPayload>) => void }) {
  const dt = p.durationType ?? "turn";
  return (
    <>
      <Row label="수치">
        <F label="수치">
          <NumIn value={p.value} w="w-16" onChange={(n) => setPay({ value: n })} />
        </F>
        <select value={p.valueUnit ?? ""} onChange={(e) => setPay({ valueUnit: (e.target.value || undefined) as MicroOpPayload["valueUnit"] })} className={INPUT}>
          <option value="">단위 없음</option>
          <option value="%">%</option>
          <option value="flat">고정값</option>
          <option value="stack">중첩</option>
          <option value="turn">턴</option>
          <option value="sec">초</option>
          <option value="count">횟수</option>
        </select>
        <F label="지속">
          <select value={dt} onChange={(e) => setPay({ durationType: e.target.value as MicroOpPayload["durationType"] })} className={INPUT}>
            <option value="turn">턴</option>
            <option value="count">피격 횟수</option>
            <option value="always">상시</option>
            <option value="instant">즉시</option>
          </select>
          {(dt === "turn" || dt === "count") && <NumIn value={p.durationValue} w="w-14" onChange={(n) => setPay({ durationValue: n })} />}
        </F>
        <F label="해제">
          <select
            value={p.unremovable === true ? "no" : p.unremovable === false ? "yes" : ""}
            onChange={(e) => setPay({ unremovable: e.target.value === "no" ? true : e.target.value === "yes" ? false : undefined })}
            className={INPUT}
          >
            <option value="">원문 따름</option>
            <option value="no">해제 불가</option>
            <option value="yes">해제 가능</option>
          </select>
        </F>
        <F label="부여 횟수">
          <NumIn value={p.applyTimes} w="w-14" ph="1" onChange={(n) => setPay({ applyTimes: n && n > 1 ? n : undefined })} />
        </F>
      </Row>
      <Row label="중첩">
        <F label="최대">
          <NumIn value={p.maxStacks} w="w-14" ph="없음" onChange={(n) => setPay({ maxStacks: n || undefined })} />
        </F>
        <F label="한 번에">
          <NumIn value={p.stacksPerApply} w="w-14" ph="1" onChange={(n) => setPay({ stacksPerApply: n || undefined })} />
        </F>
        <F label="갱신">
          <select value={p.stackRefreshMode ?? ""} onChange={(e) => setPay({ stackRefreshMode: (e.target.value || undefined) as MicroOpPayload["stackRefreshMode"] })} className={INPUT}>
            <option value="">기본</option>
            <option value="refresh_all">모두 갱신</option>
            <option value="per_instance">따로 지속</option>
          </select>
        </F>
        {p.valueUnit === "count" && p.requireTargetStatus != null && (
          <F label="대상 효과 [이름] 횟수 −">
            <input value={p.requireTargetStatus} onChange={(e) => setPay({ requireTargetStatus: e.target.value })} className={`${INPUT} w-28`} />
            <NumIn value={p.amount} w="w-14" onChange={(n) => setPay({ amount: n })} />
          </F>
        )}
      </Row>
    </>
  );
}

/** 편집기가 모르는 payload 칸: 값 그대로 보여 주고 고칠 수 있게 */
function OtherFields({ p, setPay }: { p: MicroOpPayload; setPay: (x: Partial<MicroOpPayload>) => void }) {
  const rec = p as Record<string, unknown>;
  const keys = Object.keys(rec).filter((k) => !KNOWN_PAYLOAD_KEYS.has(k));
  if (!keys.length) return null;
  return (
    <Row label="그 밖의 칸">
      {keys.map((k) => {
        const v = rec[k];
        const s = typeof v === "string" ? v : JSON.stringify(v);
        return (
          <F key={k} label={k}>
            <input
              defaultValue={s}
              onBlur={(e) => {
                const t = e.target.value;
                let nv: unknown = t;
                try {
                  nv = JSON.parse(t);
                } catch {
                  nv = t;
                }
                setPay({ [k]: t === "" ? undefined : nv } as Partial<MicroOpPayload>);
              }}
              className={`${INPUT} w-32`}
            />
          </F>
        );
      })}
    </Row>
  );
}

/** 딸린 op 목록 (타격당 효과·횟수 다 차면) — 같은 편집 칸을 안에 또 연다 */
function SubList({
  title,
  subs,
  onSubs,
  baseId,
  attackType,
  effectNames,
}: {
  title: string;
  subs: EditableMicroOp[];
  onSubs: (s: EditableMicroOp[]) => void;
  baseId: string;
  attackType: "physical" | "magic";
  effectNames: string[];
}) {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Row label={title}>
      <div className="w-full space-y-1">
        {subs.map((s, i) => (
          <div key={s.id || i} className="rounded-md border border-[#d0d7de] bg-white">
            <div className="flex items-center gap-2 px-2 py-1">
              <button type="button" onClick={() => setOpen(open === i ? null : i)} className="flex-1 min-w-0 text-left truncate">
                <b>{cleanName(s.name)}</b> · {kindLabel(s.opKind)} · {valueText(s)} · {targetText(s)} · {trigText(s)} · {chanceText(s)}
              </button>
              <button type="button" className={BTN} onClick={() => setOpen(open === i ? null : i)}>
                {open === i ? "닫기" : "편집"}
              </button>
              <button type="button" className={BTN_DEL} title="삭제" onClick={() => onSubs(subs.filter((_, j) => j !== i))}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            {open === i && (
              <div className="border-t border-[#eaeef2] px-2 py-1 bg-[#fbfcfd]">
                <OpForm
                  op={s}
                  mode="sub"
                  attackType={attackType}
                  effectNames={effectNames}
                  onChange={(patch) => onSubs(subs.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
                />
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          className={BTN}
          onClick={() => {
            onSubs([...subs, newSubOp(baseId)]);
            setOpen(subs.length);
          }}
        >
          <Plus className="w-3.5 h-3.5" /> {title} op 추가
        </button>
      </div>
    </Row>
  );
}
