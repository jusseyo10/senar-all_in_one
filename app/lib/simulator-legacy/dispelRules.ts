/**
 * 해제 가능 여부 (Dev-engine architecture 16절, 사용자 규칙 2026-12-05)
 * - 기본: 턴제 효과는 해제 가능(피해 면역·피해 무효화 제외), 중첩형 버프는 해제 불가, 원문 [해제 불가] 는 해제 불가.
 *   상시 효과(permanentMods)는 원래 해제 대상이 아님.
 * - 효과 이름별로 포털에서 바꿀 수 있음: portal_meta dispel_rule_v1 = { "효과 이름": "dispellable" | "undispellable" }
 */
export const DISPEL_RULE_META_KEY = "dispel_rule_v1";
export type DispelRule = "dispellable" | "undispellable";
export const isDispelRule = (v: unknown): v is DispelRule => v === "dispellable" || v === "undispellable";

/** 엔진 효과 표시 이름 → 효과 사전 이름 (괄호·숫자·중첩 표시 제거) */
export function dispelEffectName(label: string): string {
  return String(label || "")
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/[+\-]?\d+(?:\.\d+)?%?/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NEVER_STATS = new Set(["all_immunity", "phys_immunity", "magic_immunity", "nullify"]);
/** 고유 효과 고정 특성: 16절 편집보다 우선 */
const FIXED_UNDISPELLABLE_STATS = new Set(["superiority"]);
const FIXED_UNDISPELLABLE_NAMES = new Set(["우위", "독 축적"]);

/** 이 효과 하나가 지금 해제 불가인지 */
export function isUndispellableMod(
  m: { label: string; stat: string; kind?: string; undispellable?: boolean; maxStacks?: number },
  rules: Record<string, string> | undefined
): boolean {
  // 고유 효과는 특성 고정 (사용자 2026-12-08): 우위 = 해제불가 턴제, 독 축적(시노부) = 해제불가
  if (FIXED_UNDISPELLABLE_STATS.has(m.stat) || FIXED_UNDISPELLABLE_NAMES.has(dispelEffectName(m.label))) return true;
  const r = rules?.[dispelEffectName(m.label)];
  if (r === "dispellable") return NEVER_STATS.has(m.stat);
  if (r === "undispellable") return true;
  if (m.undispellable) return true;
  // 중첩형 = 해제불가 (버프·디버프 모두, 사용자 2026-12-08: 방어력 감소·받는 회복량 감소 중첩도 해제불가).
  // 지속 피해(출혈 등)는 하나하나 따로 걸리는 효과라 중첩형이 아님
  if ((m.maxStacks ?? 1) > 1 && m.kind !== "dot") return true;
  return false;
}
