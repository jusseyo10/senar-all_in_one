-- 0013_guide_decks: Upgrade decks table for multi-team PvE/PvP guides, 70-turn timelines, and Guild War defense-counter links
ALTER TABLE `decks` ADD COLUMN `mode` text DEFAULT 'pve' NOT NULL;
ALTER TABLE `decks` ADD COLUMN `sub_target` text DEFAULT '' NOT NULL;
ALTER TABLE `decks` ADD COLUMN `role_kind` text DEFAULT 'standard' NOT NULL;
ALTER TABLE `decks` ADD COLUMN `parent_deck_id` text DEFAULT '' NOT NULL;
ALTER TABLE `decks` ADD COLUMN `teams_json` text DEFAULT '[]' NOT NULL;
