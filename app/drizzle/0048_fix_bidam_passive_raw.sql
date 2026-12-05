-- 비담 6성 패시브(화랑의 후예) 원문: 물리 피해량 증가는 '스킬 1회'가 아니라 '모든 공격 3회 발동 시', 회복도 '발동 시' (사용자 제공 2026-12-05)
-- 고친 뒤 0040(분해기 op)을 다시 만들어야 op 에 반영됨.
UPDATE hero_skills SET raw_excerpt = '화랑의 후예
자신
- 자신의 모든 공격 3회 발동 시 물리 피해량 증가 [3턴 지속]
- 자신의 모든 공격 3회 발동 시 시전자 물리 공격력의 50% 만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 물리 피해량 증가 효과 35%
- 회복량 상승 : 생명력 회복량이 물리 공격력의 55%
부가효과 상세내용
- 물리 피해량 증가
주는 물리 피해량이 29% 증가합니다.', components_json = '[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신의 모든 공격 3회 발동 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "자신의 모든 공격 3회 발동 시 물리 피해량 증가 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0, "execution_mode": "conditional_modifier", "trigger_conditions": [], "applied_effect_ids": ["effect_46b3d9b39c5827f7"], "condition_effect_ids": []}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신의 모든 공격 3회 발동 시"], "parameters": [], "source_text": "자신의 모든 공격 3회 발동 시 시전자 물리 공격력의 50% 만큼 생명력 회복", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_de755cc2f7308e14"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 물리 피해량 증가 효과 35%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2, "execution_mode": "conditional_modifier", "trigger_conditions": [], "applied_effect_ids": ["effect_46b3d9b39c5827f7"], "condition_effect_ids": []}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "회복량 상승 : 생명력 회복량이 물리 공격력의 55%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 3, "execution_mode": "unconditional_effect", "trigger_conditions": [], "applied_effect_ids": ["effect_de755cc2f7308e14"], "condition_effect_ids": []}]'
WHERE id = '100706-6-passive' AND raw_excerpt LIKE '%자신의 스킬 1회 발동 시 물리 피해량 증가%';
