// 전투 엔진 (D 3단계): 스킬 op 처리기 표.
// 스킬 하나를 실행 단계(microSpecs)로 만들 때 이 표를 위에서부터 차례로 부른다. 순서 = 실행 단계 기본 순서(바꾸면 결과가 달라짐).
// 새 op 종류 추가 = 처리기 함수 하나 + 이 표에 한 줄 (+ DB op 와 짝지을 규칙이 필요하면 SKILL_OP_CLAIM 에 한 줄).
import type { CompiledSkillSpec } from "../simTypes";
import type { SkillOpRun, MicroSpec } from "./skillOpRun";
import {
  opRevive,
  opHeal,
  opShield,
  opAllyDebuffDispel,
  opAllyCdReduce,
  opBeforeDamageMods,
  opEnemyDebuffExtend,
  opAllyBuffExtend,
  opAwakeningDrain,
  opHpConversion,
  opAfterDamageMods,
  opFallbackCast,
} from "./skillOpSupport";
import { opDamage, opRowSplashDamage } from "./skillOpDamage";
import {
  opEnemyBuffDispelBefore,
  opEnemyBuffDispelAfter,
  opEnemyStatusUtil,
  opBleedExplode,
} from "./skillOpEnemy";

export const SKILL_OP_HANDLERS: ReadonlyArray<{ key: string; build: (r: SkillOpRun) => void }> = [
  { key: "revive", build: opRevive }, // -부활 (죽은 아군 부활)
  { key: "heal", build: opHeal }, // -회복
  { key: "shield", build: opShield }, // -보호막
  { key: "debuff_dispel", build: opAllyDebuffDispel }, // -디버프 해제 (아군)
  { key: "cd_reduce", build: opAllyCdReduce }, // -쿨타임 감소 (아군)
  { key: "before_mods", build: opBeforeDamageMods }, // 피해 전 효과 (before_damage)
  { key: "turn_extend_enemy", build: opEnemyDebuffExtend }, // -턴제 디버프 증가 (적)
  { key: "turn_extend_ally", build: opAllyBuffExtend }, // -턴제 버프 증가 (아군)
  { key: "awakening_drain", build: opAwakeningDrain }, // -각성 게이지 감소·강탈
  { key: "hp_conversion", build: opHpConversion }, // -생명력 전환
  { key: "buff_dispel_before", build: opEnemyBuffDispelBefore }, // -버프 해제 (피해 전, 기본)
  { key: "damage", build: opDamage }, // -데미지 (주 피해)
  { key: "buff_dispel_after", build: opEnemyBuffDispelAfter }, // -버프 해제 (피해 후, dispelBeforeDamage=false)
  { key: "row_splash", build: opRowSplashDamage }, // -데미지 (주 대상과 같은 열, Mac2)
  { key: "enemy_util", build: opEnemyStatusUtil }, // -쿨타임 증가 / 폭탄 폭파 / 즉사 턴 감소 / 버프 해제(피해 없는 스킬)
  { key: "bleed_explode", build: opBleedExplode }, // -출혈 폭발
  { key: "after_mods", build: opAfterDamageMods }, // 피해 후 효과 (그 밖의 timing)
  { key: "fallback", build: opFallbackCast }, // -발동 (만들 op 가 하나도 없을 때)
];

type DbMicroOp = NonNullable<CompiledSkillSpec["microOps"]>[number];

/**
 * DB op 종류(opKind) → 그 op 가 가져갈 실행 단계(microSpec) 고르는 규칙.
 * 여기 없는 종류(버프·디버프 등)는 이름(modLabel)으로 짝짓는다 (claimSpecMatches 참고).
 */
export const SKILL_OP_CLAIM: Readonly<Record<string, (ms: MicroSpec) => boolean>> = {
  damage: (ms) => ms.suffix === "-데미지",
  buff_dispel: (ms) => ms.suffix === "-버프 해제",
  turn_reduce: (ms) => ms.suffix === "-버프 해제",
  turn_extend: (ms) => ms.tag === "turn_extend",
  revive: (ms) => ms.suffix === "-부활",
  heal: (ms) => ms.suffix === "-회복",
  shield: (ms) => ms.suffix === "-보호막",
  debuff_dispel: (ms) => ms.suffix === "-디버프 해제",
  hp_conversion: (ms) => ms.suffix === "-생명력 전환",
  cd_shift: (ms) => ms.suffix === "-쿨타임 감소" || ms.suffix === "-쿨타임 증가",
};

/** DB op 하나가 실행 단계 ms 를 가져갈 수 있나: 종류 규칙 또는 효과 이름 일치 */
export function claimSpecMatches(op: DbMicroOp, ms: MicroSpec): boolean {
  const byKind = SKILL_OP_CLAIM[op.opKind];
  if (byKind && byKind(ms)) return true;
  const cleanName = op.name.replace(/^-/, "").trim();
  return Boolean(ms.modLabel && (ms.modLabel === cleanName || ms.suffix === op.name || ms.suffix === `-${cleanName}`));
}
