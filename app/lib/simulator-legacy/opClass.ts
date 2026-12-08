/**
 * op 종류(상태·자원·행동)와 종류별 기본 처리 자리 — 판정 순서 설계 docs/ENGINE_RESOLUTION_ORDER.md (사용자 2026-12-07).
 *
 * 한 턴 = 블록(선언 → 타격 → 사망 판정 → 생존 → 연속 발동 → 반응 → 적재 → 턴 종료)의 연속.
 * 블록마다 read(조건 확인: 앞 블록까지 쓴 카운터 기준) → write(이 블록의 카운터 증감 + 조건 충족 op 등록).
 *  - 상태(state)   : 영웅 상태를 바로 바꿈(버프·디버프·스택·무효화·보호막·회복·해제·부활 실행). 블록 안에서 바로 = 지금 행동 정산 ①②③ 자리
 *  - 자원(resource): 다음 행동에 쓰는 값(각성 게이지 증감·사망 −10%). 생긴 순간 적재(EQ)에 등록 → 등록 순서대로
 *  - 행동(action)  : 새 공격·스킬 실행(추가타·스킬 호출·반격·엄호·협공). 조건이 채워진 순간 적재에 등록
 * 영웅·op 이름이 아니라 op 종류로 정하고, 바꿀 땐 이 표를 고치거나 Dev-스킬 ops 탭 '발동 시점'(opTiming)으로 op 하나만 덮어쓴다.
 */
import type { EditableMicroOp, OpTiming } from "./simTypes";

export type OpClass = "state" | "resource" | "action";

export const OP_CLASS_LABEL: Record<OpClass, string> = {
  state: "상태 (블록 안에서 바로)",
  resource: "자원 (생긴 순간 적재)",
  action: "행동 (조건 충족 순간 적재)",
};

/** op 종류(opKind) → 종류. 표에 없으면 상태 */
export const OP_CLASS_BY_KIND: Record<string, OpClass> = {
  awakening_gauge: "resource",
  passive_trigger: "action",
  // 쿨타임 감소·초기화(cd_shift) = 상태 (사용자 2026-12-07 인게임: 여포 부활 시 쿨 초기화가 윤건 연속 발동보다 먼저)
};

/** 이름으로만 구분되는 손 op(custom/resource_stack '각성 게이지 증가 +N') 도 자원 */
export function opClassOf(op: Pick<EditableMicroOp, "opKind" | "name">): OpClass {
  const byKind = OP_CLASS_BY_KIND[op.opKind];
  if (byKind) return byKind;
  if (/각성\s*게이지/.test(op.name || "")) return "resource";
  return "state";
}

/** 종류별 기본 처리 자리 (null = 그 op 의 기존 규칙: 사건 순간·행동 정산 ①②③ 등) */
export const OP_CLASS_DEFAULT_TIMING: Record<OpClass, OpTiming | null> = {
  state: null,
  resource: "enqueue",
  action: "enqueue",
};

/** 전투 시스템이 만드는 자원 사건(op 가 아닌 것)도 같은 표로 */
export const SYSTEM_RESOURCE_EVENTS = {
  /** 사망 시 각성 게이지 −10% (양은 사망 순간 게이지 기준) */
  deathAwakeningLoss: "resource" as OpClass,
};
