"use client";

/**
 * 15절 발동 시점 검토 — 권능·부활·불사·불굴 후속, 조건 발동 묶음, 횟수 발동이 "언제" 실행되는지 고르는 표.
 * 저장: /api/op-timing (portal_meta op_timing_v1, seed/op-timing.seed.json). 시뮬레이터 엔진이 같은 값을 읽는다.
 */
import React, { useEffect, useMemo, useState } from "react";
import { OP_TIMINGS, OP_TIMING_LABEL, type OpTiming, type OpTimingItem } from "@/lib/simulator/opTiming";

const GROUP_LABEL: Record<OpTimingItem["group"], string> = {
  survival: "생존 후속",
  watch: "조건 발동",
  count: "횟수 발동",
};

export function OpTimingSection() {
  const [items, setItems] = useState<OpTimingItem[] | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [onlySet, setOnlySet] = useState(false);
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [formPortraits, setFormPortraits] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/encyclopedia/portraits.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: unknown) => {
        const pj = j as { hero?: Record<string, string>; form?: Record<string, string> } | null;
        if (pj?.hero) setPortraits(pj.hero);
        if (pj?.form) setFormPortraits(pj.form);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch("/api/op-timing", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((raw: unknown) => {
        const j = raw as { data: { items: OpTimingItem[]; values: Record<string, string> } };
        setItems(j.data.items);
        setValues(j.data.values || {});
      })
      .catch((e) => setError(String(e)));
  }, []);

  const save = async (key: string, v: string) => {
    setSaving(key);
    setValues((prev) => {
      const next = { ...prev };
      if (v) next[key] = v;
      else delete next[key];
      return next;
    });
    try {
      const r = await fetch("/api/op-timing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ set: { [key]: v } }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      setError(`저장 실패: ${String(e)}`);
    } finally {
      setSaving(null);
    }
  };

  const shown = useMemo(() => {
    if (!items) return [];
    const k = q.trim();
    return items.filter(
      (i) =>
        (!onlySet || values[i.key]) &&
        (!k || i.heroName.includes(k) || i.skillName.includes(k) || i.trigger.includes(k) || i.effects.some((e) => e.includes(k)))
    );
  }, [items, values, q, onlySet]);

  // 13절처럼 영웅·형태별로 묶음: 같은 영웅의 6성·각성은 붙여 두고 따로 묶음 (아일린 / 아일린(각성))
  const groups = useMemo(() => {
    const m = new Map<string, { key: string; heroId: string; heroName: string; form: string; rows: OpTimingItem[] }>();
    const heroOrder = new Map<string, number>();
    for (const i of shown) {
      if (!heroOrder.has(i.heroId)) heroOrder.set(i.heroId, heroOrder.size);
      const key = `${i.heroId}|${i.form}`;
      const g = m.get(key) ?? { key, heroId: i.heroId, heroName: i.heroName, form: i.form, rows: [] };
      g.rows.push(i);
      m.set(key, g);
    }
    const awk = (f: string) => (f.includes("각성") ? 1 : 0);
    return [...m.values()].sort(
      (a, b) => heroOrder.get(a.heroId)! - heroOrder.get(b.heroId)! || awk(a.form) - awk(b.form)
    );
  }, [shown]);

  const setCount = items ? items.filter((i) => values[i.key]).length : 0;

  return (
    <div className="space-y-3">
      <p>
        효과가 터지는 시점을 영웅마다 고르는 표예요. 고른 값은 바로 저장되고, 시뮬레이터가 그 시점에 실행해요. 고르지 않은 칸은 지금 엔진 동작(기본값 칸)
        그대로예요.
      </p>
      <ul className="list-disc pl-5">
        <li>
          <b>{OP_TIMING_LABEL.interrupt}</b>: 그 순간 바로 (권능·부활 후속이면 맞은 그 타격에서, 상대 스킬의 남은 타격보다 먼저)
        </li>
        <li>
          <b>{OP_TIMING_LABEL.after_damage}</b>: 상대 스킬의 피해 부분이 끝난 직후 (같은 macro op 의 디버프 부여보다 먼저)
        </li>
        <li>
          <b>{OP_TIMING_LABEL.after_macro}</b>: 그 피해가 속한 macro op(같은 대상 묶음)가 끝난 뒤. 예: 스파이크 혹한의 일격 ① 단일 적군 → ② 같은 열
          적군 이면 ① 이 끝난 뒤
        </li>
        <li>
          <b>{OP_TIMING_LABEL.after_skill}</b>: 상대 스킬의 모든 macro op 가 끝난 뒤 (위 예시면 ② 까지 끝난 뒤)
        </li>
        <li>
          <b>{OP_TIMING_LABEL.enqueue}</b>: 상대 행동이 다 끝난 뒤 덱 뒤에 따로 적재 (반격 등 다른 행동 뒤 반응과 같은 줄)
        </li>
      </ul>
      <p>반격·연쇄·패시브 추격 공격은 macro op 하나짜리로 보고, 그 공격이 끝날 때 macro op 끝·스킬 끝 시점을 함께 처리해요.</p>

      <div className="flex flex-wrap items-center gap-3 text-[13.5px]">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="영웅·스킬·조건 검색"
          className="border border-[#d1d9e0] rounded-md px-2.5 py-1.5 w-[220px]"
        />
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={onlySet} onChange={(e) => setOnlySet(e.target.checked)} />
          고른 칸만 보기
        </label>
        {items && (
          <span>
            항목 {items.length}개 · 고른 칸 {setCount}개
          </span>
        )}
      </div>

      {error && <div className="text-[#b42318]">{error}</div>}
      {!items && !error && <div>불러오는 중…</div>}

      {items && (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr>
                {["형태", "스킬", "종류", "조건", "효과", "기본값", "시점"].map((h) => (
                  <th key={h} className="text-left font-bold text-[#17263d] border-b-2 border-[#8c959f] px-2.5 py-2 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map(({ key, heroId, heroName, form, rows }) => {
              const fk = form.includes("각성") ? ["awakened", "각성"] : ["6", "6성", form];
              const img =
                fk.map((k) => formPortraits[`${heroId}-${k}`]).find(Boolean) || rows.find((r) => r.heroImg)?.heroImg || portraits[heroId];
              return (
                <tbody key={key}>
                  <tr>
                    <td colSpan={7} className="px-2.5 pt-4 pb-1.5 border-b-2 border-[#8c959f]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                          {img && <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />}
                        </div>
                        <span className="text-[15.5px] font-bold text-[#17263d]">
                          {heroName}
                          {form.includes("각성") ? "(각성)" : ""}
                        </span>
                      </div>
                    </td>
                  </tr>
                  {rows.map((i, n) => {
                    const v = values[i.key] || "";
                    // 같은 스킬이 이어지면 형태·아이콘·이름은 첫 줄에만
                    const sameSkill = n > 0 && rows[n - 1].form === i.form && rows[n - 1].skillName === i.skillName;
                    return (
                      <tr
                        key={i.key}
                        className={`align-top ${n === rows.length - 1 ? "border-b-[2.5px] border-[#57606a]" : "border-b border-[#e6ebf1]"}`}
                      >
                        <td className="px-2.5 py-2 whitespace-nowrap">{sameSkill ? "" : i.form}</td>
                        <td className="px-2.5 py-2 min-w-[170px]">
                          {!sameSkill && (
                            <div className="flex items-center gap-2">
                              {i.skillIcon ? (
                                <img src={i.skillIcon} alt="" className="w-9 h-9 rounded-lg object-cover bg-[#0f172a] border border-[#cbd5e1] flex-none" loading="lazy" />
                              ) : (
                                <div className="w-9 h-9 rounded-lg bg-[#eef2f7] border border-[#cbd5e1] flex-none" />
                              )}
                              <span className="font-semibold">{i.skillName}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">{GROUP_LABEL[i.group]}</td>
                        <td className="px-2.5 py-2 min-w-[160px]">{i.trigger}</td>
                        <td className="px-2.5 py-2 min-w-[220px]">
                          {i.effects.length ? i.effects.map((e, k) => <div key={k}>{e}</div>) : <span>보호막·영웅 후속 효과</span>}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">{i.defaultLabel}</td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <select
                            value={v}
                            disabled={saving === i.key}
                            onChange={(e) => save(i.key, e.target.value)}
                            className={`border rounded-md px-1.5 py-1 ${v ? "border-[#9dbcf2] bg-[#e4efff] font-semibold" : "border-[#d1d9e0] bg-white"}`}
                          >
                            <option value="">기본값</option>
                            {OP_TIMINGS.map((t: OpTiming) => (
                              <option key={t} value={t}>
                                {OP_TIMING_LABEL[t]}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </div>
  );
}
