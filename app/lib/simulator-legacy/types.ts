export type FormationKey = "protection" | "balance" | "basic" | "attack";

export interface FormationBonus {
  key: FormationKey;
  label: string;
  frontSlots: number;
  backSlots: number;
  backAtkPct: number;
  frontDefPct: number;
}

export const FORMATION_TABLE: Record<FormationKey, FormationBonus> = {
  protection: {
    key: "protection",
    label: "보호 진형",
    frontSlots: 4,
    backSlots: 1,
    backAtkPct: 42,
    frontDefPct: 10.5,
  },
  balance: {
    key: "balance",
    label: "밸런스 진형",
    frontSlots: 3,
    backSlots: 2,
    backAtkPct: 21,
    frontDefPct: 14,
  },
  basic: {
    key: "basic",
    label: "기본 진형",
    frontSlots: 2,
    backSlots: 3,
    backAtkPct: 14,
    frontDefPct: 21,
  },
  attack: {
    key: "attack",
    label: "공격 진형",
    frontSlots: 1,
    backSlots: 4,
    backAtkPct: 10.5,
    frontDefPct: 42,
  },
};

export type TeamSide = "ally" | "enemy";
export type AttackType = "physical" | "magic";

export interface BaseHeroStats {
  attackType: AttackType;
  baseAtk: number;
  baseDef: number;
  baseHp: number;
  speed: number;
  critRate: number;
  critDamage: number;
  weakRate?: number;
  blockRate?: number;
  damageReduction?: number;
  damageAmp?: number;
  shred?: number;
  resilience?: number;
  regeneration?: number;
}

export interface UnitGrowthConfig {
  trAtkPct?: number;
  trDefPct?: number;
  trHpPct?: number;
  trCritRate?: number;
  trWeakRate?: number;
  trBlockRate?: number;
  trDrPct?: number;
  potAtkFlat?: number;
  potDefFlat?: number;
  potHpFlat?: number;
  gearAtkPct?: number;
  gearDefPct?: number;
  gearHpPct?: number;
  gearAtkFlat?: number;
  gearDefFlat?: number;
  gearHpFlat?: number;
  gearCritRate?: number;
  gearCritDamage?: number;
  gearWeakRate?: number;
  gearBlockRate?: number;
  gearDrPct?: number;
  gearDefIgnorePct?: number;
  gearWeakDmgUpPct?: number;
  exAtkFlat?: number;
  exDefFlat?: number;
  exHpFlat?: number;
  exAtkPct?: number;
  exDamageAmpPct?: number;
  exShredPct?: number;
  exResiliencePct?: number;
  exRegenPct?: number;
  petAtkFlat?: number;
  petDefFlat?: number;
  petHpFlat?: number;
  petPotAtkPct?: number;
  petPotDefPct?: number;
  petPotHpPct?: number;
}

export interface UnitSurvivalConfig {
  blessingRatio?: number;        // e.g. 0.25 (25% max HP cap per hit)
  indomitableHits?: number;      // e.g. 8 (동영 불굴)
  indomitableHealAtkPct?: number;// e.g. 0.65 (동영 불굴 회복)
  authorityReady?: boolean;      // e.g. 하연/이브 권능
  reviveReady?: boolean;         // e.g. 시노부/파이/선란 부활
  reviveHpRatio?: number;        // e.g. 1.0 (100% HP)
  reviveAwakeningGauge?: number; // e.g. 180 (파이 부활)
  nullifyHits?: number;          // e.g. 3 (파이/태오/윤건 모든 피해 무효화)
}

export interface UnitConfig {
  id: string;
  name: string;
  side: TeamSide;
  slot: 1 | 2 | 3 | 4 | 5;
  row: "front" | "back";
  base: BaseHeroStats;
  growth: UnitGrowthConfig;
  survival?: UnitSurvivalConfig;
}

export type BuffSlotType = "permanent" | "turn" | "stack" | "pet_cheer" | "pet_passive";

export interface ActiveModifier {
  id: string;
  label: string;
  stat:
    | "all_atk_pct"
    | "phys_atk_pct"
    | "magic_atk_pct"
    | "def_pct"
    | "hp_pct"
    | "dmg_up_pct"
    | "phys_dmg_up_pct"
    | "magic_dmg_up_pct"
    | "phys_vuln_pct"
    | "magic_vuln_pct"
    | "def_ignore_pct"
    | "dr_pct"
    | "crit_dmg_pct"
    | "weak_dmg_up_pct"
    | "heal_down_pct"
    | "heal_block"
    | "buff_block"
    | "camouflage";
  slotType: BuffSlotType;
  value: number; // positive for buff, negative for debuff (e.g. -22 for atk down, -29 for def down)
  turns?: number;
  stacks?: number;
  groupKey?: string; // same permanent groupKey -> max-only
}

export interface UnitRuntimeState {
  config: UnitConfig;
  maxHp: number;
  currentHp: number;
  shield: number;
  alive: boolean;
  deathCounted: number;
  indomitableActive: boolean;
  indomitableRemaining: number;
  authorityReady: boolean;
  reviveReady: boolean;
  nullifyRemaining: number;
  awakeningGauge: number;
  modifiers: ActiveModifier[];
}

export interface CombatSnapshotStats {
  atk: number;
  def: number;
  maxHp: number;
  critDamage: number;
  damageReduction: number;
  damageAmp: number;
  resilience: number;
  shred: number;
  regeneration: number;
  defIgnorePct: number;
  dmgUpPct: number;
  physVulnPct: number;
  magicVulnPct: number;
  weakDmgUpPct: number;
  healDownPct: number;
  healBlocked: boolean;
  buffBlocked: boolean;
}

export interface AttackHitSpec {
  targetId: string;
  atkCoeff?: number;          // e.g. 0.58
  targetMaxHpCoeff?: number;  // e.g. 0.07
  hpDmgAtkCapCoeff?: number;  // e.g. 1.0 (100% of caster ATK)
  skillDefIgnorePct?: number; // e.g. 40
  condMult?: number;          // e.g. 1 + 0.50 * currentHpRatio
  useCurrentHpScaling?: number; // e.g. 0.50 -> computes 1 + 0.50 * (currentHp/maxHp) dynamically!
  isCrit?: boolean;
  isWeak?: boolean;
  isBlock?: boolean;
  isMiss?: boolean;
  isPenetrate?: boolean;
  isExecution?: boolean;      // bypasses Indomitable
  ignoreDefDown?: boolean;
  expectedDamage?: number;
  expectedTargetHpAfter?: number;
  expectedTargetShieldAfter?: number;
  expectedTargetDead?: boolean;
  expectedIndomitableTriggered?: boolean;
  expectedAuthorityTriggered?: boolean;
  expectedReviveTriggered?: boolean;
  tolerance?: number;
}

export type ReplayEvent =
  | {
      step: string;
      time?: string;
      type: "add_modifier";
      targetIds: string[];
      modifier: ActiveModifier;
    }
  | {
      step: string;
      time?: string;
      type: "remove_modifier";
      targetIds: string[];
      modifierId: string;
    }
  | {
      step: string;
      time?: string;
      type: "hp_convert";
      targetId: string;
      ratio: number; // e.g. 0.39
    }
  | {
      step: string;
      time?: string;
      type: "attack";
      casterId: string;
      skillName: string;
      actionKind?: "skill" | "basic" | "coop" | "counter" | "passive_chain" | "awakening";
      expectedTurn?: number;
      hits: AttackHitSpec[];
    }
  | {
      step: string;
      time?: string;
      type: "dot_tick";
      casterId: string;
      targetId: string;
      dotName: string;
      dotType: "atk_pct" | "target_max_hp_pct";
      coeff: number;
      attackType: AttackType;
      ignoreDefDown?: boolean;
      expectedDamage?: number;
      expectedTargetHpAfter?: number;
      expectedTargetDead?: boolean;
      tolerance?: number;
    }
  | {
      step: string;
      time?: string;
      type: "heal";
      casterId: string;
      targetIds: string[];
      label: string;
      basis: "caster_max_hp" | "caster_atk" | "flat";
      coeff: number;
      expectedHeal?: number;
      tolerance?: number;
    }
  | {
      step: string;
      time?: string;
      type: "shield";
      casterId: string;
      targetIds: string[];
      label: string;
      basis: "caster_max_hp" | "caster_atk" | "flat";
      coeff: number;
      expectedShield?: number;
      tolerance?: number;
    }
  | {
      step: string;
      time?: string;
      type: "hp_swap";
      sourceId: string;
      targetId: string;
      label: string;
    };

export interface ReplayFixture {
  id: string;
  title: string;
  allyFormation: FormationKey;
  enemyFormation: FormationKey;
  units: UnitConfig[];
  initialModifiers?: Array<{ targetIds: string[]; modifier: ActiveModifier }>;
  events: ReplayEvent[];
}

export interface ReplayCheckRow {
  step: string;
  time: string;
  eventLabel: string;
  targetName: string;
  metric: string;
  predicted: string | number | boolean;
  expected: string | number | boolean;
  diff: string;
  pass: boolean;
  hpAfter: string;
  shieldAfter: number;
}

export interface ReplayReport {
  fixtureId: string;
  title: string;
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  rows: ReplayCheckRow[];
  deathCounts: { ally: number; enemy: number };
}
