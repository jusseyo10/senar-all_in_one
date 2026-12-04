-- 0034: 0031 에서 나무위키 값으로 바꾼 각성 기본 스탯 되돌리기 (2026-12-05)
-- 실베스타 각성 나무위키 표(1500/571/3326)는 6성 값 그대로였고, 각성 공격형·마법형 표준값은 1712/668/3836 (바엘·파이·이브 각성 등과 같음)
-- 델론즈 각성 생명력 3863 도 나무위키 오타로 보고 표준값 3836 으로 되돌림
UPDATE hero_forms SET base_stats_json = json_set(base_stats_json, '$.magic_attack', 1712, '$.defense', 668, '$.hp', 3836) WHERE id = '100556-awakened' AND CAST(json_extract(base_stats_json, '$.magic_attack') AS INTEGER) = 1500;
UPDATE hero_forms SET base_stats_json = json_set(base_stats_json, '$.hp', 3836) WHERE id = '100586-awakened' AND CAST(json_extract(base_stats_json, '$.hp') AS INTEGER) = 3863;
