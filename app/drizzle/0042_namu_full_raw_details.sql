-- 나무위키 스킬 표 전체(부가효과 상세내용 포함)로 원문 갱신 28개 (2026-12-05)
-- 나무위키가 DB 원문 줄을 모두 포함하는 스킬만 (구성요소는 같은 줄이면 기존 칸 유지).
-- 제외: 밀리아(나무위키 옛 표기), 토미오카 기유(DB 에 방호 설명이 더 있음). 바엘·이브·쥬다스 6성은 나무위키 문서 없음
UPDATE hero_skills SET raw_excerpt = '기본 공격
단일 공격
- 물리 공격력의 100%만큼 1회 피해
- 출혈 [40% 확률] [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 확률 상승 : 출혈 확률 50%
부가효과 상세내용
- 출혈
매 턴마다 시전자 공격력의 60% 관통 피해를 입습니다. 대상에게 적용 중인 출혈 개수에 따라 피해량이 증가하며, 최대5개까지 증가합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":100,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 100%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":100}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":40,"unit":"%"},{"type":"turns","value":2,"unit":"턴"}],"source_text":"출혈 [40% 확률] [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_71d859d83cef2666"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":120,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 120%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":120}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"확률 상승 : 출혈 확률 50%","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_71d859d83cef2666"],"condition_effect_ids":[]}]' WHERE id = '101866-6-basic';
UPDATE hero_skills SET raw_excerpt = '전창의 비
[쿨타임] : 104
적군 4명
- 물리 공격력의 25%, 방어력의 27%만큼 2회 관통 피해
- 각 공격마다 화상 [40% 확률] [2턴 지속]
- 치명타 확률 감소 [100% 확률] [3턴 지속]
- 약점 공격 확률 감소 [100% 확률] [3턴 지속]
스킬 강화 효과
- 효과 상승: 치명타 확률 감소 25%
- 효과 상승: 약점 공격 확률 감소 30%
2초월 효과
- 턴 상승: 치명타 확률 감소 [4턴 지속]
- 턴 상승: 약점 공격 확률 감소 [4턴 지속]
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- 화상
매 턴마다 시전자 공격력의 80% 피해를 입힙니다.
- 치명타 확률 감소
치명타 확률이 19% 감소합니다.
- 약점 공격 확률 감소
약점 공격 확률이 22% 감소합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":25,"hit_count":2,"attack_forms":["pierce"]},{"scaling_stat":"defense","scaling_label":"방어력","coefficient_percent":27,"hit_count":2,"attack_forms":["pierce"]}],"attack_forms":["pierce"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 25%, 방어력의 27%만큼 2회 관통 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":25},{"stat":"defense","label":"방어력","percent":27}],"hits":2,"traits":["관통"],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["pierce"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":40,"unit":"%"},{"type":"turns","value":2,"unit":"턴"}],"source_text":"각 공격마다 화상 [40% 확률] [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_447e879f7338c52c"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":3,"unit":"턴"}],"source_text":"치명타 확률 감소 [100% 확률] [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d031c12bf6fdd5d5"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":3,"unit":"턴"}],"source_text":"약점 공격 확률 감소 [100% 확률] [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승: 치명타 확률 감소 25%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d031c12bf6fdd5d5"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승: 약점 공격 확률 감소 30%","review_status":"namu-table-parsed","section_order":1,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":4,"unit":"턴"}],"source_text":"턴 상승: 치명타 확률 감소 [4턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d031c12bf6fdd5d5"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":4,"unit":"턴"}],"source_text":"턴 상승: 약점 공격 확률 감소 [4턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":7,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]}]' WHERE id = '101696-6-skill1';
UPDATE hero_skills SET raw_excerpt = '준비된 병략
자신
- 방어력 증가 [상시]
- 자신이 적의 공격 3회에 적중당할 시, 시전자 방어력의 40%만큼 생명력 회복 및 시전자 방어력의 45%만큼 보호막 [2턴 지속]
아군 후열(만능형)
- 방호 [상시]
적군 3명
- 아군이 적의 공격에 5회 적중당할 경우 아래 효과 부여
- 1,485만큼 1회 관통 고정 피해
- 화상 [35% 확률] [2턴 지속]
스킬 강화 효과
- 효과 상승: 방어력 증가 39%
- 효과 상승: 보호막 흡수량이 방어력의 55%
6초월 효과
아군 후열(만능형)
- 효과 추가: 자신이 적의 공격에 3회 적중당할 시, 시전자 방어력의 45%만큼 보호막 [2턴 지속]
부가효과 상세내용
- 방어력 증가
방어력이 31% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 방호
대상이 받는 피해의 35%만큼 시전자가 대신 받습니다. 대신 받는 피해는 50%만큼 추가로 감소합니다. 방호로 보호받는 대상은 링크 효과를 받을 수 없습니다.
- 관통
대상의 피해 면역 효과를 무시합니다.
- 화상
매 턴마다 시전자 공격력의 80% 피해를 입힙니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"방어력 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_ec6c50fa28e5b6ba"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["자신이 적의 공격 3회에 적중당할 시"],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"자신이 적의 공격 3회에 적중당할 시, 시전자 방어력의 40%만큼 생명력 회복 및 시전자 방어력의 45%만큼 보호막 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14","effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"아군 후열(만능형)","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"방호 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_81562a17b7bef395"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":["pierce","fixed_damage"],"status_effects":[],"conditions":["- 아군이 적의 공격에 5회 적중당할 경우"],"parameters":[],"source_text":"1,485만큼 1회 관통 고정 피해","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"fixed","label":"고정 피해","flat":1485}],"hits":1,"traits":["관통","고정 피해"],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_d35bbeb51e7261c2","pierce"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["- 아군이 적의 공격에 5회 적중당할 경우"],"parameters":[{"type":"probability","value":35,"unit":"%"},{"type":"turns","value":2,"unit":"턴"}],"source_text":"화상 [35% 확률] [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_447e879f7338c52c"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승: 방어력 증가 39%","review_status":"namu-table-parsed","section_order":1,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_ec6c50fa28e5b6ba"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승: 보호막 흡수량이 방어력의 55%","review_status":"namu-table-parsed","section_order":1,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"아군 후열(만능형)","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"효과 추가: 자신이 적의 공격에 3회 적중당할 시, 시전자 방어력의 45%만큼 보호막 [2턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":7,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]}]' WHERE id = '101696-6-passive';
UPDATE hero_skills SET raw_excerpt = '강자 사냥
[쿨타임] : 84
적군 3명
- 물리 공격력의 130%만큼 1회 피해
- 실명 [100% 확률] [4턴 지속]
자신
- 도발 [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 155%
자신
- 효과 추가 : 물리 피해 면역 [2턴 지속]
2초월 효과
- 효과 추가 : 방어 무시
부가효과 상세내용
- 도발
적을 도발해 대부분의 적대적 공격에 대한 타겟이 됩니다.
진영 내 한명만 도발 혹은 집중 공격을 보유할 수 있습니다.
- 실명
지속시간 동안 기본 공격, 반격, 협공이 반드시 빗나갑니다.
- 물리 피해 면역
물리 피해에 대해 면역 상태가 됩니다.
- 방어 무시
대상의 방어력을 40% 무시합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":130,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 130%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":130}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":4,"unit":"턴"}],"source_text":"실명 [100% 확률] [4턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_244daea647c10907"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"도발 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_73bf6c1628dcef66"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":155,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 155%","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":155}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"효과 추가 : 물리 피해 면역 [2턴 지속]","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1fe265182ed904d"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가 : 방어 무시","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":[]}]' WHERE id = '101296-6-skill1';
UPDATE hero_skills SET raw_excerpt = '은신
자신
- 위장 [2턴 지속]
- 물리 공격력 증가 [3턴 지속]
스킬 강화 효과
- 위장 [3턴 지속]
6초월 효과
- 효과 상승 : 물리 공격력 증가 31%
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격은 확장적으로 빗나갑니다. 적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과가 해제됩니다.
- 물리 공격력 증가
물리 공격력이 25% 증가합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"위장 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"물리 공격력 증가 [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["physical_attack_up"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"위장 [3턴 지속]","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 물리 공격력 증가 31%","review_status":"namu-table-parsed","section_order":2,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["physical_attack_up"],"condition_effect_ids":[]}]' WHERE id = '101186-6-passive';
UPDATE hero_skills SET raw_excerpt = '달빛의 심판
[쿨타임] : 80
모든 적군
- 마법 공격력의 30%, 시전자 최대 생명력의 7%만큼 2회 피해
- 즉사 [25% 확률] [3턴 지속]
스킬 강화 효과
피해량 상승 : 마법 공격력의 37%, 시전자 최대 생명력의 10%
확률 상승 : 즉사 확률 35%
부가효과 상세내용
- 즉사
매턴마다 대상 현재 생명력에 20%의 피해를 입으며, 마지막 턴에는 즉시 사망합니다. 즉사 2회 중첩 시 즉시 사망합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":30,"hit_count":2,"attack_forms":[]},{"scaling_stat":"caster_max_hp","scaling_label":"시전자 최대 생명력","coefficient_percent":7,"hit_count":2,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"마법 공격력의 30%, 시전자 최대 생명력의 7%만큼 2회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":30},{"stat":"caster_max_hp","label":"시전자 최대 생명력","percent":7}],"hits":2,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":25,"unit":"%"},{"type":"turns","value":3,"unit":"턴"}],"source_text":"즉사 [25% 확률] [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_b85af0ca37a54e10"],"condition_effect_ids":[]}]' WHERE id = '101226-6-skill1';
UPDATE hero_skills SET raw_excerpt = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
(현재 생명력이 가장 낮은 아군(자신 제외))
회복 추가 : 시전자 최대 생명력의 7%만큼 생명력 회복', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":100,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"마법 공격력의 100%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":100}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":120,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 마법 공격력의 120%","review_status":"namu-table-parsed","section_order":1,"component_order":1,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":120}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]}]' WHERE id = '100726-6-basic';
UPDATE hero_skills SET raw_excerpt = '호신용 총
[쿨타임] : 72
공격력이 가장 높은 적군
- 물리 공격력의 95%만큼 3회 피해
- 실명 [100% 확률] [3턴 지속]
스킬 강화 효과
- 턴 상승 : 실명 지속 4턴
- 효과 추가 : 물리 취약 [100% 확률] [5턴 지속]
부가효과 상세내용
- 실명
지속시간 동안 기본 공격, 반격, 협공이 반드시 빗나갑니다.
- 물리 취약
받는 물리 피해가 29% 증가합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"공격력이 가장 높은 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":95,"hit_count":3,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 95%만큼 3회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":95}],"hits":3,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"공격력이 가장 높은 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":3,"unit":"턴"}],"source_text":"실명 [100% 확률] [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_244daea647c10907"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"공격력이 가장 높은 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":4,"unit":"턴"}],"source_text":"턴 상승 : 실명 지속 4턴","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_244daea647c10907"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"공격력이 가장 높은 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":5,"unit":"턴"}],"source_text":"효과 추가 : 물리 취약 [100% 확률] [5턴 지속]","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_502f9908890f1fc2"],"condition_effect_ids":[]}]' WHERE id = '100946-6-skill1';
UPDATE hero_skills SET raw_excerpt = '사신의 딸
자신
- 위장 [2턴 지속]
- 협공 [25% 확률] [상시]
협공 발동 시 단일 적군
- 물리 공격력의 100%만큼 1회 피해
적군 3명
- 자신의 모든 공격 3회 발동 시 1,285만큼 1회 관통 고정 피해
스킬 강화 효과
- 확률 상승: 협공 확률 30%
2초월 효과
- 피해량 상승: 고정 피해 1485
6초월 효과
자신
효과 추가: 자신의 모든 공격 2회 발동 시 모든 피해 무효화 [피격 1회]
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격은 확장적으로 빗나갑니다. 적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과가 해제됩니다.
- 협공
아군이 기본 공격 시 동일 대상을 공격해 피해를 줍니다.
- 관통
대상의 피해 면역 효과를 무시합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"위장 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":25,"unit":"%"},{"type":"duration","value":"상시","unit":""}],"source_text":"협공 [25% 확률] [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_8e04b3363befa02a"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"협공 발동 시 단일 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":100,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 100%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":100}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":["pierce","fixed_damage"],"status_effects":[],"conditions":["자신의 모든 공격 3회 발동 시"],"parameters":[],"source_text":"자신의 모든 공격 3회 발동 시 1,285만큼 1회 관통 고정 피해","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"conditional_damage","trigger_conditions":[{"type":"on_self_attack_count","count":3,"label":"자신 공격 3회 발동 시"}],"damage_spec":{"terms":[{"stat":"fixed","label":"고정 피해","flat":1285}],"hits":1,"traits":["관통","고정 피해"],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_d35bbeb51e7261c2","pierce"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"확률 상승: 협공 확률 30%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_8e04b3363befa02a"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"enemy","target_selector_text":"협공 발동 시 단일 적군","component_kind":"effect","damage_components":[],"attack_forms":["fixed_damage"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승: 고정 피해 1485","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d35bbeb51e7261c2"],"condition_effect_ids":[]}]' WHERE id = '100916-6-passive';
UPDATE hero_skills SET raw_excerpt = '태전포화
[쿨타임] : 70
적군 3명
- 물리 공격력의 175%만큼 1회 피해
- 출혈 폭발 120% 피해 [최대 3개]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 205%
6초월 효과
- 피해량 상승 : 출혈 폭발 위력 150%
부가효과 상세내용
- 출혈 폭발
대상에게 적용된 출혈 효과를 폭발시켜 피해를 입힙니다. 출혈 효과의 개수와 남은 턴에 비례하여 피해를 입히며 효과는 소모됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":175,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 175%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":175}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"출혈 폭발 120% 피해 [최대 3개]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_new_09ad108f6959"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":205,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 205%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":205}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 출혈 폭발 위력 150%","review_status":"namu-table-parsed","section_order":2,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_new_09ad108f6959"],"condition_effect_ids":[]}]' WHERE id = '100706-6-skill2';
UPDATE hero_skills SET raw_excerpt = '해적왕의 위엄
모든 아군
- 마비 면역 [2턴 지속]
- 자신이 기본 공격 1회 발동 시 마비 면역 [2턴 지속]
스킬 강화 효과
자신
회복 추가 : 자신의 스킬 1회 발동 시 마법 공격력의 90%만큼 생명력 회복
2초월 효과
아군 후열
효과 추가 : 물리 감쇄 [상시]
부가효과 상세내용
- 마비 면역
마비 상태에 대해 면역 상태가 됩니다.
- 물리 감쇄
받는 물리 피해량이 22% 감소합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"마비 면역 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_ee2503f98601e94f"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["자신이 기본 공격 1회 발동 시"],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"자신이 기본 공격 1회 발동 시 마비 면역 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_ee2503f98601e94f"],"condition_effect_ids":[]}]' WHERE id = '100796-6-passive';
UPDATE hero_skills SET raw_excerpt = '미후분신술
자신
- 권능 (전투당 1회 발동)
- 권능 발동 시 시전자 마법 공격력의 135%만큼 보호막 [3턴 지속]
- 공격력 비례 방어력 증가 [상시]
- 자신이 적의 공격에 적중 당할 시 스킬 쿨타임 감소 10초
모든 아군
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 35%만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 마법 공격력의 155%
- 회복량 상승 : 생명력 회복량이 마법 공격력의 55%
2초월 효과
모든 아군
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 95%만큼 생명력 회복
(전투당 1회 발동)
부가효과 상세내용
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 공격력 비례 방어력 증가
자신의 공격력 수치 300마다 방어력이 125만큼 증가합니다.
최대 증가 수치 : 1,125
- 스킬 쿨타임 감소
현재 활성화된 스킬의 쿨타임만 감소 효과가 적용됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동"],"parameters":[],"source_text":"권능 (전투당 1회 발동)","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_797368d213ee41cb"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["권능 발동 시"],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"권능 발동 시 시전자 마법 공격력의 135%만큼 보호막 [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"on_guts_trigger","label":"권능 발동 시"}],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":["effect_797368d213ee41cb"]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"공격력 비례 방어력 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_scale_21c3c552f33d"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"자신이 적의 공격에 적중 당할 시 스킬 쿨타임 감소 10초","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_14d45945c85f268e"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["자신의 스킬 1회 발동 시"],"parameters":[],"source_text":"자신의 스킬 1회 발동 시 시전자 마법 공격력의 35%만큼 생명력 회복","review_status":"namu-table-parsed","section_order":0,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 보호막 흡수량이 마법 공격력의 155%","review_status":"namu-table-parsed","section_order":1,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"회복량 상승 : 생명력 회복량이 마법 공격력의 55%","review_status":"namu-table-parsed","section_order":1,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 95%만큼 생명력 회복","review_status":"namu-table-parsed","section_order":2,"component_order":7,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]}]' WHERE id = '101476-6-passive_2';
UPDATE hero_skills SET raw_excerpt = '빛의 심판
[쿨타임] : 70
적군 3명
- 마법 공격력의 120%만큼 1회 피해
- 실명 [75% 확률] [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 145%
6초월 효과
- 효과 추가 : 빗나감 확률 증가 [100% 확률] [3턴 지속]
부가효과 상세내용
- 실명
지속시간 동안 기본 공격, 반격, 협공이 반드시 빗나갑니다.
- 빗나감 확률 증가
공격이 빗나갈 확률이 44% 증가합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":120,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"마법 공격력의 120%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":120}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":75,"unit":"%"},{"type":"turns","value":2,"unit":"턴"}],"source_text":"실명 [75% 확률] [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_244daea647c10907"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":145,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 마법 공격력의 145%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":145}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"적군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":3,"unit":"턴"}],"source_text":"효과 추가 : 빗나감 확률 증가 [100% 확률] [3턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["miss_up"],"condition_effect_ids":[]}]' WHERE id = '100656-6-skill1';
UPDATE hero_skills SET raw_excerpt = '지혜의 눈동자
자신
- 약점 공격 확률 증가 [상시]
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 115%만큼 보호막 [3턴 지속]
스킬 강화 효과
- 효과 상승 : 약점 공격 확률 증가 80%
- 효과 상승 :보호막 흡수량이 마법 공격력의 135%
부가효과 상세내용
- 약점 공격 확률 증가
약점 공격 확률이 70% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"약점 공격 확률 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["자신의 스킬 1회 발동 시"],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"자신의 스킬 1회 발동 시 시전자 마법 공격력의 115%만큼 보호막 [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 약점 공격 확률 증가 80%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 :보호막 흡수량이 마법 공격력의 135%","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]}]' WHERE id = '100996-6-passive';
UPDATE hero_skills SET raw_excerpt = '빛의 일갈
[쿨타임] : 104
모든 적군
- 마법 공격력의 20%, 시전자 최대 생명력의 5%만큼 2회 피해
아군 (자신, 마법형)
- 시전자 최대 생명력의 19%만큼 보호막 [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 22%, 시전자 최대 생명력의 6%
– 효과 상승 : 보호막 흡수량이 최대 생명력의 23%
2초월 효과
아군 (자신, 마법형)
- 효과 추가 : 디버프 해제 2개
부가효과 상세내용
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 디버프 해제
적용 순서대로 디저프를 해제합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":20,"hit_count":2,"attack_forms":[]},{"scaling_stat":"caster_max_hp","scaling_label":"시전자 최대 생명력","coefficient_percent":5,"hit_count":2,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"마법 공격력의 20%, 시전자 최대 생명력의 5%만큼 2회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":20},{"stat":"caster_max_hp","label":"시전자 최대 생명력","percent":5}],"hits":2,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"아군 (자신, 마법형)","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"시전자 최대 생명력의 19%만큼 보호막 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":22,"hit_count":1,"attack_forms":[]},{"scaling_stat":"caster_max_hp","scaling_label":"시전자 최대 생명력","coefficient_percent":6,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 마법 공격력의 22%, 시전자 최대 생명력의 6%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":22},{"stat":"caster_max_hp","label":"시전자 최대 생명력","percent":6}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"아군 (자신, 마법형)","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가 : 디버프 해제 2개","review_status":"namu-table-parsed","section_order":2,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_1d6ebe85ad6d595d"],"condition_effect_ids":[]}]' WHERE id = '101266-6-skill2';
UPDATE hero_skills SET raw_excerpt = '만월화차 맹호전
[쿨타임] : 136
모든 적군
- 마법 공격력의 70%, 대상 최대 생명력의 7%만큼 2회 피해
(생명력 비례 피해는 시전자 공격력의 75% 제한)
(대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 피해량 상승: 마법 공격력의 80%, 대상 최대 생명력의 9%
6초월 효과
- 효과 추가: 방어 무시 65%
부가효과 상세내용
- 방어 무시
대상의 방어력을 65% 무시합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":70,"hit_count":2,"attack_forms":[]},{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":7,"hit_count":2,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"마법 공격력의 70%, 대상 최대 생명력의 7%만큼 2회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":70},{"stat":"target_max_hp","label":"대상 최대 생명력","percent":7}],"hits":2,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"magic_attack","scaling_label":"마법 공격력","coefficient_percent":80,"hit_count":1,"attack_forms":[]},{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":9,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승: 마법 공격력의 80%, 대상 최대 생명력의 9%","review_status":"namu-table-parsed","section_order":1,"component_order":1,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"magic_attack","label":"마법 공격력","percent":80},{"stat":"target_max_hp","label":"대상 최대 생명력","percent":9}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가: 방어 무시 65%","review_status":"namu-table-parsed","section_order":2,"component_order":2,"execution_mode":"conditional_modifier","trigger_conditions":[],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":[]}]' WHERE id = '101776-6-skill2';
UPDATE hero_skills SET raw_excerpt = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 17% 만큼 생명력 회복
스킬 강화 효과
단일 적군
- 효과 추가: 전투 시작 시 아군에 방어헝, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [50% 확률] 1중첩 [최대 2중첩]
부가효과 상세내용
- [표식: 에네르게이아의 포화]
대상에게 표식을 남깁니다.
표식이 2 중첩이 될 경우 효과가 발동합니다.
대상: 턴제 버프 감소 1턴 [100% 확률]
자신: 물리 피해량 증가 1중첩 [최대 5중첩]
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 물리 피해량 증가 (중첩)
주는 물리 피해량이 10% 증가합니다.
- 방어 무시
대상의 방어력을 65% 무시합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":100,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 100%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":100}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군","component_kind":"effect","damage_components":[],"attack_forms":["ignore_defense"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"conditional_modifier","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":2,"label":"[표식: 에네르게이아의 포화] 2중첩+"}],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 17% 만큼 생명력 회복","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":1,"label":"[표식: 에네르게이아의 포화] 1중첩+"}],"applied_effect_ids":["effect_750219b8748c346c"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":50,"unit":"%"}],"source_text":"효과 추가: 전투 시작 시 아군에 방어헝, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [50% 확률] 1중첩 [최대 2중첩]","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"ally_role_each_gte","roles":["방어헝","지원형"],"min_each":1,"label":"편성: 방어헝·지원형 각 1명+"}],"applied_effect_ids":["eff_uniq_82928f471e78"],"condition_effect_ids":[]}]' WHERE id = '101466-6-basic';
UPDATE hero_skills SET raw_excerpt = '강고한 검격
[쿨타임] : 96
모든 적군
- 전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [100% 확률] 1중첩 [최대 2중첩]
- 물리 공격력의 57%만큼 2회 관통 피해
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환
- 대상의 턴제 버프 감소 2턴 [100% 확률]
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복
스킬 강화 효과
- 피해량 상승: 물리 공격력의 67%
6초월 효과
모든 적군
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- [표식: 에네르게이아의 포화]
대상에게 표식을 남깁니다.
표식이 2 중첩이 될 경우 효과가 발동합니다.
대상: 턴제 버프 감소 1턴 [100% 확률]
자신: 물리 피해량 증가 1중첩 [최대 5중첩]
- 물리 피해량 증가 (중첩)
주는 물리 피해량이 10% 증가합니다.
- 관통
대상의 피해 면역 효과를 무시합니다.
- 방어 무시
대상의 방어력을 65% 무시합니다.
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"}],"source_text":"전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [100% 확률] 1중첩 [최대 2중첩]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"ally_role_each_gte","roles":["방어형","지원형"],"min_each":1,"label":"편성: 방어형·지원형 각 1명+"}],"applied_effect_ids":["eff_uniq_82928f471e78"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":57,"hit_count":2,"attack_forms":["pierce"]}],"attack_forms":["pierce"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 57%만큼 2회 관통 피해","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":57}],"hits":2,"traits":["관통"],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["pierce"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":["ignore_defense"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"conditional_modifier","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":2,"label":"[표식: 에네르게이아의 포화] 2중첩+"}],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":2,"unit":"턴"}],"source_text":"대상의 턴제 버프 감소 2턴 [100% 확률]","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_1f79413bfee5fb78"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복","review_status":"namu-table-parsed","section_order":0,"component_order":4,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":1,"label":"[표식: 에네르게이아의 포화] 1중첩+"}],"applied_effect_ids":["effect_750219b8748c346c"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":67,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승: 물리 공격력의 67%","review_status":"namu-table-parsed","section_order":1,"component_order":5,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":67}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가: 약점 공격 확률 100% 추가 적용","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]}]' WHERE id = '101466-6-skill1';
UPDATE hero_skills SET raw_excerpt = '작전명 : 섬멸
[쿨타임] : 96
모든 적군
- 전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [100% 확률] 1중첩 [최대 2중첩]
- 물리 공격력의 77%만큼 2회 피해
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복
스킬 강화 효과
- 피해량 상승: 물리 공격력의 90%
6초월 효과
모든 적군
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- [표식: 에네르게이아의 포화]
대상에게 표식을 남깁니다.
표식이 2 중첩이 될 경우 효과가 발동합니다.
대상: 턴제 버프 감소 1턴 [100% 확률]
자신: 물리 피해량 증가 1중첩 [최대 5중첩]
- 물리 피해량 증가 (중첩)
주는 물리 피해량이 10% 증가합니다.
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 방어 무시
대상의 방어력을 65% 무시합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"}],"source_text":"전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시, [표식: 에네르게이아의 포화] [100% 확률] 1중첩 [최대 2중첩]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"ally_role_each_gte","roles":["방어형","지원형"],"min_each":1,"label":"편성: 방어형·지원형 각 1명+"}],"applied_effect_ids":["eff_uniq_82928f471e78"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":77,"hit_count":2,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 77%만큼 2회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":77}],"hits":2,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":["ignore_defense"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우 방어 무시 피해로 전환","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"conditional_modifier","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":2,"label":"[표식: 에네르게이아의 포화] 2중첩+"}],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"target_mark_stacks_gte","mark":"표식: 에네르게이아의 포화","min_stacks":1,"label":"[표식: 에네르게이아의 포화] 1중첩+"}],"applied_effect_ids":["effect_750219b8748c346c"],"condition_effect_ids":["eff_uniq_82928f471e78"]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":90,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승: 물리 공격력의 90%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":90}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가: 약점 공격 확률 100% 추가 적용","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]}]' WHERE id = '101466-6-skill2';
UPDATE hero_skills SET raw_excerpt = '한 방이면 끝!
[쿨타임] : 80
적군 4명
- 물리 공격력의 125%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 150%
자신
- 효과 추가 : 행동 제어 면역 [3턴 지속]
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":125,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 125%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":125}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":150,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 150%","review_status":"namu-table-parsed","section_order":1,"component_order":1,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":150}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"효과 추가 : 행동 제어 면역 [3턴 지속]","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d2a66393027f71f2"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"행동 제어 면역","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_d2a66393027f71f2"],"condition_effect_ids":[]}]' WHERE id = '101306-6-skill1';
UPDATE hero_skills SET raw_excerpt = '전투의 희열
자신
- 고통 감내 [상시]
- 막기 확률 증가 [상시]
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
스킬 강화 효과
- 효과 상승 : 막기 확률 증가 60%
- 효과 상승 : 부활 시 생명력 100%
6초월 효과
- 효과 추가 : 치명타 확률 증가 [상시]
부가효과 상세내용
- 고통 감내
직접 피해로 인해 자신의 최대 생명력 10%이상의 피해를 받을 경우 75%의 피해량을 5턴간 나누어 받습니다.
- 막기 확률 증가
막기 확률이 50% 증가합니다.
- 부활
사망한 대상이 부활합니다.
- 치명타 확률 증가
치명타 확률이 100% 증가합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"고통 감내 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_uniq_fb49addbb289"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"막기 확률 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_e1227240b753c5af"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동","사망 시"],"parameters":[],"source_text":"사망 시 생명력 80%로 부활 (전투당 1회 발동)","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"on_self_death","label":"자신 사망 시"}],"applied_effect_ids":["resurrection"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 막기 확률 증가 60%","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_e1227240b753c5af"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 부활 시 생명력 100%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"on_revive","label":"부활 시"}],"applied_effect_ids":["resurrection"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"효과 추가 : 치명타 확률 증가 [상시]","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["critical_rate_up"],"condition_effect_ids":[]}]' WHERE id = '101306-6-passive';
UPDATE hero_skills SET raw_excerpt = '은신
자신
- 위장 [2턴 지속]
스킬 강화 효과
- 턴 상승 : 위장 지속 3턴
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격은 확정적으로 빗나갑니다. 적이 공격할 대상이 위장한 영웅 외에도 없을 경우 위장 효과가 해제합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"위장 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"턴 상승 : 위장 지속 3턴","review_status":"namu-table-parsed","section_order":1,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]}]' WHERE id = '100926-6-passive';
UPDATE hero_skills SET raw_excerpt = '저격자세
[쿨타임] : 60
자신
- 저격 자세 [6턴 지속]
- 치명타 확률 증가 [6턴 지속]
- 위장 [2턴 지속]
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 45%
- 피해량 상승 : 물리 공격력의 440%
6초월 효과
- 턴 상승 : 저격 자세 지속 12턴
- 턴 상승 : 치명타 확률 증가 지속 12턴
부가효과 상세내용
- 저격 자세
[저격 자세]에서 [연사]로 스킬이 변환됩니다. 버프 유지 시간 동안 스킬 변환이 유지됩니다.
- 치명타 확률 증가
치명타 확률이 37% 증가합니다.
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격은 확정적으로 빗나갑니다. 적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과 해제됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":6,"unit":"턴"}],"source_text":"저격 자세 [6턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":6,"unit":"턴"}],"source_text":"치명타 확률 증가 [6턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["critical_rate_up"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"위장 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 치명타 확률 증가 45%","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["critical_rate_up"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":440,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 440%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":440}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":12,"unit":"턴"}],"source_text":"턴 상승 : 저격 자세 지속 12턴","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":12,"unit":"턴"}],"source_text":"턴 상승 : 치명타 확률 증가 지속 12턴","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["critical_rate_up"],"condition_effect_ids":[]}]' WHERE id = '100746-6-skill1';
UPDATE hero_skills SET raw_excerpt = '영혼 흡수
자신
- 시전자 물리 공격력의 160%만큼 보호막 [3턴 지속]
- 사망 시 불사 상태로 부활 [2턴 지속] (전투당 1회 발동)
모든 아군
- 적 사망 후 시전자 물리 공격력의 20% 만큼 생명력 회복
스킬 강화 효과
- 턴 상승 : 불사 지속 3턴
2초월 효과
자신
효과 추가 : 불사 발동 시 스킬 쿨타임 초기화
부가효과 상세내용
- 불사
지속하는 동안 생명력이 1로 고정되며, 만료 시 사망합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 스킬 쿨타임 초기화
스킬 쿨타임을 초기화합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"시전자 물리 공격력의 160%만큼 보호막 [3턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동","사망 시"],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"사망 시 불사 상태로 부활 [2턴 지속] (전투당 1회 발동)","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"on_self_death","label":"자신 사망 시"}],"applied_effect_ids":["effect_899fb737c0e34b80","resurrection"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"적 사망 후 시전자 물리 공격력의 20% 만큼 생명력 회복","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"턴 상승 : 불사 지속 3턴","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_899fb737c0e34b80"],"condition_effect_ids":[]}]' WHERE id = '100576-6-passive';
UPDATE hero_skills SET raw_excerpt = '응보의 진언
자신
- 반격 [38% 확률] [상시]
- 자신의 생명력이 50% 이하가 되면 시전자 최대 생명력의 29%만큼 생명력 회복 (전투당 1회 발동)
아군 3명
- 물리 감쇄 [상시]
아군 후열 2명
- 방호 [상시]
반격 발동 시 단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
- 기절 [35% 확률] [1턴 지속]
2초월 효과
반격 발동 시 단일 적군
- 효과 추가: 물리 공격력 감소 35% [100% 확률] [1턴 지속]
- 효과 추가: 혼란 [100% 확률] [타격 1회]
6초월 효과
현재 생명력이 가장 낮은 아군 3명
- 회복 추가: 자신이 적의 공격 3회 적중 당할 시, 시전자 최대 생명력의 15%만큼 생명력 회복
부가효과 상세내용
- 반격
공격자에게 반격해 피해를 줍니다.
- 물리 감쇄
받는 물리 피해량이 20% 감소합니다.
- 방호
대상이 받는 피해의 35% 만큼 시전자가 대신 받습니다. 대신 받는 피해는 50% 만큼 추가로 감소합니다. 방호로 보호받는 대상은 링크 효과를 받을 수 없습니다.
- 기절
지속시간 동안 행동할 수 없습니다.
- 혼란
지정한 횟수동안 공격이 빗나갈 확률이 100% 증가합니다. 효과가 1회라도 남아있는 상태에서는 타격 횟수와 무관하게 모든 타격에 혼란 효과가 적용됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":38,"unit":"%"},{"type":"duration","value":"상시","unit":""}],"source_text":"반격 [38% 확률] [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_3690acde30b8feb2"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동"],"parameters":[],"source_text":"자신의 생명력이 50% 이하가 되면 시전자 최대 생명력의 29%만큼 생명력 회복 (전투당 1회 발동)","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"아군 3명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"물리 감쇄 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_2c67b86df59e8ae1"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"아군 후열 2명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"방호 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_81562a17b7bef395"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"반격 발동 시 단일 적군","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":50,"hit_count":1,"attack_forms":[]},{"scaling_stat":"caster_max_hp","scaling_label":"시전자 최대 생명력","coefficient_percent":12,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":4,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":50},{"stat":"caster_max_hp","label":"시전자 최대 생명력","percent":12}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"반격 발동 시 단일 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":35,"unit":"%"},{"type":"turns","value":1,"unit":"턴"}],"source_text":"기절 [35% 확률] [1턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_5f48569d5592db56"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"},{"type":"turns","value":1,"unit":"턴"}],"source_text":"효과 추가: 물리 공격력 감소 35% [100% 확률] [1턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_3f760a3c13749151"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"probability","value":100,"unit":"%"}],"source_text":"효과 추가: 혼란 [100% 확률] [타격 1회]","review_status":"namu-table-parsed","section_order":2,"component_order":7,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_new_738a3f61e4cd"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"회복 추가: 자신이 적의 공격 3회 적중 당할 시, 시전자 최대 생명력의 15%만큼 생명력 회복","review_status":"namu-table-parsed","section_order":2,"component_order":8,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_de755cc2f7308e14"],"condition_effect_ids":[]}]' WHERE id = '100646-각성-passive';
UPDATE hero_skills SET raw_excerpt = '방랑의 사냥꾼
자신
- 위장 [2턴 지속]
- 속공 비례 공격력 증가 [상시]
모든 아군
- 효과 적중 증가 [상시]
스킬 강화 효과
- 효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320
- 효과 상승 : 효과 적중 증가 34%
2초월 효과
자신
- 효과 추가 : 권능 (전투당 1회 발동)
- 효과 추가 : 권능 발동 시 시전자 물리 공격력의 155%만큼 보호막 [3턴 지속]
6초월 효과
자신
- 효과 추가 : 적군 사망 후 스킬 쿨타임 감소 23초
부가효과 상세내용
- 위장
1인 공격의 대상이 되지 않습니다. 위장 상태에서 맞는 공격은 확정적으로 빗나갑니다.
- 속공 비례 공격력 증가
자신의 속공 수치 7마다 공격력이 120만큼 증가합니다. (최대 증가 수치: 1,080)
- 효과 적중 증가
효과 적중이 28% 증가합니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 스킬 쿨타임 감소
스킬 쿨타임이 감소합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":2,"unit":"턴"}],"source_text":"위장 [2턴 지속]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_db2d9618758475c4"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"속공 비례 공격력 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_scale_d48b4bf0f542"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"모든 아군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"효과 적중 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_3e17815a5f80ffec"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320","review_status":"namu-table-parsed","section_order":1,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 상승 : 효과 적중 증가 34%","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_3e17815a5f80ffec"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동"],"parameters":[],"source_text":"효과 추가 : 권능 (전투당 1회 발동)","review_status":"namu-table-parsed","section_order":2,"component_order":5,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_797368d213ee41cb"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"turns","value":3,"unit":"턴"}],"source_text":"효과 추가 : 권능 발동 시 시전자 물리 공격력의 155%만큼 보호막 [3턴 지속]","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"on_guts_trigger","label":"권능 발동 시"}],"applied_effect_ids":["effect_c1b68d64fb60437c"],"condition_effect_ids":["effect_797368d213ee41cb"]},{"section":"transcendence","section_level":6,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가 : 적군 사망 후 스킬 쿨타임 감소 23초","review_status":"namu-table-parsed","section_order":2,"component_order":7,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_14d45945c85f268e"],"condition_effect_ids":[]}]' WHERE id = '101136-6-passive';
UPDATE hero_skills SET raw_excerpt = '철쇄폭압
[쿨타임] : 90
적군 4명
- 물리 공격력의 60%, 대상 최대 생명력의 8%만큼 2회 피해
(대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)
(생명력 비례 피해는 시전자 공격력의 75% 제한)
단일 적군 (강자 주시)
- 물리 공격력의 65%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 72%, 대상 최대 생명력의 10%
6초월 효과
- 효과 추가 : 방어 무시
부가효과 상세내용
- 방어 무시
대상의 방어력을 40% 무시합니다.', components_json = '[{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":60,"hit_count":2,"attack_forms":[]},{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":8,"hit_count":2,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 60%, 대상 최대 생명력의 8%만큼 2회 피해","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":60},{"stat":"target_max_hp","label":"대상 최대 생명력","percent":8}],"hits":2,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"단일 적군 (강자 주시)","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":65,"hit_count":1,"attack_forms":["additional_damage"]}],"attack_forms":["additional_damage"],"status_effects":[],"conditions":[],"parameters":[],"source_text":"물리 공격력의 65%만큼 추가 피해","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"conditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":65}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":true},"applied_effect_ids":[],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"damage","damage_components":[{"scaling_stat":"physical_attack","scaling_label":"물리 공격력","coefficient_percent":72,"hit_count":1,"attack_forms":[]},{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":10,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승 : 물리 공격력의 72%, 대상 최대 생명력의 10%","review_status":"namu-table-parsed","section_order":1,"component_order":2,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"physical_attack","label":"물리 공격력","percent":72},{"stat":"target_max_hp","label":"대상 최대 생명력","percent":10}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1"],"condition_effect_ids":[]},{"section":"transcendence","section_level":6,"target_side":"enemy","target_selector_text":"적군 4명","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"효과 추가 : 방어 무시","review_status":"namu-table-parsed","section_order":2,"component_order":3,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["ignore_defense"],"condition_effect_ids":[]}]' WHERE id = '101436-6-skill1';
UPDATE hero_skills SET raw_excerpt = '소검쌍무
자신
- 치명타 확률 증가 [상시]
- 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 모든 피해 무효화 [피격 3회]
공격력이 가장 높은 적군
- 강자 주시 [상시]
모든 적군
- 자신의 모든 공격 2회 발동 시 대상 최대 생명력의 23%만큼 1회 방어 무시 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
스킬 강화 효과
- 횟수 상승 : 모든 피해 무효화 횟수 4회[10]
- 피해량 상승: 대상 최대 생명력의 32%
2초월 효과
- 효과 추가 : 자신의 생명력이 70% 이하가 되면 모든 피해 무효화 [피격 3회] (전투당 1회 발동) (공격형 3명 이상 편성 시)
부가효과 상세내용
- 치명타 확률 증가
치명타 확률이 27% 증가합니다.
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 강자 주시
카일이 이 대상을 주시해 우선하여 공격합니다.
추가로 철쇄폭압, 사슬의 무덤 스킬 사용 시 이 대상에게 추가 피해를 입힙니다.
이 효과는 각 라운드에서 한 대상에게만 고정됩니다.', components_json = '[{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"치명타 확률 증가 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":0,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["critical_rate_up"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"hits","value":3,"unit":"회"}],"source_text":"전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 모든 피해 무효화 [피격 3회]","review_status":"namu-table-parsed","section_order":0,"component_order":1,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"ally_role_count_gte","role":"공격형","min_count":3,"label":"편성: 공격형 3명+"}],"applied_effect_ids":["effect_f4f90f6945a0d651"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"공격력이 가장 높은 적군","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[{"type":"duration","value":"상시","unit":""}],"source_text":"강자 주시 [상시]","review_status":"namu-table-parsed","section_order":0,"component_order":2,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["eff_uniq_b6ca01b82a74"],"condition_effect_ids":[]},{"section":"base","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":23,"hit_count":1,"attack_forms":["ignore_defense"],"cap_attack_percent":100}],"attack_forms":["ignore_defense"],"status_effects":[],"conditions":["생명력 비례 피해는 시전자 공격력의 100% 제한","자신의 모든 공격 2회 발동 시"],"parameters":[],"source_text":"자신의 모든 공격 2회 발동 시 대상 최대 생명력의 23%만큼 1회 방어 무시 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)","review_status":"namu-table-parsed","section_order":0,"component_order":3,"execution_mode":"conditional_damage","trigger_conditions":[{"type":"on_self_attack_count","count":2,"label":"자신 공격 2회 발동 시"}],"damage_spec":{"terms":[{"stat":"target_max_hp","label":"대상 최대 생명력","percent":23,"cap_attack_percent":100}],"hits":1,"traits":["방어 무시"],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1","ignore_defense"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"횟수 상승 : 모든 피해 무효화 횟수 4회[10]","review_status":"namu-table-parsed","section_order":1,"component_order":4,"execution_mode":"unconditional_effect","trigger_conditions":[],"applied_effect_ids":["effect_f4f90f6945a0d651"],"condition_effect_ids":[]},{"section":"upgrade","section_level":null,"target_side":"enemy","target_selector_text":"모든 적군","component_kind":"damage","damage_components":[{"scaling_stat":"target_max_hp","scaling_label":"대상 최대 생명력","coefficient_percent":32,"hit_count":1,"attack_forms":[]}],"attack_forms":[],"status_effects":[],"conditions":[],"parameters":[],"source_text":"피해량 상승: 대상 최대 생명력의 32%","review_status":"namu-table-parsed","section_order":1,"component_order":5,"execution_mode":"unconditional_damage","trigger_conditions":[],"damage_spec":{"terms":[{"stat":"target_max_hp","label":"대상 최대 생명력","percent":32}],"hits":1,"traits":[],"scaling_modifiers":[],"is_additional":false},"applied_effect_ids":["effect_968fa2b45dfc67a1"],"condition_effect_ids":[]},{"section":"transcendence","section_level":2,"target_side":"ally","target_selector_text":"자신","component_kind":"effect","damage_components":[],"attack_forms":[],"status_effects":[],"conditions":["전투당 1회 발동","공격형 3명 이상 편성 시"],"parameters":[{"type":"hits","value":3,"unit":"회"}],"source_text":"효과 추가 : 자신의 생명력이 70% 이하가 되면 모든 피해 무효화 [피격 3회] (전투당 1회 발동) (공격형 3명 이상 편성 시)","review_status":"namu-table-parsed","section_order":2,"component_order":6,"execution_mode":"conditional_effect","trigger_conditions":[{"type":"ally_role_count_gte","role":"공격형","min_count":3,"label":"편성: 공격형 3명+"}],"applied_effect_ids":["effect_f4f90f6945a0d651"],"condition_effect_ids":[]}]' WHERE id = '101436-6-passive';
