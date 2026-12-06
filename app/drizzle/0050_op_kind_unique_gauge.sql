-- op 종류 바로잡기 (2026-12-06): 영웅 고유 효과·표식 = resource_stack('고유 중첩/표식'), 각성 게이지 = awakening_gauge.
-- 0040 이 건너뛰는 직접 작성 op(쥬다스 6성 칠흑의 낙인)만 여기서 바꿈. 엔진은 두 종류를 예전과 같이 실행.
UPDATE hero_skills
SET micro_ops_json = REPLACE(micro_ops_json, '"opKind":"custom","name":"-칠흑의 낙인"', '"opKind":"resource_stack","name":"-칠흑의 낙인"')
WHERE hero_id = 'kr-judas' AND slot = 'passive' AND micro_ops_json LIKE '%"-칠흑의 낙인"%';
