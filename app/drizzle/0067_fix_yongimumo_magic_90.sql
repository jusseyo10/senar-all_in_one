-- 0067: 여포 6성 용이무모 '마법 공격력 감소' 7% → 90% (사용자 확인 2026-12-08, 인게임 기준)
-- 0021 에서 90% 로 고쳤던 값을 0032(나무위키 재파싱)가 다시 7% 로 되돌렸고, 그 값이 0063(op 상세)·효과 사전 sub-op 로 퍼져 엔진도 -7% 로 계산하던 것을 바로잡음
UPDATE hero_skills
SET raw_excerpt = replace(raw_excerpt, '마법 공격력이 7% 감소합니다', '마법 공격력이 90% 감소합니다'),
    components_json = replace(components_json, '마법 공격력이 7% 감소합니다', '마법 공격력이 90% 감소합니다')
WHERE id = '101486-6-passive';

UPDATE hero_skills
SET micro_ops_json = json_set(micro_ops_json,
      '$[3].payload.detail."용이무모".slots.percentage_2', 90,
      '$[3].payload.detail."용이무모".stats[1].value', -90)
WHERE id = '101486-6-passive'
  AND json_extract(micro_ops_json, '$[3].id') = '101486-6-passive_v3_op_4'
  AND json_extract(micro_ops_json, '$[3].payload.detail."용이무모".stats[1].stat') = 'magic_atk_pct';

UPDATE effects
SET sub_ops_json = json_set(sub_ops_json, '$.subOps[1].value', -90)
WHERE id = 'eff_uniq_30adcb81ce38'
  AND json_extract(sub_ops_json, '$.subOps[1].key') = 'magic_atk_pct';
