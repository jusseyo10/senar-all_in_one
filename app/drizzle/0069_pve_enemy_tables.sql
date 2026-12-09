-- 0069_pve_enemy_tables: PvE 컨텐츠 적군 DB (플레이어 영웅 DB 와 분리)
-- pve_modes(컨텐츠 종류: advent 강림원정대 · 나중에 siege 공성전) → pve_contents(보스/요일) → pve_rounds(라운드) → pve_enemies(적군 유닛) → pve_enemy_skills(스킬 원문·op)
CREATE TABLE IF NOT EXISTS `pve_modes` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `rules_json` text DEFAULT '{}' NOT NULL,
  `rules_text` text DEFAULT '' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `pve_contents` (
  `id` text PRIMARY KEY NOT NULL,
  `mode_id` text NOT NULL,
  `name` text NOT NULL,
  `boss_name` text DEFAULT '' NOT NULL,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `pve_rounds` (
  `id` text PRIMARY KEY NOT NULL,
  `content_id` text NOT NULL,
  `round_no` integer NOT NULL,
  `team_speed` integer DEFAULT 0 NOT NULL,
  `skill_priority_json` text DEFAULT '[]' NOT NULL,
  `rules_json` text DEFAULT '{}' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `pve_enemies` (
  `id` text PRIMARY KEY NOT NULL,
  `round_id` text NOT NULL,
  `unit_key` text NOT NULL,
  `name` text NOT NULL,
  `role` text NOT NULL,
  `level` integer DEFAULT 1 NOT NULL,
  `slot` integer,
  `row` text DEFAULT 'front' NOT NULL,
  `is_main_boss` integer DEFAULT 0 NOT NULL,
  `is_boss` integer DEFAULT 1 NOT NULL,
  `attack_type` text DEFAULT 'physical' NOT NULL,
  `atk` integer DEFAULT 0 NOT NULL,
  `def` integer DEFAULT 0 NOT NULL,
  `hp` integer DEFAULT 0 NOT NULL,
  `speed` integer DEFAULT 0 NOT NULL,
  `crit_rate` real DEFAULT 0 NOT NULL,
  `crit_damage` real DEFAULT 150 NOT NULL,
  `effect_hit` real DEFAULT 0 NOT NULL,
  `effect_resist` real DEFAULT 0 NOT NULL,
  `extra_stats_json` text DEFAULT '{}' NOT NULL,
  `reduction_json` text DEFAULT '{}' NOT NULL,
  `immunities_json` text DEFAULT '[]' NOT NULL,
  `hp_floor_ratio` real,
  `image_path` text DEFAULT '' NOT NULL,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);
CREATE TABLE IF NOT EXISTS `pve_enemy_skills` (
  `id` text PRIMARY KEY NOT NULL,
  `enemy_id` text NOT NULL,
  `slot` text NOT NULL,
  `name` text NOT NULL,
  `cooldown` integer,
  `priority` integer,
  `raw_text` text DEFAULT '' NOT NULL,
  `micro_ops_json` text DEFAULT '[]' NOT NULL,
  `ops_status` text DEFAULT 'pending' NOT NULL,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);
CREATE INDEX IF NOT EXISTS `pve_contents_mode_idx` ON `pve_contents` (`mode_id`);
CREATE INDEX IF NOT EXISTS `pve_rounds_content_idx` ON `pve_rounds` (`content_id`);
CREATE INDEX IF NOT EXISTS `pve_enemies_round_idx` ON `pve_enemies` (`round_id`);
CREATE INDEX IF NOT EXISTS `pve_enemy_skills_enemy_idx` ON `pve_enemy_skills` (`enemy_id`);
