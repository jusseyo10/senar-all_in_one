import type { GuideTeamConfig } from "../guideCatalog";
import type { AccessoryItem, GearSetItem, PetItem } from "../growth";
import type { SeededRng } from "./prng";

export type SimSide = "ally" | "enemy";
export type SimFormationKey = "protection" | "balance" | "basic" | "attack";
export type SimAttackType = "physical" | "magic";

export interface SimHeroFormData {
  id: string;
  hero_id: string;
  form: string;
  image_path: string | null;
  base_stats_json: string;
  transcendence_json: string;
  potentials_json: string;
}

export interface SimHeroSkillData {
  id: string;
  form_id: string;
  hero_id: string;
  sort_order?: number;
  slot: string; // basic | skill1 | skill2 | passive | awakening
  kind: string; // 기본 공격 | 액티브 | 패시브 | 각성 스킬
  name: string;
  cooldown_seconds: number | null;
  awakening_gauge_cost: number | null;
  icon_path: string | null;
  components_json?: string;
  raw_excerpt?: string;
  micro_ops_json?: string;
  micro_ops_dirty?: number;
  micro_ops_comment?: string;
}

export interface SimHeroData {
  id: string;
  name: string;
  role: string;
  rarity_code: number;
  rarity_label: string;
  faction: string;
  weapon_type: number | null;
  attack_type: string;
  image_path: string | null;
  forms: SimHeroFormData[];
  skills: SimHeroSkillData[];
}

export interface SimEffectEntry {
  name: string;
  category: string;
  detail_template: string;
  aliases_json: string;
  ops_json?: string;
  ops_dirty?: number;
  /** 효과 사전 sub-op (EffectSubOpsRecord JSON, lib/simulator/effectSubOps.ts) */
  sub_ops_json?: string | null;
}

export interface SimCatalog {
  heroes: SimHeroData[];
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
  effects?: SimEffectEntry[];
  /** 발동 시점 검토 값 (portal_meta op_timing_v1 + seed). 키·값은 opTiming.ts */
  opTiming?: Record<string, string>;
  /** 해제 가능 여부 편집 값 (portal_meta dispel_rule_v1 + seed). dispelRules.ts */
  dispelRules?: Record<string, string>;
}

export interface SimTuningConfig {
  /** Real-time cooldown seconds elapsed per normal basic attack turn (화면: 선언 1.0초 + 피해 1.0초, 2026-12-08) */
  dtBasicSec: number;
  /** 반격·엄호·협공·반응 공격·패시브 타격 = 평타 시간과 같음 (사용자 2026-12-08) */
  dtCounterSec: number;
  /** Real-time cooldown seconds elapsed when a skill turn is skipped (no usable skill) */
  dtSkipSec: number;
  /** 상태이상으로 행동 불가해 평타 차례를 건너뜀 (화면 1.0초와 같음, 2026-12-08) */
  dtCcSkipSec: number;
  /** Real-time cooldown seconds elapsed per skill1 cast */
  dtSkill1Sec: number;
  /** Real-time cooldown seconds elapsed per skill2 / default skill cast */
  dtSkillSec: number;
  /** Real-time cooldown seconds elapsed per awakening skill cast */
  dtAwakeningSec: number;
  /** Newly-cast skill's own post-hit animation tail cooldown tick (default 0) */
  dtSkillSelfTailSec?: number;
  /** Real-time cooldown seconds elapsed on PvE wave clear transition (default 0) */
  dtWaveClearSec?: number;
  /** Real-time cooldown seconds elapsed per DoT damage or HoT heal tick */
  dtDotHotSec: number;
  /** Real-time cooldown seconds elapsed per survival trigger (revive/indomitable/immortality) */
  dtSurvivalSec: number;
  /** Default awakening gauge gained after casting a skill */
  skillGaugeGain: number;
  /** Default awakening gauge gained after a hero's own basic turn */
  basicGaugeGain: number;
  /** Timeout limit in seconds (default 210s = 3m30s) */
  timeoutSec: number;
  /** Maximum safety turn guard */
  maxTurns: number;
  /** Heal skill AI trigger/castability HP ratio threshold (default 0.75) */
  healThresholdRatio: number;
  /** Same formation slot startup priority */
  sameSlotOrder: "first_turn_team" | "attacker_team";
}

export const DEFAULT_SIM_TUNING: SimTuningConfig = {
  dtBasicSec: 1.55,
  dtCounterSec: 1.55,
  dtSkipSec: 0.76,
  dtCcSkipSec: 1.0,
  dtSkill1Sec: 4.1,
  dtSkillSec: 4.88,
  dtAwakeningSec: 6.0,
  dtSkillSelfTailSec: 0.91,
  dtWaveClearSec: 0.0,
  dtDotHotSec: 0.4,
  dtSurvivalSec: 1.5,
  skillGaugeGain: 45,
  basicGaugeGain: 15,
  timeoutSec: 210,
  maxTurns: 300,
  healThresholdRatio: 0.70,
  sameSlotOrder: "first_turn_team",
};

export interface TeamSetup {
  side: SimSide;
  teamConfig: GuideTeamConfig;
  maxTeamSize: 1 | 2 | 3 | 4 | 5;
  controlMode: "reservation_then_ai" | "full_ai";
}

export type CastPrecondition =
  | "none"
  | "awakening_gauge_full"
  | "ally_hp_lte_75"
  | "ally_has_removable_debuff"
  | "ally_revivable";

export type TargetSelectorKind =
  | "self"
  | "single_enemy"
  | "single_enemy_back_priority"
  | "single_enemy_front_priority"
  /** '단일 적군 (강자 주시)'·'(전뢰의 표식 우선)': 자신이 표식을 건 적 우선 */
  | "single_enemy_marked"
  | "single_enemy_highest_atk"
  | "single_enemy_lowest_atk"
  | "single_enemy_highest_max_hp"
  | "single_enemy_lowest_max_hp"
  | "single_enemy_highest_def"
  | "single_enemy_lowest_def"
  | "single_enemy_highest_hp"
  | "single_enemy_lowest_hp"
  | "enemies_n"
  | "enemies_n_back_priority"
  | "enemies_n_front_priority"
  | "enemies_n_most_buffs"
  | "enemies_n_highest_atk"
  | "enemies_n_lowest_atk"
  | "enemies_n_highest_def"
  | "enemies_n_lowest_def"
  | "enemies_n_highest_hp"
  | "enemies_n_lowest_hp"
  | "enemies_n_highest_max_hp"
  | "enemies_n_lowest_max_hp"
  | "enemies_front_row"
  | "enemies_back_row"
  | "all_enemies"
  | "all_allies"
  | "ally_lowest_hp"
  | "ally_highest_hp"
  | "ally_highest_atk"
  | "ally_lowest_atk"
  | "ally_highest_def"
  | "ally_lowest_def"
  | "ally_highest_max_hp"
  | "ally_lowest_max_hp"
  | "allies_front"
  | "allies_back"
  | "dead_allies";

export interface CompiledModifierTemplate {
  key: string;
  label: string;
  kind: "buff" | "debuff" | "cc" | "dot" | "hot" | "shield" | "special";
  stat: string; // e.g., all_atk_pct, def_pct, dr_pct, dmg_up_pct, phys_vuln_pct, burn, flame, poison, bleed, stun, freeze, sleep, fear, aura, paralysis, continuous_heal, heal_block, buff_block, camouflage, shield, effect_hit_pct, effect_resist_pct, crit_rate_pct, crit_dmg_pct, weak_rate_pct, block_rate_pct, heal_down_pct, def_ignore_pct, nullify, immunity, blessing, link
  value: number;
  turns: number;
  hits?: number;
  baseChance: number; // e.g. 100, 60
  undispellable?: boolean;
  maxStacks?: number;
  dotBasis?: "atk_pct" | "caster_max_hp_pct" | "target_max_hp_pct" | "target_current_hp_pct";
  dotAttackType?: SimAttackType;
  timing?: "before_damage" | "per_hit" | "after_damage";
  lineIndex?: number;
  minTargetHpPct?: number;
  perDispelledBuff?: boolean;
  /** 해제한 디버프 1개당 1개씩 (관우·하연 지속 회복). 해제가 없으면 안 걸림 */
  perDispelledDebuff?: boolean;
  requireAllyRole?: { role: string; minCount: number };
  /** '방어형, 지원형 영웅이 각각 1명 이상' 같은 여러 형 조건 (모두 만족해야 함) */
  requireAllyRoles?: Array<{ role: string; minCount: number }>;
  /** '대상이 [X] 상태일 경우 / N중첩 이상일 경우' — 대상마다 판정 */
  requireTargetStatus?: { name: string; minStacks?: number };
  crystalHits?: number;
  crystalFixedDmg?: number;
  crystalCdIncSec?: number;
  auraFixedAtkPct?: number;
  /** 지속 = '[피격 N회]' (감쇄 등): 턴 대신 직접 피격마다 1 줄고 0 이면 사라짐 */
  countHits?: number;
}

export interface CompiledSkillSpec {
  /** '~경우 아래 효과 부여' 피해 (라드그리드): 조건 발동이지만 피해를 실제로 받은 적에게 적중 판정을 준다 (발동 판정 X) */
  hitOnDamage?: boolean;
  skillId: string;
  heroId: string;
  slot: "basic" | "skill1" | "skill2" | "passive" | "awakening";
  kind: string;
  name: string;
  iconPath: string | null;
  cooldownSec: number;
  awakeningCost: number;
  targetKind: TargetSelectorKind;
  targetCount: number;
  attackType: SimAttackType;
  hits: number;
  atkCoeffPerHit: number; // e.g. 1.55 / 3
  defCoeffPerHit: number;
  targetDefCoeffPerHit?: number;
  casterMaxHpCoeffPerHit: number;
  targetMaxHpCoeffPerHit: number;
  targetMaxHpAtkCap: number;
  ignoreDefensePct: number;
  isPenetrate: boolean;
  isGuaranteedCrit: boolean;
  isGuaranteedWeak: boolean;
  isExecution: boolean;
  isAwakeningPassive?: boolean;
  executionSpec?: {
    hpPct: number;
    atkCapPct: number;
    expandToTargetRow?: boolean;
  };
  chainOnKill?: {
    powerScale: number;
    targetSkillName?: string;
    maxChains: number;
  };
  /**
   * 연속 발동으로 나간 스킬 사본에만: 원래 스킬 1회 시전의 연속 발동 카운터 (사용자 2026-12-06).
   * 연속 발동이 또 처치하면 같은 카운터를 나눠 써서 원문 '최대 N회'에 닿으면 멈춤 (예전엔 연속 발동이 연속 발동을 무조건 막음)
   */
  chainBudget?: { remaining: number; root: NonNullable<CompiledSkillSpec["chainOnKill"]>; rootSkillId: string; rootCooldownSec: number; rootSlot: string };
  resetCdOnKill?: boolean;
  /**
   * 주 대상과 같은 열 적군 피해(Mac2, 파이 염룡의 연주·스파이크 혹한의 일격). 주 피해 macro 가 끝난 뒤 따로 실행.
   * '해당 피해로 처치 시'(쿨 초기화)는 주 피해만 셈 (사용자 2026-12-06)
   */
  /** 조건부 추가 피해 op 를 이 macro 것만 쓰기 (주 피해 = 첫 피해 op 의 macro, 같은 열 피해 = 그 macro) */
  mainMacroId?: string;
  rowSplash?: {
    macroGroupId: string;
    hits: number;
    atkCoeff: number;
    casterMaxHpCoeff: number;
    targetMaxHpCoeff: number;
    targetMaxHpAtkCap: number;
    piercing: boolean;
  };
  fixedDamagePerHit?: number;
  hpRatioDmgUpMaxPct?: number;
  /** 대상이 잃은 생명력에 비례해 최대 N%만큼 피해량 증가 (곱연산, 잃은 HP%와 maxPct 중 작은 값 적용) */
  missingHpDmgUpMaxPct?: number;
  /** '대상이 보유하고 있는 디버프(버프) 1개당 N%만큼 피해량 증가 [최대 K개]' — 피해 배율 (세인). 패시브에 있으면 모든 공격 */
  dmgUpPerTargetStatus?: { kind: "debuff" | "buff"; pct: number; cap: number };
  /** '피해 대상이 1명 줄어들 때마다 N%만큼 피해량 증가' (소이·차해인·오공) */
  dmgUpPerFewerTargetPct?: number;
  /** '해당 스킬의 직접 피해로 적군 처치 시 [이 스킬] 쿨타임 감소 N초' (차해인) */
  killCdReduceSec?: number;
  /** 현재 생명력 비례 피해량 증가의 대상 상태 조건 (이브 각성기 '[물리 취약] 보유 시') */
  hpRatioReqStatus?: { name: string; minStacks?: number };
  /** 대상 상태 조건 방어 무시 전환 (팔라누스 '[표식] 2중첩 이상일 경우 방어 무시 피해로 전환') */
  condIgnoreDef?: { name: string; minStacks?: number; pct: number };
  /** 조건 대상에게 준 피해량의 N% 만큼 모든 아군 회복 (팔라누스) */
  damageHealAllies?: { pct: number; req?: { name: string; minStacks?: number } };
  /** 쿨타임 증가의 조건·확률 (스쿨드 '[마법 취약] 상태일 경우 … [60% 확률]') */
  increaseEnemyCdReq?: { name?: string; minStacks?: number; chance: number };
  hpConversion?: {
    targetPct: number;
    targetOverride?: TargetSelectorKind;
    targetCount?: number;
    requireTargetStat?: string;
    requireAllyRoleAtStart?: { role: string; minCount: number };
    consumeCounter?: {
      key: string;
      count: number;
      groupKey: string;
      stat: string;
      unitValue: number;
      labelPrefix: string;
    };
  };
  isImmediateHeal: boolean;
  healBasis?: "caster_atk" | "caster_def" | "caster_max_hp" | "target_max_hp";
  healCoeff?: number;
  reviveHpRatio?: number;
  reviveMaxCount?: number;
  reviveWithAuthority?: boolean;
  reviveWithImmortalityTurns?: number;
  /** 불사 부활 대상 형 (클레미스 각성기: 공격·마법). 없으면 전부 */
  reviveImmortalRoles?: string[];
  /** 살아난 아군에게만 거는 행동 제어 면역 턴 (클레미스 각성기) */
  reviveCcImmuneTurns?: number;
  reviveOnKill?: {
    hpRatio: number;
    count: number;
    immortalityTurns?: number;
    nullifyHits?: number;
    requireAllyRoleAtStart?: { role: string; minCount: number };
  };
  /** 각성 패시브가 켜진 동안 자기 턴마다 줄어드는 각성 게이지 (아리스 '[각성 게이지 감소] : 25') */
  awakeningPassiveDecay?: number;
  /** 해당 스킬로 적군 처치 시 자신에게 보호막 (크리스 '해당 스킬로 적군 처치 시 물리 공격력의 135%만큼 보호막 [3턴 지속]') */
  shieldOnKill?: { basis: "caster_atk" | "caster_max_hp" | "caster_def"; coeff: number; turns: number };
  /** op custom '폭탄 폭파' (콜트): 적중 대상의 폭탄 즉시 폭파 */
  /** 이 스킬 op 들의 효과 상세 칸 (효과 이름 → 수치, op payload.detail 모음) */
  effectDetails?: Record<string, import("./effectDetail").EffectDetail>;
  /** DB 스킬 효과 제목 목록 (중복 제거, 순서 유지 — 컷인 부제목 표시용) */
  effectTitles?: string[];
  detonateBombs?: boolean;
  /** op custom '즉사 턴 감소' (아킬라): 적중 대상 즉사 남은 턴 1 감소, 0 이면 사망 */
  reduceInstantDeathTurns?: boolean;
  shieldBasis?: "caster_atk" | "caster_max_hp" | "caster_def";
  shieldCoeff?: number;
  shieldTurns?: number;
  dispelEnemyBuffCount: number;
  dispelAllyDebuffCount: number;
  reduceEnemyBuffTurns: number;
  dispelBeforeDamage?: boolean;
  extendEnemyDebuffTurns?: number;
  /** 아군 턴제 버프 증가 N턴 (하연 봉월문 '모든 아군 턴제 버프 증가 2턴', 본래 턴 초과 불가) */
  extendAllyBuffTurns?: number;
  /** 적 각성 게이지 감소 N (이브 기본 공격·루디 각성기) / 강탈 N (이브 창생의 시간: 뺀 만큼 자신 게이지 증가) */
  awakeningDrain?: { amount: number; steal: boolean };
  reduceAllyCdSec: number;
  /** 쿨타임 감소 대상이 '자신'뿐 (델론즈 변신 기본 공격 '자신 - 스킬 쿨타임 감소 19초') */
  reduceCdSelfOnly?: boolean;
  /** '[사냥술]을 4개 우선 소모하여 대상 최대 생명력 20%의 추가 피해 (공격력의 1,000% 제한)' (스니퍼·에스파다) */
  stackConsumeBonus?: {
    effect: string;
    need: number;
    targetMaxHpPct: number;
    capAtkPct: number;
    /** 카르마 '[인고]를 4개 소모하여 각 공격마다 마법 공격력의 39%, 방어력의 45% 관통 추가 피해' */
    atkPct?: number;
    defPct?: number;
    everyHit?: boolean;
  };
  /** '출혈 폭발 120% 피해 [최대 3개]' (비담): 출혈 개수·남은 턴 비례, 소모. 공식은 추정 */
  bleedExplode?: { pct: number; max: number };
  /** 자신 + 다른 아군 (나타·라이언 '자신, 공격력이 가장 높은 아군', 리 '자신, 아군 후열 2명') */
  reduceCdExtra?: { kind: "highest_atk" | "back_row"; count: number };
  increaseEnemyCdSec: number;
  opLineIndexMap?: Record<string, number>;
  castPrecondition: CastPrecondition;
  appliedModifiers: Array<{
    side: "self" | "ally" | "enemy";
    targetOverride?: TargetSelectorKind;
    targetCount?: number;
    /** '주 스킬 대상과 동일 열 적군' 머리줄 아래 효과: 주 대상과 같은 열(주 대상 포함, 사용자 2026-12-08) */
    rowOfMain?: boolean;
    /** '아군(마법형)' 처럼 머리줄에 형이 적힌 칸: 그 형 아군만 (자신 제외 = excludeSelf) */
    targetRoles?: string[];
    excludeSelf?: boolean;
    mod: CompiledModifierTemplate;
  }>;
  rawExcerpt: string;
  microOps?: EditableMicroOp[];
}

export interface CompiledSurvivalSpec {
  /** shieldUndispellable: 권능 보호막 [해제 불가] (권능 반지 설명) */
  authority?: { shieldAtkRatio: number; shieldTurns: number; hits?: number; shieldUndispellable?: boolean };
  revive?: { hpRatio: number; awGaugeGain?: number; nullifyHits?: number; camouflageTurns?: number };
  immortality?: { turns: number; fromRingOnly?: boolean };
  /** 장신구 반지가 패시브를 덮어씀 (사용자 2026-12-08): 덮어쓴 종류의 '자신 부활/불사 시'·'권능 발동 시' 감시 묶음은 발동 X */
  ringOverride?: { authority?: boolean; revive?: boolean; immortality?: boolean };
  indomitable?: { hits: number; healAtkCoeff?: number; selfHealTurns?: number; /** 적군 사망 시 불굴 피격 횟수 증가 (탄지로 상세 1회, 2초월 2회) */ gainOnEnemyDeath?: number };
  nullifyHits?: number;
  nullifyRequireAllyRole?: { role: string; minCount: number };
  blessingRatio?: number; // e.g. 0.25 max damage per hit
  /** 편성 조건이 붙은 축복 (여포 '공격형 3명 이상 있을 경우, 축복 [상시]'): 개전 시 형 수가 맞으면 적용 */
  blessingConditional?: { ratio: number; requireAllyRole: { role: string; minCount: number } };
  startingShieldRatio?: { basis: "max_hp" | "atk" | "def"; coeff: number; turns: number };
  startingCamouflageTurns?: number;
  /** 고통 감내 [상시] (기유·트루드): 한 행동 피해 합이 최대 생명력 thresholdPct% 이상이면 spreadPct% 를 turns 턴에 나눠 받음 (상세 원문) */
  painEndurance?: { thresholdPct: number; spreadPct: number; turns: number };
  startingAllImmunityTurns?: number;
  startingAllImmunityUndispellable?: boolean;
}

/** 스킬 교체 (델론즈 변신·쥬피 저격 자세·오공): 버프 동안 기본 공격·스킬이 바뀌어 유지 */
export interface SkillTransformSpec {
  /** 버프 이름 (이 이름의 효과가 있는 동안 교체 유지) */
  buffName: string;
  /** 이 스킬을 쓰면 교체 시작 */
  sourceSkillId: string;
  /** 지속 턴 (null = [상시], 사망 시 해제) */
  turns: number | null;
  basic?: CompiledSkillSpec;
  replace: Partial<Record<"skill1" | "skill2", CompiledSkillSpec>>;
  /** 상세 '행동 제어에 대해 면역' */
  ccImmune: boolean;
}

export interface FocusMarkSpec {
  name: string;
  /** 표식 대상에게 거는 상시 디버프 (부가효과 상세: '치명타 확률과 약점 공격 확률이 50% 감소') */
  stats: Array<{ stat: string; value: number; label: string }>;
  requireAllyRole?: { role: string; minCount: number };
  /** 상세에 '우선하여 공격' → 이 영웅의 모든 단일 적군 공격이 표식 대상을 우선 */
  preferAll: boolean;
}

export interface CompiledUnitSpec {
  unitId: string; // `${side}_${slot}`
  side: SimSide;
  heroId: string;
  name: string;
  imagePath: string | null;
  role: string;
  form: string;
  transcendence: number;
  /** 6성 스킬 강화 효과 적용 여부 (각성은 항상 true) */
  skillEnhanced?: boolean;
  slot: 1 | 2 | 3 | 4 | 5;
  row: "front" | "back";
  attackType: SimAttackType;
  /** Unfloored Stage-1 core stats */
  s1Atk: number;
  s1Def: number;
  s1Hp: number;
  /** Uncapped percentage rates (can exceed 100 internally!) */
  baseSpeed: number;
  critRate: number;
  critDamage: number;
  weakRate: number;
  weakDmgUp: number;
  blockRate: number;
  effectHit: number;
  effectResist: number;
  effectApplyUp: number;
  damageReduction: number;
  damageAmp: number;
  shred: number;
  resilience: number;
  regeneration: number;
  defIgnorePct: number;
  incomingHealPct: number;
  /** Survival abilities (ring vs passive already merged max) */
  survival: CompiledSurvivalSpec;
  /** Compiled basic / skill1 / skill2 / passive / awakening */
  basicSkill: CompiledSkillSpec;
  counterSkill?: CompiledSkillSpec;
  /** 반격 보유(특수 공격, 원문 '반격 [N% 확률]'): 반격 확률 증가는 보유자만 발동 (사용자 2026-12-06). 엄호=guard, 협공=coopSkill 로 이미 보유자만 */
  hasCounter?: boolean;
  /** 협공: 아군이 기본 공격 시 coopRate% (+ coop_rate_pct 버프) 확률로 같은 대상에게 이 스킬 */
  coopSkill?: CompiledSkillSpec;
  coopRate?: number;
  activeSkills: CompiledSkillSpec[];
  awakeningSkill: CompiledSkillSpec | null;
  passiveSkill?: CompiledSkillSpec | null;
  passiveRawText: string;
  passivePermanentMods: CompiledModifierTemplate[];
  /** 감시표(CAM) 항목: 트리거로 발동하는 op 묶음 (opWatch.ts) */
  watchGroups?: CompiledWatchGroup[];
  /** 포털에서 고른 권능·부활·불사·불굴 후속 시점 */
  survivalTiming?: Partial<Record<SurvivalKind, OpTiming>>;
  /** 포털에서 고른 횟수 발동(자신 N회 적중당할 시 등) 시점. 키 = countTimingKey */
  countTiming?: Record<string, OpTiming>;
  passiveTeamAuras: Array<{
    target:
      | "all_allies"
      | "all_enemies"
      | "allies_front"
      | "allies_back"
      | "enemies_atk_mag"
      | "enemies_def_sup_uni"
      /** 전투 시작 시 공격력이 가장 높은 아군 topCount 명 (헤브니아·데이지 상시) */
      | "allies_highest_atk";
    mod: CompiledModifierTemplate;
    topCount?: number;
    /** 머리줄 '아군(자신, 방어형, 지원형)': 이 형 아군만 (+ includeSelf 면 자신도) */
    allyRoles?: string[];
    includeSelf?: boolean;
  }>;
  hasRoleSupportBonus: boolean; // 하연 등 동일 역할 +1 지원
  /** '자신의 기본 공격 1회 발동 시 모든 피해 무효화 [피격 N회] 증가 (최대 M회)' (윤건): 선언 순간 끼어들기로 더함 */
  nullifyOnDeclare?: { basic: number; skill: number; max: number; requireAllyRole?: { role: string; minCount: number } };
  /** 패시브 '공격력이 가장 높은 적군 - X [상시]' (카일 강자 주시·칼 헤론 전뢰의 표식): 개전 디버프 때 공격력 최고 적 1명에 고정 */
  focusMark?: FocusMarkSpec;
  /** 스킬 교체 (변신·저격 자세) */
  transforms?: SkillTransformSpec[];
  /** PvE 적군 칸 (보스·면역·HP 하한·감쇄·광폭화·기믹) */
  pve?: PveUnitFlags;
  /** 패시브 '방호 [상시]' 대상 배정 (원문 머리줄: 아군 후열(만능형) / 아군 후열 2명 + 대상이 만능형일 경우) */
  guard?: GuardSpec;
  /** Ring effects like 불사/권능/부활/건강/생명/기합/방어/철벽 etc. */
  ringEffects: {
    mainBaseName: string;
    mainGrade: number;
    refBaseName: string;
    refGrade: number;
  };
}

/** PvE(공성전) 적군 칸 (PVE_SIEGE_SPEC.md, 2026-12-09). PVP 유닛은 없음 = 동작 그대로 */
export interface PveUnitFlags {
  /** 몇 라운드 적군인지 (1~3) */
  round: number;
  /** 보스 몬스터 취급 ('보스 대상 피해량 증가' 적용) */
  isBoss?: boolean;
  /** 행동 제어(CC) 면역 */
  ccImmune?: boolean;
  /** 처형 면역 */
  executeImmune?: boolean;
  /** HP 하한: 최대 생명력의 이 비율 밑으로 안 내려감 (받은 피해 숫자·점수는 전부 집계) */
  hpFloorRatio?: number;
  /** 공성전 감쇄 (받는 피해 감소 %, 서로 곱함) */
  reduction?: { physicalPct?: number; magicPct?: number; singlePct?: number; fivePct?: number; allPct?: number };
  /** '30턴 후 광폭화 [상시]': 30턴 +50% / 40턴 +100% / 50턴 +150% / 55턴 +200% / 60턴 +500% 주는 피해량 증가 */
  berserk?: boolean;
  /**
   * 엔진 칸으로 처리하는 요일 기믹 (나머지 기믹은 패시브 op·감시표):
   * jave_counter_crit = 제이브 반격 피해 치명타 피해 +500%,
   * frost_giver = 토 3R 챈슬러 '분쇄' 시 공격력 최고 아군에게 혹한의 기운·숨결 [5턴],
   * spike_frost = 스파이크 액티브 스킬: 혹한의 기운 보유 시 치확 100%, 혹한의 숨결 보유 시 치피 +500%
   */
  gimmick?: "jave_counter_crit" | "frost_giver" | "spike_frost";
}

/** PvE 결과 (BattleResult.pveResult): 공성전 점수 = 아군이 준 누적 피해 (초과 피해 포함, HP 하한에 막힌 피해 포함) */
export interface PveResult {
  mode: "siege";
  label?: string;
  /** 도달한 라운드 (1~3) */
  roundReached: number;
  /** 모든 라운드 적군을 전멸시켰는가 (공성전 3R 은 HP 하한이라 보통 false) */
  allCleared: boolean;
  /** 아군 총 피해 (= 점수) */
  totalDamage: number;
  rounds: Array<{ round: number; startTurn: number; cleared: boolean; clearedTurn?: number; damage: number; byHero: Array<{ unitId: string; name: string; damage: number }> }>;
  byHero: Array<{ unitId: string; name: string; damage: number }>;
  /** 마지막 라운드 적군 상태 */
  finalEnemies: Array<{ unitId: string; name: string; hp: number; maxHp: number; damageTaken: number }>;
}

/** PvE 전투 설정 (Battle params.pve). enemyTeam = 1라운드, waves = 그 뒤 라운드 적군 */
export interface PveBattleConfig {
  mode: "siege";
  label?: string;
  /** 전체 라운드 통산 턴 상한 (공성전 70) */
  maxTurns: number;
  /** 2라운드부터의 적군 팀 (순서대로) */
  waves: CompiledTeamSpec[];
}

export interface CompiledTeamSpec {
  side: SimSide;
  formation: SimFormationKey;
  formationLabel: string;
  petName: string;
  petSkillLevel: 0 | 1 | 2 | 3;
  petCheerMods: CompiledModifierTemplate[];
  petEnemyMods: CompiledModifierTemplate[];
  reservedSkillIds: string[]; // ordered skillIds
  /** PvE 라운드별(1R=1, 2R=2, 3R=3) 예약 스킬 목록 — 라운드 전이 시 이전 라운드 잔여 예약을 버리고 새 라운드 0번부터 실행 */
  reservedSkillIdsByRound?: Record<number, string[]>;
  /** PvE 공략 순서 모드: 'random_and_log' 이면 예약/공략 스킬이 쿨타임 등으로 불가할 때 로그에 [공략 스킬 불가]를 남기고 랜덤 스킬로 대체(순서 유지) */
  reservationFallbackMode?: "wait" | "random_and_log";
  controlMode: "reservation_then_ai" | "full_ai";
  units: CompiledUnitSpec[];
  totalSpeed: number;
  roleCounts: Record<string, number>;
  /** 해제 가능 여부 편집 값 (효과 이름 → dispellable/undispellable) */
  dispelRules?: Record<string, string>;
  effectOpsByName?: Record<string, EffectMicroOp[]>;
  /** PvE: 적군 진형 버프 무시 (진형 표시 배지도 안 붙임) */
  ignoreFormationBonus?: boolean;
  /** PvE 3라운드: 스킬 우선순위 (스킬 이름 순서). 있으면 무작위 대신 쓸 수 있는 첫 스킬 */
  skillPriority?: string[];
  /** PvE: 이 팀이 몇 라운드인지 */
  pveRound?: number;
  /** 효과 사전 (name·detail_template·sub_ops_json, sub-op 있는 효과만) */
  effectDict?: Array<{ name: string; detail_template?: string | null; sub_ops_json?: string | null }>;
}

/** Timed / Stackable / DoT / HoT modifier sitting inside UnitState.fifoMods */
export interface FifoModifier {
  uid: string;
  sourceUnitId: string;
  key: string;
  label: string;
  kind: "buff" | "debuff" | "cc" | "dot" | "hot" | "shield" | "special";
  stat: string;
  value: number;
  turnsRemaining: number;
  initialTurns?: number;
  stacks: number;
  maxStacks: number;
  undispellable: boolean;
  dotBasis?: "atk_pct" | "caster_max_hp_pct" | "target_max_hp_pct" | "target_current_hp_pct";
  dotAttackType?: SimAttackType;
  dotDmgMult?: number;
  crystalFixedDmg?: number;
  crystalCdIncSec?: number;
  auraFixedAtkPct?: number;
  /** 스택형 지속(사용자 2026-12-08): 남은 횟수와 기준. hit = 자신이 피격될 때마다 −1(감쇄 [피격 N회]), strike = 자신이 타격할 때 소모(혼란은 value 를 씀) */
  countLeft?: number;
  countBasis?: "hit" | "strike";
}

/** Permanent passive/aura modifier */
export interface PermanentModifier {
  key: string;
  groupKey: string;
  label: string;
  kind: "buff" | "debuff";
  stat: string;
  value: number;
}

export interface UnitState {
  spec: CompiledUnitSpec;
  maxHp: number;
  hp: number;
  shield: number;
  shieldMax: number;
  alive: boolean;
  deathCount: number;
  /** Cooldown remaining in seconds per skillId */
  cooldowns: Record<string, number>;
  awakeningGauge: number;
  awakeningUsed: boolean;
  awakeningPassiveActive?: boolean;
  /** Transformed state (e.g. 델론즈 강림) */
  transformed: boolean;
  /** 교체 중인 버프 이름과 원래 기본 공격·스킬 */
  transformBuff?: string;
  transformBase?: { basic: CompiledSkillSpec; actives: CompiledSkillSpec[] };
  /** Survival states remaining */
  authorityAvailable: boolean;
  reviveAvailable: boolean;
  immortalityTurnsRemaining: number;
  indomitableHitsRemaining: number;
  initialIndomitableHits?: number;
  nullifyHitsRemaining: number;
  allDamageImmuneTurns: number;
  /** FIFO queues */
  permanentMods: PermanentModifier[];
  fifoMods: FifoModifier[];
  /** Passive trigger & cumulative counters */
  basicCount: number;
  skillCount: number;
  hitTakenCount: number;
  allySkillSeenCount: number;
  enemySkillSeenCount: number;
  customCounters: Record<string, number>;
  ccCleansePassiveAvailable: boolean;
  thresholdPassiveUsed: boolean;
  /** Stats for analytics */
  totalDamageDealt: number;
  totalHealingDone: number;
  totalDamageTaken: number;
  kills: number;
}

export interface DamageBreakdown {
  attackerUnitId?: string;
  attackerName: string;
  defenderUnitId?: string;
  defenderName: string;
  atk: number;
  def: number;
  defIgnorePct: number;
  atkCoeff: number;
  hpCoeff: number;
  defMult?: number;
  critDamage?: number;
  resilience?: number;
  cbMult?: number;
  weakMult?: number;
  missMult?: number;
  blockMult?: number;
  condMult?: number;
  hitMult?: number;
  totalMult?: number;
  dmgUpMult: number;
  vulnMult: number;
  ampMult: number;
  drMult: number;
  hitTag: "CRIT" | "WEAK" | "CRIT+WEAK" | "WEAK+BLOCK" | "BLOCK" | "MISS" | "MISS+BLOCK" | "NORMAL";
  isPenetrate: boolean;
  rawDamage: number;
  /** 같은 타격에 합친 추가 고정 피해 (rawDamage 밖, 방어·치명·감소·축복 없음) */
  fixedBonusDamage?: number;
  linkSharedDamage?: number;
  shieldAbsorbed: number;
  /** 실제로 깎인 HP (초과분 제외). 흡혈 등 회복 계산용 */
  finalHpLoss: number;
  /** 받은 피해 = 보호막 흡수 + HP 피해, 남은 HP 를 넘는 초과분 포함 (사용자 2026-12-09). 표시·합계·통계·PVE 점수 기준 */
  receivedDamage: number;
  survivalTriggered?: string;
}

export interface UnitMiniSnapshot {
  unitId: string;
  side: SimSide;
  slot: number;
  row: "front" | "back";
  name: string;
  imagePath: string | null;
  transcendence?: number;
  roleType?: string;
  alive: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  shieldMax: number;
  awakeningGauge: number;
  awakeningMax: number;
  liveStats?: {
    atk: number;
    def: number;
    maxHp: number;
    speed: number;
    critRate: number;
    critDamage: number;
    weakRate: number;
    blockRate: number;
    effectHit: number;
    effectResist: number;
    damageReduction: number;
    damageAmp: number;
    resilience: number;
    defIgnorePct: number;
  };
  indomitableHits: number;
  nullifyHits: number;
  authorityAvailable: boolean;
  reviveAvailable: boolean;
  immortalityTurns: number;
  permanentBadges?: Array<{
    label: string;
    valueText?: string;
    kind: "buff" | "debuff";
  }>;
  fieldBadges?: Array<{
    label: string;
    valueText?: string;
    kind: "buff" | "debuff";
  }>;
  fifoBadges: Array<{
    label: string;
    /** 건 영웅 unitId */
    sourceUnitId?: string;
    valueText?: string;
    kind: FifoModifier["kind"];
    turns: number;
    stacks: number;
    /** 버프 해제·디버프 해제로 안 지워짐 (16절 규칙·[해제 불가]·중첩 버프·피해 면역·무효화) */
    undispellable?: boolean;
    /** 중첩형 (최대 중첩 2 이상) */
    stackable?: boolean;
    /** 턴 감소(턴제 버프 감소 등)도 안 받음 */
    turnReduceImmune?: boolean;
    /**
     * 지속 유형 (사용자 2026-12-08): turn = 턴제(turns 가 남은 턴) / stack = 스택형(countLeft 가 남은 횟수,
     * countBasis hit = 피격될 때마다 −1, strike = 자신이 타격할 때 타격 수만큼 −1) / permanent = 상시(턴 99 이상)
     */
    duration?: "turn" | "stack" | "permanent";
    countLeft?: number;
    countBasis?: "hit" | "strike";
  }>;
  cooldowns: Array<{
    skillName: string;
    slot?: "skill1" | "skill2" | "awakening";
    iconPath?: string | null;
    remainingSec: number;
    isAwakening?: boolean;
    awakeningReady?: boolean;
    awakeningUsed?: boolean;
  }>;
}

export interface BattleEffectNote {
  kind: "superiority" | "survival" | "dispel" | "buff" | "debuff" | "blocked" | "heal" | "cd";
  text: string;
}

export interface QueueOpTraceItem {
  label: string;
  source: "stage0" | "declare" | "interrupt" | "enqueue";
  /** 행동 정산 칸 (1 생존 후속 · 2 사망·상태 반응 · 3 HP N% 이하·권능 후속 · 4 연속 발동·처치 시) */
  tier?: number;
  /** 끼어든 추가 행동의 자기 적재(내부 큐): 그 안에 든 항목 */
  scope?: QueueOpTraceItem[];
}

export interface BattleEventLog {
  stepIdx: number;
  /** 추가 행동(엄호·반격·협공·연속 발동·조건 발동·막기 반응) 안쪽 깊이. 없으면 자기 차례 본 행동 */
  depth?: number;
  /** kind "counter" 줄의 실제 종류: 엄호·협공이면 그 이름 (없으면 반격). 엔진은 셋 다 '추가 기본 공격'(counter)으로 실행 */
  extraKind?: "엄호" | "협공";
  turn: number;
  elapsedSec: number;
  queuePhase?: "init" | "start" | "combat" | "post" | "end";
  queueSource?: "stage0" | "declare" | "interrupt" | "enqueue";
  queueTrace?: {
    currentOp?: QueueOpTraceItem;
    remainingOps: QueueOpTraceItem[];
    addedInterrupts?: string[];
    addedEnqueues?: string[];
  };
  kind:
    | "init"
    | "turn_start"
    | "phase_enter"
    | "declare"
    | "pre_passive"
    | "skill"
    | "basic"
    | "cc_skip"
    | "dot"
    | "hot"
    | "survival"
    | "death"
    | "expire_proc"
    | "turn_tick"
    | "chain"
    | "counter"
    | "passive_proc"
    | "reserve_cancel"
    | "end";
  actorUnitId?: string;
  actorSide?: SimSide;
  actorName?: string;
  title: string;
  detail: string;
  breakdowns?: DamageBreakdown[];
  effectNotes?: BattleEffectNote[];
  /** 정식 스킬 메타데이터 (DB 효과 제목 및 컷인 대상 여부) */
  skillMeta?: {
    skillName: string;
    skillSlot: "skill1" | "skill2" | "awakening" | "passive";
    effectTitles: string[];
    isCutInSkill: boolean;
  };
  /** 현재 생존 유닛들의 기본 공격(평타) 턴 대기열 순서 (index 0 = 다음 평타 head, 끝 = tail) */
  basicTurnQueue?: string[];
  /** PvE(공성전) 실시간 누적 점수 (1R/2R은 처치 HP 상한, 3R은 하한 무시 전체 피해 누적) */
  pveScore?: number;
  snapshot: UnitMiniSnapshot[];
}

export interface BattleResult {
  seed: number;
  winner: SimSide | "draw";
  reason: "wipeout" | "timeout";
  firstSkillSide: SimSide;
  totalTurns: number;
  elapsedSec: number;
  logs: BattleEventLog[];
  finalSnapshots: UnitMiniSnapshot[];
  unitStats: Array<{
    unitId: string;
    side: SimSide;
    name: string;
    imagePath: string | null;
    alive: boolean;
    hpRatio: number;
    damageDealt: number;
    healingDone: number;
    damageTaken: number;
    kills: number;
  }>;
  /** PvE(공성전)일 때만: 라운드별·영웅별 누적 피해 (점수) */
  pveResult?: PveResult;
}

export interface MonteCarloSummary {
  runs: number;
  allyWins: number;
  enemyWins: number;
  draws: number;
  timeouts: number;
  allyWinRate: number;
  firstTurnCount: number;
  firstTurnWinRate: number;
  secondTurnWinRate: number;
  avgTurns: number;
  avgDurationSec: number;
  winSampleSeed: number | null;
  lossSampleSeed: number | null;
  heroMetrics: Array<{
    unitId: string;
    side: SimSide;
    name: string;
    imagePath: string | null;
    avgDamage: number;
    avgHealing: number;
    survivalRate: number;
    avgKills: number;
  }>;
  /** PvE(공성전 등) 다회 측정 요약: 최고/최저/평균 점수, 평균 처치, 평균 도달 라운드 */
  pveSummary?: {
    avgScore: number;
    maxScore: number;
    minScore: number;
    maxScoreSeed: number | null;
    minScoreSeed: number | null;
    avgKills: number;
    avgRoundReached: number;
    allClearRate: number;
  };
}

export type MicroOpKind =
  | "damage"
  | "conditional_bonus_damage"
  | "execute"
  | "buff_dispel"
  | "debuff_dispel"
  | "turn_reduce"
  | "turn_extend"
  | "cd_shift"
  | "hp_conversion"
  | "hp_swap"
  | "heal"
  | "shield"
  | "revive"
  | "status_cc"
  | "status_dot"
  | "stat_mod"
  | "survival"
  | "resource_stack"
  | "awakening_gauge"
  | "skill_transform"
  | "passive_trigger"
  | "custom";

export type MicroOpTargetSide = "enemy" | "ally" | "self";

export type MicroOpTargetSelector =
  | "all"
  | "single"
  | "n_random"
  /** 후열 우선 N명 (선란·브란즈&브란셀·룩·챈슬러) */
  | "back_priority"
  /** 전열 우선 N명 (란드그리드·카구라·시노부) */
  | "front_priority"
  | "front_row"
  | "back_row"
  | "highest_atk"
  | "lowest_atk"
  | "highest_def"
  | "lowest_def"
  | "highest_hp"
  | "lowest_hp"
  | "highest_max_hp"
  | "lowest_max_hp"
  | "most_buffs"
  | "most_debuffs"
  | "dead_ally"
  | "attacker"
  | "self";

export type MicroOpTriggerType =
  | "immediate"
  | "always"
  | "on_battle_start"
  | "on_hit"
  | "on_crit"
  | "on_kill"
  | "on_attack_count"
  | "on_basic_count"
  | "on_skill_count"
  | "on_hit_received_count"
  | "on_hp_below"
  | "on_stack_reached"
  | "on_death"
  | "condition";

export type MicroOpTranscendenceTag = "base" | "upgrade" | "t2_add" | "t6_add" | "t12_add" | "t_variant";

export type MicroOpScalingBasis =
  | "phys_atk"
  | "magic_atk"
  | "atk"
  | "def"
  | "target_def"
  | "caster_max_hp"
  | "target_max_hp"
  | "target_cur_hp"
  | "damage_ratio"
  | "fixed";

export interface MicroOpDamageScaling {
  basis: MicroOpScalingBasis;
  coeffPct: number;
  atkCapPct?: number;
}

export interface MicroOpPayload {
  // damage payload
  damageKind?: "physical" | "magic" | "fixed";
  scalings?: MicroOpDamageScaling[];
  hits?: number;
  ignoreDefensePct?: number;
  piercing?: boolean;
  critRateBonusPct?: number;
  critDmgBonusPct?: number;
  /** '대상의 현재 생명력에 비례해 최대 N%만큼 피해량 증가' (피해 op): 타격마다 피해 × (1 + N% × 대상 현재 HP 비율) */
  hpRatioUpMaxPct?: number;
  /** 대상이 잃은 생명력에 비례해 최대 N%만큼 피해량 증가 */
  missingHpUpMaxPct?: number;
  /** 피해 대상이 1명 줄어들 때마다 N% 피해량 증가 (여포, C 4단계) */
  perFewerTargetPct?: number;
  /** 위 증가의 대상 상태 조건 ('대상이 [물리 취약] 보유 시', 이브 각성기) */
  hpRatioUpReq?: string;
  /** 모아서 터지는 고유 중첩(운명의 실·마력 고치) 터질 때 무효화 횟수 (없으면 원문 부가효과 상세) */
  burstNullify?: number;
  /** 터질 때 자신 디버프 해제 개수 (스쿨드 6초월) */
  burstDispel?: number;
  /** 불굴: 적군 사망 시 피격 횟수 증가 (상세 1회, 탄지로 2초월 2회) */
  gainOnEnemyDeath?: number;
  /** 스킬 변환(skill_transform): 변신(델론즈 각성기 '변신 중' 스킬) / 분신(손오공 '기본 공격(분신)'·'환.X') / 변환(쥬피 '[저격 자세]에서 [연사]로') */
  transformMode?: "변신" | "분신" | "변환";
  /** 바뀌어 들어오는 기본 공격·스킬 이름 (분해 때 같은 형태 스킬에서 찾음) */
  transformTo?: string[];
  /** 변환 동안 행동 제어 면역 (델론즈 변신) */
  ccImmune?: boolean;
  weakRateBonusPct?: number;
  ignoreMiss?: boolean;
  execute?: boolean;
  perHitOps?: EditableMicroOp[];
  /** durationType "count" 효과(피격 N회)가 다 차면 그 대상에게 실행할 op (예: 수정 결정 폭발 피해·쿨타임 증가) */
  onExpireOps?: EditableMicroOp[];
  /** 부활 방식: 불굴·불사 상태로 부활 (생명력 % 부활이면 비움) */
  reviveState?: "불굴" | "불사";
  /** 처형 상한: 대상 현재 생명력이 시전자 공격력의 N% 를 넘으면 처형 안 됨 */
  executeAtkCapPct?: number;
  // effect / stat / cc / dot / survival / resource_stack payload
  effectName?: string;
  value?: number;
  valueUnit?: "%" | "flat" | "stack" | "turn" | "sec" | "count";
  durationType?: "turn" | "count" | "always" | "instant";
  durationValue?: number;
  /** 해제 불가 (편집기 체크). 값이 있으면 원문 [해제 불가] 보다 우선, 16절 편집값보다는 뒤 */
  unremovable?: boolean;
  /** [N회 부여]: 같은 효과를 N개 따로 건다. 값이 있으면 원문 정규식보다 우선 */
  applyTimes?: number;
  /** 편집기 표시용(원문 줄 글). 엔진은 읽지 않음 */
  srcLine?: string;
  maxStacks?: number;
  stacksPerApply?: number;
  stackRefreshMode?: "refresh_all" | "per_instance";
  requireTargetStatus?: string;
  /** requireTargetStatus 의 최소 중첩 (팔라누스 '[표식] 2중첩 이상일 경우') */
  requireTargetMinStacks?: number;
  /** 초월 '쿨타임 감소 : 스킬 쿨타임 N초' = 이 스킬 쿨타임이 N초 (C 5단계 마무리, 0062) */
  setCooldownSec?: number;
  /** 무한의 탑·시련의 탑에서만 (벨리카) → 전투 시뮬레이터(PVP)는 건너뜀 */
  pveOnly?: boolean;
  /** 아군 쿨타임 감소가 자신도 포함 ('자신, 공격력이 가장 높은 아군'·'자신, 아군 후열 2명') */
  includeSelf?: boolean;
  /** 중첩 소모 추가 피해: 소모할 고유 효과·개수 (스니퍼 사냥술·에스파다 마력 정화·카르마 인고·프레이야 신성) */
  consumeEffect?: string;
  consumeCount?: number;
  /** 추가 피해가 각 공격마다 (카르마 인고) */
  everyHit?: boolean;
  /** 출혈 폭발 최대 개수 (비담) */
  maxCount?: number;
  /** '대상이 보유한 디버프(버프) 1개당 N% 피해량 증가 [최대 K개]' (세인) */
  perTargetStatusKind?: "debuff" | "buff";
  perTargetStatusPct?: number;
  perTargetStatusCap?: number;
  /** 각성 패시브 각성 게이지 감소 (턴마다) */
  awakeningPassiveDecay?: number;
  /** '대상의 공격력이 자신의 공격력보다 낮을 경우' (미스트 즉사). 엔진은 아직 이 조건을 보지 않음(원문 경로와 같음) */
  atkBelowCaster?: boolean;
  /** '각 공격마다' 거는 효과 (타격마다 판정) */
  perHit?: boolean;
  /** '~시 아래 효과 부여' 머리줄 밑 효과 (별개 enqueue 묶음) */
  belowEffect?: boolean;
  /** 표식 대상 고정 (카일 강자 주시·칼 헤론 전뢰의 표식): 공격력이 가장 높은 적 1명, 전투 동안 고정 */
  /** '해제한 버프 개수만큼'(buff)·'해제한 디버프 1개당'(debuff): 해제한 수만큼 반복 부여 */
  perDispelled?: "buff" | "debuff";
  focusMark?: boolean;
  /** 표식 대상에게 거는 상시 디버프 */
  focusStats?: Array<{ stat: string; value: number; label: string }>;
  /** 이 영웅의 모든 단일 적군 공격이 표식 대상을 우선 (카일) */
  preferAll?: boolean;
  /** 시전 조건 (관우 '아군에게 해제 가능한 디버프가 있어야 사용 가능') */
  castPrecondition?: "ally_has_removable_debuff";
  // heal / shield / revive / dispel / shift payload
  basis?: MicroOpScalingBasis;
  amount?: number;
}

export interface MicroOpVariant {
  minTranscendence: 0 | 2 | 6 | 12;
  name: string;
  target: string;
  chancePct: number;
  condition: string;
  coeffOrValue: string;
  targetSide?: MicroOpTargetSide;
  targetSelector?: MicroOpTargetSelector;
  targetCount?: number;
  targetFilter?: string;
  triggerType?: MicroOpTriggerType;
  triggerCount?: number;
  triggerParam?: string;
  maxPerBattle?: number;
  payload?: MicroOpPayload;
}

export interface MacroStartCondition {
  type: "none" | "ally_role_min";
  role?: "공격형" | "마법형" | "방어형" | "지원형" | "만능형";
  minCount?: number;
  /** 여러 형이 각각 minCount 명 이상 (팔라누스 '방어형, 지원형 영웅이 각각 1명 이상', 0061) */
  roles?: Array<"공격형" | "마법형" | "방어형" | "지원형" | "만능형">;
}

export interface EditableMicroOp {
  id: string;
  macroGroupId?: string;
  macroCondition?: MacroStartCondition;
  queueType: "Pre" | "Interrupt" | "Enqueue";
  opKind: MicroOpKind;
  transcendenceTag?: MicroOpTranscendenceTag;
  name: string;
  target: string;
  chancePct: number;
  condition: string;
  coeffOrValue: string;
  targetSide?: MicroOpTargetSide;
  targetSelector?: MicroOpTargetSelector;
  targetCount?: number;
  targetFilter?: string;
  triggerType?: MicroOpTriggerType;
  triggerCount?: number;
  triggerParam?: string;
  maxPerBattle?: number;
  maxPerRound?: number;
  /** '턴당 N회 발동': 턴 = 스킬 턴·기본 공격 턴 하나하나 (자기 턴이 아니어도) */
  maxPerTurn?: number;
  payload?: MicroOpPayload;
  variants?: MicroOpVariant[];
  /**
   * 스킬 강화 전 값 (스킬 강화 '효과 상승·확률 상승·턴 상승' 이 바꾼 칸의 원래 값).
   * 스킬 강화 OFF 면 엔진이 이 값으로 되돌려 쓴다. 강화로 바뀐 칸이 없으면 비어 있음 (C 1.5단계, 2026-12-06)
   */
  upgradeBase?: Partial<Pick<EditableMicroOp, "name" | "target" | "targetSide" | "targetSelector" | "targetCount" | "chancePct" | "maxPerBattle" | "payload">>;
}

export interface HeroSkillMicroOpsOverride {
  skillId: string;
  heroId: string;
  heroName: string;
  formId: string;
  slot: string;
  skillName: string;
  dirty: boolean;
  comment?: string;
  updatedAt: string;
  ops: EditableMicroOp[];
}

export type EffectTriggerEvent =
  | "passive_stat"
  | "on_apply"
  | "on_turn_start"
  | "on_hit_received"
  | "on_expire_by_turn"
  | "on_lethal_damage"
  | "on_stack_reached"
  | "on_action_trigger";

export interface EffectMicroOp {
  id: string;
  triggerEvent: EffectTriggerEvent;
  queueType: "Pre" | "Interrupt" | "Enqueue";
  opKind: MicroOpKind;
  name: string;
  target: string;
  chancePct: number;
  condition: string;
  coeffOrValue: string;
}

/** 감시표가 기다리는 사건 (opWatch.ts) */
export type WatchTriggerCode =
  | "on_authority"
  | "on_block_count"
  | "on_revive"
  | "on_immortal"
  | "on_indomitable"
  | "on_enemy_death"
  | "on_ally_death"
  | "on_any_death"
  | "on_self_cc"
  | "on_dispel"
  | "ally_skill_count"
  | "ally_hit_received_count"
  /** '[귀면] 6중첩 보유 시' (선란): 자신의 고유 효과 중첩이 N 에 닿는 순간 */
  | "on_stack_reached"
  // 패시브 자기 사건 (op 공용 실행기)
  | "self_attack_count"
  | "self_basic_count"
  | "self_skill_count"
  | "self_hit_received_count"
  | "self_hp_below"
  | "self_death"
  | "self_battle_start";

/** 트리거 하나에 묶인 op 들 (같은 스킬·같은 조건 머리줄) */
export interface CompiledWatchGroup {
  id: string;
  /** 원래 스킬 op 들의 효과 상세 칸 (효과 이름 → 수치) */
  details?: Record<string, import("./effectDetail").EffectDetail>;
  heroName: string;
  skillName: string;
  /** 화면·로그용 조건 글 (예: "권능 발동 시") */
  label: string;
  trigger: WatchTriggerCode;
  /** 사건 N회마다 발동 */
  need: number;
  maxPerBattle?: number;
  maxPerRound?: number;
  /** 턴(스킬 턴·기본 공격 턴 하나하나, 남의 턴 포함)당 발동 상한. '막기 성공 시' 기본 1 (사용자 규칙 2026-12-07) */
  maxPerTurn?: number;
  queueType: "Interrupt" | "Enqueue";
  /** 포털에서 고른 발동 시점 (없으면 queueType 기본 동작) */
  timing?: OpTiming;
  macroCondition?: MacroStartCondition;
  /** 적에게 거는 피해·상태이상은 합성 스킬로 기존 스킬 파이프라인에서 실행 */
  skill?: CompiledSkillSpec;
  /** 자신·아군에게 바로 적용하는 op */
  directOps: EditableMicroOp[];
  /** 스킬 원문 (영웅 고유 효과의 부가효과 상세내용을 읽음) */
  raw?: string;
  /** 원문이 'N중첩' (돼오 7첩 반상·기유 피해량 증가 등): '1회 발동 시' 라도 공격이 끝난 뒤 쌓임 (사용자 테스트 2026-12-05) */
  stackType?: boolean;
  /** self_basic_count 의 '혹은 스킬 M회' */
  altSkillNeed?: number;
  /** self_hp_below: 생명력 N% 이하가 되는 순간 */
  hpPct?: number;
  /** 스킬 호출 (바엘 검은 밤의 탄식 등): 그 스킬 전체를 별개 행동으로 (쿨타임·각성 게이지 영향 없음) */
  callSkill?: CompiledSkillSpec;
  callSkillName?: string;
  /** on_stack_reached: 지켜보는 고유 효과 이름 */
  stackName?: string;
  /** '[변신] 상태에서 …': 자신이 그 상태일 때만 발동 (횟수는 계속 셈) */
  selfStatus?: string;
  /** on_revive 묶음이 불사 발동에도 반응 (아일린 '자신 부활 시 [청천벽력·진] 발동') */
  alsoOnImmortal?: boolean;
  /** 원문 '부활 시 X'(자신 없음) = 진짜 부활 때만, 불사·불굴로 살아날 땐 X (선란 우위) */
  reviveOnly?: boolean;
  /** 각성 패시브 스킬의 op: 각성 패시브가 켜져 있을 때만 (아리스 위태로운 공존) */
  requireAwakeningPassive?: boolean;
}

/** 방호 대상 배정 규칙 (사용자 설명 2026-12-05): 진형 번호 앞 방호자부터, 이미 방호받는 대상 제외, 최대 2명 */
export interface GuardSpec {
  row: "front" | "back" | "any";
  /** 머리줄의 (만능형) 같은 형 필터: 먼저 거름 */
  role?: string;
  /** '* 대상이 만능형일 경우 아래 효과 부여': 고른 뒤 그 형만 방호 */
  condRole?: string;
  count: number;
  /** 'N명' 머리줄 = 무작위, 형 필터 머리줄 = 진형 번호 순 */
  random: boolean;
}

/**
 * 발동 시점 값 (설명·라벨·변환은 opTiming.ts). 타입만 여기 둬서 simTypes 가 opTiming 을 가져오지 않게 함
 */
export type OpTiming = "instant" | "after_macro" | "settle_1" | "settle_react" | "settle_hp" | "settle_chain" | "enqueue";
export type SurvivalKind = "authority" | "revive" | "immortality" | "indomitable";

/* 영웅 후크·감시표가 쓰는 전투 실행 함수 묶음 (heroHooks.ts·opWatch.ts 공용, 예전엔 heroHooks.ts 에 있었음) */
/** 효과 사전 하위 부여(grant) 공통 실행 옵션 (사용자 2026-12-06 '본체 규칙 + 하위 부여') */
export interface EffectGrantOpts {
  sourceUnitId: string;
  /** 시전자 스킬 상세 칸(op payload.detail): 상세 수치가 사전 기본값보다 우선 */
  detail?: import("./effectDetail").EffectDetail | null;
  /** 확률 판정: status = 효과 적중·저항 반영(항상 굴림), raw = 확률 그대로(100% 면 굴리지 않음) */
  roll?: "status" | "raw";
  /** 피해 무효화: max = 남은 횟수와 큰 쪽, add = 더함 */
  nullify?: "max" | "add";
  /** 칸 덮어쓰기 (op 칸·초월 값이 사전·상세보다 우선): 부여 key → 값 */
  override?: Record<string, { value?: number; turns?: number }>;
  /** 붙일 버프·디버프 key·이름 (같은 효과 갱신 규칙이 key 로 묶임) */
  keyOf?: (grantKey: string, stat: string) => string;
  labelOf?: (grantLabel: string) => string;
  /** 부여한 버프·디버프를 해제 불가로 (악성 채무 변환 중첩) */
  undispellable?: boolean;
  /** 실행할 부여 목록을 직접 줌 (표식 발동: 보유자 몫만 골라서). 없으면 사전의 holder 부여 전체 */
  grants?: import("./effectSubOps").EffectSubOp[];
}

export interface HookRuntime {
  /** 상태이상 부여: 시전자 효과 적중 vs 대상 효과 저항으로 굴린 뒤 붙임 (시전자 사망 시 장비·펫·진형 스탯) */
  applyStatusMod: (src: UnitState, target: UnitState, tpl: CompiledModifierTemplate) => boolean;
  /** 효과 사전 하위 부여 실행 (holder 대상). 반환 = 로그용 글 목록, 사전에 부여가 없으면 null */
  applyEffectGrants: (effect: string, holder: UnitState, opts: EffectGrantOpts) => string[] | null;
  units: UnitState[];
  rng: SeededRng;
  turn: number;
  elapsedSec: number;
  addFifoMod: (
    target: UnitState,
    sourceUnitId: string,
    tpl: CompiledModifierTemplate
  ) => boolean;
  addPermMod: (target: UnitState, mod: PermanentModifier) => void;
  applyHeal: (caster: UnitState, target: UnitState, amount: number, label: string) => number;
  applyShield: (
    target: UnitState,
    amount: number,
    turns: number,
    sourceUnitId: string,
    label: string
  ) => void;
  applyDirectFixedDamage: (
    attacker: UnitState,
    defender: UnitState,
    amount: number,
    label: string,
    isPenetrate?: boolean
  ) => number;
  reduceCooldowns: (target: UnitState, sec: number) => void;
  increaseCooldowns: (target: UnitState, sec: number) => void;
  gainAwakening: (target: UnitState, amount: number, label?: string) => void;
  cleanseCC: (target: UnitState, maxCount?: number) => number;
  triggerFreeSkill: (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reason: "chain" | "counter" | "passive" | "reaction",
    label: string,
    powerScale?: number,
    /** 이 적 한 명에게만 (막기 성공 시 공격자 등) */
    forcedTarget?: UnitState
  ) => void;
  enqueueInterrupt: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  enqueuePostAction: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  /** 행동 정산 묶음에 넣기 (①생존 후속 ②사망·상태 반응 ③HP N% 이하·권능 후속 ④연속 발동·처치 시), 지금 행동이 끝난 직후 큐 맨 앞 */
  pushActionIrq: (tier: 1 | 2 | 3 | 4, fn: () => void, ownerUnitId?: string, label?: string) => void;
  pushLog: (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState
  ) => void;
  addEffectNote?: (kind: BattleEffectNote["kind"], text: string) => void;
}

