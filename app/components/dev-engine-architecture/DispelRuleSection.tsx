"use client";

/**
 * 16절 해제 가능 여부 — 효과별로 버프 해제·디버프 해제·턴 감소를 받는지 고르는 표.
 * 저장: /api/dispel-rule (portal_meta dispel_rule_v1, seed/dispel-rule.seed.json). 시뮬레이터 엔진이 같은 값을 읽는다.
 */
import React, { useEffect, useMemo, useState } from "react";

type Eff = { name: string; category: string; detail_template: string | null };
const CHOICES: Array<[string, string]> = [
  ["", "기본 규칙"],
  ["dispellable", "해제 가능"],
  ["undispellable", "해제 불가"],
];

function defaultText(e: Eff): string {
  if (/피해\s*면역|피해\s*무효화|권능/.test(e.name)) return "해제 불가 (피해 면역·무효화·권능)";
  return "턴제 = 해제 가능 / 중첩형 버프 = 해제 불가 / 원문 [해제 불가] = 해제 불가";
}

export function DispelRuleSection() {
  const [effects, setEffects] = useState<Eff[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [onlySet, setOnlySet] = useState(false);

  useEffect(() => {
    fetch("/api/dispel-rule")
      .then((r) => (r.ok ? (r.json() as Promise<{ data: { effects: Eff[]; values: Record<string, string> } }>) : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        setEffects(j.data.effects);
        setValues(j.data.values);
      })
      .catch(() => setError("불러오지 못했어요 (DB 연결 확인)"));
  }, []);

  const save = async (name: string, v: string) => {
    setSaving(name);
    const prev = values[name] ?? "";
    setValues((m) => ({ ...m, [name]: v }));
    try {
      const r = await fetch("/api/dispel-rule", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: { [name]: v } }) });
      if (!r.ok) throw new Error(String(r.status));
    } catch {
      setValues((m) => ({ ...m, [name]: prev }));
      setError("저장하지 못했어요");
    } finally {
      setSaving(null);
    }
  };

  const shown = useMemo(() => {
    const list = effects ?? [];
    const k = q.trim();
    return list.filter((e) => (!k || e.name.includes(k) || e.category.includes(k)) && (!onlySet || values[e.name]));
  }, [effects, q, onlySet, values]);
  const setCount = Object.values(values).filter(Boolean).length;

  return (
    <div className="space-y-3 text-[14px] leading-[1.7] text-[#1f2328]">
      <div>
        <b>&lt;기본 규칙&gt;</b>
        <ul className="list-disc pl-5">
          <li>턴제 효과: 해제 가능. 피해 면역·피해 무효화·권능은 해제 불가</li>
          <li>중첩형 버프·상시 효과: 해제 불가</li>
          <li>원문 줄에 [해제 불가] 가 있는 효과: 해제 불가 (예: 시노부 사망 시 극독)</li>
          <li>여기서 고른 값이 기본 규칙보다 우선해요. 버프 해제·디버프 해제·행동 제어 해제·턴제 버프 감소에 같이 적용돼요</li>
        </ul>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[13.5px]">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="효과·분류 검색" className="border border-[#d1d9e0] rounded-md px-2.5 py-1.5 w-[220px]" />
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} />
          고른 효과만 보기
        </label>
        {effects && (
          <span>
            효과 {effects.length}개 · 고른 효과 {setCount}개
          </span>
        )}
      </div>
      {error && <p className="font-bold text-[#cf222e]">{error}</p>}
      {!effects && !error && <p>불러오는 중…</p>}
      {effects && (
        <div className="overflow-x-auto border border-[#d1d9e0] rounded-xl">
          <table className="w-full border-collapse text-[13.5px] min-w-[860px]">
            <thead>
              <tr className="bg-[#f6f8fa] text-left">
                <th className="px-3 py-2 w-[170px]">효과</th>
                <th className="px-3 py-2 w-[110px]">분류</th>
                <th className="px-3 py-2">기본 규칙</th>
                <th className="px-3 py-2 w-[260px]">해제</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => {
                const v = values[e.name] ?? "";
                return (
                  <tr key={e.name} className="border-t border-[#eaeef2] align-top">
                    <td className="px-3 py-2 font-semibold" title={e.detail_template ?? ""}>
                      {e.name}
                    </td>
                    <td className="px-3 py-2">{e.category}</td>
                    <td className="px-3 py-2">{defaultText(e)}</td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1">
                        {CHOICES.map(([val, lab]) => (
                          <button
                            key={val}
                            type="button"
                            disabled={saving === e.name}
                            onClick={() => save(e.name, val)}
                            className={`px-2.5 py-1 rounded-md border text-[13px] ${
                              v === val ? "bg-[#2f6fed] border-[#2f6fed] text-white font-semibold" : "bg-white border-[#d1d9e0] text-[#1f2328] hover:bg-[#f6f8fa]"
                            }`}
                          >
                            {lab}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
