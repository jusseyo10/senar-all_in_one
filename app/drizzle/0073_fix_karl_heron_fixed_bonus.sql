-- 0073: 칼 헤론 '[전뢰의 표식] 상태일 경우 400 / 1,700만큼 추가 (관통) 고정 피해' op 바로잡기 (사용자 2026-12-09)
-- 예전 분해가 수치형 추가 고정 피해를 '고정 피해'·'관통' 효과 op(custom)로 나눠 엔진이 계산하지 않던 것을
-- 조건부 추가 피해(conditional_bonus_damage, 고정 수치) op 하나로 바꿈. 엔진은 같은 타격에 고정 몫으로 더함 (방어·치명·감소·축복 없음)

UPDATE hero_skills
SET micro_ops_json = json_set(micro_ops_json,
      '$[1].opKind', 'conditional_bonus_damage',
      '$[1].name', '-추가 피해',
      '$[1].payload', json('{"damageKind":"fixed","scalings":[{"basis":"fixed","coeffPct":400}],"hits":1,"requireTargetStatus":"전뢰의 표식"}'))
WHERE id = '101786-6-basic'
  AND json_extract(micro_ops_json, '$[1].id') = '101786-6-basic_v3_op_2'
  AND json_extract(micro_ops_json, '$[1].opKind') = 'custom';

UPDATE hero_skills
SET micro_ops_json = json_set(micro_ops_json,
      '$[3].opKind', 'conditional_bonus_damage',
      '$[3].name', '-추가 피해',
      '$[3].payload', json('{"damageKind":"fixed","scalings":[{"basis":"fixed","coeffPct":1700}],"hits":1,"requireTargetStatus":"전뢰의 표식","piercing":true}'))
WHERE id = '101786-6-skill1'
  AND json_extract(micro_ops_json, '$[3].id') = '101786-6-skill1_v3_op_4'
  AND json_extract(micro_ops_json, '$[3].opKind') = 'custom';

-- 같은 줄을 '관통' 효과 op 로 따로 나눈 것 (위 추가 피해 op 의 piercing 으로 합침)
UPDATE hero_skills
SET micro_ops_json = json_remove(micro_ops_json, '$[2]')
WHERE id = '101786-6-skill1'
  AND json_extract(micro_ops_json, '$[2].id') = '101786-6-skill1_v3_op_3'
  AND json_extract(micro_ops_json, '$[2].opKind') = 'custom';

UPDATE hero_skills
SET micro_ops_json = json_set(micro_ops_json,
      '$[2].opKind', 'conditional_bonus_damage',
      '$[2].name', '-추가 피해',
      '$[2].payload', json('{"damageKind":"fixed","scalings":[{"basis":"fixed","coeffPct":1700}],"hits":1,"requireTargetStatus":"전뢰의 표식"}'))
WHERE id = '101786-6-skill2'
  AND json_extract(micro_ops_json, '$[2].id') = '101786-6-skill2_v3_op_3'
  AND json_extract(micro_ops_json, '$[2].opKind') = 'custom';
