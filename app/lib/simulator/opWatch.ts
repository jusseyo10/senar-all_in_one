/**
 * 감시표(CAM) — 트리거가 붙은 Micro-Op 묶음을 사건이 일어날 때 실행한다.
 *
 * 컴파일 단계(compiler.ts)가 각 유닛의 스킬 op 중 엔진의 스킬 시전 흐름 밖에서 발동하는 것
 * (권능 발동 시, 부활 시, 적군 사망 시, 아군 스킬 N회 등)을 묶음(CompiledWatchGroup)으로 만들어 두고,
 * 전투 엔진은 사건이 일어날 때 emit() 으로 알린다. 감시표는 횟수·전투당/라운드당 제한·편성 조건을 보고
 * 묶음을 행동 덱(Interrupt/Enqueue)에 넣는다.
 *
 * 묶음 실행:
 *  - skill: 적에게 거는 피해·상태이상·효과는 합성 스킬로 만들어 기존 스킬 파이프라인(방어·치명·링크·방호·효과 적중)으로 실행
 *  - directOps: 자신·아군에게 바로 적용하는 op (각성 게이지, 쿨타임, 회복, 보호막, 무효화, 면역, 스탯 버프, 생명력 교환 등)
 *
 * 엔진이 이미 다른 경로로 처리하는 op(권능 보호막, 부활 체력·무효화, 반격 스킬 등)는 컴파일 단계에서 빼서
 * 두 번 적용되지 않게 한다 (watchSkipReason).
 */
import { pveFloorHp } from "./pve/pveRules";
import type {
  CompiledModifierTemplate,
  CompiledSkillSpec,
  CompiledWatchGroup,
  EditableMicroOp,
  UnitState,
  WatchTriggerCode,
} from "./simTypes";
import type { HookRuntime, OpTiming } from "./simTypes";
import { OP_CLASS_DEFAULT_TIMING, type OpClass } from "./opClass";
import { defaultWatchTiming } from "./opTiming";
import { computeUnitCombatSnapshot } from "./formulas";
import { dictEffectPlan, dictEffectStats, dictMechanicParams, getEffectEntry, statLabelKo } from "./effectSubOps";
/** 로그 문구용: 스탯·동작 키 → 한글 (영문 키 그대로 보이지 않게) */
const ACTION_KO: Record<string, string> = { cd_increase: "쿨타임 증가", cd_decrease: "쿨타임 감소", nullify_add: "피해 무효화", heal: "회복" };
const logKo = (k: string) => ACTION_KO[k] ?? statLabelKo(k);
import { detailFor, extractEffectDetails, parseDelayedBody, type EffectDetail } from "./effectDetail";

/** 방호로 넘어간 피해 = 방호자의 별도 적중 1회 ('아군 N회 적중' 카운터). [잠정] 인게임 관찰(사용자 2026-12-06, 추가 확인 예정): 리 방호 중 전체기 1번 = 2회 */
const GUARD_HIT_COUNTS_AS_ALLY_HIT = true;

export const WATCH_TRIGGERS: WatchTriggerCode[] = [
  "on_authority",
  "on_revive",
  "on_immortal",
  "on_indomitable",
  "on_enemy_death",
  "on_ally_death",
  "on_any_death",
  "on_self_cc",
  "on_dispel",
  "ally_skill_count",
  "ally_hit_received_count",
  "on_block_count",
  "on_stack_reached",
];

export const WATCH_LABEL: Record<string, string> = {
  on_authority: "권능 발동 시",
  on_revive: "부활 시",
  on_immortal: "불사 발동 시",
  on_indomitable: "불굴 발동 시",
  on_enemy_death: "적군 사망 시",
  on_ally_death: "아군 사망 시",
  on_any_death: "아군·적군 사망 시",
  on_self_cc: "자신이 행동 제어에 걸릴 시",
  on_dispel: "디버프 해제 시",
  ally_skill_count: "아군 스킬 N회 발동 시",
  ally_hit_received_count: "아군이 적의 공격에 N회 적중 시",
  on_block_count: "자신이 막기 성공 N회 시",
  on_stack_reached: "자신의 고유 효과 N중첩 보유 시",
  self_attack_count: "자신의 모든 공격 N회 발동 시",
  self_basic_count: "자신의 기본 공격 N회 발동 시",
  self_skill_count: "자신의 스킬 N회 발동 시",
  self_hit_received_count: "자신이 적의 공격에 N회 적중당할 시",
  self_hp_below: "자신의 생명력이 N% 이하가 되면",
  self_death: "자신 사망 시",
  self_battle_start: "전투 시작 시 (고유 효과)",
};

/** 패시브 op 의 triggerType → 감시 코드 (op 공용 실행기) */
export const SELF_TRIGGER_CODE: Record<string, WatchTriggerCode> = {
  on_attack_count: "self_attack_count",
  on_basic_count: "self_basic_count",
  on_skill_count: "self_skill_count",
  on_hit_received_count: "self_hit_received_count",
  on_hp_below: "self_hp_below",
  on_death: "self_death",
  on_battle_start: "self_battle_start",
};

/** triggerParam("on_enemy_death:4 · callSkill:검은 밤의 탄식 · separateCast") 의 첫 칸을 읽는다 */
/** 손으로 만든 op 처럼 발동 칸(triggerParam)이 비고 조건 글만 있을 때 읽는 표 (실베스타 각성 등) */
const CONDITION_TEXT_TRIGGERS: Array<[RegExp, string]> = [
  [/행동\s*제어에\s*걸릴\s*시/, "on_self_cc"],
  [/^디버프\s*해제\s*시/, "on_dispel"],
  [/^권능\s*발동\s*시/, "on_authority"],
  [/^(?:자신\s*)?부활\s*시/, "on_revive"],
  [/^불사\s*발동\s*시/, "on_immortal"],
  [/^불굴\s*발동\s*시/, "on_indomitable"],
  [/^적군?\s*(?:\d+\s*명\s*)?사망\s*시/, "on_enemy_death"],
  [/^아군\s*(?:\d+\s*명\s*)?사망\s*시/, "on_ally_death"],
];

export function parseWatchTrigger(op: EditableMicroOp): { code: string; count: number; callSkill?: string; stackName?: string; selfStatus?: string } | null {
  if (op.triggerType !== "condition") return null;
  // 칸 구분은 띄어 쓴 " · " (스킬 이름 '청천벽력·진(眞)' 의 · 는 나누지 않음)
  const parts = String(op.triggerParam || "").split(/\s+·\s+/).map((s) => s.trim());
  const m = parts[0].match(/^([a-z_]+)(?::(\d+))?$/);
  if (!m) {
    // 손으로 만든 op: 조건 글만 있음. '[변신] 상태에서, 적군 2명 사망 시' = 자신이 [변신] 상태일 때 적군 사망 2회마다
    let c = String(op.condition || op.triggerParam || "").trim();
    const stM = c.match(/^\[([^\]]+)\]\s*상태에서\s*,?\s*/);
    if (stM) c = c.slice(stM[0].length);
    const hit = CONDITION_TEXT_TRIGGERS.find(([re]) => re.test(c));
    if (!hit) return null;
    const nM = c.match(/^(?:적군?|아군)\s*(\d+)\s*명\s*사망/);
    return {
      code: hit[1],
      count: Math.max(1, Number(nM?.[1] ?? op.triggerCount ?? 1)),
      ...(stM ? { selfStatus: stM[1].trim() } : {}),
    };
  }
  const call = parts.find((p) => p.startsWith("callSkill:"));
  const stack = parts.find((p) => p.startsWith("stack:"));
  return {
    code: m[1],
    count: Math.max(1, Number(m[2] ?? op.triggerCount ?? 1)),
    callSkill: call ? call.slice("callSkill:".length) : undefined,
    stackName: stack ? stack.slice("stack:".length).trim() : undefined,
  };
}

const effName = (op: EditableMicroOp) => (op.payload?.effectName || op.name.replace(/^-/, "")).trim();

/**
 * 엔진이 이미 다른 경로로 처리해서 감시표에 넣으면 두 번 적용되는 op 이면 그 이유를 돌려준다.
 * (원문과 같은 동작을 하는 기존 경로가 있을 때만. 원문과 다른 하드코딩은 heroHooks 에서 지우고 op 를 쓴다)
 */
export function watchSkipReason(_heroName: string, code: string, op: EditableMicroOp): string | null {
  const name = effName(op);
  // 반격 발동 시 … : 컴파일러가 패시브의 반격 줄로 반격 스킬(counterSkill)을 만들어 실행한다
  if (code === "on_counter") return "반격 스킬(counterSkill)로 실행";
  // 협공은 엔진에 아직 없는 메커니즘
  if (code === "on_coop") return "협공 스킬(coopSkill)로 실행";
  // 권능 발동 시 자신 보호막: survival.authority 가 처리
  if (code === "on_authority" && op.opKind === "shield" && op.targetSide === "self") return "권능 보호막(survival.authority)";
  if (code === "on_revive") {
    // 부활 자체·부활 시 생명력·무효화·위장·각성 게이지: survival.revive 가 처리
    // 아군 대상(칼 헤론 6초월 '아군(공격형) 자신 부활 시 무효화')은 감시표 directOps 로
    const selfOnly = !op.targetSide || op.targetSide === "self";
    if (op.opKind === "revive") return "부활(survival.revive)";
    if (selfOnly && op.opKind === "survival" && /피해 무효화|위장/.test(name)) return "부활 시 무효화·위장(survival.revive)";
    if (selfOnly && op.opKind === "awakening_gauge") return "부활 시 각성 게이지(survival.revive)";
  }
  // 불굴 발동 시 회복: survival.indomitable.healAtkCoeff 가 처리
  // (survivalFromOps 가 '불굴 발동 시' 회복 op 를 healAtkCoeff 로 가져감 → 감시표에서 또 실행하면 두 번 회복)
  if (code === "on_indomitable" && op.opKind === "heal") return "불굴 회복(survival.indomitable)";
  // '기본 공격·스킬 1회 발동 시 무효화 N회 증가 (최대 M회)': 선언 순간 끼어들기(spec.nullifyOnDeclare)가 처리
  if ((code === "self_basic_count" || code === "self_skill_count") && /무효화/.test(name) && /증가/.test(op.coeffOrValue || "")) return "무효화 증가(선언 시)";
  // 아군 역할 지원: hasRoleSupportBonus
  if (/역할\s*지원/.test(name)) return "역할 지원(개전 형 수 판정)";
  // 자신 사망 시 부활·불사·불굴: survival 이 처리
  if (code === "self_death" && (op.opKind === "revive" || (op.opKind === "survival" && /부활|불사|불굴/.test(op.coeffOrValue || "")))) return "사망 시 부활(survival)";
  // 스킬 호출 op 는 callSkill 로 실행 (triggerParam 에 callSkill 이 없는 passive_trigger 는 처치 시 연속 발동 = chainOnKill)
  if (op.opKind === "passive_trigger" && !/callSkill:/.test(op.triggerParam || "")) return "연속 발동(chainOnKill)";
  return null;
}

/* ---------------- 스탯 버프 이름 → 엔진 스탯 ---------------- */
const STAT_EFFECTS: Array<[string, string, number]> = [
  ["감쇄", "dr_pct", 15],
  ["협공 확률 증가", "coop_rate_pct", 15],
  ["모든 공격력 증가", "all_atk_pct", 20],
  ["물리 공격력 증가", "phys_atk_pct", 25],
  ["마법 공격력 증가", "magic_atk_pct", 25],
  ["방어력 증가", "def_pct", 22],
  ["물리 피해량 증가", "phys_dmg_up_pct", 20],
  ["마법 피해량 증가", "magic_dmg_up_pct", 20],
  ["모든 피해량 증가", "dmg_up_pct", 20],
  ["피해량 증가", "dmg_up_pct", 20],
  ["치명타 확률 증가", "crit_rate_pct", 20],
  ["치명타 피해 증가", "crit_dmg_pct", 35],
  ["약점 공격 확률 증가", "weak_rate_pct", 25],
  ["막기 확률 증가", "block_rate_pct", 20],
  ["효과 적중 증가", "effect_hit_pct", 25],
  ["효과 저항 증가", "effect_resist_pct", 25],
  ["받는 보호막 감소", "shield_down_pct", -52],
  ["받는 피해 감소", "dr_pct", 18],
  ["반격 확률 증가", "counter_rate_pct", 34],
  ["받는 회복량 증가", "incoming_heal_pct", 30],
];

export function statOfEffect(name: string): { stat: string; fallback: number } | null {
  for (const [k, stat, fb] of STAT_EFFECTS) if (name.includes(k)) return { stat, fallback: fb };
  return null;
}

/* ---------------- 실행 런타임 ---------------- */
export type WatchEvent =
  | { type: "authority" | "revive" | "immortal" | "indomitable" | "self_cc"; unit: UnitState }
  | { type: "dispel"; unit: UnitState; count: number }
  /**
   * 사망. scope self = '자신 사망 시' 만(바로), others = 다른 영웅의 '사망 시' 반응(행동 정산 ②).
   * 사용자 규칙 2026-12-08: 사망을 일으킨 행동이 끝난 직후 ①생존 후속 다음, ③HP·권능 후속·④연속 발동 앞에 정산
   */
  | { type: "death"; unit: UnitState; scope?: "self" | "others" }
  | { type: "skill_cast"; unit: UnitState }
  | { type: "hit_action"; attacker: UnitState; hitUnits: UnitState[]; tag?: string; guardHits?: UnitState[] }
  /** 자기 행동 1회 (반격·연속 발동 포함, 패시브 추격 제외). active = 스킬1·2·각성기 */
  | { type: "self_action"; unit: UnitState; basic: boolean; active: boolean }
  /** 생명력 N% 이하 진입 확인. unit 이 있으면 그 영웅만 (피해로 HP 가 바뀐 순간), 없으면 전원 (행동 끝 보충 확인) */
  | { type: "hp_check"; unit?: UnitState }
  | { type: "battle_start" }
  /** 고유 효과 중첩이 바뀜 (on_stack_reached) */
  | { type: "stack"; unit: UnitState; effect: string; stacks: number }
  /** 막기 성공 (타 단위). attacker = 막힌 공격을 한 적 */
  | { type: "block"; unit: UnitState; attacker: UnitState; attackerTag?: string };

export interface WatchRuntime extends HookRuntime {
  /** 포털에서 고른 발동 시점에 실행 (battleEngine.runAtTiming) */
  runAtTiming?: (timing: OpTiming | string, fn: () => void, owner: UnitState, label: string) => void;
  getTurn: () => number;
  /** 지금 턴 번호: 스킬 턴·기본 공격 턴마다 +1 (getTurn 은 스킬 턴과 첫 기본 공격 턴이 같은 번호라 따로) */
  getPhase?: () => number;
  /** '라운드당 N회' 의 라운드 번호 (PvE 공성전 1R·2R·3R, PVP 는 늘 1). 없으면 getTurn */
  getRound?: () => number;
  dispelAllyDebuffs: (target: UnitState, count: number) => number;
}

interface WatchState {
  owner: UnitState;
  group: CompiledWatchGroup;
  count: number;
  firedBattle: number;
  roundIdx: number;
  firedRound: number;
  phaseIdx: number;
  firedPhase: number;
  altCount?: number;
  /** 스킬 호출이 행동 제어로 취소되어 대기 중: 다음 같은 사건 때 발동 (바엘·태오 확인, 선란은 추정, 사용자 2026-12-06) */
  pending?: boolean;
  /** 'HP N% 이하' 가 큐에 들어가 실행을 기다리는 중 (전투당 횟수는 실행할 때 씀) */
  hpQueued?: boolean;
  /**
   * 카운터 묶음(N회·N명)이 큐에 들어가 있을 때 그때의 주인 사망 횟수. 주인이 죽으면(부활해도) 큐에서 빠지므로
   * deathCount 가 달라지면 '큐에 없음' (사용자 2026-12-07: 카운터는 실행 성공 때 감산, 큐에 없으면 다시 넣음)
   */
  queuedLife?: number;
}




/* ---------------- 영웅 고유 효과: 상세 칸(op payload.detail) → 스탯 ---------------- */
/** 고유 효과 1중첩 스탯 = 효과 사전 sub-op(자리표시 값: 스킬 상세 > 사전) 또는 상세 스탯, 강화·초월 '효과 상승' 반영 */
export function customEffectStats(detail: EffectDetail | null | undefined, effect: string, enhanced = false, transcendence = 0): Array<{ stat: string; value: number }> {
  const fromDict = dictEffectStats(effect, detail);
  const out = fromDict && fromDict.length ? fromDict.map(({ stat, value }) => ({ stat, value })) : (detail?.stats ?? []).map((x) => ({ ...x }));
  for (const u of detail?.upgrades ?? []) {
    if (u.enh ? !enhanced : (u.t ?? 99) > transcendence) continue;
    const o = out.find((x) => x.stat === u.stat);
    if (o) o.value = Math.sign(o.value || 1) * u.value;
  }
  return out;
}
/** 원문 글로 바로 (화면용: Dev 엔진 구조 탭) */
export function customEffectStatsFromRaw(raw: string | null | undefined, effect: string, enhanced = false, transcendence = 0) {
  return customEffectStats(detailFor(extractEffectDetails(raw, statOfEffect), effect), effect, enhanced, transcendence);
}
/** 지연 버프: 상세 'N턴이 지나 버프가 만료되면, 모든 피해 무효화 [피격 3회]와 물리 공격력 증가 25% 2턴을 획득' → 후속 효과 */
export function delayedFollowUp(
  detail: EffectDetail | null | undefined,
  effect: string,
  allowDict = true
): { nullify: number; mods: Array<{ label: string; stat: string; value: number; turns: number }> } | null {
  if (detail?.delayed) return detail.delayed;
  // 스킬 상세에 설명이 없으면 효과 사전 문형 + 엔진 규칙 수치로 (2026-12-06): 사전에서 고친 값이 엔진에 반영
  if (!allowDict) return null;
  const e = getEffectEntry(effect);
  const vals = dictMechanicParams(effect);
  if (!e?.template || !Object.keys(vals).length) return null;
  const body = e.template.replace(/\{\{\s*([a-z_]+\d*)\s*\}\}/g, (_m, k: string) => (vals[k] !== undefined ? String(vals[k]) : "0"));
  return parseDelayedBody(body, statOfEffect) ?? null;
}

const hasSelfStatus = (u: UnitState, name: string) => {
  const k = name.replace(/\s+/g, "");
  return [...u.permanentMods, ...u.fifoMods].some((m) => String(m.label || "").replace(/\s+/g, "") === k);
};

export function createWatchTable(rt: WatchRuntime) {
  const states: WatchState[] = [];
  for (const u of rt.units) {
    for (const g of u.spec.watchGroups ?? []) {
      // '모든 아군 — 자신이 행동 제어에 걸릴 시' 는 이브(소유자)가 걸릴 때 아군 전체 해제, 전투당 1회도 이브 기준 (사용자 확인 2026-12-05)
      states.push({ owner: u, group: g, count: 0, firedBattle: 0, roundIdx: -1, firedRound: 0, phaseIdx: -1, firedPhase: 0 });
    }
  }

  const roleOk = (st: WatchState) => {
    const c = st.group.macroCondition;
    if (!c || c.type !== "ally_role_min" || !c.role) return true;
    const roles = c.roles?.length ? c.roles : [c.role];
    return roles.every((r) => (st.owner.customCounters[`start_role_${r.replace(/형$/, "")}`] ?? 0) >= (c.minCount ?? 3));
  };

  const matches = (st: WatchState, ev: WatchEvent): boolean => {
    const o = st.owner;
    const t = st.group.trigger;
    switch (ev.type) {
      case "authority":
        return t === "on_authority" && ev.unit === o;
      case "revive":
        return t === "on_revive" && ev.unit === o;
      case "immortal":
        // 불사 = 사망 후 생명력 1 고정으로 부활 → '자신 부활 시' 도 발동 (아일린 청천벽력, 사용자 2026-12-06)
        return (t === "on_immortal" || (t === "on_revive" && !st.group.reviveOnly)) && ev.unit === o;
      case "indomitable":
        // 불굴 상태로 부활도 '부활' → '자신 부활 시' 발동, '불굴 발동 시' 는 불굴 때만 (사용자 2026-12-06)
        return (t === "on_indomitable" || (t === "on_revive" && !st.group.reviveOnly)) && ev.unit === o;
      case "self_cc":
        return t === "on_self_cc" && ev.unit === o;
      case "dispel":
        return t === "on_dispel" && ev.unit === o && ev.count > 0;
      case "death":
        if (t === "self_death") return ev.scope !== "others" && ev.unit === o;
        if (ev.scope === "self") return false;
        if (ev.unit === o) return false;
        if (t === "on_any_death") return true;
        if (t === "on_enemy_death") return ev.unit.spec.side !== o.spec.side;
        if (t === "on_ally_death") return ev.unit.spec.side === o.spec.side;
        return false;
      case "skill_cast":
        return t === "ally_skill_count" && ev.unit.spec.side === o.spec.side;
      case "self_action":
        if (ev.unit !== o) return false;
        if (t === "self_attack_count") return true;
        if (t === "self_basic_count") return ev.basic;
        if (t === "self_skill_count") return ev.active;
        return false;
      case "hp_check":
        return false; // emit 에서 따로 처리
      case "battle_start":
        return t === "self_battle_start";
      case "block":
        // '상대 공격에 적중당해 막기 성공' (사용자 2026-12-06·07): 적중이 없는 조건 발동 공격(passive, 윤건 추가타 등)은 X.
        // 막기 반응 공격(reaction)은 적중 O → 상대 아리스가 막으면 반응함. 되받기 연쇄는 '턴당 1회'(maxPerTurn)로 끊김
        return t === "on_block_count" && ev.unit === o && ev.attackerTag !== "passive";
      case "stack":
        return false; // emit 에서 따로 처리
      case "hit_action":
        if (t === "self_hit_received_count") {
          // '한번의 스킬에 한개만 획득 (적의 한번의 공격 이후 발생한 연쇄적 효과로 인한 피격 시 추가로 획득하지 않습니다)' (운명의 실):
          // 적의 연속 발동 공격에 맞아도 얻지 않음
          if (ev.tag === "chain" && Object.values(st.group.details ?? {}).some((d) => d.onePerSkill)) return false;
          return ev.attacker.spec.side !== o.spec.side && ev.hitUnits.includes(o);
        }
        // 아군이 적의 공격에 N회 적중: 자신 제외, 한 행동이 아군 여러 명을 맞혀도 1회 (사용자 규칙 2026-12-05)
        // + 방호로 받은 피해는 방호자의 적중 1회 더 (사용자 2026-12-06) → allyHitWeight
        return t === "ally_hit_received_count" && allyHitWeight(o, ev) > 0;
    }
  };

  /**
   * '아군이 적의 공격에 N회 적중' 한 행동의 적중 수 (자신 제외):
   * 직접 맞은 아군이 있으면 1 + 방호로 피해를 대신 받은 아군 방호자(리 등, 면역으로 0이어도)가 있으면 1
   * 예) 리가 라드그리드·손오공을 방호 중 전체기 → 2회 (인게임, 사용자 2026-12-06)
   */
  const allyHitWeight = (o: UnitState, ev: Extract<WatchEvent, { type: "hit_action" }>): number => {
    if (ev.attacker.spec.side === o.spec.side) return 0;
    const direct = ev.hitUnits.some((u) => u !== o && u.spec.side === o.spec.side) ? 1 : 0;
    const guard = GUARD_HIT_COUNTS_AS_ALLY_HIT && (ev.guardHits ?? []).some((u) => u !== o && u.spec.side === o.spec.side) ? 1 : 0;
    return direct + guard;
  };

  /** 모아서 터지는 효과(운명의 실·마력 고치) 묶음: 효과 상세에 collect(N개 보유 시) 가 있음 */
  // g.details 는 스킬 전체 op 의 효과 상세 → 묶음 자기 op 가 부여하는 효과만 봄 (바엘: 마력 고치는 collect,
  // '적군 4명 사망 시 검은 밤의 탄식' 묶음은 아님 → 적재. 사용자 인게임 2026-12-08 11:25Z)
  const isCollectGroup = (g: CompiledWatchGroup) =>
    g.directOps.some((op) => {
      const p = (op.payload ?? {}) as { effectName?: string };
      const bracket = [...String(op.coeffOrValue ?? "").matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
      return [p.effectName, effName(op), ...bracket]
        .filter((n): n is string => Boolean(n))
        .some((n) => Boolean(detailFor(g.details, n.replace(/\s*\d+\s*(?:중첩|레벨).*$/, "").trim())?.collect));
    });
  /** 카운터를 채워야 발동하는 묶음 (HP N% 이하 제외) */
  const counterHeld = (g: CompiledWatchGroup) => isCounterGroup(g) && g.trigger !== "self_hp_below";
  const isQueued = (st: WatchState) => st.queuedLife !== undefined && st.queuedLife === st.owner.deathCount;
  /** 역할·각성 패시브·자기 상태·전투당/라운드당/턴당 횟수 확인 (라운드·턴 번호도 맞춤) */
  /** '라운드당' 횟수의 라운드 번호 (PvE = 공성전 라운드, PVP = 1) */
  const roundKey = () => (rt.getRound ? rt.getRound() : rt.getTurn());
  const canFire = (st: WatchState) => {
    const g = st.group;
    if (!roleOk(st)) return false;
    if (g.requireAwakeningPassive && !st.owner.awakeningPassiveActive) return false;
    if (g.selfStatus && !hasSelfStatus(st.owner, g.selfStatus)) return false;
    const turn = rt.getTurn();
    if (st.roundIdx !== roundKey()) {
      st.roundIdx = roundKey();
      st.firedRound = 0;
    }
    const phase = rt.getPhase ? rt.getPhase() : turn;
    if (st.phaseIdx !== phase) {
      st.phaseIdx = phase;
      st.firedPhase = 0;
    }
    if (g.maxPerBattle && st.firedBattle >= g.maxPerBattle) return false;
    if (g.maxPerRound && st.firedRound >= g.maxPerRound) return false;
    if (g.maxPerTurn && st.firedPhase >= g.maxPerTurn) return false;
    return true;
  };
  const hpBelow = new Map<WatchState, boolean>();
  const emit = (ev: WatchEvent) => {
    for (const st of states) {
      let force = false;
      if (st.group.trigger !== "self_death" && !st.owner.alive) continue;
      // 카운터가 채워져 있는데 큐에 없으면(대기 중 사망으로 빠짐·행동 제어로 취소) 감시표를 훑을 때마다 다시 넣음
      if (counterHeld(st.group) && !isQueued(st) && st.count >= st.group.need && !st.owner.fifoMods.some((m) => m.kind === "cc") && canFire(st)) {
        st.queuedLife = st.owner.deathCount;
        schedule(st, ev, true);
      }
      // 대기 중인 스킬 호출: 다음 같은 사건(선란 '[귀면] 중첩' 은 다음 적중당함 = 인게임 툴팁 '발동되지 않은 효과는 다시 조건을 만족할 경우 정상 발동') 때 행동 제어가 풀려 있으면 발동
      if (
        st.pending &&
        !st.owner.fifoMods.some((m) => m.kind === "cc") &&
        ((ev.type !== "stack" && ev.type !== "hp_check" && matches(st, ev)) ||
          (st.group.trigger === "on_stack_reached" && ev.type === "hit_action" && ev.hitUnits.includes(st.owner)))
      ) {
        st.pending = false;
        schedule(st, ev);
      }
      if (ev.type === "hp_check") {
        if (st.group.trigger !== "self_hp_below") continue;
        if (ev.unit && ev.unit !== st.owner) continue;
        // 생명력이 N% 위에서 N% 이하로 내려가는 순간 (다시 회복했다가 내려가면 또)
        const below = st.owner.hp <= st.owner.maxHp * ((st.group.hpPct ?? 50) / 100);
        const was = hpBelow.get(st) ?? false;
        hpBelow.set(st, below);
        if (!below || was) continue;
      } else if (ev.type === "self_action" && st.group.altSkillNeed && st.group.trigger === "self_basic_count" && ev.unit === st.owner && ev.active) {
        // '기본 공격 N회 혹은 스킬 M회 발동마다': 스킬 쪽 카운터
        st.altCount = (st.altCount ?? 0) + 1;
        if (st.altCount < st.group.altSkillNeed) continue;
        st.altCount = 0;
        force = true; // 기본 공격 카운터는 그대로 두고 발동
      } else if (ev.type === "stack") {
        // '[X] N중첩 보유 시': 그 효과 중첩이 N 이상이 되는 순간 (횟수 셈 없이)
        if (st.group.trigger !== "on_stack_reached" || ev.unit !== st.owner) continue;
        if ((st.group.stackName || "").replace(/\s+/g, "") !== ev.effect.replace(/\s+/g, "") || ev.stacks < st.group.need) continue;
        force = true;
      } else if (!matches(st, ev)) continue;
      if (!roleOk(st)) continue;
      const g = st.group;
      if (g.requireAwakeningPassive && !st.owner.awakeningPassiveActive) continue;
      if (g.maxPerBattle && st.firedBattle >= g.maxPerBattle) continue;
      const turn = rt.getTurn();
      if (st.roundIdx !== roundKey()) {
        st.roundIdx = roundKey();
        st.firedRound = 0;
      }
      if (g.maxPerRound && st.firedRound >= g.maxPerRound) continue;
      const phase = rt.getPhase ? rt.getPhase() : turn;
      if (st.phaseIdx !== phase) {
        st.phaseIdx = phase;
        st.firedPhase = 0;
      }
      if (g.maxPerTurn && st.firedPhase >= g.maxPerTurn) continue;
      if (!force) {
        st.count += ev.type === "hit_action" && st.group.trigger === "ally_hit_received_count" ? allyHitWeight(st.owner, ev) : 1;
        if (st.count < g.need) continue;
        // '[변신] 상태에서 …': 횟수는 그 상태가 아닐 때도 계속 세고, 발동만 그 상태일 때 (원문 'ㄴ 변신 전에도 카운트')
        if (g.selfStatus && !hasSelfStatus(st.owner, g.selfStatus)) continue;
        // 카운터 묶음: 감산·횟수 사용은 실행에 성공했을 때 (schedule). 이미 큐에 있으면 셈만
        if (counterHeld(g)) {
          if (isQueued(st)) continue;
          st.queuedLife = st.owner.deathCount;
          schedule(st, ev, true);
          continue;
        }
        st.count -= g.need;
      }
      // 'HP N% 이하' (사용자 2026-12-07): 내려가는 순간 큐에 넣고, 전투당·라운드당 횟수는 실제로 실행할 때 씀
      // (대기 중 사망하면 큐에서 빠지고 횟수도 그대로 → 부활 뒤 다시 발동 가능)
      if (g.trigger === "self_hp_below") {
        if (st.hpQueued) continue;
        st.hpQueued = true;
        schedule(st, ev);
        continue;
      }
      st.firedBattle += 1;
      st.firedRound += 1;
      st.firedPhase += 1;
      schedule(st, ev);
    }
  };

  /** 감시 묶음 실행을 시점에 맞춰 건다 */
  /** viaCounter = 카운터가 채워져 넣은 것 (실행 성공 때 감산·횟수 사용) */
  const schedule = (st: WatchState, ev: WatchEvent, viaCounter = false) => {
      const g = st.group;
      const blockedAttacker = ev.type === "block" ? ev.attacker : undefined;
      // 사망하면 그 영웅이 걸어 둔 대기 항목은 전부 무효 (사용자 규칙 2026-12-07). '자신 사망 시' 는 죽어서 생기는 일이라 예외.
      // 사망 횟수(deathCount)가 바뀌었으면 = 큐에 넣은 뒤 한 번 죽었음(부활했어도) → 실행 X, 쓴 횟수는 돌려줌
      const life = st.owner.deathCount;
      const diedSince = () => g.trigger !== "self_death" && st.owner.deathCount !== life;
      // 다른 영웅(편 무관) 사망에 반응하는 '사망 시' (사용자 2026-12-08 10:39Z·13:13Z·13:29Z): 그 사망을 일으킨 행동의 적재(연속 발동 뒤)로 밀고,
      // 그 사이 주인이 죽었다 부활해도 유지 (파이: 같은 편 둘 사망 → 연속 발동으로 파이 사망·부활 → 그 뒤 무효화 +2).
      // 끼어든 행동(아일린 청천벽력)이 죽인 몫은 그 행동의 자기 적재라 바로(동영 +2, C08 태오). 자신 사망 시(C04 시노부 극독)는 정산 ② 그대로
      const allyDeathLater = ev.type === "death" && ev.unit !== st.owner;
      const dropForDeath = (refund: boolean) => {
        if (refund) {
          st.firedBattle = Math.max(0, st.firedBattle - 1);
          st.firedRound = Math.max(0, st.firedRound - 1);
          st.firedPhase = Math.max(0, st.firedPhase - 1);
        }
        rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "대기 중 사망 → 큐에서 제거 (횟수 안 씀)", st.owner);
      };
      const run = () => {
        if (viaCounter) {
          // 카운터 묶음 (사용자 2026-12-07): 실행 때 다시 확인하고, 실행에 성공하면 그때 카운터 감산·횟수 사용
          if (!canFire(st) || st.count < g.need) {
            st.queuedLife = undefined;
            return;
          }
          // 실행 중(큐 자리 유지)에 생기는 사건으로 다시 넣지 않게 먼저 빼 두고, 취소되면 돌려놓음
          st.count -= g.need;
          const res = runGroup(st.owner, g, blockedAttacker);
          st.queuedLife = undefined;
          if (res === "cc_cancel") {
            st.count += g.need;
            rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "행동 제어 상태라 취소 → 카운터 유지, 풀리면 다시 발동", st.owner);
            return;
          }
          st.firedBattle += 1;
          st.firedRound += 1;
          st.firedPhase += 1;
          return;
        }
        if (runGroup(st.owner, g, blockedAttacker) === "cc_cancel") {
          // 행동 제어로 스킬 호출 취소 → 횟수는 쓴 채로 대기, 다음 같은 사건 때 발동
          st.pending = true;
          rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "행동 제어 상태라 취소 → 다음 사건 때 발동 대기", st.owner);
        }
      };
      // 'HP N% 이하' 는 꺼낼 때 다시 확인: 같은 행동에서 죽었거나 부활로 회복했으면 발동 X (고른 시점이 있어도 같음)
      const runChecked =
        g.trigger === "self_hp_below"
          ? () => {
              const o = st.owner;
              if (diedSince()) {
                dropForDeath(false); // 부활 때 hpQueued 는 이미 풀림 (resetCounters)
                return;
              }
              st.hpQueued = false;
              if (!o.alive) {
                dropForDeath(false);
                return;
              }
              if (o.hp > o.maxHp * ((g.hpPct ?? 50) / 100)) {
                // 실행 전에 N% 위로 회복 → 발동 X, 횟수 안 씀. 다음에 다시 내려가면 발동
                hpBelow.set(st, false);
                rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "실행 때 생명력이 다시 N% 위 → 발동 X (횟수 안 씀)", o);
                return;
              }
              const turn = rt.getTurn();
              if (st.roundIdx !== roundKey()) {
                st.roundIdx = roundKey();
                st.firedRound = 0;
              }
              if ((g.maxPerBattle && st.firedBattle >= g.maxPerBattle) || (g.maxPerRound && st.firedRound >= g.maxPerRound)) return;
              st.firedBattle += 1;
              st.firedRound += 1;
              st.firedPhase += 1;
              run();
            }
          : () => {
              if (diedSince() && allyDeathLater && st.owner.alive) {
                run();
                return;
              }
              if (diedSince()) {
                if (viaCounter) {
                  st.queuedLife = undefined;
                  rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "대기 중 사망 → 큐에서 제거 (카운터 유지, 살아나면 다시 넣음)", st.owner);
                  return;
                }
                dropForDeath(true);
                return;
              }
              run();
            };
      // 포털 '발동 시점' 에서 고른 시점이 있으면 그대로 (opTiming.ts), 없으면 아래 기본 규칙
      if (g.timing && rt.runAtTiming) rt.runAtTiming(g.timing, runChecked, st.owner, `${g.heroName} ${g.label}`);
      // 시점을 안 골랐으면 기본 규칙 (opTiming.defaultWatchTiming 한 곳 — Dev-스킬 ops 표와 같음, 사용자 2026-12-08)
      else {
        const selfSurvival =
          (ev.type === "revive" || ev.type === "immortal" || ev.type === "indomitable") &&
          (g.trigger === "on_revive" || g.trigger === "on_immortal" || g.trigger === "on_indomitable") &&
          !g.skill &&
          !g.callSkill &&
          g.directOps.every((o) => (o.targetSide ?? "self") === "self");
        const d = defaultWatchTiming({
          code: g.trigger,
          interrupt: g.queueType === "Interrupt",
          below: false, // 아래 효과 부여 묶음은 compiler 가 시점(EQ)을 저장해 둠
          survivalSelf: selfSurvival,
          declare: ev.type === "self_action" && g.need === 1 && !g.stackType && /^self_(attack|basic|skill)_count$/.test(g.trigger),
          collect: isCollectGroup(g),
          counterAction: isCounterGroup(g) && watchGroupClass(g) === "action",
        });
        const fn = d.checked ? runChecked : run;
        if (d.timing === "instant") fn();
        else if (d.timing === "settle_1") rt.pushActionIrq(1, fn, st.owner.spec.unitId, `${g.heroName} ${g.label}`);
        // 다른 영웅 사망 반응 = 적재(연속 발동 뒤), 위 allyDeathLater 참고
        else if (d.timing === "settle_react" && allyDeathLater)
          rt.enqueuePostAction(() => (st.owner.alive ? fn() : undefined), undefined, `${g.heroName} ${g.label} (사망 반응)`);
        else if (d.timing === "settle_react") rt.pushActionIrq(2, fn, st.owner.spec.unitId, `${g.heroName} ${g.label}`);
        else rt.enqueuePostAction(fn, st.owner.spec.unitId, `${g.heroName} ${g.label}`);
      }
  };

  const pickTargets = (owner: UnitState, op: EditableMicroOp): UnitState[] => {
    const side = op.targetSide ?? "self";
    if (side === "self" || op.targetSelector === "self") return owner.alive ? [owner] : [];
    // 대상 거르기: 열(후열·전열·자신과 같은 열), 형(공격형·마법형…), '자신 제외', '자신, 마법형'(자신은 형과 무관하게 포함)
    const filt = String(op.targetFilter || "");
    const roles = [...filt.matchAll(/(공격|마법|방어|지원|만능)형/g)].map((m) => m[1]);
    const selRaw = op.targetSelector ?? "all";
    const row = selRaw === "back_row" || /후열/.test(filt) ? "back" : selRaw === "front_row" ? "front" : /같은\s*열/.test(filt) ? owner.spec.row : null;
    const exclSelf = /자신\s*제외/.test(filt);
    const inclSelf = !exclSelf && /(^|,\s*)자신(\s*,|$)/.test(filt);
    const pool = rt.units.filter(
      (u) =>
        u.alive &&
        (side === "ally" ? u.spec.side === owner.spec.side : u.spec.side !== owner.spec.side) &&
        !(exclSelf && u === owner) &&
        (!row || u.spec.row === row) &&
        (!roles.length || roles.some((r) => u.spec.role.includes(r)) || (inclSelf && u === owner))
    );
    const n = Math.max(1, op.targetCount ?? 1);
    const sel = selRaw === "back_row" || selRaw === "front_row" ? "all" : selRaw;
    const sorted = (key: (u: UnitState) => number, desc: boolean) =>
      [...pool].sort((a, b) => (desc ? key(b) - key(a) : key(a) - key(b))).slice(0, n);
    switch (sel) {
      case "all":
        return pool;
      case "lowest_hp":
        return sorted((u) => u.hp / Math.max(1, u.maxHp), false);
      case "highest_hp":
        return sorted((u) => u.hp, true);
      case "highest_atk":
        return sorted((u) => computeUnitCombatSnapshot(u).atk, true);
      default: {
        const shuffled = [...pool];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(rt.rng.next() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled.slice(0, n);
      }
    }
  };

  /** op 기준(basis)이 비었을 때 원문 '…N%만큼 보호막/회복' 앞 구절에서 기준을 읽음 (최대 생명력·방어력, 그 밖은 공격력) */
  const basisFromText = (text: string | undefined, word: string): string | undefined => {
    const m = String(text || "").match(new RegExp(`([^,()]*?)\\d+(?:\\.\\d+)?\\s*%\\s*만큼\\s*(?:[^,()]*?)${word}`));
    const head = m?.[1] ?? "";
    if (/대상/.test(head)) return undefined;
    if (/최대\s*생명력/.test(head)) return "caster_max_hp";
    if (/방어력/.test(head)) return "def";
    return undefined;
  };
  const basisValue = (owner: UnitState, basis: string | undefined) => {
    const snap = computeUnitCombatSnapshot(owner);
    if (basis === "def") return snap.def;
    if (basis === "caster_max_hp") return owner.maxHp;
    return snap.atk;
  };

  /** 중첩이 바뀐 사건은 그 op 를 다 적용한 뒤 방송 (on_stack_reached) */
  const emitLater: WatchEvent[] = [];
  const runDirectOp = (owner: UnitState, op: EditableMicroOp, g: CompiledWatchGroup, shared?: UnitState[]) => {
    const name = effName(op);
    const p = op.payload ?? {};
    const targets = shared ?? pickTargets(owner, op);
    const turns = p.durationValue ?? 2;
    const label = `${g.heroName} ${g.label}`;
    // 레벨업(중첩, 성진우): 레벨 1당 모든 공격력 3% (사용자 단순화 2026-12-05), 사망·부활해도 유지
    if (name === "레벨업" && (op.opKind === "custom" || op.opKind === "resource_stack")) {
      // 레벨 수·최대 레벨 = op 칸 (2초월 '[레벨업] 최대 40레벨' 은 op 변형)
      const pl = p as { amount?: number; maxStacks?: number };
      const cap = pl.maxStacks ?? 30;
      const prev = owner.customCounters["level_up"] ?? 0;
      const next = Math.min(cap, prev + Number(pl.amount ?? 1));
      if (next === prev) return;
      owner.customCounters["level_up"] = next;
      owner.permanentMods = owner.permanentMods.filter((m) => m.key !== "level_up");
      rt.addPermMod(owner, { key: "level_up", groupKey: "level_up", label: `레벨업 (${next}레벨)`, kind: "buff", stat: "all_atk_pct", value: next * 3 });
      rt.pushLog("passive_proc", label, `레벨 ${prev} → ${next} (모든 공격력 +${next * 3}%)`, owner);
      return;
    }
    switch (op.opKind) {
      case "awakening_gauge": {
        const amt = Number(p.amount ?? p.value ?? 0);
        if (/각성\s*게이지/.test(name) && amt) for (const t of targets) rt.gainAwakening(t, amt, label);
        return;
      }
      case "cd_shift": {
        const amt = p.amount ?? 0;
        for (const t of targets) {
          if (amt <= -999) rt.reduceCooldowns(t, 99999);
          else if (amt < 0) rt.reduceCooldowns(t, -amt);
          else if (amt > 0) rt.increaseCooldowns(t, amt);
        }
        rt.pushLog("passive_proc", label, `${name} ${amt <= -999 ? "초기화" : `${Math.abs(amt)}초`}`, owner);
        return;
      }
      case "heal": {
        const base = basisValue(owner, p.basis);
        const pct = p.value ?? 0;
        for (const t of targets) {
          if (p.durationType === "turn") {
            rt.addFifoMod(t, owner.spec.unitId, {
              key: `watch_hot_${g.id}`,
              label: name || "지속 회복",
              kind: "hot",
              stat: "continuous_heal",
              value: pct,
              turns,
              baseChance: 100,
            });
          } else {
            const tSnap = computeUnitCombatSnapshot(t);
            const amount = Math.max(
              0,
              Math.floor(base * (pct / 100) * Math.max(0, 1 + (tSnap.incomingHealPct + tSnap.regeneration - tSnap.healDownPct) / 100))
            );
            rt.applyHeal(owner, t, amount, label);
          }
        }
        return;
      }
      case "shield": {
        // 기준이 비어 있으면 원문에서 읽음: 하연 2초월 '시전자 최대 생명력 25%만큼 보호막' 이 공격력 기준으로 들어가던 문제 (사용자 2026-12-08)
        const amount = Math.floor(basisValue(owner, p.basis ?? basisFromText(op.coeffOrValue, "보호막")) * ((p.value ?? 0) / 100));
        // 보호막 아이콘 이름 = '[스킬 이름] 보호막' (예전엔 감시 조건 글이 이름으로 떴음)
        for (const t of targets) rt.applyShield(t, amount, turns, owner.spec.unitId, `${g.skillName} 보호막`);
        return;
      }
      case "debuff_dispel": {
        let removed = 0;
        // "모든 디버프(행동 제어) 해제" 처럼 행동 제어만 푸는 줄은 행동 제어만 해제
        const ccOnly = /행동\s*제어\)?\s*해제|\(행동\s*제어\)/.test(op.coeffOrValue || "");
        for (const t of targets) removed += ccOnly ? rt.cleanseCC(t, p.amount ?? 99) : rt.dispelAllyDebuffs(t, p.amount ?? 99);
        rt.pushLog("passive_proc", label, `${targets.map((t) => t.spec.name).join(", ")} ${ccOnly ? "행동 제어" : "디버프"} 해제 ${removed}개`, owner);
        if (removed > 0) emit({ type: "dispel", unit: owner, count: removed });
        return;
      }
      case "survival": {
        for (const t of targets) {
          if (/피해 무효화/.test(name)) {
            const v = op.payload?.value ?? Number((op.coeffOrValue.match(/피격\s*(\d+)회/) || [])[1] ?? 1);
            if (/증가/.test(op.coeffOrValue)) {
              // '모든 피해 무효화 [피격 1회] 증가 (최대 6회)': 남은 횟수에 더함
              const cap = Number((op.coeffOrValue.match(/최대\s*(\d+)회/) || [])[1] ?? 99);
              t.nullifyHitsRemaining = Math.min(cap, t.nullifyHitsRemaining + v);
            } else t.nullifyHitsRemaining = Math.max(t.nullifyHitsRemaining, v);
          } else if (/행동 제어 면역/.test(name)) {
            rt.addFifoMod(t, owner.spec.unitId, { key: "cc_immunity", label: "행동 제어 면역", kind: "buff", stat: "cc_immunity", value: 1, turns, baseChance: 100 });
          } else if (/생명력 고정/.test(name)) {
            rt.addFifoMod(t, owner.spec.unitId, { key: "hp_lock", label: "생명력 고정", kind: "buff", stat: "hp_lock", value: 1, turns, baseChance: 100 });
          } else if (/^링크$/.test(name)) {
            // 링크 감소율 = 부가효과 상세 '균등하게 분배하여 N%만큼 감소' (루디 각성 20%, 아킬라)
            const lv = detailFor(g.details, "링크")?.linkPct ?? 20;
            rt.addFifoMod(t, owner.spec.unitId, { key: "link", label: "링크", kind: "buff", stat: "link", value: lv, turns, baseChance: 100 });
          } else if (/우위/.test(name) && /(\d+)\s*턴\s*증가/.test(op.coeffOrValue || "")) {
            // '우위 1턴 증가, 우위 미보유 시 우위 1턴 (본래 턴 초과 불가)' (선란 스킬 2회)
            const inc = Number((op.coeffOrValue.match(/(\d+)\s*턴\s*증가/) || [])[1] ?? 1);
            const fresh = Number((op.coeffOrValue.match(/미보유\s*시\s*우위\s*(\d+)\s*턴/) || [])[1] ?? 1);
            const ex = t.fifoMods.find((m) => m.stat === "superiority");
            if (ex) ex.turnsRemaining = Math.min(ex.initialTurns ?? ex.turnsRemaining, ex.turnsRemaining + inc);
            else rt.addFifoMod(t, owner.spec.unitId, { key: "superiority", label: "우위", kind: "buff", stat: "superiority", value: 1, turns: fresh, baseChance: 100 });
          } else if (/우위/.test(name)) {
            rt.addFifoMod(t, owner.spec.unitId, { key: "superiority", label: "우위", kind: "buff", stat: "superiority", value: 1, turns, baseChance: 100 });
          } else if (/모든 피해 면역|피해 면역/.test(name)) {
            rt.addFifoMod(t, owner.spec.unitId, { key: "all_immunity", label: "모든 피해 면역", kind: "buff", stat: "all_immunity", value: 1, turns, baseChance: 100 });
          } else if (/^(.+?)\s*면역$/.test(name) && !/피해\s*면역|행동\s*제어/.test(name)) {
            // 화상 면역·기절 면역 등 특정 상태이상 면역
            const st = name.replace(/\s*면역$/, "").replace(/\s+/g, "");
            rt.addFifoMod(t, owner.spec.unitId, { key: `immune_${st}`, label: name, kind: "buff", stat: "status_immunity", value: 1, turns, baseChance: 100 });
          } else if (/불굴/.test(name)) {
            // "불굴 효과의 피격 횟수 N회 증가": 불굴이 켜져 있을 때만
            const m = op.coeffOrValue.match(/(\d+)\s*회\s*증가/);
            const gain = m ? Number(m[1]) : 1;
            const maxHits = t.initialIndomitableHits ?? 8;
            if (t.indomitableHitsRemaining > 0 && t.indomitableHitsRemaining < maxHits) {
              t.indomitableHitsRemaining = Math.min(maxHits, t.indomitableHitsRemaining + gain);
            } else continue;
          } else {
            rt.pushLog("passive_proc", label, `${name}: 엔진에 아직 없는 생존 효과라 건너뜀`, owner);
            continue;
          }
          // 무엇이 얼마나 생겼는지 (예전엔 '파이 피해 무효화' 만 찍혀 횟수·턴을 알 수 없었음)
          const what = /피해 무효화/.test(name)
            ? `피해 무효화 → 남은 ${t.nullifyHitsRemaining}회`
            : /불굴/.test(name)
            ? `불굴 → 남은 피격 ${t.indomitableHitsRemaining}회`
            : `${name} (${turns}턴)`;
          rt.pushLog("survival", label, `${t.spec.name}: ${what}`, owner);
        }
        return;
      }
      case "stat_mod": {
        const st = statOfEffect(name);
        if (/회복 불가/.test(name)) {
          for (const t of targets)
            rt.addFifoMod(t, owner.spec.unitId, { key: "heal_block", label: "회복 불가", kind: "debuff", stat: "heal_block", value: -1, turns, baseChance: 100 });
          return;
        }
        if (!st) {
          rt.pushLog("passive_proc", label, `${name}: 엔진 스탯을 몰라 건너뜀`, owner);
          return;
        }
        const tpl: CompiledModifierTemplate = {
          key: `watch_${g.id}_${st.stat}`,
          label: name,
          kind: "buff",
          stat: st.stat,
          value: p.value ?? st.fallback,
          turns: p.durationType === "always" || !p.durationValue ? 99 : p.durationValue,
          baseChance: 100,
          ...(p.maxStacks ? { maxStacks: p.maxStacks } : {}),
        };
        // '[피격 N회]' 지속 (루디 '3회 적중당할 시 감쇄 [피격 2회]', 사용자 2026-12-08): 턴 대신 피격 횟수
        const cntHits = p.durationType === "count" && Number(p.durationValue) > 0 ? Number(p.durationValue) : p.durationType ? undefined : Number((op.coeffOrValue.match(/피격\s*(\d+)\s*회/) || [])[1] ?? 0) || undefined;
        if (cntHits) {
          tpl.turns = 99;
          tpl.countHits = cntHits;
        }
        for (const t of targets) rt.addFifoMod(t, owner.spec.unitId, tpl);
        return;
      }
      case "custom":
      case "resource_stack": {
        if (/버프 차단/.test(name)) {
          for (const t of targets)
            rt.addFifoMod(t, owner.spec.unitId, { key: "buff_block", label: "버프 차단", kind: "debuff", stat: "buff_block", value: -1, turns, baseChance: 100 });
          return;
        }
        // 손으로 만든 '각성 게이지 증가 +N' (custom op, 델론즈 각성): resource_stack 과 같게
        if (/각성\s*게이지/.test(name)) {
          const amt = Number(p.amount ?? p.value ?? 0);
          if (amt) for (const t of targets) rt.gainAwakening(t, amt, label);
          rt.pushLog("passive_proc", label, `${name} +${amt}`, owner);
          return;
        }
        // 영웅 고유 효과: 원문 '부가효과 상세내용' 으로 실행
        const bracket = [...op.coeffOrValue.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]).find((b) => !/최대|확률|턴|지속|피격|상시|중첩/.test(b));
        const effName2 = (p.effectName || bracket || name).replace(/\s*\d+\s*(?:중첩|레벨).*$/, "").trim();
        // 효과 사전에 위치별 효과·자체 턴·부여 순간 동작이 있는 효과 (불공정 계약·최후의 심판): 사전 sub-op 대로
        const det = detailFor(g.details, effName2);
        const plan = dictEffectPlan(effName2, det);
        if (plan) {
          const opTurns = p.durationType === "turn" && p.durationValue ? Number(p.durationValue) : turns;
          for (const t of targets) {
            const rowOk = (r?: "front" | "back") => !r || t.spec.row === r;
            const notes: string[] = [];
            for (const st of plan.stats) {
              if (!rowOk(st.row)) continue;
              const tt = st.turns ?? opTurns;
              const mod = { key: `custom_${effName2}_${st.stat}`, label: effName2, kind: (st.value < 0 && !st.stat.includes("vuln") ? "debuff" : "buff") as "debuff" | "buff", stat: st.stat, value: st.value };
              if (tt && tt < 99) rt.addFifoMod(t, owner.spec.unitId, { ...mod, turns: tt, baseChance: 100 });
              else rt.addPermMod(t, { ...mod, groupKey: `custom_${effName2}` });
              notes.push(`${logKo(st.stat)} ${st.value}%${tt && tt < 99 ? ` ${tt}턴` : ""}`);
            }
            for (const a of plan.actions) {
              if (!rowOk(a.row)) continue;
              if (a.key === "cd_reset") rt.reduceCooldowns(t, 99999);
              else if (a.key === "cd_increase") rt.increaseCooldowns(t, a.value);
              else if (a.key === "cd_decrease") rt.reduceCooldowns(t, a.value);
              else if (a.key === "nullify_add") t.nullifyHitsRemaining = Math.min(a.max ?? 99, t.nullifyHitsRemaining + a.value);
              else if (a.key === "heal") {
                const snap = computeUnitCombatSnapshot(owner);
                const base = a.basis === "magic_atk" ? snap.atk : snap.atk;
                const tSnap = computeUnitCombatSnapshot(t);
                const amount = Math.max(0, Math.floor(base * (a.value / 100) * Math.max(0, 1 + (tSnap.incomingHealPct + tSnap.regeneration - tSnap.healDownPct) / 100)));
                rt.applyHeal(owner, t, amount, label);
              }
              notes.push(a.key === "cd_reset" ? "쿨 초기화" : a.key === "nullify_add" ? `${logKo(a.key)} +${a.value}회` : a.key === "heal" ? `${logKo(a.key)} ${a.value}%` : a.key === "cd_increase" || a.key === "cd_decrease" ? `${logKo(a.key)} ${a.value}초` : `${logKo(a.key)} ${a.value}`);
            }
            rt.pushLog("passive_proc", label, `${t.spec.name} ${effName2} (${notes.join(", ")})`, owner);
          }
          return;
        }
        // 초월 '효과 변경 : 전투 시작 시 X [상시]' 로 이미 패시브 [상시]가 된 효과는 '~발동 시 X' 로 다시 걸지 않음 (탄지로 6초월 내비치는 세계)
        if (targets.length > 0 && targets.every((t) => t.spec.passivePermanentMods.some((m) => m.key.startsWith(`custom_${effName2}_`)))) {
          rt.pushLog("passive_proc", label, `${effName2}: 이미 [상시] 보유 (초월 효과 변경)`, owner);
          return;
        }
        const collect = det?.collect;
        if (collect) {
          // 모아서 터지는 효과 (운명의 실·마력 고치, 사용자 2026-12-08 정정): 적중당할 때마다 '해제 가능한 턴제 버프'를 하나씩 따로 얻음
          // (중첩형 아님, 각자 자기 남은 턴). 만료·버프 해제·사망으로 하나씩 사라질 수 있음.
          // 보유 개수가 N개가 되는 순간 N개를 소모하고 무효화(초월 burstNullify 우선)·행동 제어 해제·디버프 해제(burstDispel).
          // 실행 시점 = 행동 정산 ① (연속 발동 ② 보다 먼저, 사실상 즉시) — 아래 dispatch 의 isCollectGroup
          const pp = p as { burstNullify?: number; burstDispel?: number };
          const nullify = pp.burstNullify ?? collect.nullify;
          for (const t of targets) {
            const k = `collect_${effName2}`;
            const ok = rt.addFifoMod(t, owner.spec.unitId, { key: k, label: effName2, kind: "buff", stat: "collect_stack", value: 1, turns: turns || 3, baseChance: 100 });
            if (!ok) {
              rt.pushLog("passive_proc", label, `${effName2} 획득 실패 (버프 차단 등)`, owner);
              continue;
            }
            const held = t.fifoMods.filter((m) => m.stat === "collect_stack" && m.label === effName2);
            if (held.length >= collect.need) {
              const used = new Set(held.slice(0, collect.need));
              t.fifoMods = t.fifoMods.filter((m) => !used.has(m));
              // 소모 시 부여 = 효과 사전 하위 부여 (무효화·행동 제어 해제, 무효화 수치는 op 칸(초월) > 스킬 상세 > 사전)
              const done = rt.applyEffectGrants(effName2, t, {
                sourceUnitId: owner.spec.unitId,
                detail: det,
                nullify: "add",
                override: pp.burstNullify !== undefined ? { "피해 무효화": { value: pp.burstNullify } } : undefined,
              });
              if (done === null) {
                if (nullify) t.nullifyHitsRemaining += nullify;
                if (collect.cleanseCc) rt.cleanseCC(t, 99);
              }
              const dispelled = pp.burstDispel ? rt.dispelAllyDebuffs(t, pp.burstDispel) : 0;
              const what = done ?? [`피해 무효화 ${nullify}회`, ...(collect.cleanseCc ? ["행동 제어 해제"] : [])];
              rt.pushLog(
                "survival",
                label,
                `${t.spec.name}: ${effName2} 획득 → ${collect.need}개 보유 → ${collect.need}개 소모 → ${[...what, ...(pp.burstDispel ? [`디버프 해제 ${dispelled}개`] : [])].join(" · ")}`,
                owner
              );
            } else {
              const ts = held.map((m) => `${m.turnsRemaining}턴`).join("·");
              rt.pushLog("passive_proc", label, `${t.spec.name}: ${effName2} 1개 획득 (${turns || 3}턴, 해제 가능) → 보유 ${held.length}/${collect.need}개 (남은 턴 ${ts})`, owner);
            }
          }
          return;
        }
        // 지연 버프 (상세 'N턴이 지나 버프가 만료되면, X를 획득'): 만료 시 후속 효과는 heroHooks.onFifoModifierExpired 가 상세를 읽어 실행
        if (delayedFollowUp(det, effName2)) {
          for (const t of targets)
            rt.addFifoMod(t, owner.spec.unitId, { key: `delayed_${effName2}`, label: effName2, kind: "buff", stat: "delayed_buff", value: 1, turns, baseChance: 100 });
          rt.pushLog("passive_proc", label, `${targets.map((t) => t.spec.name).join(", ")} ${effName2} (${turns}턴 뒤 후속 효과)`, owner);
          return;
        }
        const stats = customEffectStats(det, effName2, owner.spec.skillEnhanced !== false, owner.spec.transcendence);
        if (stats.length) {
          const stackM = op.coeffOrValue.match(/(\d+)\s*(?:회\s*)?중첩(?!\])/);
          const maxM = op.coeffOrValue.match(/최대\s*(\d+)\s*중첩/);
          const pp = p as { stacksPerApply?: number; maxStacks?: number };
          const add = pp.stacksPerApply ?? (stackM ? Number(stackM[1]) : 1);
          for (const t of targets) {
            const k = `custom_${effName2}`;
            const cur = Math.min(pp.maxStacks ?? (maxM ? Number(maxM[1]) : 99), (t.customCounters[k] ?? 0) + add);
            const prevStacks = t.customCounters[k] ?? 0;
            t.customCounters[k] = cur;
            t.permanentMods = t.permanentMods.filter((m) => m.groupKey !== k);
            if (cur !== prevStacks) emitLater.push({ type: "stack", unit: t, effect: effName2, stacks: cur });
            for (const st of stats) {
              rt.addPermMod(t, { key: `${k}_${st.stat}`, groupKey: k, label: `${effName2} (${cur}중첩)`, kind: st.value < 0 && !st.stat.includes("vuln") ? "debuff" : "buff", stat: st.stat, value: st.value * cur });
            }
          }
          rt.pushLog("passive_proc", label, `${effName2} ${targets.map((t) => `${t.spec.name} ${t.customCounters[`custom_${effName2}`]}중첩`).join(", ")} (${stats.map((x) => `${logKo(x.stat)} ${x.value}%`).join(", ")} ×중첩)`, owner);
          for (const ev of emitLater.splice(0)) emit(ev);
          return;
        }
        // 마력 역류 (멜키르 2초월 '모든 공격 3회 발동 시'): 상태이상 부여 (효과 적중 vs 저항), 만료·사망 전이는 엔진
        if (effName2 === "마력 역류") {
          const chM = op.coeffOrValue.match(/(\d+)%\s*확률/);
          const got = targets.map((t) => `${t.spec.name} ${rt.applyStatusMod(owner, t, { key: "mana_backflow", label: "마력 역류", kind: "debuff", stat: "mana_backflow", value: 1, turns: turns || 1, baseChance: chM ? Number(chM[1]) : 100 }) ? "적용" : "실패"}`);
          rt.pushLog("passive_proc", label, `마력 역류: ${got.join(" / ")}`, owner);
          return;
        }
        rt.pushLog("passive_proc", label, `${name}: 영웅 고유 효과라 아직 실행 안 함`, owner);
        return;
      }
      case "turn_extend": {
        // 턴제 버프 증가 N턴 (본래 턴 초과 불가)
        const n = p.amount ?? Number((op.coeffOrValue.match(/(\d+)\s*턴/) || [])[1] ?? 1);
        // 적 대상·'디버프' = 턴제 디버프 증가, 아니면 턴제 버프 증가. 둘 다 본래 턴 초과 불가 (효과 사전)
        const deb = op.targetSide === "enemy" || /디버프/.test(name);
        const isKind = (m: { kind: string }) => (deb ? m.kind === "debuff" || m.kind === "cc" || m.kind === "dot" : m.kind === "buff" || m.kind === "hot");
        for (const t of targets)
          for (const m of t.fifoMods)
            if (isKind(m) && m.turnsRemaining < 99) m.turnsRemaining = Math.min(m.initialTurns ?? m.turnsRemaining, m.turnsRemaining + n);
        rt.pushLog("passive_proc", label, `턴제 ${deb ? "디버프" : "버프"} 증가 ${n}턴`, owner);
        return;
      }
      default:
        rt.pushLog("passive_proc", label, `${op.opKind} ${name}: 감시표 실행기에 아직 없음`, owner);
    }
  };

  const runGroup = (owner: UnitState, g: CompiledWatchGroup, forcedEnemy?: UnitState): "cc_cancel" | void => {
    if (!owner.alive && g.trigger !== "self_death") return;
    // '자신 사망 시' 는 죽은 순간의 효과라 시전자가 쓰러져 있어도 실행 (시노부 극독, 사용자 2026-12-06):
    // 실행하는 동안만 살아 있는 것으로 두고 끝나면 되돌림 (부활·불사는 그 뒤 정산 ① 에서)
    if (!owner.alive) {
      owner.alive = true;
      try {
        return runGroupBody(owner, g, forcedEnemy);
      } finally {
        owner.alive = false;
      }
    }
    return runGroupBody(owner, g, forcedEnemy);
  };

  const runGroupBody = (owner: UnitState, g: CompiledWatchGroup, forcedEnemy?: UnitState): "cc_cancel" | void => {
    rt.pushLog("passive_proc", `${g.heroName} [${g.skillName}] ${g.label}`, "조건 충족 → 발동", owner);
    // 생명력 교환이 있는 묶음은 교환 대상에게 나머지 효과(회복 불가·버프 차단)를 같이 건다
    const swapOp = g.directOps.find((o) => o.opKind === "hp_swap");
    let shared: UnitState[] | undefined;
    if (swapOp) {
      shared = pickTargets(owner, swapOp).slice(0, 1);
      const enemy = shared[0];
      if (enemy) {
        const ownPct = owner.hp / Math.max(1, owner.maxHp);
        const enemyPct = enemy.hp / Math.max(1, enemy.maxHp);
        if (enemyPct > ownPct) {
          owner.hp = Math.max(1, Math.min(owner.maxHp, Math.floor(owner.maxHp * enemyPct)));
          enemy.hp = Math.max(1, pveFloorHp(enemy), Math.min(enemy.maxHp, Math.floor(enemy.maxHp * ownPct))); // PvE HP 하한 밑으로는 X
          // 생명력 교환으로 HP 가 바뀜 → 'HP N% 이하' 감시 (교환받은 적이 N% 아래로 내려갈 수 있음)
          emit({ type: "hp_check", unit: enemy });
          emit({ type: "hp_check", unit: owner });
          rt.pushLog(
            "survival",
            `${g.heroName} 생명력 교환`,
            `${enemy.spec.name}(${Math.round(enemyPct * 100)}%→${Math.round(ownPct * 100)}%) ↔ ${owner.spec.name}(${Math.round(enemyPct * 100)}%)`,
            owner
          );
        }
      }
    }
    for (const op of g.directOps) {
      if (op.opKind === "hp_swap") continue;
      const useShared = shared && op.targetSide === "enemy" && op.targetSelector === swapOp?.targetSelector;
      runDirectOp(owner, op, g, useShared ? shared : undefined);
    }
    if (g.callSkill) {
      // 스킬 호출: 그 스킬 전체를 별개 행동으로 (쿨타임·각성 게이지·스킬 횟수 영향 없음)
      if (!owner.alive) return;
      if (owner.fifoMods.some((m) => m.kind === "cc")) return "cc_cancel" as const;
      rt.triggerFreeSkill(owner, g.callSkill, "passive", `${g.heroName} [${g.callSkill.name}] (${g.label})`);
    }
    if (g.skill) {
      const sk = g.skill as CompiledSkillSpec;
      const attacks = sk.hits > 0 && (sk.atkCoeffPerHit > 0 || sk.defCoeffPerHit > 0 || (sk.fixedDamagePerHit ?? 0) > 0 || sk.targetMaxHpCoeffPerHit > 0);
      // 막기 성공 반응(아리스 각성)은 행동 제어 중에도 나감 (사용자 2026-12-06)
      if (attacks && g.trigger !== "on_block_count" && owner.fifoMods.some((m) => m.kind === "cc")) return;
      // 막기 성공 시 반응 공격 = 완전한 공격 (아리스, 사용자 2026-12-06). 그 밖의 조건 발동은 불완전
      const tag = g.trigger === "on_block_count" ? ("reaction" as const) : ("passive" as const);
      rt.triggerFreeSkill(owner, sk, tag, `${g.heroName} [${g.skillName}] ${g.label}`, 1, forcedEnemy?.alive ? forcedEnemy : undefined);
    }
  };

  /** 사망 후 부활(부활·불사·불굴) 때 그 영웅의 감시 횟수를 0으로 (전투당·라운드당 사용 기록은 유지, 사용자 2026-12-06) */
  const resetCounters = (u: UnitState) => {
    for (const st of states) {
      if (st.owner !== u) continue;
      // 감시 카운터(N회·N명)는 부활해도 이어짐 (사용자 2026-12-07: 바엘 적군 사망 수, 윤건 모든 공격 2회). 큐 자리만 비움
      st.queuedLife = undefined;
      hpBelow.set(st, false);
      st.hpQueued = false;
    }
  };

  /** PvE 라운드 전이: 빠진 유닛의 감시 항목을 지우고 새 유닛 것을 더함 (남은 유닛의 횟수·전투당 사용 기록은 그대로) */
  const replaceOwners = (removed: UnitState[], added: UnitState[]) => {
    const gone = new Set(removed);
    for (let i = states.length - 1; i >= 0; i--) if (gone.has(states[i].owner)) states.splice(i, 1);
    for (const u of added) {
      for (const g of u.spec.watchGroups ?? []) {
        states.push({ owner: u, group: g, count: 0, firedBattle: 0, roundIdx: -1, firedRound: 0, phaseIdx: -1, firedPhase: 0 });
      }
    }
  };

  return {
    emit,
    resetCounters,
    replaceOwners,
    get size() {
      return states.length;
    },
  };
}

/** 카운터(N회·N명·N중첩 셈)를 채워야 발동하는 묶음인지. 사건 하나로 바로 발동(부활 시·사망 시 등)하면 false */
export function isCounterGroup(g: Pick<CompiledWatchGroup, "need" | "altSkillNeed">): boolean {
  return (g.need ?? 1) > 1 || !!g.altSkillNeed;
}

/** 감시 묶음의 종류: 다른 스킬을 통째로 부르면 행동, 아니면 상태 (자원 op 는 실행할 때 따로 적재) */
export function watchGroupClass(g: Pick<CompiledWatchGroup, "callSkill">): OpClass {
  return g.callSkill ? "action" : "state";
}
