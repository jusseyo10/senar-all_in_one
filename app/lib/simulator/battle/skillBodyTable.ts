// 전투 엔진 (D 3단계): 스킬 본문 처리기 표.
// 끼어든 행동(연속 발동·반격·엄호·협공·조건 발동·막기 반응)과 큐 없이 바로 실행하는 스킬은 executeSkillBody 로 실행되고,
// 그 안에서 이 표를 위에서부터 차례로 부른다. 순서 = 실행 순서(바꾸면 결과가 달라짐).
// 앞(beginSkillBody: 행동 시간·시전·대상)과 뒤(finishSkillBody 로그·settleSkillBody 정산)는 skillBodyRun.ts.
// 새 처리 추가 = 처리기 함수 하나 + 이 표에 한 줄.
import type { SkillBodyRun } from "./skillBodyRun";
import {
  stepRevive,
  stepHeal,
  stepShield,
  stepAllyDispelCd,
  stepEnemyUtilNoDamage,
  stepBeforeMods,
  stepHpConversion,
  stepAfterMods,
} from "./skillBodySteps";
import { stepDamage } from "./skillBodyDamage";

export const SKILL_BODY_STEPS: ReadonlyArray<{ key: string; run: (r: SkillBodyRun) => void }> = [
  { key: "revive", run: stepRevive }, // 1. 부활 (죽은 아군)
  { key: "heal", run: stepHeal }, // 2. 즉시 회복
  { key: "shield", run: stepShield }, // 3. 보호막
  { key: "ally_dispel_cd", run: stepAllyDispelCd }, // 4. 아군 디버프 해제·쿨타임 감소
  { key: "enemy_util_no_damage", run: stepEnemyUtilNoDamage }, // 4-B. 피해 없는 스킬의 적 버프 해제·턴 감소·쿨타임 증가
  { key: "before_mods", run: stepBeforeMods }, // 4-C. 피해 전 효과 (before_damage)
  { key: "hp_conversion", run: stepHpConversion }, // 4-D. 생명력 전환
  { key: "damage", run: stepDamage }, // 5. 적 타격 + 타격 뒤 해제·처형·처치
  { key: "after_mods", run: stepAfterMods }, // 6. 피해 후·자신·아군 효과
];
