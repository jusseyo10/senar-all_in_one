/**
 * 버프·디버프 부여 로그 글자 (2026-12-08, 사용자 지적: '수정 결정 5%', '피해 무효화 3% (99턴)' 같은 옛 표기 정리).
 * 엔진(battle/)과 구 엔진(simulator-legacy) 이 같은 글자를 쓰도록 의존 없는 순수 함수로 둔다.
 *
 * 수치 칸의 뜻은 효과마다 다르다:
 *  - % 스탯(공격력 증가 등) = 퍼센트 → formatModValueText 가 '+20%' 로 만든 글자를 valueText 로 넘김
 *  - 피해 무효화(nullify) = 횟수, 수정 결정(crystal)·악성 채무(debt) = 남은 피격 횟수, 수정 공명 = 줄일 피격 횟수
 *  - 턴이 NO_TURN_LIMIT 이상 = 턴 제한 없음(상시·횟수제) → 'N턴' 대신 '상시' 또는 횟수만
 */
export const NO_TURN_LIMIT = 20;

export interface ModTextInput {
  label: string;
  stat: string;
  kind?: string;
  value: number;
  turns: number;
  maxStacks?: number;
  undispellable?: boolean;
}

/** '수정 결정 (피격 5회 뒤 폭발)', '방어력 감소 -30% (2턴)', '피해 무효화 3회', '표식: 실타래 (2중첩 · 상시)' */
export function describeModApply(m: ModTextInput, opts: { valueText?: string; stacks?: number } = {}): string {
  const v = opts.valueText ? ` ${opts.valueText}` : "";
  switch (m.stat) {
    case "crystal":
      return `${m.label} (피격 ${m.value}회 뒤 폭발)`;
    case "debt":
      return `${m.label} (피격 ${m.value}회)`;
    case "crystal_resonance":
      return `${m.label} (수정 결정 남은 피격 −${m.value}회)`;
    case "nullify":
      return `${m.label} ${m.value}회`;
  }
  const parts: string[] = [];
  const stackable = (m.maxStacks ?? 1) > 1 && m.kind !== "dot";
  if (m.stat === "mark" || (stackable && opts.stacks)) parts.push(`${opts.stacks ?? 1}중첩`);
  parts.push(m.turns >= NO_TURN_LIMIT ? "상시" : `${m.turns}턴`);
  return `${m.label}${v} (${parts.join(" · ")})`;
}

/** 상태이상(디버프) 판정 글자: 최종 적용 확률 = 기본 확률 × (1 + 효과 적용 확률 증가) × (1 + 효과 적중 − 효과 저항), 0~100% */
export function describeStatusChance(effPct: number, baseChance: number): string {
  const eff = Math.round(effPct);
  const base = Math.round(baseChance);
  return eff === base ? `확률 ${eff}%` : `확률 ${eff}%, 기본 ${base}%`;
}

/**
 * 상태 사진용 지속 유형 (사용자 2026-12-08 분류: 턴제 / 스택형(피격 횟수·타격 횟수) / 상시).
 * 수정 결정·악성 채무 = value 가 남은 피격, 혼란 = value 가 남은 타격, 그 밖 '[피격 N회]' 효과 = countLeft.
 */
export function modDurationView(m: { stat: string; value: number; turnsRemaining: number; countLeft?: number; countBasis?: "hit" | "strike" }): {
  duration: "turn" | "stack" | "permanent";
  countLeft?: number;
  countBasis?: "hit" | "strike";
} {
  if (m.stat === "crystal" || m.stat === "debt") return { duration: "stack", countLeft: m.value, countBasis: "hit" };
  if (m.stat === "confusion") return { duration: "stack", countLeft: m.value, countBasis: "strike" };
  if (m.countBasis && m.countLeft !== undefined) return { duration: "stack", countLeft: m.countLeft, countBasis: m.countBasis };
  return { duration: m.turnsRemaining >= NO_TURN_LIMIT ? "permanent" : "turn" };
}
