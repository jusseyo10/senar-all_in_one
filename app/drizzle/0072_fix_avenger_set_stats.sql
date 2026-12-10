-- Fix Avenger (복수자, set_7) gear set stats:
-- In-game text is "주는 피해량 15%" (2-set) and "주는 피해량 30% / 보스 대상으로 피해량 40%" (4-set).
-- Previously, two_set_stats_json / four_set_stats_json erroneously stored {"damage_amplification": 15/30},
-- which inflated hero sheet 피해 증폭 by +30% (e.g. 40.4% instead of 10.4%) and over-multiplied boss damage by 1.2717x.
-- General/boss damage-up effects are now handled generically via dmg_up_pct (non-boss) and boss_dmg_up_pct (boss, replacing 30%).
UPDATE gear_sets
SET two_set_stats_json = '{}',
    four_set_stats_json = '{}',
    updated_at = '2026-12-10T00:08:00Z'
WHERE id = 'set_7';
