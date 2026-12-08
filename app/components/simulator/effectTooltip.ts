// 버프 배지 마우스 올림 설명 (사용자 2026-12-08): 효과 사전(effects.detail_template)에서 이름으로 찾아 설명 한 줄을 만든다.
import { createContext } from "react";
import type { SimEffectEntry } from "@/lib/simulator/simTypes";

export const EffectGlossaryContext = createContext<SimEffectEntry[]>([]);

const norm = (s: string) => s.replace(/[\[\]\s]/g, "");

type Idx = { keys: Array<[string, SimEffectEntry]> };
const cache = new WeakMap<SimEffectEntry[], Idx>();

function index(list: SimEffectEntry[]): Idx {
  let idx = cache.get(list);
  if (idx) return idx;
  const keys: Array<[string, SimEffectEntry]> = [];
  for (const e of list) {
    if (!(e.detail_template || "").trim()) continue;
    keys.push([norm(e.name), e]);
    try {
      const a = JSON.parse(e.aliases_json || "[]");
      if (Array.isArray(a)) for (const x of a) keys.push([norm(String(x)), e]);
    } catch {
      /* 무시 */
    }
  }
  keys.sort((a, b) => b[0].length - a[0].length);
  idx = { keys };
  cache.set(list, idx);
  return idx;
}

/** 배지 이름 → 효과 사전 항목. 1) 이름 그대로 2) 끝 괄호 뺀 이름 3) 이름 안에 든 가장 긴 효과 이름 (예: 밀리아 마법 취약 → 마법 취약) */
export function findEffect(list: SimEffectEntry[], badgeName: string): SimEffectEntry | null {
  if (!list.length) return null;
  const { keys } = index(list);
  const tries = [badgeName, badgeName.replace(/\s*\([^)]*\)\s*$/, "")].map(norm);
  for (const t of tries) {
    const hit = keys.find(([k]) => k === t);
    if (hit) return hit[1];
  }
  const t = tries[1];
  const hit = keys.find(([k]) => k.length >= 2 && t.includes(k));
  return hit ? hit[1] : null;
}

/** 설명 글: {{percentage_1}} 등은 배지 수치가 하나뿐이면 그 수치, 아니면 N */
export function effectDescription(e: SimEffectEntry, valueText?: string): string {
  const tpl = e.detail_template.trim();
  const slots = tpl.match(/\{\{\w+\}\}/g) ?? [];
  const pct = slots.filter((s) => /percentage_/.test(s));
  const num = valueText?.match(/(\d+(?:\.\d+)?)/)?.[1];
  return tpl.replace(/\{\{(\w+)\}\}/g, (m) => (num && pct.length === 1 && m === pct[0] ? num : "N"));
}
