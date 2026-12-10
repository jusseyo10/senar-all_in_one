import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const portalMeta = sqliteTable("portal_meta", {
  key: text("key").primaryKey(),
  valueJson: text("value_json").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const heroes = sqliteTable("heroes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  rarityCode: integer("rarity_code").notNull(),
  rarityLabel: text("rarity_label").notNull(),
  legendaryTier: integer("legendary_tier"),
  faction: text("faction").notNull().default(""),
  weaponType: integer("weapon_type"),
  attackType: text("attack_type").notNull().default("물리"),
  imagePath: text("image_path"),
  namuUrl: text("namu_url"),
  reviewStatus: text("review_status").notNull().default(""),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const heroForms = sqliteTable("hero_forms", {
  id: text("id").primaryKey(),
  heroId: text("hero_id").notNull(),
  form: text("form").notNull(),
  imagePath: text("image_path"),
  baseStatsJson: text("base_stats_json").notNull(),
  transcendenceJson: text("transcendence_json").notNull(),
  potentialsJson: text("potentials_json").notNull(),
  reviewStatus: text("review_status").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const heroSkills = sqliteTable("hero_skills", {
  id: text("id").primaryKey(),
  formId: text("form_id").notNull(),
  heroId: text("hero_id").notNull(),
  sortOrder: integer("sort_order").notNull(),
  slot: text("slot").notNull(),
  kind: text("kind").notNull(),
  name: text("name").notNull(),
  cooldownSeconds: real("cooldown_seconds"),
  awakeningGaugeCost: integer("awakening_gauge_cost"),
  iconPath: text("icon_path"),
  componentsJson: text("components_json").notNull(),
  rawExcerpt: text("raw_excerpt").notNull().default(""),
  microOpsJson: text("micro_ops_json").notNull().default("[]"),
  microOpsDirty: integer("micro_ops_dirty").notNull().default(0),
  microOpsComment: text("micro_ops_comment").notNull().default(""),
  /** 새 분해기 op 로 바꾸기 전 micro_ops_json (0039/0040) */
  microOpsPrevJson: text("micro_ops_prev_json"),
  reviewStatus: text("review_status").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const effects = sqliteTable("effects", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  categoryOrder: integer("category_order").notNull().default(99),
  effectOrder: integer("effect_order").notNull().default(999),
  detailTemplate: text("detail_template").notNull().default(""),
  applicationTemplatesJson: text("application_templates_json").notNull().default("[]"),
  aliasesJson: text("aliases_json").notNull().default("[]"),
  isMissingCore: integer("is_missing_core").notNull().default(0),
  opsJson: text("ops_json").notNull().default("[]"),
  opsDirty: integer("ops_dirty").notNull().default(0),
  subOpsJson: text("sub_ops_json"),
  subOpsDirty: integer("sub_ops_dirty").notNull().default(0),
  status: text("status").notNull().default("pending"),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const effectCandidates = sqliteTable("effect_candidates", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  effectId: text("effect_id"),
  name: text("name").notNull(),
  templateText: text("template_text").notNull(),
  editedTemplate: text("edited_template").notNull().default(""),
  parametersJson: text("parameters_json").notNull().default("[]"),
  examplesJson: text("examples_json").notNull().default("[]"),
  observationCount: integer("observation_count").notNull().default(0),
  hasTypoHint: integer("has_typo_hint").notNull().default(0),
  suggestedFix: text("suggested_fix").notNull().default(""),
  decision: text("decision").notNull().default("pending"),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const decks = sqliteTable("decks", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  contentType: text("content_type").notNull(),
  mode: text("mode").notNull().default("pve"),
  subTarget: text("sub_target").notNull().default(""),
  roleKind: text("role_kind").notNull().default("standard"),
  parentDeckId: text("parent_deck_id").notNull().default(""),
  teamSize: integer("team_size").notNull().default(5),
  formation: text("formation").notNull().default("밸런스 진형"),
  petName: text("pet_name").notNull().default(""),
  slotsJson: text("slots_json").notNull().default("[]"),
  skillOrderJson: text("skill_order_json").notNull().default("[]"),
  teamsJson: text("teams_json").notNull().default("[]"),
  notes: text("notes").notNull().default(""),
  author: text("author").notNull().default("추억 길드"),
  updatedAt: text("updated_at").notNull(),
  // 0075: 기본(base, 잠금)/개인(personal)/커뮤니티(community), 받아 온 원본 id, 복사 횟수
  presetKind: text("preset_kind").notNull().default("base"),
  sourceDeckId: text("source_deck_id").notNull().default(""),
  copyCount: integer("copy_count").notNull().default(0),
});

// 0075: 커뮤니티 프리셋 별점·코멘트 (나중에 사용)
export const deckRatings = sqliteTable("deck_ratings", {
  id: text("id").primaryKey(),
  deckId: text("deck_id").notNull(),
  author: text("author").notNull().default(""),
  stars: integer("stars").notNull().default(0),
  comment: text("comment").notNull().default(""),
  createdAt: text("created_at").notNull(),
});

export const gearSets = sqliteTable("gear_sets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  twoSetText: text("two_set_text").notNull(),
  fourSetText: text("four_set_text").notNull(),
  twoSetStatsJson: text("two_set_stats_json").notNull().default("{}"),
  fourSetStatsJson: text("four_set_stats_json").notNull().default("{}"),
  fourSetSpecial: text("four_set_special").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const accessories = sqliteTable("accessories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  baseName: text("base_name").notNull(),
  grade: integer("grade").notNull().default(6),
  category: text("category").notNull(),
  imagePath: text("image_path").notNull().default(""),
  effectText6Star: text("effect_text_6star").notNull(),
  baseStatsJson: text("base_stats_json").notNull().default("{}"),
  parsedStatsJson: text("parsed_stats_json").notNull().default("{}"),
  updatedAt: text("updated_at").notNull(),
});

export const pets = sqliteTable("pets", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  rarity: text("rarity").notNull(),
  imagePath: text("image_path").notNull().default(""),
  attackBonus: integer("attack_bonus").notNull().default(0),
  defenseBonus: integer("defense_bonus").notNull().default(0),
  hpBonus: integer("hp_bonus").notNull().default(0),
  cheerTarget: text("cheer_target").notNull().default("모든 아군"),
  cheerText: text("cheer_text").notNull().default(""),
  cheerStatsJson: text("cheer_stats_json").notNull().default("{}"),
  skillLevelsJson: text("skill_levels_json").notNull().default("{}"),
  skillEnhText: text("skill_enh_text").notNull().default(""),
  skillEnhStatus: text("skill_enh_status").notNull().default("base_only"),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const petPotentials = sqliteTable("pet_potentials", {
  id: text("id").primaryKey(),
  material: text("material").notNull(),
  petRarity: text("pet_rarity").notNull(),
  statName: text("stat_name").notNull(),
  statKey: text("stat_key").notNull(),
  value: integer("value").notNull(),
  probability: text("probability").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// PvE 컨텐츠 적군 DB (0069). mode(advent·siege) → content(보스/요일) → round → enemy → skill
export const pveModes = sqliteTable("pve_modes", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  rulesJson: text("rules_json").notNull().default("{}"),
  rulesText: text("rules_text").notNull().default(""),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const pveContents = sqliteTable("pve_contents", {
  id: text("id").primaryKey(),
  modeId: text("mode_id").notNull(),
  name: text("name").notNull(),
  bossName: text("boss_name").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const pveRounds = sqliteTable("pve_rounds", {
  id: text("id").primaryKey(),
  contentId: text("content_id").notNull(),
  roundNo: integer("round_no").notNull(),
  teamSpeed: integer("team_speed").notNull().default(0),
  skillPriorityJson: text("skill_priority_json").notNull().default("[]"),
  rulesJson: text("rules_json").notNull().default("{}"),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const pveEnemies = sqliteTable("pve_enemies", {
  id: text("id").primaryKey(),
  roundId: text("round_id").notNull(),
  unitKey: text("unit_key").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull(),
  level: integer("level").notNull().default(1),
  slot: integer("slot"),
  row: text("row").notNull().default("front"),
  isMainBoss: integer("is_main_boss").notNull().default(0),
  isBoss: integer("is_boss").notNull().default(1),
  attackType: text("attack_type").notNull().default("physical"),
  atk: integer("atk").notNull().default(0),
  def: integer("def").notNull().default(0),
  hp: integer("hp").notNull().default(0),
  speed: integer("speed").notNull().default(0),
  critRate: real("crit_rate").notNull().default(0),
  critDamage: real("crit_damage").notNull().default(150),
  effectHit: real("effect_hit").notNull().default(0),
  effectResist: real("effect_resist").notNull().default(0),
  extraStatsJson: text("extra_stats_json").notNull().default("{}"),
  reductionJson: text("reduction_json").notNull().default("{}"),
  immunitiesJson: text("immunities_json").notNull().default("[]"),
  hpFloorRatio: real("hp_floor_ratio"),
  imagePath: text("image_path").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});

export const pveEnemySkills = sqliteTable("pve_enemy_skills", {
  id: text("id").primaryKey(),
  enemyId: text("enemy_id").notNull(),
  slot: text("slot").notNull(),
  name: text("name").notNull(),
  cooldown: integer("cooldown"),
  priority: integer("priority"),
  rawText: text("raw_text").notNull().default(""),
  microOpsJson: text("micro_ops_json").notNull().default("[]"),
  opsStatus: text("ops_status").notNull().default("pending"),
  sortOrder: integer("sort_order").notNull().default(0),
  notes: text("notes").notNull().default(""),
  updatedAt: text("updated_at").notNull(),
});
