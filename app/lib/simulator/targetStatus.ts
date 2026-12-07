/**
 * '대상이 [X] 상태일 경우 / [X] 보유 시 / [표식: X] N중첩 이상일 경우' 판정 (원문 조건 줄 공용)
 * 효과 이름은 엔진 mod 의 label 로 찾는다. 표식은 '표식: 이름' 과 중첩 수(stacks)를 본다.
 */
import type { UnitState } from "./simTypes";

export interface StatusReq {
  name: string;
  minStacks?: number;
}

const norm = (s: string) => s.replace(/^표식\s*:\s*/, "").replace(/\s+/g, " ").trim();

/** '화상' 상태: 이름이 아니라 burn·flame 스탯으로도 본다 (화상 계열 효과 이름이 여러 가지라서) */
export function hasBurnStatus(u: UnitState): boolean {
  return u.fifoMods.some((m) => m.stat === "burn" || m.stat === "flame" || m.label.includes("화상"));
}

export function unitHasStatus(u: UnitState, name: string, minStacks = 1): boolean {
  if (name === "화상") return hasBurnStatus(u);
  const n = norm(name);
  const hit = (label: string) => {
    const l = norm(label);
    return l === n || l.includes(n);
  };
  const fifo = u.fifoMods.filter((m) => hit(m.label));
  if (fifo.some((m) => (m.stacks ?? 1) >= minStacks)) return true;
  if (minStacks <= 1 && u.permanentMods.some((m) => hit(m.label))) return true;
  return false;
}

/** 원문 한 줄에서 대상 상태 조건을 읽는다 (없으면 null) */
export function parseTargetStatusReq(ln: string): (StatusReq & { text: string }) | null {
  const m = ln.match(/대상이\s*\[([^\]]+)\]\s*(?:(\d+)\s*중첩\s*이상일\s*경우|상태일\s*경우|보유\s*시)\s*,?/);
  if (!m) {
    // '독 축적 4중첩 이상 보유 중이면 회복 불가' (시노부 각성기)
    const s = ln.match(/^(?:-\s*)?([^\d,\[\]]+?)\s*(\d+)\s*중첩\s*이상\s*보유\s*중이면\s*/);
    return s ? { name: s[1].trim(), minStacks: Number(s[2]), text: s[0] } : null;
  }
  return { name: m[1].trim(), minStacks: m[2] ? Number(m[2]) : 1, text: m[0] };
}

/**
 * 대상이 보유한 버프(디버프) 개수 ('보유하고 있는 버프 1개당', 탄지로·세인).
 * 턴제 효과 = 걸린 인스턴스 수, [상시] 효과도 셈 (사용자 확인 2026-12-06) = 같은 이름은 1개
 */
export function countTargetStatuses(u: UnitState, kind: "buff" | "debuff"): number {
  const fifo = u.fifoMods.filter((m) =>
    kind === "debuff" ? m.kind === "debuff" || m.kind === "dot" || m.kind === "cc" : m.kind === "buff" || m.kind === "hot" || m.kind === "shield"
  ).length;
  // 펫·진형 보너스는 효과 아이콘이 아니라 제외
  const perm = new Set(u.permanentMods.filter((m) => m.kind === kind && !/^(pet_|formation_)/.test(m.key)).map((m) => m.label)).size;
  // 피해 무효화는 칸(nullifyHitsRemaining)으로만 들고 있어 따로 1개 (봉월문 등, 사용자 2026-12-06)
  const nullify = kind === "buff" && u.nullifyHitsRemaining > 0 && !u.fifoMods.some((m) => /무효화/.test(m.label)) ? 1 : 0;
  return fifo + perm + nullify;
}
