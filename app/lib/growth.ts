export interface TranscendenceEntry {
  step: number;
  stat_name: string;
  value: number;
  description?: string;
}

export interface PotentialRule {
  stage: number;
  unlock_transcendence: number;
  max_level: number;
}

export interface PotentialLevel {
  stat_key: "attack" | "defense" | "hp";
  level: number;
  stage: number;
  bonus_value: number;
}

export interface PotentialsData {
  stage_rules: PotentialRule[];
  levels: PotentialLevel[];
}

export function maxPotentialLevel(potentials: PotentialsData | undefined, transcendence: number): number {
  if (!potentials?.stage_rules?.length) return 0;
  return potentials.stage_rules
    .filter((r) => r.unlock_transcendence <= transcendence)
    .reduce((max, r) => Math.max(max, r.max_level), 0);
}

export function applyPercentAndFloor(baseValue: number, percent: number): number {
  return Math.floor(baseValue * (1 + percent / 100) + 1e-9);
}

/**
 * Exact (lv30p0, optional lv1p0) lookup keyed by Lv.30+5 `"atk,def,hp"` signature.
 * Verified against Namuwiki Lv.30+0 data and in-game Lv.1+0 / Lv.30+0..+4 screenshots.
 */
const GROWTH_PROFILE_TABLE: Record<
  string,
  { lv30p0: [number, number, number]; lv1p0?: [number, number, number] }
> = {
  // 전설/전설 스페셜/구세나
  "1500,571,3326": { lv30p0: [1080, 411, 2391], lv1p0: [239, 92, 535] }, // 공/마 6성 (오목/선란 등)
  "1712,668,3836": { lv30p0: [1232, 483, 2761], lv1p0: [275, 106, 615] }, // 공/마 각성 (바엘/파이 등)
  "1306,659,3693": { lv30p0: [936, 479, 2653], lv1p0: [211, 102, 594] }, // 만능 6성 (겔리두스 등)
  "1457,728,4565": { lv30p0: [1047, 523, 3210] }, // 만능 각성
  "727,892,4825": { lv30p0: [522, 657, 3470] }, // 방어 6성
  "1095,675,4458": { lv30p0: [785, 485, 3208] }, // 지원 6성
  "1253,774,5127": { lv30p0: [898, 559, 3692] }, // 지원 각성 (하연 등)
  // 희귀
  "1389,533,3174": { lv30p0: [1004, 378, 2279] }, // 희귀 공/마 6성
  "1238,616,3529": { lv30p0: [893, 446, 2539] }, // 희귀 만능 6성
  "1035,632,4248": { lv30p0: [745, 452, 3058] }, // 희귀 지원 6성
};

/**
 * Scale Lv.30 +5 base stats to arbitrary (level 1..30, enhancement 0..5).
 * Uses exact `growth_formula` when present, then `GROWTH_PROFILE_TABLE`,
 * otherwise falls back to standard linear growth ratio (`per_enh ≈ round(v * 0.05616)`).
 */
export function scaleBaseStatsForLevelAndEnh(
  baseStats: Record<string, any>,
  weaponType: number | null,
  level: number,
  enh: number
): Record<string, any> {
  const lv = Math.max(1, Math.min(30, Math.round(level || 30)));
  const eh = Math.max(0, Math.min(5, Math.round(enh ?? 5)));
  if (lv === 30 && eh === 5) return baseStats;
  const out: Record<string, any> = { ...baseStats };
  const atkField = weaponType === 102 ? "magic_attack" : "physical_attack";
  const gf = baseStats?.growth_formula as
    | Record<string, { lv1_p0: number; per_level: number; per_enh: number }>
    | undefined;
  const sig = `${Number(baseStats?.[atkField] ?? 0)},${Number(baseStats?.defense ?? 0)},${Number(
    baseStats?.hp ?? 0
  )}`;
  const prof = GROWTH_PROFILE_TABLE[sig];
  const keys = [atkField, "defense", "hp"] as const;
  keys.forEach((k, idx) => {
    const v = Number(baseStats?.[k] ?? 0);
    if (!v) return;
    if (gf && gf[k]) {
      out[k] = Math.round(gf[k].lv1_p0 + (lv - 1) * gf[k].per_level + eh * gf[k].per_enh);
      return;
    }
    const lv30p0 = prof ? prof.lv30p0[idx] : v - 5 * Math.round(v * 0.05616);
    const perEnh = (v - lv30p0) / 5;
    if (lv === 30) {
      out[k] = Math.round(lv30p0 + eh * perEnh);
    } else {
      const lv1p0 = prof?.lv1p0
        ? prof.lv1p0[idx]
        : lv30p0 - 29 * Math.round((lv30p0 - Math.round(v / 6.259)) / 29);
      out[k] = Math.round(lv1p0 + ((lv - 1) / 29) * (lv30p0 - lv1p0) + eh * perEnh);
    }
  });
  return out;
}

const FLAT_STAT_MAP: Record<string, string> = {
  "치명타 확률": "crit_rate",
  "치명타 피해": "crit_damage",
  "약점 공격 확률": "weak_attack_rate",
  "막기 확률": "block_rate",
  "효과 적중": "effect_hit",
  "효과 저항": "effect_resist",
  "받는 피해 감소": "damage_reduction",
};

export function calculateHeroStats(params: {
  weaponType: number | null;
  baseStats: Record<string, number | null | undefined>;
  transcendenceStats: TranscendenceEntry[];
  potentials: PotentialsData;
  transcendence: number;
  potentialSelections: { attack: number; defense: number; hp: number };
}) {
  const { weaponType, baseStats, transcendenceStats, potentials, transcendence, potentialSelections } = params;
  const maxLv = maxPotentialLevel(potentials, transcendence);
  const stats: Record<string, number | null> = {};
  for (const [k, v] of Object.entries(baseStats || {})) {
    stats[k] = typeof v === "number" ? v : v ?? null;
  }

  const percentages = { attack: 0, defense: 0, hp: 0 };
  const flat: Record<string, number> = {};

  for (const entry of transcendenceStats || []) {
    if (entry.step > transcendence) continue;
    if (entry.stat_name === "모든 공격력(%)") percentages.attack += entry.value;
    else if (entry.stat_name === "방어력(%)") percentages.defense += entry.value;
    else if (entry.stat_name === "생명력(%)") percentages.hp += entry.value;
    else if (FLAT_STAT_MAP[entry.stat_name]) {
      const targetKey = FLAT_STAT_MAP[entry.stat_name];
      flat[targetKey] = (flat[targetKey] || 0) + entry.value;
    }
  }

  const attackField = weaponType === 102 ? "magic_attack" : "physical_attack";
  const fieldMap = { attack: attackField, defense: "defense", hp: "hp" } as const;
  const clampedLevels = {
    attack: Math.min(potentialSelections.attack || 0, maxLv),
    defense: Math.min(potentialSelections.defense || 0, maxLv),
    hp: Math.min(potentialSelections.hp || 0, maxLv),
  };
  const selectedBonuses = { attack: 0, defense: 0, hp: 0 };

  for (const track of ["attack", "defense", "hp"] as const) {
    const lv = clampedLevels[track];
    const found = (potentials?.levels || []).find((p) => p.stat_key === track && p.level === lv);
    selectedBonuses[track] = found ? found.bonus_value : 0;
    const fKey = fieldMap[track];
    const baseVal = stats[fKey];
    if (typeof baseVal === "number") {
      stats[fKey] = applyPercentAndFloor(baseVal, percentages[track]) + selectedBonuses[track];
    }
  }

  for (const [fKey, delta] of Object.entries(flat)) {
    const cur = stats[fKey];
    if (typeof cur === "number" || cur == null) {
      stats[fKey] = Math.round(((cur ?? 0) + delta) * 100) / 100;
    }
  }

  return {
    stats,
    attackField,
    maxPotentialLv: maxLv,
    clampedLevels,
    percentages,
    selectedBonuses,
    flat,
  };
}

/* ============================================================================
 * Phase 2: Max-Level / Max-Enhancement Gear (+15), 6★ Accessories & 6★+5 Pets
 * ============================================================================ */

export interface GearSetItem {
  id: string;
  name: string;
  two_set_text: string;
  four_set_text: string;
  two_set_stats: Record<string, number>;
  four_set_stats: Record<string, number>;
  four_set_special: string;
}

export interface AccessoryItem {
  id: string;
  name: string;
  base_name: string;
  grade: number;
  category: string;
  image_path?: string;
  effect_text_6star: string;
  base_stats: Record<string, number>;
  parsed_stats: Record<string, number>;
}

export interface PetItem {
  id: string;
  name: string;
  rarity: string;
  image_path?: string;
  attack_bonus: number;
  defense_bonus: number;
  hp_bonus: number;
  cheer_target: string;
  cheer_text: string;
  cheer_stats: Record<string, number>;
  /** turns: 전투 시작 시 턴제 버프로 거는 응원 키 → 지속 턴 (제오 모든 공격력 증가 3턴). 없으면 상시 */
  skill_levels?: Record<string, { text: string; stats: Record<string, number>; turns?: Record<string, number> }>;
  skill_enh_text?: string;
  skill_enh_status?: string;
  notes: string;
}

export interface PetPotentialItem {
  id: string;
  material: string;
  pet_rarity: string;
  stat_name: string;
  stat_key: "attack_pct" | "defense_pct" | "hp_pct" | string;
  value: number;
  probability: string;
}

export interface PetPotentialSlot {
  statKey: "" | "attack_pct" | "defense_pct" | "hp_pct";
  value: number;
}

export const GEAR_MAX_FIXED = {
  weaponAtk: 304,
  armorDef: 189,
  armorHp: 1079,
  exclusiveAtk: 247,
  exclusiveDef: 153,
  exclusiveHp: 883,
  accessoryBasePct6: 10,
  accessoryBasePct5: 7,
  accessoryBasePct4: 5,
} as const;

export type ExclusiveEquipTier = "고급" | "희귀" | "전설";

export type ExclusiveEquipStatKey =
  | "attack_pct"
  | "defense_pct"
  | "hp_pct"
  | "effect_hit"
  | "effect_resist"
  | "damage_amplification"
  | "shred"
  | "resilience"
  | "regeneration";

export interface ExclusiveEquipOptionSlot {
  tier: ExclusiveEquipTier;
  key: "" | ExclusiveEquipStatKey;
}

export interface ExclusiveEquipOptionSpec {
  key: ExclusiveEquipStatKey;
  label: string;
  iconPath: string;
  values: Record<ExclusiveEquipTier, number>;
}

/** Official Exclusive Equipment Tuning Option Table (고급 45% / 희귀 35% / 전설 20%) */
export const EXCLUSIVE_EQUIP_OPTION_SPECS: ExclusiveEquipOptionSpec[] = [
  {
    key: "attack_pct",
    label: "모든 공격력(%)",
    iconPath: "/icons/stat-swordsPercent.png",
    values: { 고급: 5, 희귀: 7, 전설: 12 },
  },
  {
    key: "defense_pct",
    label: "방어력(%)",
    iconPath: "/icons/stat-shieldPercent.png",
    values: { 고급: 5, 희귀: 7, 전설: 12 },
  },
  {
    key: "hp_pct",
    label: "생명력(%)",
    iconPath: "/icons/stat-heartPercent.png",
    values: { 고급: 5, 희귀: 7, 전설: 12 },
  },
  {
    key: "effect_hit",
    label: "효과 적중",
    iconPath: "/icons/stat-stars.png",
    values: { 고급: 4, 희귀: 6, 전설: 10 },
  },
  {
    key: "effect_resist",
    label: "효과 저항",
    iconPath: "/icons/stat-resist.png",
    values: { 고급: 4, 희귀: 6, 전설: 10 },
  },
  {
    key: "damage_amplification",
    label: "피해 증폭",
    iconPath: "/icons/stat-amplify.png",
    values: { 고급: 1.6, 희귀: 2.4, 전설: 4 },
  },
  {
    key: "shred",
    label: "파쇄",
    iconPath: "/icons/stat-shred.png",
    values: { 고급: 4.8, 희귀: 7.2, 전설: 12 },
  },
  {
    key: "resilience",
    label: "탄성",
    iconPath: "/icons/stat-resilience.png",
    values: { 고급: 6, 희귀: 9, 전설: 15 },
  },
  {
    key: "regeneration",
    label: "재생",
    iconPath: "/icons/stat-regen.png",
    values: { 고급: 2.4, 희귀: 3.6, 전설: 6 },
  },
];

export function createDefaultExclusiveOptions(
  role?: string | null
): [ExclusiveEquipOptionSlot, ExclusiveEquipOptionSlot, ExclusiveEquipOptionSlot, ExclusiveEquipOptionSlot] {
  const isSupportOrTank = role === "방어형" || role === "지원형";
  if (isSupportOrTank) {
    return [
      { tier: "전설", key: "resilience" },
      { tier: "전설", key: "resilience" },
      { tier: "전설", key: "hp_pct" },
      { tier: "전설", key: "effect_resist" },
    ];
  }
  return [
    { tier: "전설", key: "damage_amplification" },
    { tier: "전설", key: "damage_amplification" },
    { tier: "전설", key: "attack_pct" },
    { tier: "전설", key: "shred" },
  ];
}

export interface GearMainOptionPreset {
  key: string;
  label: string;
  statKey: string;
  defaultValue: number;
  unit: "%" | "";
  iconPath: string;
}

export const GEAR_SET_ORDER = [
  "선봉장",
  "추적자",
  "성기사",
  "수문장",
  "수호자",
  "암살자",
  "복수자",
  "주술사",
  "조율자",
] as const;

export function getGearSetIconPath(setName: string): string {
  const idx = GEAR_SET_ORDER.indexOf(setName as (typeof GEAR_SET_ORDER)[number]);
  return `/icons/set-${idx >= 0 ? idx : 0}.png`;
}

export const STAT_ICON_MAP: Record<string, string> = {
  weak_attack_rate: "/icons/stat-target.png",
  crit_rate: "/icons/stat-crit.png",
  crit_damage: "/icons/stat-critDamage.png",
  attack_pct: "/icons/stat-swordsPercent.png",
  attack_flat: "/icons/stat-swords.png",
  physical_attack: "/icons/stat-swords.png",
  magic_attack: "/icons/stat-swords.png",
  defense_pct: "/icons/stat-shieldPercent.png",
  defense_flat: "/icons/stat-shield.png",
  defense: "/icons/stat-shield.png",
  hp_pct: "/icons/stat-heartPercent.png",
  hp_flat: "/icons/stat-heart.png",
  hp: "/icons/stat-heart.png",
  effect_hit: "/icons/stat-stars.png",
  effect_resist: "/icons/stat-resist.png",
  damage_reduction: "/icons/stat-reduce.png",
  block_rate: "/icons/stat-block.png",
  speed: "/icons/stat-speed.png",
  damage_amplification: "/icons/stat-amplify.png",
  shred: "/icons/stat-shred.png",
  penetration: "/icons/stat-shred.png",
  resilience: "/icons/stat-resilience.png",
  regeneration: "/icons/stat-regen.png",
};

export function getStatIconPath(statKey: string): string {
  return STAT_ICON_MAP[statKey] || "/icons/stat-shield.png";
}

/** 10 Weapon Main Options (exact in-game order excluding "모두", 6★ +15강 기준) */
export const WEAPON_MAIN_OPTIONS: GearMainOptionPreset[] = [
  { key: "weak_attack_rate", label: "약점 공격 확률", statKey: "weak_attack_rate", defaultValue: 28, unit: "%", iconPath: "/icons/stat-target.png" },
  { key: "crit_rate", label: "치명타 확률", statKey: "crit_rate", defaultValue: 24, unit: "%", iconPath: "/icons/stat-crit.png" },
  { key: "crit_damage", label: "치명타 피해", statKey: "crit_damage", defaultValue: 36, unit: "%", iconPath: "/icons/stat-critDamage.png" },
  { key: "attack_pct", label: "모든 공격력(%)", statKey: "attack_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-swordsPercent.png" },
  { key: "attack_flat", label: "모든 공격력", statKey: "attack_flat", defaultValue: 240, unit: "", iconPath: "/icons/stat-swords.png" },
  { key: "defense_pct", label: "방어력(%)", statKey: "defense_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-shieldPercent.png" },
  { key: "defense_flat", label: "방어력", statKey: "defense_flat", defaultValue: 160, unit: "", iconPath: "/icons/stat-shield.png" },
  { key: "hp_pct", label: "생명력(%)", statKey: "hp_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-heartPercent.png" },
  { key: "hp_flat", label: "생명력", statKey: "hp_flat", defaultValue: 850, unit: "", iconPath: "/icons/stat-heart.png" },
  { key: "effect_hit", label: "효과 적중", statKey: "effect_hit", defaultValue: 30, unit: "%", iconPath: "/icons/stat-stars.png" },
];

/** 9 Armor Main Options (exact 3x3 in-game order excluding "모두", 6★ +15강 기준) */
export const ARMOR_MAIN_OPTIONS: GearMainOptionPreset[] = [
  { key: "damage_reduction", label: "받는 피해 감소", statKey: "damage_reduction", defaultValue: 16, unit: "%", iconPath: "/icons/stat-reduce.png" },
  { key: "block_rate", label: "막기 확률", statKey: "block_rate", defaultValue: 24, unit: "%", iconPath: "/icons/stat-block.png" },
  { key: "attack_pct", label: "모든 공격력(%)", statKey: "attack_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-swordsPercent.png" },
  { key: "attack_flat", label: "모든 공격력", statKey: "attack_flat", defaultValue: 240, unit: "", iconPath: "/icons/stat-swords.png" },
  { key: "defense_pct", label: "방어력(%)", statKey: "defense_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-shieldPercent.png" },
  { key: "defense_flat", label: "방어력", statKey: "defense_flat", defaultValue: 160, unit: "", iconPath: "/icons/stat-shield.png" },
  { key: "hp_pct", label: "생명력(%)", statKey: "hp_pct", defaultValue: 28, unit: "%", iconPath: "/icons/stat-heartPercent.png" },
  { key: "hp_flat", label: "생명력", statKey: "hp_flat", defaultValue: 850, unit: "", iconPath: "/icons/stat-heart.png" },
  { key: "effect_resist", label: "효과 저항", statKey: "effect_resist", defaultValue: 30, unit: "%", iconPath: "/icons/stat-resist.png" },
];

export interface GearSubOptionSpec {
  key: keyof SubOptionTotals;
  label: string;
  shortLabel: string;
  perRoll: number;
  unit: "%" | "";
  iconPath: string;
}

/** Official Netmarble Guide (tskgb/68 T28): 6★ gear sub-option value per roll (base 1 + 0~5 enh rolls, max 5 enh per gear) */
export const GEAR_SUB_OPTION_SPECS: GearSubOptionSpec[] = [
  { key: "speed", label: "속공", shortLabel: "속공", perRoll: 4, unit: "", iconPath: "/icons/stat-speed.png" },
  { key: "attack_pct", label: "모든 공격력(%)", shortLabel: "모든 공격력(%)", perRoll: 5, unit: "%", iconPath: "/icons/stat-swordsPercent.png" },
  { key: "defense_pct", label: "방어력(%)", shortLabel: "방어력(%)", perRoll: 5, unit: "%", iconPath: "/icons/stat-shieldPercent.png" },
  { key: "hp_pct", label: "생명력(%)", shortLabel: "생명력(%)", perRoll: 5, unit: "%", iconPath: "/icons/stat-heartPercent.png" },
  { key: "crit_rate", label: "치명타 확률", shortLabel: "치명타 확률", perRoll: 4, unit: "%", iconPath: "/icons/stat-crit.png" },
  { key: "crit_damage", label: "치명타 피해", shortLabel: "치명타 피해", perRoll: 6, unit: "%", iconPath: "/icons/stat-critDamage.png" },
  { key: "weak_attack_rate", label: "약점 공격 확률", shortLabel: "약점 공격 확률", perRoll: 5, unit: "%", iconPath: "/icons/stat-target.png" },
  { key: "block_rate", label: "막기 확률", shortLabel: "막기 확률", perRoll: 4, unit: "%", iconPath: "/icons/stat-block.png" },
  { key: "effect_hit", label: "효과 적중", shortLabel: "효과 적중", perRoll: 5, unit: "%", iconPath: "/icons/stat-stars.png" },
  { key: "effect_resist", label: "효과 저항", shortLabel: "효과 저항", perRoll: 5, unit: "%", iconPath: "/icons/stat-resist.png" },
  { key: "attack_flat", label: "모든 공격력", shortLabel: "모든 공격력", perRoll: 50, unit: "", iconPath: "/icons/stat-swords.png" },
  { key: "defense_flat", label: "방어력", shortLabel: "방어력", perRoll: 30, unit: "", iconPath: "/icons/stat-shield.png" },
  { key: "hp_flat", label: "생명력", shortLabel: "생명력", perRoll: 180, unit: "", iconPath: "/icons/stat-heart.png" },
];

/**
 * Exact physical realizability check for 4 pieces × 4 distinct sub-options × up to 5 enhancements/piece:
 * - k in [4, 6] distinct sub-options
 * - each count c_i in [1, 24]
 * - total count sum(c_i) in [16, 36] (16 base lines + 0..20 enhancements)
 * - sum(max(1, ceil(c_i / 6))) <= 16 <= sum(min(4, c_i))
 */
export function isValidSubOptionCounts(counts: number[]): boolean {
  const k = counts.length;
  if (k < 4 || k > 6) return false;
  let sum = 0;
  let lSum = 0;
  let uSum = 0;
  for (const raw of counts) {
    const c = Math.floor(raw);
    if (c < 1 || c > 24) return false;
    sum += c;
    lSum += Math.max(1, Math.ceil(c / 6));
    uSum += Math.min(4, c);
  }
  if (sum < 16 || sum > 36) return false;
  return lSum <= 16 && 16 <= uSum;
}

export function getSubOptionCountBounds(counts: number[], targetIdx: number): { min: number; max: number } {
  let minVal = counts[targetIdx] ?? 1;
  let maxVal = counts[targetIdx] ?? 1;
  const found: number[] = [];
  for (let v = 1; v <= 24; v++) {
    const test = [...counts];
    test[targetIdx] = v;
    if (isValidSubOptionCounts(test)) found.push(v);
  }
  if (found.length > 0) {
    minVal = found[0];
    maxVal = found[found.length - 1];
  }
  return { min: minVal, max: maxVal };
}

export function normalizeSubOptionCounts(rawCounts: number[]): number[] {
  const k = rawCounts.length;
  if (k < 4) {
    const padded = [...rawCounts];
    while (padded.length < 4) padded.push(4);
    return normalizeSubOptionCounts(padded);
  }
  const c = rawCounts.slice(0, 6).map((x) => Math.max(1, Math.min(24, Math.round(x || 1))));
  if (isValidSubOptionCounts(c)) return c;

  // Step 1: Ensure uSum >= 16 and sum >= 16 by incrementing smallest counts (< 4 first)
  for (let guard = 0; guard < 60; guard++) {
    const sum = c.reduce((a, b) => a + b, 0);
    const uSum = c.reduce((a, b) => a + Math.min(4, b), 0);
    if (uSum >= 16 && sum >= 16) break;
    let bestIdx = -1;
    for (let i = 0; i < c.length; i++) {
      if (c[i] < 4 && (bestIdx < 0 || c[i] < c[bestIdx])) bestIdx = i;
    }
    if (bestIdx < 0) {
      bestIdx = 0;
      for (let i = 1; i < c.length; i++) if (c[i] < c[bestIdx]) bestIdx = i;
    }
    c[bestIdx] += 1;
  }

  // Step 2: Ensure sum <= 36 and lSum <= 16 by decrementing largest counts while keeping uSum >= 16
  for (let guard = 0; guard < 80; guard++) {
    const sum = c.reduce((a, b) => a + b, 0);
    const lSum = c.reduce((a, b) => a + Math.max(1, Math.ceil(b / 6)), 0);
    if (sum <= 36 && lSum <= 16) break;
    let bestIdx = -1;
    for (let i = 0; i < c.length; i++) {
      if (c[i] <= 1) continue;
      const nextU = c.reduce((a, b, idx) => a + Math.min(4, idx === i ? b - 1 : b), 0);
      if (nextU < 16) continue;
      if (bestIdx < 0 || c[i] > c[bestIdx]) bestIdx = i;
    }
    if (bestIdx < 0) break;
    c[bestIdx] -= 1;
  }

  return c;
}

export interface GearSubRoll {
  key: keyof SubOptionTotals;
  /** Enhancement rolls added to this sub-option (0..5). Total value = perRoll * (1 + rolls). */
  rolls: number;
}

export interface GearSlotConfig {
  setId: string;
  mainOptionKey: string;
  mainOptionValue: number;
  /** Optional 4-option sub-option rolls (total rolls across 4 lines <= 5) */
  subRolls?: [GearSubRoll, GearSubRoll, GearSubRoll, GearSubRoll];
}

export function createDefaultSubRolls(
  preset: "dps" | "tank" = "dps"
): [GearSubRoll, GearSubRoll, GearSubRoll, GearSubRoll] {
  if (preset === "tank") {
    return [
      { key: "speed", rolls: 0 },
      { key: "block_rate", rolls: 2 },
      { key: "hp_pct", rolls: 2 },
      { key: "defense_pct", rolls: 1 },
    ];
  }
  return [
    { key: "speed", rolls: 2 },
    { key: "crit_rate", rolls: 1 },
    { key: "crit_damage", rolls: 1 },
    { key: "attack_pct", rolls: 1 },
  ];
}

export function computeGearSubTotals(slots: GearSlotConfig[]): SubOptionTotals {
  const totals: SubOptionTotals = { ...EMPTY_SUB_OPTIONS };
  for (const sl of slots) {
    if (!sl.subRolls) continue;
    for (const sr of sl.subRolls) {
      const spec = GEAR_SUB_OPTION_SPECS.find((x) => x.key === sr.key);
      if (!spec) continue;
      totals[sr.key] += spec.perRoll * (1 + Math.max(0, Math.min(5, sr.rolls || 0)));
    }
  }
  return totals;
}

/**
 * Distribute aggregated sub-option counts (each unit = 1 base or 1 upgrade roll, max 36 total)
 * across 4 gear pieces (4 distinct sub-option slots & max 5 upgrade rolls per piece).
 */
export function distributeCompactSubsTo4Gear(
  compactSubs: Array<{ key: keyof SubOptionTotals; count: number }>
): Array<Array<{ key: keyof SubOptionTotals; rolls: number }>> {
  const pieces: Array<Array<{ key: keyof SubOptionTotals; rolls: number }>> = [[], [], [], []];
  const valid = compactSubs
    .filter((s) => s.count > 0)
    .map((s) => ({ key: s.key, count: Math.min(24, Math.max(0, Math.round(s.count))) }));
  if (valid.length === 0) return pieces;

  const totalCount = valid.reduce((a, b) => a + b.count, 0);
  const targetTotalBases = Math.min(16, totalCount);
  const bases = new Map<keyof SubOptionTotals, number>();
  for (const s of valid) {
    bases.set(s.key, Math.min(4, Math.max(1, Math.ceil(s.count / 6))));
  }
  let curBases = Array.from(bases.values()).reduce((a, b) => a + b, 0);
  while (curBases < targetTotalBases) {
    let bestKey: keyof SubOptionTotals | null = null;
    let bestSlack = -1;
    for (const s of valid) {
      const b = bases.get(s.key) || 0;
      if (b < Math.min(4, s.count) && s.count - b > bestSlack) {
        bestSlack = s.count - b;
        bestKey = s.key;
      }
    }
    if (!bestKey) break;
    bases.set(bestKey, (bases.get(bestKey) || 0) + 1);
    curBases++;
  }

  // Assign base slots & distribute upgrades across those pieces
  let cursor = 0;
  for (const s of valid) {
    const bCount = bases.get(s.key) || 1;
    const totalUpg = Math.max(0, s.count - bCount);
    const chosenPieces: number[] = [];
    for (let k = 0; k < bCount; k++) {
      // pick piece with fewest sub slots (< 4)
      let picked = -1;
      for (let off = 0; off < 4; off++) {
        const pIdx = (cursor + off) % 4;
        if (pieces[pIdx].length < 4 && !chosenPieces.includes(pIdx)) {
          picked = pIdx;
          break;
        }
      }
      if (picked < 0) {
        for (let pIdx = 0; pIdx < 4; pIdx++) {
          if (!chosenPieces.includes(pIdx)) {
            picked = pIdx;
            break;
          }
        }
      }
      if (picked >= 0) {
        chosenPieces.push(picked);
        cursor = (picked + 1) % 4;
      }
    }
    const baseEach = Math.floor(totalUpg / Math.max(1, chosenPieces.length));
    let rem = totalUpg % Math.max(1, chosenPieces.length);
    for (const pIdx of chosenPieces) {
      const add = Math.min(5, baseEach + (rem > 0 ? 1 : 0));
      if (rem > 0) rem--;
      pieces[pIdx].push({ key: s.key, rolls: add });
    }
  }
  return pieces;
}

export interface SubOptionTotals {
  speed: number;
  attack_pct: number;
  attack_flat: number;
  defense_pct: number;
  defense_flat: number;
  hp_pct: number;
  hp_flat: number;
  crit_rate: number;
  crit_damage: number;
  weak_attack_rate: number;
  block_rate: number;
  effect_hit: number;
  effect_resist: number;
}

export const EMPTY_SUB_OPTIONS: SubOptionTotals = {
  speed: 0,
  attack_pct: 0,
  attack_flat: 0,
  defense_pct: 0,
  defense_flat: 0,
  hp_pct: 0,
  hp_flat: 0,
  crit_rate: 0,
  crit_damage: 0,
  weak_attack_rate: 0,
  block_rate: 0,
  effect_hit: 0,
  effect_resist: 0,
};

export interface HeroLoadoutConfig {
  weapons: [GearSlotConfig, GearSlotConfig];
  armors: [GearSlotConfig, GearSlotConfig];
  subOptions: SubOptionTotals;
  mainAccessoryId: string;
  refinedAccessoryId: string;
  petId: string;
  petSkillLevel: 0 | 1 | 2 | 3;
  petPotentials: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot];
  heroRole?: string | null;
  exclusiveEquipped?: boolean;
  exclusiveOptions?: [
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
  ];
}

export function createDefaultLoadout(): HeroLoadoutConfig {
  return {
    weapons: [
      { setId: "set_6", mainOptionKey: "crit_rate", mainOptionValue: 24 },
      { setId: "set_6", mainOptionKey: "crit_damage", mainOptionValue: 36 },
    ],
    armors: [
      { setId: "set_6", mainOptionKey: "damage_reduction", mainOptionValue: 16 },
      { setId: "set_6", mainOptionKey: "hp_pct", mainOptionValue: 28 },
    ],
    subOptions: { ...EMPTY_SUB_OPTIONS },
    mainAccessoryId: "",
    refinedAccessoryId: "",
    petId: "",
    petSkillLevel: 3,
    petPotentials: [
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
    ],
  };
}

export function calculateFinalHeroStats(params: {
  weaponType: number | null;
  baseStats: Record<string, number | null | undefined>;
  transcendenceStats: TranscendenceEntry[];
  potentials: PotentialsData;
  transcendence: number;
  potentialSelections: { attack: number; defense: number; hp: number };
  loadout: HeroLoadoutConfig;
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
  /** When true, only applies main accessory base stats (+10%/7%/5% atk/def/hp) matching in-game lobby stat window */
  applyAccessoryBaseOnly?: boolean;
}) {
  const growth = calculateHeroStats({
    weaponType: params.weaponType,
    baseStats: params.baseStats,
    transcendenceStats: params.transcendenceStats,
    potentials: params.potentials,
    transcendence: params.transcendence,
    potentialSelections: params.potentialSelections,
  });

  const { loadout, gearSets, accessories, pets, weaponType } = params;
  const attackField = growth.attackField;
  const isMagic = weaponType === 102;

  // Base hero stat (Lv.30 +5) before % multipliers
  const rawBaseAtk = Number(params.baseStats?.[attackField] ?? 0);
  const rawBaseDef = Number(params.baseStats?.defense ?? 0);
  const rawBaseHp = Number(params.baseStats?.hp ?? 0);

  // Accumulate all % bonuses (Transcendence + Gear Sets + Main Opts + Sub Opts + Accessories + Pet Cheer)
  const pct = {
    attack: growth.percentages.attack,
    defense: growth.percentages.defense,
    hp: growth.percentages.hp,
  };

  // Accumulate flat attack/def/hp additions (Potentials + +15 Fixed Gear + Exclusive Equip + Sub Flat + Pet Growth)
  const isSupportOrTank =
    loadout.heroRole === "방어형" || loadout.heroRole === "지원형";
  const hasExclusive = loadout.exclusiveEquipped !== false;
  const exAtkBonus = hasExclusive && !isSupportOrTank ? GEAR_MAX_FIXED.exclusiveAtk : 0;
  const exDefBonus = hasExclusive && isSupportOrTank ? GEAR_MAX_FIXED.exclusiveDef : 0;
  const exHpBonus = hasExclusive && isSupportOrTank ? GEAR_MAX_FIXED.exclusiveHp : 0;

  const flatCore = {
    attack:
      growth.selectedBonuses.attack +
      GEAR_MAX_FIXED.weaponAtk * 2 +
      exAtkBonus +
      (loadout.subOptions.attack_flat || 0),
    defense:
      growth.selectedBonuses.defense +
      GEAR_MAX_FIXED.armorDef * 2 +
      exDefBonus +
      (loadout.subOptions.defense_flat || 0),
    hp:
      growth.selectedBonuses.hp +
      GEAR_MAX_FIXED.armorHp * 2 +
      exHpBonus +
      (loadout.subOptions.hp_flat || 0),
  };

  // Secondary combat stats starting from hero base + transcendence flat
  const secondary: Record<string, number> = {
    speed: Number(growth.stats.speed ?? 0) + (loadout.subOptions.speed || 0),
    crit_rate: Number(growth.stats.crit_rate ?? 0) + (loadout.subOptions.crit_rate || 0),
    crit_damage: Number(growth.stats.crit_damage ?? 0) + (loadout.subOptions.crit_damage || 0),
    weak_attack_rate: Number(growth.stats.weak_attack_rate ?? 0) + (loadout.subOptions.weak_attack_rate || 0),
    weak_attack_damage: 0,
    block_rate: Number(growth.stats.block_rate ?? 0) + (loadout.subOptions.block_rate || 0),
    block_damage_reduction: 0,
    effect_hit: Number(growth.stats.effect_hit ?? 0) + (loadout.subOptions.effect_hit || 0),
    effect_resist: Number(growth.stats.effect_resist ?? 0) + (loadout.subOptions.effect_resist || 0),
    damage_reduction: Number(growth.stats.damage_reduction ?? 0),
    damage_amplification: Number(growth.stats.damage_amplification ?? 0),
    shred: Number(growth.stats.penetration ?? growth.stats.shred ?? 0),
    resilience: Number(growth.stats.resilience ?? 0),
    regeneration: Number(growth.stats.regeneration ?? 0),
    ignore_defense_pct: 0,
    incoming_heal_pct: 0,
    effect_apply_rate: 0,
  };

  pct.attack += loadout.subOptions.attack_pct || 0;
  pct.defense += loadout.subOptions.defense_pct || 0;
  pct.hp += loadout.subOptions.hp_pct || 0;

  const applyStatMap = (map: Record<string, number>) => {
    for (const [k, v] of Object.entries(map || {})) {
      if (!v) continue;
      if (k === "attack_pct") pct.attack += v;
      else if (k === "physical_attack_pct") {
        if (!isMagic) pct.attack += v;
      } else if (k === "magic_attack_pct") {
        if (isMagic) pct.attack += v;
      } else if (k === "defense_pct") pct.defense += v;
      else if (k === "hp_pct") pct.hp += v;
      else if (k === "attack_flat") flatCore.attack += v;
      else if (k === "defense_flat") flatCore.defense += v;
      else if (k === "hp_flat") flatCore.hp += v;
      else if (k in secondary) {
        secondary[k] = Math.round((secondary[k] + v) * 100) / 100;
      }
    }
  };

  // 1. Gear main options
  for (const slot of [...loadout.weapons, ...loadout.armors]) {
    if (slot.mainOptionKey && slot.mainOptionValue) {
      applyStatMap({ [slot.mainOptionKey]: slot.mainOptionValue });
    }
  }

  // 1b. Exclusive Equipment 4 Tuning Options (고급 / 희귀 / 전설)
  if (hasExclusive && loadout.exclusiveOptions) {
    for (const exOpt of loadout.exclusiveOptions) {
      if (!exOpt?.key) continue;
      const spec = EXCLUSIVE_EQUIP_OPTION_SPECS.find((s) => s.key === exOpt.key);
      if (!spec) continue;
      const val = spec.values[exOpt.tier || "전설"] || 0;
      if (val > 0) applyStatMap({ [spec.key]: val });
    }
  }

  // 2. Detect active 2-set / 4-set / 2+2-set bonuses
  const setCounts: Record<string, number> = {};
  for (const slot of [...loadout.weapons, ...loadout.armors]) {
    if (slot.setId) setCounts[slot.setId] = (setCounts[slot.setId] || 0) + 1;
  }
  const activeSets: Array<{ set: GearSetItem; pieces: 2 | 4; text: string }> = [];
  for (const [setId, count] of Object.entries(setCounts)) {
    const found = gearSets.find((s) => s.id === setId);
    if (!found) continue;
    if (count >= 4) {
      applyStatMap(found.four_set_stats);
      activeSets.push({ set: found, pieces: 4, text: found.four_set_text });
    } else if (count >= 2) {
      applyStatMap(found.two_set_stats);
      activeSets.push({ set: found, pieces: 2, text: found.two_set_text });
    }
  }

  // 3. Accessories (Main +15 gives base +10%/7%/5% all + effect; Refined gives effect only)
  const activePassiveBadges: Array<{ source: string; label: string; detail: string }> = [];
  const mainAcc = accessories.find((a) => a.id === loadout.mainAccessoryId) || null;
  if (mainAcc) {
    applyStatMap(mainAcc.base_stats);
    if (!params.applyAccessoryBaseOnly) {
      applyStatMap(mainAcc.parsed_stats);
    }
    activePassiveBadges.push({
      source: "메인 장신구",
      label: mainAcc.name,
      detail: mainAcc.effect_text_6star,
    });
  }
  const refAcc = accessories.find((a) => a.id === loadout.refinedAccessoryId) || null;
  if (refAcc && refAcc.id !== mainAcc?.id) {
    if (!params.applyAccessoryBaseOnly) {
      applyStatMap(refAcc.parsed_stats);
    }
    activePassiveBadges.push({
      source: "세공 장신구",
      label: refAcc.name,
      detail: refAcc.effect_text_6star,
    });
  }

  // 4. Pet (6★ +5 growth bonus + selected 0~3 skill level cheer stats + 4 pet potential slots)
  const selectedPet = pets.find((p) => p.id === loadout.petId) || null;
  if (selectedPet) {
    flatCore.attack += selectedPet.attack_bonus || 0;
    flatCore.defense += selectedPet.defense_bonus || 0;
    flatCore.hp += selectedPet.hp_bonus || 0;
    const reqLv = loadout.petSkillLevel ?? 3;
    const lvMap = selectedPet.skill_levels || {};
    const availLvs = Object.keys(lvMap)
      .map(Number)
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    const appliedLv = availLvs.includes(reqLv)
      ? reqLv
      : availLvs.length > 0
      ? availLvs[availLvs.length - 1]
      : 0;
    const lvEntry = lvMap[String(appliedLv)];
    applyStatMap(lvEntry ? lvEntry.stats : selectedPet.cheer_stats);
    for (const pp of loadout.petPotentials || []) {
      if (pp.statKey && pp.value > 0) {
        applyStatMap({ [pp.statKey]: pp.value });
      }
    }
    activePassiveBadges.push({
      source: `펫 응원 (${selectedPet.cheer_target})`,
      label: `${selectedPet.name} (${selectedPet.rarity} 6성+5 · ${appliedLv}강)`,
      detail: lvEntry ? lvEntry.text : selectedPet.cheer_text,
    });
  }

  for (const s of activeSets) {
    if (s.pieces === 4 && s.set.four_set_special) {
      activePassiveBadges.push({
        source: `${s.set.name} 4세트`,
        label: s.set.name,
        detail: s.set.four_set_special,
      });
    }
  }

  const finalStats: Record<string, number> = {
    [attackField]: applyPercentAndFloor(rawBaseAtk, pct.attack) + flatCore.attack,
    defense: applyPercentAndFloor(rawBaseDef, pct.defense) + flatCore.defense,
    hp: applyPercentAndFloor(rawBaseHp, pct.hp) + flatCore.hp,
    ...secondary,
  };

  return {
    growth,
    finalStats,
    attackField,
    pctTotals: pct,
    flatCoreTotals: flatCore,
    activeSets,
    activePassiveBadges,
    selectedPet,
    mainAcc,
    refAcc,
  };
}
