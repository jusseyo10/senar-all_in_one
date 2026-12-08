/**
 * 전투 화면 버프·디버프 아이콘 분류 (사용자 2026-12-08).
 * 엔진 사진(UnitMiniSnapshot)만 보고 나눈다 — 자세한 기준: docs/BUFF_CLASSIFICATION.md
 *
 *  사용자 정의 4분류
 *   lock_perm  해제불가(상시)   : 패시브·장신구·오라 [상시], 턴 제한 없는 해제 불가 효과
 *   lock_turn  해제불가(턴제)   : 우위·피해 면역 등 [해제 불가] 턴제 효과
 *   lock_stack 해제불가(스택형) : 중첩형 버프(×N), 피해 무효화(×횟수), '(N중첩)' 상시 효과
 *   turn       해제가능(턴제)   : 일반 턴제 버프·디버프·행동 제어·도트·운명의 실·마력 고치
 *  4분류 밖 (사용자에게 보고한 예외 — 화면에서는 가장 가까운 모양 + 표시로 구분)
 *   stack_dispellable 해제가능 중첩형 (받는 회복량 감소·방어력 감소 중첩 디버프, 독 축적)
 *   hits              피격 횟수제 (수정 결정·악성 채무, 해제 가능, 턴 대신 남은 피격 횟수)
 *   perm_dispellable  해제가능인데 턴 제한 없음 (엔진이 99턴으로 둔 효과)
 */
import type { UnitMiniSnapshot } from "./simTypes";

export { NO_TURN_LIMIT } from "./modText";
import { NO_TURN_LIMIT } from "./modText";

export type BuffClass = "lock_perm" | "lock_turn" | "lock_stack" | "turn" | "stack_dispellable" | "hits" | "perm_dispellable";

export const BUFF_CLASS_LABEL: Record<BuffClass, string> = {
  lock_perm: "해제불가 · 상시",
  lock_turn: "해제불가 · 턴제",
  lock_stack: "해제불가 · 스택형",
  turn: "해제가능 · 턴제",
  stack_dispellable: "해제가능 · 중첩형 (4분류 밖)",
  hits: "해제가능 · 피격 횟수제 (4분류 밖)",
  perm_dispellable: "해제가능 · 턴 제한 없음 (4분류 밖)",
};

export type BadgeKind = "buff" | "debuff" | "cc" | "dot" | "hot" | "shield" | "special";

/** 화면에 그릴 배지 하나 (분류가 끝난 값) */
export interface BuffBadgeView {
  name: string;
  valueText?: string;
  kind: BadgeKind;
  cls: BuffClass;
  /** 턴제면 남은 턴 */
  turns?: number;
  /** 스택형이면 중첩 수 (피해 무효화는 남은 횟수) */
  stacks?: number;
  /** 피격 횟수제면 남은 피격 */
  hitsLeft?: number;
}

type Fifo = UnitMiniSnapshot["fifoBadges"][number];
type Perm = NonNullable<UnitMiniSnapshot["permanentBadges"]>[number];

export function classifyFifoBadge(b: Fifo): BuffBadgeView {
  const name = b.label;
  const base = { name, valueText: b.valueText, kind: b.kind as BadgeKind };
  if (b.hitsLeft !== undefined) return { ...base, cls: "hits", hitsLeft: b.hitsLeft };
  const perm = b.turns >= NO_TURN_LIMIT;
  if (b.undispellable) {
    if (b.stackable) return { ...base, cls: "lock_stack", stacks: b.stacks, turns: perm ? undefined : b.turns };
    if (perm) return { ...base, cls: "lock_perm" };
    return { ...base, cls: "lock_turn", turns: b.turns };
  }
  if (b.stackable) return { ...base, cls: "stack_dispellable", stacks: b.stacks, turns: perm ? undefined : b.turns };
  if (perm) return { ...base, cls: "perm_dispellable" };
  return { ...base, cls: "turn", turns: b.turns };
}

/** 패시브·장신구 [상시] 효과: 해제 불가. 이름 끝 '(N중첩)' 이면 스택형 */
export function classifyPermanentBadge(b: Perm): BuffBadgeView {
  const m = b.label.match(/^(.*?)\s*\((\d+)중첩\)\s*$/);
  if (m) return { name: m[1], valueText: b.valueText, kind: b.kind, cls: "lock_stack", stacks: Number(m[2]) };
  return { name: b.label, valueText: b.valueText, kind: b.kind, cls: "lock_perm" };
}

/** 영웅 한 명의 버프 배지 전부: [상시·스택형 칸, 턴제 칸] (진형·펫은 fieldBadges 그대로, 여기 안 넣음) */
export function unitBuffBadges(u: UnitMiniSnapshot): { lasting: BuffBadgeView[]; timed: BuffBadgeView[] } {
  const lasting: BuffBadgeView[] = [];
  const timed: BuffBadgeView[] = [];
  if (u.nullifyHits > 0) lasting.push({ name: "피해 무효화", kind: "buff", cls: "lock_stack", stacks: u.nullifyHits });
  for (const p of u.permanentBadges ?? []) lasting.push(classifyPermanentBadge(p));
  for (const f of u.fifoBadges) {
    const v = classifyFifoBadge(f);
    if (v.turns === undefined && v.cls !== "hits") lasting.push(v);
    else timed.push(v);
  }
  return { lasting, timed };
}
