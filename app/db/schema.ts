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
