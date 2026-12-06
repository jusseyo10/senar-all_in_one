-- 0035: 형(공격·마법/방어/지원/만능)·각성 여부별 표준 기본 스탯에서 어긋난 형태 바로잡기 (2026-12-05)
-- 사용자 규칙: 기본 스탯은 형별로 같고, 각성과 6성이 다르며, 같은 형의 각성끼리·6성끼리는 서로 같음
-- 루디 각성: 6성 값(727/892/4825)이 들어가 있었음 → 방어형 각성 표준 832/1034/5547 (녹스 각성과 같음)
UPDATE hero_forms SET base_stats_json = json_set(base_stats_json, '$.physical_attack', 832, '$.defense', 1034, '$.hp', 5547) WHERE id = '100566-awakened' AND CAST(json_extract(base_stats_json, '$.hp') AS INTEGER) = 4825;
-- 바엘 6성: 593/3437 → 마법형 6성 표준 571/3326
UPDATE hero_forms SET base_stats_json = json_set(base_stats_json, '$.defense', 571, '$.hp', 3326) WHERE id = 'kr-bael-6' AND CAST(json_extract(base_stats_json, '$.hp') AS INTEGER) = 3437;
