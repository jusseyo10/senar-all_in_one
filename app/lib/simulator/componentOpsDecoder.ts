/**
 * 구성요소(components_json) 기반 Micro-Op 분해기 (v3).
 *
 * 예전 decodeSkillToMicroOps 는 원문 글자를 정규식으로 다시 읽어서
 *  - 머리 줄 조건("아군이 … 5회 적중당할 경우 아래 효과 부여")을 아래 줄에 못 붙이고
 *  - 패시브 피해 줄·한 줄의 여러 효과(회복 및 보호막)를 잃고
 *  - 수치 기준(방어력의 N%)을 공격력으로 바꾸는
 * 문제가 있었다. 여기서는 나무위키 파서가 이미 나눈 구성요소(대상·조건·피해 수치·확률·턴)를
 * 그대로 써서 구성요소 하나(효과가 여럿이면 효과마다)를 op 하나로 만든다.
 *
 * 조건 글은 TRIGGER_RULES 표로 트리거 칸에 옮긴다. 표에 없는 조건은 숨기지 않고 issues 로 돌려준다.
 * 엔진에 아직 없는 트리거(아군 피격 N회, 권능 발동 시 등)는 triggerType "condition" + triggerParam 코드로 남기고
 * issues 에 "엔진에 없는 트리거" 로 적는다.
 */
import { belowEffectLines, isBelowEffectOpText } from "./belowEffect";
import { macroGroupsByTarget } from "./microOpsV2";
import type {
  EditableMicroOp,
  MicroOpKind,
  MicroOpPayload,
  MicroOpScalingBasis,
  MicroOpTargetSelector,
  MicroOpTargetSide,
  MicroOpTriggerType,
  MicroOpVariant,
  MacroStartCondition,
} from "./simTypes";

export type DecodeIssueKind =
  | "unmapped_condition" // 조건 글을 트리거로 못 바꿈
  | "engine_missing_trigger" // 트리거는 알지만 엔진에 없음
  | "engine_missing_field" // 엔진에 칸이 없는 속성 (HP 비례 피해량 등)
  | "unmapped_upgrade" // 강화·초월 줄을 못 붙임
  | "no_effect" // 효과 이름을 못 찾음
  | "no_value"; // 수치를 못 찾음

export interface DecodeIssue {
  kind: DecodeIssueKind;
  text: string;
  note?: string;
}

export interface DecodeEffectDef {
  name: string;
  category: string;
  aliases?: string[];
}

export interface DecodeInput {
  skill: {
    id: string;
    slot: string;
    name: string;
    raw_excerpt: string | null;
    components_json: string | null;
  };
  attackType?: "physical" | "magic";
  effects: DecodeEffectDef[];
  /** 같은 형태의 다른 스킬 (스킬 변환 op 가 바뀌어 들어오는 스킬 이름을 찾음, 없으면 이름 칸 비움) */
  siblings?: Array<{ name: string; slot: string; kind?: string | null }>;
}

/** 원문 구성요소 한 줄과 그 줄이 만든(또는 바꾼) op (화면 표시용) */
export interface DecodeLine {
  section: "base" | "upgrade" | "transcendence";
  level: 0 | 2 | 6 | 12;
  header: string;
  conditions: string[];
  text: string;
  /** base: 새 op · add: 강화/초월로 더한 op · change: 값을 바꾼 op · skill: 스킬 칸(쿨타임) · call: 호출하는 스킬의 설명(스킬 호출 op 가 실행) · none: 못 붙임 */
  mode: "base" | "add" | "change" | "skill" | "call" | "none";
  opIds: string[];
}

export interface DecodeResult {
  ops: EditableMicroOp[];
  issues: DecodeIssue[];
  lines: DecodeLine[];
}

/* ---------------- 구성요소 원형 ---------------- */
interface RawParam {
  type?: string;
  value?: number | string;
  unit?: string;
}
interface RawComp {
  section?: string; // base | upgrade | transcendence
  section_level?: number | null;
  target_side?: string;
  target_selector_text?: string;
  conditions?: string[];
  parameters?: RawParam[];
  source_text?: string;
  execution_mode?: string;
  attack_type?: string;
  damage_spec?: {
    terms?: Array<{ stat?: string; percent?: number; flat?: number }>;
    hits?: number;
    traits?: string[];
    is_additional?: boolean;
  };
  status_effects?: string[];
}

/* ---------------- 부가효과 상세내용 ---------------- */
function parseDetailMap(raw: string): Map<string, { text: string; pct?: number }> {
  const out = new Map<string, { text: string; pct?: number }>();
  const parts = raw.split(/부가효과\s*상세내용|추가효과\s*상세내용/);
  if (parts.length < 2) return out;
  const lines = parts.slice(1).join("\n").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let cur = "";
  for (const ln of lines) {
    if (ln.startsWith("-")) {
      cur = ln.replace(/^-\s*/, "").trim();
      if (!out.has(cur)) out.set(cur, { text: "" });
      // '모든 공격력 감소 효과'·'레벨업 (중첩)' 같은 이름은 '효과'·'(중첩)' 을 뗀 이름으로도 찾게 같은 칸을 가리킴
      const short = cur.replace(/\s*\(중첩\)\s*$/, "").replace(/\s*효과$/, "").trim();
      if (short && short !== cur && !out.has(short)) out.set(short, out.get(cur)!);
      continue;
    }
    if (!cur) continue;
    const e = out.get(cur)!;
    e.text = e.text ? `${e.text} ${ln}` : ln;
    if (e.pct === undefined) {
      const m = ln.match(/(\d+(?:\.\d+)?)%/);
      if (m) e.pct = Number(m[1]);
    }
  }
  return out;
}

/** 대상 현재 생명력 비례 피해량 증가 (자신 생명력·잃은 생명력 비례는 제외) */
const HP_RATIO_UP_RE = /대상의\s*현재\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/;
/** 대상이 잃은 생명력 비례 피해량 증가 */
const MISSING_HP_UP_RE = /대상이\s*잃은\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/;

/* ---------------- 효과 이름 → op 종류 ---------------- */
const CC_NAMES = ["기절", "마비", "감전", "빙결", "빙극", "침묵", "수면", "깊은 수면", "석화", "실명", "진탕", "공포", "혼란", "도발"];
const DOT_NAMES = ["화상", "출혈", "중독", "극독", "즉사", "홍염", "용염"];

function opKindOfEffect(name: string, category: string): MicroOpKind {
  if (name === "버프 해제") return "buff_dispel";
  if (name === "디버프 해제") return "debuff_dispel";
  if (name === "턴제 버프 감소") return "turn_reduce";
  if (name === "턴제 디버프 증가" || name === "턴제 버프 증가") return "turn_extend";
  if (/쿨타임\s*(감소|초기화|증가)$/.test(name)) return "cd_shift";
  if (name === "회복" || name === "지속 회복" || name === "피해량 비례 회복" || name === "흡혈") return "heal";
  if (name === "보호막") return "shield";
  if (name === "부활") return "revive";
  if (name === "생명력 전환") return "hp_conversion";
  if (name === "생명력 교환") return "hp_swap";
  if (name === "처형") return "execute";
  if (CC_NAMES.includes(name)) return "status_cc";
  if (DOT_NAMES.includes(name)) return "status_dot";
  if (/^각성 게이지/.test(name)) return "awakening_gauge";
  if (category === "생존" || category === "행동 제어 면역" || category === "지속 피해 면역" || /면역$|무효화$/.test(name)) return "survival";
  if (category === "능력치 증가" || category === "능력치 감소" || category === "스탯 비례 버프") return "stat_mod";
  if (category === "영웅 고유 효과" || UNIQUE_NAME_RE.test(name)) return "resource_stack";
  return "custom";
}

/** 효과 사전에 '영웅 고유 효과'로 없는 고유 표식·중첩·자세 (전뢰의 표식·저격 자세·방어자세 N중첩·레벨 증가 등) */
const UNIQUE_NAME_RE = /표식|낙인|^\d+\s*레벨\s*증가|자세|^신체 강화|역경을 이겨낸 자|탑의 관용/;

/* ---------------- 대상 ---------------- */
interface Tgt {
  side: MicroOpTargetSide;
  selector: MicroOpTargetSelector;
  count: number;
  filter?: string;
}
function parseTarget(text: string, sideHint?: string): Tgt {
  const t = (text || "").replace(/\s+/g, " ").trim();
  const filters: string[] = [];
  const paren = [...t.matchAll(/\(([^)]*)\)/g)].map((m) => m[1].trim());
  for (const p of paren) filters.push(p);
  const roleDash = t.match(/아군\s*-\s*(공격형|마법형|방어형|지원형|만능형)/);
  if (roleDash) filters.push(roleDash[1]);
  if (/^모든\s*(공격형|마법형|방어형|지원형|만능형)\s*아군/.test(t)) filters.push(t.match(/(공격형|마법형|방어형|지원형|만능형)/)![1]);
  if (/주\s*스킬\s*대상과\s*동일\s*열/.test(t)) filters.push("주 대상과 같은 열");
  if (/자신과\s*동일\s*열/.test(t)) filters.push("자신과 같은 열");
  const filter = filters.length ? filters.join(", ") : undefined;
  const base = t.replace(/\([^)]*\)/g, "").replace(/^(?:반격|협공)\s*발동\s*시\s*/, "").trim();
  const nM = base.match(/(\d+)명/);
  const n = nM ? Number(nM[1]) : undefined;
  if (/^자신$/.test(base) || (/^자신/.test(base) && !/아군|적군/.test(base))) return { side: "self", selector: "self", count: 1, filter };
  const enemy = /적군|적\b/.test(base) && !/아군/.test(base);
  const side: MicroOpTargetSide = enemy ? "enemy" : /아군/.test(base) ? "ally" : sideHint === "enemy" ? "enemy" : sideHint === "self" ? "self" : "ally";
  if (/사망한/.test(base)) return { side: "ally", selector: "dead_ally", count: /단일/.test(base) ? 1 : n ?? 5, filter };
  if (/공격력이\s*가장\s*높은/.test(base)) return { side, selector: "highest_atk", count: n ?? 1, filter };
  if (/방어력이\s*가장\s*높은/.test(base)) return { side, selector: "highest_def", count: n ?? 1, filter };
  if (/최대\s*생명력이\s*가장\s*높은/.test(base)) return { side, selector: "highest_max_hp", count: n ?? 1, filter };
  if (/현재\s*생명력이\s*가장\s*높은/.test(base)) return { side, selector: "highest_hp", count: n ?? 1, filter };
  if (/생명력이\s*가장\s*낮은/.test(base)) return { side, selector: "lowest_hp", count: n ?? 1, filter };
  if (/버프가\s*많은\s*순/.test(t)) return { side, selector: "most_buffs", count: n ?? 1, filter: filter?.replace(/버프가\s*많은\s*순,?\s*/, "") || undefined };
  if (/후열/.test(base) && !n) return { side, selector: "back_row", count: 5, filter };
  if (/전열/.test(base) && !n) return { side, selector: "front_row", count: 5, filter };
  if (/^모든/.test(base) || /전체/.test(base) || base === "아군" || base === "적군" || (/아군|적군/.test(base) && !n && !/단일/.test(base) && filters.length > 0)) return { side, selector: "all", count: 5, filter };
  // '(후열 우선)'·'(전열 우선)' = 대상 수는 그대로, 고르는 순서만 (초월 '대상 수 변경' 도 이 방식 유지)
  const prio = side === "enemy" ? (/^후열\s*우선$/.test(filter || "") ? "back_priority" : /^전열\s*우선$/.test(filter || "") ? "front_priority" : null) : null;
  if (prio && (n || /단일/.test(base))) return { side, selector: prio, count: n ?? 1 };
  if (/단일/.test(base) || n === 1) return { side, selector: "single", count: 1, filter };
  if (n) return { side, selector: "n_random", count: n, filter };
  return { side, selector: side === "enemy" ? "single" : "all", count: side === "enemy" ? 1 : 5, filter };
}

/* ---------------- 조건 → 트리거 ---------------- */
interface Trig {
  triggerType?: MicroOpTriggerType;
  triggerCount?: number;
  triggerParam?: string;
  maxPerBattle?: number;
  maxPerRound?: number;
  maxPerTurn?: number;
  macroCondition?: MacroStartCondition;
  requireTargetStatus?: string;
  targetFilterAdd?: string;
  atkCapPct?: number;
  notes: string[];
  /** 엔진에 없는 트리거 코드 */
  missing?: string;
}
type Rule = { re: RegExp; apply: (m: RegExpMatchArray, t: Trig) => void };
const ROLE = "(공격형|마법형|방어형|지원형|만능형)";
const TRIGGER_RULES: Rule[] = [
  { re: /전투\s*당\s*(\d+)회\s*발동/, apply: (m, t) => (t.maxPerBattle = Number(m[1])) },
  { re: /라운드\s*당\s*(\d+)회\s*발동/, apply: (m, t) => (t.maxPerRound = Number(m[1])) },
  { re: /(?<![0-9가-힣])턴\s*당\s*(\d+)회\s*발동/, apply: (m, t) => (t.maxPerTurn = Number(m[1])) },
  {
    re: new RegExp(`${ROLE}\\s*(?:영웅이?\\s*)?(\\d+)명\\s*이상\\s*(?:편성|있을)`),
    apply: (m, t) => (t.macroCondition = { type: "ally_role_min", role: m[1] as MacroStartCondition["role"], minCount: Number(m[2]) }),
  },
  { re: /생명력\s*비례\s*피해는\s*.*?([\d,]+)%\s*제한|공격력\s*([\d,]+)%\s*제한/, apply: (m, t) => (t.atkCapPct = Number((m[1] || m[2]).replace(/,/g, ""))) },
  {
    re: /(대상|자신)(?:의\s*현재|이\s*잃은|의)\s*생명력에\s*비례해\s*최대\s*(\d+)%만큼\s*피해량\s*증가/,
    apply: (m, t) => t.notes.push(`HP 비례 피해량 증가 최대 ${m[2]}% (${m[1]})`),
  },
  { re: /대상이\s*(?:\[([^\]]+)\]|([^\]\s]+?))\s*상태일\s*경우/, apply: (m, t) => (t.requireTargetStatus = (m[1] || m[2]).trim()) },
  // '독 축적 4중첩 이상 보유 중이면 회복 불가' (시노부 각성기) = 대상 상태 조건, 독 축적을 거는 게 아님 (사용자 2026-12-06)
  { re: /([^\d,\[\]]+?)\s*(\d+)\s*중첩\s*이상\s*보유\s*중이면/, apply: (m, t) => (t.requireTargetStatus ??= `${m[1].trim()} ${m[2]}중첩 이상`) },
  // "칠흑의 낙인 대상에게 각 공격마다 …" (쥬다스 6성 표기) = 대상 상태 조건
  { re: /^([^,\d]+?)\s*대상에게\s+(?=각\s*공격)/, apply: (m, t) => (t.requireTargetStatus ??= m[1].replace(/[\[\]]/g, "").trim()) },
  // "최대 생명력이 가장 높은 적군일 경우/에게 … 추가 피해" = 그 적에게만 (대상 필터)
  { re: /((?:최대|현재)\s*생명력이\s*가장\s*(?:높은|낮은)\s*적군)(?:일\s*경우|에게)/, apply: (m, t) => (t.targetFilterAdd = m[1].replace(/\s+/g, " ")) },
  { re: /대상이\s*([^,]*?형(?:,\s*[^,]*?형)*)일\s*경우/, apply: (m, t) => (t.targetFilterAdd = m[1]) },
  { re: /무한의\s*탑|시련의\s*탑/, apply: (_m, t) => t.notes.push("무한의 탑·시련의 탑 한정") },
  { re: /버프의\s*본래\s*턴보다\s*초과/, apply: (_m, t) => t.notes.push("본래 턴 초과 불가") },
  // 실제 트리거 (먼저 맞는 것 하나)
  { re: /해당\s*스킬(?:의\s*직접\s*피해)?로\s*적군\s*처치\s*시/, apply: (_m, t) => (t.triggerType ??= "on_kill") },
  {
    // '자신의 기본 공격 2회 혹은 스킬 1회 발동마다' (여포·레긴레이프): 기본 공격 N회 또는 스킬 M회
    re: /자신(?:의|이)\s*기본\s*공격\s*(\d+)회\s*(?:혹은|또는)\s*스킬\s*(\d+)회\s*발동\s*(?:시|후|마다)/,
    apply: (m, t) => {
      setT(t, "on_basic_count", Number(m[1]));
      if (t.triggerType === "on_basic_count") t.triggerParam = `or_skill:${m[2]}`;
    },
  },
  { re: /자신(?:의|이)\s*기본\s*공격\s*(\d+)회\s*발동\s*(?:시|후|마다)/, apply: (m, t) => setT(t, "on_basic_count", Number(m[1])) },
  { re: /자신(?:의|이)\s*스킬\s*(\d+)회\s*발동\s*(?:시|후|마다)/, apply: (m, t) => setT(t, "on_skill_count", Number(m[1])) },
  { re: /자신의\s*(?:모든\s*)?공격\s*(\d+)회\s*발동\s*(?:시|후|마다)/, apply: (m, t) => setT(t, "on_attack_count", Number(m[1])) },
  { re: /(?:자신\s*포함\s*)?아군(?:의|이)\s*스킬\s*(\d+)회\s*발동\s*시/, apply: (m, t) => setMissing(t, "ally_skill_count", Number(m[1])) },
  { re: /자신이\s*적의\s*공격(?:에)?\s*(?:(\d+)회(?:에)?\s*)?적중\s*당할\s*시/, apply: (m, t) => setT(t, "on_hit_received_count", Number(m[1] || 1)) },
  // '[귀면] 6중첩 보유 시 [무영비검] 효과 발동' (선란): 자신의 고유 효과 중첩이 N 에 닿을 때
  {
    re: /\[([^\]]+)\]\s*(\d+)\s*중첩\s*보유\s*시/,
    apply: (m, t) => {
      setMissing(t, "on_stack_reached", Number(m[2]));
      if (t.triggerParam?.startsWith("on_stack_reached")) t.triggerParam += ` · stack:${m[1].trim()}`;
    },
  },
  // '자신이 피격 1회 시 인고 1중첩' (카르마): 적중당할 시와 같은 감시 (예전엔 전투 시작 시로 오독)
  { re: /자신이\s*피격\s*(\d+)회\s*시/, apply: (m, t) => setT(t, "on_hit_received_count", Number(m[1])) },
  { re: /아군이\s*적의\s*공격에\s*(\d+)회\s*적중\s*당할/, apply: (m, t) => setMissing(t, "ally_hit_received_count", Number(m[1])) },
  // '자신이 막기 성공 1회 시' (아리스 각성기): 막을 때마다 그 공격자에게
  { re: /자신이\s*막기\s*성공\s*(\d+)회\s*시/, apply: (m, t) => setMissing(t, "on_block_count", Number(m[1])) },
  { re: /반격\s*발동\s*시/, apply: (_m, t) => setMissing(t, "on_counter") },
  { re: /협공\s*발동\s*시/, apply: (_m, t) => setMissing(t, "on_coop") },
  { re: /권능\s*발동\s*시/, apply: (_m, t) => setMissing(t, "on_authority") },
  { re: /불굴\s*발동\s*시/, apply: (_m, t) => setMissing(t, "on_indomitable") },
  { re: /불사\s*발동\s*시/, apply: (_m, t) => setMissing(t, "on_immortal") },
  { re: /(?:자신\s*)?부활(?:\s*발동)?\s*시/, apply: (_m, t) => setMissing(t, "on_revive") },
  { re: /자신이\s*행동\s*제어에\s*걸릴\s*시/, apply: (_m, t) => setMissing(t, "on_self_cc") },
  { re: /디버프\s*해제\s*시/, apply: (_m, t) => setMissing(t, "on_dispel") },
  { re: /아군,\s*적군\s*사망\s*시/, apply: (_m, t) => setMissing(t, "on_any_death") },
  { re: /적(?:군)?\s*사망\s*후/, apply: (_m, t) => setMissing(t, "on_enemy_death", 1) },
  { re: /적(?:군)?\s*(\d+)명\s*사망\s*시/, apply: (m, t) => setMissing(t, "on_enemy_death", Number(m[1])) },
  { re: /적(?:군)?\s*사망\s*시/, apply: (_m, t) => setMissing(t, "on_enemy_death", 1) },
  { re: /아군\s*사망\s*시/, apply: (_m, t) => setMissing(t, "on_ally_death", 1) },
  { re: /^(?:\*\s*)?(?:자신\s*)?사망\s*시$|자신\s*사망\s*시/, apply: (_m, t) => setT(t, "on_death") },
  { re: /생명력이\s*(\d+)%\s*이하(?:가\s*되면|일\s*(?:경우|시)|로)/, apply: (m, t) => setT(t, "on_hp_below", Number(m[1])) },
  { re: /전투\s*시작\s*시/, apply: (_m, t) => setT(t, "on_battle_start") },
  { re: /적중\s*시|공격\s*시/, apply: (_m, t) => setT(t, "on_hit") },
];
function setT(t: Trig, type: MicroOpTriggerType, count?: number) {
  if (t.triggerType || t.missing) return;
  t.triggerType = type;
  if (count !== undefined) {
    if (type === "on_hp_below") t.triggerParam = `hp<=${count}%`;
    else t.triggerCount = count;
  }
}
function setMissing(t: Trig, code: string, count?: number) {
  if (t.triggerType || t.missing) return;
  t.missing = code;
  t.triggerType = "condition";
  t.triggerParam = count !== undefined ? `${code}:${count}` : code;
  if (count !== undefined) t.triggerCount = count;
}

/** 조건 글 하나가 표에 하나라도 걸리는지 */
function conditionMapped(cond: string): boolean {
  return TRIGGER_RULES.some((r) => r.re.test(cond));
}

/* ---------------- 수치 ---------------- */
const BASIS: Array<[RegExp, MicroOpScalingBasis]> = [
  [/대상(?:의)?\s*최대\s*생명력/, "target_max_hp"],
  [/대상(?:의)?\s*현재\s*생명력/, "target_cur_hp"],
  [/대상(?:의)?\s*방어력/, "target_def"],
  [/최대\s*생명력/, "caster_max_hp"],
  [/방어력/, "def"],
  [/물리\s*공격력/, "phys_atk"],
  [/마법\s*공격력/, "magic_atk"],
  [/공격력/, "atk"],
];
function basisOf(s: string): MicroOpScalingBasis {
  for (const [re, b] of BASIS) if (re.test(s)) return b;
  return "atk";
}
function termBasis(stat?: string): MicroOpScalingBasis {
  switch (stat) {
    case "physical_attack":
      return "phys_atk";
    case "magic_attack":
      return "magic_atk";
    case "attack":
      return "atk";
    case "defense":
      return "def";
    case "max_hp":
    case "caster_max_hp":
      return "caster_max_hp";
    case "target_max_hp":
      return "target_max_hp";
    case "target_current_hp":
      return "target_cur_hp";
    case "target_defense":
      return "target_def";
    case "fixed":
      return "fixed";
    default:
      return "atk";
  }
}
function param(c: RawComp, type: string): number | undefined {
  const p = (c.parameters || []).find((x) => x.type === type);
  if (!p) return undefined;
  const v = Number(String(p.value).replace(/,/g, ""));
  return Number.isFinite(v) ? v : undefined;
}

/* ---------------- 효과 이름 찾기 ---------------- */
function makeEffectFinder(effects: DecodeEffectDef[]) {
  const names: Array<{ key: string; def: DecodeEffectDef }> = [];
  for (const e of effects) {
    names.push({ key: e.name, def: e });
    for (const a of e.aliases || []) if (a) names.push({ key: a, def: e });
  }
  names.sort((a, b) => b.key.length - a.key.length);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const res = names.map((n) => ({ ...n, re: new RegExp(n.key.replace(/\s+/g, "").split("").map(esc).join("\\s*"), "g") }));
  return (text: string): Array<{ def: DecodeEffectDef; at: number; key: string }> => {
    const found: Array<{ def: DecodeEffectDef; at: number; key: string }> = [];
    const used: Array<[number, number]> = [];
    for (const n of res) {
      n.re.lastIndex = 0;
      for (const m of text.matchAll(n.re)) {
        const at = m.index ?? 0;
        const end = at + m[0].length;
        // 'X 효과 적용 확률 증가' 의 X 는 수식어 (아일린 각성 '감전 효과 적용 확률 증가' 가 아군에게 감전을 걸던 것)
        if (/^\s*효과\s*적용\s*확률/.test(text.slice(end))) {
          used.push([at, end]);
          continue;
        }
        if (!used.some(([a, b]) => at < b && end > a)) {
          found.push({ def: n.def, at, key: m[0] });
          used.push([at, end]);
        }
      }
    }
    return found.sort((a, b) => a.at - b.at);
  };
}

const fixTypos = (s: string) => s.replace(/공겨력/g, "공격력").replace(/확를/g, "확률").replace(/적접\s*피해/g, "직접 피해");

/* ---------------- 메인 ---------------- */
/**
 * 초월 변형 추가. 같은 단계 변형이 이미 있으면 합친다 (6초월 줄이 둘이면 둘 다 적용; 컴파일러는 단계마다 변형 하나만 고름).
 * 새 변형은 앞 변형 값을 이어받아 만들었으므로 같은 단계면 그대로 바꿔 끼운다.
 */
function pushVariant(list: MicroOpVariant[] | undefined, v: MicroOpVariant): MicroOpVariant[] {
  const arr = [...(list || [])];
  const last = arr[arr.length - 1];
  if (last && last.minTranscendence === v.minTranscendence) {
    arr[arr.length - 1] = { ...last, ...v, coeffOrValue: [last.coeffOrValue, v.coeffOrValue].filter(Boolean).join(" / "), payload: { ...(last.payload || {}), ...(v.payload || {}) } };
    return arr;
  }
  arr.push(v);
  return arr;
}

export function decodeComponentsToMicroOps(input: DecodeInput): DecodeResult {
  const { skill } = input;
  const raw = skill.raw_excerpt || "";
  const issues: DecodeIssue[] = [];
  let comps: RawComp[] = [];
  try {
    comps = JSON.parse(skill.components_json || "[]");
  } catch {
    comps = [];
  }
  if (!Array.isArray(comps) || comps.length === 0) return { ops: [], issues: [{ kind: "no_effect", text: "구성요소 없음" }], lines: [] };

  // "* X 시 아래 효과 부여" 머리 조건: 파서가 앞 줄에 붙여 버린 경우(젠이츠 6성)도 떼어서,
  // 같은 대상의 다음 줄들에 조건으로 붙인다 (대상 머리줄이 바뀌면 끝)
  {
    const out: RawComp[] = [];
    let carry: { cond: string; hdr: string; sec: string } | null = null;
    // 원문 데이터에서 대상 머리줄이 '- 자신' 처럼 효과 줄로 들어간 경우(유이 스킬 강화): 머리줄로 보고 같은 단락의 다음 줄 대상으로 씀
    let hdrOverride: { sec: string; text: string; side: string } | null = null;
    for (const c0 of comps) {
      const c: RawComp = { ...c0, conditions: [...(c0.conditions || [])] };
      const secKey = `${c.section || "base"}${c.section_level ?? ""}`;
      if (hdrOverride && hdrOverride.sec !== secKey) hdrOverride = null;
      const onlyTgt = (c.source_text || "").trim().match(/^(자신|모든\s*아군|모든\s*적군|단일\s*적군|적군\s*\d+명|아군\s*\d+명)$/);
      if (onlyTgt) {
        hdrOverride = { sec: secKey, text: onlyTgt[1], side: /적군/.test(onlyTgt[1]) ? "enemy" : /자신/.test(onlyTgt[1]) ? "self" : "ally" };
        continue;
      }
      if (hdrOverride) {
        c.target_selector_text = hdrOverride.text;
        c.target_side = hdrOverride.side as RawComp["target_side"];
      }
      const st = c.source_text || "";
      const m = st.match(/^(.*?)\s*\*\s*(.+?\s*시),?\s*아래\s*효과\s*(?:부여|적용)\s*$/);
      const hdr = (c.target_selector_text || "").trim();
      if (carry && (carry.hdr !== hdr || carry.sec !== (c.section || "base"))) carry = null;
      if (m) {
        if (m[1].trim()) out.push({ ...c, source_text: m[1].trim() });
        carry = { cond: m[2].trim(), hdr, sec: c.section || "base" };
        continue;
      }
      if (carry && !c.conditions!.some((x) => x.replace(/^[*\s]+/, "").trim() === carry!.cond)) c.conditions!.push(carry.cond);
      // 패시브 "[화상] 상태인 대상 공격 시 … 추가 피해"(파이 6성): 머리줄은 '자신'이지만 대상은 공격한 적
      const atkSt = (c.source_text || "").match(/^\[?([^\]\s]+?)\]?\s*상태인\s*대상\s*공격\s*시\s*(.*추가\s*.*피해.*)$/);
      if (atkSt) {
        (c as RawComp & { _origText?: string })._origText = c.source_text;
        c.source_text = `대상이 [${atkSt[1]}] 상태일 경우 ${atkSt[2]}`;
        c.target_side = "enemy";
        c.target_selector_text = "공격한 적군";
        c.conditions!.push("공격 시");
        (c as RawComp & { _bonusOnAttack?: boolean })._bonusOnAttack = true;
      }
      out.push(c);
    }
    comps = out;
  }
  const isPassive = /^passive/.test(skill.slot);
  const detail = parseDetailMap(raw);
  const findEffects = makeEffectFinder(input.effects);
  const hasDamage = comps.some((c) => c.section === "base" && c.damage_spec && !c.damage_spec.is_additional);

  const ops: EditableMicroOp[] = [];
  const lines: DecodeLine[] = [];
  const lineOf = (c: RawComp, mode: DecodeLine["mode"], opIds: string[]): DecodeLine => ({
    section: c.section === "upgrade" ? "upgrade" : c.section === "transcendence" ? "transcendence" : "base",
    level: (c.section === "transcendence" ? Number(c.section_level) || 0 : 0) as DecodeLine["level"],
    header: (c.target_selector_text || "").trim(),
    conditions: (c.conditions || []).map((x) => x.replace(/^[-*\s]+/, "").trim()).filter(Boolean),
    text: fixTypos((c as RawComp & { _origText?: string })._origText || c.source_text || "").trim(),
    mode,
    opIds,
  });
  let seq = 1;
  const mkId = () => `${skill.id}_v3_op_${seq++}`;
  const macroIds = new Map<string, string>();
  const macroOf = (key: string) => {
    if (!macroIds.has(key)) macroIds.set(key, `macro_${macroIds.size + 1}`);
    return macroIds.get(key)!;
  };

  const readTrigger = (c: RawComp, text: string): Trig => {
    const t: Trig = { notes: [] };
    const conds = (c.conditions || []).map((x) => x.replace(/^[-*\s]+/, "").replace(/^효과\s*(?:상승|추가)\s*[:：]\s*/, "").trim()).filter(Boolean);
    // 원문 줄 앞머리의 조건("… 시, …")도 같이 본다
    const head = text.match(/^(.*?(?:시|경우|되면))[,，]\s*/) || text.match(/^(.*?처치\s*시)\s+/);
    // 대상 머리줄의 "반격 발동 시 적군 2명" 같은 앞 조건도 트리거로 본다
    const tgtHead = (c.target_selector_text || "").match(/^((?:반격|협공)\s*발동\s*시)/);
    // "사망 시 생명력 80%로 부활"·"효과 추가 : 사망 시 …" 처럼 쉼표 없이 시작하는 자신 사망 조건
    const deathHead = text.match(/^(?:효과\s*(?:추가|상승)\s*[:：]\s*)?(?:자신\s*)?사망\s*시(?=\s|$)/) ? "사망 시" : "";
    // '전투 시작 시 아군에 만능형 영웅이 3명 이상 있을 시, 자신의 생명력이 50% 이하가 되면 …' 처럼 편성 조건 뒤에 진짜 발동 조건이 오면 편성 조건은 트리거가 아님
    const ROLE_START = /전투\s*시작\s*시\s*아군에\s*\S+형\s*영웅이?\s*\d+명\s*이상\s*있을\s*(?:시|경우)\s*,?\s*/;
    const rest = text.replace(ROLE_START, "");
    const roleStartOnly = rest !== text && /(?:발동\s*시|이하가\s*되면|적중\s*당할\s*시|사망\s*시)/.test(rest);
    const all = [...conds, ...(head ? [head[1]] : []), ...(tgtHead ? [tgtHead[1]] : []), ...(deathHead ? [deathHead] : [])]
      .map((x) => (roleStartOnly ? x.replace(ROLE_START, "") : x))
      .filter(Boolean);
    if (roleStartOnly) all.push(rest);
    const firstTrig = TRIGGER_RULES.findIndex((r) => String(r.re).includes("해당"));
    for (const [ri, r] of TRIGGER_RULES.entries()) {
      // 앞쪽 속성 규칙(대상 상태·제한·편성 등)은 원문 줄 전체에서도 찾는다
      const pool = ri < firstTrig ? [...all, text] : all;
      for (const cd of pool) {
        const m = cd.match(r.re);
        if (m) {
          r.apply(m, t);
          break;
        }
      }
    }
    // 쉼표 없이 줄 앞에 붙은 발동 조건("자신의 스킬 1회 발동 시 보호막", "생명력이 50% 이하가 되면 면역")도 트리거로 (패시브만)
    if (isPassive && !t.triggerType && !t.missing) {
      for (const r of TRIGGER_RULES.slice(firstTrig, -1)) {
        const m = text.match(r.re);
        if (m) {
          r.apply(m, t);
          break;
        }
      }
    }
    // '자신이 막기 성공 1회 시 …' (아리스 각성기, 각성 패시브 줄): 스킬 칸이어도 발동 조건
    if (!t.triggerType && !t.missing) {
      const bm = text.match(/^자신이\s*막기\s*성공\s*(\d+)회\s*시/);
      if (bm) setMissing(t, "on_block_count", Number(bm[1]));
    }
    for (const cd of conds) if (!conditionMapped(cd)) issues.push({ kind: "unmapped_condition", text: cd, note: text });
    if (t.missing) issues.push({ kind: "engine_missing_trigger", text: t.triggerParam || t.missing, note: text });
    for (const n of t.notes) if (/HP 비례/.test(n)) issues.push({ kind: "engine_missing_field", text: n, note: text });
    return t;
  };

  const defaultTrigger = (c: RawComp, kind: MicroOpKind, text: string, tgt: Tgt): MicroOpTriggerType => {
    if (isPassive) {
      if (/상시/.test(text) || kind === "stat_mod" && !/\d+턴/.test(text)) return "always";
      return "on_battle_start";
    }
    if (kind === "damage" || kind === "conditional_bonus_damage") return "immediate";
    if (/각\s*공격\s*마다|각\s*공격마다/.test(text)) return "on_hit";
    if (hasDamage && tgt.side === "enemy") return "on_hit";
    return "immediate";
  };

  const queueOf = (trig: MicroOpTriggerType | undefined, kind: MicroOpKind): EditableMicroOp["queueType"] => {
    if (trig === "on_death") return "Interrupt";
    if (!isPassive) return trig === "on_kill" ? "Enqueue" : "Pre";
    if (trig === "always") return "Pre";
    if (kind === "revive" || kind === "survival") return trig === "condition" ? "Interrupt" : "Enqueue";
    return "Enqueue";
  };

  const condLabel = (c: RawComp, t: Trig, trig?: MicroOpTriggerType) => {
    const conds = (c.conditions || []).map((x) => x.replace(/^[-*\s]+/, "").trim()).filter(Boolean);
    if (conds.length) return conds.join(" · ");
    return trig === "always" ? "상시" : trig === "on_battle_start" ? "전투 시작 시" : trig === "on_hit" ? "적중 시" : trig === "immediate" ? "즉시" : "";
  };

  const buildOp = (c: RawComp, opts: { kind: MicroOpKind; name: string; text: string; payload: MicroOpPayload; chance?: number }): EditableMicroOp => {
    const tgt = parseTarget(c.target_selector_text || "", c.target_side);
    const t = readTrigger(c, opts.text);
    const trig = t.triggerType ?? defaultTrigger(c, opts.kind, opts.text, tgt);
    const filter = [tgt.filter, t.targetFilterAdd].filter(Boolean).join(", ") || undefined;
    const payload: MicroOpPayload = { ...opts.payload };
    if (t.requireTargetStatus) payload.requireTargetStatus = t.requireTargetStatus;
    if (t.atkCapPct && payload.scalings) payload.scalings = payload.scalings.map((s) => (/max_hp|cur_hp/.test(s.basis) ? { ...s, atkCapPct: t.atkCapPct } : s));
    // 자기 스킬 쿨타임 감소·초기화는 대상이 자신 ("… 처치 시 [이 스킬] 쿨타임 초기화")
    if (opts.kind === "cd_shift" && (opts.text.includes(`[${skill.name}]`) || /자신의?\s*(?:모든\s*)?스킬\s*쿨타임/.test(opts.text))) {
      tgt.side = "self";
      tgt.selector = "self";
      tgt.count = 1;
      tgt.filter = undefined;
    }
    const macroKey = `${c.target_selector_text}|${(c.conditions || []).join("|")}|${c.section}${c.section_level ?? ""}`;
    return {
      id: mkId(),
      macroGroupId: macroOf(macroKey),
      ...(t.macroCondition ? { macroCondition: t.macroCondition } : {}),
      queueType: queueOf(trig, opts.kind),
      opKind: opts.kind,
      transcendenceTag: "base",
      name: opts.name,
      target: tgt.selector === "self" && c.target_side !== "self" && opts.kind === "cd_shift" ? "자신" : c.target_selector_text || "",
      chancePct: opts.chance ?? 100,
      condition: [condLabel(c, t, trig), ...t.notes].filter(Boolean).join(" · "),
      coeffOrValue: opts.text,
      targetSide: tgt.side,
      targetSelector: tgt.selector,
      targetCount: tgt.count,
      ...(filter ? { targetFilter: filter } : {}),
      triggerType: trig,
      ...(t.triggerCount !== undefined ? { triggerCount: t.triggerCount } : {}),
      ...(t.triggerParam ? { triggerParam: t.triggerParam } : {}),
      ...(t.maxPerBattle ? { maxPerBattle: t.maxPerBattle } : {}),
      ...(t.maxPerRound ? { maxPerRound: t.maxPerRound } : {}),
      ...(t.maxPerTurn ? { maxPerTurn: t.maxPerTurn } : {}),
      payload,
    };
  };

  /** 구성요소 하나 → op 여러 개 */
  const opsOfComponent = (c: RawComp, textOverride?: string): EditableMicroOp[] => {
    const text = fixTypos(textOverride ?? c.source_text ?? "").trim();
    const out: EditableMicroOp[] = [];

    // 방어 무시 N% / 생명력 비례 제한 → 같은 스킬의 피해 op 칸
    const ignOnly = text.match(/^(?:효과\s*추가\s*[:：]\s*)?방어\s*무시(?:\s*(\d+)%)?$/);
    const ignPct = ignOnly ? Number(ignOnly[1] ?? detail.get("방어 무시")?.pct ?? 0) : 0;
    const capOnly = text.match(/^\(?생명력\s*비례\s*피해는\s*시전자\s*공격력의\s*([\d,]+)%\s*제한\)?$/);
    if (ignOnly || capOnly) {
      const dmg = [...ops].reverse().find((o) => o.opKind === "damage");
      if (dmg) {
        const pay = { ...(dmg.payload || {}) };
        if (ignOnly && ignPct) pay.ignoreDefensePct = ignPct;
        if (capOnly && pay.scalings) pay.scalings = pay.scalings.map((x) => (/max_hp|cur_hp/.test(x.basis) ? { ...x, atkCapPct: Number(capOnly[1].replace(/,/g, "")) } : x));
        dmg.payload = pay;
        return out;
      }
    }
    // 치명타·약점 확정 → 같은 스킬의 피해 op 에 붙임
    const sureM = text.match(/^(치명타|약점\s*공격)\s*확률\s*100%\s*추가\s*적용/);
    if (sureM) {
      const dmg = [...ops].reverse().find((o) => o.opKind === "damage");
      if (dmg) {
        dmg.payload = { ...(dmg.payload || {}), ...(sureM[1] === "치명타" ? { critRateBonusPct: 100 } : { weakRateBonusPct: 100 }) };
        return out;
      }
    }
    const chance = param(c, "probability");
    const turns = param(c, "turns");

    // 다른 스킬 호출·연속 발동 (callSkill)
    const chainM = text.match(/처치\s*시\s*(\d+)%\s*위력으로\s*(?:\[([^\]]+)\]\s*)?(?:최대\s*(\d+)회\s*)?연속\s*발동/);
    const callM = !chainM && text.match(/\[([^\]]+)\]\s*(?:효과\s*)?발동/);
    if (chainM || (callM && !/효과|피해|확률/.test(callM[1]))) {
      out.push(
        buildOp(c, {
          kind: "passive_trigger",
          name: chainM ? `-연속 발동${chainM[2] ? ` [${chainM[2]}]` : ""}` : `-스킬 호출 [${(callM as RegExpMatchArray)[1]}]`,
          text,
          payload: {
            effectName: "callSkill",
            ...(chainM ? { value: Number(chainM[1]), valueUnit: "%" as const, amount: chainM[3] ? Number(chainM[3]) : 1 } : {}),
          },
        })
      );
      const last = out[out.length - 1];
      last.triggerParam = [last.triggerParam, `callSkill:${chainM ? chainM[2] || "self" : (callM as RegExpMatchArray)[1]}`].filter(Boolean).join(" · ");
      if (!isPassive && chainM) last.triggerType = "on_kill";
      return out;
    }
    if (/별개\s*취급/.test(text)) {
      const call = [...ops].reverse().find((o) => o.payload?.effectName === "callSkill");
      if (call) call.triggerParam = `${call.triggerParam || ""} · separateCast`;
      return out;
    }

    // 효과를 찾을 글: 앞머리 조건("… 시,", "대상이 [X] 상태일 경우") 은 빼고 본다
    const effText = text
      .replace(/^.*?(?:시|경우|되면)[,，]\s*/, "")
      .replace(/^(?:(?:자신|아군|적군|해당\s*스킬)[^,]*?(?:발동|사망|처치|적중\s*당할|걸릴|해제|부활)\s*(?:시|후)|(?:불굴|불사|부활|권능)\s*(?:발동\s*)?시(?!작)|(?:아군|적군|적)?\s*(?:\d+명\s*)?사망\s*시(?=\s*(?:시전자|자신|스킬|각성|치명|모든|불굴)))\s*/, "")
      .replace(/^대상이\s*(?:\[[^\]]+\]|[^\]\s]+)\s*(?:상태일|보유)\s*(?:경우|시)\s*/, "")
      .replace(/^(?:최대|현재)\s*생명력이\s*가장\s*(?:높은|낮은)\s*적군(?:일\s*경우|에게)\s*/, "")
      .replace(/^[^,\d]+?\s*대상에게\s+(?=각\s*공격)/, "")
      // "(대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)" 는 피해 op 의 속성(효과 아님)
      .replace(/\s*\((?:대상|자신)[^)]*비례해[^)]*피해량\s*증가\)/g, "")
      .replace(/디버프\(([^)]*)\)\s*해제/g, "디버프 해제($1)");
    const offset = text.length - effText.length >= 0 && text.endsWith(effText) ? text.length - effText.length : 0;

    // 피해: damage_spec, 없으면 글에서
    let ds = c.damage_spec;
    if ((!ds || !ds.terms?.length) && /피해/.test(effText)) {
      // '물리 공격력의 62%, 대상 최대 생명력의 7%만큼 2회 피해' 처럼 쉼표로 이어진 계수도 함께 (대상·시전자 구분)
      const tms = [...effText.matchAll(/((?:대상(?:의)?\s*|시전자(?:의)?\s*)?(?:(?:물리\s*|마법\s*)?공격력|방어력|최대\s*생명력))의\s*(\d+(?:\.\d+)?)%(?=(?:만큼)?\s*(?:\d+회\s*)?(?:[^,()\n]*?)?피해|,)/g)];
      const hitM = effText.match(/(\d+)회\s*(?:[가-힣,\s]*?)피해/);
      if (tms.length)
        ds = {
          terms: tms.map((m) => {
            const b = basisOf(m[1]);
            const stat = b === "phys_atk" ? "physical_attack" : b === "magic_atk" ? "magic_attack" : b === "def" ? "defense" : b === "target_def" ? "target_defense" : b === "caster_max_hp" ? "max_hp" : b === "target_max_hp" ? "target_max_hp" : "attack";
            const cap = b === "target_max_hp" ? effText.match(/생명력\s*비례\s*피해는\s*시전자\s*공격력의\s*(\d+)%\s*제한/) : null;
            return { stat, percent: Number(m[2]), ...(cap ? { cap_attack_percent: Number(cap[1]) } : {}) };
          }),
          hits: Number(hitM?.[1] || 1),
          traits: /관통/.test(effText) ? ["관통"] : [],
          is_additional: /추가\s*(?:관통\s*|방어\s*무시\s*|고정\s*)?피해/.test(effText),
        };
    }
    // 'N만큼 추가 (관통) 고정 피해' (칼 헤론 전뢰의 표식 400·1,700): 수치형 추가 고정 피해 → 고정 수치 계수 (예전엔 '고정 피해'·'관통' 효과 op 로 잘못 나뉨)
    if ((!ds || !ds.terms?.length) && /추가\s*(?:관통\s*)?고정\s*피해/.test(effText)) {
      const flatM = effText.match(/(\d[\d,]*)\s*만큼\s*추가\s*(관통\s*)?고정\s*피해/);
      if (flatM)
        ds = {
          terms: [{ stat: "fixed", flat: Number(flatM[1].replace(/,/g, "")) }],
          hits: 1,
          traits: flatM[2] ? ["관통", "고정 피해"] : ["고정 피해"],
          is_additional: true,
        };
    }
    if (ds && ds.terms && ds.terms.length) {
      const scalings = ds.terms.map((tm) =>
        tm.stat === "fixed" ? { basis: "fixed" as MicroOpScalingBasis, coeffPct: Number(tm.flat || 0) } : {
              // 분석기가 '대상 방어력' 을 그냥 defense 로 적어 둠 (아리스) → 원문 글로 대상 방어력 판정
              basis: (() => {
                const b = termBasis(tm.stat);
                return b === "def" && /대상(?:의)?\s*방어력/.test(`${(tm as { label?: string }).label || ""} ${effText}`) && !/시전자(?:의)?\s*방어력/.test(effText) ? ("target_def" as MicroOpScalingBasis) : b;
              })(),
              coeffPct: Number(tm.percent || 0),
              ...((tm as { cap_attack_percent?: number }).cap_attack_percent ? { atkCapPct: (tm as { cap_attack_percent?: number }).cap_attack_percent } : {}),
            }
      );
      const traits = ds.traits || [];
      // "공격력의 48% 방어 무시 추가 피해" 의 48 은 계수 → 방어 무시 % 아님
      const ignRaw = text.match(/방어(?:력)?\s*무시\s*(\d+)%|(\d+)%\s*방어\s*무시/);
      const ignM0 = ignRaw && !ds.terms.some((tm) => String(tm.percent) === (ignRaw[1] || ignRaw[2])) ? ignRaw : null;
      // 수치 없는 "방어 무시 피해" 는 상세내용 % (쥬다스 최후의 권좌)
      const ignDet = !ignM0 && /방어\s*무시/.test(effText) ? detail.get("방어 무시")?.pct : undefined;
      const ignM = ignM0 || (ignDet !== undefined ? ([String(ignDet), String(ignDet)] as unknown as RegExpMatchArray) : null);
      const otherMain = comps.some((x) => x !== c && x.section === "base" && x.damage_spec && !x.damage_spec.is_additional && !/추가\s*(?:관통\s*|방어\s*무시\s*|고정\s*)?피해/.test(x.source_text || ""));
      const bonusOnAttack = !!(c as RawComp & { _bonusOnAttack?: boolean })._bonusOnAttack;
      const kind: MicroOpKind = (ds.is_additional || /추가\s*(?:관통\s*|방어\s*무시\s*|고정\s*)?피해/.test(effText)) && (otherMain || bonusOnAttack) ? "conditional_bonus_damage" : "damage";
      out.push(
        buildOp(c, {
          kind,
          name: kind === "damage" ? "-피해" : "-추가 피해",
          text,
          chance,
          payload: {
            damageKind:
              scalings.every((s) => s.basis === "fixed") || traits.includes("고정 피해")
                ? "fixed"
                : scalings.some((s) => s.basis === "magic_atk")
                ? "magic"
                : scalings.some((s) => s.basis === "phys_atk")
                ? "physical"
                : (c.attack_type as "physical" | "magic") || input.attackType || "physical",
            scalings,
            hits: ds.hits || 1,
            ...(traits.includes("관통") || /관통/.test(text) ? { piercing: true } : {}),
            ...(ignM ? { ignoreDefensePct: Number(ignM[1] || ignM[2]) } : {}),
          },
        })
      );
    }
    // 'X N중첩 이상 보유 중이면 Y' 의 X 는 조건 (효과 아님)
    const condStatus = effText.match(/([^\d,\[\]]+?)\s*\d+\s*중첩\s*이상\s*보유\s*중이면/)?.[1].trim();
    const effs = findEffects(effText).filter(
      (f) => !(ds && /피해$|^관통$|^고정 피해$|^방어 무시$/.test(f.def.name)) && !(condStatus && f.def.name === condStatus)
    );
    if (!ds && effs.length === 0) {
      issues.push({ kind: "no_effect", text });
      const nm0 = effText.split(/\[/)[0].trim().slice(0, 24);
      // 효과 사전에 없는 고유 효과도 이름·지속·중첩 칸을 채워 초월 줄이 붙을 수 있게 (쥬피 저격 자세 12턴, 성진우 레벨 최대 40, 사용자 2026-12-06)
      const p0: MicroOpPayload = {};
      const lv = effText.match(/(\d+)\s*레벨\s*증가(?:\s*\[?\s*최대\s*(\d+)\s*레벨)?/);
      if (lv) {
        p0.effectName = detail.has("레벨업") ? "레벨업" : "레벨";
        p0.amount = Number(lv[1]);
        if (lv[2]) p0.maxStacks = Number(lv[2]);
      } else if (nm0 && UNIQUE_NAME_RE.test(nm0)) p0.effectName = nm0;
      const tt = effText.match(/\[(\d+)턴\s*지속\]/);
      if (tt) {
        p0.durationType = "turn";
        p0.durationValue = Number(tt[1]);
      } else if (/\[상시\]/.test(effText)) p0.durationType = "always";
      out.push(buildOp(c, { kind: UNIQUE_NAME_RE.test(nm0) || lv ? "resource_stack" : "custom", name: `-${lv ? p0.effectName : nm0}`, text, chance, payload: p0 }));
      return out;
    }
    const seen = new Set<string>();
    effs.forEach((f, i) => {
      if (seen.has(f.def.name)) return;
      seen.add(f.def.name);
      const kind = opKindOfEffect(f.def.name, f.def.category);
      const segStart = i === 0 ? 0 : effs[i - 1].at + effs[i - 1].key.length;
      const segEnd = i + 1 < effs.length ? effs[i + 1].at : effText.length;
      const seg = effText.slice(segStart, segEnd);
      const before = effText.slice(segStart, f.at);
      const after = effText.slice(f.at + f.key.length);
      const afterSeg = effText.slice(f.at + f.key.length, segEnd);
      const payload: MicroOpPayload = { effectName: f.def.name };
      const instant = kind === "heal" && f.def.name === "회복";
      const tM = afterSeg.match(/(\d+)턴/) || (i === effs.length - 1 ? null : null);
      if (!instant && (tM || (turns !== undefined && i === effs.length - 1 && /\d+턴/.test(after)))) {
        payload.durationType = "turn";
        payload.durationValue = Number(tM ? tM[1] : turns);
      } else if (/상시/.test(afterSeg)) payload.durationType = "always";
      const stM = afterSeg.match(/^\s*(\d+)\s*(?:회\s*)?중첩/) || afterSeg.replace(/최대\s*\d+\s*중첩/g, "").match(/(\d+)\s*(?:회\s*)?중첩/);
      const maxM = afterSeg.match(/최대\s*(\d+)중첩/);
      if (stM && !/^최대/.test(afterSeg.trim())) payload.stacksPerApply = Number(stM[1]);
      if (maxM) payload.maxStacks = Number(maxM[1]);
      const d = detail.get(f.def.name) || detail.get(f.key);
      const pctAny = (before.match(/(\d+(?:\.\d+)?)%만큼/) || [])[1];
      const inline = after.match(/^\s*(\d+(?:\.\d+)?)%/);
      if (kind === "heal" || kind === "shield" || kind === "hp_conversion") {
        const m = before.match(/((?:시전자|자신|대상)?\s*(?:최대\s*생명력|방어력|물리\s*공격력|마법\s*공격력|공격력|피해량))의\s*(\d+(?:\.\d+)?)%/);
        if (m) {
          payload.basis = /피해량/.test(m[1]) ? "damage_ratio" : basisOf(m[1]);
          payload.value = Number(m[2]);
          payload.valueUnit = "%";
        } else if (inline) {
          payload.value = Number(inline[1]);
          payload.valueUnit = "%";
        } else if (pctAny) {
          payload.value = Number(pctAny);
          payload.valueUnit = "%";
        } else if (d?.pct !== undefined) {
          payload.value = d.pct;
          payload.valueUnit = "%";
        } else issues.push({ kind: "no_value", text: `${f.def.name}: ${text}` });
      } else if (kind === "execute") {
        // 처형: "생명력 24% 이하의 적" = 기준 %, 상세내용 "현재 생명력이 시전자 공격력의 120%를 초과하는 대상에게는 효과가 없습니다" = 상한
        const hpM = effText.match(/생명력\s*(\d+(?:\.\d+)?)%\s*이하/);
        if (hpM) {
          payload.value = Number(hpM[1]);
          payload.valueUnit = "%";
        } else issues.push({ kind: "no_value", text: `처형: ${text}` });
        const capM = (d?.text || "").match(/공격력의\s*(\d+)%를\s*초과/);
        if (capM) payload.executeAtkCapPct = Number(capM[1]);
      } else if (kind === "revive") {
        // 부활: "생명력 N%로 부활" = 부활한 대상 최대 생명력 N%, "불굴 상태로 부활 [피격 N회]" = 횟수
        const hpM = seg.match(/생명력\s*(\d+(?:\.\d+)?)%\s*로\s*부활/) || effText.match(/생명력\s*(\d+(?:\.\d+)?)%\s*로\s*부활/);
        if (hpM) {
          payload.basis = "target_max_hp";
          payload.value = Number(hpM[1]);
          payload.valueUnit = "%";
        }
        const cntM = effText.match(/(불굴|불사)\s*상태로\s*부활\s*\[?\s*피격\s*(\d+)회/);
        if (cntM) {
          payload.durationType = "count";
          payload.durationValue = Number(cntM[2]);
        }
        const stM = effText.match(/(불굴|불사)\s*상태로\s*부활/);
        if (stM) payload.reviveState = stM[1] as "불굴" | "불사";
        if (!hpM && !stM) issues.push({ kind: "no_value", text: `부활: ${text}` });
      } else if (kind === "buff_dispel" || kind === "debuff_dispel" || kind === "turn_reduce" || kind === "turn_extend") {
        const m = afterSeg.match(/^\s*(\d+)\s*(?:개|턴)/) || seg.match(/(\d+)\s*(?:개|턴)/);
        payload.amount = m ? Number(m[1]) : /모든/.test(seg) ? 99 : 1;
      } else if (kind === "cd_shift") {
        const m = after.match(/(\d+)\s*초/) || seg.match(/(\d+)\s*초/);
        const sign = /감소|초기화/.test(f.def.name) ? -1 : 1;
        payload.amount = /초기화/.test(f.def.name) ? -999 : m ? sign * Number(m[1]) : undefined;
      } else if (kind === "awakening_gauge") {
        const m = after.match(/^\s*(\d+)/);
        if (m) payload.amount = Number(m[1]);
      } else if (kind !== "status_cc") {
        if (inline) payload.value = Number(inline[1]);
        else if (pctAny && kind === "stat_mod") payload.value = Number(pctAny);
        else if (d?.pct !== undefined) payload.value = d.pct;
        if (payload.value !== undefined) payload.valueUnit = "%";
        const cntM = after.match(/^\s*\[?(?:피격\s*)?(\d+)회/);
        if (kind === "survival" && cntM) {
          payload.value = Number(cntM[1]);
          payload.valueUnit = "count";
        }
        // 수치가 있어야 하는 효과(상세 설명에 % 가 있음)인데 못 찾은 경우만 알림
        if (payload.value === undefined && kind === "stat_mod" && (!d || /%/.test(d.text))) issues.push({ kind: "no_value", text: `${f.def.name}: ${text}` });
      }
      const probM = after.match(/^[^[]*?\[(\d+(?:\.\d+)?)%\s*확률\]/) || after.match(/\[(\d+(?:\.\d+)?)%\s*확률\]/);
      out.push(buildOp(c, { kind, name: `-${f.def.name}`, text, chance: probM ? Number(probM[1]) : chance, payload }));
    });
    void offset;
    return out;
  };

  /* 1) 기본 구성요소 */
  // 스킬 호출 줄('[X] 발동', 사용자 2026-12-05) 뒤 같은 대상 머리줄의 조건 없는 줄은 호출되는 스킬의 설명 → op 를 따로 만들지 않고 스킬 호출 op 로
  const callHeaders = new Map<string, string>();
  let callHdr: { hdr: string; id: string } | null = null;
  for (const c of comps.filter((x) => x.section === "base" || !x.section)) {
    const hdr = (c.target_selector_text || "").trim();
    const txt = fixTypos(c.source_text || "").trim();
    if (callHdr && callHdr.hdr !== hdr) callHdr = null;
    if (callHdr && !/별개\s*취급/.test(txt) && !/(?:시|경우|되면)[,，]|(?:발동|보유|사망|적중\s*당할)\s*시/.test(txt)) {
      lines.push(lineOf(c, "call", [callHdr.id]));
      continue;
    }
    const before = ops.map((o) => JSON.stringify(o.payload));
    const added = opsOfComponent(c);
    const call = added.find((o) => o.payload?.effectName === "callSkill" && /callSkill:(?!self)/.test(o.triggerParam || "") && !/연속/.test(o.name));
    if (call && isPassive) {
      callHdr = { hdr, id: call.id };
      callHeaders.set(hdr, call.id);
      // 호출하는 쪽은 자신 (대상은 호출되는 스킬이 고름)
      call.target = "자신";
      call.targetSide = "self";
      call.targetSelector = "self";
      call.targetCount = 1;
    }
    // 새 op 없이 앞 op 칸만 바꾼 줄(방어 무시 등)은 바뀐 op 를 가리킴
    const changed = added.length ? [] : ops.filter((o, i) => before[i] !== JSON.stringify(o.payload)).map((o) => o.id);
    ops.push(...added);
    if (!added.length && callHdr && /별개\s*취급/.test(txt)) {
      lines.push(lineOf(c, "call", [callHdr.id]));
      continue;
    }
    lines.push(lineOf(c, added.length ? "base" : changed.length ? "change" : "none", added.length ? added.map((o) => o.id) : changed));
  }

  /* 2) 강화(upgrade) = 항상 적용, 초월(transcendence N) = N초월부터 */
  /**
   * [피격 N회] 로 터지는 상태이상(밀리아 수정 결정, 사용자 설명 2026-12-05):
   * 대상에게 붙어 피격(타수) N회가 차면 고정 피해 + 쿨타임 증가 디버프를 준다.
   * 감소형(수정 공명 [피격 N회 감소])은 대상에 붙은 그 효과의 남은 횟수를 줄인다.
   */
  const applyCountBurst = () => {
    for (const op of ops) {
      const nm = op.payload?.effectName;
      if (!nm) continue;
      const d = detail.get(nm);
      const burst = d?.text.match(/피격\s*시[^.]*?터지며\s*([\d,]+)\s*고정\s*피해(?:와\s*(\d+)%\s*확률로\s*쿨타임\s*증가\s*(\d+)초)?/);
      const cntM = op.coeffOrValue.match(/\[피격\s*(\d+)회\]/);
      if (burst && cntM) {
        op.opKind = "status_dot";
        const sub = (k: string, kind: MicroOpKind, chance: number, payload: MicroOpPayload): EditableMicroOp => ({
          id: `${op.id}_${k}`,
          queueType: "Interrupt",
          opKind: kind,
          name: k === "burst" ? `-${nm} 폭발 피해` : "-쿨타임 증가",
          target: "효과를 받은 대상",
          chancePct: chance,
          condition: `${nm} 피격 횟수 소진 시`,
          coeffOrValue: d!.text,
          targetSide: "self",
          targetSelector: "self",
          targetCount: 1,
          triggerType: "immediate",
          payload,
        });
        const onExpireOps: EditableMicroOp[] = [
          sub("burst", "damage", 100, { damageKind: "fixed", scalings: [{ basis: "fixed", coeffPct: Number(burst[1].replace(/,/g, "")) }], hits: 1 }),
        ];
        if (burst[3]) onExpireOps.push(sub("cd", "cd_shift", Number(burst[2] || 100), { effectName: "쿨타임 증가", amount: Number(burst[3]) }));
        op.payload = { effectName: nm, durationType: "count", durationValue: Number(cntM[1]), onExpireOps };
        issues.push({ kind: "engine_missing_field", text: `${nm}: 피격 횟수 소진 시 실행(onExpireOps)`, note: op.coeffOrValue });
        continue;
      }
      const decM = op.coeffOrValue.match(/\[피격\s*(\d+)회\s*감소\]/);
      const ref = d?.text.match(/적용된\s*(.+?)의\s*피격\s*횟수/);
      if (decM && ref) {
        op.payload = { effectName: nm, requireTargetStatus: ref[1].trim(), amount: Number(decM[1]), valueUnit: "count" };
        issues.push({ kind: "engine_missing_field", text: `${nm}: ${ref[1].trim()} 남은 피격 횟수 감소`, note: op.coeffOrValue });
      }
    }
  };

  const applyMod = (c: RawComp, level: 0 | 2 | 6 | 12) => {
    const text = fixTypos(c.source_text || "").trim();
    // 호출되는 스킬 설명 아래의 강화·초월 줄(선란 패시브 '대상 수 변경: 적군 4명'): 그 스킬 자체의 강화·초월이라 여기 op 를 바꾸지 않음
    const callIdSet = new Set(callHeaders.values());
    const callId =
      callHeaders.get((c.target_selector_text || "").trim()) ??
      // 초월 단락에 머리줄이 없어 '자신'으로 읽힌 '대상 수 변경: 적군 N명': 남은 적 대상 op 가 없으면 호출 스킬의 것
      (callIdSet.size && /대상\s*수\s*변경\s*[:：]\s*적군/.test(text) && !ops.some((o) => o.targetSide === "enemy" && !callIdSet.has(o.id))
        ? [...callIdSet][0]
        : // 초월 '효과 추가: 관통 / 각 공격마다 …' 인데 남은 피해 op 가 없으면 호출 스킬의 초월 (아일린 청천벽력·진)
        callIdSet.size && level > 0 && /관통|방어\s*무시|각\s*공격\s*마다/.test(text) && !ops.some((o) => (o.opKind === "damage" || o.opKind === "conditional_bonus_damage") && !callIdSet.has(o.id))
        ? [...callIdSet][0]
        : undefined);
    if (callId && (!/효과\s*추가/.test(text) || !callHeaders.get((c.target_selector_text || "").trim()))) {
      lines.push(lineOf(c, "call", [callId]));
      return;
    }
    // 쌍점 빠진 머리 ('효과 상승 모든 공격력 감소 9%', 플라튼 기본 공격 강화)
    const text1 = text.replace(/^((?:효과|턴|확률|피해량|횟수|회복량)\s*(?:상승|변경|추가))\s+(?=[^\s:：])/, "$1 : ");
    const m = text1.match(/^([^:：]+?)\s*[:：]\s*(.*)$/);
    const head = m ? m[1].trim() : "";
    let body = m ? m[2].trim() : text;
    // 'X 소모 시, …' (스쿨드 6초월 '운명의 실 소모 시, 디버프 해제 3개'): 모아서 터지는 고유 중첩 op 의 터질 때 효과 수치 (사용자 2026-12-06)
    // 전엔 새 op(전투 시작 시)로 만들어져 개전에 실행됐음
    const burstM = body.match(/^([^,\[\]:：]+?)\s*소모\s*시\s*,\s*(.+)$/);
    const burstHost = burstM ? [...ops].reverse().find((o) => o.opKind === "resource_stack" && String(o.payload?.effectName || "").replace(/\s+/g, "") === burstM[1].replace(/\s+/g, "")) : undefined;
    if (burstM && burstHost) {
      const np: MicroOpPayload = {};
      const nm = burstM[2].match(/무효화\s*\[?\s*피격\s*(\d+)\s*회/);
      const dm = burstM[2].match(/디버프\s*해제\s*(\d+)\s*개/);
      if (nm) np.burstNullify = Number(nm[1]);
      if (dm) np.burstDispel = Number(dm[1]);
      if (level === 0) burstHost.payload = { ...(burstHost.payload || {}), ...np };
      else {
        const o = burstHost;
        const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
        o.variants = pushVariant(o.variants, {
          minTranscendence: level,
          name: o.name,
          target: prev?.target ?? o.target,
          chancePct: prev?.chancePct ?? o.chancePct,
          condition: o.condition,
          coeffOrValue: text,
          targetSide: prev?.targetSide ?? o.targetSide,
          targetSelector: prev?.targetSelector ?? o.targetSelector,
          targetCount: prev?.targetCount ?? o.targetCount,
          triggerType: o.triggerType,
          triggerCount: o.triggerCount,
          triggerParam: o.triggerParam,
          maxPerBattle: o.maxPerBattle,
          payload: { ...((prev?.payload ?? o.payload) || {}), ...np },
        });
        if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
      }
      lines.push(lineOf(c, "change", [burstHost.id]));
      return;
    }
    // '효과 상승: 해당 스킬의 직접 피해로 적군 처치 시 [검무] 쿨타임 초기화' (차해인 6초월): 처치 시 쿨 감소 op 의 초월 variant (사용자 2026-12-06, 탄지로 2스와 같은 op)
    const killCdUp = level > 0 ? body.match(/처치\s*시.*?쿨타임\s*(초기화|감소\s*(\d+)\s*초)/) : null;
    const killCdHost = killCdUp ? ops.find((o) => o.opKind === "cd_shift" && o.triggerType === "on_kill") : undefined;
    if (killCdUp && killCdHost) {
      const o = killCdHost;
      const reset = killCdUp[1] === "초기화";
      const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
      o.variants = pushVariant(o.variants, {
        minTranscendence: level,
        name: reset ? "-쿨타임 초기화" : o.name,
        target: prev?.target ?? o.target,
        chancePct: prev?.chancePct ?? o.chancePct,
        condition: o.condition,
        coeffOrValue: text,
        targetSide: prev?.targetSide ?? o.targetSide,
        targetSelector: prev?.targetSelector ?? o.targetSelector,
        targetCount: prev?.targetCount ?? o.targetCount,
        triggerType: o.triggerType,
        triggerCount: o.triggerCount,
        triggerParam: o.triggerParam,
        maxPerBattle: o.maxPerBattle,
        payload: { ...((prev?.payload ?? o.payload) || {}), effectName: reset ? "쿨타임 초기화" : "쿨타임 감소", amount: reset ? -999 : -Number(killCdUp[2]) },
      });
      if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
      lines.push(lineOf(c, "change", [o.id]));
      return;
    }
    // '효과 상승: [레벨업] 최대 40레벨 증가' (성진우 2초월): 레벨 증가 op 들의 최대 레벨 variant
    const lvCap = body.match(/^\[?([^\]\d]+?)\]?\s*최대\s*(\d+)\s*레벨\s*증가$/);
    const lvHosts = lvCap ? ops.filter((o) => o.opKind === "resource_stack" && o.payload?.effectName === lvCap[1].trim() && o.payload?.maxStacks !== undefined) : [];
    if (lvCap && lvHosts.length) {
      for (const o of lvHosts) {
        const np: MicroOpPayload = { maxStacks: Number(lvCap[2]) };
        if (level === 0) {
          o.payload = { ...(o.payload || {}), ...np };
          continue;
        }
        const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
        o.variants = pushVariant(o.variants, {
          minTranscendence: level,
          name: o.name,
          target: prev?.target ?? o.target,
          chancePct: prev?.chancePct ?? o.chancePct,
          condition: o.condition,
          coeffOrValue: text,
          targetSide: prev?.targetSide ?? o.targetSide,
          targetSelector: prev?.targetSelector ?? o.targetSelector,
          targetCount: prev?.targetCount ?? o.targetCount,
          triggerType: o.triggerType,
          triggerCount: o.triggerCount,
          triggerParam: o.triggerParam,
          maxPerBattle: o.maxPerBattle,
          payload: { ...((prev?.payload ?? o.payload) || {}), ...np },
        });
        if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
      }
      lines.push(lineOf(c, "change", lvHosts.map((o) => o.id)));
      return;
    }
    // '효과 상승 : 적군 사망 시, 불굴 효과의 피격 횟수 2회 증가' (탄지로 2초월): 불굴 op 의 gainOnEnemyDeath (기본 = 상세 '1회만큼 증가')
    const indoUp = body.match(/^적군\s*사망\s*시\s*,?\s*불굴\s*효과의\s*피격\s*횟수\s*(\d+)\s*회\s*증가/);
    const indoHost = indoUp ? ops.find((o) => o.opKind === "survival" && o.payload?.effectName === "불굴") : undefined;
    if (indoUp && indoHost) {
      const np: MicroOpPayload = { gainOnEnemyDeath: Number(indoUp[1]) };
      if (level === 0) indoHost.payload = { ...(indoHost.payload || {}), ...np };
      else {
        const o = indoHost;
        const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
        o.variants = pushVariant(o.variants, {
          minTranscendence: level,
          name: o.name,
          target: prev?.target ?? o.target,
          chancePct: prev?.chancePct ?? o.chancePct,
          condition: o.condition,
          coeffOrValue: text,
          targetSide: prev?.targetSide ?? o.targetSide,
          targetSelector: prev?.targetSelector ?? o.targetSelector,
          targetCount: prev?.targetCount ?? o.targetCount,
          triggerType: o.triggerType,
          triggerCount: o.triggerCount,
          triggerParam: o.triggerParam,
          maxPerBattle: o.maxPerBattle,
          payload: { ...((prev?.payload ?? o.payload) || {}), ...np },
        });
        if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
      }
      lines.push(lineOf(c, "change", [indoHost.id]));
      return;
    }
    // '효과 변경 : 전투 시작 시 내비치는 세계 [상시]' (탄지로 6초월): 같은 효과 op 의 발동 조건만 바뀜 → 그 op 의 초월 variant (사용자 2026-12-06)
    if (m && /효과\s*변경/.test(head) && level > 0) {
      const host = [...ops].reverse().find((o) => {
        const nm = String(o.payload?.effectName || "");
        const at = nm ? body.indexOf(nm) : -1;
        return at > 0 && /시\s*,?\s*\[?$/.test(body.slice(0, at).trim());
      });
      if (host) {
        const nm = String(host.payload!.effectName);
        const prefix = body.slice(0, body.indexOf(nm)).replace(/[\s,\[]+$/, "").trim();
        const tr = readTrigger({ ...c, conditions: [] }, `${prefix}, ${body.slice(body.indexOf(nm))}`);
        if (tr.triggerType && tr.triggerType !== host.triggerType) {
          const o = host;
          const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
          o.variants = pushVariant(o.variants, {
            minTranscendence: level,
            name: o.name,
            target: prev?.target ?? o.target,
            chancePct: prev?.chancePct ?? o.chancePct,
            condition: prefix,
            coeffOrValue: text,
            targetSide: prev?.targetSide ?? o.targetSide,
            targetSelector: prev?.targetSelector ?? o.targetSelector,
            targetCount: prev?.targetCount ?? o.targetCount,
            triggerType: tr.triggerType,
            triggerCount: tr.triggerCount,
            // 빈 글자로 덮어야 저장(JSON) 뒤에도 원래 발동 칸(on_indomitable)이 남지 않음
            triggerParam: tr.triggerParam ?? "",
            maxPerBattle: tr.maxPerBattle,
            payload: { ...((prev?.payload ?? o.payload) || {}) },
          });
          if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
          lines.push(lineOf(c, "change", [o.id]));
          return;
        }
      }
    }
    // 머리 없는 줄: 대상 머리줄만 있으면(유이 '자신') 효과 없음. 같은 대상·같은 효과 op 가 이미 있으면 새 op 가 아니라 그 op 의 수치 변경
    // (비스킷 '보스 대상 피해량 증가 40%', 라니아 '마법 공격력의 120%만큼 1회 피해', 제인 '위장 [3턴 지속]')
    if (!m) {
      if (/^(자신|모든\s*아군|모든\s*적군|아군|적군)(\s*\d+\s*명)?$/.test(body)) {
        lines.push(lineOf(c, "none", []));
        return;
      }
      const seq0 = seq;
      const cand = opsOfComponent(c, body);
      const same = (n: EditableMicroOp, o: EditableMicroOp) =>
        o.opKind === n.opKind &&
        o.target === n.target &&
        (n.opKind === "damage"
          ? o.payload?.damageKind === n.payload?.damageKind && o.triggerType === n.triggerType
          : !!n.payload?.effectName && o.payload?.effectName === n.payload.effectName);
      const pairs = cand.map((n) => [n, [...ops].reverse().find((o) => same(n, o))] as const);
      if (cand.length && pairs.every(([, o]) => o)) {
        seq = seq0;
        const hasProb = /\[\d+(?:\.\d+)?%\s*확률\]/.test(body);
        for (const [n, o0] of pairs) {
          const o = o0!;
          const np = Object.fromEntries(Object.entries(n.payload || {}).filter(([, x]) => x !== undefined)) as MicroOpPayload;
          if (level === 0) {
            o.payload = { ...(o.payload || {}), ...np };
            if (hasProb) o.chancePct = n.chancePct;
            continue;
          }
          const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
          o.variants = pushVariant(o.variants, {
            minTranscendence: level,
            name: o.name,
            target: prev?.target ?? o.target,
            chancePct: hasProb ? n.chancePct : prev?.chancePct ?? o.chancePct,
            condition: o.condition,
            coeffOrValue: text,
            targetSide: prev?.targetSide ?? o.targetSide,
            targetSelector: prev?.targetSelector ?? o.targetSelector,
            targetCount: prev?.targetCount ?? o.targetCount,
            triggerType: o.triggerType,
            triggerCount: o.triggerCount,
            triggerParam: o.triggerParam,
            maxPerBattle: o.maxPerBattle,
            payload: { ...((prev?.payload ?? o.payload) || {}), ...np },
          });
          if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
        }
        lines.push(lineOf(c, "change", pairs.map(([, o]) => o!.id)));
        return;
      }
      seq = seq0;
    }
    const addLike = /추가$/.test(head) || !m || /^(자신|모든\s*아군|모든\s*적군|아군|적군)$/.test(head);
    // "효과 추가 : 방어 무시" (수치 없으면 상세내용 %) = 피해 op 의 ignoreDefensePct (초월이면 variant)
    const ignM = body.match(/^방어\s*무시(?:\s*효율\s*증가)?(?:\s*(\d+)%)?$|^관통$/); // 백룡 6초월 '방어 무시 효율 증가 65%' = 방어 무시 40→65 (사용자 확인 2026-12-06)
    if (ignM) {
      const pierce = /^관통$/.test(body);
      const pct = pierce ? 1 : Number(ignM[1] ?? detail.get("방어 무시")?.pct ?? 0);
      const patch: MicroOpPayload = pierce ? { piercing: true } : { ignoreDefensePct: pct };
      // 피해 op 가 있으면 피해 op 에만: 조건부 추가 피해는 같은 타격 계수에 더해져 방어 무시가 이미 적용됨 (오르카 최후통첩, 사용자 2026-12-06)
      const mains = ops.filter((o) => o.opKind === "damage");
      const dmgs = mains.length ? mains : ops.filter((o) => o.opKind === "conditional_bonus_damage");
      if (pct && dmgs.length) {
        for (const o of dmgs) {
          if (level === 0) {
            o.payload = { ...(o.payload || {}), ...patch };
            continue;
          }
          const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
          o.variants = pushVariant(o.variants, 
            {
              minTranscendence: level,
              name: o.name,
              target: prev?.target ?? o.target,
              chancePct: prev?.chancePct ?? o.chancePct,
              condition: o.condition,
              coeffOrValue: text,
              targetSide: prev?.targetSide ?? o.targetSide,
              targetSelector: prev?.targetSelector ?? o.targetSelector,
              targetCount: prev?.targetCount ?? o.targetCount,
              triggerType: o.triggerType,
              triggerCount: o.triggerCount,
              triggerParam: o.triggerParam,
              maxPerBattle: o.maxPerBattle,
              payload: { ...(prev?.payload || o.payload || {}), ...patch },
            },
          );
          if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
        }
        lines.push(lineOf(c, "change", dmgs.map((o) => o.id)));
        return;
      }
    }
    // "처형 대상 동일 열 전체로 확장" = 처형 op 의 대상 변경 (새 처형 op 아님)
    if (/^처형\s*대상\s*.*?동일\s*열\s*전체로\s*확장$/.test(body)) {
      const exs = ops.filter((o) => o.opKind === "execute");
      if (exs.length) {
        for (const o of exs) {
          const tg = { target: "주 대상과 같은 열 적군", targetSide: "enemy" as const, targetSelector: "all" as const, targetCount: 5, targetFilter: "주 대상과 같은 열" };
          if (level === 0) {
            Object.assign(o, tg);
            continue;
          }
          const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
          o.variants = pushVariant(o.variants, 
            { minTranscendence: level, name: o.name, chancePct: o.chancePct, condition: o.condition, coeffOrValue: text, triggerType: o.triggerType, triggerCount: o.triggerCount, triggerParam: o.triggerParam, maxPerBattle: o.maxPerBattle, payload: { ...(prev?.payload || o.payload || {}) }, ...tg },
          );
          if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
        }
        lines.push(lineOf(c, "change", exs.map((o) => o.id)));
        return;
      }
    }
    // "피해량 추가: … 시 각 공격마다 … 추가 피해" = 새 조건부 추가 피해 (린 용린성하)
    const newBonus = /^피해량\s*추가/.test(head) && /추가\s*피해/.test(body) && /(시|경우|마다)\s/.test(body);
    if ((addLike && !/^피해량\s*추가/.test(head)) || newBonus) {
      const added = opsOfComponent(c, body);
      for (const op of added) op.transcendenceTag = level === 0 ? "upgrade" : (`t${level}_add` as EditableMicroOp["transcendenceTag"]);
      ops.push(...added);
      lines.push(lineOf(c, "add", added.map((o) => o.id)));
      return;
    }
    // 값 바꾸기: 대상 op 찾기 (효과 이름 → 같은 이름 op, 피해량 → damage op)
    const effs = findEffects(body.replace(/\s*최대\s*증가\s*수치.*$/, " 증가").replace(/\s*효과\s*(\d)/, " $1"));
    const pick = (pred: (o: EditableMicroOp) => boolean) => [...ops].reverse().find(pred);
    // 조건 글이 가장 많이 겹치는 조건부 추가 피해 op
    const bestBonus = (b: string, main?: EditableMicroOp) => {
      const words = (x: string) => new Set(x.replace(/[\d.,%]+/g, " ").split(/[\s\[\]()]+/).filter((w) => w.length >= 2));
      const bw = words(b);
      let best: EditableMicroOp | undefined;
      let score = -1;
      for (const o of ops)
        if ((o.opKind === "conditional_bonus_damage" || o.opKind === "damage") && o !== main) {
          const sc = [...words(o.coeffOrValue)].filter((w) => bw.has(w)).length;
          if (sc > score) (best = o), (score = sc);
        }
      return best;
    };
    let target: EditableMicroOp | undefined;
    // 대상 수 변경: 같은 대상 줄의 op 전부에 적용 (주 피해와 그 디버프가 함께 바뀜)
    if (/대상\s*수/.test(head)) {
      const hdr = (c.target_selector_text || "").trim();
      const main = ops.find((o) => o.opKind === "damage") ?? ops.find((o) => o.targetSide === "enemy") ?? ops[0];
      // "빙극 효과 대상 적군 3명" = 그 효과 op 만
      const effOnly = body.match(/^(.+?)\s*효과\s*대상\s*(.+)$/);
      if (effOnly) body = effOnly[2].trim();
      const bodySide = parseTarget(body).side;
      const sideOk = (o: EditableMicroOp) => o.targetSelector !== "self" && (!/적군|아군/.test(body) || o.targetSide === bodySide);
      let pool = effOnly
        ? ops.filter((o) => o.payload?.effectName && o.payload.effectName.replace(/\s+/g, "") === effOnly[1].replace(/\s+/g, "") && sideOk(o))
        : ops.filter((o) => o.target === hdr && o.transcendenceTag !== "upgrade" && sideOk(o));
      if (!pool.length && !effOnly) {
        // 머리줄이 틀린 데이터(헬레니아 각성 '자신' 아래 '대상 수 변경: 현재 생명력이 가장 낮은 아군 3명'): 수만 다른 같은 대상 op
        const strip = (x: string) => x.replace(/\d+\s*명/, "").replace(/\s+/g, "");
        pool = ops.filter((o) => o.transcendenceTag !== "upgrade" && strip(o.target || "") === strip(body) && o.targetSelector !== "self");
      }
      if (!pool.length && !effOnly) pool = ops.filter((o) => o.target === main?.target && sideOk(o));
      if (!pool.length) {
        issues.push({ kind: "unmapped_upgrade", text, note: head });
        lines.push(lineOf(c, "none", []));
        return;
      }
      const tg0 = parseTarget(body, pool[0].targetSide);
      // '대상 수 변경: 적군 4명' 처럼 수만 적힌 줄은 고르는 방식(후열 우선·버프 많은 순 등)을 그대로 두고 수만 바꿈 (사용자 확인 2026-12-05 선란)
      const plainCount = /^(?:적군|아군)\s*\d+명$/.test(body.replace(/\s+/g, " ").trim());
      const keepSel = (o: EditableMicroOp) => plainCount && o.targetSelector && !["single", "n_random", "all", "self"].includes(o.targetSelector);
      for (const o of pool) {
        const tg = keepSel(o) ? { ...tg0, selector: o.targetSelector as typeof tg0.selector } : tg0;
        if (level === 0) {
          o.target = body;
          o.targetSide = tg.side;
          o.targetSelector = tg.selector;
          o.targetCount = tg.count;
          continue;
        }
        const prev = o.variants?.length ? o.variants[o.variants.length - 1] : undefined;
        o.variants = pushVariant(o.variants, 
          {
            minTranscendence: level,
            name: o.name,
            target: body,
            chancePct: prev?.chancePct ?? o.chancePct,
            condition: o.condition,
            coeffOrValue: text,
            targetSide: tg.side,
            targetSelector: tg.selector,
            targetCount: tg.count,
            triggerType: o.triggerType,
            triggerCount: o.triggerCount,
            triggerParam: o.triggerParam,
            maxPerBattle: o.maxPerBattle,
            payload: { ...(prev?.payload || o.payload || {}) },
          },
        );
        if (o.transcendenceTag === "base") o.transcendenceTag = "t_variant";
      }
      lines.push(lineOf(c, "change", pool.map((o) => o.id)));
      return;
    }
    if (/^(치명타|약점\s*공격)\s*확률\s*100%\s*추가\s*적용|^치명타\s*피해\s*\d+%\s*추가\s*적용/.test(body)) {
      target = pick((o) => o.opKind === "damage");
    } else if (/피해량|회복량/.test(head) || /피해량\s*추가/.test(head)) {
      // 피해 op 가 여러 대상(주 대상 / 같은 열 등)으로 나뉘면 강화 줄 머리줄과 같은 대상의 op 만 본다
      const dmgAll = ops.filter((o) => o.opKind === "damage" || o.opKind === "conditional_bonus_damage");
      const hdr = (c.target_selector_text || "").trim();
      const sameT = dmgAll.filter((o) => o.target === hdr);
      const scoped = sameT.length && sameT.length < dmgAll.length ? sameT : null;
      // 조건이 붙은 강화 줄(대상이 [감전]일 경우, [귀면] 3중첩당, 약점 공격 피해 발생 시 등)은 주 피해가 아닌 그 조건의 피해 op 로
      const condLike = /경우|중첩당|\[[^\]]+\]\s*상태|이하일|이상일|발생\s*시|시\s*각\s*공격/.test(body);
      const main = dmgAll.find((o) => o.opKind === "damage" && o.triggerType === "immediate") ?? dmgAll[0];
      // '고정 피해 1,485'(% 없음) = 고정 피해 op (머리줄이 틀리게 붙은 발리스타 2초월도)
      const fixedOp = /고정\s*피해\s*[\d,]+(?:\.\d+)?(?!\s*[\d,.]*%)/.test(body)
        ? pick((o) => (o.opKind === "damage" || o.opKind === "conditional_bonus_damage") && !!o.payload?.scalings?.some((x) => x.basis === "fixed"))
        : undefined;
      target = fixedOp
        ? fixedOp
        : /회복량/.test(head) || /^생명력\s*회복량/.test(body)
        ? (/지속\s*회복/.test(body) ? pick((o) => o.payload?.effectName === "지속 회복") : pick((o) => o.opKind === "heal" && o.payload?.effectName !== "지속 회복")) ?? pick((o) => o.opKind === "heal")
        : scoped
        ? scoped[scoped.length - 1]
        : condLike && dmgAll.some((o) => o !== main)
        ? bestBonus(body, main)
        : /회복량/.test(head)
        ? pick((o) => o.opKind === "heal")
        : /추가/.test(head) || /고정\s*피해/.test(body)
        ? pick((o) => o.opKind === "conditional_bonus_damage") ?? pick((o) => o.opKind === "damage")
        : ops.find((o) => o.opKind === "damage" && o.triggerType === "immediate") ?? pick((o) => o.opKind === "damage" || o.opKind === "conditional_bonus_damage");
    } else if (/라운드당\s*발동\s*최대\s*횟수\s*(\d+)회/.test(body)) {
      const call = pick((o) => o.payload?.effectName === "callSkill");
      if (call) {
        const n = Number(body.match(/라운드당\s*발동\s*최대\s*횟수\s*(\d+)회/)![1]);
        if (level === 0) call.maxPerRound = n;
        else call.triggerParam = `${call.triggerParam || ""} · ${level}초월부터 라운드당 ${n}회`;
        lines.push(lineOf(c, "change", [call.id]));
        return;
      }
    } else if (effs.length) {
      const nm = effs[0].def.name;
      // 같은 효과 op 가 여러 대상이면 강화 줄 머리줄과 같은 대상 op (초선 패시브 '자신' 보호막 45% / '아군 2명' 보호막 22%)
      const hdrT = (c.target_selector_text || "").trim();
      target = pick((o) => o.payload?.effectName === nm && o.target === hdrT) ?? pick((o) => o.payload?.effectName === nm);
    } else if (pick((o) => !!o.payload?.effectName && body.replace(/[\[\]]/g, "").startsWith(String(o.payload.effectName)))) {
      // 효과 사전에 없는 고유 효과 op ('턴 상승 : 저격 자세 지속 12턴', 쥬피 6초월)
      target = pick((o) => !!o.payload?.effectName && body.replace(/[\[\]]/g, "").startsWith(String(o.payload.effectName)));
    } else if (/대상\s*수/.test(head)) {
      target = pick((o) => o.targetSide === "enemy" || o.targetSide === "ally");
    } else if (/쿨타임\s*감소/.test(head)) {
      lines.push(lineOf(c, "skill", []));
      return; // 스킬 쿨타임은 op 가 아니라 스킬 칸
    }
    if (!target) {
      issues.push({ kind: "unmapped_upgrade", text, note: head || undefined });
      lines.push(lineOf(c, "none", []));
      return;
    }
    const v: Partial<MicroOpVariant> = {};
    // 초월 줄은 앞 단계 변형 값에 이어서 바꿈 (2초월 수치 상승 + 6초월 턴 상승이면 6초월에 둘 다)
    const prevVar = level > 0 && target.variants?.length ? target.variants[target.variants.length - 1] : undefined;
    const pay: MicroOpPayload = { ...((prevVar?.payload ?? target.payload) || {}) };
    const probInBody = body.match(/\[(\d+(?:\.\d+)?)%\s*확률\]/);
    const pct = body.replace(/\[\d+(?:\.\d+)?%\s*확률\]/g, "").match(/(\d+(?:\.\d+)?)%/);
    const fixedUp = body.match(/고정\s*피해\s*([\d,]+(?:\.\d+)?)%?/);
    const unitM = body.match(/(\d+)\s*(초|개|턴|회)/);
    const sureU = body.match(/^(치명타|약점\s*공격)\s*확률\s*100%\s*추가\s*적용/);
    if (probInBody && !/확률\s*(?:증가|감소)/.test(body)) v.chancePct = Number(probInBody[1]);
    const turnInBody = !/턴/.test(head) && (body.match(/\[(\d+)턴\s*지속\]/) || body.match(/지속\s*(\d+)턴/));
    const capM = body.match(/최대\s*증가\s*수치\s*([\d,]+(?:\.\d+)?)/);
    const applyCntM = body.match(/(?:적용|타격)\s*횟수(?:\s*증가)?\s*(\d+)회/);
    const gaugeM = target.opKind === "awakening_gauge" && body.match(/(\d+)\s*$/);
    if (turnInBody) pay.durationValue = Number(turnInBody[1]);
    // '횟수 상승 : 생명력 회복 (전투당 3회 발동)' = 발동 횟수 제한 (플라튼, 회복 수치 아님)
    const perBattleM = body.match(/전투당\s*(\d+)\s*회/);
    // '효과 변경 : 수면이 … 해제되는 [깊은 수면] 으로 변경' = 효과 이름만 바뀜 (30% 는 해제 조건, 연희)
    const renameM = /효과\s*변경/.test(head) ? body.match(/\[([^\]]+)\]\s*(?:으로|로)\s*변경\s*$/) : null;
    // '효과 상승 : 석화 확률 60%' = 석화를 거는 확률 (효과 이름 자체에 '확률'이 든 치명타 확률 증가 등은 수치)
    const effProbM = body.match(/^(.+?)\s*확률\s*(\d+(?:\.\d+)?)%$/);
    const sqz = (x: string) => x.replace(/\s+/g, "");
    const hpUpM = body.match(HP_RATIO_UP_RE);
    if (hpUpM && pay.scalings) {
      // '피해량 추가: 대상이 [물리 취약] 보유 시 대상의 현재 생명력에 비례해 최대 100%만큼 피해량 증가' = 피해 op 의 HP 비례 칸 (이브 각성기)
      pay.hpRatioUpMaxPct = Number(hpUpM[1]);
      const rq = body.match(/대상이\s*\[([^\]]+)\]\s*(?:보유|상태)/);
      if (rq) pay.hpRatioUpReq = rq[1].trim();
    } else if (effProbM && target.payload?.effectName && sqz(effProbM[1]) === sqz(target.payload.effectName)) {
      v.chancePct = Number(effProbM[2]);
    } else if (perBattleM) {
      v.maxPerBattle = Number(perBattleM[1]);
    } else if (renameM) {
      pay.effectName = renameM[1].trim();
      v.name = `-${renameM[1].trim()}`;
    } else if (capM) {
      pay.amount = Number(capM[1].replace(/,/g, ""));
    } else if (applyCntM) {
      if (pay.scalings) pay.hits = Number(applyCntM[1]);
      else pay.stacksPerApply = Number(applyCntM[1]);
    } else if (gaugeM) {
      pay.amount = Number(gaugeM[1]);
    } else if (fixedUp && pay.scalings?.length) {
      // '고정 피해 1,285'(% 없음) = 고정 피해 op 의 값 (기본 '775만큼 1회 고정 피해')
      const fi = pay.scalings.findIndex((x) => x.basis === "fixed");
      const at = fi >= 0 ? fi : 0;
      pay.scalings = pay.scalings.map((x, i) => (i === at ? { ...x, coeffPct: Number(fixedUp[1].replace(/,/g, "")) } : x));
    } else if (/피격\s*횟수\s*(\d+)회/.test(body) && (pay.durationType === "count" || pay.requireTargetStatus)) {
      const n = Number(body.match(/피격\s*횟수\s*(\d+)회/)![1]);
      if (pay.durationType === "count") pay.durationValue = n;
      else pay.amount = n;
    } else if (/^치명타\s*피해\s*(\d+)%\s*추가\s*적용/.test(body) && pay.scalings) {
      pay.critDmgBonusPct = Number(body.match(/^치명타\s*피해\s*(\d+)%/)![1]);
    } else if (sureU && (target.opKind === "damage" || target.opKind === "conditional_bonus_damage")) {
      Object.assign(pay, sureU[1] === "치명타" ? { critRateBonusPct: 100 } : { weakRateBonusPct: 100 });
    } else if (unitM && ["cd_shift", "buff_dispel", "debuff_dispel", "turn_reduce", "turn_extend"].includes(target.opKind)) {
      const sign = target.opKind === "cd_shift" && (pay.amount ?? 0) < 0 ? -1 : 1;
      pay.amount = sign * Number(unitM[1]);
    } else if (/확률/.test(head)) {
      const pm = body.match(/\[(\d+(?:\.\d+)?)%\s*확률\]/) || pct;
      if (pm) v.chancePct = Number(pm[1]);
    } else if (/턴/.test(head)) {
      const tm = body.match(/(\d+)턴/);
      if (tm) pay.durationValue = Number(tm[1]);
    } else if (/횟수/.test(head)) {
      const cm = body.match(/(\d+)회/);
      if (cm) {
        if (pay.scalings) pay.hits = Number(cm[1]);
        else pay.value = Number(cm[1]);
      }
    } else if (/대상\s*수/.test(head)) {
      const tg = parseTarget(body, target.targetSide);
      v.target = body;
      v.targetSide = tg.side;
      v.targetSelector = tg.selector;
      v.targetCount = tg.count;
    } else if (/피해량/.test(head) && pay.scalings) {
      const tms = [...body.matchAll(/((?:대상(?:의)?\s*|시전자\s*)?(?:(?:물리\s*|마법\s*)?공격력|방어력|최대\s*생명력))(?:의)?\s*(\d+(?:\.\d+)?)%/g)];
      if (tms.length) {
        const next = [...pay.scalings];
        for (const tm of tms) {
          const b = basisOf(tm[1]);
          const idx = next.findIndex((s) => s.basis === b || (["atk", "phys_atk", "magic_atk"].includes(s.basis) && ["atk", "phys_atk", "magic_atk"].includes(b)));
          if (idx >= 0) next[idx] = { ...next[idx], coeffPct: Number(tm[2]) };
          else next.push({ basis: b, coeffPct: Number(tm[2]) });
        }
        pay.scalings = next;
      } else if (pct) issues.push({ kind: "unmapped_upgrade", text, note: "피해량 기준 못 찾음" });
    } else if (pct) {
      if (target.opKind === "heal" || target.opKind === "shield") {
        const bm = body.match(/((?:최대\s*생명력|방어력|물리\s*공격력|마법\s*공격력|공격력))의\s*(\d+(?:\.\d+)?)%/);
        if (bm) {
          pay.basis = basisOf(bm[1]);
          pay.value = Number(bm[2]);
        } else pay.value = Number(pct[1]);
      } else pay.value = Number(pct[1]);
    } else if (!probInBody && !turnInBody) {
      issues.push({ kind: "unmapped_upgrade", text, note: head });
      lines.push(lineOf(c, "none", []));
      return;
    }
    if (level === 0) {
      // 강화는 항상 적용: 값을 바로 덮는다. 덮기 전 값은 upgradeBase 에 남겨 스킬 강화 OFF 때 엔진이 되돌려 쓴다
      if (!target.upgradeBase)
        target.upgradeBase = {
          name: target.name,
          target: target.target,
          targetSide: target.targetSide,
          targetSelector: target.targetSelector,
          targetCount: target.targetCount,
          chancePct: target.chancePct,
          maxPerBattle: target.maxPerBattle,
          payload: target.payload ? JSON.parse(JSON.stringify(target.payload)) : undefined,
        };
      if (v.chancePct !== undefined) target.chancePct = v.chancePct;
      if (v.maxPerBattle !== undefined) target.maxPerBattle = v.maxPerBattle;
      if (v.name) target.name = v.name;
      if (v.targetSelector) {
        target.target = v.target!;
        target.targetSide = v.targetSide;
        target.targetSelector = v.targetSelector;
        target.targetCount = v.targetCount;
      }
      target.payload = pay;
      lines.push(lineOf(c, "change", [target.id]));
      return;
    }
    const prev = target.variants?.length ? target.variants[target.variants.length - 1] : undefined;
    const variant: MicroOpVariant = {
      minTranscendence: level,
      name: v.name ?? prev?.name ?? target.name,
      target: v.target ?? prev?.target ?? target.target,
      chancePct: v.chancePct ?? prev?.chancePct ?? target.chancePct,
      condition: target.condition,
      coeffOrValue: text,
      targetSide: v.targetSide ?? prev?.targetSide ?? target.targetSide,
      targetSelector: v.targetSelector ?? prev?.targetSelector ?? target.targetSelector,
      targetCount: v.targetCount ?? prev?.targetCount ?? target.targetCount,
      triggerType: target.triggerType,
      triggerCount: target.triggerCount,
      triggerParam: target.triggerParam,
      maxPerBattle: v.maxPerBattle ?? prev?.maxPerBattle ?? target.maxPerBattle,
      payload: { ...(prev?.payload || {}), ...pay },
    };
    target.variants = pushVariant(target.variants, variant);
    if (target.transcendenceTag === "base") target.transcendenceTag = "t_variant";
    lines.push(lineOf(c, "change", [target.id]));
  };
  applyCountBurst();
  for (const c of comps.filter((x) => x.section === "upgrade")) applyMod(c, 0);
  for (const lv of [2, 6, 12] as const) for (const c of comps.filter((x) => x.section === "transcendence" && Number(x.section_level) === lv)) applyMod(c, lv);

  // '~시 아래 효과 부여' 머리줄 밑 op 는 별개 enqueue (사용자 규칙 2026-12-05). 생명력 고정·행동 제어 면역도 마찬가지
  {
    const below = belowEffectLines(raw);
    if (below.length)
      for (const op of ops)
        if (isBelowEffectOpText(below, op)) {
          op.payload = { ...(op.payload ?? {}), belowEffect: true };
          if (op.queueType === "Interrupt") op.queueType = "Enqueue";
        }
  }
  // 액티브 스킬 '적군 사망 시 스킬 쿨타임 초기화' (탄지로 2스) = 이 스킬로 처치 시 (엔진 규칙: 직접 대상 처치, 차해인 검무와 같은 op 형태, 사용자 2026-12-06)
  if (!isPassive)
    for (const op of ops)
      if (op.opKind === "cd_shift" && op.triggerType === "condition" && /^on_enemy_death(?::1)?$/.test(op.triggerParam || "") && (op.targetSide === "self" || op.targetSelector === "self")) {
        op.triggerType = "on_kill";
        op.triggerParam = undefined;
        op.triggerCount = undefined;
        for (let i = issues.length - 1; i >= 0; i--) if (issues[i].kind === "engine_missing_trigger" && /^on_enemy_death/.test(issues[i].text) && /쿨타임\s*초기화/.test(issues[i].note || "")) issues.splice(i, 1);
      }
  // 스킬 변환 (사용자 2026-12-06 'DB화'): 효과 상세가 '스킬이 변환/변경' 인 효과 = skill_transform op
  //  변신(델론즈 각성기) = '변신 중' 스킬들, 분신(손오공) = '기본 공격(분신)'·'환.X', 변환(쥬피) = '[X]에서 [Y]로'
  for (const op of ops) {
    const nm = String(op.payload?.effectName || op.name.replace(/^-/, "")).trim();
    const d = nm ? detail.get(nm)?.text || "" : "";
    if (!/스킬이\s*(?:변환|변경)/.test(d)) continue;
    const toM = d.match(/\[([^\]]+)\]에서\s*\[([^\]]+)\]로\s*스킬이\s*변환/);
    const mode: "변신" | "분신" | "변환" = toM ? "변환" : nm === "변신" || /변신합니다/.test(d) ? "변신" : "분신";
    const sib = input.siblings || [];
    const sq = (x: string) => x.replace(/\s+/g, "");
    const to =
      mode === "변환"
        ? [toM![2].trim()]
        : mode === "변신"
        ? sib.filter((x) => /^변신\s*중/.test(x.kind || "")).map((x) => x.name)
        : sib.filter((x) => sq(x.name) === sq(`기본 공격(${nm})`) || /^환\./.test(sq(x.name))).map((x) => x.name);
    op.opKind = "skill_transform";
    op.payload = {
      ...(op.payload || {}),
      effectName: nm,
      transformMode: mode,
      ...(to.length ? { transformTo: to } : {}),
      ...(/행동\s*제어에\s*대해\s*면역/.test(d) ? { ccImmune: true } : {}),
    };
    for (const v of op.variants || []) if (v.payload) v.payload = { ...v.payload, effectName: nm, transformMode: mode, ...(to.length ? { transformTo: to } : {}) };
  }
  // 상세에만 있는 수치를 op 칸으로 (엔진은 원문 상세도 읽음, 표시·편집용, 사용자 2026-12-06)
  for (const op of ops) {
    const nm = String(op.payload?.effectName || "");
    const d = nm ? detail.get(nm)?.text || "" : "";
    if (!d || !op.payload) continue;
    // 불굴 상세 '적군 사망 시, 불굴 효과의 피격 횟수가 1회만큼 증가'
    const g = op.opKind === "survival" && nm === "불굴" && op.triggerType === "on_death" ? d.match(/적군\s*사망\s*시\s*,?\s*불굴\s*효과의\s*피격\s*횟수가?\s*(\d+)\s*회/) : null;
    if (g && op.payload.gainOnEnemyDeath === undefined) op.payload.gainOnEnemyDeath = Number(g[1]);
    // 모아서 터지는 고유 중첩 상세 'N개 보유할 시, … 모든 피해 무효화 [피격 M회]'
    const b = op.opKind === "resource_stack" && /\d+\s*개\s*보유할\s*시/.test(d) ? d.match(/무효화\s*\[?\s*피격\s*(\d+)\s*회/) : null;
    if (b && op.payload.burstNullify === undefined) op.payload.burstNullify = Number(b[1]);
  }
  // 피해 op 글의 '대상의 현재 생명력에 비례해 최대 N%만큼 피해량 증가' → HP 비례 칸 (엔진이 읽음, 사용자 2026-12-06)
  for (const op of ops) {
    if (op.opKind !== "damage" || !op.payload?.scalings) continue;
    const hm = op.coeffOrValue.match(HP_RATIO_UP_RE);
    if (hm && op.payload.hpRatioUpMaxPct === undefined) {
      op.payload.hpRatioUpMaxPct = Number(hm[1]);
      const rq = op.coeffOrValue.match(/대상이\s*\[([^\]]+)\]\s*(?:보유|상태)/);
      if (rq) op.payload.hpRatioUpReq = rq[1].trim();
    }
    const mm = `${op.condition || ""} ${op.triggerParam || ""} ${op.coeffOrValue || ""}`.match(MISSING_HP_UP_RE);
    if (mm && op.payload.missingHpUpMaxPct === undefined) {
      op.payload.missingHpUpMaxPct = Number(mm[1]);
    }
    for (const v of op.variants ?? []) {
      const vm = (v.coeffOrValue || "").match(HP_RATIO_UP_RE);
      if (vm && v.payload?.scalings) v.payload.hpRatioUpMaxPct ??= Number(vm[1]);
      const vmm = `${v.condition || ""} ${v.triggerParam || ""} ${v.coeffOrValue || ""}`.match(MISSING_HP_UP_RE);
      if (vmm && v.payload?.scalings) v.payload.missingHpUpMaxPct ??= Number(vmm[1]);
      // 초월 변형(대상 수 변경 등)은 기본 op 의 HP 비례 칸을 이어받음
      if (v.payload && op.payload.hpRatioUpMaxPct !== undefined && v.payload.hpRatioUpMaxPct === undefined) {
        v.payload.hpRatioUpMaxPct = op.payload.hpRatioUpMaxPct;
        if (op.payload.hpRatioUpReq) v.payload.hpRatioUpReq = op.payload.hpRatioUpReq;
      }
      if (v.payload && op.payload.missingHpUpMaxPct !== undefined && v.payload.missingHpUpMaxPct === undefined) {
        v.payload.missingHpUpMaxPct = op.payload.missingHpUpMaxPct;
      }
    }
  }
  // '처치 시 사망한 대상을 부활' 줄 아래 같은 대상 줄(효과 저항·물리 공격력 증가 등) = 부활한 아군에게, 같은 처치 시 조건 (이브, 사용자 2026-12-06)
  for (const rv of ops.filter((o) => o.opKind === "revive" && o.triggerType === "on_kill")) {
    for (const o of ops)
      if (o !== rv && o.target === rv.target && o.targetSide === rv.targetSide && o.triggerType === "immediate") {
        o.triggerType = rv.triggerType;
        o.triggerParam = rv.triggerParam;
        o.condition = rv.condition;
      }
  }
  // macro op 번호: 스킬 1개 = 1개, 적군 같은 열 피해·사용자 확인 스킬만 나눔 (microOpsV2.macroGroupsByTarget)
  const byTarget = macroGroupsByTarget(ops, isPassive, false, input.skill.id);
  ops.forEach((op, i) => (op.macroGroupId = byTarget[i].macroGroupId));
  return { ops, issues, lines };
}
