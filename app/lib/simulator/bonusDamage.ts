/**
 * 조건부 추가 피해(conditional_bonus_damage op) 판정.
 *
 * 스킬의 주 피해 한 타마다 불러서, 조건이 맞는 추가 피해 op 의 계수를 그 타의 계수에 더한다.
 *  - 치명타 발생 시 / 약점 공격 발생 시: 판정 뒤에 정해지므로 onCrit/onWeak 계수로 따로 돌려주고 computeSingleHitDamage 가 판정 후 더한다
 *  - "각 공격마다" 가 없으면 마지막 타에만 붙인다 (스킬당 한 번)
 *  - 탑 한정·자원 소모(인고·마력 정화) 줄은 실행하지 않는다
 * 추가 피해 부분의 관통·방어 무시는 주 피해 판정을 같이 쓴다(따로 계산하지 않음).
 * '추가 고정 피해'(원문에 고정 피해, damageKind fixed): 계수에 합치지 않고 fixedFlat(절대 수치)로 따로 돌려준다.
 *  → 같은 타격에 더하되 방어·치명·막기·약점·피해 증감·감쇄·축복을 받지 않음 (사용자 2026-12-09)
 */
import type { CompiledSkillSpec, EditableMicroOp, UnitState } from "./simTypes";
import { computeUnitCombatSnapshot } from "./formulas";
import { countTargetStatuses, hasBurnStatus } from "./targetStatus";

export interface BonusDamageResult {
  extraAtkCoeff: number;
  extraDefCoeff: number;
  extraTargetMaxHpCoeff: number;
  onCritAtkCoeff: number;
  onWeakAtkCoeff: number;
  /** 추가 고정 피해 (이번 타에 더할 수치, 연속 발동 위력 곱하기 전) */
  fixedFlat: number;
  /** 추가 고정 피해 중 '관통' 이 있음 */
  fixedPenetrate: boolean;
}

const ZERO: BonusDamageResult = { extraAtkCoeff: 0, extraDefCoeff: 0, extraTargetMaxHpCoeff: 0, onCritAtkCoeff: 0, onWeakAtkCoeff: 0, fixedFlat: 0, fixedPenetrate: false };

/** 원문·payload 가 고정 피해인 추가 피해 op */
export function isFixedBonusOp(op: EditableMicroOp): boolean {
  return op.payload?.damageKind === "fixed" || /고정\s*피해/.test(op.coeffOrValue || "") || (op.payload?.scalings ?? []).some((s) => s.basis === "fixed");
}

function hasStatus(u: UnitState, name: string): boolean {
  if (name === "화상") return hasBurnStatus(u);
  return u.fifoMods.some((m) => m.label.includes(name)) || u.permanentMods.some((m) => m.label.includes(name));
}

/** op 하나의 조건 배수(0 이면 이번 타에 안 붙음). 치명·약점 조건은 kind 로 따로 알림 */
function evalCondition(
  op: EditableMicroOp,
  caster: UnitState,
  target: UnitState,
  units: UnitState[]
): { mult: number; when: "always" | "crit" | "weak" } | null {
  // 조건 글은 coeffOrValue 또는 targetFilter(예: 쥬다스 '최대 생명력이 가장 높은 적군')에 있다
  const txt = `${op.coeffOrValue || ""} ${op.targetFilter || ""}`;
  const req = op.payload?.requireTargetStatus;
  if (/무한의\s*탑|시련의\s*탑/.test(txt + op.condition)) return null;
  if (/소모하여/.test(txt)) return null;
  let mult = 1;
  let when: "always" | "crit" | "weak" = "always";

  if (req && !hasStatus(target, req)) return null;
  const selfM = txt.match(/자신이\s*\[([^\]]+)\]\s*상태일/);
  if (selfM && !hasStatus(caster, selfM[1])) return null;
  if (/치명타\s*발생\s*시/.test(txt)) when = "crit";
  if (/약점\s*공격\s*(?:피해\s*)?발생\s*시/.test(txt)) when = "weak";

  const hpLe = txt.match(/현재\s*생명력이\s*(\d+)%\s*이하일/);
  if (hpLe && target.hp / Math.max(1, target.maxHp) > Number(hpLe[1]) / 100) return null;
  const hpGe = txt.match(/현재\s*생명력이\s*(\d+)%\s*이상일/);
  if (hpGe && target.hp / Math.max(1, target.maxHp) < Number(hpGe[1]) / 100) return null;

  if (/대상의\s*공격력이\s*자신의\s*공격력보다\s*낮을/.test(txt)) {
    if (computeUnitCombatSnapshot(target).atk >= computeUnitCombatSnapshot(caster).atk) return null;
  }
  if (/대상의\s*속공이\s*자신의\s*속공보다\s*낮을/.test(txt)) {
    if (computeUnitCombatSnapshot(target).speed >= computeUnitCombatSnapshot(caster).speed) return null;
  }
  if (/최대\s*생명력이\s*가장\s*높은\s*적군/.test(txt)) {
    const foes = units.filter((u) => u.alive && u.spec.side === target.spec.side);
    const top = foes.reduce((a, b) => (b.maxHp > a.maxHp ? b : a), target);
    if (top !== target) return null;
  }
  if (/보유하고\s*있는\s*디버프\s*1개당/.test(txt)) {
    const cap = Number(txt.match(/\[최대\s*(\d+)개\]/)?.[1] ?? 99);
    const n = countTargetStatuses(target, "debuff");
    mult = Math.min(cap, n);
  } else if (/보유하고\s*있는\s*버프\s*1개당/.test(txt)) {
    const cap = Number(txt.match(/\[최대\s*(\d+)개\]/)?.[1] ?? 99);
    const n = countTargetStatuses(target, "buff");
    mult = Math.min(cap, n);
  }
  const stackM = txt.match(/\[귀면\]\s*(\d+)중첩당/);
  if (stackM) {
    mult = Math.floor((caster.customCounters["custom_귀면"] ?? 0) / Number(stackM[1]));
  }
  const tf = op.targetFilter;
  if (tf && /강자\s*주시/.test(tf) && !hasStatus(target, "강자 주시")) return null;
  if (mult <= 0) return null;
  return { mult, when };
}

export function evalBonusDamage(
  caster: UnitState,
  target: UnitState,
  skill: CompiledSkillSpec,
  hitIndex: number,
  units: UnitState[]
): BonusDamageResult {
  // 스킬 자신의 op + 패시브의 적 대상 추가 피해 op(예: 파이 '화상 상태 대상 공격 시') — 패시브는 모든 공격에 붙는다
  // 중첩 소모 추가 피해 (스니퍼 사냥술·에스파다 마력 정화·카르마 인고): 시전 때 엔진이 N개를 소모했으면(consume_on_스킬) 추가
  let consumed: BonusDamageResult | null = null;
  const scb = skill.stackConsumeBonus;
  if (scb && caster.customCounters[`consume_on_${skill.skillId}`] && (scb.everyHit || hitIndex === Math.max(1, skill.hits) - 1)) {
    consumed = { ...ZERO, extraTargetMaxHpCoeff: scb.targetMaxHpPct / 100, extraAtkCoeff: (scb.atkPct ?? 0) / 100, extraDefCoeff: (scb.defPct ?? 0) / 100 };
  }
  const base = evalBonusOps(caster, target, skill, hitIndex, units);
  if (!consumed) return base;
  return {
    ...base,
    extraTargetMaxHpCoeff: base.extraTargetMaxHpCoeff + consumed.extraTargetMaxHpCoeff,
    extraAtkCoeff: base.extraAtkCoeff + consumed.extraAtkCoeff,
    extraDefCoeff: base.extraDefCoeff + consumed.extraDefCoeff,
  };
}

function evalBonusOps(
  caster: UnitState,
  target: UnitState,
  skill: CompiledSkillSpec,
  hitIndex: number,
  units: UnitState[]
): BonusDamageResult {
  const passive = caster.spec.passiveSkill;
  const passiveOps =
    passive && passive !== skill
      ? (passive.microOps ?? []).filter((o) => o.opKind === "conditional_bonus_damage" && o.targetSide !== "ally" && o.targetSide !== "self")
      : [];
  // 같은 열 피해(Mac2)가 따로 있는 스킬: 그 macro 의 추가 피해 op 만 (파이 '[화상] 상태일 경우 70%' 가 Mac1·Mac2 에 하나씩)
  const own = (skill.microOps ?? []).filter((o) => !skill.mainMacroId || (o.macroGroupId || "macro_1") === skill.mainMacroId);
  const ops = [...own, ...passiveOps];
  if (ops.length === 0) return ZERO;
  let out: BonusDamageResult | null = null;
  for (const op of ops) {
    if (op.opKind !== "conditional_bonus_damage") continue;
    if (op.triggerType && op.triggerType !== "immediate" && op.triggerType !== "on_hit") continue;
    // '약점 공격 피해 발생 시 추가 피해' 도 각 공격마다 (약점 판정이 스킬 단위라 모든 타가 약점, 사용자 2026-12-06 루리)
    const everyHit = /각\s*공격\s*마다|각\s*공격마다|약점\s*공격\s*(?:피해\s*)?발생\s*시/.test(op.coeffOrValue || "");
    // '각 공격마다' 가 없으면 스킬당 한 번 = 마지막 타격에 더함 (사용자 인게임 확인 2026-12-06: 카일 2스 강자 주시 1타 70%, 2타 70+65%)
    if (!everyHit && hitIndex !== Math.max(1, skill.hits) - 1) continue;
    const c = evalCondition(op, caster, target, units);
    if (!c) continue;
    out = out ?? { ...ZERO };
    if (isFixedBonusOp(op)) {
      // 고정 피해: 시전자 공격력 % 는 시전자 공격력 × %, 수치는 그대로 (방어·치명 등은 타격 처리에서 안 받음)
      if (c.when !== "always") continue;
      const atk = computeUnitCombatSnapshot(caster).atk;
      let amt = 0;
      for (const sc of op.payload?.scalings ?? []) {
        if (sc.basis === "fixed") amt += sc.coeffPct;
        else if (sc.basis === "atk" || sc.basis === "phys_atk" || sc.basis === "magic_atk") amt += atk * (sc.coeffPct / 100);
      }
      out.fixedFlat += amt * c.mult;
      if (op.payload?.piercing || /관통/.test(op.coeffOrValue || "")) out.fixedPenetrate = true;
      continue;
    }
    for (const sc of op.payload?.scalings ?? []) {
      const v = (sc.coeffPct / 100) * c.mult;
      if (sc.basis === "def") out.extraDefCoeff += v;
      else if (sc.basis === "target_max_hp") out.extraTargetMaxHpCoeff += v;
      else if (sc.basis === "atk" || sc.basis === "phys_atk" || sc.basis === "magic_atk") {
        if (c.when === "crit") out.onCritAtkCoeff += v;
        else if (c.when === "weak") out.onWeakAtkCoeff += v;
        else out.extraAtkCoeff += v;
      }
    }
  }
  return out ?? ZERO;
}
