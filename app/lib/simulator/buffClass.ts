/**
 * 전투 화면 버프·디버프 아이콘 분류 (사용자 2026-12-08).
 * 특성은 효과 이름에 고정하지 않고 '걸린 효과 하나하나'의 값으로 정한다 — 같은 감쇄라도 상시·피격 N회·턴제가 다 있음.
 *
 *   해제:  해제불가 / 해제가능                         ← 사진 undispellable
 *   지속:  턴제 / 스택형(피격 횟수·타격 횟수) / 상시   ← 사진 duration·countBasis (상시는 해제불가와만 묶임)
 *   중첩:  ×N (같은 효과가 몇 겹인지, 턴제·상시 어디든 붙을 수 있음) ← 사진 stacks
 *
 * 고유 효과의 고정 특성(우위 = 해제불가 턴제 등)은 엔진 dispelRules.ts 에서 정함.
 * 자세한 기준: docs/BUFF_CLASSIFICATION.md
 */
import type { UnitMiniSnapshot } from "./simTypes";
import { NO_TURN_LIMIT } from "./modText";

export { NO_TURN_LIMIT };

export type BadgeKind = "buff" | "debuff" | "cc" | "dot" | "hot" | "shield" | "special";
export type BuffDuration = "turn" | "stack" | "permanent";

/** 화면에 그릴 배지 하나 (분류가 끝난 값) */
export interface BuffBadgeView {
  name: string;
  valueText?: string;
  kind: BadgeKind;
  undispellable: boolean;
  duration: BuffDuration;
  /** 턴제면 남은 턴 */
  turns?: number;
  /** 스택형이면 남은 횟수와 기준 (hit = 피격, strike = 타격) */
  countLeft?: number;
  countBasis?: "hit" | "strike";
  /** 중첩 수 (2 이상일 때 ×N) */
  stacks?: number;
  /** 규칙에 안 맞는 조합(해제가능인데 상시 등) = 엔진·DB 확인 필요 */
  check?: boolean;
}

export function buffClassLabel(b: Pick<BuffBadgeView, "undispellable" | "duration" | "countBasis">): string {
  const d =
    b.duration === "turn" ? "턴제" : b.duration === "permanent" ? "상시" : b.countBasis === "strike" ? "스택형(타격 횟수)" : "스택형(피격 횟수)";
  return `${b.undispellable ? "해제불가" : "해제가능"} · ${d}`;
}

type Fifo = UnitMiniSnapshot["fifoBadges"][number];
type Perm = NonNullable<UnitMiniSnapshot["permanentBadges"]>[number];

export function classifyFifoBadge(b: Fifo): BuffBadgeView {
  const duration: BuffDuration = b.duration ?? (b.turns >= NO_TURN_LIMIT ? "permanent" : "turn");
  const undispellable = Boolean(b.undispellable);
  return {
    name: b.label,
    valueText: b.valueText,
    kind: b.kind as BadgeKind,
    undispellable,
    duration,
    ...(duration === "turn" ? { turns: b.turns } : {}),
    ...(duration === "stack" ? { countLeft: b.countLeft, countBasis: b.countBasis } : {}),
    ...(b.stacks > 1 ? { stacks: b.stacks } : {}),
    ...(duration === "permanent" && !undispellable ? { check: true } : {}),
  };
}

/** 패시브·장신구 [상시] 효과: 해제불가 상시. 이름 끝 '(N중첩)' 은 ×N */
export function classifyPermanentBadge(b: Perm): BuffBadgeView {
  const m = b.label.match(/^(.*?)\s*\((\d+)중첩\)\s*$/);
  return {
    name: m ? m[1] : b.label,
    valueText: b.valueText,
    kind: b.kind,
    undispellable: true,
    duration: "permanent",
    ...(m && Number(m[2]) > 1 ? { stacks: Number(m[2]) } : {}),
  };
}

/** 영웅 한 명의 버프 배지: [상시·스택형 칸, 턴제 칸(걸린 순)] (진형·펫 fieldBadges 는 여기 안 넣음) */
export function unitBuffBadges(u: UnitMiniSnapshot): { lasting: BuffBadgeView[]; timed: BuffBadgeView[] } {
  const lasting: BuffBadgeView[] = [];
  const timed: BuffBadgeView[] = [];
  // 피해 무효화 = 해제불가 스택형(피격 횟수)
  if (u.nullifyHits > 0)
    lasting.push({ name: "피해 무효화", kind: "buff", undispellable: true, duration: "stack", countLeft: u.nullifyHits, countBasis: "hit" });
  for (const p of u.permanentBadges ?? []) lasting.push(classifyPermanentBadge(p));
  for (const f of u.fifoBadges) {
    const v = classifyFifoBadge(f);
    (v.duration === "turn" ? timed : lasting).push(v);
  }
  return { lasting, timed };
}
