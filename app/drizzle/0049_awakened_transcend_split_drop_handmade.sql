-- 각성 형태 초월 값 분리 (사용자 확인 2026-12-06: 각성도 6성과 같은 초월 옵션, 예 클레미스 섭리의 조율 기본 3턴 + 6초월 4턴).
-- 나무위키 각성 문서는 6성 초월 효과를 기본 줄에 합쳐 적어 둠 → 실베스타·델론즈·클레미스·스쿨드 각성의 합쳐진 줄을 N초월 효과로 되돌림 (리 각성은 원래 따로 적혀 있어 그대로).
-- 이어서 Claude 직접 작성 op(handMade, 0029·0030·0031)를 원문이 있는 스킬에서 모두 없앰 (사용자 결정 2026-12-06): 손 op 는 micro_ops_prev_json 에 백업, dirty 해제 → 0040(분해기 op)이 다시 채움.
-- 원문이 없는 쥬다스 6성은 그대로 둠.
UPDATE hero_skills SET raw_excerpt = '번뇌의 단죄
[쿨타임] : 84
적군 4명
- 마법 공격력의 95%만큼 2회 피해
- 해당 스킬의 직접 피해로 적군 처치시 100% 위력으로 연속 발동
스킬 강화 효과
- 효과 추가 : 관통
2초월 효과
- 효과 추가 : 방어 무시 40%

부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- 방어 무시
대상의 방어력을 40%만큼 무시합니다.', components_json = '[{"id": 160, "section": "base", "section_level": null, "section_order": 0, "component_order": 0, "target_side": "enemy", "target_count": "4", "target_priority": null, "target_selector_text": "적군 4명", "component_kind": "damage", "attack_type": "magic", "source_text": "마법 공격력의 95%만큼 2회 피해", "review_status": "parsed", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 95, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "magic_attack", "label": "마법 공격력", "percent": 95}], "hits": 2, "traits": ["방어 무시"], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": ["ignore_defense"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "해당 스킬의 직접 피해로 적군 처치시 100% 위력으로 연속 발동", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 관통", "review_status": "parsed", "section_order": 1, "component_order": 2, "applied_effect_ids": ["pierce"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 방어 무시 40%", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 3, "execution_mode": "conditional_modifier", "trigger_conditions": [], "applied_effect_ids": ["ignore_defense"], "condition_effect_ids": []}]' WHERE id = '100556-awakened-skill1';
UPDATE hero_skills SET raw_excerpt = '재기의 일격
[쿨타임] : 88
모든 적군
- 대상의 턴제 버프 감소 2턴 [100% 확률]
- 마법 공격력의 62%, 대상 최대 생명력의 7%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 75% 제한
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 75%, 대상 최대 생명력의 9%
2초월 효과
- 효과 추가 : 방어 무시 40%

부가효과 상세내용
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 방어 무시
대상의 방어력을 40%만큼 무시합니다.', components_json = '[{"id": 162, "section": "base", "section_level": null, "section_order": 0, "component_order": 0, "target_side": "enemy", "target_count": "all", "target_priority": null, "target_selector_text": "모든 적군", "component_kind": "effect", "attack_type": null, "source_text": "대상의 턴제 버프 감소 2턴 [100% 확률]", "review_status": "parsed", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_1f79413bfee5fb78"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 62, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 7, "cap_attack_percent": 75, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "attack", "scaling_label": "시전자 공격력", "coefficient_percent": 75, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 62%, 대상 최대 생명력의 7%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 75% 제한", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["ignore_defense"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 75, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 9, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 마법 공격력의 75%, 대상 최대 생명력의 9%", "review_status": "parsed", "section_order": 1, "component_order": 2, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 방어 무시 40%", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 3, "execution_mode": "conditional_modifier", "trigger_conditions": [], "applied_effect_ids": ["ignore_defense"], "condition_effect_ids": []}]' WHERE id = '100556-awakened-skill2';
UPDATE hero_skills SET raw_excerpt = '기사의 의지
자신
- 축복 [상시]
- 권능 (전투당 1회 발동)
- 권능 발동시 시전자 마법 공격력의 135%만큼 보호막 [3턴 지속]
- 받는 회복량 증가 [상시]
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제
- 디버프 해제 시, 행동 제어 면역[1턴 지속]
스킬 강화 효과
- 효과 추가 : 디버프 해제 시, 마법 공격력 증가 1중첩[최대 4중첩]
6초월 효과
- 회복 추가 : 자신의 스킬 1회 발동 시 마법 공격력의 96%만큼 생명력 회복

부가효과 상세내용
- 축복
한번에 입는 피해가 최대 생명력의 40%를 넘을 수 없습니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 받는 회복량 증가
받는 회복량이 36% 증가합니다.
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.
- 마법 공격력 증가(중첩)
마법 공격력이 10% 증가합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "축복 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 0, "applied_effect_ids": ["effect_958f52d64d9bc703"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "권능 (전투당 1회 발동)", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["effect_797368d213ee41cb"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "권능 발동시 시전자 마법 공격력의 135%만큼 보호막 [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 2, "applied_effect_ids": ["effect_c1b68d64fb60437c", "effect_797368d213ee41cb"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "받는 회복량 증가 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 3, "applied_effect_ids": ["effect_5f0c69e3092ef16b"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제", "review_status": "parsed", "section_order": 0, "component_order": 4, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 1, "unit": "턴"}], "source_text": "디버프 해제 시, 행동 제어 면역[1턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 5, "applied_effect_ids": ["effect_d2a66393027f71f2"], "condition_effect_ids": ["effect_1d6ebe85ad6d595d"]}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 디버프 해제 시, 마법 공격력 증가 1중첩[최대 4중첩]", "review_status": "parsed", "section_order": 1, "component_order": 6, "applied_effect_ids": ["effect_c0be3fbfaabf01c0"], "condition_effect_ids": ["effect_1d6ebe85ad6d595d"]}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "회복 추가 : 자신의 스킬 1회 발동 시 마법 공격력의 96%만큼 생명력 회복", "review_status": "parsed", "section_order": 2, "component_order": 7, "applied_effect_ids": ["effect_de755cc2f7308e14"], "condition_effect_ids": []}]' WHERE id = '100556-awakened-passive';
UPDATE hero_skills SET raw_excerpt = '죽음의 일격
[쿨타임] : 108
단일 적군
- 물리 공격력의 158%만큼 5회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 174%
2초월 효과
- 효과 추가 : 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
', components_json = '[{"id": 565, "section": "base", "section_level": null, "section_order": 0, "component_order": 0, "target_side": "enemy", "target_count": null, "target_priority": null, "target_selector_text": "단일 적군", "component_kind": "damage", "attack_type": "physical", "source_text": "물리 공격력의 158%만큼 5회 피해", "review_status": "parsed", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 158, "hit_count": 5, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "physical_attack", "label": "물리 공격력", "percent": 158}], "hits": 5, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"id": 566, "section": "upgrade", "section_level": null, "section_order": 1, "component_order": 1, "target_side": "enemy", "target_count": null, "target_priority": null, "target_selector_text": "단일 적군", "component_kind": "damage", "attack_type": "physical", "source_text": "피해량 상승: 물리 공격력의 174%", "review_status": "parsed", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 174, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "physical_attack", "label": "물리 공격력", "percent": 174}], "hits": 1, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "parsed", "section_order": 2, "component_order": 2, "applied_effect_ids": [], "condition_effect_ids": []}]' WHERE id = '100586-awakened-skill2';
UPDATE hero_skills SET raw_excerpt = '사신난무
[쿨타임] : 108
단일 적군
- 물리 공격력의 158%만큼 5회 피해
- 생명력 30% 이하의 적을 즉시 처형
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 174%
2초월 효과
- 효과 추가 : 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동

부가효과 상세내용
- 처형
일정 생명력 비율 이하의 대상을 즉시 사망시킵니다. (현재 생명력이 시전자 공격력의 120%를 초과하는 대상에게는 효과가 없습니다.)', components_json = '[{"id": 582, "section": "base", "section_level": null, "section_order": 0, "component_order": 0, "target_side": "enemy", "target_count": null, "target_priority": null, "target_selector_text": "단일 적군", "component_kind": "damage", "attack_type": "physical", "source_text": "물리 공격력의 158%만큼 5회 피해", "review_status": "parsed", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 158, "hit_count": 5, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "physical_attack", "label": "물리 공격력", "percent": 158}], "hits": 5, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "생명력 30% 이하의 적을 즉시 처형", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["effect_b56209922de0f51e"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 174, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 물리 공격력의 174%", "review_status": "parsed", "section_order": 1, "component_order": 2, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "parsed", "section_order": 2, "component_order": 3, "applied_effect_ids": [], "condition_effect_ids": []}]' WHERE id = '100586-awakened-other-skill2';
UPDATE hero_skills SET raw_excerpt = '죽음의 경계
모든 아군
- 물리 피해량 증가 [상시]
자신
- 권능 (전투당 1회 발동)
- 권능 발동 시 모든 피해 무효화 (피격 4회)
- 권능 발동 시 각성 게이지 증가 25
- 모든 피해 무효화 [피격 4회]
- 아군 사망 시 각성 게이지 증가 10
- [변신] 상태에서, 적군 2명 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)
ㄴ 변신 전 상태에서도 적군 사망 횟수가 지속적으로 카운트됩니다.
스킬 강화 효과
- 효과 상승: 아군 사망 시 각성 게이지 증가 15
6초월 효과
자신
- 효과 추가 : 아군 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)
- 효과 추가 : 아군 사망 시 치명타 피해 증가 1중첩 [최대 8중첩]

부가효과 상세내용
- 물리 피해량 증가
주는 물리 피해량이 20% 증가합니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 치명타 피해 증가(중첩)
치명타 피해가 16% 증가합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "물리 피해량 증가 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 0, "applied_effect_ids": ["effect_46b3d9b39c5827f7"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "권능 (전투당 1회 발동)", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["effect_797368d213ee41cb"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "권능 발동 시 모든 피해 무효화 (피격 4회)", "review_status": "parsed", "section_order": 0, "component_order": 2, "applied_effect_ids": ["effect_f4f90f6945a0d651"], "condition_effect_ids": ["effect_797368d213ee41cb"]}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "권능 발동 시 각성 게이지 증가 25", "review_status": "parsed", "section_order": 0, "component_order": 3, "applied_effect_ids": ["effect_6f8d1692378c1214"], "condition_effect_ids": ["effect_797368d213ee41cb"]}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 4, "unit": "회"}], "source_text": "모든 피해 무효화 [피격 4회]", "review_status": "parsed", "section_order": 0, "component_order": 4, "applied_effect_ids": ["effect_f4f90f6945a0d651"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "아군 사망 시 각성 게이지 증가 10", "review_status": "parsed", "section_order": 0, "component_order": 5, "applied_effect_ids": ["effect_6f8d1692378c1214"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 1, "unit": "회"}], "source_text": "[변신] 상태에서, 적군 2명 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)", "review_status": "parsed", "section_order": 0, "component_order": 6, "applied_effect_ids": ["effect_f4f90f6945a0d651"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승: 아군 사망 시 각성 게이지 증가 15", "review_status": "parsed", "section_order": 1, "component_order": 7, "applied_effect_ids": ["effect_6f8d1692378c1214"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 1, "unit": "회"}], "source_text": "효과 추가 : 아군 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)", "review_status": "parsed", "section_order": 2, "component_order": 8, "applied_effect_ids": ["effect_f4f90f6945a0d651"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 아군 사망 시 치명타 피해 증가 1중첩 [최대 8중첩]", "review_status": "parsed", "section_order": 2, "component_order": 9, "applied_effect_ids": ["critical_damage_up"], "condition_effect_ids": []}]' WHERE id = '100586-awakened-passive';
UPDATE hero_skills SET raw_excerpt = '섭리의 조율
[쿨타임] : 96
아군(공격형, 마법형)
- 치명타 피해 증가 [3턴 지속]
아군(방어형, 지원형)
- 방어력 증가 [3턴 지속]
아군(만능형)
- 피해량 증가 [3턴 지속]
- 효과 적중 증가 [3턴 지속]
모든 적군
- 피해량 감소 [100% 확률] [3턴 지속]
스킬 강화 효과
모든 적군
- 턴 상승 : 피해량 감소 [4턴 지속]
6초월 효과
아군(공격형, 마법형)
- 턴 상승 : 치명타 피해 증가 [4턴 지속]
아군(방어형, 지원형)
- 턴 상승 : 방어력 증가 [4턴 지속]
아군(만능형)
- 턴 상승 : 피해량 증가 [4턴 지속]
- 턴 상승 : 효과 적중 증가 [4턴 지속]

부가효과 상세내용
- 치명타 피해 증가
치명타 피해가 49% 증가합니다.
- 방어력 증가
방어력이 39% 증가합니다.
- 피해량 증가
주는 피해량이 20% 증가합니다.
- 효과 적중 증가
효과 적중이 19% 증가합니다.
- 피해량 감소
주는 피해량이 16% 감소합니다', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군(공격형, 마법형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "치명타 피해 증가 [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 0, "applied_effect_ids": ["critical_damage_up"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군(방어형, 지원형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "방어력 증가 [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["effect_ec6c50fa28e5b6ba"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군(만능형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "피해량 증가 [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 2, "applied_effect_ids": ["effect_134f240c2fb0210b"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군(만능형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "효과 적중 증가 [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 3, "applied_effect_ids": ["effect_3e17815a5f80ffec"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "피해량 감소 [100% 확률] [3턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 4, "applied_effect_ids": ["effect_de6a487fe32f1c5f"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 4, "unit": "턴"}], "source_text": "턴 상승 : 피해량 감소 [4턴 지속]", "review_status": "parsed", "section_order": 1, "component_order": 5, "applied_effect_ids": ["effect_de6a487fe32f1c5f"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "아군(공격형, 마법형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 4, "unit": "턴"}], "source_text": "턴 상승 : 치명타 피해 증가 [4턴 지속]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 6, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["critical_damage_up"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "아군(방어형, 지원형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 4, "unit": "턴"}], "source_text": "턴 상승 : 방어력 증가 [4턴 지속]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 7, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_ec6c50fa28e5b6ba"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "아군(만능형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 4, "unit": "턴"}], "source_text": "턴 상승 : 피해량 증가 [4턴 지속]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 8, "execution_mode": "conditional_modifier", "trigger_conditions": [], "applied_effect_ids": ["effect_134f240c2fb0210b"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "아군(만능형)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 4, "unit": "턴"}], "source_text": "턴 상승 : 효과 적중 증가 [4턴 지속]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 9, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_3e17815a5f80ffec"], "condition_effect_ids": []}]' WHERE id = '101796-awakened-skill2';
UPDATE hero_skills SET raw_excerpt = '신묘한 지능
자신
- 최대 생명력 비례 막기 확률 증가 [상시]
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
- 아군 역할 지원 [상시]
모든 적군
- 모든 공격력 감소 [상시]
모든 아군
- 자신의 스킬 1회 발동 시 지속 회복 [1턴 지속]
스킬 강화 효과
자신
- 효과 상승 : 부활 시 생명력 100%
2초월 효과
자신
- 효과 추가 : 자신 부활 시 모든 피해 면역 [2턴 지속] (전투당 1회 발동)

부가효과 상세내용
- 최대 생명력 비례 막기 확률 증가
자신의 최대 생명력 수치 1000마다 막기 확률이 3%만큼 증가합니다. 최대 증가 수치 : 33%
- 부활
사망한 대상이 부활합니다.
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.
- 아군 역할 지원
전투 시작 시, 팀에 동일한 역할군이 일정 수 이상 편성되어 있으면 해당 역할군이 1명 더 편성된 것으로 간주됩니다.
- 5인 전투: 동일 역할군 3명 이상
- 3인 전투: 동일 역할군 2명 이상
- 모든 공격력 감소
모든 공격력이 16% 감소합니다.
- 지속 회복
매 턴마다 시전자 최대 생명력의 15%만큼 생명력을 회복합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "최대 생명력 비례 막기 확률 증가 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 0, "applied_effect_ids": ["eff_scale_3ab78570986e"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "사망 시 생명력 80%로 부활 (전투당 1회 발동)", "review_status": "parsed", "section_order": 0, "component_order": 1, "applied_effect_ids": ["resurrection"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "아군 역할 지원 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 2, "applied_effect_ids": ["effect_7ab606f0bc9ab89a"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "모든 공격력 감소 [상시]", "review_status": "parsed", "section_order": 0, "component_order": 3, "applied_effect_ids": ["effect_dbf1dbfc33236d2b"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 1, "unit": "턴"}], "source_text": "자신의 스킬 1회 발동 시 지속 회복 [1턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 4, "applied_effect_ids": ["effect_2ade9a57d161b0a3"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 부활 시 생명력 100%", "review_status": "parsed", "section_order": 1, "component_order": 5, "applied_effect_ids": ["resurrection"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "효과 추가 : 자신 부활 시 모든 피해 면역 [2턴 지속] (전투당 1회 발동)", "review_status": "parsed", "section_order": 2, "component_order": 6, "applied_effect_ids": ["effect_c1fe265182ed904d", "resurrection"], "condition_effect_ids": []}]' WHERE id = '101796-awakened-passive';
UPDATE hero_skills SET raw_excerpt = '초승달 예언가
자신
- 모든 피해 무효화 [피격 4회]
- 자신이 적의 공격에 적중 당할 시 [운명의 실] [3턴 지속] (마법형 3명 이상 편성 시)
모든 적군
- 효과 저항 감소 [상시]
- 자신의 스킬 1회 발동 시 받는 보호막 감소 [100% 확률] [3턴 지속]
스킬 강화 효과
- 효과 상승: 효과 저항 감소 34%
2초월 효과
자신
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 165%만큼 생명력 회복 (전투당 2회 발동)
6초월 효과
자신
- 효과 상승 : 운명의 실 소모 시, 모든 피해 무효화 [피격 4회]
- 효과 추가 : 운명의 실 소모 시, 디버프 해제 3개

부가효과 상세내용
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 운명의 실
운명의 실을 3개 보유할 시, 보유한 운명의 실을 모두 소모한 후 모든 피해 무효화 [피격 2회] 효과를 획득합니다.
ㄴ 운명의 실 효과는 한번의 스킬에 한개만 획득할 수 있습니다. (적의 한번의 공격 이후 발생한 연쇄적 효과로 인한 피격 시 추가로 획득하지 않습니다.)
- 효과 저항 감소
효과 저항이 28% 감소합니다.
- 받는 보호막 감소
받는 보호막량이 60% 감소합니다.
- 디버프 해제
적용 순서대로 디버프를 해제합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 4, "unit": "회"}], "source_text": "모든 피해 무효화 [피격 4회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_f4f90f6945a0d651"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "자신이 적의 공격에 적중 당할 시 [운명의 실] [3턴 지속] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1, "execution_mode": "conditional_effect", "trigger_conditions": [{"type": "ally_role_count_gte", "role": "마법형", "min_count": 3, "label": "편성: 마법형 3명+"}], "applied_effect_ids": ["eff_uniq_413219d5595d"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 저항 감소 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_5f4ab0aecfe0ce6b"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신의 스킬 1회 발동 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "자신의 스킬 1회 발동 시 받는 보호막 감소 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_19543ed47697d356"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승: 효과 저항 감소 34%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_5f4ab0aecfe0ce6b"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 2, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 2회 발동"], "parameters": [], "source_text": "회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 165%만큼 생명력 회복 (전투당 2회 발동)", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_de755cc2f7308e14"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 4, "unit": "회"}], "source_text": "효과 상승 : 운명의 실 소모 시, 모든 피해 무효화 [피격 4회]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 6, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_f4f90f6945a0d651", "eff_uniq_413219d5595d"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 운명의 실 소모 시, 디버프 해제 3개", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 7, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_1d6ebe85ad6d595d", "eff_uniq_413219d5595d"], "condition_effect_ids": []}]' WHERE id = '101686-awakened-passive';
UPDATE hero_skills SET micro_ops_prev_json = micro_ops_json, micro_ops_dirty = 0, micro_ops_comment = '' WHERE id IN ('100556-awakened-awakening', '100556-awakened-basic', '100556-awakened-passive', '100556-awakened-skill1', '100556-awakened-skill2', '100586-awakened-awakening', '100586-awakened-basic', '100586-awakened-other-basic', '100586-awakened-other-skill1', '100586-awakened-other-skill2', '100586-awakened-passive', '100586-awakened-skill1', '100586-awakened-skill2', '100596-awakened-awakening', '100596-awakened-basic', '100596-awakened-passive', '100596-awakened-skill1', '100596-awakened-skill2', '100666-awakened-awakening', '100666-awakened-basic', '100666-awakened-passive', '100666-awakened-skill1', '100666-awakened-skill2', '100676-awakened-awakening', '100676-awakened-basic', '100676-awakened-passive', '100676-awakened-skill1', '100676-awakened-skill2', '101796-awakened-awakening', '101796-awakened-basic', '101796-awakened-passive', '101796-awakened-skill1', '101796-awakened-skill2') AND micro_ops_json LIKE '%"handMade":true%';
