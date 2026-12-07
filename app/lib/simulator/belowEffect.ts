/**
 * '~시 아래 효과 부여' 묶음 판정 (사용자 규칙 2026-12-05: '아래 효과 부여' 는 별개 enqueue)
 *
 * op 가 '아래 효과' 머리줄 밑의 효과인지: 원문에서 '아래 효과' 가 든 줄에 그 op 의 조건 글이 있고,
 * op 자기 글(coeffOrValue)에는 그 조건이 없을 때. '디버프 해제 시, 보호막' 처럼 한 줄에 조건이 붙은 줄은 아니다.
 * '대상이 만능형일 경우·편성 시·탑에서' 같은 상시 조건 머리줄은 사건이 아니므로 발동형(condition·횟수) op 만 본다.
 */
import type { EditableMicroOp } from "./simTypes";

const EVENT_TRIGGERS = /^(condition|on_|ally_)/;

export function belowEffectLines(raw: string | null | undefined): string[] {
  return String(raw || "")
    .split("\n")
    .filter((l) => /아래\s*효과(?:를)?\s*(?:부여|적용)/.test(l) && !/지정된\s*횟수만큼/.test(l))
    .map((l) => l.replace(/^[-*\s]+/, "").trim());
}

export function isBelowEffectOp(
  rawOrLines: string | string[] | null | undefined,
  op: Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType"> & { payload?: EditableMicroOp["payload"] }
): boolean {
  if (!EVENT_TRIGGERS.test(String(op.triggerType || "")) || op.triggerType === "on_battle_start") return false;
  // op 칸만 본다 (C 5단계 마무리, 0062 payload.belowEffect). 원문 머리줄 판정(belowEffectLines)은 SQL 만들 때만 씀
  void rawOrLines;
  return Boolean(op.payload?.belowEffect);
}

/** 원문 머리줄 판정 (분해기가 op 를 만들 때만, 엔진은 payload.belowEffect) */
export function isBelowEffectOpText(
  rawOrLines: string | string[] | null | undefined,
  op: Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType"> & { payload?: EditableMicroOp["payload"] }
): boolean {
  if (!EVENT_TRIGGERS.test(String(op.triggerType || "")) || op.triggerType === "on_battle_start") return false;
  const lines = Array.isArray(rawOrLines) ? rawOrLines : belowEffectLines(rawOrLines);
  if (lines.length === 0) return false;
  const conds = String(op.condition || "")
    .split("·")
    .map((x) => x.trim())
    .filter((x) => x && x !== "즉시");
  const own = String(op.coeffOrValue || "");
  // 자기 줄에 발동 조건이 따로 있으면('디버프 해제 시, …') 그 줄의 '~시 ~' 이지 머리줄 밑 효과가 아니다 (윤건 '편성 시 아래 효과' 밑 줄)
  if (/(시|경우)\s*,?\s/.test(own)) return false;
  return conds.some((c) => !own.includes(c) && lines.some((l) => l.includes(c) && /(시|경우)\s*,?\s*아래/.test(l.slice(l.indexOf(c)))));
}
