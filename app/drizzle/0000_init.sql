CREATE TABLE IF NOT EXISTS `portal_meta` (
  `key` text PRIMARY KEY NOT NULL,
  `value_json` text NOT NULL,
  `updated_at` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `heroes` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `role` text NOT NULL,
  `rarity_code` integer NOT NULL,
  `rarity_label` text NOT NULL,
  `legendary_tier` integer,
  `faction` text DEFAULT '' NOT NULL,
  `weapon_type` integer,
  `attack_type` text DEFAULT '물리' NOT NULL,
  `image_path` text,
  `namu_url` text,
  `review_status` text DEFAULT '' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `hero_forms` (
  `id` text PRIMARY KEY NOT NULL,
  `hero_id` text NOT NULL,
  `form` text NOT NULL,
  `image_path` text,
  `base_stats_json` text NOT NULL,
  `transcendence_json` text NOT NULL,
  `potentials_json` text NOT NULL,
  `review_status` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_hero_forms_hero_id` ON `hero_forms` (`hero_id`);

CREATE TABLE IF NOT EXISTS `hero_skills` (
  `id` text PRIMARY KEY NOT NULL,
  `form_id` text NOT NULL,
  `hero_id` text NOT NULL,
  `sort_order` integer NOT NULL,
  `slot` text NOT NULL,
  `kind` text NOT NULL,
  `name` text NOT NULL,
  `cooldown_seconds` real,
  `awakening_gauge_cost` integer,
  `icon_path` text,
  `components_json` text NOT NULL,
  `raw_excerpt` text DEFAULT '' NOT NULL,
  `review_status` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_hero_skills_form_id` ON `hero_skills` (`form_id`);
CREATE INDEX IF NOT EXISTS `idx_hero_skills_hero_id` ON `hero_skills` (`hero_id`);

CREATE TABLE IF NOT EXISTS `effects` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `category` text NOT NULL,
  `category_order` integer DEFAULT 99 NOT NULL,
  `effect_order` integer DEFAULT 999 NOT NULL,
  `detail_template` text DEFAULT '' NOT NULL,
  `application_templates_json` text DEFAULT '[]' NOT NULL,
  `aliases_json` text DEFAULT '[]' NOT NULL,
  `is_missing_core` integer DEFAULT 0 NOT NULL,
  `status` text DEFAULT 'pending' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `effect_candidates` (
  `id` text PRIMARY KEY NOT NULL,
  `kind` text NOT NULL,
  `effect_id` text,
  `name` text NOT NULL,
  `template_text` text NOT NULL,
  `edited_template` text DEFAULT '' NOT NULL,
  `parameters_json` text DEFAULT '[]' NOT NULL,
  `examples_json` text DEFAULT '[]' NOT NULL,
  `observation_count` integer DEFAULT 0 NOT NULL,
  `has_typo_hint` integer DEFAULT 0 NOT NULL,
  `suggested_fix` text DEFAULT '' NOT NULL,
  `decision` text DEFAULT 'pending' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);

CREATE INDEX IF NOT EXISTS `idx_effect_candidates_effect_id` ON `effect_candidates` (`effect_id`);
CREATE INDEX IF NOT EXISTS `idx_effect_candidates_kind` ON `effect_candidates` (`kind`);

CREATE TABLE IF NOT EXISTS `decks` (
  `id` text PRIMARY KEY NOT NULL,
  `title` text NOT NULL,
  `content_type` text NOT NULL,
  `team_size` integer DEFAULT 5 NOT NULL,
  `formation` text DEFAULT '밸런스 진형' NOT NULL,
  `pet_name` text DEFAULT '' NOT NULL,
  `slots_json` text DEFAULT '[]' NOT NULL,
  `skill_order_json` text DEFAULT '[]' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `author` text DEFAULT '추억 길드' NOT NULL,
  `updated_at` text NOT NULL
);
