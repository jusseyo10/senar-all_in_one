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
type Sel = "single" | "all" | "n_random" | "highest_atk" | "highest_max_hp" | "lowest_hp" | "self";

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
  cnt?: number;
  maxBattle?: number;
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
      : sel === "lowest_hp"
      ? `생명력 낮은 ${side === "ally" ? "아군" : "적군"} ${count}명`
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
    ...(o.cnt !== undefined ? { triggerCount: o.cnt } : {}),
    ...(o.maxBattle !== undefined ? { maxPerBattle: o.maxBattle } : {}),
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
  // (그중 각성 6형태 14개는 아래 '나무위키 원문 기준 재분리' 로 옮겨 다시 나눔. 여기는 쥬다스 6성만 남음)
  // (스킬 구성 components_json 줄을 보고 나눔. 원문이 없어 발동 시점이 불분명한 것은 gapNote 로 표시)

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
    op("resource_stack", "-칠흑의 낙인", tgt("enemy", "highest_atk", 3), "[상시]", {
      trig: "always",
      cond: "상시",
      pay: { effectName: "칠흑의 낙인", durationType: "always" },
    }),
  ],

  // ════ 2026-12-05 나무위키 원문 기준 재분리: 각성 6형태(실베스타·델론즈·아일린·헬레니아·헤브니아·클레미스) 33개 스킬 ════
  // 예전에는 원문(raw_excerpt)이 비어 스킬 구성 줄만 보고 나눴음 → 나무위키 원문(2·6초월·스킬 강화·부가효과 수치 포함)으로 다시 나눔.
  // 자동 분해(decodeSkillToMicroOps)와 비교한 결과·판단 근거는 docs/HANDMADE_OPS_RESPLIT.md

  // ── 실베스타 (각성) ──
  "100556-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "마공 145% × 1타 (강화)", { pay: dmg([["magic_atk", 145]], 1) }),
  ],
  "100556-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 4), "마공 95% + 방무 40% + 관통 × 2타", {
      pay: dmg([["magic_atk", 95]], 2, { ignoreDefensePct: IGNORE_DEF, piercing: true }),
    }),
    op("passive_trigger", "-연속 발동 [번뇌의 단죄]", tgt("enemy", "n_random", 4), "위력 100% (직접 피해로 처치 시)", {
      q: "Enqueue",
      trig: "on_kill",
      cond: "해당 스킬의 직접 피해로 적군 처치 시",
      pay: { effectName: "연속 발동 [번뇌의 단죄]", value: 100, valueUnit: "%" },
      gapIds: ["G15"],
      gapNote: "연속 발동 위력(100%)·횟수 제한 칸이 없음. 원문에 '최대 N회' 가 없어 무제한인지 1회인지 불분명",
    }),
  ],
  "100556-awakened-skill2": [
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "all"), "-2턴", { pay: { amount: 2 } }),
    op("damage", "-데미지", tgt("enemy", "all"), "마공 75% + 대상HP 9%(공75%제한) + 방무 40% × 2타 (강화)", {
      pay: dmg([["magic_atk", 75], ["target_max_hp", 9, 75]], 2, { ignoreDefensePct: IGNORE_DEF }),
    }),
  ],
  "100556-awakened-passive": [
    op("survival", "-축복", tgt("self", "self"), "한 번에 받는 피해 최대 생명력 40% 제한 [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("축복", 40, undefined, { durationType: "always" }),
    }),
    op("survival", "-권능", tgt("self", "self"), "생명력 1로 1회 생존 (전투당 1회)", {
      q: "Interrupt",
      trig: "condition",
      cond: "현재 생명력 이상의 피해를 입었을 때 (전투당 1회)",
      pay: eff("권능", undefined, undefined, { maxPerBattle: 1 }),
    }),
    op("shield", "-보호막", tgt("self", "self"), "권능 발동 시 마공 135% (3턴)", {
      q: "Enqueue",
      trig: "condition",
      cond: "권능 발동 시",
      pay: { basis: "atk", value: 135, durationType: "turn", durationValue: 3 },
      gapIds: ["G07"],
      gapNote: "'권능 발동 시' 트리거가 없어 condition 글로만 들어감",
    }),
    op("stat_mod", "-받는 회복량 증가", tgt("self", "self"), "36% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("받는 회복량 증가", 36, undefined, { durationType: "always" }),
    }),
    op("debuff_dispel", "-행동 제어 해제", tgt("self", "self"), "행동 제어에 걸릴 시 모든 디버프(행동 제어) 해제", {
      q: "Interrupt",
      trig: "condition",
      cond: "자신이 행동 제어에 걸릴 시",
      pay: { amount: 99, onlyCategory: "행동 제어" },
      gapIds: ["G07"],
      gapNote: "'행동 제어에 걸릴 시' 트리거가 없음. 해제 대상을 행동 제어로 한정하는 칸도 없음",
    }),
    op("survival", "-행동 제어 면역", tgt("self", "self"), "디버프 해제 시 (1턴)", {
      q: "Enqueue",
      trig: "condition",
      cond: "디버프 해제 시",
      pay: eff("행동 제어 면역", undefined, 1),
      gapIds: ["G07"],
      gapNote: "'디버프 해제 시' 트리거가 없음",
    }),
    op("heal", "-생명력 회복", tgt("self", "self"), "스킬 1회 발동마다 마공 96%", {
      q: "Enqueue",
      trig: "on_skill_count",
      cond: "자신의 스킬 1회 발동 시",
      cnt: 1,
      pay: { basis: "atk", value: 96 },
    }),
    op("stat_mod", "-마법 공격력 증가", tgt("self", "self"), "디버프 해제 시 10% 1중첩 [최대 4중첩]", {
      q: "Enqueue",
      tag: "upgrade",
      trig: "condition",
      cond: "디버프 해제 시",
      pay: eff("마법 공격력 증가", 10, undefined, { durationType: "always", stacksPerApply: 1, maxStacks: 4 }),
      gapIds: ["G07"],
      gapNote: "'디버프 해제 시' 트리거가 없음",
    }),
  ],
  "100556-awakened-awakening": [
    op("damage", "-데미지", tgt("enemy", "all"), "마공 100% + 방무 40% × 2타", {
      pay: dmg([["magic_atk", 100]], 2, { ignoreDefensePct: IGNORE_DEF }),
    }),
    op("buff_dispel", "-버프 해제", tgt("enemy", "all"), "2개 (피해 면역·피해 무효화·권능 제외)", {
      pay: { amount: 2 },
      gapIds: ["G17"],
      gapNote: "제외 목록은 엔진 규칙(버프 해제는 피해 면역·무효화·권능 못 지움)과 같음. op 칸으로는 표시만",
    }),
    op("cd_shift", "-모든 스킬 쿨타임 초기화", tgt("self", "self"), "쿨타임 초기화", { tag: "upgrade", pay: { amount: 999 } }),
  ],

  // ── 델론즈 (각성) ──
  "100586-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 145% × 1타 (강화)", { pay: dmg([["phys_atk", 145]], 1) }),
    op("status_cc", "-침묵", tgt("enemy", "single"), "(1턴)", { chance: 45, pay: eff("침묵", undefined, 1) }),
  ],
  "100586-awakened-other-basic": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 30% × 2타 (강화)", { pay: dmg([["phys_atk", 30]], 2) }),
    op("custom", "-대상 수 감소 시 피해량 증가", tgt("enemy", "n_random", 3), "대상이 1명 줄 때마다 각 공격 피해량 +15%", {
      pay: { effectName: "대상 수 감소 시 피해량 증가", value: 15, valueUnit: "%" },
      gapIds: ["G03"],
      gapNote: "맞은 대상 수(3명 미만)에 비례한 피해량 증가를 담을 칸이 없음",
    }),
    op("cd_shift", "-스킬 쿨타임 감소", tgt("self", "self"), "19초", { pay: { amount: 19 } }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 기본 공격", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 기본 공격이라는 연결을 표현할 칸이 없음",
    }),
  ],
  "100586-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 135% + 관통 × 1타", { pay: dmg([["phys_atk", 135]], 1, { piercing: true }) }),
    op("status_cc", "-침묵", tgt("enemy", "all"), "(2턴)", { chance: 60, pay: eff("침묵", undefined, 2) }),
  ],
  "100586-awakened-other-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 97% + 관통 × 2타 (강화)", { pay: dmg([["phys_atk", 97]], 2, { piercing: true }) }),
    op("buff_dispel", "-버프 해제", tgt("enemy", "all"), "2개 (피해 면역·피해 무효화·권능 제외)", {
      pay: { amount: 2 },
      gapIds: ["G17"],
      gapNote: "제외 목록은 엔진 규칙과 같음. op 칸으로는 표시만",
    }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 스킬", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 스킬이라는 연결을 표현할 칸이 없음",
    }),
  ],
  "100586-awakened-skill2": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 174% × 5타 (강화)", { pay: dmg([["phys_atk", 174]], 5) }),
    op("passive_trigger", "-연속 발동 [죽음의 일격]", tgt("enemy", "single"), "위력 100% (최대 1회)", {
      q: "Enqueue",
      trig: "on_kill",
      cond: "해당 스킬로 적군 처치 시",
      pay: { effectName: "연속 발동 [죽음의 일격]", value: 100, valueUnit: "%", maxCount: 1 },
      gapIds: ["G15"],
      gapNote: "연속 발동 위력·최대 횟수를 담는 정식 칸이 없음 (payload 에만 적음)",
    }),
  ],
  "100586-awakened-other-skill2": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 174% × 5타 (강화)", { pay: dmg([["phys_atk", 174]], 5) }),
    op("survival", "-처형", tgt("enemy", "single"), "생명력 30% 이하 즉시 처형", {
      trig: "condition",
      cond: "대상 생명력 30% 이하",
      pay: { effectName: "처형", value: 30, valueUnit: "%" },
      gapIds: ["G04"],
      gapNote: "'현재 생명력이 시전자 공격력 120% 초과 대상은 제외' 조건을 담을 칸이 없음",
    }),
    op("passive_trigger", "-연속 발동 [사신난무]", tgt("enemy", "single"), "위력 100% (최대 1회)", {
      q: "Enqueue",
      trig: "on_kill",
      cond: "해당 스킬로 적군 처치 시",
      pay: { effectName: "연속 발동 [사신난무]", value: 100, valueUnit: "%", maxCount: 1 },
      gapIds: ["G15"],
      gapNote: "연속 발동 위력·최대 횟수 칸 없음",
    }),
    op("custom", "-변신 중에만 사용", tgt("self", "self"), "파멸의 손아귀 변신 상태의 스킬", {
      gapIds: ["G18"],
      gapNote: "변신 상태에서만 쓰는 스킬이라는 연결을 표현할 칸이 없음",
    }),
  ],
  "100586-awakened-passive": [
    op("stat_mod", "-물리 피해량 증가", tgt("ally", "all"), "20% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 피해량 증가", 20, undefined, { durationType: "always" }),
    }),
    op("survival", "-권능", tgt("self", "self"), "생명력 1로 1회 생존 (전투당 1회)", {
      q: "Interrupt",
      trig: "condition",
      cond: "현재 생명력 이상의 피해를 입었을 때 (전투당 1회)",
      pay: eff("권능", undefined, undefined, { maxPerBattle: 1 }),
    }),
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "권능 발동 시 [피격 4회]", {
      q: "Enqueue",
      trig: "condition",
      cond: "권능 발동 시",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4 }),
      gapIds: ["G07"],
      gapNote: "'권능 발동 시' 트리거가 없음",
    }),
    op("awakening_gauge", "-각성 게이지 증가", tgt("self", "self"), "권능 발동 시 +25", {
      q: "Enqueue",
      trig: "condition",
      cond: "권능 발동 시",
      pay: { effectName: "각성 게이지 증가", value: 25 },
      gapIds: ["G07", "G09"],
      gapNote: "'권능 발동 시' 트리거, 각성 게이지 조작 op 둘 다 없음",
    }),
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "[피격 4회] (시작 시)", {
      trig: "on_battle_start",
      cond: "전투 시작 시",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4 }),
    }),
    op("awakening_gauge", "-각성 게이지 증가", tgt("self", "self"), "아군 사망 시 +15 (강화, 기본 10)", {
      q: "Enqueue",
      trig: "condition",
      cond: "아군 사망 시",
      pay: { effectName: "각성 게이지 증가", value: 15 },
      gapIds: ["G07", "G09"],
      gapNote: "'아군 사망 시' 트리거, 각성 게이지 조작 op 둘 다 없음",
    }),
    op("survival", "-모든 피해 무효화 증가", tgt("self", "self"), "아군 사망 시 [피격 1회] 증가 (최대 6회)", {
      q: "Enqueue",
      trig: "condition",
      cond: "아군 사망 시",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 1, maxStacks: 6 }),
      gapIds: ["G07", "G12"],
      gapNote: "'아군 사망 시' 트리거 없음, 기존 무효화 횟수에 더하기(최대 6회) 방식 없음",
    }),
    op("stat_mod", "-치명타 피해 증가", tgt("self", "self"), "아군 사망 시 16% 1중첩 [최대 8중첩]", {
      q: "Enqueue",
      trig: "condition",
      cond: "아군 사망 시",
      pay: eff("치명타 피해 증가", 16, undefined, { durationType: "always", stacksPerApply: 1, maxStacks: 8 }),
      gapIds: ["G07"],
      gapNote: "'아군 사망 시' 트리거가 없음",
    }),
    op("survival", "-모든 피해 무효화 증가", tgt("self", "self"), "[변신] 중 적군 2명 사망 시 [피격 1회] 증가 (최대 6회)", {
      q: "Enqueue",
      trig: "condition",
      cond: "[변신] 상태에서 적군 2명 사망 시",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 1, maxStacks: 6 }),
      gapIds: ["G07", "G12", "G18"],
      gapNote: "적군 사망 누적 트리거·변신 상태 조건·기존 횟수 가산 모두 없음",
    }),
  ],
  "100586-awakened-awakening": [
    op("custom", "-변신", tgt("self", "self"), "변신 [상시] → 기본 공격·스킬이 사신 형태로 바뀜, 행동 제어 면역", {
      pay: eff("변신", undefined, undefined, { durationType: "always" }),
      gapIds: ["G18"],
      gapNote: "변신(기본 공격·스킬 세트 교체) op 가 없음. custom 으로만 적을 수 있고 엔진은 실행하지 않음",
    }),
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "[피격 4회] 증가 (강화, 기본 3회) (최대 6회)", {
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4, maxStacks: 6 }),
      gapIds: ["G12"],
      gapNote: "이미 있는 무효화 횟수에 '더하기 + 최대 6회' 방식이 없음 (새로 부여만 가능)",
    }),
    op("stat_mod", "-치명타 피해 증가", tgt("self", "self"), "16% 3중첩 [최대 8중첩]", {
      pay: eff("치명타 피해 증가", 16, undefined, { durationType: "always", stacksPerApply: 3, maxStacks: 8 }),
    }),
    op("heal", "-생명력 회복", tgt("self", "self"), "물리 공격력 250%", { pay: { basis: "atk", value: 250 } }),
    op("survival", "-모든 피해 무효화", tgt("ally", "all"), "[피격 2회] 증가 (최대 6회)", {
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 2, maxStacks: 6 }),
      gapIds: ["G12"],
      gapNote: "기존 횟수에 더하기(최대 6회) 방식이 없음",
    }),
  ],

  // ── 아일린 (각성) ──
  "100596-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 145% × 1타", { pay: dmg([["phys_atk", 145]], 1) }),
    op("conditional_bonus_damage", "-감전 대상 추가 피해", tgt("enemy", "single"), "[감전] 시 공 65% 추가 피해", {
      cond: "대상이 [감전] 상태",
      pay: dmg([["phys_atk", 65]], 1, { requireTargetStatus: "감전" }),
      gapIds: ["G05"],
      gapNote: "op 로는 표현되지만 지금 엔진은 조건부 추가 피해 op 를 실행하지 않음",
    }),
  ],
  "100596-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 61% × 3타 (2초월 관통)", {
      tag: "t_variant",
      pay: dmg([["phys_atk", 61]], 3),
      variants: [
        { minTranscendence: 0, name: "-데미지", coeffOrValue: "공 61% × 3타" },
        { minTranscendence: 2, name: "-데미지", coeffOrValue: "공 61% + 관통 × 3타", payload: dmg([["phys_atk", 61]], 3, { piercing: true }) },
      ],
    }),
    op("status_cc", "-감전", tgt("enemy", "n_random", 3), "(2턴) 각 공격마다", { chance: 30, pay: eff("감전", undefined, 2, { perHit: true }) }),
    op("stat_mod", "-방어력 감소", tgt("enemy", "n_random", 3), "-8% 1중첩 [최대 4중첩] 각 공격마다", {
      pay: eff("방어력 감소", -8, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "n_random", 3), "-15% 1중첩 [최대 4중첩] 각 공격마다", {
      tag: "t6_add",
      pay: eff("받는 회복량 감소", -15, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
    }),
  ],
  "100596-awakened-skill2": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 75% × 2타 (2초월 관통)", {
      tag: "t_variant",
      pay: dmg([["phys_atk", 75]], 2),
      variants: [
        { minTranscendence: 0, name: "-데미지", coeffOrValue: "공 75% × 2타" },
        { minTranscendence: 2, name: "-데미지", coeffOrValue: "공 75% + 관통 × 2타", payload: dmg([["phys_atk", 75]], 2, { piercing: true }) },
      ],
    }),
    op("status_cc", "-감전", tgt("enemy", "all"), "(2턴) 각 공격마다", { chance: 35, pay: eff("감전", undefined, 2, { perHit: true }) }),
    op("stat_mod", "-방어력 감소", tgt("enemy", "all"), "-8% 1중첩 [최대 4중첩] 각 공격마다", {
      pay: eff("방어력 감소", -8, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "all"), "-15% 1중첩 [최대 4중첩] 각 공격마다", {
      tag: "t6_add",
      pay: eff("받는 회복량 감소", -15, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
    }),
  ],
  "100596-awakened-passive": [
    op("stat_mod", "-물리 공격력 증가", tgt("ally", "all"), "25% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 공격력 증가", 25, undefined, { durationType: "always" }),
    }),
    op("stat_mod", "-감전 효과 적용 확률 증가", tgt("ally", "all"), "30% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("감전 효과 적용 확률 증가", 30, undefined, { durationType: "always" }),
    }),
    op("survival", "-모든 피해 무효화", tgt("self", "self"), "[피격 4회] (시작 시)", {
      trig: "on_battle_start",
      cond: "전투 시작 시",
      pay: eff("모든 피해 무효화", undefined, undefined, { durationType: "count", durationValue: 4 }),
    }),
    op("revive", "-부활", tgt("self", "self"), "HP 100% (전투당 1회)", {
      q: "Interrupt",
      trig: "on_death",
      cond: "사망 시 (전투당 1회)",
      pay: { basis: "caster_max_hp", value: 100, maxPerBattle: 1 },
    }),
    op("survival", "-모든 피해 면역", tgt("self", "self"), "부활 시 (3턴, 전투당 1회)", {
      q: "Enqueue",
      trig: "condition",
      cond: "자신 부활 시 (전투당 1회)",
      pay: eff("모든 피해 면역", undefined, 3),
      gapIds: ["G07"],
      gapNote: "'자신 부활 시' 트리거가 없음",
    }),
    op("stat_mod", "-효과 적중 증가", tgt("self", "self"), "공격력 300마다 5% (최대 45%) [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("공격력 비례 효과 적중 증가", 5, undefined, { durationType: "always", perStat: "atk", perAmount: 300, maxValue: 45 }),
      gapIds: ["G10"],
      gapNote: "스탯 비례 스탯(공격력 300당 5%, 최대 45%) 계산 칸이 없음",
    }),
    op("damage", "-청천벽력·진(眞) 발동", tgt("enemy", "all"), "부활 시 공 75% × 2타 (2초월 관통)", {
      q: "Enqueue",
      trig: "condition",
      cond: "자신 부활 시 [청천벽력·진(眞)] 발동 (본래 스킬과 별개)",
      tag: "t_variant",
      pay: dmg([["phys_atk", 75]], 2),
      variants: [
        { minTranscendence: 0, name: "-청천벽력·진(眞) 발동", coeffOrValue: "부활 시 공 75% × 2타" },
        { minTranscendence: 2, name: "-청천벽력·진(眞) 발동", coeffOrValue: "부활 시 공 75% + 관통 × 2타", payload: dmg([["phys_atk", 75]], 2, { piercing: true }) },
      ],
      gapIds: ["G07"],
      gapNote: "'자신 부활 시' 트리거가 없고, 다른 스킬을 발동시키는 op 도 없어 그 스킬 효과를 이 패시브에 풀어 적음",
    }),
    op("status_cc", "-감전", tgt("enemy", "all"), "부활 시 (2턴) 각 공격마다", {
      q: "Enqueue",
      trig: "condition",
      cond: "자신 부활 시 (청천벽력·진)",
      chance: 35,
      pay: eff("감전", undefined, 2, { perHit: true }),
      gapIds: ["G07"],
    }),
    op("stat_mod", "-방어력 감소", tgt("enemy", "all"), "부활 시 -8% 1중첩 [최대 4중첩] 각 공격마다", {
      q: "Enqueue",
      trig: "condition",
      cond: "자신 부활 시 (청천벽력·진)",
      pay: eff("방어력 감소", -8, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
      gapIds: ["G07"],
    }),
    op("stat_mod", "-받는 회복량 감소", tgt("enemy", "all"), "부활 시 -15% 1중첩 [최대 4중첩] 각 공격마다", {
      q: "Enqueue",
      tag: "t6_add",
      trig: "condition",
      cond: "자신 부활 시 (청천벽력·진)",
      pay: eff("받는 회복량 감소", -15, undefined, { stacksPerApply: 1, maxStacks: 4, perHit: true }),
      gapIds: ["G07"],
    }),
  ],
  "100596-awakened-awakening": [
    op("damage", "-데미지", tgt("enemy", "all"), "공 72% × 2타", { pay: dmg([["phys_atk", 72]], 2) }),
    op("status_cc", "-감전", tgt("enemy", "all"), "(2턴) 각 공격마다", { chance: 35, pay: eff("감전", undefined, 2, { perHit: true }) }),
    op("status_dot", "-화상", tgt("enemy", "all"), "(3턴) 각 공격마다", { chance: 55, pay: eff("화상", undefined, 3, { perHit: true }) }),
    op("turn_reduce", "-턴제 버프 감소", tgt("enemy", "all"), "-2턴", { tag: "upgrade", pay: { amount: 2 } }),
  ],

  // ── 헬레니아 (각성) ──
  "100666-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 60% + 방 70% × 1타 (강화)", { pay: dmg([["phys_atk", 60], ["def", 70]], 1) }),
  ],
  "100666-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "n_random", 3), "공 75% + 방 85% × 1타", { pay: dmg([["phys_atk", 75], ["def", 85]], 1) }),
    op("stat_mod", "-약점 공격 확률 감소", tgt("enemy", "n_random", 3), "-27% (3턴)", { pay: eff("약점 공격 확률 감소", -27, 3) }),
    op("debuff_dispel", "-디버프 해제", tgt("ally", "n_random", 3), "2개", { pay: { amount: 2 } }),
    op("stat_mod", "-빗나감 확률 증가", tgt("enemy", "n_random", 3), "44% (3턴)", { tag: "t2_add", pay: eff("빗나감 확률 증가", 44, 3) }),
  ],
  "100666-awakened-skill2": [
    op("survival", "-마법 피해 면역", tgt("self", "self"), "(3턴)", { pay: eff("마법 피해 면역", undefined, 3) }),
    op("status_cc", "-도발", tgt("self", "self"), "(2턴)", { pay: eff("도발", undefined, 2) }),
    op("survival", "-마법 감쇄", tgt("ally", "n_random", 3), "26% (3턴)", { pay: eff("마법 감쇄", 26, 3) }),
  ],
  "100666-awakened-passive": [
    op("survival", "-마법 감쇄", tgt("self", "self"), "24% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("마법 감쇄", 24, undefined, { durationType: "always" }),
    }),
    op("heal", "-생명력 회복", tgt("self", "self"), "생명력 50% 이하 시 방어력 138% (전투당 2회)", {
      q: "Enqueue",
      trig: "on_hp_below",
      cond: "자신의 생명력 50% 이하 (전투당 2회)",
      cnt: 50,
      maxBattle: 2,
      pay: { basis: "def", value: 138 },
    }),
    op("heal", "-생명력 회복", tgt("ally", "lowest_hp", 2), "자신이 3회 피격당할 때마다 방어력 40%", {
      q: "Enqueue",
      trig: "on_hit_received_count",
      cond: "자신이 적의 공격 3회 적중당할 시",
      cnt: 3,
      tag: "t_variant",
      pay: { basis: "def", value: 40 },
      variants: [
        { minTranscendence: 0, name: "-생명력 회복", target: "생명력 낮은 아군 2명", targetCount: 2, coeffOrValue: "3회 피격마다 방어력 40%" },
        { minTranscendence: 6, name: "-생명력 회복", target: "생명력 낮은 아군 3명", targetCount: 3, coeffOrValue: "3회 피격마다 방어력 40% (6초월 3명)" },
      ],
    }),
    op("custom", "-방호", tgt("ally", "n_random", 2), "후열 아군 2명이 만능형이면 방호 35% [상시]", {
      trig: "always",
      cond: "대상이 만능형일 경우 (후열 2명)",
      filter: "후열·만능형",
      pay: { effectName: "방호", value: 35, valueUnit: "%", durationType: "always", reducePct: 50 },
      gapIds: ["G16"],
      gapNote: "후열·역할(만능형) 대상 필터와 '대신 받기(방호)' 효과 둘 다 op 로 표현 불가",
    }),
  ],
  "100666-awakened-awakening": [
    op("debuff_dispel", "-디버프 해제", tgt("ally", "n_random", 3), "모든 개", { pay: { amount: 99 } }),
    op("cd_shift", "-스킬 쿨타임 초기화", tgt("ally", "n_random", 3), "쿨타임 초기화", { pay: { amount: 999 } }),
    op("shield", "-보호막", tgt("ally", "n_random", 3), "시전자 방어력 135% (2턴) (강화)", {
      pay: { basis: "def", value: 135, durationType: "turn", durationValue: 2 },
    }),
  ],

  // ── 헤브니아 (각성) ──
  "100676-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "공 120% × 1타", { pay: dmg([["phys_atk", 120]], 1) }),
    op("status_cc", "-빙결", tgt("enemy", "single"), "(1턴)", { chance: 50, pay: eff("빙결", undefined, 1) }),
  ],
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
  "100676-awakened-passive": [
    op("stat_mod", "-물리 공격력 증가", tgt("self", "self"), "31% [상시] (강화, 기본 25%)", {
      trig: "always",
      cond: "상시",
      pay: eff("물리 공격력 증가", 31, undefined, { durationType: "always" }),
    }),
    op("stat_mod", "-물리 공격력 증가", tgt("ally", "highest_atk", 2), "31% [상시] (강화, 기본 25%)", {
      trig: "always",
      cond: "상시",
      filter: "자신 제외",
      pay: eff("물리 공격력 증가", 31, undefined, { durationType: "always" }),
      gapIds: ["G16"],
      gapNote: "'자신 제외' 가 글 칸에만 들어감",
    }),
    op("heal", "-생명력 회복", tgt("ally", "all"), "자신의 공격 2회마다 물리 공격력 35%", {
      q: "Enqueue",
      trig: "on_attack_count",
      cond: "자신의 모든 공격 2회 발동 시",
      cnt: 2,
      pay: { basis: "atk", value: 35 },
    }),
    op("survival", "-모든 피해 면역", tgt("self", "self"), "(2턴) 6초월 추가", {
      tag: "t6_add",
      trig: "on_battle_start",
      cond: "전투 시작 시 (원문에 발동 시점 없음, 확인 필요)",
      pay: eff("모든 피해 면역", undefined, 2),
      gapNote: "원문에 발동 시점이 없어 전투 시작으로 둠",
    }),
  ],
  "100676-awakened-awakening": [
    op("stat_mod", "-물리 공격력 증가", tgt("self", "self"), "23% (5턴) (강화)", { pay: eff("물리 공격력 증가", 23, 5) }),
    op("stat_mod", "-물리 공격력 증가", tgt("ally", "highest_atk", 2), "23% (5턴) (강화)", {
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
  "101796-awakened-basic": [
    op("damage", "-데미지", tgt("enemy", "single"), "마공 65% + 자신HP 14% × 1타 (강화)", { pay: dmg([["magic_atk", 65], ["caster_max_hp", 14]], 1) }),
    op("shield", "-보호막", tgt("ally", "lowest_hp", 1), "시전자 최대 생명력 15% (2턴)", {
      filter: "자신 제외",
      pay: { basis: "caster_max_hp", value: 15, durationType: "turn", durationValue: 2 },
      gapIds: ["G16"],
      gapNote: "'현재 생명력이 가장 낮은 아군(자신 제외)' 의 '자신 제외' 가 글 칸에만 들어감",
    }),
  ],
  "101796-awakened-skill1": [
    op("damage", "-데미지", tgt("enemy", "all"), "마공 30% + 자신HP 7% × 1타", { pay: dmg([["magic_atk", 30], ["caster_max_hp", 7]], 1) }),
    op("heal", "-지속 회복", tgt("ally", "all"), "시전자 최대 생명력 15% 매 턴 (3턴)", {
      pay: { basis: "caster_max_hp", value: 15, durationType: "turn", durationValue: 3 },
    }),
    op("stat_mod", "-효과 저항 증가", tgt("ally", "all"), "37% (3턴) (강화)", { pay: eff("효과 저항 증가", 37, 3) }),
    op("stat_mod", "-받는 회복량 증가", tgt("ally", "all"), "28% (3턴) (강화)", { pay: eff("받는 회복량 증가", 28, 3) }),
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
    op("stat_mod", "-피해량 감소", tgt("enemy", "all"), "-16% (4턴) (강화, 기본 3턴)", { pay: eff("피해량 감소", -16, 4) }),
  ],
  "101796-awakened-passive": [
    op("stat_mod", "-막기 확률 증가", tgt("self", "self"), "최대 생명력 1,000마다 3% (최대 33%) [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("최대 생명력 비례 막기 확률 증가", 3, undefined, { durationType: "always", perStat: "max_hp", perAmount: 1000, maxValue: 33 }),
      gapIds: ["G10"],
      gapNote: "스탯 비례 스탯(최대 생명력 1,000당 3%, 최대 33%) 계산 칸이 없음",
    }),
    op("revive", "-부활", tgt("self", "self"), "HP 100% (강화, 기본 80%) (전투당 1회)", {
      q: "Interrupt",
      trig: "on_death",
      cond: "사망 시 (전투당 1회)",
      pay: { basis: "caster_max_hp", value: 100, maxPerBattle: 1 },
    }),
    op("survival", "-모든 피해 면역", tgt("self", "self"), "부활 시 (2턴, 전투당 1회)", {
      q: "Enqueue",
      trig: "condition",
      cond: "자신 부활 시 (전투당 1회)",
      pay: eff("모든 피해 면역", undefined, 2),
      gapIds: ["G07"],
      gapNote: "'자신 부활 시' 트리거가 없음",
    }),
    op("custom", "-아군 역할 지원", tgt("ally", "all"), "같은 역할군이 일정 수 이상이면 1명 더 편성된 것으로 간주 [상시]", {
      trig: "on_battle_start",
      cond: "전투 시작 시 (5인: 같은 역할 3명 이상, 3인: 2명 이상)",
      pay: { effectName: "아군 역할 지원" },
      gapIds: ["G13"],
      gapNote: "편성 역할군 수를 바꾸는 효과는 op 로 표현 불가 (편성 조건 계산 쪽 문제)",
    }),
    op("stat_mod", "-모든 공격력 감소", tgt("enemy", "all"), "-16% [상시]", {
      trig: "always",
      cond: "상시",
      pay: eff("모든 공격력 감소", -16, undefined, { durationType: "always" }),
    }),
    op("heal", "-지속 회복", tgt("ally", "all"), "스킬 1회 발동마다 최대 생명력 15% (1턴)", {
      q: "Enqueue",
      trig: "on_skill_count",
      cond: "자신의 스킬 1회 발동 시",
      cnt: 1,
      pay: { basis: "caster_max_hp", value: 15, durationType: "turn", durationValue: 1 },
    }),
  ],
  "101796-awakened-awakening": [
    op("revive", "-불사 부활 (공격형·마법형)", tgt("ally", "n_random", 2), "불사 상태로 부활 (3턴, 강화)", {
      filter: "공격형·마법형",
      pay: { basis: "caster_max_hp", value: 1, undying: true, durationType: "turn", durationValue: 3 },
      gapIds: ["G16"],
      gapNote: "역할별로 다른 부활(불사/65%)을 나눌 필터가 글 칸에만 들어감",
    }),
    op("survival", "-행동 제어 면역", tgt("ally", "n_random", 2), "불사 발동 시 (2턴)", {
      filter: "공격형·마법형",
      pay: eff("행동 제어 면역", undefined, 2),
      gapIds: ["G07"],
      gapNote: "'불사 발동 시' 트리거가 없음",
    }),
    op("revive", "-부활 (방어형·지원형·만능형)", tgt("ally", "n_random", 2), "생명력 65% 로 부활", {
      filter: "방어형·지원형·만능형",
      pay: { basis: "caster_max_hp", value: 65 },
      gapIds: ["G16"],
      gapNote: "역할 필터가 글 칸에만 들어감",
    }),
    op("survival", "-행동 제어 면역", tgt("ally", "n_random", 2), "부활 시 (2턴)", {
      filter: "방어형·지원형·만능형",
      pay: eff("행동 제어 면역", undefined, 2),
      gapIds: ["G07"],
      gapNote: "'부활 시' 트리거가 없음",
    }),
    op("heal", "-생명력 회복", tgt("ally", "all"), "시전자 최대 생명력 26%", { pay: { basis: "caster_max_hp", value: 26 } }),
  ],
};
