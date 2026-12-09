// 공성전 적군 스킬 op 만들기 도우미 (영웅 DB 의 분해기 v3 op 와 같은 모양)
// 원문 해석기(decodeSkillToMicroOps)는 '주 스킬 대상과 동일 열'·보호막 계수 10,000%·연속 발동 등을 놓쳐서, 적군 스킬은 op 를 손으로 적는다
import type { EditableMicroOp, MicroOpTargetSelector, MicroOpTargetSide } from "../simTypes";

export type Tgt =
  | "단일 적군"
  | "적군 3명"
  | "모든 적군"
  | "주 스킬 대상과 동일 열 적군"
  | "반격 발동 시 적군 3명"
  | "모든 아군"
  | "아군 3명"
  | "자신";

const TGT: Record<Tgt, { side: MicroOpTargetSide; sel: MicroOpTargetSelector; n: number; filter?: string }> = {
  "단일 적군": { side: "enemy", sel: "single", n: 1 },
  "적군 3명": { side: "enemy", sel: "n_random", n: 3 },
  "모든 적군": { side: "enemy", sel: "all", n: 5 },
  "주 스킬 대상과 동일 열 적군": { side: "enemy", sel: "all", n: 5, filter: "주 대상과 같은 열" },
  "반격 발동 시 적군 3명": { side: "enemy", sel: "n_random", n: 3 },
  "모든 아군": { side: "ally", sel: "all", n: 5 },
  "아군 3명": { side: "ally", sel: "n_random", n: 3 },
  자신: { side: "self", sel: "self", n: 1 },
};

let seq = 0;
/** payload 는 DB op 처럼 detail(효과 이름 → 상세 칸)도 담음 (타입에는 없는 칸, effectDetail.ts 가 읽음) */
type Extra = Partial<Omit<EditableMicroOp, "payload">> & { payload?: Record<string, unknown> };
function base(t: Tgt, macro: number, opKind: EditableMicroOp["opKind"], name: string, extraIn: Extra): EditableMicroOp {
  const extra = extraIn as Partial<EditableMicroOp>;
  const g = TGT[t];
  return {
    id: `pve_op_${++seq}`,
    macroGroupId: `macro_${macro}`,
    queueType: "Pre",
    opKind,
    transcendenceTag: "base",
    name: `-${name}`,
    target: t,
    chancePct: 100,
    condition: "즉시",
    coeffOrValue: "",
    targetSide: g.side,
    targetSelector: g.sel,
    targetCount: g.n,
    ...(g.filter ? { targetFilter: g.filter } : {}),
    triggerType: "immediate",
    ...extra,
  };
}

export interface DmgOpt {
  macro?: number;
  hits?: number;
  piercing?: boolean;
  perFewerTargetPct?: number;
  critRateBonusPct?: number;
  counter?: boolean;
}

/** 물리 공격력의 N%만큼 M회 피해 */
export function dmg(t: Tgt, pct: number, o: DmgOpt = {}): EditableMicroOp {
  return base(t, o.macro ?? 1, "damage", "피해", {
    ...(o.counter ? { triggerType: "condition", triggerParam: "on_counter", condition: "반격 발동 시" } : {}),
    payload: {
      damageKind: "physical",
      scalings: [{ basis: "phys_atk", coeffPct: pct }],
      hits: o.hits ?? 1,
      ...(o.piercing ? { piercing: true } : {}),
      ...(o.perFewerTargetPct ? { perFewerTargetPct: o.perFewerTargetPct } : {}),
      ...(o.critRateBonusPct ? { critRateBonusPct: o.critRateBonusPct } : {}),
    },
  });
}

/** 대상이 [상태] 일 경우 물리 공격력의 N% 추가 피해 */
export function condDmg(t: Tgt, pct: number, status: string): EditableMicroOp {
  return base(t, 1, "conditional_bonus_damage", "추가 피해", {
    payload: { damageKind: "physical", scalings: [{ basis: "phys_atk", coeffPct: pct }], hits: 1, requireTargetStatus: status },
  });
}

/** 지속 피해 (화상·용염 = 시전자 공격력 %, 즉사 = 대상 현재 생명력 %) */
const DOT_VALUE: Record<string, number> = { 화상: 80, 용염: 120, 즉사: 20 };
const CC_NAMES = new Set(["기절", "감전", "침묵", "빙결"]);

/** 요일 상태이상·행동 제어·지속 피해 [100% 확률] [N턴 지속] */
export function status(t: Tgt, name: string, turns: number, o: { macro?: number; counter?: boolean } = {}): EditableMicroOp {
  const trig: Partial<EditableMicroOp> = o.counter
    ? { triggerType: "condition", triggerParam: "on_counter", condition: "반격 발동 시" }
    : { triggerType: "on_hit", condition: "적중 시" };
  if (CC_NAMES.has(name)) {
    return base(t, o.macro ?? 1, "status_cc", name, {
      ...trig,
      payload: { effectName: name, durationType: "turn", durationValue: turns, ...(name === "감전" ? { detail: { 감전: { slots: { percentage_1: 30 } } } } : {}) },
    });
  }
  const v = DOT_VALUE[name] ?? 0;
  return base(t, o.macro ?? 1, "status_dot", name, {
    ...trig,
    payload: { effectName: name, durationType: "turn", durationValue: turns, value: v, valueUnit: "%", detail: { [name]: { slots: { percentage_1: v } } } },
  });
}

/** 스탯 디버프 [100% 확률] [N턴 지속] (방어력 감소 36% 등) */
export function statDebuff(t: Tgt, name: string, pct: number, turns: number): EditableMicroOp {
  return base(t, 1, "stat_mod", name, {
    triggerType: "on_hit",
    condition: "적중 시",
    payload: { effectName: name, durationType: "turn", durationValue: turns, value: pct, valueUnit: "%", detail: { [name]: { slots: { percentage_1: pct } } } },
  });
}

/** 생명력 전환 N% */
export function hpConv(t: Tgt, pct: number): EditableMicroOp {
  return base(t, 1, "hp_conversion", "생명력 전환", { triggerType: "on_hit", condition: "적중 시", payload: { effectName: "생명력 전환", value: pct, valueUnit: "%" } });
}

/** 링크 [N턴 지속] (피해 N% 감소) */
export function link(t: Tgt, turns: number, pct: number): EditableMicroOp {
  return base(t, 1, "survival", "링크", {
    payload: { effectName: "링크", durationType: "turn", durationValue: turns, value: pct, valueUnit: "%", detail: { 링크: { slots: { percentage_1: pct }, linkPct: pct } } },
  });
}

/** 시전자 방어력의 N%만큼 보호막 [N턴 지속] */
export function shieldDef(t: Tgt, pct: number, turns: number): EditableMicroOp {
  return base(t, 1, "shield", "보호막", { payload: { effectName: "보호막", durationType: "turn", durationValue: turns, basis: "def", value: pct, valueUnit: "%" } });
}

/** 모든 피해 면역 [N턴 지속] */
export function allImmunity(t: Tgt, turns: number): EditableMicroOp {
  return base(t, 1, "survival", "모든 피해 면역", { payload: { effectName: "모든 피해 면역", durationType: "turn", durationValue: turns } });
}

/** 해당 스킬로 적군 처치 시 N% 위력으로 최대 M회 연속 발동 */
export function chainOnKill(t: Tgt, powerPct: number, max: number): EditableMicroOp {
  return base(t, 1, "passive_trigger", "연속 발동", {
    triggerType: "on_kill",
    triggerParam: "callSkill:self",
    condition: "해당 스킬의 직접 피해로 적군 처치 시",
    coeffOrValue: `${powerPct}% 위력으로 최대 ${max}회 연속 발동`,
    payload: { effectName: "callSkill", value: powerPct, valueUnit: "%", amount: max },
  });
}

/** 반격 [N% 확률] [상시] */
export function counter(chance: number): EditableMicroOp {
  return base("자신", 1, "custom", "반격", { triggerType: "always", condition: "상시", chancePct: chance, payload: { effectName: "반격", durationType: "always" } });
}

/** '자신이 적의 공격 N회 적중당할 시' 로 바꿈 */
export function onHitReceived(op: EditableMicroOp, count = 1): EditableMicroOp {
  return { ...op, triggerType: "on_hit_received_count", triggerCount: count, triggerParam: undefined, condition: `자신이 적의 공격 ${count}회 적중당할 시` };
}

/** '적군 사망 시' 로 바꿈 */
export function onEnemyDeath(op: EditableMicroOp): EditableMicroOp {
  return { ...op, triggerType: "condition", triggerCount: 1, triggerParam: "on_enemy_death:1", condition: "적군 사망 시" };
}

/** 모든 피해 무효화 [피격 N회] */
export function nullify(n: number): EditableMicroOp {
  return base("자신", 1, "survival", "피해 무효화", { payload: { effectName: "피해 무효화", value: n, valueUnit: "count" } });
}

/** 공격력이 가장 높은 아군 스킬 쿨타임 감소 N초 */
export function cdDownHighestAtkAlly(sec: number): EditableMicroOp {
  return {
    ...base("모든 아군", 1, "cd_shift", "쿨타임 감소", { payload: { effectName: "쿨타임 감소", amount: -sec, includeSelf: true } }),
    target: "공격력이 가장 높은 아군",
    targetSelector: "highest_atk",
    targetCount: 1,
  };
}
