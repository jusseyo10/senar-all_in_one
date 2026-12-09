// PvE(공성전) 피해 규칙 (PVE_SIEGE_SPEC.md 1·2절). spec.pve 가 없는 유닛(PVP 전부)에는 아무것도 안 함 = 배수 1
// - 공성전 감쇄: 받는 물리/마법 피해 N% 감소 × 1인 공격기 N% 감소 × 5인 공격기 N% 감소 × 받는 모든 피해 N% 감소 (서로 곱함)
//   1인/5인 = 공격의 원래 대상 수 (적이 줄어 실제로 덜 맞아도 '모든 적군' 스킬은 5인기). 기본 공격·반격 등 모든 공격에 적용 (사용자 2026-12-09)
// - 30턴 후 광폭화 [상시]: 주는 피해량 증가 (30턴 +50% / 40턴 +100% / 50턴 +150% / 55턴 +200% / 60턴 +500%), 다른 피해량 증가와 따로 곱함
// - 보스 대상: 공격자의 '보스 대상 피해량 증가'(boss_dmg_up_pct) 를 보스(3R 적군)에게만 곱함
// - 혹한의 기운·숨결(스파이크), 제이브 반격: 치명타 확률 100% / 치명타 피해 +500%
import type { CompiledSkillSpec, SimAttackType, UnitState } from "../simTypes";

const sumStat = (u: UnitState, stat: string): number =>
  u.permanentMods.reduce((s, m) => (m.stat === stat ? s + m.value : s), 0) + u.fifoMods.reduce((s, m) => (m.stat === stat ? s + m.value * Math.max(1, m.stacks) : s), 0);

/** 광폭화 주는 피해량 증가 % (통산 턴 기준) */
export function berserkPct(turn: number): number {
  if (turn >= 60) return 500;
  if (turn >= 55) return 200;
  if (turn >= 50) return 150;
  if (turn >= 40) return 100;
  if (turn >= 30) return 50;
  return 0;
}

/** 공격 대상 수 (1인 = 1, 5인 = 5, 그 밖 0). 기본 공격·반격·스킬 모두 (지속 피해는 skill 없이 불러 0) */
export function attackSkillTargetSize(skill: CompiledSkillSpec | null | undefined): 0 | 1 | 5 {
  if (!skill) return 0;
  if (skill.targetKind === "all_enemies" || skill.targetCount >= 5) return 5;
  if (skill.targetCount === 1 && /^single_enemy/.test(skill.targetKind)) return 1;
  return 0;
}

/** 받는 쪽 공성전 감쇄 배수 (0~1) */
export function siegeReductionMult(defender: UnitState, attackType: SimAttackType | undefined, skill?: CompiledSkillSpec | null): number {
  const r = defender.spec.pve?.reduction;
  if (!r) return 1;
  let m = 1;
  if (attackType === "physical" && r.physicalPct) m *= 1 - r.physicalPct / 100;
  if (attackType === "magic" && r.magicPct) m *= 1 - r.magicPct / 100;
  const size = attackSkillTargetSize(skill);
  if (size === 1 && r.singlePct) m *= 1 - r.singlePct / 100;
  if (size === 5 && r.fivePct) m *= 1 - r.fivePct / 100;
  if (r.allPct) m *= 1 - r.allPct / 100;
  return Math.max(0, m);
}

/** 공격 한 타의 PvE 배수 (감쇄 × 광폭화 × 보스 대상 피해량 증가). PvE 유닛이 없으면 1 */
export function pveHitMult(attacker: UnitState, defender: UnitState, skill: CompiledSkillSpec | null | undefined): number {
  if (!attacker.spec.pve && !defender.spec.pve) return 1;
  let m = siegeReductionMult(defender, skill?.attackType ?? attacker.spec.attackType, skill);
  const bz = sumStat(attacker, "pve_berserk_pct");
  if (bz > 0) m *= 1 + bz / 100;
  if (defender.spec.pve?.isBoss) {
    const boss = sumStat(attacker, "boss_dmg_up_pct");
    if (boss > 0) m *= 1 + boss / 100;
  }
  return m;
}

/** 지속 피해 틱 배수 (감쇄 중 물리/마법/모든 피해만 + 광폭화). 공격기 대상 수는 없음 */
export function pveDotMult(caster: UnitState, target: UnitState, attackType: SimAttackType | undefined): number {
  if (!caster.spec.pve && !target.spec.pve) return 1;
  let m = siegeReductionMult(target, attackType, null);
  const bz = sumStat(caster, "pve_berserk_pct");
  if (bz > 0) m *= 1 + bz / 100;
  if (target.spec.pve?.isBoss) {
    const boss = sumStat(caster, "boss_dmg_up_pct");
    if (boss > 0) m *= 1 + boss / 100;
  }
  return m;
}

/** 치명타 강화 (혹한의 기운·숨결, 제이브 반격): 확정 치명 여부와 더할 치명타 피해 % */
export function pveCritBoost(attacker: UnitState, skill: CompiledSkillSpec | null | undefined, isCounter: boolean): { forceCrit: boolean; critDmgAdd: number } {
  const g = attacker.spec.pve?.gimmick;
  if (g === "jave_counter_crit" && isCounter) return { forceCrit: true, critDmgAdd: 500 };
  if (g === "spike_frost" && skill && (skill.slot === "skill1" || skill.slot === "skill2")) {
    const has = (stat: string) => attacker.fifoMods.some((m) => m.stat === stat);
    return { forceCrit: has("pve_frost_aura"), critDmgAdd: has("pve_frost_breath") ? 500 : 0 };
  }
  return { forceCrit: false, critDmgAdd: 0 };
}

/** PvE HP 하한 (생명력): 없으면 0. 생명력 전환·교환처럼 HP 를 직접 정하는 효과도 이 밑으로는 못 내림 */
export function pveFloorHp(u: UnitState): number {
  const r = u.spec.pve?.hpFloorRatio;
  return r ? Math.max(1, Math.ceil(u.maxHp * r)) : 0;
}
