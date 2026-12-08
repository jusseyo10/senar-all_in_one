// 버프 배지 마우스 올림 설명 (사용자 2026-12-08): 효과 사전(effects.detail_template)에서 이름으로 찾아 설명 한 줄을 만든다.
import { createContext } from "react";
import type { SimEffectEntry, SimHeroData } from "@/lib/simulator/simTypes";
import type { PetItem } from "@/lib/growth";

export const EffectGlossaryContext = createContext<{
  effects: SimEffectEntry[];
  heroes: SimHeroData[];
  pets: PetItem[];
  /** 이번 판 펫 이름 → 스킬 강화 단계 (엔진 compilePetStats 와 같은 단계의 글) */
  petLevels: Record<string, number>;
}>({ effects: [], heroes: [], pets: [], petLevels: {} });

/** 펫 배지 '이린 응원' → 펫 데이터와 적용된 단계의 응원 글 */
export function findPetCheer(
  pets: PetItem[],
  petLevels: Record<string, number>,
  label: string,
): { pet: PetItem; level: number | null; text: string } | null {
  const name = label.replace(/\s*(응원|약화)$/, "");
  const pet = pets.find((p) => p.name === name);
  if (!pet) return null;
  const lv = petLevels[name];
  const lvMap = pet.skill_levels || {};
  const entry = (lv !== undefined ? lvMap[String(lv)] : undefined) || lvMap["3"] || null;
  return { pet, level: lv ?? null, text: entry?.text || pet.cheer_text || "" };
}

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

/**
 * 건 영웅의 스킬 op 에 적힌 그 효과 수치 (micro_ops payload.detail["효과 이름"].slots).
 * 같은 효과가 여러 스킬에 다른 수치로 있으면 처음 찾은 것 (어느 스킬이 걸었는지는 사진에 없음).
 */
export function findEffectSlots(heroes: SimHeroData[], heroName: string | undefined, e: SimEffectEntry): Record<string, number> | null {
  if (!heroName) return null;
  const hero = heroes.find((h) => h.name === heroName);
  if (!hero) return null;
  const want = new Set([norm(e.name)]);
  try {
    const a = JSON.parse(e.aliases_json || "[]");
    if (Array.isArray(a)) for (const x of a) want.add(norm(String(x)));
  } catch {
    /* 무시 */
  }
  for (const sk of hero.skills ?? []) {
    let ops: unknown;
    try {
      ops = JSON.parse((sk as { micro_ops_json?: string }).micro_ops_json || "[]");
    } catch {
      continue;
    }
    if (!Array.isArray(ops)) continue;
    for (const op of ops as Array<{ payload?: { detail?: Record<string, { slots?: Record<string, number> }> } }>) {
      const det = op?.payload?.detail;
      if (!det) continue;
      for (const [k, v] of Object.entries(det)) if (want.has(norm(k)) && v?.slots && Object.keys(v.slots).length) return v.slots;
    }
  }
  return null;
}

/** 설명 글: {{slot}} 은 실제로 건 영웅 스킬의 수치로, 없으면 배지 수치(하나뿐일 때), 그래도 없으면 N */
export function effectDescription(e: SimEffectEntry, valueText?: string, slots?: Record<string, number> | null): string {
  const tpl = e.detail_template.trim();
  const all = tpl.match(/\{\{\w+\}\}/g) ?? [];
  const pct = all.filter((s) => /percentage_/.test(s));
  const num = valueText?.match(/(\d+(?:\.\d+)?)/)?.[1];
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, key: string) => {
    if (num && pct.length === 1 && m === pct[0]) return num;
    const v = slots?.[key];
    return v !== undefined && v !== null ? String(Math.abs(v)) : "N";
  });
}
