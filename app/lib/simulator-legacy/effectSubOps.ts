import type { EffectDetail } from "./effectDetail";

/**
 * 효과 사전 sub-op (사용자 결정 2026-12-05)
 *
 * op 는 효과 이름·지속·중첩·확률만 갖고, 효과가 실제로 하는 일은 효과 사전 한 항목의 sub-op 목록에 둔다.
 *  - stat: 스탯 하나 (귀면 = 물리 공격력 7% + 치명타 피해 10%)
 *  - mechanic: 엔진 규칙 (우위 판정·축복 상한·링크 분배 등). 동작은 엔진 코드, 수치는 params
 *
 * 수치 우선순위: op 값 > 그 스킬 부가효과 상세(상세 문형과 맞춰 읽음) > 사전 기본값.
 * 이 파일은 브라우저(효과 사전 화면)와 엔진이 같이 쓴다.
 */

export interface EffectSubOpParam {
  /** 상세 문형 자리표시 이름 (percentage_1 등) */
  slot: string;
  /** 자리표시 앞뒤 글 (무엇의 수치인지) */
  context: string;
  /** 사전 기본값 (스킬 상세에서 가장 많이 나온 값) */
  value?: number;
}

export interface EffectSubOp {
  /** stat = 스탯 증감, mechanic = 엔진 규칙(코드), action = 부여 순간 한 번 하는 동작(쿨 초기화·쿨 증가·회복·무효화 증가),
   *  grant = 본체 규칙이 발동하는 순간 다른 효과를 부여·획득 (우위 → 공격자에게 방어력 감소, 사용자 2026-12-06) */
  kind: "stat" | "mechanic" | "action" | "grant";
  /** stat: 엔진 스탯 키 (phys_atk_pct …) / mechanic: 엔진 규칙 이름 (효과 이름) */
  key: string;
  /** 사람이 읽는 이름 (물리 공격력 증가) */
  label: string;
  /** stat: 수치를 읽는 자리표시 (없으면 value 고정) */
  slot?: string;
  /** stat: 사전 기본값 (부호 포함, % 단위. 관통처럼 수치 없는 효과는 1) */
  value?: number;
  /** stat: 감소 문장이면 -1 (스킬 상세 값에 곱함) */
  sign?: 1 | -1;
  /** mechanic: 수치 칸들 */
  params?: EffectSubOpParam[];
  /** 받는 대상의 위치 조건 (불공정 계약 '전열: … 후열: …') */
  row?: "front" | "back";
  /** stat: 효과 안에서 정한 자체 지속 턴 ('물리 공격력 증가 25% [2턴 지속]') */
  turnsSlot?: string;
  turns?: number;
  /** action: 상한 ('무효화 [피격 1회] 증가 (최대 6회)') */
  maxSlot?: string;
  max?: number;
  /** action heal: 시전자 공격력 기준 / grant '추가 피해': 피해 기준 (atk = 효과를 건 시전자 공격력, target_max_hp = 보유자 최대 생명력) */
  basis?: "phys_atk" | "magic_atk" | "atk" | "target_max_hp";
  /** grant '추가 피해': 상한 = 시전자 공격력의 N% ('생명력 비례 피해는 시전자 공격력의 350% 제한') */
  capSlot?: string;
  cap?: number;
  /** grant: 받는 쪽 (효과 보유자 기준) = 공격자 / 보유자 자신 / 보유자와 같은 팀 / 효과를 건 시전자(표식 '자신: …') */
  to?: "attacker" | "holder" | "holder_team" | "source";
  /** grant: 본체 규칙의 어느 순간 (화면용 글) */
  when?: string;
  /** grant: 부여 효과가 스탯이면 엔진 스탯 키 (방어력 감소 = def_pct) */
  stat?: string;
  /** grant: 수치 단위 (% 기본, 턴·초·회) */
  unit?: string;
  chanceSlot?: string;
  chance?: number;
  stackSlot?: string;
  stacks?: number;
  maxStackSlot?: string;
  maxStacks?: number;
  /** grant: 받는 인원 (마력 역류 전이 N명) */
  countSlot?: string;
  count?: number;
}

/**
 * 본체 규칙 + 하위 부여 (사용자 결정 2026-12-06): 다른 효과를 부여·획득하는 효과는 그 부여를 grant sub-op 로 따로 둔다.
 * 같은 공격 1회 제한·확정 빗나감 같은 판정은 본체(mechanic) 규칙에 남는다.
 * slot 이름은 효과 상세 문형 자리표시 (값은 fillDefaults 가 채움)
 */
const GRANT_SPECS: Record<string, Array<Omit<EffectSubOp, "kind">>> = {
  우위: [
    { key: "방어력 감소", label: "방어력 감소", to: "attacker", when: "우위로 빗나갈 때 (한 공격에 1회)", stat: "def_pct", sign: -1, slot: "probability_percent_1", turnsSlot: "duration_turns_1", chanceSlot: "probability_percent_2" },
    { key: "빗나감 확률 증가", label: "빗나감 확률 증가", to: "attacker", when: "우위로 빗나갈 때 (한 공격에 1회)", stat: "miss_rate_pct", sign: 1, slot: "percentage_2", turnsSlot: "duration_turns_1", chanceSlot: "probability_percent_2" },
  ],
  폭탄: [
    { key: "턴제 버프 감소", label: "턴제 버프 감소", to: "holder", when: "만료되어 터질 때", slot: "duration_turns_1", unit: "턴", chanceSlot: "probability_percent_1" },
    { key: "마비", label: "마비", to: "holder", when: "만료되어 터질 때", turnsSlot: "duration_turns_2", chanceSlot: "probability_percent_2" },
  ],
  "수정 결정": [{ key: "쿨타임 증가", label: "쿨타임 증가", to: "holder", when: "피격 횟수를 채워 터질 때", slot: "duration_seconds_1", unit: "초", chanceSlot: "probability_percent_1" }],
  "악성 채무": [
    { key: "방어력 감소", label: "방어력 감소", to: "holder", when: "피격 횟수를 채울 때 (보스 제외)", stat: "def_pct", sign: -1, slot: "percentage_1", stackSlot: "stack_count_1", maxStackSlot: "stack_count_2", chanceSlot: "probability_percent_1" },
    { key: "물리 취약", label: "물리 취약", to: "holder", when: "피격 횟수를 채울 때 (보스 제외)", stat: "phys_vuln_pct", sign: 1, slot: "percentage_2", stackSlot: "stack_count_3", maxStackSlot: "stack_count_4", chanceSlot: "probability_percent_1" },
  ],
  "마력 역류": [{ key: "마력 역류", label: "마력 역류 전이", to: "holder_team", when: "만료되거나 보유자 사망 시", countSlot: "target_count_1", chanceSlot: "probability_percent_1" }],
  "지연 버프": [
    { key: "피해 무효화", label: "모든 피해 무효화", to: "holder", when: "턴이 지나 만료될 때", slot: "hit_count_1", unit: "회" },
    { key: "물리 공격력 증가", label: "물리 공격력 증가", to: "holder", when: "턴이 지나 만료될 때", stat: "phys_atk_pct", sign: 1, slot: "percentage_1", turnsSlot: "duration_turns_2" },
  ],
  수호령: [
    { key: "모든 피해 면역", label: "모든 피해 면역", to: "holder", when: "턴이 지나 만료될 때", turnsSlot: "duration_turns_2" },
    { key: "행동 제어 면역", label: "행동 제어 면역", to: "holder", when: "턴이 지나 만료될 때", turnsSlot: "duration_turns_2" },
  ],
  "운명의 실": [{ key: "피해 무효화", label: "모든 피해 무효화", to: "holder", when: "N개 모여 모두 소모할 때", slot: "hit_count_2", unit: "회" }],
  "마력 고치": [
    { key: "피해 무효화", label: "모든 피해 무효화", to: "holder", when: "3개 모여 모두 소모할 때", slot: "hit_count_1", unit: "회" },
    { key: "행동 제어 해제", label: "모든 행동 제어 해제", to: "holder", when: "3개 모여 모두 소모할 때" },
  ],
};
const GRANT_SLOT_KEYS = [
  ["slot", "value"],
  ["turnsSlot", "turns"],
  ["chanceSlot", "chance"],
  ["stackSlot", "stacks"],
  ["maxStackSlot", "maxStacks"],
  ["countSlot", "count"],
  ["capSlot", "cap"],
] as const;

/** mechanic 의 부여 자리표시를 grant sub-op 로 옮긴다 (값 포함). 이미 grant 가 있으면 그대로 */
export function splitGrantSubOps(subOps: EffectSubOp[]): EffectSubOp[] {
  if (subOps.some((o) => o.kind === "grant")) return subOps;
  const out: EffectSubOp[] = [];
  for (const o of subOps) {
    const spec = o.kind === "mechanic" ? GRANT_SPECS[o.key] : undefined;
    if (!spec) {
      out.push(o);
      continue;
    }
    const vals: Record<string, number | undefined> = {};
    for (const p of o.params || []) vals[p.slot] = p.value;
    const moved = new Set<string>();
    const grants: EffectSubOp[] = spec.map((g) => {
      const r: EffectSubOp = { kind: "grant", ...g };
      for (const [sk, vk] of GRANT_SLOT_KEYS) {
        const slot = g[sk];
        if (!slot) continue;
        moved.add(slot);
        const v = vals[slot];
        if (v !== undefined) (r as unknown as Record<string, number>)[vk] = vk === "value" ? (g.sign ?? 1) * v : v;
      }
      return r;
    });
    // 여러 부여가 같이 쓰는 자리표시(우위 확률·턴)도 부여 쪽으로. 본체엔 본체 규칙 수치만
    out.push({ ...o, params: (o.params || []).filter((p) => !moved.has(p.slot)) }, ...grants);
  }
  return out;
}

export interface EffectSubOpsRecord {
  subOps: EffectSubOp[];
  /** 자동 채움 근거: 상세 문형과 맞은 스킬 상세 수 */
  samples?: number;
  /** 값이 스킬마다 다른 자리표시 → 값 목록 (형태마다 다름: 축복 40/25) */
  variants?: Record<string, number[]>;
  auto?: boolean;
}

/* ---------- 스탯 이름(문장 주어) → 엔진 스탯 ---------- */
// [주어, 증가 시 스탯, 증가 부호, 감소 시 스탯, 감소 부호]
const STAT_NOUNS: Array<[RegExp, string, 1 | -1, string, 1 | -1]> = [
  [/^주는\s*물리\s*피해(?:량)?$/, "phys_dmg_up_pct", 1, "phys_dmg_up_pct", -1],
  [/^주는\s*마법\s*피해(?:량)?$/, "magic_dmg_up_pct", 1, "magic_dmg_up_pct", -1],
  [/^주는\s*피해(?:량)?$/, "dmg_up_pct", 1, "dmg_up_pct", -1],
  [/^받는\s*물리\s*피해(?:량)?$/, "phys_vuln_pct", 1, "phys_vuln_pct", -1],
  [/^받는\s*마법\s*피해(?:량)?$/, "magic_vuln_pct", 1, "magic_vuln_pct", -1],
  [/^받는\s*피해(?:량)?(?:\s*감소)?$/, "dr_pct", -1, "dr_pct", 1],
  [/^받는\s*회복량$/, "incoming_heal_pct", 1, "heal_down_pct", -1],
  [/^받는\s*보호막(?:량)?$/, "shield_in_pct", 1, "shield_down_pct", -1],
  [/^모든\s*공격력$/, "all_atk_pct", 1, "all_atk_pct", -1],
  [/^물리\s*공격력$/, "phys_atk_pct", 1, "phys_atk_pct", -1],
  [/^마법\s*공격력$/, "magic_atk_pct", 1, "magic_atk_pct", -1],
  [/^공격력$/, "all_atk_pct", 1, "all_atk_pct", -1],
  [/^방어력$/, "def_pct", 1, "def_pct", -1],
  [/^최대\s*생명력$/, "hp_pct", 1, "hp_pct", -1],
  [/^치명타\s*확률$/, "crit_rate_pct", 1, "crit_rate_pct", -1],
  [/^치명타\s*피해(?:량)?$/, "crit_dmg_pct", 1, "crit_dmg_pct", -1],
  [/^약점\s*공격\s*확률$/, "weak_rate_pct", 1, "weak_rate_pct", -1],
  [/^약점\s*공격\s*피해(?:량)?$/, "weak_dmg_up_pct", 1, "weak_dmg_up_pct", -1],
  [/^막기\s*확률$/, "block_rate_pct", 1, "block_rate_pct", -1],
  [/^효과\s*적중$/, "effect_hit_pct", 1, "effect_hit_pct", -1],
  [/^효과\s*저항$/, "effect_resist_pct", 1, "effect_resist_pct", -1],
  [/^효과\s*적용\s*확률$/, "effect_apply_pct", 1, "effect_apply_pct", -1],
  [/^(?:공격이\s*)?빗나갈\s*확률|^빗나감\s*확률$/, "miss_rate_pct", 1, "miss_rate_pct", -1],
  [/^반격\s*확률$/, "counter_rate_pct", 1, "counter_rate_pct", -1],
  [/^협공\s*확률$/, "coop_rate_pct", 1, "coop_rate_pct", -1],
  [/^속공$/, "haste_pct", 1, "haste_pct", -1],
];
const STAT_KO: Record<string, string> = {
  phys_dmg_up_pct: "주는 물리 피해량", magic_dmg_up_pct: "주는 마법 피해량", dmg_up_pct: "주는 피해량",
  phys_vuln_pct: "받는 물리 피해", magic_vuln_pct: "받는 마법 피해", dr_pct: "받는 피해 감소",
  incoming_heal_pct: "받는 회복량", heal_down_pct: "받는 회복량 감소", shield_in_pct: "받는 보호막", shield_down_pct: "받는 보호막 감소",
  all_atk_pct: "모든 공격력", phys_atk_pct: "물리 공격력", magic_atk_pct: "마법 공격력", def_pct: "방어력", hp_pct: "최대 생명력",
  crit_rate_pct: "치명타 확률", crit_dmg_pct: "치명타 피해", weak_rate_pct: "약점 공격 확률", weak_dmg_up_pct: "약점 공격 피해량",
  block_rate_pct: "막기 확률", effect_hit_pct: "효과 적중", effect_resist_pct: "효과 저항", effect_apply_pct: "효과 적용 확률",
  miss_rate_pct: "빗나감 확률", counter_rate_pct: "반격 확률", coop_rate_pct: "협공 확률", haste_pct: "속공",
  def_ignore_pct: "방어 무시", always_penetrate: "모든 공격 관통",
};
export const statLabelKo = (stat: string) => STAT_KO[stat] || stat;

function statOfNoun(noun: string, dir: "증가" | "감소"): { stat: string; sign: 1 | -1 } | null {
  const n = noun.replace(/\s+/g, " ").trim();
  for (const [re, up, upSign, down, downSign] of STAT_NOUNS) {
    if (re.test(n)) return dir === "증가" ? { stat: up, sign: upSign } : { stat: down, sign: downSign };
  }
  return null;
}

/* ---------- 상세 문형 ↔ 스킬 상세 ---------- */
const PH = /\{\{\s*([a-z_]+\d*)\s*\}\}/g;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 상세 문형을 정규식으로 (자리표시 = 숫자 묶음). 띄어쓰기·쉼표 차이는 무시 */
export function templateRegex(template: string): { re: RegExp; slots: string[] } | null {
  const t = String(template || "").trim();
  if (!t) return null;
  const slots: string[] = [];
  let src = "";
  let last = 0;
  for (const m of t.matchAll(PH)) {
    src += esc(t.slice(last, m.index)).replace(/\s+/g, "\\s*");
    src += "([\\d,]+(?:\\.\\d+)?)";
    slots.push(m[1]);
    last = (m.index ?? 0) + m[0].length;
  }
  src += esc(t.slice(last)).replace(/\s+/g, "\\s*");
  // 문형 끝의 마침표·괄호 설명은 스킬마다 빠지기도 함 → 첫 자리표시 뒤 마지막 문장은 앞부분만 맞아도 됨
  try {
    return { re: new RegExp(src.replace(/\\\.$/, "\\.?")), slots };
  } catch {
    return null;
  }
}

/** 스킬 원문의 '부가효과 상세내용' 에서 효과 이름 단락 (이름 줄 다음 줄들) */
export function detailParagraph(raw: string | null | undefined, effect: string): string | null {
  const txt = String(raw || "");
  const at = txt.search(/(?:부가|추가)\s*효과\s*상세/);
  if (at < 0) return null;
  const lines = txt.slice(at).split(/\r?\n/);
  const key = effect.replace(/\s+/g, "");
  const i = lines.findIndex((l) => l.replace(/^-\s*/, "").replace(/\(중첩\)/, "").replace(/\s+/g, "") === key);
  if (i < 0) return null;
  const body: string[] = [];
  for (let k = i + 1; k < lines.length && !/^-\s*\S/.test(lines[k]); k++) body.push(lines[k].trim());
  return body.join(" ").trim() || null;
}

/** 스킬 상세 문장에서 자리표시 값 읽기 (문형과 안 맞으면 null) */
export function readSlotValues(template: string, paragraph: string | null | undefined): Record<string, number> | null {
  if (!paragraph) return null;
  const tr = templateRegex(template);
  if (!tr || !tr.slots.length) return null;
  const m = paragraph.replace(/\s+/g, " ").match(tr.re);
  if (!m) return null;
  const out: Record<string, number> = {};
  tr.slots.forEach((s, i) => {
    out[s] = Number(String(m[i + 1]).replace(/,/g, ""));
  });
  return out;
}

/* ---------- 상세 문형 → sub-op (자동) ---------- */
const MECHANIC_CATEGORIES = /행동\s*제어|지속\s*피해|생존|회복|버프\s*해제|디버프|특수|피해량\s*종류|스탯\s*비례/;

/**
 * 상세 문형에서 sub-op 를 만든다.
 * 스탯 문장('물리 공격력이 N% 증가', 'X N%, Y N% 증가', '방어력을 N% 무시', '관통 효과가 적용')은 stat,
 * 나머지 자리표시·규칙 문장은 그 효과 이름의 mechanic 하나로 묶는다.
 */
// 조건이 붙은 구절(피격 시·만료되면·보유할 시·N마다 …)은 스탯이 아니라 규칙
const RULE_WORDS = /시[,\s]|되면|경우|마다|동안|만큼\s*피해|피해를\s*입|생명력을\s*회복|부여|획득|해제|초기화/;
export function deriveSubOps(name: string, category: string, template: string): EffectSubOp[] {
  const t = String(template || "").replace(/\s+/g, " ").trim();
  const out: EffectSubOp[] = [];
  const used = new Set<string>();
  let hasRule = false;
  // 자리표시를 표시 숫자로 바꿔 문장 규칙으로 읽는다 (N = 자리표시)
  const slotAt: string[] = [];
  const marked = t.replace(PH, (_m, s) => {
    slotAt.push(s);
    return `§${slotAt.length - 1}§`;
  });
  const VAL = "(§\\d+§|\\d+(?:\\.\\d+)?)";
  const valOf = (v: string): { slot?: string; value?: number } => {
    const m = v.match(/§(\d+)§/);
    return m ? { slot: slotAt[Number(m[1])] } : { value: Number(v) };
  };
  // 부여 순간 동작: '스킬 쿨타임을 초기화합니다' (최후의 심판)
  let cdResetClause = false;
  if (/스킬\s*쿨타임을\s*초기화/.test(marked)) {
    out.push({ kind: "action", key: "cd_reset", label: "부여 시 스킬 쿨타임 초기화" });
    cdResetClause = true;
  }
  // 위치별 효과: '전열: 쿨타임 증가 N초, 시전자 물리 공격력 N%만큼 회복 후열: 물리 공격력 증가 N% [N턴 지속], 피해 무효화 [피격 N회] 증가 (최대 N회)'
  let body0 = marked;
  const rowSegs = [...marked.matchAll(/(전열|후열)\s*:\s*(.*?)(?=(?:전열|후열)\s*:|$)/g)];
  if (rowSegs.length) {
    body0 = marked.slice(0, rowSegs[0].index ?? 0);
    for (const rs of rowSegs) {
      const row = rs[1] === "전열" ? "front" : "back";
      for (const cl0 of rs[2].split(/\s*,\s*|(?<=회복)\s+/)) {
        const cl = cl0.trim().replace(/\.$/, "");
        if (!cl) continue;
        let m: RegExpMatchArray | null;
        if ((m = cl.match(new RegExp(`^쿨타임\\s*(증가|감소)\\s*${VAL}초`)))) {
          const v = valOf(m[2]);
          if (v.slot) used.add(v.slot);
          out.push({ kind: "action", key: m[1] === "증가" ? "cd_increase" : "cd_decrease", label: `쿨타임 ${m[1]} (초)`, row, ...v });
        } else if ((m = cl.match(new RegExp(`시전자\\s*(물리|마법)?\\s*공격력\\s*(?:의\\s*)?${VAL}%\\s*만큼\\s*(?:생명력\\s*)?회복`)))) {
          const v = valOf(m[2]);
          if (v.slot) used.add(v.slot);
          out.push({ kind: "action", key: "heal", label: `시전자 ${m[1] || ""} 공격력 % 회복`.replace(/\s+/g, " "), row, basis: m[1] === "마법" ? "magic_atk" : m[1] === "물리" ? "phys_atk" : "atk", ...v });
        } else if ((m = cl.match(new RegExp(`무효화\\s*\\[피격\\s*${VAL}회\\]\\s*증가\\s*(?:\\(최대\\s*${VAL}회\\))?`)))) {
          const v = valOf(m[1]);
          if (v.slot) used.add(v.slot);
          const mx = m[2] ? valOf(m[2]) : {};
          if (mx.slot) used.add(mx.slot);
          out.push({ kind: "action", key: "nullify_add", label: "모든 피해 무효화 횟수 증가", row, ...v, ...(mx.slot ? { maxSlot: mx.slot } : mx.value !== undefined ? { max: mx.value } : {}) });
        } else if ((m = cl.match(new RegExp(`^(.+?)\\s*(증가|감소)\\s*${VAL}%\\s*(?:\\[${VAL}턴\\s*지속\\])?$`)))) {
          const st = statOfNoun(m[1], m[2] as "증가" | "감소");
          if (!st) continue;
          const v = valOf(m[3]);
          if (v.slot) used.add(v.slot);
          const tv = m[4] ? valOf(m[4]) : {};
          if (tv.slot) used.add(tv.slot);
          const lk = statLabelKo(st.stat);
          out.push({
            kind: "stat", key: st.stat, label: /(증가|감소)$/.test(lk) ? lk : `${lk} ${m[2]}`, sign: st.sign, row, ...v,
            ...(v.value !== undefined ? { value: st.sign * v.value } : {}),
            ...(tv.slot ? { turnsSlot: tv.slot } : tv.value !== undefined ? { turns: tv.value } : {}),
          });
        }
      }
    }
  }
  // 문장 단위 (마침표), 쉼표 묶음 'X N%, Y N% 증가'
  // 'X 이 N% 증가하고, 스킬 쿨타임을 초기화합니다' 처럼 한 문장에 스탯 구절 + 규칙 구절 → 구절로 나눔 (규칙 구절부터 뒤는 규칙)
  const pieces: string[] = [];
  for (const sent of body0.split(/(?<=니다\.?)\s*|(?<=\.)\s+/)) {
    let rule = false;
    for (const c of sent.split(/(?<=(?:증가|감소)하고),?\s*/)) {
      const s = c.replace(/^\(중첩\)\s*/, "").trim();
      if (!s) continue;
      if (rule || (RULE_WORDS.test(s) && !/^단,/.test(s))) {
        rule = true;
        // 동작으로 읽은 구절(쿨 초기화)·위치별 효과 머리말은 엔진 규칙으로 남기지 않음
        const handled = (cdResetClause && /쿨타임을\s*초기화/.test(s)) || (rowSegs.length > 0 && /위치에\s*따라/.test(s));
        if (!handled) hasRule = true;
        continue;
      }
      pieces.push(s.replace(/^자신의\s*/, ""));
    }
  }
  for (const s of pieces) {
    const tail = s.match(/(증가|감소)(?:합니다|하고)?\.?\s*$/);
    if (tail) {
      const dir = tail[1] as "증가" | "감소";
      const body = s.replace(/^단,\s*/, "").replace(/\s*(증가|감소)(?:합니다|하고)?\.?\s*$/, "");
      // 'X N%, Y N%' 또는 쉼표 없이 'X가 N% Y가 N%' (마력 정화)
      for (const part of body.split(/\s*,\s*|(?<=%)\s+(?=[가-힣])/)) {
        const pm = part.match(new RegExp(`^(.+?)(?:이|가)?\\s*${VAL}%(?:만큼)?$`));
        if (!pm) continue;
        const st = statOfNoun(pm[1].replace(/[이가]$/, ""), dir);
        if (!st) continue;
        const v = valOf(pm[2]);
        if (v.slot) used.add(v.slot);
        const lk = statLabelKo(st.stat);
        out.push({ kind: "stat", key: st.stat, label: /(증가|감소)$/.test(lk) ? lk : `${lk} ${dir}`, sign: st.sign, ...v, ...(v.value !== undefined ? { value: st.sign * v.value } : {}) });
      }
      continue;
    }
    const ig = s.match(new RegExp(`방어력을\\s*${VAL}%\\s*무시`));
    if (ig) {
      const v = valOf(ig[1]);
      if (v.slot) used.add(v.slot);
      out.push({ kind: "stat", key: "def_ignore_pct", label: "방어 무시", sign: 1, ...v });
      continue;
    }
    if (/모든\s*공격에\s*관통\s*효과가\s*적용/.test(s)) out.push({ kind: "stat", key: "always_penetrate", label: "모든 공격 관통", value: 1, sign: 1 });
  }
  // 스탯으로 못 읽은 자리표시·규칙 문장 → 효과 이름의 엔진 규칙 (수치 칸 = 그 자리표시가 든 구절)
  const rest = slotAt.filter((s) => !used.has(s));
  if (rest.length > 0 || hasRule || !out.length) {
    const clauses = t.split(/(?<=니다\.?)\s*|(?<=\.)\s+|\s*,\s*/);
    const params: EffectSubOpParam[] = rest.map((slot) => {
      const c = clauses.find((x) => new RegExp(`\\{\\{\\s*${slot}\\s*\\}\\}`).test(x)) || "";
      return { slot, context: c.replace(/니다\.?$/, "").trim() };
    });
    out.push({ kind: "mechanic", key: name, label: `${name} (엔진 규칙)`, params });
  }
  return out;
}

/** 모든 스킬 원문에서 이 효과의 상세 단락을 찾아 자리표시 기본값(가장 많이 나온 값)과 값 목록을 채운다 */
export function fillDefaults(subOps: EffectSubOp[], template: string, paragraphs: string[]): { subOps: EffectSubOp[]; samples: number; variants: Record<string, number[]> } {
  const counts: Record<string, Map<number, number>> = {};
  let samples = 0;
  for (const p of paragraphs) {
    const v = readSlotValues(template, p);
    if (!v) continue;
    samples++;
    for (const [k, n] of Object.entries(v)) {
      const m = counts[k] ?? (counts[k] = new Map());
      m.set(n, (m.get(n) ?? 0) + 1);
    }
  }
  const best: Record<string, number> = {};
  const variants: Record<string, number[]> = {};
  for (const [k, m] of Object.entries(counts)) {
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    best[k] = arr[0][0];
    if (arr.length > 1) variants[k] = arr.map((x) => x[0]).sort((a, b) => a - b);
  }
  const filled = subOps.map((o) => {
    if (o.kind === "action") {
      const r = { ...o };
      if (o.slot && best[o.slot] !== undefined) r.value = best[o.slot];
      if (o.maxSlot && best[o.maxSlot] !== undefined) r.max = best[o.maxSlot];
      return r;
    }
    if (o.kind === "stat" && o.turnsSlot && best[o.turnsSlot] !== undefined) o = { ...o, turns: best[o.turnsSlot] };
    if (o.kind === "stat" && o.slot && best[o.slot] !== undefined) return { ...o, value: (o.sign ?? 1) * best[o.slot] };
    if (o.kind === "mechanic" && o.params) return { ...o, params: o.params.map((p) => (best[p.slot] !== undefined ? { ...p, value: best[p.slot] } : p)) };
    return o;
  });
  return { subOps: splitGrantSubOps(filled), samples, variants };
}

/** 효과 사전 sub-op + 그 스킬 상세 → 실제 스탯 값 (스킬 상세 > 사전 기본값) */
export function resolveStatSubOps(
  rec: EffectSubOpsRecord | null | undefined,
  template: string,
  skillParagraph: string | null | undefined
): Array<{ stat: string; value: number; from: "skill" | "dict" }> {
  if (!rec?.subOps?.length) return [];
  const vals = readSlotValues(template, skillParagraph);
  const out: Array<{ stat: string; value: number; from: "skill" | "dict" }> = [];
  for (const o of rec.subOps) {
    if (o.kind !== "stat") continue;
    if (o.slot && vals && vals[o.slot] !== undefined) out.push({ stat: o.key, value: (o.sign ?? 1) * vals[o.slot], from: "skill" });
    else if (o.value !== undefined) out.push({ stat: o.key, value: o.value, from: "dict" });
  }
  return out;
}

/** sub-op 한 줄 글 (화면용) */
const ROW_KO = { front: "전열", back: "후열" } as const;
export function subOpText(o: EffectSubOp): string {
  const rowTag = o.row ? `[${ROW_KO[o.row]}] ` : "";
  if (o.kind === "action") {
    const v = o.value !== undefined ? ` ${o.value}` : o.key === "cd_reset" ? "" : " N";
    return `${rowTag}${o.label}${v}${o.max !== undefined ? ` (최대 ${o.max})` : ""}`;
  }
  if (o.kind === "grant") {
    const who = o.to === "attacker" ? "공격자에게" : o.to === "source" ? "건 시전자에게" : o.to === "holder_team" ? `같은 팀${o.count !== undefined ? ` ${o.count}명` : ""}에게` : "보유자에게";
    const v = o.value !== undefined ? ` ${o.stat && o.value > 0 ? "+" : ""}${o.value}${o.unit ?? (o.stat ? "%" : "")}` : "";
    const st = o.stacks !== undefined ? ` ${o.stacks}중첩${o.maxStacks !== undefined ? ` [최대 ${o.maxStacks}중첩]` : ""}` : "";
    const t = o.turns !== undefined ? ` [${o.turns}턴]` : "";
    const ch = o.chance !== undefined && o.chance < 100 ? ` [${o.chance}% 확률]` : "";
    if (o.key === "추가 피해") {
      const base = o.basis === "target_max_hp" ? "보유자 최대 생명력" : "시전자 공격력";
      const capT = o.cap !== undefined ? ` (시전자 공격력 ${o.cap}% 제한)` : "";
      return `${o.when ? `${o.when} → ` : ""}${who} ${o.label}: ${base} ${o.value ?? "N"}%${capT}`;
    }
    return `${o.when ? `${o.when} → ` : ""}${who} ${o.label}${v}${st}${t}${ch} 부여`;
  }
  if (o.kind === "stat" && (o.row || o.turns !== undefined)) {
    const v = o.value !== undefined ? ` ${o.value > 0 ? "+" : ""}${o.value}%` : " N%";
    return `${rowTag}${o.label}${v}${o.turns !== undefined ? ` [${o.turns}턴]` : ""}`;
  }
  if (o.kind === "stat") {
    const v = o.key === "always_penetrate" ? "" : o.value !== undefined ? ` ${o.value > 0 ? "+" : ""}${o.value}%` : " N%";
    return `${o.label}${v}`;
  }
  // 같은 구절에 든 자리표시는 한 번만, 값은 채워서
  const vals: Record<string, number | undefined> = {};
  for (const p of o.params || []) vals[p.slot] = p.value;
  const seen = new Set<string>();
  const ps: string[] = [];
  for (const p of o.params || []) {
    if (seen.has(p.context)) continue;
    seen.add(p.context);
    ps.push(p.context.replace(PH, (_m, s) => (vals[s] !== undefined ? String(vals[s]) : "N")));
  }
  return `${o.label}${ps.length ? `: ${ps.join(" · ")}` : ""}`;
}

/* ---------- 효과 사전 등록 (엔진·화면이 카탈로그를 받을 때 한 번) ---------- */
interface DictEntry {
  template: string;
  rec: EffectSubOpsRecord | null;
}
const dict = new Map<string, DictEntry>();
const normName = (s: string) => s.replace(/\s+/g, "").replace(/\(중첩\)/, "");

/** 카탈로그 effects(name, detail_template, sub_ops_json)로 효과 사전을 등록 */
export function registerEffectDictionary(effects: Array<{ name: string; detail_template?: string | null; sub_ops_json?: string | null }> | undefined | null): void {
  if (!Array.isArray(effects)) return;
  dict.clear();
  for (const e of effects) {
    let rec: EffectSubOpsRecord | null = null;
    try {
      rec = e.sub_ops_json ? (JSON.parse(e.sub_ops_json) as EffectSubOpsRecord) : null;
    } catch {
      rec = null;
    }
    dict.set(normName(String(e.name)), { template: String(e.detail_template || ""), rec });
  }
}

export function getEffectEntry(effect: string): DictEntry | undefined {
  return dict.get(normName(effect));
}

/**
 * 효과 사전으로 그 효과의 스탯 sub-op 값을 구한다 (스킬 상세 > 사전 기본값).
 * 사전에 없거나 스탯 sub-op 가 없으면 null (호출한 쪽이 예전 방식으로 읽음).
 */
export function dictEffectStats(effect: string, detail: EffectDetail | null | undefined): Array<{ stat: string; value: number; from: "skill" | "dict" }> | null {
  const e = getEffectEntry(effect);
  if (!e?.rec?.subOps?.some((o) => o.kind === "stat")) return null;
  // 스킬 상세가 있는데 사전 문형과 다르게 쓰여 있으면(예: '20% 자신/23% 아군 전열') 사전 기본값 대신 상세 스탯(detail.stats)
  if (detail?.slotsMismatch) return null;
  return statSubOpsWithSlots(e.rec, detail?.slots ?? null);
}
/** 효과 사전 스탯 sub-op + 자리표시 값 (스킬 상세 > 사전 기본값) */
function statSubOpsWithSlots(rec: EffectSubOpsRecord, vals: Record<string, number> | null): Array<{ stat: string; value: number; from: "skill" | "dict" }> {
  const out: Array<{ stat: string; value: number; from: "skill" | "dict" }> = [];
  for (const o of rec.subOps) {
    if (o.kind !== "stat") continue;
    if (o.slot && vals && vals[o.slot] !== undefined) out.push({ stat: o.key, value: (o.sign ?? 1) * vals[o.slot], from: "skill" });
    else if (o.value !== undefined) out.push({ stat: o.key, value: o.value, from: "dict" });
  }
  return out;
}

/** 엔진 규칙 sub-op 의 수치 (스킬 상세 > 사전 기본값). 자리표시 이름 → 값 */
/** 엔진이 사전 '엔진 규칙' 수치를 읽는 자리 (2026-12-06). 여기 없는 자리는 엔진 코드 고정값·스킬 원문 값을 씀 (포털 효과 탭 표시용) */
export const ENGINE_READS_MECH_PARAMS: Record<string, string[]> = {
  우위: ["percentage_1", "probability_percent_1", "percentage_2", "probability_percent_2", "duration_turns_1"],
  감전: ["percentage_1"],
  오라: ["percentage_1"],
  빙극: ["percentage_1", "percentage_2"],
  빙결: ["percentage_1", "percentage_2", "percentage_3"],
  "마력 역류": ["percentage_1", "percentage_2"],
  링크: ["percentage_1"],
  "고통 감내": ["percentage_1", "percentage_2", "duration_turns_1"],
  진탕: ["hit_count_1", "duration_turns_1"],
  // 스킬 상세에 수치가 없을 때만 (상세가 우선)
  축복: ["percentage_1"],
  "지연 버프": ["hit_count_1", "percentage_1", "duration_turns_2"],
};

/** 효과의 하위 부여 목록 (값 = 그 스킬 상세 > 사전). 엔진이 부여를 이 목록대로 실행 */
export function dictGrants(effect: string, detail?: EffectDetail | null): EffectSubOp[] {
  const e = getEffectEntry(effect);
  const grants = (e?.rec?.subOps || []).filter((o) => o.kind === "grant");
  if (!grants.length || !e) return grants;
  const fromSkill = detail?.slots ?? null;
  if (!fromSkill) return grants;
  return grants.map((g) => {
    const r = { ...g } as unknown as Record<string, unknown>;
    for (const [sk, vk] of GRANT_SLOT_KEYS) {
      const slot = g[sk];
      if (slot && fromSkill[slot] !== undefined) r[vk] = vk === "value" ? (g.sign ?? 1) * fromSkill[slot] : fromSkill[slot];
    }
    return r as unknown as EffectSubOp;
  });
}

/**
 * 중첩이 N 이 되는 순간 발동하는 효과 ([표식: …], 사용자 규칙 2026-12-05): 본체 규칙 = 발동 중첩 수(mechanic value_1),
 * 발동 때 하는 일 = 하위 부여(grant) 목록 (to holder = 표식 보유자, to source = 표식을 건 시전자). 사전에 부여가 없으면 null
 */
export function dictStackTrigger(effect: string): { triggerStacks: number; grants: EffectSubOp[] } | null {
  const e = getEffectEntry(effect);
  const grants = (e?.rec?.subOps || []).filter((o) => o.kind === "grant");
  const mech = e?.rec?.subOps?.find((o) => o.kind === "mechanic");
  const n = mech?.params?.find((p) => p.slot === "value_1")?.value;
  if (!e) return null;
  return { triggerStacks: n && n > 0 ? n : 2, grants };
}

export function dictMechanicParams(effect: string, detail?: EffectDetail | null): Record<string, number> {
  const e = getEffectEntry(effect);
  const out: Record<string, number> = {};
  const mech = e?.rec?.subOps?.find((o) => o.kind === "mechanic");
  for (const p of mech?.params || []) if (p.value !== undefined) out[p.slot] = p.value;
  // 하위 부여(grant)로 옮긴 자리표시도 같은 이름으로 (엔진 예전 읽기 그대로 동작, 값은 부여 칸이 기준)
  for (const g of e?.rec?.subOps || []) {
    if (g.kind !== "grant") continue;
    for (const [sk, vk] of GRANT_SLOT_KEYS) {
      const slot = g[sk];
      const v = (g as unknown as Record<string, number | undefined>)[vk];
      if (slot && v !== undefined && out[slot] === undefined) out[slot] = vk === "value" ? Math.abs(v) : v;
    }
  }
  const fromSkill = e ? detail?.slots ?? null : null;
  if (fromSkill) for (const [k, v] of Object.entries(fromSkill)) if (k in out || !mech) out[k] = v;
  return out;
}

export interface EffectPlan {
  stats: Array<{ stat: string; value: number; row?: "front" | "back"; turns?: number }>;
  actions: Array<{ key: string; value: number; max?: number; row?: "front" | "back"; basis?: string }>;
}
/**
 * 효과를 걸 때 할 일 전체 (위치별 스탯·자체 턴·부여 순간 동작). 사전에 동작(action)·위치·자체 턴 sub-op 가 없으면 null
 * (그런 효과는 customEffectStats 의 중첩 스탯 경로를 그대로 씀). 값: 스킬 상세 > 사전 기본값
 */
export function dictEffectPlan(effect: string, detail: EffectDetail | null | undefined): EffectPlan | null {
  const e = getEffectEntry(effect);
  const subs = e?.rec?.subOps ?? [];
  // 하위 부여(grant)는 본체 규칙이 발동할 때 쓰는 것이라 부여 순간 계획에 넣지 않음
  if (!subs.some((o) => o.kind !== "grant" && (o.kind === "action" || o.row || o.turns !== undefined || o.turnsSlot))) return null;
  const vals = detail?.slots ?? {};
  const pick = (slot: string | undefined, dflt: number | undefined) => (slot && vals[slot] !== undefined ? vals[slot] : dflt);
  const plan: EffectPlan = { stats: [], actions: [] };
  for (const o of subs) {
    if (o.kind === "stat") {
      const raw = o.slot && vals[o.slot] !== undefined ? (o.sign ?? 1) * vals[o.slot] : o.value;
      if (raw === undefined) continue;
      plan.stats.push({ stat: o.key, value: raw, row: o.row, turns: pick(o.turnsSlot, o.turns) });
    } else if (o.kind === "action") {
      plan.actions.push({ key: o.key, value: pick(o.slot, o.value) ?? 0, max: pick(o.maxSlot, o.max), row: o.row, basis: o.basis });
    }
  }
  return plan;
}
