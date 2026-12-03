-- Phase 1: Single Source of Truth schema for hero_skills.micro_ops_json and effects.ops_json
ALTER TABLE `hero_skills` ADD COLUMN `micro_ops_json` TEXT NOT NULL DEFAULT '[]';
ALTER TABLE `hero_skills` ADD COLUMN `micro_ops_dirty` INTEGER NOT NULL DEFAULT 0;
ALTER TABLE `effects` ADD COLUMN `ops_json` TEXT NOT NULL DEFAULT '[]';
ALTER TABLE `effects` ADD COLUMN `ops_dirty` INTEGER NOT NULL DEFAULT 0;
