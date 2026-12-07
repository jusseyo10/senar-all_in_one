"use client";

/**
 * 효과 사전 sub-op 편집 (사용자 결정 2026-12-05)
 * 효과가 실제로 하는 일 = 스탯 sub-op 들 + 엔진 규칙(메커니즘) 하나. 값은 사전 기본값이고,
 * 엔진은 op 값 > 그 스킬 부가효과 상세 > 이 기본값 순으로 쓴다.
 */
import React from "react";
import { ENGINE_READS_MECH_PARAMS, statLabelKo, type EffectSubOp, type EffectSubOpsRecord } from "@/lib/simulator/effectSubOps";

const STAT_KEYS = [
  "phys_atk_pct", "magic_atk_pct", "all_atk_pct", "def_pct", "hp_pct", "crit_rate_pct", "crit_dmg_pct", "weak_rate_pct",
  "weak_dmg_up_pct", "block_rate_pct", "effect_hit_pct", "effect_resist_pct", "effect_apply_pct", "dmg_up_pct",
  "phys_dmg_up_pct", "magic_dmg_up_pct", "dr_pct", "phys_vuln_pct", "magic_vuln_pct", "incoming_heal_pct", "heal_down_pct",
  "shield_in_pct", "shield_down_pct", "miss_rate_pct", "counter_rate_pct", "coop_rate_pct", "def_ignore_pct", "always_penetrate",
];

export default function EffectSubOpsEditor({
  effectName,
  value,
  dirty,
  onChange,
}: {
  effectName: string;
  value: EffectSubOpsRecord | null;
  dirty: boolean;
  onChange: (next: EffectSubOpsRecord) => void;
}) {
  const rec: EffectSubOpsRecord = value ?? { subOps: [] };
  const subs = rec.subOps || [];
  const set = (i: number, patch: Partial<EffectSubOp>) => {
    const next = subs.map((o, k) => (k === i ? { ...o, ...patch } : o));
    onChange({ ...rec, subOps: next, auto: false });
  };
  const setParam = (i: number, slot: string, v: number | undefined) => {
    const o = subs[i];
    set(i, { params: (o.params || []).map((p) => (p.slot === slot ? { ...p, value: v } : p)) });
  };
  const num = (s: string) => (s.trim() === "" ? undefined : Number(s));

  return (
    <div className="mt-4 p-3 rounded-xl border border-slate-300 bg-white space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold text-slate-900">
          효과 sub-op ({subs.length}개){dirty ? " · 포털에서 고침" : rec.auto ? " · 상세 문형으로 자동 채움" : ""}
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            className="px-2 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            onClick={() => onChange({ ...rec, auto: false, subOps: [...subs, { kind: "stat", key: "phys_atk_pct", label: "물리 공격력 증가", sign: 1, value: 0 }] })}
          >
            + 스탯
          </button>
          <button
            type="button"
            className="px-2 py-1 rounded border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            onClick={() => onChange({ ...rec, auto: false, subOps: [...subs, { kind: "mechanic", key: effectName, label: `${effectName} (엔진 규칙)`, params: [] }] })}
          >
            + 엔진 규칙
          </button>
        </div>
      </div>
      <div className="text-xs text-slate-700">
        엔진이 쓰는 값: op 값 → 그 스킬의 부가효과 상세(상세 문형과 맞춰 읽음) → 아래 기본값. 상세 문형과 맞은 스킬 상세 {rec.samples ?? 0}개.
      </div>
      {subs.length === 0 ? (
        <div className="text-xs text-slate-700">sub-op 없음</div>
      ) : (
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="text-left text-slate-800 border-b border-slate-200">
              <th className="py-1 pr-2 w-20">종류</th>
              <th className="py-1 pr-2">내용</th>
              <th className="py-1 pr-2 w-32">자리표시</th>
              <th className="py-1 pr-2 w-24">기본값</th>
              <th className="py-1 pr-2 w-28">형태마다 다른 값</th>
              <th className="py-1 w-8" />
            </tr>
          </thead>
          <tbody>
            {subs.map((o, i) =>
              o.kind === "stat" ? (
                <tr key={i} className="border-b border-slate-100 align-top">
                  <td className="py-1 pr-2 font-semibold">스탯</td>
                  <td className="py-1 pr-2">
                    <select
                      value={o.key}
                      onChange={(e) => set(i, { key: e.target.value, label: statLabelKo(e.target.value) })}
                      className="px-1 py-0.5 rounded border border-slate-300 mr-1"
                    >
                      {[...new Set([o.key, ...STAT_KEYS])].map((k) => (
                        <option key={k} value={k}>
                          {statLabelKo(k)}
                        </option>
                      ))}
                    </select>
                    <select
                      value={o.sign ?? 1}
                      onChange={(e) => set(i, { sign: Number(e.target.value) as 1 | -1 })}
                      className="px-1 py-0.5 rounded border border-slate-300"
                    >
                      <option value={1}>증가(+)</option>
                      <option value={-1}>감소(−)</option>
                    </select>
                    {o.row ? <span className="ml-1">[{o.row === "front" ? "전열" : "후열"}]</span> : null}
                    {o.turns !== undefined ? <span className="ml-1">{o.turns}턴</span> : null}
                  </td>
                  <td className="py-1 pr-2">{o.slot || "-"}</td>
                  <td className="py-1 pr-2">
                    <input
                      value={o.value ?? ""}
                      onChange={(e) => set(i, { value: num(e.target.value) })}
                      className="w-20 px-1 py-0.5 rounded border border-slate-300"
                    />
                  </td>
                  <td className="py-1 pr-2">{o.slot && rec.variants?.[o.slot] ? rec.variants[o.slot].join(" / ") : "-"}</td>
                  <td className="py-1">
                    <button type="button" className="text-slate-700 hover:text-red-600" onClick={() => onChange({ ...rec, auto: false, subOps: subs.filter((_, k) => k !== i) })}>
                      ✕
                    </button>
                  </td>
                </tr>
              ) : o.kind === "grant" ? (
                <tr key={i} className="border-b border-slate-100 align-top">
                  <td className="py-1 pr-2 pl-3 font-semibold">└ 부여</td>
                  <td className="py-1 pr-2">
                    {o.when ? <span className="text-slate-700">{o.when} → </span> : null}
                    {o.to === "attacker" ? "공격자에게 " : o.to === "source" ? "건 시전자에게 " : o.to === "holder_team" ? "같은 팀에게 " : "보유자에게 "}
                    <b>{o.label}</b>
                  </td>
                  <td className="py-1 pr-2">{[o.slot, o.turnsSlot, o.chanceSlot, o.stackSlot, o.countSlot].filter(Boolean).join(" · ") || "-"}</td>
                  <td className="py-1 pr-2" colSpan={2}>
                    <div className="flex flex-wrap gap-1 items-center">
                      {o.slot !== undefined && (
                        <label>
                          수치{" "}
                          <input value={o.value ?? ""} onChange={(e) => set(i, { value: num(e.target.value) })} className="w-14 px-1 py-0.5 rounded border border-slate-300" />
                          {o.unit ?? (o.stat ? "%" : "")}
                        </label>
                      )}
                      {o.turnsSlot !== undefined && (
                        <label>
                          턴 <input value={o.turns ?? ""} onChange={(e) => set(i, { turns: num(e.target.value) })} className="w-10 px-1 py-0.5 rounded border border-slate-300" />
                        </label>
                      )}
                      {o.chanceSlot !== undefined && (
                        <label>
                          확률 <input value={o.chance ?? ""} onChange={(e) => set(i, { chance: num(e.target.value) })} className="w-12 px-1 py-0.5 rounded border border-slate-300" />%
                        </label>
                      )}
                      {o.stackSlot !== undefined && (
                        <label>
                          중첩 <input value={o.stacks ?? ""} onChange={(e) => set(i, { stacks: num(e.target.value) })} className="w-10 px-1 py-0.5 rounded border border-slate-300" />
                          {o.maxStacks !== undefined ? ` (최대 ${o.maxStacks})` : ""}
                        </label>
                      )}
                      {o.countSlot !== undefined && (
                        <label>
                          인원 <input value={o.count ?? ""} onChange={(e) => set(i, { count: num(e.target.value) })} className="w-10 px-1 py-0.5 rounded border border-slate-300" />명
                        </label>
                      )}
                    </div>
                  </td>
                  <td className="py-1">
                    <button type="button" className="text-slate-700 hover:text-red-600" onClick={() => onChange({ ...rec, auto: false, subOps: subs.filter((_, k) => k !== i) })}>
                      ✕
                    </button>
                  </td>
                </tr>
              ) : o.kind === "action" ? (
                <tr key={i} className="border-b border-slate-100 align-top">
                  <td className="py-1 pr-2 font-semibold">동작</td>
                  <td className="py-1 pr-2">
                    {o.row ? `[${o.row === "front" ? "전열" : "후열"}] ` : ""}
                    {o.label}
                    {o.max !== undefined ? ` (최대 ${o.max})` : ""}
                  </td>
                  <td className="py-1 pr-2">{o.slot || "-"}</td>
                  <td className="py-1 pr-2">
                    {o.key === "cd_reset" ? (
                      "-"
                    ) : (
                      <input
                        value={o.value ?? ""}
                        onChange={(e) => set(i, { value: num(e.target.value) })}
                        className="w-20 px-1 py-0.5 rounded border border-slate-300"
                      />
                    )}
                  </td>
                  <td className="py-1 pr-2">{o.slot && rec.variants?.[o.slot] ? rec.variants[o.slot].join(" / ") : "-"}</td>
                  <td className="py-1">
                    <button type="button" className="text-slate-700 hover:text-red-600" onClick={() => onChange({ ...rec, auto: false, subOps: subs.filter((_, k) => k !== i) })}>
                      ✕
                    </button>
                  </td>
                </tr>
              ) : (
                <React.Fragment key={i}>
                  <tr className="border-b border-slate-100 align-top">
                    <td className="py-1 pr-2 font-semibold">엔진 규칙</td>
                    <td className="py-1 pr-2" colSpan={4}>
                      {o.label}
                    </td>
                    <td className="py-1">
                      <button type="button" className="text-slate-700 hover:text-red-600" onClick={() => onChange({ ...rec, auto: false, subOps: subs.filter((_, k) => k !== i) })}>
                        ✕
                      </button>
                    </td>
                  </tr>
                  {(o.params || []).map((p) => (
                    <tr key={`${i}_${p.slot}`} className="border-b border-slate-100 align-top">
                      <td />
                      <td className="py-1 pr-2 pl-3">{p.context.replace(/\{\{\s*([a-z_]+\d*)\s*\}\}/g, (_m, s) => (s === p.slot ? "[ ]" : "N"))}</td>
                      <td className="py-1 pr-2">
                        {p.slot}
                        {(ENGINE_READS_MECH_PARAMS[effectName] || []).includes(p.slot) ? (
                          <span className="ml-1 px-1 rounded bg-emerald-50 text-emerald-800 font-semibold" title="전투 엔진이 이 기본값을 읽어요">엔진 사용</span>
                        ) : (
                          <span className="ml-1 px-1 rounded bg-slate-100 text-slate-700" title="엔진은 스킬 원문 값이나 코드 고정값을 써요 (이 칸을 고쳐도 전투는 안 바뀜)">참고</span>
                        )}
                      </td>
                      <td className="py-1 pr-2">
                        <input
                          value={p.value ?? ""}
                          onChange={(e) => setParam(i, p.slot, num(e.target.value))}
                          className="w-20 px-1 py-0.5 rounded border border-slate-300"
                        />
                      </td>
                      <td className="py-1 pr-2">{rec.variants?.[p.slot] ? rec.variants[p.slot].join(" / ") : "-"}</td>
                      <td />
                    </tr>
                  ))}
                </React.Fragment>
              )
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
