/**
 * Claude 가 직접 나눠 본 Micro-Op (DB 에는 없음, 이 탭에서만 보임)
 *
 * DB 의 micro_ops_json 이 비어 있는 스킬 21개(각성 폼 위주)를, 다른 스킬의 시드 op 작성 방식을 따라
 * 스킬 구성(components_json)의 원문 줄을 보고 직접 나눴다.
 * - 스킬 강화 값은 다른 시드처럼 최종값(강화 반영)으로 넣고, 강화로 '추가'된 효과는 transcendenceTag "upgrade"
 * - 2·6초월로 바뀌는 값은 variants, 새로 붙는 효과는 t2_add / t6_add
 * - 지금 op 종류·칸으로 표현이 안 되는 부분은 gapIds(G01~G18) 와 gapNote 로 표시
 *
 * DB 에 넣으려면 포털 "도감·스탯 DB" 의 Micro-Ops 편집에서 저장해야 한다 (이 파일은 저장하지 않음).
 */
import type { OpLike } from "./opsGapAnalyzer";

type Side = "enemy" | "ally" | "self";
type Sel = "single" | "all" | "n_random" | "highest_atk" | "highest_max_hp" | "self";

interface Opt {
  q?: "Pre" | "Interrupt" | "Enqueue";
  tag?: string;
  trig?: string;
  cond?: string;
  chance?: number;
  pay?: Record<string, any>;
  filter?: string;
  variants?: Array<Record<string, any>>;
  gapIds?: string[];
  gapNote?: string;
}

function tgt(side: Side, sel: Sel, count = 1): { target: string; targetSide: Side; targetSelector: Sel; targetCount: number } {
  const lbl =
    side === "self"
      ? "자신"
      : sel === "all"
      ? `모든 ${side === "ally" ? "아군" : "적군"}`
      : sel === "single"
      ? `단일 ${side === "ally" ? "아군" : "적군"}`
      : sel === "highest_atk"
      ? `공격력 높은 ${side === "ally" ? "아군" : "적군"} ${count}명`
      : sel === "highest_max_hp"
      ? "최대 생명력 최고 적군"
      : `${side === "ally" ? "아군" : "적군"} ${count}명`;
  return { target: lbl, targetSide: side, targetSelector: side === "self" ? "self" : sel, targetCount: sel === "all" ? 5 : count };
}

let seq = 0;
function op(
  opKind: string,
  name: string,
  t: ReturnType<typeof tgt>,
  value: string,
  o: Opt = {}
): OpLike & { handMade: true; gapIds?: string[]; gapNote?: string } {
  seq++;
  return {
    id: `handmade_${seq}`,
    queueType: o.q ?? "Pre",
    opKind,
    name,
    ...t,
    chancePct: o.chance ?? 100,
    condition: o.cond ?? (opKind === "damage" ? "일반 판정" : t.targetSide === "enemy" ? "적중 시" : "없음"),
    coeffOrValue: value,
    transcendenceTag: o.tag ?? "base",
    triggerType: o.trig ?? (opKind === "damage" ? "immediate" : t.targetSide === "enemy" ? "on_hit" : "immediate"),
    payload: o.pay ?? {},
    ...(o.filter ? { targetFilter: o.filter } : {}),
    ...(o.variants ? { variants: o.variants } : {}),
    handMade: true,
    ...(o.gapIds ? { gapIds: o.gapIds } : {}),
    ...(o.gapNote ? { gapNote: o.gapNote } : {}),
  };
}

const dmg = (scal: Array<[string, number, number?]>, hits: number, extra: Record<string, any> = {}) => ({
  scalings: scal.map(([basis, coeffPct, atkCapPct]) => ({ basis, coeffPct, ...(atkCapPct ? { atkCapPct } : {}) })),
  hits,
  ...extra,
});
const eff = (effectName: string, value: number | undefined, turns: number | undefined, extra: Record<string, any> = {}) => ({
  effectName,
  ...(value !== undefined ? { value, valueUnit: "%" } : {}),
  ...(turns !== undefined ? { durationType: "turn", durationValue: turns } : {}),
  ...extra,
});

const IGNORE_DEF = 40; // '방어 무시' 부가효과: 방어력 40% 무시 (다른 시드와 같은 값)

export const HAND_MADE_OPS: Record<string, OpLike[]> = {
  // ── 실베스타 (각성) ──
  "100556-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 4), "마공 95% + 방무 40% + 관통 × 2타", {
      pay: dmg([["magic_atk", 95]], 2, { ignoreDefensePct: IGNORE_DEF, piercing: true }),
    }),
  ],
  "100556-awakened-skill2": [
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "all"), "-2턴", { pay: { amount: 2 } }),
    op("damage", "-데미지", tgt("enemy", "all"), "마공 75% + 대상HP 9%(공75%제한) + 방무 40% × 2타", {
      pay: dmg([["magic_atk", 75], ["target_max_hp", 9, 75]], 2, { ignoreDefensePct: IGNORE_DEF }),
    }),
  ],
  "100556-awakened-awakening": [
    op("damage", "-데미지", tgt("enemy", "all"), "마공 100% + 방무 40% × 2타", {
      pay: dmg([["magic_atk", 100]], 2, { ignoreDefensePct: IGNORE_DEF }),
    }),
    op("buff_dispel", "-버프 해제", tgt("enemy", "all"), "2개 (피해 면역·피해 무효화·권능 제외)", {
      pay: { amount: 2 },
      gapIds: ["G17"],
      gapNote: "'피해 면역·피해 무효화·권능 제외' 를 담을 칸이 없음 → 그대로 두면 이 셋도 해제됨",
    }),
    op("cd_shift", "-모든 스킬 쿨타임 초기화", tgt("self", "self"), "쿨타임 초기화", { tag: "upgrade", pay: { amount: 999 } }),
  ],

  // ── 델론즈 (각성) ──
  "100586-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 135% + 관통 × 1타", { pay: dmg([["phys_atk", 135]], 1, { piercing: true }) }),
    op("status_cc", "-침묵", tgt("enemy", "all"), "(2턴)", { chance: 60, pay: eff("침묵", undefined, 2) }),
  ],
  "100586-awakened-skill2": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 174% × 5타", { pay: dmg([["phys_atk", 174]], 5) }),
  ],
  "100586-awakened-awakening": [
    op("custom", "-변신", tgt("self", "self"), "변신 [상시] → 스킬이 사신의 심판·사신난무로 바뀜", {
      pay: eff("변신", undefined, undefined, { durationType: "always" }),
      gapIds: ["G18"],
      gapNote: "변신(기본 공격·스킬 세트 교체) op 가 없음. custom 으로만 적을 수 있고 엔진은 실행하지 않음",
    }),
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "[피격 4회] 증가 (최대 6회)", {
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4, maxStacks: 6 }),
      gapIds: ["G12"],
      gapNote: "이미 있는 무효화 횟수에 '더하기 + 최대 6회' 방식이 없음 (새로 부여만 가능)",
    }),
    op("stat_mod", "-치명타 피해 증가", tgt("self", "self"), "3중첩 [최대 8중첩]", {
      pay: eff("치명타 피해 증가", undefined, undefined, { durationType: "always", stacksPerApply: 3, maxStacks: 8 }),
    }),
    op("heal", "-생명력 회복", tgt("self", "self"), "물리 공격력 250%", { pay: { basis: "phys_atk", value: 250 } }),
    op("survival", "-모든 피해 무효화", tgt("ally", "all"), "[피격 2회] 증가 (최대 6회)", {
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 2, maxStacks: 6 }),
      gapIds: ["G12"],
      gapNote: "기존 횟수에 더하기(최대 6회) 방식이 없음",
    }),
  ],
  "100586-awakened-other-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 97% + 관통 × 2타", { pay: dmg([["phys_atk", 97]], 2, { piercing: true }) }),
    op("buff_dispel", "-버프 해제", tgt("enemy", "all"), "2개 (피해 면역·피해 무효화·권능 제외)", {
      pay: { amount: 2 },
      gapIds: ["G17"],
      gapNote: "해제 제외 효과를 지정할 칸이 없음",
    }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 스킬", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 스킬이라는 연결을 표현할 칸이 없음",
    }),
  ],
  "100586-awakened-other-skill2": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 174% × 5타", { pay: dmg([["phys_atk", 174]], 5) }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 스킬", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 스킬이라는 연결을 표현할 칸이 없음",
    }),
  ],

  // ── 아일린 (각성) ──
  "100596-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 61% + 관통 × 3타", { pay: dmg([["phys_atk", 61]], 3, { piercing: true }) }),
    op("status_cc", "-감전", tgt("enemy", "n_random", 3), "(2턴) 각 공격마다", { chance: 30, pay: eff("감전", undefined, 2) }),
    op("stat_mod", "-방어력 감소", tgt("enemy", "n_random", 3), "-8% (1턴) [최대 4중첩] 각 공격마다", {
      pay: eff("방어력 감소", -8, 1, { maxStacks: 4 }),
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "n_random", 3), "-15% (1턴) [최대 4중첩] 각 공격마다", {
      pay: eff("받는 회복량 감소", -15, 1, { maxStacks: 4 }),
    }),
  ],
  "100596-awakened-skill2": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 75% + 관통 × 2타", { pay: dmg([["phys_atk", 75]], 2, { piercing: true }) }),
    op("status_cc", "-감전", tgt("enemy", "all"), "(2턴) 각 공격마다 · 강화 40%", { chance: 40, pay: eff("감전", undefined, 2) }),
    op("stat_mod", "-방어력 감소", tgt("enemy", "all"), "-8% (1턴) [최대 4중첩] 각 공격마다", {
      pay: eff("방어력 감소", -8, 1, { maxStacks: 4 }),
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "all"), "-15% (1턴) [최대 4중첩] 각 공격마다", {
      tag: "upgrade",
      pay: eff("받는 회복량 감소", -15, 1, { maxStacks: 4 }),
    }),
  ],
  "100596-awakened-awakening": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 72% × 2타", { pay: dmg([["phys_atk", 72]], 2) }),
    op("status_cc", "-감전", tgt("enemy", "all"), "(2턴) 각 공격마다", { chance: 35, pay: eff("감전", undefined, 2) }),
    op("status_dot", "-화상", tgt("enemy", "all"), "(3턴) 각 공격마다", { chance: 55, pay: eff("화상", undefined, 3) }),
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "all"), "-2턴", { tag: "upgrade", pay: { amount: 2 } }),
  ],

  // ── 헬레니아 (각성) ──
  "100666-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 75% + 방 85% × 1타", { pay: dmg([["phys_atk", 75], ["def", 85]], 1) }),
    op("stat_mod", "-빗나감 확률 증가", tgt("enemy", "n_random", 3), "44% (3턴)", { tag: "t2_add", pay: eff("빗나감 확률 증가", 44, 3) }),
  ],
  "100666-awakened-skill2": [
    op("survival", "-마법 피해 면역", tgt("self", "self"), "(3턴)", { pay: eff("마법 피해 면역", undefined, 3) }),
    op("status_cc", "-도발", tgt("self", "self"), "(2턴)", { pay: eff("도발", undefined, 2) }),
    op("survival", "-마법 감쇄", tgt("ally", "n_random", 3), "26% (3턴)", { pay: eff("마법 감쇄", 26, 3) }),
  ],
  "100666-awakened-awakening": [
    op("debuff_dispel", "-디버프 해제", tgt("ally", "n_random", 3), "모든 개", { pay: { amount: 99 } }),
    op("cd_shift", "-스킬 쿨타임 초기화", tgt("ally", "n_random", 3), "쿨타임 초기화", { pay: { amount: 999 } }),
    op("shield", "-보호막", tgt("ally", "n_random", 3), "시전자 방어력 135% (2턴)", {
      pay: { basis: "def", value: 135, durationType: "turn", durationValue: 2 },
    }),
  ],

  // ── 헤브니아 (각성) ──
  "100676-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 160% × 1타", { pay: dmg([["phys_atk", 160]], 1) }),
    op("status_cc", "-빙결", tgt("enemy", "n_random", 3), "(2턴)", {
      chance: 75,
      tag: "t_variant",
      pay: eff("빙결", undefined, 2),
      variants: [
        { minTranscendence: 0, name: "-빙결", coeffOrValue: "75% 확률 (2턴)", chancePct: 75 },
        { minTranscendence: 2, name: "-빙결", coeffOrValue: "85% 확률 (2턴)", chancePct: 85 },
      ],
    }),
  ],
  "100676-awakened-skill2": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 340% × 1타", { pay: dmg([["phys_atk", 340]], 1) }),
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "single"), "-3턴", { pay: { amount: 3 } }),
    op("stat_mod", "-물리 취약", tgt("enemy", "single"), "29% (5턴)", { pay: eff("물리 취약", 29, 5) }),
  ],
  "100676-awakened-awakening": [
    op("stat_mod", "-물리 공격력 증가", tgt("self", "self"), "23% (5턴)", { pay: eff("물리 공격력 증가", 23, 5) }),
    op("stat_mod", "-물리 공격력 증가", tgt("ally", "highest_atk", 2), "23% (5턴)", {
      pay: eff("물리 공격력 증가", 23, 5),
      filter: "자신 제외",
      gapIds: ["G16"],
      gapNote: "'자신 및 공격력 높은 아군 2명(자신 제외)' 를 한 op 로 못 만들어 자신 / 아군 2명으로 나눔. '자신 제외'는 글 칸에만 들어감",
    }),
    op("stat_mod", "-치명타 피해 증가", tgt("self", "self"), "34% (5턴)", { tag: "upgrade", pay: eff("치명타 피해 증가", 34, 5) }),
    op("stat_mod", "-치명타 피해 증가", tgt("ally", "highest_atk", 2), "34% (5턴)", {
      tag: "upgrade",
      pay: eff("치명타 피해 증가", 34, 5),
      filter: "자신 제외",
      gapIds: ["G16"],
      gapNote: "'자신 제외' 가 글 칸에만 들어감",
    }),
    op("damage", "-데미지", tgt("enemy", "single"), "공 350% × 1타", { pay: dmg([["phys_atk", 350]], 1) }),
  ],

  // ── 클레미스 (각성) ──
  "101796-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "마공 30% + 자신HP 7% × 1타", { pay: dmg([["magic_atk", 30], ["caster_max_hp", 7]], 1) }),
    op("heal", "-지속 회복", tgt("ally", "all"), "시전자 최대 생명력 15% 매 턴 (3턴)", {
      pay: { basis: "caster_max_hp", value: 15, durationType: "turn", durationValue: 3 },
    }),
    op("stat_mod", "-효과 저항 증가", tgt("ally", "all"), "37% (3턴)", { pay: eff("효과 저항 증가", 37, 3) }),
    op("stat_mod", "-받는 회복량 증가", tgt("ally", "all"), "28% (3턴)", { pay: eff("받는 회복량 증가", 28, 3) }),
  ],
  "101796-awakened-skill2": [
    op("stat_mod", "-치명타 피해 증가", tgt("ally", "all"), "49% (4턴)", {
      pay: eff("치명타 피해 증가", 49, 4),
      filter: "공격형·마법형",
      gapIds: ["G16"],
      gapNote: "역할(공격형·마법형) 필터가 글 칸에만 들어가서, 엔진에선 모든 아군에게 걸림",
    }),
    op("stat_mod", "-방어력 증가", tgt("ally", "all"), "39% (4턴)", {
      pay: eff("방어력 증가", 39, 4),
      filter: "방어형·지원형",
      gapIds: ["G16"],
      gapNote: "역할 필터가 글 칸에만 들어감",
    }),
    op("stat_mod", "-피해량 증가", tgt("ally", "all"), "20% (4턴)", {
      pay: eff("피해량 증가", 20, 4),
      filter: "만능형",
      gapIds: ["G16"],
      gapNote: "역할 필터가 글 칸에만 들어감",
    }),
    op("stat_mod", "-효과 적중 증가", tgt("ally", "all"), "19% (4턴)", {
      pay: eff("효과 적중 증가", 19, 4),
      filter: "만능형",
      gapIds: ["G16"],
      gapNote: "역할 필터가 글 칸에만 들어감",
    }),
    op("stat_mod", "-피해량 감소", tgt("enemy", "all"), "-16% (4턴)", { pay: eff("피해량 감소", -16, 4) }),
  ],

  // ── 쥬다스 (6성) ──
  "kr-judas-6성-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 40% × 2타", {
      tag: "t_variant",
      pay: dmg([["phys_atk", 40]], 2),
      variants: [
        { minTranscendence: 0, name: "-데미지", coeffOrValue: "공 40% × 2타" },
        { minTranscendence: 6, name: "-데미지", coeffOrValue: "공 40% + 관통 × 2타", payload: dmg([["phys_atk", 40]], 2, { piercing: true }) },
      ],
    }),
    op("conditional_bonus_damage", "-칠흑의 낙인 추가 피해", tgt("enemy", "all"), "[칠흑의 낙인] 시 공 72% × 2타 (각 공격마다)", {
      cond: "대상이 [칠흑의 낙인] 상태",
      pay: dmg([["phys_atk", 72]], 2, { requireTargetStatus: "칠흑의 낙인" }),
      gapNote: "op 로는 표현 가능하지만 지금 엔진은 조건부 추가 피해 op 를 실행하지 않음",
    }),
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "all"), "-2턴", { tag: "upgrade", pay: { amount: 2 } }),
  ],
  "kr-judas-6성-skill2": [
    op("hp_conversion", "-생명력 전환", tgt("enemy", "highest_max_hp"), "HP 18%로 전환 (강화)", { pay: { value: 18 } }),
    op("status_cc", "-회복 불가", tgt("enemy", "highest_max_hp"), "(3턴)", { pay: eff("회복 불가", undefined, 3) }),
    op("damage", "-데미지", tgt("enemy", "all"), "공 26% + 방무 40% × 3타", {
      tag: "t_variant",
      pay: dmg([["phys_atk", 26]], 3, { ignoreDefensePct: IGNORE_DEF }),
      variants: [
        { minTranscendence: 0, name: "-데미지", coeffOrValue: "공 26% + 방무 40% × 3타" },
        {
          minTranscendence: 6,
          name: "-데미지",
          coeffOrValue: "공 26% + 방무 40% + 관통 × 3타",
          payload: dmg([["phys_atk", 26]], 3, { ignoreDefensePct: IGNORE_DEF, piercing: true }),
        },
      ],
    }),
    op("conditional_bonus_damage", "-칠흑의 낙인 추가 피해", tgt("enemy", "all"), "[칠흑의 낙인] 시 공 48% + 방무 × 3타 (각 공격마다)", {
      cond: "대상이 [칠흑의 낙인] 상태",
      pay: dmg([["phys_atk", 48]], 3, { ignoreDefensePct: IGNORE_DEF, requireTargetStatus: "칠흑의 낙인" }),
      gapNote: "op 로는 표현 가능하지만 지금 엔진은 조건부 추가 피해 op 를 실행하지 않음",
    }),
    op("conditional_bonus_damage", "-최대 생명력 최고 적군 추가 피해", tgt("enemy", "all"), "최대 생명력 최고 적군이면 공 141% + 방무 × 3타", {
      cond: "최대 생명력이 가장 높은 적군일 경우",
      pay: dmg([["phys_atk", 141]], 3, { ignoreDefensePct: IGNORE_DEF }),
      gapIds: ["G04"],
      gapNote: "'최대 생명력이 가장 높은 적군일 때만' 이라는 대상 조건을 담을 칸이 없음 (requireTargetStatus 는 상태 이름만)",
    }),
  ],
};
