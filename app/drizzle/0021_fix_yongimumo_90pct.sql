-- 용이무모 마법 공격력 감소 수치 표기 정정 (7% -> 90%)
UPDATE `hero_skills`
SET `raw_excerpt` = replace(`raw_excerpt`, '마법 공격력이 7% 감소합니다', '마법 공격력이 90% 감소합니다'),
    `components_json` = replace(`components_json`, '마법 공격력이 7% 감소합니다', '마법 공격력이 90% 감소합니다'),
    `updated_at` = '2026-12-02T12:20:00Z'
WHERE `id` = '101486-6-passive';

UPDATE `effect_candidates`
SET `examples_json` = replace(
      replace(`examples_json`, '마법 공격력이 7% 감소합니다.', '마법 공격력이 90% 감소합니다.'),
      '"name": "percentage_2", "type": "percent", "value": 7, "display_value": "7"',
      '"name": "percentage_2", "type": "percent", "value": 90, "display_value": "90"'
    ),
    `updated_at` = '2026-12-02T12:20:00Z'
WHERE `id` = 'effect_candidate_8c35b90c704a7caa';
