/**
 * Claude 가 직접 나눠 본 Micro-Op (DB 에는 없음, 이 탭에서만 보임)
 *
 * DB 의 micro_ops_json 이 비어 있는 스킬 21개(각성 폼 위주)와, 임시 op 만 있던 기본 공격·패시브 16개(2026-12-05)를, 다른 스킬의 시드 op 작성 방식을 따라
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

  // ════ 2026-12-05 추가: 원문이 비어 '공 100% × 1타' 같은 임시 op 만 있던 기본 공격·패시브 16개 ════
  // (스킬 구성 components_json 줄을 보고 나눔. 원문이 없어 발동 시점이 불분명한 것은 gapNote 로 표시)

  // ── 실베스타 (각성) ──
  "100556-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "마공 145% × 1타 (강화)", { pay: dmg([["magic_atk", 145]], 1) }),
  ],
  "100556-awakened-passive": [
    op("survival", "-축복", tgt("self", "self"), "한 번에 입는 피해 최대 생명력 40% 제한 [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("축복", 40, undefined, { durationType: "always" }),
    }),
    op("stat_mod", "-마법 공격력 증가", tgt("self", "self"), "10% 1중첩 [최대 4중첩] (디버프 해제 시)", {
      tag: "upgrade",
      trig: "condition",
      cond: "디버프 해제 시",
      pay: eff("마법 공격력 증가", 10, undefined, { durationType: "always", stacksPerApply: 1, maxStacks: 4 }),
      gapIds: ["G07"],
      gapNote: "'디버프 해제 시' 트리거가 없어 condition 글로만 들어감",
    }),
  ],

  // ── 델론즈 (각성) ──
  "100586-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 145% × 1타 (강화)", { pay: dmg([["phys_atk", 145]], 1) }),
    op("status_cc", "-침묵", tgt("enemy", "single"), "(1턴)", { chance: 45, pay: eff("침묵", undefined, 1) }),
  ],
  "100586-awakened-passive": [
    op("stat_mod", "-물리 피해량 증가", tgt("ally", "all"), "20% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 피해량 증가", 20, undefined, { durationType: "always" }),
    }),
    op("custom", "-각성 게이지 증가", tgt("self", "self"), "아군 사망 시 각성 게이지 +15", {
      tag: "upgrade",
      trig: "condition",
      cond: "아군 사망 시",
      pay: { effectName: "각성 게이지 증가", value: 15 },
      gapIds: ["G07", "G09"],
      gapNote: "'아군 사망 시' 트리거와 각성 게이지 op 가 없음 (custom, 엔진 미실행)",
    }),
  ],
  "100586-awakened-other-basic": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 30% × 2타 (강화)", { pay: dmg([["phys_atk", 30]], 2) }),
    op("custom", "-대상 수 감소 시 피해량 증가", tgt("enemy", "n_random", 3), "대상이 1명 줄 때마다 각 공격 피해량 +15%", {
      pay: { effectName: "피해량 증가", value: 15, valueUnit: "%" },
      gapIds: ["G03"],
      gapNote: "대상 수에 비례한 피해량 증가를 담을 칸이 없음",
    }),
    op("cd_shift", "-스킬 쿨타임 감소", tgt("self", "self"), "19초", { pay: { amount: 19 } }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 기본 공격", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 기본 공격이라는 연결을 표현할 칸이 없음",
    }),
  ],

  // ── 아일린 (각성) ──
  "100596-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 145% × 1타", { pay: dmg([["phys_atk", 145]], 1) }),
    op("conditional_bonus_damage", "-감전 대상 추가 피해", tgt("enemy", "single"), "[감전] 시 공 65% 추가 피해", {
      cond: "대상이 [감전] 상태",
      pay: dmg([["phys_atk", 65]], 1, { requireTargetStatus: "감전" }),
      gapNote: "op 로는 표현 가능하지만 지금 엔진은 조건부 추가 피해 op 를 실행하지 않음",
    }),
  ],
  "100596-awakened-passive": [
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "[피격 4회]", {
      trig: "on_battle_start",
      cond: "전투 시작 시 (원문 없음, 확인 필요)",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4 }),
      gapNote: "원문이 비어 발동 시점을 알 수 없음. 나무위키 각성 문서로 확인 필요",
    }),
    op("custom", "-효과 추가: 관통", tgt("self", "self"), "자신의 공격에 관통 추가 [상시]", {
      trig: "always",
      cond: "상시",
      pay: { effectName: "관통", durationType: "always" },
      gapIds: ["G11"],
      gapNote: "다른 스킬에 효과를 덧붙이는 op 가 없음 (custom)",
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "single"), "-15% (1턴) [최대 4중첩] 각 공격마다", {
      trig: "on_hit",
      pay: eff("받는 회복량 감소", -15, 1, { maxStacks: 4 }),
    }),
  ],

  // ── 헬레니아 (각성) ──
  "100666-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 60% + 방 70% × 1타 (강화)", {
      pay: dmg([["phys_atk", 60], ["def", 70]], 1),
      gapNote: "구성 줄의 기본값(공 65%·방 75%)보다 강화값이 낮음 → 원문 확인 필요",
    }),
  ],
  "100666-awakened-passive": [
    op("survival", "-마법 감쇄", tgt("self", "self"), "24% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("마법 감쇄", 24, undefined, { durationType: "always" }),
    }),
  ],

  // ── 헤브니아 (각성) ──
  "100676-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 120% × 1타", { pay: dmg([["phys_atk", 120]], 1) }),
    op("status_cc", "-빙결", tgt("enemy", "single"), "(1턴)", { chance: 50, pay: eff("빙결", undefined, 1) }),
  ],
  "100676-awakened-passive": [
    op("stat_mod", "-물리 공격력 증가", tgt("self", "self"), "31% [상시] (강화)", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 공격력 증가", 31, undefined, { durationType: "always" }),
    }),
    op("stat_mod", "-물리 공격력 증가", tgt("ally", "highest_atk", 2), "31% [상시] (강화)", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 공격력 증가", 31, undefined, { durationType: "always" }),
      filter: "자신 제외",
      gapIds: ["G16"],
      gapNote: "'자신 제외' 가 글 칸에만 들어감",
    }),
    op("heal", "-생명력 회복", tgt("ally", "all"), "자신의 공격 2회 발동마다 시전자 물리 공격력 35%", {
      trig: "on_attack_count",
      cond: "자신의 모든 공격이 2회 발동할 때마다",
      pay: { basis: "phys_atk", value: 35 },
    }),
    op("survival", "-모든 피해 면역", tgt("self", "self"), "(2턴)", {
      tag: "t6_add",
      trig: "on_battle_start",
      cond: "6초월 (원문 없음, 발동 시점 확인 필요)",
      pay: eff("모든 피해 면역", undefined, 2),
      gapNote: "원문이 비어 발동 시점을 알 수 없음",
    }),
  ],

  // ── 클레미스 (각성) ──
  "101796-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "마공 65% + 자신HP 14% × 1타 (강화)", {
      pay: dmg([["magic_atk", 65], ["caster_max_hp", 14]], 1),
      gapNote: "강화 줄 대상에 '현재 생명력이 가장 낮은 아군(자신 제외)' 이 있으나 효과 내용이 구성 줄에 없음 → 원문 확인 필요",
    }),
  ],
  "101796-awakened-passive": [
    op("stat_mod", "-막기 확률 증가", tgt("self", "self"), "최대 생명력 1,000마다 3%, 최대 33% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("막기 확률 증가", 33, undefined, { durationType: "always" }),
      gapIds: ["G10"],
      gapNote: "스탯 비례 스탯 계산 칸이 없어 최대값 33% 로 넣음",
    }),
    op("custom", "-부활 시 생명력 100%", tgt("self", "self"), "부활 시 생명력 100% 로 상승", {
      tag: "upgrade",
      pay: { effectName: "부활 생명력", value: 100, valueUnit: "%" },
      gapIds: ["G11"],
      gapNote: "다른 부활 효과의 생명력 값을 바꾸는 op 가 없음",
    }),
  ],
  "101796-awakened-awakening": [
    op("revive", "-불사 부활 (공격형·마법형)", tgt("ally", "n_random", 2), "불사 상태로 부활 (3턴, 강화)", {
      trig: "immediate",
      cond: "사망한 대상이 공격형·마법형",
      pay: { basis: "caster_max_hp", value: 1, effectName: "불사", durationType: "turn", durationValue: 3 },
      filter: "공격형·마법형",
      gapIds: ["G16"],
      gapNote: "역할별로 부활 방식이 갈리는 것과 '불사 상태로 부활' 을 담을 칸이 없음",
    }),
    op("revive", "-부활 (방어형·지원형·만능형)", tgt("ally", "n_random", 2), "생명력 65% 로 부활", {
      trig: "immediate",
      cond: "사망한 대상이 방어형·지원형·만능형",
      pay: { basis: "caster_max_hp", value: 65 },
      filter: "방어형·지원형·만능형",
      gapIds: ["G16"],
      gapNote: "역할 필터가 글 칸에만 들어감",
    }),
    op("survival", "-행동 제어 면역", tgt("ally", "n_random", 2), "(2턴) 부활·불사 발동 시", {
      trig: "condition",
      cond: "부활 시 / 불사 발동 시",
      pay: eff("행동 제어 면역", undefined, 2),
    }),
    op("heal", "-생명력 회복", tgt("ally", "all"), "시전자 최대 생명력 26%", { pay: { basis: "caster_max_hp", value: 26 } }),
  ],

  // ── 쥬다스 (6성) ──
  "kr-judas-6성-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 100% × 1타", { pay: dmg([["phys_atk", 100]], 1) }),
    op("conditional_bonus_damage", "-칠흑의 낙인 추가 피해", tgt("enemy", "single"), "[칠흑의 낙인] 시 공 45% 추가 피해", {
      cond: "대상이 [칠흑의 낙인] 상태",
      pay: dmg([["phys_atk", 45]], 1, { requireTargetStatus: "칠흑의 낙인" }),
      gapNote: "op 로는 표현 가능하지만 지금 엔진은 조건부 추가 피해 op 를 실행하지 않음",
    }),
    op("custom", "-감쇄", tgt("self", "self"), "받는 피해 8% 감소 [피격 3회]", {
      tag: "upgrade",
      pay: { effectName: "감쇄", value: 8, valueUnit: "%", durationType: "count", durationValue: 3 },
    }),
  ],
  "kr-judas-6성-passive": [
    op("survival", "-축복", tgt("self", "self"), "한 번에 입는 피해 최대 생명력 25% 제한 [상시] (강화)", {
      trig: "always",
      cond: "상시",
      pay: eff("축복", 25, undefined, { durationType: "always" }),
    }),
    op("shield", "-보호막", tgt("self", "self"), "물리 공격력 160% (2턴)", {
      trig: "on_battle_start",
      cond: "전투 시작 시 (원문 없음, 확인 필요)",
      pay: { basis: "phys_atk", value: 160, durationType: "turn", durationValue: 2 },
      gapNote: "원문이 비어 발동 시점을 알 수 없음",
    }),
    op("stat_mod", "-물리 공격력 증가", tgt("self", "self"), "공격 2회 발동마다 1중첩 [최대 15중첩]", {
      trig: "on_attack_count",
      cond: "자신의 공격 2회 발동 시",
      pay: eff("물리 공격력 증가", undefined, undefined, { durationType: "always", stacksPerApply: 1, maxStacks: 15 }),
      gapNote: "중첩당 수치가 구성 줄에 없음 → 원문 확인 필요",
    }),
    op("cd_shift", "-스킬 쿨타임 감소", tgt("self", "self"), "아군 사망 시 17초", {
      trig: "condition",
      cond: "아군 사망 시",
      pay: { amount: 17 },
      gapIds: ["G07"],
      gapNote: "'아군 사망 시' 트리거가 없어 condition 글로만 들어감",
    }),
    op("stat_mod", "-피해량 감소", tgt("enemy", "all"), "-13% [상시] (강화)", {
      trig: "always",
      cond: "상시",
      pay: eff("피해량 감소", -13, undefined, { durationType: "always" }),
    }),
    op("stat_mod", "-치명타 피해 감소", tgt("enemy", "all"), "-28% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("치명타 피해 감소", -28, undefined, { durationType: "always" }),
    }),
    op("custom", "-칠흑의 낙인", tgt("enemy", "highest_atk", 3), "[상시]", {
      trig: "always",
      cond: "상시",
      pay: { effectName: "칠흑의 낙인", durationType: "always" },
    }),
  ],
};
