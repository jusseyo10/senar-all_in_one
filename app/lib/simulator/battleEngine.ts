import { Battle, type BattleParams } from "./battle/battle";
import { BattleResult } from "./simTypes";
export { canCastSkill } from "./battle/unitState";
export { Battle } from "./battle/battle";
export type { AllyManualSkillOption, BattleParams, BattleStepKind, BattleStepResult, ManualSkillOption, ManualStepStatus } from "./battle/battle";

/** 전투 하나를 끝까지 돌림 (Battle.step 을 끝까지 부르는 껍데기, 예전과 같은 결과) */
export function runNvsNBattle(params: BattleParams): BattleResult {
  return new Battle(params).runToEnd();
}
