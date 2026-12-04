-- Micro-Ops v2: comment field on hero_skills for human-reviewed dirty workflow
ALTER TABLE `hero_skills` ADD COLUMN `micro_ops_comment` TEXT NOT NULL DEFAULT '';
