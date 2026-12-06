-- 나무위키(2026-12-05) 대조로 고친 스킬 원문. 13절 '원문에 없음/다름' 영웅 23명 전 형태 대조 결과 다른 곳만.
-- 고친 뒤 0040(분해기 op)을 다시 만들어야 op 에 반영됨.
UPDATE hero_skills SET raw_excerpt = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
- 빙극 [45% 확률] [1턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 60%, 방어력의 70%
- 확률 상승 : 빙극 확률 50%
6초월 효과
- 대상 수 변경 : 빙극 효과 대상 적군 3명
부가효과 상세내용
- 빙극
지속시간 동안 행동할 수 없으며, 적의 공격에 적중 당할 시 빙극 상태가 해제됩니다.
공격한 대상이 피해량의 100%만큼 생명력을 회복하고, 빙극 상태 해제 시 대상 최대 생명력의 60%만큼 방어 무시 피해를 입습니다.
빙결 효과로 간주되며, 빙극 효과가 걸린 상태에서는 빙결 효과에 걸리지 않습니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 50, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "defense", "scaling_label": "방어력", "coefficient_percent": 60, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 50%, 방어력의 60%만큼 1회 피해", "review_status": "parsed", "section_order": 0, "component_order": 0, "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "physical_attack", "label": "물리 공격력", "percent": 50}, {"stat": "defense", "label": "방어력", "percent": 60}], "hits": 1, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 45, "unit": "%"}, {"type": "turns", "value": 1, "unit": "턴"}], "source_text": "빙극 [45% 확률] [1턴 지속]", "review_status": "parsed", "section_order": 0, "component_order": 1, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_11fac016cb11"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 60, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "defense", "scaling_label": "방어력", "coefficient_percent": 70, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 물리 공격력의 60%, 방어력의 70%", "review_status": "parsed", "section_order": 1, "component_order": 6, "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "physical_attack", "label": "물리 공격력", "percent": 60}, {"stat": "defense", "label": "방어력", "percent": 70}], "hits": 1, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "확률 상승 : 빙극 확률 50%", "review_status": "parsed", "section_order": 1, "component_order": 7, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_11fac016cb11"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상 수 변경 : 빙극 효과 대상 적군 3명", "review_status": "parsed", "section_order": 2, "component_order": 8, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_11fac016cb11"], "condition_effect_ids": []}]' WHERE id = '101196-6-basic';
UPDATE hero_skills SET raw_excerpt = '기본 공격
단일 적군
- 마법 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
현재 생명력이 가장 낮은 아군(자신 제외)
- 시전자 최대 생명력의 14%만큼 보호막 [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%, 시전자 최대 생명력의 14%
현재 생명력이 가장 낮은 아군(자신 제외)
- 효과 상승 : 보호막 흡수량이 최대 생명력의 15%
부가효과 상세내용
- 보호막
보호막 수치만큼 피해를 흡수합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 50.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "caster_max_hp", "scaling_label": "시전자 최대 생명력", "coefficient_percent": 12.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0, "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "magic_attack", "label": "마법 공격력", "percent": 50}, {"stat": "caster_max_hp", "label": "시전자 최대 생명력", "percent": 12}], "hits": 1, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "현재 생명력이 가장 낮은 아군(자신 제외)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "시전자 최대 생명력의 14%만큼 보호막 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_c1b68d64fb60437c"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 60.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "caster_max_hp", "scaling_label": "시전자 최대 생명력", "coefficient_percent": 14.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 마법 공격력의 60%, 시전자 최대 생명력의 14%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2, "execution_mode": "unconditional_damage", "trigger_conditions": [], "damage_spec": {"terms": [{"stat": "magic_attack", "label": "마법 공격력", "percent": 60}, {"stat": "caster_max_hp", "label": "시전자 최대 생명력", "percent": 14}], "hits": 1, "traits": [], "scaling_modifiers": [], "is_additional": false}, "applied_effect_ids": [], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "현재 생명력이 가장 낮은 아군(자신 제외)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 보호막 흡수량이 최대 생명력의 15%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 3, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_c1b68d64fb60437c"], "condition_effect_ids": []}]' WHERE id = '101796-6-basic';
UPDATE hero_skills SET raw_excerpt = '벌레의 호흡 봉아의 춤 참된 휘어짐
[쿨타임] : 90
단일 적군(중독 보유 우선)
- 대상이 [중독] 상태일 경우 대상을 제외한 무작위 적군 4명에게 극독 [75% 확률] [1턴 지속]
- 마법 공격력의 340%만큼 1회 관통 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
부가효과 상세내용
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)
- 관통
대상의 피해 면역 효과를 무시합니다.' WHERE id = 'kr-shinobu-6성-skill1';
UPDATE hero_skills SET raw_excerpt = '벌레의 호흡 잠자리의 춤 복안 육각
[쿨타임] : 90
적군 1명(전열 우선)
- 버프 차단 [100% 확률] [3턴 지속]
- 마법 공격력의 98%만큼 6회 관통 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
- 각 공격마다 극독 [25% 확률] [3턴 지속]
부가효과 상세내용
- 버프 차단
버프를 획득할 수 없습니다.
- 관통
대상의 피해 면역 효과를 무시합니다.
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)' WHERE id = 'kr-shinobu-6성-skill2';
UPDATE hero_skills SET raw_excerpt = '대지의 기운
자신
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
- 자신이 적의 공격 1회 적중 당할 시 지룡의 격노 1중첩 [최대 30중첩]
모든 아군
- 막기 확률 증가 [상시]
아군 전열
- 자신의 스킬 1회 발동 시 시전자 물리 공격력의 45% 만큼 보호막 [2턴 지속]
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 100%
- 효과 상승 : 막기 확률 증가 23%
6초월 효과
- 효과 상승 : 지룡의 격노
주는 피해량이 6% 증가 1중첩 [최대 30중첩]
물리 공격력이 6% 증가 1중첩 [최대 30중첩]
부가효과 상세내용
- 부활
사망한 대상이 부활합니다.
- 지룡의 격노
주는 피해량이 2% 증가 1중첩 [최대 30중첩]
물리 공격력이 2% 증가 1중첩 [최대 30중첩]
- 막기 확률 증가
막기 확률이 19% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 80%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0, "execution_mode": "conditional_effect", "trigger_conditions": [{"type": "on_self_death", "label": "자신 사망 시"}], "applied_effect_ids": ["resurrection"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "자신이 적의 공격 1회 적중 당할 시 지룡의 격노 1중첩 [최대 30중첩]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_f2d7a75d6063"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "막기 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_e1227240b753c5af"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군 전열", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신의 스킬 1회 발동 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "자신의 스킬 1회 발동 시 시전자 물리 공격력의 45% 만큼 보호막 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_c1b68d64fb60437c"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 부활 시 생명력 100%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4, "execution_mode": "conditional_effect", "trigger_conditions": [{"type": "on_revive", "label": "부활 시"}], "applied_effect_ids": ["resurrection"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 막기 확률 증가 23%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 5, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_e1227240b753c5af"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 지룡의 격노 주는 피해량이 6% 증가 1중첩 [최대 30중첩], 물리 공격력이 6% 증가 1중첩 [최대 30중첩]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 6, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_f2d7a75d6063"], "condition_effect_ids": []}]' WHERE id = '101826-6-passive';
UPDATE hero_skills SET raw_excerpt = '대지의 기운
자신
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 자신이 적의 공격 1회 적중 당할 시 지룡의 격노 1중첩 [최대 30중첩]
- 자신이 적의 공격 1회 적중 당할 시 각성 게이지 증가 3
- 자신 부활 시 지룡의 격노 10중첩 [최대 30중첩]
모든 아군
- 막기 확률 증가 [상시]
아군 전열
- 자신의 스킬 1회 발동 시 시전자 물리 공격력의 52% 만큼 보호막 [2턴 지속]
6초월 효과
- 효과 상승 : 지룡의 격노
주는 피해량이 6% 증가 1중첩 [최대 30중첩]
물리 공격력이 6% 증가 1중첩 [최대 30중첩]
부가효과 상세내용
- 부활
사망한 대상이 부활합니다.
- 지룡의 격노
주는 피해량이 2% 증가 1중첩 [최대 30중첩]
물리 공격력이 2% 증가 1중첩 [최대 30중첩]
- 막기 확률 증가
막기 확률이 23% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 100%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0, "execution_mode": "conditional_effect", "trigger_conditions": [{"type": "on_self_death", "label": "자신 사망 시"}], "applied_effect_ids": ["resurrection"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "자신이 적의 공격 1회 적중 당할 시 지룡의 격노 1중첩 [최대 30중첩]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_f2d7a75d6063"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "자신이 적의 공격 1회 적중 당할 시 각성 게이지 증가 3", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_6f8d1692378c1214"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신 부활 시"], "parameters": [], "source_text": "자신 부활 시 지룡의 격노 10중첩 [최대 30중첩]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3, "execution_mode": "conditional_effect", "trigger_conditions": [{"type": "on_revive", "label": "부활 시"}], "applied_effect_ids": ["eff_uniq_f2d7a75d6063", "resurrection"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "막기 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_e1227240b753c5af"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "아군 전열", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신의 스킬 1회 발동 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "자신의 스킬 1회 발동 시 시전자 물리 공격력의 52% 만큼 보호막 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_c1b68d64fb60437c"], "condition_effect_ids": []}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 지룡의 격노 주는 피해량이 6% 증가 1중첩 [최대 30중첩], 물리 공격력이 6% 증가 1중첩 [최대 30중첩]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 6, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["eff_uniq_f2d7a75d6063"], "condition_effect_ids": []}]' WHERE id = '101826-awakened-passive';
UPDATE hero_skills SET raw_excerpt = '물의 호흡
자신
- 방어력 비례 막기 확률 증가 [상시]
- 고통 감내 [상시]
- 쿨타임 증가 면역 [3턴 지속]
아군 후열(만능형)
- 방호 [상시]
모든 아군
- 방어력 증가 [상시]
- 자신이 적의 공격 4회 적중 당할 시, 디버프 해제 1개 및 각성 게이지 증가 10
모든 적군
- 치명타 확률 감소 [상시]
6초월 효과
- 효과 추가: 자신의 모든 공격 1회 발동 시 피해량 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 방어력 비례 막기 확률 증가
자신의 방어력 수치 150마다 막기 확률이 3%만큼 증가합니다. 최대 증가 수치 : 33%
- 고통 감내
직접 피해로 인해 자신의 최대 생명력 10% 이상의 피해를 받을 경우 75%의 피해량을 5턴간 나누어 받습니다.
- 쿨타임 증가 면역
쿨타임 증가에 대해 면역 상태가 됩니다.
- 방호
대상이 받는 피해의 35% 만큼 시전자가 대신 받습니다. 대신 받는 피해는 50% 만큼 추가로 감소합니다. 방호로 보호받는 대상은 링크 효과를 받을 수 없습니다.
- 방어력 증가
방어력이 24% 증가합니다.
- 치명타 확률 감소
치명타 확률이 23% 감소합니다.
- 피해량 증가
주는 피해량이 5% 증가합니다.' WHERE id = 'kr-giyu-6성-passive';
UPDATE hero_skills SET raw_excerpt = '물의 호흡
자신
- 방어력 비례 막기 확률 증가 [상시]
- 고통 감내[상시]
- 쿨타임 증가 면역 [3턴 지속]
아군 후열(만능형)
- 방호 [상시]
모든 아군
- 방어력 증가 [상시]
- 자신이 적의 공격 4회 적중 당할 시, 디버프 해제 1개 및 각성 게이지 증가 10
모든 적군
- 치명타 확률 감소 [상시]
6초월 효과
- 효과 추가: 자신의 모든 공격 1회 발동 시 피해량 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 방어력 비례 막기 확률 증가
자신의 방어력 수치 150마다 막기 확률이 3%만큼 증가합니다. 최대 증가 수치 : 33%
- 고통 감내
직접 피해로 인해 자신의 최대 생명력 10% 이상의 피해를 받을 경우 75%의 피해량을 5턴간 나누어 받습니다.
- 쿨타임 증가 면역
쿨타임 증가에 대해 면역 상태가 됩니다.
- 방호
대상이 받는 피해의 35% 만큼 시전자가 대신 받습니다. 대신 받는 피해는 50% 만큼 추가로 감소합니다. 방호로 보호받는 대상은 링크 효과를 받을 수 없습니다.
대상이 받는 피해의 35% 만큼 시전자가 대신 받습니다. 대신 받는 피해는 50% 만큼 추가로 감소합니다. 방호로 보호받는 대상은 링크 효과를 받을 수 없습니다.
- 방어력 증가
방어력이 24% 증가합니다.
- 치명타 확률 감소
치명타 확률이 23% 감소합니다.
- 피해량 증가
주는 피해량이 5% 증가합니다' WHERE id = 'kr-giyu-각성-passive';
UPDATE hero_skills SET raw_excerpt = '벌레의 호흡
자신
- 위장 [2턴 지속]
- 자신이 적의 공격 2회 적중 당할 시, 독 축적 1중첩 [최대 6중첩]
- 자신이 적의 공격 2회 적중 당할 시, 시전자 마법 공격력의 35%만큼 생명력 회복
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 자신 부활 시 위장 [2턴 지속] (전투당 1회 발동)
모든 아군
- 아군이 스킬 2회 발동 시 시전자 마법 공격력의 30% 만큼 생명력 회복
모든 적군
- 받는 회복량 감소 [상시]
- 효과 저항 감소 [상시]
- 자신 사망 시 극독 [100% 확률] [2턴 지속] [2회 부여] [해제 불가]
2초월 효과
- 효과 추가: 치명타 확률 증가 100% [상시]
6초월 효과
- 효과 추가: 독 축적 3중첩 [최대 6중첩]
- 효과 추가: 자신 부활 시 독 축적 3중첩 [최대 6중첩] (전투당 1회 발동)
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격 및 디버프는 확정적으로 빗나갑니다. 적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과가 해제됩니다.
- 독 축적 (중첩)
마법 공격력이 5% 증가합니다.
- 받는 회복량 감소
받는 회복량이 52% 감소합니다.
- 효과 저항 감소
효과 저항이 34% 감소합니다.
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)' WHERE id = 'kr-shinobu-6성-passive';
UPDATE hero_skills SET raw_excerpt = '거미 여왕의 저주
자신
- 위장 [2턴 지속]
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 자신 부활 시 모든 피해 무효화 [피격 4회]
- 자신이 적의 공격에 적중당할 시 [마력 고치] [3턴 지속]
모든 적군
- 효과 저항 감소 [상시]
- 적군 4명 사망 시, [검은 밤의 탄식] 발동 (라운드당 1회 발동)
- 마법 공격력의 95%만큼 2회 관통 피해
- 마비 [55% 확률] [2턴 지속]
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
*해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급
모든 아군
- 아군이 스킬 2회 발동 시 시전자 마법 공격력의 30% 만큼 생명력 회복
6초월 효과
- 효과 상승: 적군 4명 사망 시, [검은 밤의 탄식] 라운드당 발동 최대 횟수 2회
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격 및 디버프는 확정적으로 빗나갑니다.
적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과가 해제됩니다.
- 부활
사망한 대상이 부활합니다.
- 마력 고치
마력 고치를 3개 보유할 시, 보유한 마력 고치를 모두 소모한 후 모든 피해 무효화 [피격 4회]와 모든 행동 제어 해제 효과를 획득합니다.
- 효과 저항 감소
효과 저항이 34% 감소합니다.
- 마비
지속시간 동안 행동할 수 없으며, 막기 확률이 0%로 고정됩니다.
- [표식 : 실타래] (중첩)
대상에게 표식을 남깁니다. 표식이 2 중첩이 될 경우 효과가 발동합니다.
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]' WHERE id = 'kr-bael-각성-passive';
UPDATE hero_skills SET raw_excerpt = '죽음의 경계
모든 아군
- 물리 피해량 증가 [상시]
자신
- 권능 (전투당 1회 발동)
- 권능 발동 시 모든 피해 무효화 (피격 4회)
- 권능 발동 시 각성 게이지 증가 25
- 모든 피해 무효화 [피격 4회]
- 아군 사망 시 각성 게이지 증가 10
- 아군 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)
- 아군 사망 시 치명타 피해 증가 1중첩 [최대 8중첩]
- [변신] 상태에서, 적군 2명 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회)
ㄴ 변신 전 상태에서도 적군 사망 횟수가 지속적으로 카운트됩니다.
스킬 강화 효과
- 효과 상승: 아군 사망 시 각성 게이지 증가 15
부가효과 상세내용
- 물리 피해량 증가
주는 물리 피해량이 20% 증가합니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 치명타 피해 증가(중첩)
치명타 피해가 16% 증가합니다.' WHERE id = '100586-awakened-passive';
