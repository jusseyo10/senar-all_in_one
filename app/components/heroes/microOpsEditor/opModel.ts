/**
 * Micro-Ops 편집기(원문 대조형) 공용 모델
 * - 발동 칸(triggerType + triggerParam) 읽기·쓰기
 * - op 한 줄 요약 글 (14절 새 분해기 보기와 같은 표현)
 */
import { formatPayloadSummary, OP_KIND_META } from "@/lib/simulator/microOpsV2";
import { WATCH_LABEL } from "@/lib/simulator/opWatch";
import type { EditableMicroOp, MicroOpPayload, MicroOpTriggerType, MicroOpVariant } from "@/lib/simulator/simTypes";

/* ---------------- 발동 칸 ---------------- */

/** triggerParam = 'code:N · callSkill:이름 · separateCast · or_skill:M · hp<=N% · 6초월부터 라운드당 2회 · (모르는 조각)' */
export interface TriggerParts {
  code: string;
  codeCount?: number;
  hpPct?: number;
  callSkill?: string;
  separateCast: boolean;
  orSkill?: number;
  roundUp?: { tr: number; n: number };
  /** on_stack_reached 의 고유 효과 이름 (stack:귀면) */
  stack?: string;
  rest: string[];
}

export function parseTriggerParam(op: Pick<EditableMicroOp, "triggerType" | "triggerParam">): TriggerParts {
  const out: TriggerParts = { code: "", separateCast: false, rest: [] };
  // 칸 구분은 띄어 쓴 " · " (스킬 이름 '청천벽력·진(眞)' 의 · 는 나누지 않음)
  const parts = String(op.triggerParam || "")
    .split(/\s+·\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  parts.forEach((p, i) => {
    let m: RegExpMatchArray | null;
    if (i === 0 && op.triggerType === "condition" && (m = p.match(/^([a-z_]+)(?::(\d+))?$/)) && m[1] !== "separateCast") {
      out.code = m[1];
      if (m[2]) out.codeCount = Number(m[2]);
    } else if ((m = p.match(/^hp<=(\d+(?:\.\d+)?)%?$/))) out.hpPct = Number(m[1]);
    else if (p.startsWith("callSkill:")) out.callSkill = p.slice("callSkill:".length).trim();
    else if (p === "separateCast") out.separateCast = true;
    else if (p.startsWith("stack:")) out.stack = p.slice("stack:".length).trim();
    else if ((m = p.match(/^or_skill:(\d+)$/))) out.orSkill = Number(m[1]);
    else if ((m = p.match(/^(\d+)초월부터\s*라운드당\s*(\d+)회$/))) out.roundUp = { tr: Number(m[1]), n: Number(m[2]) };
    else out.rest.push(p);
  });
  return out;
}

export function serializeTriggerParam(t: TriggerParts): string | undefined {
  const parts: string[] = [];
  if (t.code) parts.push(t.codeCount != null ? `${t.code}:${t.codeCount}` : t.code);
  if (t.stack) parts.push(`stack:${t.stack}`);
  if (t.hpPct != null) parts.push(`hp<=${t.hpPct}%`);
  if (t.callSkill != null) parts.push(`callSkill:${t.callSkill}`);
  if (t.separateCast) parts.push("separateCast");
  if (t.orSkill) parts.push(`or_skill:${t.orSkill}`);
  if (t.roundUp) parts.push(`${t.roundUp.tr}초월부터 라운드당 ${t.roundUp.n}회`);
  parts.push(...t.rest);
  return parts.length ? parts.join(" · ") : undefined;
}

/** 발동 선택 목록: 'type:X' = triggerType, 'code:X' = triggerType condition + 감시 코드 */
export const TRIGGER_CHOICES: Array<{ value: string; label: string; group: string }> = [
  { value: "type:immediate", label: "즉시 (스킬 사용 시)", group: "스킬 사용" },
  { value: "type:on_hit", label: "적중 시", group: "스킬 사용" },
  { value: "type:on_crit", label: "치명타 시", group: "스킬 사용" },
  { value: "type:on_kill", label: "적 처치 시", group: "스킬 사용" },
  { value: "type:always", label: "상시", group: "상시·전투" },
  { value: "type:on_battle_start", label: "전투 시작 시", group: "상시·전투" },
  { value: "type:on_attack_count", label: "자신의 모든 공격 N회", group: "자신 횟수" },
  { value: "type:on_basic_count", label: "자신의 기본 공격 N회 (혹은 스킬 M회)", group: "자신 횟수" },
  { value: "type:on_skill_count", label: "자신의 스킬 N회", group: "자신 횟수" },
  { value: "type:on_hit_received_count", label: "자신이 N회 적중당할 시", group: "자신 횟수" },
  { value: "code:on_block_count", label: "자신이 막기 성공 N회 시", group: "자신 횟수" },
  { value: "type:on_hp_below", label: "자신의 생명력 N% 이하", group: "자신 상태" },
  { value: "type:on_death", label: "자신 사망 시", group: "자신 상태" },
  { value: "code:on_stack_reached", label: "자신의 고유 효과 N중첩 보유 시", group: "자신 상태" },
  { value: "type:on_stack_reached", label: "중첩 N 도달 시 (예전 칸)", group: "자신 상태" },
  { value: "code:on_self_cc", label: "자신이 행동 제어에 걸릴 시", group: "자신 상태" },
  { value: "code:on_dispel", label: "디버프 해제 시", group: "자신 상태" },
  { value: "code:on_authority", label: "권능 발동 시", group: "생존 효과" },
  { value: "code:on_revive", label: "부활 시", group: "생존 효과" },
  { value: "code:on_immortal", label: "불사 발동 시", group: "생존 효과" },
  { value: "code:on_indomitable", label: "불굴 발동 시", group: "생존 효과" },
  { value: "code:on_enemy_death", label: "적군 N명 사망 시", group: "다른 유닛" },
  { value: "code:on_ally_death", label: "아군 사망 시", group: "다른 유닛" },
  { value: "code:on_any_death", label: "아군·적군 사망 시", group: "다른 유닛" },
  { value: "code:ally_skill_count", label: "아군 스킬 N회 발동 시", group: "다른 유닛" },
  { value: "code:ally_hit_received_count", label: "아군이 적의 공격에 N회 적중 시", group: "다른 유닛" },
  { value: "code:on_counter", label: "반격 발동 시", group: "반격·협공" },
  { value: "code:on_coop", label: "협공 발동 시", group: "반격·협공" },
  { value: "code:", label: "조건 글로 판단 (코드 없음)", group: "기타" },
];

/** N(횟수) 칸이 필요한 발동 */
const COUNT_TYPES = new Set(["on_attack_count", "on_basic_count", "on_skill_count", "on_hit_received_count", "on_stack_reached"]);
const COUNT_CODES = new Set(["on_stack_reached", "on_block_count", "ally_skill_count", "ally_hit_received_count", "on_enemy_death", "on_ally_death", "on_any_death"]);

export function triggerChoiceOf(op: Pick<EditableMicroOp, "triggerType" | "triggerParam">): string {
  if (op.triggerType === "condition") {
    const c = parseTriggerParam(op).code;
    return `code:${c}`;
  }
  return `type:${op.triggerType || "immediate"}`;
}
export function needsCount(op: Pick<EditableMicroOp, "triggerType" | "triggerParam">): boolean {
  if (op.triggerType === "condition") return COUNT_CODES.has(parseTriggerParam(op).code);
  return COUNT_TYPES.has(String(op.triggerType));
}
/** 발동 N: condition 이면 code:N 이 먼저, 없으면 triggerCount */
export function triggerN(op: Pick<EditableMicroOp, "triggerType" | "triggerParam" | "triggerCount">): number {
  if (op.triggerType === "condition") return parseTriggerParam(op).codeCount ?? op.triggerCount ?? 1;
  return op.triggerCount ?? 1;
}

/** 발동 선택을 바꿨을 때의 op 칸 */
export function applyTriggerChoice(
  op: Pick<EditableMicroOp, "triggerType" | "triggerParam" | "triggerCount">,
  choice: string
): Pick<EditableMicroOp, "triggerType" | "triggerParam" | "triggerCount"> {
  const t = parseTriggerParam(op);
  const n = triggerN(op);
  if (choice.startsWith("code:")) {
    t.code = choice.slice(5);
    t.codeCount = COUNT_CODES.has(t.code) ? n : undefined;
    return { triggerType: "condition", triggerParam: serializeTriggerParam(t), triggerCount: COUNT_CODES.has(t.code) ? n : op.triggerCount };
  }
  const type = choice.slice(5) as MicroOpTriggerType;
  t.code = "";
  t.codeCount = undefined;
  if (type === "on_hp_below" && t.hpPct == null) t.hpPct = 50;
  if (type !== "on_hp_below") t.hpPct = undefined;
  if (type !== "on_basic_count") t.orSkill = undefined;
  return { triggerType: type, triggerParam: serializeTriggerParam(t), triggerCount: op.triggerCount };
}

/* ---------------- 요약 글 ---------------- */

const SEL_KO: Record<string, string> = {
  all: "모두",
  single: "1명",
  self: "자신",
  n_random: "N명 무작위",
  back_priority: "N명 (후열 우선)",
  front_priority: "N명 (전열 우선)",
  highest_atk: "공격력 높은 N명",
  lowest_atk: "공격력 낮은 N명",
  highest_def: "방어력 높은 N명",
  lowest_def: "방어력 낮은 N명",
  highest_max_hp: "최대 생명력 높은 N명",
  lowest_max_hp: "최대 생명력 낮은 N명",
  highest_hp: "현재 생명력 높은 N명",
  lowest_hp: "생명력 낮은 N명",
  back_row: "후열",
  front_row: "전열",
  dead_ally: "사망한 아군",
  most_buffs: "버프 많은 순 N명",
  most_debuffs: "디버프 많은 순 N명",
  attacker: "공격자",
};

export const CODE_LABEL: Record<string, string> = {
  ...WATCH_LABEL,
  on_counter: "반격 발동 시",
  on_coop: "협공 발동 시",
  on_enemy_death: "적군 N명 사망 시",
  on_ally_death: "아군 N명 사망 시",
  on_any_death: "아군·적군 N명 사망 시",
};
const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  TRIGGER_CHOICES.filter((c) => c.value.startsWith("type:")).map((c) => [c.value.slice(5), c.label])
);

export function trigText(op: EditableMicroOp): string {
  const t = parseTriggerParam(op);
  const n = String(triggerN(op));
  let s: string;
  if (op.triggerType === "condition") s = t.code ? (CODE_LABEL[t.code] || t.code).replace("N", n) : op.condition || "조건";
  else if (op.triggerType === "on_hp_below") s = `생명력 ${t.hpPct ?? 50}% 이하`;
  else s = (TYPE_LABEL[op.triggerType || "immediate"] || op.triggerType || "-").replace(" (스킬 사용 시)", "").replace(" (혹은 스킬 M회)", "").replace("N", n);
  if (t.stack) s = s.replace("고유 효과", `[${t.stack}]`);
  if (t.orSkill) s += ` 혹은 스킬 ${t.orSkill}회`;
  const rts = op.payload?.requireTargetStatus && op.payload?.valueUnit !== "count" ? `대상 [${op.payload.requireTargetStatus}]` : "";
  const lim = [
    rts,
    op.maxPerBattle ? `전투당 ${op.maxPerBattle}회` : "",
    op.maxPerRound ? `라운드당 ${op.maxPerRound}회` : "",
    t.roundUp ? `${t.roundUp.tr}초월부터 라운드당 ${t.roundUp.n}회` : "",
  ].filter(Boolean);
  return lim.length ? `${s} · ${lim.join(" · ")}` : s;
}

export function targetText(op: Pick<EditableMicroOp, "targetSide" | "targetSelector" | "targetCount" | "targetFilter">): string {
  if (op.targetSelector === "self" || op.targetSide === "self") return "자신";
  const side = op.targetSide === "enemy" ? "적군" : "아군";
  const sel = (SEL_KO[op.targetSelector || ""] || op.targetSelector || "").replace("N", String(op.targetCount ?? ""));
  // 대상 필터 글이 고르는 법 이름과 같은 말이면 한 번만 (선란 귀면: back_priority + 필터 '후열 우선' → '(후열 우선) (후열 우선)' 이던 것)
  const filt = String(op.targetFilter || "").trim();
  const dup = !filt || sel.replace(/\s+/g, "").includes(filt.replace(/[()\s]/g, ""));
  return `${side} ${sel}${dup ? "" : ` (${filt})`}`;
}

export function isCallSkill(op: EditableMicroOp): boolean {
  return op.payload?.effectName === "callSkill" || /callSkill:/.test(op.triggerParam || "");
}

/** 지금 그리는 스킬의 주 피해 타수 (조건부 계수 추가 표시용, 스킬 편집 화면이 그리기 전에 정함) */
let mainHitsNow: number | undefined;
export function setMainHitsForDisplay(ops: EditableMicroOp[] | undefined): void {
  const dm = (ops ?? []).filter((o) => o.opKind === "damage" && o.targetSide === "enemy");
  mainHitsNow = dm.length ? Math.max(...dm.map((o) => o.payload?.hits ?? 1)) : undefined;
}

export function valueText(op: EditableMicroOp, p: MicroOpPayload = op.payload || {}): string {
  if (isCallSkill(op)) {
    const t = parseTriggerParam(op);
    const nm = t.callSkill === "self" ? "이 스킬" : t.callSkill ? `[${t.callSkill}]` : "스킬";
    return [`${nm} 실행`, p.value ? `위력 ${p.value}%` : "", p.amount ? `최대 ${p.amount}회` : "", t.separateCast ? "별개 취급" : ""].filter(Boolean).join(" · ");
  }
  if (p.durationType === "count" && p.onExpireOps?.length) return `피격 ${p.durationValue}회 뒤 터짐`;
  if (p.requireTargetStatus && p.valueUnit === "count") return `[${p.requireTargetStatus}] 남은 횟수 −${p.amount}`;
  const { requireTargetStatus: _r, srcLine: _s, ...rest } = p as MicroOpPayload & { srcLine?: string };
  void _r;
  void _s;
  let v = formatPayloadSummary(op.opKind, rest);
  // 조건부 추가 피해 = 타격을 새로 만들지 않고 주 피해 타격의 계수에 더함 (엔진 bonusDamage). '× 1타' 로 보이면 추가타로 오해 (사용자 2026-12-06)
  if (op.opKind === "conditional_bonus_damage") {
    const every = /각\s*공격\s*마다|약점\s*공격\s*(?:피해\s*)?발생\s*시/.test(String(op.coeffOrValue || ""));
    const txt = String(op.coeffOrValue || "");
    const per = txt.match(/보유하고\s*있는\s*(디버프|버프)\s*1개당/);
    const perCap = txt.match(/\[최대\s*(\d+)개\]/)?.[1];
    const perStack = txt.match(/\[([^\]]+)\]\s*(\d+)중첩당/);
    const mult = per ? ` × 대상 ${per[1]} 수${perCap ? `(최대 ${perCap})` : ""}` : perStack ? ` × [${perStack[1]}] ${perStack[2]}중첩당` : "";
    // 주 피해가 1타면 그냥 '+ 계수', 여러 타면 '각 타격에 +' / '첫 타격에만 +' (사용자 2026-12-06)
    const hits = mainHitsNow ?? 0;
    const head = every ? (hits === 1 ? "+" : "각 타격에 +") : hits === 1 ? "+" : hits > 1 ? "마지막 타격에만 +" : "+";
    v = `${head} ${v.replace(/\s*×\s*\d+타$/, "")}${mult}${!every && hits === 0 ? " (스킬당 1번)" : ""}`;
  }
  // 대상 현재 생명력 비례 피해량 증가 (피해 op 칸)
  if (op.opKind === "skill_transform") {
    const dur = p.durationType === "turn" && p.durationValue ? `${p.durationValue}턴` : "[상시]";
    const to = p.transformTo?.length ? p.transformTo.join(" · ") : p.transformMode === "변신" ? "'변신 중' 기본 공격·스킬" : p.transformMode === "분신" ? "기본 공격(분신)·환.스킬" : "";
    v = `${p.effectName || "버프"} ${dur} 동안 → ${to}${p.ccImmune ? " · 행동 제어 면역" : ""}`;
  }
  if (p.burstNullify || p.burstDispel) v += ` · 모이면 소모 → ${[p.burstNullify ? `무효화 ${p.burstNullify}회` : "", p.burstDispel ? `디버프 해제 ${p.burstDispel}개` : ""].filter(Boolean).join(" · ")}`;
  if (p.gainOnEnemyDeath) v += ` · 적군 사망 시 피격 횟수 +${p.gainOnEnemyDeath}`;
  if (op.opKind === "damage" && p.hpRatioUpMaxPct) v += ` · 대상 현재 HP 비례 최대 +${p.hpRatioUpMaxPct}%${p.hpRatioUpReq ? ` ([${p.hpRatioUpReq}] 보유 시)` : ""}`;
  // 횟수 단위(피해 무효화 [피격 N회] 증가 등)는 % 가 아니라 회 (윤건: 1%/2% 로 보이던 것)
  if (p.valueUnit === "count" && p.value != null && !p.requireTargetStatus) {
    const max = p.maxStacks ?? Number(String(op.coeffOrValue || "").match(/최대\s*(\d+)\s*회/)?.[1] ?? 0);
    v = `${/무효화/.test(String(p.effectName || op.name || "")) ? "피격 " : ""}${p.value}회${/증가/.test(String(op.coeffOrValue || "")) ? " 증가" : ""}${max ? ` (최대 ${max}회)` : ""}`;
  }
  // 수치 칸이 비는 자원형(각성 게이지 강탈·감소 등: amount 만 있음)
  if (!String(v || "").trim() && p.amount != null) v = /게이지/.test(String(p.effectName || op.name || "")) ? `게이지 ${p.amount}` : String(p.amount);
  if (p.stacksPerApply && p.stacksPerApply > 1) v += ` · ${p.stacksPerApply}중첩씩`;
  if (p.applyTimes && p.applyTimes > 1) v += ` · ${p.applyTimes}회 부여`;
  if (p.unremovable) v += " · 해제 불가";
  return v;
}

const SURE_KINDS = new Set(["damage", "conditional_bonus_damage", "execute"]);
export function chanceText(op: EditableMicroOp): string {
  if (SURE_KINDS.has(op.opKind) && (op.chancePct ?? 100) >= 100) return "확정";
  return op.chancePct != null ? `${op.chancePct}%` : "-";
}

export function kindLabel(kind: string): string {
  return OP_KIND_META[kind as keyof typeof OP_KIND_META]?.label || kind;
}

export const cleanName = (x?: string) => String(x || "").replace(/^-/, "").trim();
export const fixLine = (x?: string) => String(x || "").replace(/\s+/g, "");

/** 초월 분기 한 줄: 바뀐 것만 */
export function variantText(op: EditableMicroOp, vr: MicroOpVariant): string {
  const merged = { ...op, ...vr, opKind: op.opKind, ...(op.opKind === "conditional_bonus_damage" ? { coeffOrValue: op.coeffOrValue } : {}) } as EditableMicroOp;
  const parts: string[] = [];
  const tChanged =
    (vr.targetSelector && vr.targetSelector !== op.targetSelector) ||
    (vr.targetSide && vr.targetSide !== op.targetSide) ||
    (vr.targetCount != null && vr.targetCount !== op.targetCount) ||
    (vr.targetFilter && vr.targetFilter !== op.targetFilter);
  if (tChanged) parts.push(`대상 ${targetText(merged)}`);
  const v = valueText(merged, vr.payload || {});
  if (!tChanged || v !== valueText(op)) parts.push(v);
  if (vr.chancePct != null && vr.chancePct !== op.chancePct) parts.push(`확률 ${vr.chancePct}%`);
  if (trigText(merged) !== trigText(op)) parts.push(`발동 ${trigText(merged)}`);
  return parts.join(" · ");
}

/** 변형(초월 분기)에 담기는 칸 */
export const VARIANT_KEYS = [
  "name",
  "target",
  "chancePct",
  "condition",
  "coeffOrValue",
  "targetSide",
  "targetSelector",
  "targetCount",
  "targetFilter",
  "triggerType",
  "triggerCount",
  "triggerParam",
  "maxPerBattle",
  "payload",
] as const;

export function variantFromOp(op: EditableMicroOp, minTranscendence: MicroOpVariant["minTranscendence"]): MicroOpVariant {
  const v: Record<string, unknown> = { minTranscendence };
  for (const k of VARIANT_KEYS) if (op[k] !== undefined) v[k] = k === "payload" ? JSON.parse(JSON.stringify(op.payload)) : op[k];
  return v as unknown as MicroOpVariant;
}

/** 편집기가 알고 있는 payload 칸 (나머지는 '그 밖의 칸'으로 그대로 보여 줌) */
export const KNOWN_PAYLOAD_KEYS = new Set([
  "damageKind",
  "scalings",
  "hits",
  "ignoreDefensePct",
  "piercing",
  "critRateBonusPct",
  "critDmgBonusPct",
  "hpRatioUpMaxPct",
  "burstNullify",
  "transformMode",
  "transformTo",
  "ccImmune",
  "burstDispel",
  "gainOnEnemyDeath",
  "hpRatioUpReq",
  "weakRateBonusPct",
  "ignoreMiss",
  "perHitOps",
  "onExpireOps",
  "reviveState",
  "executeAtkCapPct",
  "effectName",
  "value",
  "valueUnit",
  "durationType",
  "durationValue",
  "unremovable",
  "applyTimes",
  "maxStacks",
  "stacksPerApply",
  "stackRefreshMode",
  "requireTargetStatus",
  "basis",
  "amount",
  "srcLine",
]);

let seq = 0;
export const newId = (base: string) => `${base}_e${Date.now().toString(36)}${(seq++).toString(36)}`;
