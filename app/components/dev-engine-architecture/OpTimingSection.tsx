"use client";

/**
 * 15절 발동 시점 검토 — 권능·부활·불사·불굴 후속, 조건 발동 묶음, 횟수 발동이 "언제" 실행되는지 고르는 표.
 * (프로토타입. 스킬 단위 편집은 Dev-스킬 ops 탭 발동 순서: components/dev-skill-ops/ActionFlowView.tsx, 값·키는 같음)
 * 저장: /api/op-timing (portal_meta op_timing_v1, seed/op-timing.seed.json). 시뮬레이터 엔진이 같은 값을 읽는다.
 */
import React, { useEffect, useMemo, useState } from "react";
import { SkillText } from "@/components/skill-ops-shared/SkillText";
import { ACTION_STAGES, OP_TIMINGS, OP_TIMING_LABEL, type OpTiming, type OpTimingItem } from "@/lib/simulator/opTiming";

const GROUP_LABEL: Record<OpTimingItem["group"], string> = {
  survival: "생존 후속",
  watch: "조건 발동",
  count: "횟수 발동",
};

function NoBadge({ n }: { n: number }) {
  return (
    <span className="inline-flex items-center justify-center mr-1.5 w-[18px] h-[18px] rounded-full bg-[#2f6fed] text-white text-[11px] font-bold align-[1px] flex-none">
      {n + 1}
    </span>
  );
}

/** 스킬 원문 (도감 카드 양식): 대상 머리줄, '-' 줄, 스킬 강화·초월 띠. 표 항목이 가리키는 줄은 파란 배경 + 번호 */
function RawCard({ lines, twinLines, marks }: { lines: string[]; twinLines?: string[]; marks: number[][] }) {
  const byLine = new Map<number, number[]>();
  marks.forEach((ls, no) => ls.forEach((l) => byLine.set(l, [...(byLine.get(l) ?? []), no])));
  const same = twinLines && twinLines.length === lines.length;
  return (
    <div className="rounded-lg border border-[#d1d9e0] bg-white overflow-hidden text-[13px] leading-[1.6]">
      {lines.map((raw, k) => {
        const ln = same ? mergeNums(raw, twinLines![k]) : raw;
        const nos = byLine.get(k);
        const hl = nos ? "bg-[#e4efff]" : "";
        if (/^스킬\s*강화\s*효과/.test(ln))
          return <div key={k} className="px-3 py-1 bg-[rgba(209,250,229,.7)] text-[#064e3b] font-semibold">{ln}</div>;
        if (/^\d+\s*초월\s*효과/.test(ln))
          return <div key={k} className="px-3 py-1 bg-[#f3e8ff] text-[#6b21a8] font-semibold">{ln}</div>;
        if (!ln.startsWith("-"))
          return (
            <div key={k} className={`px-3 pt-1.5 flex items-center font-bold ${/적/.test(ln) ? "text-[#b42318]" : "text-[#1d5fae]"} ${hl}`}>
              {nos?.map((no) => <NoBadge key={no} n={no} />)}
              {ln}
            </div>
          );
        return (
          <div key={k} className={`px-3 pl-5 ${hl}`}>
            {nos?.map((no) => <NoBadge key={no} n={no} />)}
            <SkillText text={ln} />
          </div>
        );
      })}
    </div>
  );
}

/** 6성·각성 글이 수치만 다를 때 한 줄로: 다른 수치는 "6성/각성" (예: 35/40%) */
function mergeNums(a: string, b: string): string {
  if (a === b) return a;
  const re = /[\d][\d.,]*/g;
  const nb = b.match(re) ?? [];
  let k = 0;
  return a.replace(re, (x) => {
    const y = nb[k++];
    return y !== undefined && y !== x ? `${x}/${y}` : x;
  });
}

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

  const save = async (key: string, v: string, twin?: string) => {
    const keys = twin ? [key, twin] : [key];
    setSaving(key);
    setValues((prev) => {
      const next = { ...prev };
      for (const k of keys) {
        if (v) next[k] = v;
        else delete next[k];
      }
      return next;
    });
    try {
      const r = await fetch("/api/op-timing", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ set: Object.fromEntries(keys.map((k) => [k, v])) }),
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
    const sorted = [...m.values()].sort(
      (a, b) => heroOrder.get(a.heroId)! - heroOrder.get(b.heroId)! || awk(a.form) - awk(b.form)
    );
    // 6성·각성 스킬이 수치만 다르고 같으면 한 묶음으로 (시점을 고르면 두 형태에 같이 저장)
    const sig = (i: OpTimingItem) =>
      [i.skillName, i.group, i.trigger, i.defaultLabel, ...i.effects].join("|").replace(/[\d.,]+/g, "#");
    const out: Array<(typeof sorted)[number] & { twins?: Map<string, OpTimingItem>; awkForm?: string }> = [];
    for (let n = 0; n < sorted.length; n++) {
      const a = sorted[n];
      const b = sorted[n + 1];
      if (
        b &&
        b.heroId === a.heroId &&
        !awk(a.form) &&
        awk(b.form) &&
        a.rows.length === b.rows.length &&
        a.rows.every((r, k) => sig(r) === sig(b.rows[k]))
      ) {
        out.push({ ...a, twins: new Map(a.rows.map((r, k) => [r.key, b.rows[k]])), awkForm: b.form });
        n++;
      } else out.push(a);
    }
    return out;
  }, [shown]);

  const setCount = items ? items.filter((i) => values[i.key]).length : 0;

  return (
    <div className="space-y-3">
      <p>
        효과가 터지는 시점을 영웅마다 고르는 표예요. 고른 값은 바로 저장되고, 시뮬레이터가 그 시점에 실행해요. 고르지 않은 칸은 지금 엔진 동작(기본값 칸)
        그대로예요.
      </p>
      <p>
        스킬 하나씩 고르고 op 와 함께 보려면 <b>Dev-스킬 ops 분리</b> 탭의 &lsquo;발동 순서&rsquo;를 쓰세요. 같은 값을 저장해요. 이 표는 전체를 한눈에 보는 용도예요.
      </p>
      <div>
        <b>&lt;한 행동의 단계&gt;</b> (2026-12-06 확정, 예전 선택지 &lsquo;즉시·피해 직후·macro 끝·enqueue&rsquo;는 아래 새 값으로 자동 변환: 즉시 → 사건 순간, 피해 직후 → 정산 ①. 2026-12-08 정산 순서 ① 생존 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동: 예전 ②(연속) → ④, 예전 ③(반응) → ② 로 자동 변환)
        <ol className="list-none pl-0">
          {ACTION_STAGES.map((st) => (
            <li key={st.no}>
              <b>
                {st.no} {st.name}
              </b>
              : {st.desc}
            </li>
          ))}
        </ol>
      </div>
      <div>
        <b>&lt;고를 수 있는 시점&gt;</b>
        <ul className="list-disc pl-5">
          {OP_TIMINGS.map((t) => (
            <li key={t}>
              <b>{OP_TIMING_LABEL[t]}</b>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <b>&lt;분류 대상&gt;</b>
        <ul className="list-disc pl-5">
          <li>
            <b>생존 후속</b>: 패시브에 권능·부활·불사·불굴이 있는 영웅. 터진 뒤 붙는 보호막·후속 효과
          </li>
          <li>
            <b>조건 발동</b>: 권능·부활·불사·불굴 발동 시, 적군·아군 사망 시(스킬 호출 포함), 자신이 행동 제어에 걸릴 시, 디버프 해제 시, 아군 스킬 N회 발동 시,
            아군이 N회 적중 시, 자신의 생명력이 N% 이하가 되면, 자신 사망 시, 자신의 모든 공격·기본 공격·스킬 N회 발동 시
          </li>
          <li>
            <b>횟수 발동</b>: 자신이 적의 공격에 N회 적중당할 시 (기본 수치만)
          </li>
        </ul>
      </div>
      <div>
        <b>&lt;미분류 대상&gt;</b>
        <ul className="list-disc pl-5">
          <li>시전 시·적중 시, 상시, 전투 시작 시: 스킬 순서대로 실행되어 고를 시점 없음</li>
          <li>반격 시·협공 시: 반격·협공이 이미 별도 행동</li>
        </ul>
      </div>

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
            {groups.map(({ key, heroId, heroName, form, rows, twins, awkForm }) => {
              const imgOf = (f: string) => {
                const fk = f.includes("각성") ? ["awakened", "각성"] : ["6", "6성", f];
                return fk.map((k) => formPortraits[`${heroId}-${k}`]).find(Boolean);
              };
              const img = imgOf(form) || rows.find((r) => r.heroImg)?.heroImg || portraits[heroId];
              const img2 = twins ? imgOf(awkForm || "각성") : undefined;
              return (
                <tbody key={key}>
                  <tr>
                    <td colSpan={7} className="px-2.5 pt-4 pb-1.5 border-b-2 border-[#8c959f]">
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                          {img && <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />}
                        </div>
                        {twins && (
                          <div className="w-11 h-11 rounded-lg overflow-hidden flex-none bg-gradient-to-br from-[#eef2f7] to-[#dfe6ee]">
                            {img2 && <img src={img2} alt="" className="w-full h-full object-cover" loading="lazy" />}
                          </div>
                        )}
                        <span className="text-[15.5px] font-bold text-[#17263d]">
                          {heroName}
                          {twins ? " 6성/각성" : form.includes("각성") ? "(각성)" : ""}
                        </span>
                      </div>
                    </td>
                  </tr>
                  {rows.map((i, n) => {
                    const twinItem = twins?.get(i.key);
                    const twin = twinItem?.key;
                    const v = values[i.key] || "";
                    const vTwin = twin ? values[twin] || "" : v;
                    // 같은 스킬이 이어지면 형태·아이콘·이름은 첫 줄에만
                    const sameSkill = n > 0 && rows[n - 1].form === i.form && rows[n - 1].skillName === i.skillName;
                    const isSame = (a?: OpTimingItem, b?: OpTimingItem) => !!a && !!b && a.form === b.form && a.skillName === b.skillName;
                    // 이 스킬 안에서 몇 번째 항목인지 (원문 줄 표시와 맞춤)
                    let first = n;
                    while (first > 0 && isSame(rows[first - 1], i)) first--;
                    let last = n;
                    while (last < rows.length - 1 && isSame(rows[last + 1], i)) last++;
                    const no = n - first;
                    const skillRows = rows.slice(first, last + 1);
                    const isLastOfSkill = n === last;
                    return (
                      <React.Fragment key={i.key}>
                      <tr
                        className={`align-top ${isLastOfSkill && i.raw?.length ? "" : n === rows.length - 1 ? "border-b-[2.5px] border-[#57606a]" : "border-b border-[#e6ebf1]"}`}
                      >
                        <td className="px-2.5 py-2 whitespace-nowrap">{sameSkill ? "" : twin ? "6성/각성" : i.form}</td>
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
                        <td className="px-2.5 py-2 min-w-[160px]">
                          {i.lineIdx?.length ? <NoBadge n={no} /> : null}
                          {twinItem ? mergeNums(i.trigger, twinItem.trigger) : i.trigger}
                        </td>
                        <td className="px-2.5 py-2 min-w-[220px]">
                          {i.effects.length ? i.effects.map((e, k) => <div key={k}>{twinItem ? mergeNums(e, twinItem.effects[k] ?? e) : e}</div>) : <span>보호막·영웅 후속 효과</span>}
                        </td>
                        <td className="px-2.5 py-2 whitespace-nowrap">{i.defaultLabel}</td>
                        <td className="px-2.5 py-2 whitespace-nowrap">
                          <select
                            value={v}
                            disabled={saving === i.key}
                            onChange={(e) => save(i.key, e.target.value, twin)}
                            className={`border rounded-md px-1.5 py-1 ${v ? "border-[#9dbcf2] bg-[#e4efff] font-semibold" : "border-[#d1d9e0] bg-white"}`}
                          >
                            <option value="">기본값</option>
                            {OP_TIMINGS.map((t: OpTiming) => (
                              <option key={t} value={t}>
                                {OP_TIMING_LABEL[t]}
                              </option>
                            ))}
                          </select>
                          {vTwin !== v && <div className="mt-1">각성은 {vTwin ? OP_TIMING_LABEL[vTwin as OpTiming] : "기본값"}</div>}
                        </td>
                      </tr>
                      {isLastOfSkill && i.raw && i.raw.length > 0 && (
                        <tr className={n === rows.length - 1 ? "border-b-[2.5px] border-[#57606a]" : "border-b border-[#e6ebf1]"}>
                          <td />
                          <td colSpan={6} className="px-2.5 pb-3">
                            <RawCard
                              lines={i.raw}
                              twinLines={twins?.get(skillRows[0].key)?.raw}
                              marks={skillRows.map((r) => r.lineIdx ?? [])}
                            />
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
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
