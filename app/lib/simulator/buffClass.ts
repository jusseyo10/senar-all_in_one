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
  /** 중첩형(최대 중첩 2 이상) */
  stackable?: boolean;
  /** 효과를 건 영웅 이름 (설명 창이 그 영웅 스킬의 수치를 찾음) */
  sourceName?: string;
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
    ...(b.stackable ? { stackable: true } : {}),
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
export function unitBuffBadges(
  u: UnitMiniSnapshot,
  all: UnitMiniSnapshot[] = [],
): { lasting: BuffBadgeView[]; timed: BuffBadgeView[] } {
  const nameOf = new Map(all.map((x) => [x.unitId, x.name]));
  // 상시 효과는 이름 앞에 건 영웅 이름이 붙어 있으면 그 영웅, 아니면 자기 자신
  const names = [...new Set(all.map((x) => x.name))].sort((a, b) => b.length - a.length);
  const permSource = (label: string) => names.find((n) => label.startsWith(`${n} `)) ?? u.name;
  const lasting: BuffBadgeView[] = [];
  const timed: BuffBadgeView[] = [];
  // 피해 무효화 = 해제불가 스택형(피격 횟수)
  if (u.nullifyHits > 0)
    lasting.push({ name: "피해 무효화", kind: "buff", undispellable: true, duration: "stack", countLeft: u.nullifyHits, countBasis: "hit" });
  for (const p of u.permanentBadges ?? []) lasting.push({ ...classifyPermanentBadge(p), sourceName: permSource(p.label) });
  for (const f of u.fifoBadges) {
    const v = { ...classifyFifoBadge(f), sourceName: (f.sourceUnitId && nameOf.get(f.sourceUnitId)) || undefined };
    (v.duration === "turn" ? timed : lasting).push(v);
  }
  return { lasting, timed };
}

/**
 * 화면용 줄임말 (사용자 2026-12-08: 나중에 아이콘으로 바꿀 때까지). 예) 치명타 확률 증가 → 치확증, 막기 확률 감소 → 막확감.
 * 스탯 말만 줄이고 고유명사(영웅 이름·보호막 이름·우위·표식 등)는 그대로. 툴팁에는 원래 이름.
 */
const ABBREV: Array<[RegExp, string]> = [
  [/최대 생명력 비례 /g, "HP비례 "],
  [/공격력 비례 /g, "공비례 "],
  [/방어력 비례 /g, "방비례 "],
  [/치명타 확률/g, "치확"],
  [/치명타 피해/g, "치피"],
  [/약점 공격 확률/g, "약확"],
  [/약점 공격 피해량/g, "약피"],
  [/막기 확률/g, "막확"],
  [/효과 적중/g, "효적"],
  [/효과 저항/g, "효저"],
  [/효과 적용 확률/g, "감확"],
  [/빗나감 확률/g, "빗확"],
  [/반격 확률/g, "반확"],
  [/협공 확률/g, "협확"],
  [/엄호 확률/g, "엄확"],
  [/물리 공격력/g, "물공"],
  [/마법 공격력/g, "마공"],
  [/모든 공격력/g, "모공"],
  [/방어 무시 효율/g, "방무효율"],
  [/방어 무시/g, "방무"],
  [/물리 피해량/g, "물피"],
  [/마법 피해량/g, "마피"],
  [/모든 피해량/g, "모피"],
  [/행동 제어 면역/g, "CC면"],
  [/쿨타임 증가 면역/g, "쿨증면"],
  [/받는 회복량/g, "받회"],
  [/받는 보호막량?/g, "받보"],
  [/물리 취약/g, "물취"],
  [/마법 취약/g, "마취"],
  [/공격력/g, "공"],
  [/방어력/g, "방"],
  [/(^|\s)피해량/g, "$1피"],
  [/ 증가/g, "증"],
  [/ 감소/g, "감"],
];

export function abbrevBuffName(name: string): string {
  let s = name;
  for (const [re, to] of ABBREV) s = s.replace(re, to);
  return s;
}

/**
 * 배지 글씨: 이름 괄호 안에 같은 % 가 이미 있으면 뒤 수치를 붙이지 않고 괄호 안 수치를 부호 있는 값으로 바꿈
 * (사용자 2026-12-09: '위태로운 공존 (받회감 -52%) -52%' → '위태로운 공존 (받회감 -52%)', '방비례 막확증 (33%) +33%' → '방비례 막확증 (+33%)')
 */
export function buffBadgeText(name: string, valueText?: string, abbreviate = true): string {
  const label = abbreviate ? abbrevBuffName(name) : name;
  const v = (valueText ?? "").trim();
  if (!v) return label;
  const num = v.match(/(\d+(?:\.\d+)?)\s*%/)?.[1];
  const paren = label.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
  if (num && paren) {
    const re = new RegExp(`(?<![\\d.])[-+]?\\s*${num.replace(".", "\\.")}\\s*%`);
    if (re.test(paren[2])) return `${paren[1]} (${paren[2].replace(re, v)})`;
  }
  return `${label} ${v}`;
}

/** 버프 칸 나누기 (사용자 2026-12-08): 해제가능(위) / 해제불가(아래: 스택형 · 턴제 · 상시) */
export function splitByDispel(list: BuffBadgeView[]): {
  dispellable: BuffBadgeView[];
  lockedStack: BuffBadgeView[];
  lockedTurn: BuffBadgeView[];
  lockedPerm: BuffBadgeView[];
} {
  const out = { dispellable: [] as BuffBadgeView[], lockedStack: [] as BuffBadgeView[], lockedTurn: [] as BuffBadgeView[], lockedPerm: [] as BuffBadgeView[] };
  for (const b of list) {
    if (!b.undispellable) out.dispellable.push(b);
    // 스택형 = 횟수로 사라지는 것 + 턴 없이 ×N 으로 쌓이는 것(아일린 방감 등, 사용자 2026-12-08)
    else if (b.duration === "stack" || (b.duration === "permanent" && (b.stackable || b.stacks !== undefined))) out.lockedStack.push(b);
    else if (b.duration === "turn") out.lockedTurn.push(b);
    else out.lockedPerm.push(b);
  }
  return out;
}
