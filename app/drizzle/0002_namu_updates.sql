-- 0002_namu_updates: Eve, Bael, Awakened Fai, Milia parse fix, and global commentary strip
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('kr-eve','이브','공격형',4,'전설 스페셜',1,'심연의 사도',101,'물리',NULL,'https://namu.wiki/w/이브(세븐나이츠 리버스)/각성','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','심연의 사도 신규 공격형 영웅','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/이브(세븐나이츠 리버스)/각성',`review_status`='나무위키 각성 문서 기반 (6성 기본 프로필 연결)',`notes`='심연의 사도 신규 공격형 영웅',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('kr-eve-6','kr-eve','6성',NULL,'{"level": 30, "enhancement": 5, "physical_attack": 1500, "magic_attack": 0, "defense": 571, "hp": 3326, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 1500, "magic_attack": 0, "defense": 571, "hp": 3326, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 각성 문서 기반 (6성 기본 프로필 연결)',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = 'kr-eve-6';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-6-basic','kr-eve-6','kr-eve',1,'basic','기본 공격','기본 공격',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 130%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "각성 게이지 감소 8 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}]','기본 공격
단일 적군
- 물리 공격력의 130%만큼 1회 피해
- 각성 게이지 감소 8 [100% 확률]','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-6-skill1','kr-eve-6','kr-eve',2,'skill1','액티브','창생의 시간',84.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "각성 게이지 강탈 8 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "대상의 턴제 버프 감소 2턴 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 92.0, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 9.0, "hit_count": 2, "attack_forms": [], "cap_attack_percent": 150.0}], "attack_forms": [], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 150% 제한"], "parameters": [], "source_text": "물리 공격력의 92%, 대상 최대 생명력의 9%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬로 적군 처치 시"], "parameters": [], "source_text": "해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "약점 공격 피해량 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상 수 변경: 적군 4명", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5}]','창생의 시간
[쿨타임] : 84
적군 3명
- 각성 게이지 강탈 8 [100% 확률]
- 대상의 턴제 버프 감소 2턴 [100% 확률]
- 물리 공격력의 92%, 대상 최대 생명력의 9%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
모든 아군
- 약점 공격 피해량 증가 [2턴 지속]
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 약점 공격 피해량 증가
약점 공격 피해량이 26% 증가합니다.','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-6-skill2','kr-eve-6','kr-eve',3,'skill2','액티브','둘만의 낙원',84.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 61.0, "hit_count": 3, "attack_forms": ["ignore_defense"]}], "attack_forms": ["ignore_defense"], "status_effects": [], "conditions": ["대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가"], "parameters": [], "source_text": "물리 공격력의 61%만큼 3회 방어 무시 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬의 직접 피해로 적군 처치 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "효과 저항 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "물리 공격력 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "약점 공격 피해량 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상 수 변경: 적군 4명", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5}]','둘만의 낙원
[쿨타임] : 84
적군 3명
- 물리 공격력의 61%만큼 3회 방어 무시 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
사망한 단일 아군
- 해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]
- 효과 저항 증가 [2턴 지속]
- 물리 공격력 증가 [2턴 지속]
모든 아군
- 약점 공격 피해량 증가 [2턴 지속]
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 불사
지속하는 동안 생명력이 1로 고정되며, 만료 시 사망합니다.
- 효과 저항 증가
효과 저항이 37% 증가합니다.
- 물리 공격력 증가
물리 공격력이 25% 증가합니다.
- 약점 공격 피해량 증가
약점 공격 피해량이 26% 증가합니다.','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-6-passive','kr-eve-6','kr-eve',4,'passive','패시브','생명의 기원',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "축복 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "시전자 물리 공격력의 135%만큼 보호막 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동"], "parameters": [], "source_text": "권능 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "권능 발동 시 시전자 물리 공격력의 135% 만큼 보호막 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "치명타 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "약점 공격 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "자신이 행동 제어에 걸릴 시"], "parameters": [], "source_text": "자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "디버프 해제 시, 행동 제어 면역 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [], "source_text": "모든 디버프 해제", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [], "source_text": "시전자 물리 공격력의 40% 만큼 생명력 회복", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 9}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "생명력 고정 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 10}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["공격형 3명 이상 편성 시"], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 추가: 받는 회복량 감소 56% [상시] (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 11}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["공격형 3명 이상 편성 시"], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 추가: 받는 보호막 감소 56% [상시] (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 12}]','생명의 기원
자신
- 축복 [상시]
- 시전자 물리 공격력의 135%만큼 보호막 [3턴 지속]
- 권능 (전투당 1회 발동)
- 권능 발동 시 시전자 물리 공격력의 135% 만큼 보호막 [3턴 지속]
- 치명타 확률 증가 [상시]
- 약점 공격 확률 증가 [상시]
모든 아군
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제 (전투당 1회 발동)
- 디버프 해제 시, 행동 제어 면역 [2턴 지속]
권능 발동 시 아래 효과 부여
- 모든 디버프 해제
- 시전자 물리 공격력의 40% 만큼 생명력 회복
- 생명력 고정 [2턴 지속]
6초월 효과
모든 적군
- 효과 추가: 받는 회복량 감소 56% [상시] (공격형 3명 이상 편성 시)
- 효과 추가: 받는 보호막 감소 56% [상시] (공격형 3명 이상 편성 시)
부가효과 상세내용
- 축복
한번에 입는 피해가 최대 생명력의 25%를 넘을 수 없습니다.
- 치명타 확률 증가
치명타 확률이 50% 증가합니다.
- 약점 공격 확률 증가
약점 공격 확률이 50% 증가합니다.
- 생명력 고정
생명력이 현재 수치에서 고정됩니다. 피해와 회복 효과를 받지 않습니다.','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('kr-eve','이브','공격형',4,'전설 스페셜',1,'심연의 사도',101,'물리',NULL,'https://namu.wiki/w/이브(세븐나이츠 리버스)/각성','나무위키 표 파싱 완료','심연의 사도 신규 공격형 영웅 (사족 제거 완료)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/이브(세븐나이츠 리버스)/각성',`review_status`='나무위키 표 파싱 완료',`notes`='심연의 사도 신규 공격형 영웅 (사족 제거 완료)',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('kr-eve-각성','kr-eve','각성',NULL,'{"level": 30, "enhancement": 5, "physical_attack": 1712, "magic_attack": 0, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 표 파싱 완료','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 1712, "magic_attack": 0, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 표 파싱 완료',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = 'kr-eve-각성';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-각성-basic','kr-eve-각성','kr-eve',1,'basic','기본 공격','기본 공격',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 130%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "각성 게이지 감소 8 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}]','기본 공격
단일 적군
- 물리 공격력의 130%만큼 1회 피해
- 각성 게이지 감소 8 [100% 확률]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-각성-skill1','kr-eve-각성','kr-eve',2,'skill1','액티브','창생의 시간',84.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "각성 게이지 강탈 8 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "대상의 턴제 버프 감소 2턴 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 92.0, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 9.0, "hit_count": 2, "attack_forms": [], "cap_attack_percent": 150.0}], "attack_forms": [], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 150% 제한"], "parameters": [], "source_text": "물리 공격력의 92%, 대상 최대 생명력의 9%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬로 적군 처치 시"], "parameters": [], "source_text": "해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "약점 공격 피해량 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상 수 변경: 적군 4명", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5}]','창생의 시간
[쿨타임] : 84
적군 3명
- 각성 게이지 강탈 8 [100% 확률]
- 대상의 턴제 버프 감소 2턴 [100% 확률]
- 물리 공격력의 92%, 대상 최대 생명력의 9%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
모든 아군
- 약점 공격 피해량 증가 [2턴 지속]
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 약점 공격 피해량 증가
약점 공격 피해량이 26% 증가합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-각성-skill2','kr-eve-각성','kr-eve',3,'skill2','액티브','둘만의 낙원',84.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 61.0, "hit_count": 3, "attack_forms": ["ignore_defense"]}], "attack_forms": ["ignore_defense"], "status_effects": [], "conditions": ["대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가"], "parameters": [], "source_text": "물리 공격력의 61%만큼 3회 방어 무시 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬의 직접 피해로 적군 처치 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "효과 저항 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 단일 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "물리 공격력 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "약점 공격 피해량 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상 수 변경: 적군 4명", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5}]','둘만의 낙원
[쿨타임] : 84
적군 3명
- 물리 공격력의 61%만큼 3회 방어 무시 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
사망한 단일 아군
- 해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]
- 효과 저항 증가 [2턴 지속]
- 물리 공격력 증가 [2턴 지속]
모든 아군
- 약점 공격 피해량 증가 [2턴 지속]
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 불사
지속하는 동안 생명력이 1로 고정되며, 만료 시 사망합니다.
- 효과 저항 증가
효과 저항이 37% 증가합니다.
- 물리 공격력 증가
물리 공격력이 25% 증가합니다.
- 약점 공격 피해량 증가
약점 공격 피해량이 26% 증가합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-각성-passive','kr-eve-각성','kr-eve',4,'passive','패시브','생명의 기원',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "축복 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "시전자 물리 공격력의 135%만큼 보호막 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동"], "parameters": [], "source_text": "권능 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "권능 발동 시 시전자 물리 공격력의 135% 만큼 보호막 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "치명타 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "약점 공격 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "자신이 행동 제어에 걸릴 시"], "parameters": [], "source_text": "자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "디버프 해제 시, 행동 제어 면역 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [], "source_text": "모든 디버프 해제", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [], "source_text": "시전자 물리 공격력의 40% 만큼 생명력 회복", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 9}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["권능 발동 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "생명력 고정 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 10}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["공격형 3명 이상 편성 시"], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 추가: 받는 회복량 감소 56% [상시] (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 11}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["공격형 3명 이상 편성 시"], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 추가: 받는 보호막 감소 56% [상시] (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 12}]','생명의 기원
자신
- 축복 [상시]
- 시전자 물리 공격력의 135%만큼 보호막 [3턴 지속]
- 권능 (전투당 1회 발동)
- 권능 발동 시 시전자 물리 공격력의 135% 만큼 보호막 [3턴 지속]
- 치명타 확률 증가 [상시]
- 약점 공격 확률 증가 [상시]
모든 아군
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제 (전투당 1회 발동)
- 디버프 해제 시, 행동 제어 면역 [2턴 지속]
권능 발동 시 아래 효과 부여
- 모든 디버프 해제
- 시전자 물리 공격력의 40% 만큼 생명력 회복
- 생명력 고정 [2턴 지속]
6초월 효과
모든 적군
- 효과 추가: 받는 회복량 감소 56% [상시] (공격형 3명 이상 편성 시)
- 효과 추가: 받는 보호막 감소 56% [상시] (공격형 3명 이상 편성 시)
부가효과 상세내용
- 축복
한번에 입는 피해가 최대 생명력의 25%를 넘을 수 없습니다.
- 치명타 확률 증가
치명타 확률이 50% 증가합니다.
- 약점 공격 확률 증가
약점 공격 확률이 50% 증가합니다.
- 생명력 고정
생명력이 현재 수치에서 고정됩니다. 피해와 회복 효과를 받지 않습니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-eve-각성-awakening','kr-eve-각성','kr-eve',5,'awakening','각성 스킬','비원의 무도회',NULL,143,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 60.0, "hit_count": 3, "attack_forms": ["ignore_defense"]}], "attack_forms": ["ignore_defense"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 60%만큼 3회 방어 무시 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 아군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬의 직접 피해로 적군 처치 시"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 아군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "효과 저항 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "사망한 아군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "물리 공격력 증가 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 66.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승: 물리 공격력의 66%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 추가: 대상이 [물리 취약] 보유 시 대상의 현재 생명력에 비례해 최대 100%만큼 피해량 증가", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 5}]','비원의 무도회
[각성 게이지] : 143
적군 4명
- 물리 공격력의 60%만큼 3회 방어 무시 피해
사망한 아군 2명
- 해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 불사 상태로 부활 [2턴 지속]
- 효과 저항 증가 [2턴 지속]
- 물리 공격력 증가 [2턴 지속]
스킬 강화 효과
- 피해량 상승: 물리 공격력의 66%
- 피해량 추가: 대상이 [물리 취약] 보유 시 대상의 현재 생명력에 비례해 최대 100%만큼 피해량 증가
부가효과 상세내용
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 불사
지속하는 동안 생명력이 1로 고정되며, 만료 시 사망합니다.
- 효과 저항 증가
효과 저항이 37% 증가합니다.
- 물리 공격력 증가
물리 공격력이 25% 증가합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('kr-bael','바엘','마법형',4,'전설 스페셜',1,'심연의 사도',102,'마법',NULL,'https://namu.wiki/w/바엘(세븐나이츠 리버스)/각성','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','1.5주년(11/26) 심연의 사도 신규 마법형 영웅','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/바엘(세븐나이츠 리버스)/각성',`review_status`='나무위키 각성 문서 기반 (6성 기본 프로필 연결)',`notes`='1.5주년(11/26) 심연의 사도 신규 마법형 영웅',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('kr-bael-6','kr-bael','6성',NULL,'{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1500, "defense": 593, "hp": 3437, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1500, "defense": 593, "hp": 3437, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 각성 문서 기반 (6성 기본 프로필 연결)',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = 'kr-bael-6';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-6-basic','kr-bael-6','kr-bael',1,'basic','기본 공격','기본 공격',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군(실타래 보유 우선)", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 130%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군(실타래 보유 우선)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}]','기본 공격
단일 적군(실타래 보유 우선)
- 마법 공격력의 130%만큼 1회 피해
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
부가효과 상세내용
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-6-skill1','kr-bael-6','kr-bael',2,'skill1','액티브','은광의 여왕',96.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 105.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 105%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가: 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 2}]','은광의 여왕
[쿨타임] : 96
적군 4명
- 마법 공격력의 105%만큼 2회 관통 피해
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
2초월 효과
- 효과 추가: 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-6-skill2','kr-bael-6','kr-bael',3,'skill2','액티브','검은 밤의 탄식',104.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 95.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 95%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 55.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "마비 [55% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}]','검은 밤의 탄식
[쿨타임] : 104
모든 적군
- 마법 공격력의 95%만큼 2회 관통 피해
- 마비 [55% 확률] [2턴 지속]
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- 마비
지속시간 동안 행동할 수 없으며, 막기 확률이 0%로 고정됩니다.
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-6-passive','kr-bael-6','kr-bael',4,'passive','패시브','거미 여왕의 저주',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "위장 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 100%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신 부활 시"], "parameters": [{"type": "hits", "value": 4, "unit": "회"}], "source_text": "자신 부활 시 모든 피해 무효화 [피격 4회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신이 적의 공격에 적중당할 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "자신이 적의 공격에 적중당할 시 [마력 고치] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 저항 감소 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["라운드당 1회 발동", "적군 4명 사망 시"], "parameters": [], "source_text": "적군 4명 사망 시, [검은 밤의 탄식] 발동 (라운드당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 95.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 95%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 55.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "마비 [55% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 9}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["아군이 스킬 2회 발동 시"], "parameters": [], "source_text": "아군이 스킬 2회 발동 시 시전자 마법 공격력의 30% 만큼 생명력 회복", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 10}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승: 적군 4명 사망 시, [검은 밤의 탄식] 라운드당 발동 최대 횟수 2회", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 11}]','거미 여왕의 저주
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
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 각성 문서 기반 (6성 기본 프로필 연결)','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('kr-bael','바엘','마법형',4,'전설 스페셜',1,'심연의 사도',102,'마법',NULL,'https://namu.wiki/w/바엘(세븐나이츠 리버스)/각성','나무위키 표 파싱 완료','1.5주년(11/26) 심연의 사도 신규 마법형 영웅 (사족 제거 완료)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/바엘(세븐나이츠 리버스)/각성',`review_status`='나무위키 표 파싱 완료',`notes`='1.5주년(11/26) 심연의 사도 신규 마법형 영웅 (사족 제거 완료)',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('kr-bael-각성','kr-bael','각성',NULL,'{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1712, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 표 파싱 완료','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1712, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 표 파싱 완료',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = 'kr-bael-각성';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-각성-basic','kr-bael-각성','kr-bael',1,'basic','기본 공격','기본 공격',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군(실타래 보유 우선)", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 130%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군(실타래 보유 우선)", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}]','기본 공격
단일 적군(실타래 보유 우선)
- 마법 공격력의 130%만큼 1회 피해
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
부가효과 상세내용
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-각성-skill1','kr-bael-각성','kr-bael',2,'skill1','액티브','은광의 여왕',96.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 105.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 105%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "적군 4명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가: 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 2}]','은광의 여왕
[쿨타임] : 96
적군 4명
- 마법 공격력의 105%만큼 2회 관통 피해
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
2초월 효과
- 효과 추가: 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-각성-skill2','kr-bael-각성','kr-bael',3,'skill2','액티브','검은 밤의 탄식',104.0,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 95.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 95%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 55.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "마비 [55% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}]','검은 밤의 탄식
[쿨타임] : 104
모든 적군
- 마법 공격력의 95%만큼 2회 관통 피해
- 마비 [55% 확률] [2턴 지속]
- [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- 마비
지속시간 동안 행동할 수 없으며, 막기 확률이 0%로 고정됩니다.
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-각성-passive','kr-bael-각성','kr-bael',4,'passive','패시브','거미 여왕의 저주',NULL,NULL,NULL,'[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "위장 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 100%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신 부활 시"], "parameters": [{"type": "hits", "value": 4, "unit": "회"}], "source_text": "자신 부활 시 모든 피해 무효화 [피격 4회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["자신이 적의 공격에 적중당할 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "자신이 적의 공격에 적중당할 시 [마력 고치] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 저항 감소 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["라운드당 1회 발동", "적군 4명 사망 시"], "parameters": [], "source_text": "적군 4명 사망 시, [검은 밤의 탄식] 발동 (라운드당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 95.0, "hit_count": 2, "attack_forms": ["pierce"]}], "attack_forms": ["pierce"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 95%만큼 2회 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 55.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "마비 [55% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "[표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 9}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["아군이 스킬 2회 발동 시"], "parameters": [], "source_text": "아군이 스킬 2회 발동 시 시전자 마법 공격력의 30% 만큼 생명력 회복", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 10}, {"section": "transcendence", "section_level": 6, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승: 적군 4명 사망 시, [검은 밤의 탄식] 라운드당 발동 최대 횟수 2회", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 11}]','거미 여왕의 저주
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
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('kr-bael-각성-awakening','kr-bael-각성','kr-bael',5,'awakening','각성 스킬','심연의 꿈잡이',NULL,120,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 97.0, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 97%만큼 2회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마법형 3명 이상 편성 시"], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "각 공격마다 [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 107.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승: 마법 공격력의 107%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2}]','심연의 꿈잡이
[각성 게이지] : 120
모든 적군
- 마법 공격력의 97%만큼 2회 피해
- 각 공격마다 [표식 : 실타래] [100% 확률] 1중첩 [최대 2중첩] (마법형 3명 이상 편성 시)
스킬 강화 효과
- 피해량 상승: 마법 공격력의 107%
부가효과 상세내용
- [표식 : 실타래] (중첩)
대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해
자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('101216','파이','공격형',4,'구세나',2,'(구)세븐나이츠',101,'물리','/image/101216.png','https://namu.wiki/w/파이(세븐나이츠 리버스)','나무위키 표 파싱 완료','1.5주년(11/26) 각성 추가 완료 (6성/각성 모두 반영)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/파이(세븐나이츠 리버스)',`review_status`='나무위키 표 파싱 완료',`notes`='1.5주년(11/26) 각성 추가 완료 (6성/각성 모두 반영)',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('101216-6','101216','6성','/image/101216.png','{"level": 30, "enhancement": 5, "physical_attack": 1500, "magic_attack": 0, "defense": 571, "hp": 3326, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 표 파싱 완료','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 1500, "magic_attack": 0, "defense": 571, "hp": 3326, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 표 파싱 완료',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = '101216-6';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-6-basic','101216-6','101216',1,'basic','기본 공격','기본 공격',NULL,NULL,'/image/skills/Tex_Skill_1012101.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 100.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 100%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 35.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "화상 [35% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 물리 공격력의 130%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2}]','기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
적군 3명
- 화상 [35% 확률] [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%
부가효과 상세내용
- 화상
매턴마다 시전자 공격력의 80%의 피해를 입습니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-6-skill1','101216-6','101216',2,'skill1','액티브','아그니아의 창',104.0,NULL,'/image/skills/Tex_Skill_1012102.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 60.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "각 공격마다 화상 [60% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 57.0, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 57%만큼 2회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "효과 추가 : 방어력 감소 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "확률 상승 : 화상 확률 70%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 3}]','아그니아의 창
[쿨타임] : 104
모든 적군
- 각 공격마다 화상 [60% 확률] [2턴 지속]
- 물리 공격력의 57%만큼 2회 피해
스킬 강화 효과
- 효과 추가 : 방어력 감소 [100% 확률] [3턴 지속]
- 확률 상승 : 화상 확률 70%
부가효과 상세내용
- 화상
매턴마다 시전자 공격력의 80%의 피해를 입습니다.
- 방어력 감소
방어력이 29% 감소합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-6-skill2','101216-6','101216',3,'skill2','액티브','염룡의 연주',90.0,NULL,'/image/skills/Tex_Skill_1012103.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "버프 해제 3개", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "화상 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 340.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 20.0, "hit_count": 1, "attack_forms": [], "cap_attack_percent": 300.0}], "attack_forms": [], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 300% 제한"], "parameters": [], "source_text": "물리 공격력의 340%, 대상 최대 생명력의 20%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 300% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "생명력 24% 이하의 적을 즉시 처형", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "주 스킬 대상과 동일열 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 60.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "화상 [60% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "주 스킬 대상과 동일열 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 120.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 14.0, "hit_count": 1, "attack_forms": [], "cap_attack_percent": 150.0}], "attack_forms": [], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 150% 제한"], "parameters": [], "source_text": "물리 공격력의 120%, 대상 최대 생명력의 14%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 410.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 26.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "피해량 상승 : 물리 공격력의 410%, 대상 최대 생명력의 26%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 6}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 처형 조건 생명력 30%", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 7}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가 : 처형 대상 동일열 전체로 확장", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 8}]','염룡의 연주
[쿨타임] : 90
단일 적군
- 버프 해제 3개
- 화상 [100% 확률] [3턴 지속]
- 물리 공격력의 340%, 대상 최대 생명력의 20%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 300% 제한)
- 생명력 24% 이하의 적을 즉시 처형
주 스킬 대상과 동일열 적군
- 화상 [60% 확률] [2턴 지속]
- 물리 공격력의 120%, 대상 최대 생명력의 14%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 410%, 대상 최대 생명력의 26%만큼 1회 피해
2초월 효과
- 효과 상승 : 처형 조건 생명력 30%
6초월 효과
- 효과 추가 : 처형 대상 동일열 전체로 확장
부가효과 상세내용
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능은 해제할 수 없습니다.
- 화상
매턴마다 시전자 공격력의 80%의 피해를 입습니다.
- 처형
일정 생명력 이하의 적을 즉시 사망시킵니다.(현재 생명력이 시전자 공격력의 120%를 초과하는 대상에게는 효과가 없습니다.)','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-6-passive','101216-6','101216',4,'passive','패시브','솟구치는 불꽃',NULL,NULL,'/image/skills/Tex_Skill_1012104.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "물리 취약 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 80%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "부활 시"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "부활 시 물리 공격력의 135%만큼 보호막 [3턴 지속] (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 70.0, "hit_count": 1, "attack_forms": ["additional_damage"]}], "attack_forms": ["additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "[화상] 상태인 대상 공격 시 물리 공격력의 70% 만큼 추가 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 물리 취약 20%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 부활 시 생명력 100%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 5}]','솟구치는 불꽃
모든 적군
- 물리 취약 [상시]
자신
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
- 부활 시 물리 공격력의 135%만큼 보호막 [3턴 지속] (전투당 1회 발동)
- [화상] 상태인 대상 공격 시 물리 공격력의 70% 만큼 추가 피해
스킬 강화 효과
- 효과 상승 : 물리 취약 20%
- 효과 상승 : 부활 시 생명력 100%
부가효과 상세내용
- 물리 취약
받는 물리 피해가 17% 증가합니다.
- 부활
사망한 대상이 부활합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('101216','파이','공격형',4,'구세나',2,'(구)세븐나이츠',101,'물리','/image/101216.png','https://namu.wiki/w/파이(세븐나이츠 리버스)/각성','나무위키 표 파싱 완료','1.5주년(11/26) 각성 파이 반영 완료 (홍염의 대지 포함)','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/파이(세븐나이츠 리버스)/각성',`review_status`='나무위키 표 파싱 완료',`notes`='1.5주년(11/26) 각성 파이 반영 완료 (홍염의 대지 포함)',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('101216-각성','101216','각성','/image/101216.png','{"level": 30, "enhancement": 5, "physical_attack": 1712, "magic_attack": 0, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "치명타 확률", "value": 18.0, "description": "치명타 확률이 18% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','나무위키 표 파싱 완료','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 1712, "magic_attack": 0, "defense": 668, "hp": 3836, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='나무위키 표 파싱 완료',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = '101216-각성';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-각성-basic','101216-각성','101216',1,'basic','기본 공격','기본 공격',NULL,NULL,'/image/skills/Tex_Skill_1012101.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 130.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 130%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 70.0, "hit_count": 1, "attack_forms": ["additional_damage"]}], "attack_forms": ["additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 3명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 40.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "홍염 [40% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}]','기본 공격
단일 적군
- 물리 공격력의 130%만큼 1회 피해
- 대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 피해
적군 3명
- 홍염 [40% 확률] [2턴 지속]
부가효과 상세내용
- 홍염
매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-각성-skill1','101216-각성','101216',2,'skill1','액티브','아그니아의 창',104.0,NULL,'/image/skills/Tex_Skill_1012102.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 70.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "각 공격마다 홍염 [70% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 75.0, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "물리 공격력의 75%만큼 2회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 35.0, "hit_count": 1, "attack_forms": ["additional_damage"]}], "attack_forms": ["additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상이 [화상] 상태일 경우 각 공격마다 물리 공격력의 35%만큼 추가 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "방어력 감소 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}]','아그니아의 창
[쿨타임] : 104
모든 적군
- 각 공격마다 홍염 [70% 확률] [2턴 지속]
- 물리 공격력의 75%만큼 2회 피해
- 대상이 [화상] 상태일 경우 각 공격마다 물리 공격력의 35%만큼 추가 피해
- 방어력 감소 [100% 확률] [3턴 지속]
부가효과 상세내용
- 홍염
매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.
- 방어력 감소
방어력이 29% 감소합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-각성-skill2','101216-각성','101216',3,'skill2','액티브','염룡의 연주',90.0,NULL,'/image/skills/Tex_Skill_1012103.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "버프 해제 3개 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "홍염 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 410.0, "hit_count": 1, "attack_forms": ["pierce"]}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 26.0, "hit_count": 1, "attack_forms": ["pierce"], "cap_attack_percent": 450.0}], "attack_forms": ["pierce"], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 450% 제한"], "parameters": [], "source_text": "물리 공격력의 410%, 대상 최대 생명력의 26%만큼 1회 관통 피해 (생명력 비례 피해는 시전자 공격력의 450% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 70.0, "hit_count": 1, "attack_forms": ["pierce", "additional_damage"]}], "attack_forms": ["pierce", "additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "생명력 24% 이하의 적을 즉시 처형", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["해당 스킬의 직접 피해로 적군 처치 시"], "parameters": [], "source_text": "해당 스킬의 직접 피해로 적군 처치 시 [염룡의 연주] 쿨타임 초기화", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "주 스킬 대상과 동일 열 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 60.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "홍염 [60% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "주 스킬 대상과 동일 열 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 150.0, "hit_count": 1, "attack_forms": ["pierce"]}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 18.0, "hit_count": 1, "attack_forms": ["pierce"], "cap_attack_percent": 150.0}], "attack_forms": ["pierce"], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 150% 제한"], "parameters": [], "source_text": "물리 공격력의 150%, 대상 최대 생명력의 18%만큼 1회 관통 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "주 스킬 대상과 동일 열 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 70.0, "hit_count": 1, "attack_forms": ["pierce", "additional_damage"]}], "attack_forms": ["pierce", "additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승: 처형 조건 생명력 30%", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 9}, {"section": "transcendence", "section_level": 2, "target_side": "enemy", "target_selector_text": "단일 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가: 처형 대상 동일 열 전체로 확장", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 10}]','염룡의 연주
[쿨타임] : 90
단일 적군
- 버프 해제 3개 [100% 확률]
- 홍염 [100% 확률] [3턴 지속]
- 물리 공격력의 410%, 대상 최대 생명력의 26%만큼 1회 관통 피해 (생명력 비례 피해는 시전자 공격력의 450% 제한)
- 대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 관통 피해
- 생명력 24% 이하의 적을 즉시 처형
- 해당 스킬의 직접 피해로 적군 처치 시 [염룡의 연주] 쿨타임 초기화
주 스킬 대상과 동일 열 적군
- 홍염 [60% 확률] [2턴 지속]
- 물리 공격력의 150%, 대상 최대 생명력의 18%만큼 1회 관통 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)
- 대상이 [화상] 상태일 경우 물리 공격력의 70%만큼 추가 관통 피해
2초월 효과
- 효과 상승: 처형 조건 생명력 30%
- 효과 추가: 처형 대상 동일 열 전체로 확장
부가효과 상세내용
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.
- 홍염
매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.
- 처형
일정 생명력 비율 이하의 대상을 즉시 사망시킵니다. (현재 생명력이 시전자 공격력의 120%를 초과하는 대상에게는 효과가 없습니다.)
- 관통
대상의 피해 면역 효과를 무시합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-각성-passive','101216-각성','101216',4,'passive','패시브','영원한 불꽃',NULL,NULL,'/image/skills/Tex_Skill_1012104.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "물리 취약 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "방어 무시 효율 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "hits", "value": 3, "unit": "회"}], "source_text": "전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 모든 피해 무효화 [피격 3회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["공격형 3명 이상 편성 시", "아군, 적군 사망 시"], "parameters": [{"type": "hits", "value": 1, "unit": "회"}], "source_text": "아군, 적군 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회) (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 100%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "공격형 3명 이상 편성 시", "자신 부활 시"], "parameters": [{"type": "hits", "value": 3, "unit": "회"}], "source_text": "자신 부활 시 모든 피해 무효화 [피격 3회] (전투당 1회 발동) (공격형 3명 이상 편성 시)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 5}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["부활 발동 시"], "parameters": [], "source_text": "부활 발동 시 각성 게이지 증가 180", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 6}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 적용 확률 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 7}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 적중 증가 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 8}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "효과 추가: 약점 공격 확률 증가 100% [상시]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 9}]','영원한 불꽃
모든 적군
- 물리 취약 [상시]
모든 아군
- 방어 무시 효율 증가 [상시]
자신
- 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 모든 피해 무효화 [피격 3회]
- 아군, 적군 사망 시 모든 피해 무효화 [피격 1회] 증가 (최대 6회) (공격형 3명 이상 편성 시)
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 자신 부활 시 모든 피해 무효화 [피격 3회] (전투당 1회 발동) (공격형 3명 이상 편성 시)
- 부활 발동 시 각성 게이지 증가 180
- 효과 적용 확률 증가 [상시]
- 효과 적중 증가 [상시]
6초월 효과
- 효과 추가: 약점 공격 확률 증가 100% [상시]
부가효과 상세내용
- 물리 취약
받는 물리 피해가 20% 증가합니다.
- 방어 무시 효율 증가
모든 피해가 대상의 방어력을 10% 무시합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 부활
사망한 대상이 부활합니다.
- 효과 적용 확률 증가
효과 적용 확률이 26% 증가합니다.
- 효과 적중 증가
효과 적중이 49% 증가합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101216-각성-awakening','101216-각성','101216',5,'awakening','각성 스킬','홍염의 대지',NULL,180,NULL,'[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}], "source_text": "버프 해제 2개 [100% 확률]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 2, "unit": "턴"}], "source_text": "각 공격마다 홍염 [100% 확률] [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 90.0, "hit_count": 2, "attack_forms": ["pierce"]}, {"scaling_stat": "target_max_hp", "scaling_label": "대상 최대 생명력", "coefficient_percent": 9.0, "hit_count": 2, "attack_forms": ["pierce"], "cap_attack_percent": 100.0}], "attack_forms": ["pierce"], "status_effects": [], "conditions": ["생명력 비례 피해는 시전자 공격력의 100% 제한", "대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가"], "parameters": [], "source_text": "물리 공격력의 90%, 대상 최대 생명력의 9%만큼 2회 관통 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한) (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "physical_attack", "scaling_label": "물리 공격력", "coefficient_percent": 35.0, "hit_count": 1, "attack_forms": ["pierce", "additional_damage"]}], "attack_forms": ["pierce", "additional_damage"], "status_effects": [], "conditions": [], "parameters": [], "source_text": "대상이 [화상] 상태일 경우 각 공격마다 물리 공격력의 35%만큼 추가 관통 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 추가: 방어 무시 65%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4}]','홍염의 대지
[각성 게이지] : 180
모든 적군
- 버프 해제 2개 [100% 확률]
- 각 공격마다 홍염 [100% 확률] [2턴 지속]
- 물리 공격력의 90%, 대상 최대 생명력의 9%만큼 2회 관통 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한) (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
- 대상이 [화상] 상태일 경우 각 공격마다 물리 공격력의 35%만큼 추가 관통 피해
스킬 강화 효과
- 효과 추가: 방어 무시 65%
부가효과 상세내용
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.
- 홍염
매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.
- 관통
대상의 피해 면역 효과를 무시합니다.','나무위키 표 파싱 완료','2026-11-29T07:59:21Z');
INSERT INTO `heroes` (`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES ('101206','밀리아','마법형',4,'구세나',2,'(구)세븐나이츠',102,'마법','/image/101206.png','https://namu.wiki/w/밀리아(세븐나이츠 리버스)','계수 확인 필요','11/26 밸런스 상향(마력 결속 편성 조건 완화 등) 나무위키 미반영 상태 — 문서 갱신 후 ''나무위키 파싱'' 버튼으로 즉시 업데이트 가능','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `namu_url`='https://namu.wiki/w/밀리아(세븐나이츠 리버스)',`review_status`='계수 확인 필요',`notes`='11/26 밸런스 상향(마력 결속 편성 조건 완화 등) 나무위키 미반영 상태 — 문서 갱신 후 ''나무위키 파싱'' 버튼으로 즉시 업데이트 가능',`updated_at`='2026-11-29T07:59:21Z';
INSERT INTO `hero_forms` (`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES ('101206-6','101206','6성','/image/101206.png','{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1500, "defense": 1580, "hp": 7255, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}','[{"step": 1, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 2, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 3, "stat_name": "생명력(%)", "value": 18.0, "description": "생명력이 18% 상승합니다."}, {"step": 4, "stat_name": "효과 적중", "value": 24.0, "description": "효과 적중이 24% 상승합니다."}, {"step": 5, "stat_name": "모든 공격력(%)", "value": 12.0, "description": "모든 공격력이 12% 상승합니다."}, {"step": 6, "stat_name": "모든 공격력(%)", "value": 6.0, "description": "모든 공격력이 6% 상승합니다."}, {"step": 7, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 7, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 8, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 9, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 10, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 11, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "모든 공격력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "방어력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}, {"step": 12, "stat_name": "생명력(%)", "value": 2.0, "description": "모든 공격력, 방어력, 생명력이 2% 상승합니다."}]','{"stage_rules": [{"stage": 1, "unlock_transcendence": 2, "max_level": 10}, {"stage": 2, "unlock_transcendence": 4, "max_level": 20}, {"stage": 3, "unlock_transcendence": 6, "max_level": 30}], "levels": [{"stat_key": "attack", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "attack", "level": 1, "stage": 1, "bonus_value": 10}, {"stat_key": "attack", "level": 2, "stage": 1, "bonus_value": 20}, {"stat_key": "attack", "level": 3, "stage": 1, "bonus_value": 30}, {"stat_key": "attack", "level": 4, "stage": 1, "bonus_value": 40}, {"stat_key": "attack", "level": 5, "stage": 1, "bonus_value": 50}, {"stat_key": "attack", "level": 6, "stage": 1, "bonus_value": 60}, {"stat_key": "attack", "level": 7, "stage": 1, "bonus_value": 70}, {"stat_key": "attack", "level": 8, "stage": 1, "bonus_value": 80}, {"stat_key": "attack", "level": 9, "stage": 1, "bonus_value": 90}, {"stat_key": "attack", "level": 10, "stage": 1, "bonus_value": 100}, {"stat_key": "attack", "level": 11, "stage": 2, "bonus_value": 112}, {"stat_key": "attack", "level": 12, "stage": 2, "bonus_value": 124}, {"stat_key": "attack", "level": 13, "stage": 2, "bonus_value": 136}, {"stat_key": "attack", "level": 14, "stage": 2, "bonus_value": 148}, {"stat_key": "attack", "level": 15, "stage": 2, "bonus_value": 160}, {"stat_key": "attack", "level": 16, "stage": 2, "bonus_value": 172}, {"stat_key": "attack", "level": 17, "stage": 2, "bonus_value": 184}, {"stat_key": "attack", "level": 18, "stage": 2, "bonus_value": 196}, {"stat_key": "attack", "level": 19, "stage": 2, "bonus_value": 208}, {"stat_key": "attack", "level": 20, "stage": 2, "bonus_value": 220}, {"stat_key": "attack", "level": 21, "stage": 3, "bonus_value": 235}, {"stat_key": "attack", "level": 22, "stage": 3, "bonus_value": 250}, {"stat_key": "attack", "level": 23, "stage": 3, "bonus_value": 265}, {"stat_key": "attack", "level": 24, "stage": 3, "bonus_value": 280}, {"stat_key": "attack", "level": 25, "stage": 3, "bonus_value": 295}, {"stat_key": "attack", "level": 26, "stage": 3, "bonus_value": 310}, {"stat_key": "attack", "level": 27, "stage": 3, "bonus_value": 325}, {"stat_key": "attack", "level": 28, "stage": 3, "bonus_value": 340}, {"stat_key": "attack", "level": 29, "stage": 3, "bonus_value": 355}, {"stat_key": "attack", "level": 30, "stage": 3, "bonus_value": 370}, {"stat_key": "defense", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "defense", "level": 1, "stage": 1, "bonus_value": 7}, {"stat_key": "defense", "level": 2, "stage": 1, "bonus_value": 14}, {"stat_key": "defense", "level": 3, "stage": 1, "bonus_value": 21}, {"stat_key": "defense", "level": 4, "stage": 1, "bonus_value": 28}, {"stat_key": "defense", "level": 5, "stage": 1, "bonus_value": 35}, {"stat_key": "defense", "level": 6, "stage": 1, "bonus_value": 42}, {"stat_key": "defense", "level": 7, "stage": 1, "bonus_value": 49}, {"stat_key": "defense", "level": 8, "stage": 1, "bonus_value": 56}, {"stat_key": "defense", "level": 9, "stage": 1, "bonus_value": 63}, {"stat_key": "defense", "level": 10, "stage": 1, "bonus_value": 70}, {"stat_key": "defense", "level": 11, "stage": 2, "bonus_value": 78}, {"stat_key": "defense", "level": 12, "stage": 2, "bonus_value": 86}, {"stat_key": "defense", "level": 13, "stage": 2, "bonus_value": 94}, {"stat_key": "defense", "level": 14, "stage": 2, "bonus_value": 102}, {"stat_key": "defense", "level": 15, "stage": 2, "bonus_value": 110}, {"stat_key": "defense", "level": 16, "stage": 2, "bonus_value": 118}, {"stat_key": "defense", "level": 17, "stage": 2, "bonus_value": 126}, {"stat_key": "defense", "level": 18, "stage": 2, "bonus_value": 134}, {"stat_key": "defense", "level": 19, "stage": 2, "bonus_value": 142}, {"stat_key": "defense", "level": 20, "stage": 2, "bonus_value": 150}, {"stat_key": "defense", "level": 21, "stage": 3, "bonus_value": 160}, {"stat_key": "defense", "level": 22, "stage": 3, "bonus_value": 170}, {"stat_key": "defense", "level": 23, "stage": 3, "bonus_value": 180}, {"stat_key": "defense", "level": 24, "stage": 3, "bonus_value": 190}, {"stat_key": "defense", "level": 25, "stage": 3, "bonus_value": 200}, {"stat_key": "defense", "level": 26, "stage": 3, "bonus_value": 210}, {"stat_key": "defense", "level": 27, "stage": 3, "bonus_value": 220}, {"stat_key": "defense", "level": 28, "stage": 3, "bonus_value": 230}, {"stat_key": "defense", "level": 29, "stage": 3, "bonus_value": 240}, {"stat_key": "defense", "level": 30, "stage": 3, "bonus_value": 250}, {"stat_key": "hp", "level": 0, "stage": 0, "bonus_value": 0}, {"stat_key": "hp", "level": 1, "stage": 1, "bonus_value": 32}, {"stat_key": "hp", "level": 2, "stage": 1, "bonus_value": 64}, {"stat_key": "hp", "level": 3, "stage": 1, "bonus_value": 96}, {"stat_key": "hp", "level": 4, "stage": 1, "bonus_value": 128}, {"stat_key": "hp", "level": 5, "stage": 1, "bonus_value": 160}, {"stat_key": "hp", "level": 6, "stage": 1, "bonus_value": 192}, {"stat_key": "hp", "level": 7, "stage": 1, "bonus_value": 224}, {"stat_key": "hp", "level": 8, "stage": 1, "bonus_value": 256}, {"stat_key": "hp", "level": 9, "stage": 1, "bonus_value": 288}, {"stat_key": "hp", "level": 10, "stage": 1, "bonus_value": 320}, {"stat_key": "hp", "level": 11, "stage": 2, "bonus_value": 356}, {"stat_key": "hp", "level": 12, "stage": 2, "bonus_value": 392}, {"stat_key": "hp", "level": 13, "stage": 2, "bonus_value": 428}, {"stat_key": "hp", "level": 14, "stage": 2, "bonus_value": 464}, {"stat_key": "hp", "level": 15, "stage": 2, "bonus_value": 500}, {"stat_key": "hp", "level": 16, "stage": 2, "bonus_value": 536}, {"stat_key": "hp", "level": 17, "stage": 2, "bonus_value": 572}, {"stat_key": "hp", "level": 18, "stage": 2, "bonus_value": 608}, {"stat_key": "hp", "level": 19, "stage": 2, "bonus_value": 644}, {"stat_key": "hp", "level": 20, "stage": 2, "bonus_value": 680}, {"stat_key": "hp", "level": 21, "stage": 3, "bonus_value": 725}, {"stat_key": "hp", "level": 22, "stage": 3, "bonus_value": 770}, {"stat_key": "hp", "level": 23, "stage": 3, "bonus_value": 815}, {"stat_key": "hp", "level": 24, "stage": 3, "bonus_value": 860}, {"stat_key": "hp", "level": 25, "stage": 3, "bonus_value": 905}, {"stat_key": "hp", "level": 26, "stage": 3, "bonus_value": 950}, {"stat_key": "hp", "level": 27, "stage": 3, "bonus_value": 995}, {"stat_key": "hp", "level": 28, "stage": 3, "bonus_value": 1040}, {"stat_key": "hp", "level": 29, "stage": 3, "bonus_value": 1085}, {"stat_key": "hp", "level": 30, "stage": 3, "bonus_value": 1130}]}','계수 확인 필요','2026-11-29T07:59:21Z') ON CONFLICT(`id`) DO UPDATE SET `base_stats_json`='{"level": 30, "enhancement": 5, "physical_attack": 0, "magic_attack": 1500, "defense": 1580, "hp": 7255, "speed": 29, "crit_rate": 5, "crit_damage": 150, "weak_attack_rate": 0, "block_rate": 0, "damage_reduction": 0, "effect_hit": 0, "effect_resist": 0, "damage_amplification": 0, "penetration": 0, "resilience": 0, "regeneration": 0}',`review_status`='계수 확인 필요',`updated_at`='2026-11-29T07:59:21Z';
DELETE FROM `hero_skills` WHERE `form_id` = '101206-6';
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101206-6-basic','101206-6','101206',1,'basic','기본 공격','기본 공격',NULL,NULL,'/image/skills/Tex_Skill_1012001.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 2명", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 30.0, "hit_count": 1, "attack_forms": []}, {"scaling_stat": "defense", "scaling_label": "방어력", "coefficient_percent": 35.0, "hit_count": 1, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 30%, 방어력의 35%만큼 1회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마력 결속 - 3명"], "parameters": [{"type": "probability", "value": 30.0, "unit": "%"}, {"type": "hits", "value": 6, "unit": "회"}], "source_text": "[마력 결속 - 3명] : 수정 결정 [30% 확률] [피격 6회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "적군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "확률 상승 : 수정 결정 확률 35%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 2}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "적군 2명", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 수정 결정의 피격 횟수 5회로 감소", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 3}]','기본 공격
적군 2명
- 마법 공격력의 30%, 방어력의 35%만큼 1회 피해
- [마력 결속 - 3명] : 수정 결정 [30% 확률] [피격 6회]
스킬 강화 효과
- 확률 상승 : 수정 결정 확률 35%
6초월 효과
- 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
부가효과 상세내용
- 마력 결속
밀리아는 전투 시작 시 자신과 동일한 유형의 아군이 편성된 수에 따라 추가적인 능력을 획득합니다.
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.','계수 확인 필요','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101206-6-skill1','101206-6','101206',2,'skill1','액티브','수정룡의 거울',100.0,NULL,'/image/skills/Tex_Skill_1012002.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 30.0, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "defense", "scaling_label": "방어력", "coefficient_percent": 32.0, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 30%, 방어력의 32%만큼 2회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마력 결속 - 3명"], "parameters": [{"type": "probability", "value": 50.0, "unit": "%"}, {"type": "hits", "value": 6, "unit": "회"}], "source_text": "[마력 결속 - 3명] : 수정 결정 [50% 확률] [피격 6회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "hits", "value": 4, "unit": "회"}], "source_text": "수정 공명 [100% 확률] [피격 4회 감소]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "확률 상승 : 수정 결정 확률 65%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 3}, {"section": "transcendence", "section_level": 6, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 수정 결정의 피격 횟수 5회로 감소", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 4}]','수정룡의 거울
[쿨타임] : 100
모든 적군
- 마법 공격력의 30%, 방어력의 32%만큼 2회 피해
- [마력 결속 - 3명] : 수정 결정 [50% 확률] [피격 6회]
- 수정 공명 [100% 확률] [피격 4회 감소]
스킬 강화 효과
- 확률 상승 : 수정 결정 확률 65%
6초월 효과
- 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
부가효과 상세내용
- 마력 결속
밀리아는 전투 시작 시 자신과 동일한 유형의 아군이 편성된 수에 따라 추가적인 능력을 획득합니다.
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.
- 수정 공명
대상에게 적용된 수정 결정의 피격 횟수를 지정된 횟수만큼 감소시킵니다.','계수 확인 필요','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101206-6-skill2','101206-6','101206',3,'skill2','액티브','수정의 숨결',104.0,NULL,'/image/skills/Tex_Skill_1012003.png','[{"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "damage", "damage_components": [{"scaling_stat": "magic_attack", "scaling_label": "마법 공격력", "coefficient_percent": 30.0, "hit_count": 2, "attack_forms": []}, {"scaling_stat": "defense", "scaling_label": "방어력", "coefficient_percent": 32.0, "hit_count": 2, "attack_forms": []}], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "마법 공격력의 30%, 방어력의 32%만큼 2회 피해", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "probability", "value": 100.0, "unit": "%"}, {"type": "turns", "value": 3, "unit": "턴"}], "source_text": "빗나감 확률 증가 [100% 확률] [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마력 결속 - 3명"], "parameters": [{"type": "probability", "value": 35.0, "unit": "%"}, {"type": "hits", "value": 4, "unit": "회"}], "source_text": "[마력 결속 - 3명] : 각 공격마다 수정 결정 [35% 확률] [피격 4회]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 빗나감 확률 증가 48%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 3}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "확률 상승 : 수정 결정 확률 45%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 4}, {"section": "transcendence", "section_level": 2, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "효과 추가 : 도발 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 2, "component_order": 5}]','수정의 숨결
[쿨타임] : 104
모든 적군
- 마법 공격력의 30%, 방어력의 32%만큼 2회 피해
- 빗나감 확률 증가 [100% 확률] [3턴 지속]
- [마력 결속 - 3명] : 각 공격마다 수정 결정 [35% 확률] [피격 4회]
스킬 강화 효과
- 효과 상승 : 빗나감 확률 증가 48%
- 확률 상승 : 수정 결정 확률 45%
2초월 효과
자신
- 효과 추가 : 도발 [2턴 지속]
부가효과 상세내용
- 빗나감 확률 증가
공격이 빗나갈 확률이 36% 증가합니다.
- 마력 결속
밀리아는 전투 시작 시 자신과 동일한 유형의 아군이 편성된 수에 따라 추가적인 능력을 획득합니다.
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.
- 도발
적을 도발해 대부분 적대적 공격에 대한 타겟이 됩니다. 진영 내 한명만 도발 혹은 집중 공격을 보유할 수 있습니다.','계수 확인 필요','2026-11-29T07:59:21Z');
INSERT INTO `hero_skills` (`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES ('101206-6-passive','101206-6','101206',4,'passive','패시브','광채의 수정비늘',NULL,NULL,'/image/skills/Tex_Skill_1012004.png','[{"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "신체 강화 : 수정룡 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 0}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["전투당 1회 발동", "사망 시"], "parameters": [], "source_text": "사망 시 생명력 80%로 부활 (전투당 1회 발동)", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 1}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마력 결속 - 4명"], "parameters": [{"type": "turns", "value": 3, "unit": "턴"}], "source_text": "[마력 결속 - 4명] : 행동 제어 면역 [3턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 2}, {"section": "base", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [{"type": "duration", "value": "상시", "unit": ""}], "source_text": "마법 취약 [상시]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 3}, {"section": "base", "section_level": null, "target_side": "ally", "target_selector_text": "모든 마법형 아군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": ["마력 결속 - 5명"], "parameters": [{"type": "turns", "value": 2, "unit": "턴"}], "source_text": "[마력 결속 - 5명] : 자신의 모든 공격 1회 발동 시 시전자 방어력의 45% 만큼 보호막 [2턴 지속]", "review_status": "namu-table-parsed", "section_order": 0, "component_order": 4}, {"section": "upgrade", "section_level": null, "target_side": "ally", "target_selector_text": "자신", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 부활 시 생명력 100%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 5}, {"section": "upgrade", "section_level": null, "target_side": "enemy", "target_selector_text": "모든 적군", "component_kind": "effect", "damage_components": [], "attack_forms": [], "status_effects": [], "conditions": [], "parameters": [], "source_text": "효과 상승 : 마법 취약 20%", "review_status": "namu-table-parsed", "section_order": 1, "component_order": 6}]','광채의 수정비늘
자신
- 신체 강화 : 수정룡 [상시]
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
- [마력 결속 - 4명] : 행동 제어 면역 [3턴 지속]
모든 적군
- 마법 취약 [상시]
모든 마법형 아군
- [마력 결속 - 5명] : 자신의 모든 공격 1회 발동 시 시전자 방어력의 45% 만큼 보호막 [2턴 지속]
스킬 강화 효과
자신
- 효과 상승 : 부활 시 생명력 100%
모든 적군
- 효과 상승 : 마법 취약 20%
부가효과 상세내용
- 신체 강화 : 수정룡
밀리아의 기본 방어력과 생명력이 상승합니다.
- 마력 결속
밀리아는 전투 시작 시 자신과 동일한 유형의 아군이 편성된 수에 따라 추가적인 능력을 획득합니다.
- 부활
사망한 대상이 부활합니다.
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.
- 마법 취약
받는 마법 피해가 17% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.','계수 확인 필요','2026-11-29T07:59:21Z');
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 60%, 방어력의 70%
- 확률 상승 : 빙극 확률 50%
6초월 효과
- 대상 수 변경 : 빙극 효과 대상 적군 3명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101196-6-10119601';
UPDATE `hero_skills` SET `raw_excerpt` = '패왕의 기억
[쿨타임] : 75
모든 적군
- 물리 공격력의 65%, 방어력의 70%만큼 1회
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 75%, 방어력의 85%
- 확률 상승 : 빙극 확률 70%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101196-6-10119602';
UPDATE `hero_skills` SET `raw_excerpt` = '창공의 패왕
[쿨타임] : 88
모든 적군
- 물리 공격력의 30%, 방어력의 33%만큼 2회
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 35%, 방어력의 38%
- 확률 상승 : 빙극 확률 70%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101196-6-10119603';
UPDATE `hero_skills` SET `raw_excerpt` = '얼음 여왕의 가호
자신
- 전투 시작 시 아군에 만능형 영웅이 3명 이상 있을 시, 자신의 생명력이 50%이하가 되면 시전자 방어력의 165%만큼 생명력 회복 (전투당 2회 발동)
-
-
모든 적군
-
적군 3명
- 자신의 모든 공격 2회 발동 시 물리 공격력의 60%, 방어력의 65%만큼 1회 피해
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 효과 상승 : 방어력 비례 막기 확률 최대 증가 수치 33%
2초월 효과
- 효과 상승 : 효과 적용 확률 감소 26%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101196-6-10119604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
자신, 공격력이 가장 높은 아군
- 스킬
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 130%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101566-6-10156601';
UPDATE `hero_skills` SET `raw_excerpt` = '화첨창술
[쿨타임] : 84
적군 3명
- 마법 공격력의 175%만큼 1회 피해 (대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 피해량 상승: 마법 공격력의 225%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101566-6-10156602';
UPDATE `hero_skills` SET `raw_excerpt` = '''혼천릉파'' 하위호환 스킬
[쿨타임] : 84
적군 3명
- 마법 공격력의 260%만큼 1회 피해 (대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 피해량 상승: 마법 공격력의 335%
6초월 효과
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101566-6-10156603';
UPDATE `hero_skills` SET `raw_excerpt` = '연꽃의 보호
자신
- 자신의 생명력이 50% 이하가 되면
-
아군(마법형)
-
스킬 강화 효과
- 효과 상승: 치명타 확률 증가 33%
- 효과 상승: 3인 공격기 피해량 증가 33%
2초월 효과
모든 아군
- 효과 추가: 자신의 스킬 1회 발동 시 시전자 마법 공격력의 55%만큼
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101566-6-10156604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 60%, 시전자 최대 생명력 14%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-6-10049601';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 방패
[쿨타임] : 96
자신
-
-
아군 3명
-
스킬 강화 효과
- 회복량 상승 : 지속 회복량이 시전자 생명력의 20%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-6-10049602';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 일격
[쿨타임] : 70
적군 3명
- 물리 공격력의 80%, 시전자 최대 생명력의 19% 만큼 1회 피해
-
-
스킬 강화 효과
- 확률 상승: 즉사 확률 40%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-6-10049603';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 기사
모든 아군
-
자신
- 시전자 최대 생명력의 39%만큼
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 최대 생명력의 45%
2초월 효과
모든 적군
- 효과 추가 :
6초월 효과
- 효과 추가 : 자신의 생명력이 50% 이하가 되면 시전자 최대 생명력 39%만큼
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-6-10049604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101616-6-10161601';
UPDATE `hero_skills` SET `raw_excerpt` = '청룡월파참
[쿨타임] : 68
단일 적군
-
- 물리 공격력의 390%만큼 1회
스킬 강화 효과
- 피해량 상승: 물리 공격력의 470%
6초월 효과
- 효과 추가: 치명타 확률 100% 추가 적용
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101616-6-10161602';
UPDATE `hero_skills` SET `raw_excerpt` = '진두지휘
[쿨타임] : 96
모든 아군
-
- 해제한 디버프 1개당
- 아군에게 해제 가능한 디버프가 있어야 사용 가능
스킬 강화 효과
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101616-6-10161603';
UPDATE `hero_skills` SET `raw_excerpt` = '만인지적
모든 아군
-
- 자신의 기본 공격 1회 발동 시
아군 후열
-
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 턴 상승: 물리 피해량 증가 [3턴 지속]
2초월 효과
아군 후열
- 효과 추가:
- 효과 추가: 자신의 모든 공격 2회 발동 시
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101616-6-10161604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%, 시전자 최대 생명력의 14%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100986-6-10098601';
UPDATE `hero_skills` SET `raw_excerpt` = '잘못된 기록
[쿨타임] : 77
적군 2명
-
스킬 강화 효과
- 효과 상승 : 생명력 전환 25%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100986-6-10098602';
UPDATE `hero_skills` SET `raw_excerpt` = '파멸의 고서
[쿨타임] : 70
적군 3명 (버프가 많은 순)
- 마법 공격력의 80%, 시전자 최대 생명력의 19%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 95%, 시전자 최대 생명력의 22%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100986-6-10098603';
UPDATE `hero_skills` SET `raw_excerpt` = '칼보다 강한 펜
모든 아군
-
스킬 강화 효과
- 효과 상승 : 마법 공격력 증가 23%
6초월 효과
자신
- 효과 추가 : 자신의 스킬 1회 발동 시 시전자 최대 생명력의 32%만큼
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100986-6-10098604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 확률 상승 : 감전 확률 35%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100856-6-10085601';
UPDATE `hero_skills` SET `raw_excerpt` = '100만 볼트
[쿨타임] : 80
모든 적군
- 마법 공격력의 90%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 110%
2초월 효과
- 확률 상승 : 감전 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100856-6-10085602';
UPDATE `hero_skills` SET `raw_excerpt` = '시간 조작
[쿨타임] : 104
모든 적군
- 마법 공격력의 115%만큼 1회 피해
-
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 135%
- 효과 상승 : 스킬 쿨타임 증가 효과 19초
6초월 효과
- 확률 상승 : 스킬 쿨타임 증가 확률 70%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100856-6-10085603';
UPDATE `hero_skills` SET `raw_excerpt` = '예비 전력
자신
- 시전자 마법 공격력의 160%만큼
-
스킬 강화 효과
- 효과 상승 : 효과 적중 증가 효과 49%
- 효과 상승 : 보호막 흡수량이 마법 공격력의 200%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100856-6-10085604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 1명
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%만큼 1회 피해', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101176-6-10117601';
UPDATE `hero_skills` SET `raw_excerpt` = '비화선
[쿨타임] : 72
적군 1명
- 마법 공격력의 270%만큼 1회 피해
- 대상 최대 생명력의 20%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 350% 제한)
스킬 강화 효과
- 피해량 상승: 마법 공격력의 330%만큼 1회 피해
6초월 효과
- 피해량 상승: 대상 최대 생명력의 26%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 700% 제한)', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101176-6-10117602';
UPDATE `hero_skills` SET `raw_excerpt` = '불나비
[쿨타임] : 88
모든 아군
-
모든 적군
-
- 마법 공격력의 130% 만큼 1회 피해
스킬 강화 효과
- 효과 상승: 마법 공격력 증가 33%
- 피해량 상승: 마법 공격력의 155%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101176-6-10117603';
UPDATE `hero_skills` SET `raw_excerpt` = '기민한 움직임
모든 아군
-
- 자신의 기본 공격 1회 발동 시
공격력이 가장 높은 아군 2명
-
스킬 강화 효과
- 효과 상승: 마법 공격력 증가 27%
2초월 효과
모든 아군
- 효과 추가: 자신의 스킬 2회 발동 시 시전자 마법 공격력의 55%만큼
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101176-6-10117604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 확률 상승 : 출혈 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101866-6-10186601';
UPDATE `hero_skills` SET `raw_excerpt` = '룰렛맨
[쿨타임] : 80
모든 아군
-
스킬 강화 효과
- 효과 상승 : 치명타 피해 증가 49%
2초월 효과
적군 3명
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101866-6-10186602';
UPDATE `hero_skills` SET `raw_excerpt` = '진수성참
[쿨타임] : 84
적군 3명
- 물리 공격력의 145%만큼 1회 피해
- 치명타 발생 시 물리 공격력의 65%만큼 추가 피해
모든 아군
- 시전자 물리 공격력의 55% 만큼 생명력 회복
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 170%
- 회복량 상승 : 생명력 회복량이 물리 공격력의 65%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101866-6-10186603';
UPDATE `hero_skills` SET `raw_excerpt` = '상회대표
모든 아군
-
- 자신의 기본 공격 1회 발동 시
- 자신의 모든 공격 1회 발동 시
스킬 강화 효과
- 효과 상승 : [7첩 반상] 받는 물리 피해량 감소 5%
6초월 효과
- 효과 추가 : 자신의 스킬 1회 발동 시 시전자 물리 공격력의 55% 만큼
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101866-6-10186604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101896-6-10189601';
UPDATE `hero_skills` SET `raw_excerpt` = '황천의 숨결
[쿨타임] : 120
모든 적군
- 마법 공격력의 60%만큼 1회 피해
- 대상이 [중독] 상태일 경우 마법 공격력의 19%만큼 추가 고정 피해
모든 아군
- 시전자 마법 공격력의 55%만큼
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 70%
- 피해량 상승 : 고정 피해 22%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101896-6-10189602';
UPDATE `hero_skills` SET `raw_excerpt` = '심연의 손길
[쿨타임] : 112
모든 적군
- 마법 공격력의 130%만큼 1회
-
-
스킬 강화 효과
- 확률 상승 : 극독 확률 75%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101896-6-10189603';
UPDATE `hero_skills` SET `raw_excerpt` = '황천의 동행자
자신
-
- 사망 시
모든 아군
-
-
모든 적군
- 아군의 스킬 2회 발동 시 마법 공격력의 50%만큼 1회 피해
- 아군의 스킬 2회 발동 시
- 아군의 스킬 2회 발동 시
스킬 강화 효과
- 효과 상승 : 마법 피해량 증가 20%
2초월 효과
자신과 동일 열 아군(마법형)
- 효과 추가: 모든 피해 면역 [1턴 지속]
6초월 효과
자신
- 효과 추가 : 아군 사망 시, 불굴 효과의 피격 횟수 1회 증가
모든 적군
- 효과 추가: 마법 취약 20% [100% 확률] [2턴 지속]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101896-6-10189604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 60%, 방어력의 70%
- 효과 상승: 모든 공격력 감소 9%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101696-6-10169601';
UPDATE `hero_skills` SET `raw_excerpt` = '전창의 비
[쿨타임] : 104
적군 4명
- 물리 공격력의 25%, 방어력의 27%만큼 2회
- 각 공격마다
-
-
스킬 강화 효과
- 효과 상승: 치명타 확률 감소 25%
- 효과 상승: 약점 공격 확률 감소 30%
2초월 효과
- 턴 상승: 치명타 확률 감소 [4턴 지속]
- 턴 상승: 약점 공격 확률 감소 [4턴 지속]
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101696-6-10169602';
UPDATE `hero_skills` SET `raw_excerpt` = '작렬하는 창연
[쿨타임] : 104
적군 4명
- 물리 공격력의 42%, 방어력의 47%만큼 2회 피해 (자신이 잃은 생명력에 비례해 최대 100%만큼 피해량 증가)
스킬 강화 효과
- 피해량 상승: 물리 공격력의 50%, 방어력의 55%
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101696-6-10169603';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 마법 공격력의 120%만큼 1회 피해', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100426-6-10042601';
UPDATE `hero_skills` SET `raw_excerpt` = '얼음 파편
단일 적군
- 마법 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 340%
6초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100426-6-10042602';
UPDATE `hero_skills` SET `raw_excerpt` = '블리자드
모든 적군
- 마법 공격력의 95%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 115%
2초월 효과
- 확률 상승 : 빙결 확률 70%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100426-6-10042603';
UPDATE `hero_skills` SET `raw_excerpt` = '설원의 지배자
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100426-6-10042604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
아군 (자신, 공격력이 가장 높은 아군)
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 효과 상승 : 스킬 쿨타임 감소 효과 9초
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101296-6-10129601';
UPDATE `hero_skills` SET `raw_excerpt` = '강자 사냥
[쿨타임] : 84
적군 3명
- 물리 공격력의 130%만큼 1회 피해
-
자신
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 155%
자신
- 효과 추가 :
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101296-6-10129602';
UPDATE `hero_skills` SET `raw_excerpt` = '광풍참
[쿨타임] : 105
적군 3명
- 물리 공격력의 145%만큼 1회 피해 (대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)
- 약점 공격 피해 발생 시 물리 공격력의 230%만큼 추가 피해 (대상이 잃은 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 170%
- 피해량 상승 : 약점 공격 피해 발생 시 물리 공격력의 270%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101296-6-10129603';
UPDATE `hero_skills` SET `raw_excerpt` = '쾌속의 마검사
모든 아군
-
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
- 효과 상승 : 3인 공격기 피해량 증가 31%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101296-6-10129604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50% 방어력의 60% 만큼 1회 피해
스킬 강화 효과
- 피해량 증가 : 물리 공격력의 60% 방어력의 70%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100146-6-10014601';
UPDATE `hero_skills` SET `raw_excerpt` = '강철의 피부
[쿨타임] : 45
자신
-
스킬 강화 효과
- 효과 상승 : 방어력 증가 44%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100146-6-10014602';
UPDATE `hero_skills` SET `raw_excerpt` = '오크킹의 함성
[쿨타임] : 48
자신
-
-
스킬 강화 효과
- 효과 상승 : 막기 확률 증가 45%
6초월 효과
- 효과 추가 : 방어력의 310%만큼
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100146-6-10014603';
UPDATE `hero_skills` SET `raw_excerpt` = '불굴의 오크
자신
-
스킬 강화 효과
- 효과 상승 : 물리 감쇄 24%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100146-6-10014604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101716-6-10171601';
UPDATE `hero_skills` SET `raw_excerpt` = '약속된 전장
[쿨타임] : 105
적군 3명
- 물리 공격력의 145%만큼 1회 피해
자신
-
스킬 강화 효과
적군 3명
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101716-6-10171602';
UPDATE `hero_skills` SET `raw_excerpt` = '절대 창의 주스트
[쿨타임] : 108
적군 1명(전열 우선)
- 전투 시작 시 아군에 공격형 영웅 5명 이상 있을 시,
- 물리 공격력의 76%만큼 4회
- 대상의 공격력이 자신의 공격력보다 낮을 경우 각 공격마다 물리 공격력의 91%만큼
스킬 강화 효과
- 피해량 상승: 물리 공격력의 101%
6초월 효과
- 효과 추가: 해당 스킬의 직접 피해로 적군 처치 시 [절대 창의 주스트]
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101716-6-10171603';
UPDATE `hero_skills` SET `raw_excerpt` = '영웅 무쌍
자신
-
- 사망 시
- 자신의 스킬 1회 발동 시, 불굴 효과의 피격 횟수 1회 증가
모든 아군
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제 (전투당 1회 발동)
- 디버프 해제 시,
모든 적군
-
-
스킬 강화 효과
모든 적군
- 효과 상승: 방어력 감소 24%
- 효과 상승: 막기 확률 감소 23%
2초월 효과
자신
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101716-6-10171604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 130%
2초월 효과
- 대상 수 변경: 적군 2명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101706-6-10170601';
UPDATE `hero_skills` SET `raw_excerpt` = '광명의 도래
[쿨타임] : 96
모든 적군
- 대상이 보유하고 있는 디버프 1개당 각 공격마다 마법 공격력의 9%만큼 추가 피해 [최대 8개]
- 마법 공격력의 65%만큼 2회 피해 [치명타 확률 30% 추가 적용]
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 75%
6초월 효과
- 효과 상승: 치명타 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101706-6-10170602';
UPDATE `hero_skills` SET `raw_excerpt` = '우주의 균열
[쿨타임] : 120
모든 적군
- 마법 공격력의 42%, 대상 최대 생명력의 5%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 50% 제한) [치명타 확률 30% 추가 적용]
-
스킬 강화 효과
- 효과 추가:
6초월 효과
- 효과 상승: 치명타 확률 100% 추가 적용
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101706-6-10170603';
UPDATE `hero_skills` SET `raw_excerpt` = '조화의 비원
자신
- 자신의 생명력이 70% 이하가 되면
- 사망 시
- 불사 발동 시
모든 아군
- 자신의 기본 공격 2회 혹은 스킬 1회 발동마다 시전자 마법 공격력의 32% 만큼 생명력 회복 (마법형 5명 이상 편성 시)
- 자신의 기본 공격 2회 혹은 스킬 1회 발동마다
모든 적군
-
스킬 강화 효과
모든 적군
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101706-6-10170604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100216-6-10021601';
UPDATE `hero_skills` SET `raw_excerpt` = '무차별 살육
[쿨타임] : 66
단일 적군
- 물리 공격력의 230%만큼 1회 피해
-
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 270%
- 효과 상승 : 방어력 감소 39%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100216-6-10021602';
UPDATE `hero_skills` SET `raw_excerpt` = '사자의 포효
[쿨타임] : 70
적군 3명
- 물리 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 145%
- 효과 상승 : 피해량 감소 13%
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100216-6-10021603';
UPDATE `hero_skills` SET `raw_excerpt` = '야수의 근성
모든 아군
-
- 자신의 기본 공격 1회 발동시
스킬 강화 효과
자신
- 효과 추가 :
6초월 효과
자신
- 효과 추가 : 사망 시 생명력 80%로
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100216-6-10021604';
UPDATE `hero_skills` SET `raw_excerpt` = '야수의 근성
모든 아군
-
- 자신의 기본 공격 1회 발동시
스킬 강화 효과
자신
- 효과 추가 :
6초월 효과
자신
- 효과 추가 : 사망 시 생명력 80%로
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100216-6-10021614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101186-6-10118601';
UPDATE `hero_skills` SET `raw_excerpt` = '쾌속살법
[쿨타임] : 80
모든 적군
- 물리 공격력의 47%만큼 2회 피해
-
스킬 강화 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101186-6-10118602';
UPDATE `hero_skills` SET `raw_excerpt` = '단도폭우
[쿨타임] : 80
모든 적군
- 물리 공격력의 47%만큼 2회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 57%만큼 2회 피해
2초월 효과
- 효과 추가 : 각 공격마다
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101186-6-10118603';
UPDATE `hero_skills` SET `raw_excerpt` = '은신
자신
-
-
스킬 강화 효과
- 위장 [3턴 지속]
6초월 효과
- 효과 상승 : 물리 공격력 증가 31%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101186-6-10118604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 확률 상승 : 화상 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100606-6-10060601';
UPDATE `hero_skills` SET `raw_excerpt` = '염화
[쿨타임] : 84
단일 적군
- 물리 공격력의 102%만큼 2회 피해
-
-
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 122%
6초월 효과
- 대상 수 변경 : 적군 3명
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100606-6-10060602';
UPDATE `hero_skills` SET `raw_excerpt` = '불새
[쿨타임] : 84
적군 3명
-
-
- 물리 공격력의 160%만큼 1회 피해
스킬 강화 효과
- 효과 상승 : 방어력 감소 36%
- 효과 상승 : 물리 취약 28%
2초월 효과
- 턴 상승 : 방어력 감소 지속 4턴
- 턴 상승 : 물리 취약 지속 4턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100606-6-10060603';
UPDATE `hero_skills` SET `raw_excerpt` = '화염의 힘
모든 아군
-
자신
- 사망시 생명력 80%로
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 100%
- 효과 상승 : 약점 공격 확률 증가 27%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100606-6-10060604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 65%, 방어력의 75%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100566-6-10056601';
UPDATE `hero_skills` SET `raw_excerpt` = '돌격
[쿨타임] : 78
적군 3명 (버프가 많은 순)
-
- 물리 공격력의 75%, 방어력 85%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 85%, 방어력 100%
- 확률 상승 : 기절 확률 65%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100566-6-10056602';
UPDATE `hero_skills` SET `raw_excerpt` = '견고한 방패
모든 아군
-
자신
-
-
반격 발동 시 단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 방어력 증가 24%
- 효과 상승 : 감쇄 효과 20%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100566-6-10056604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 마법 공격력의 30%, 시전자 최대 생명력의 7%만큼 추가 피해
스킬 강화 효과
- 효과 추가 : 효과 저항 감소 16% [100% 확률] [2턴 지속]', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101226-6-10122601';
UPDATE `hero_skills` SET `raw_excerpt` = '달빛의 심판
[쿨타임] : 80
모든 적군
- 마법 공격력의 30%, 시전자 최대 생명력의 7%만큼 2회 피해
-
스킬 강화 효과
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101226-6-10122602';
UPDATE `hero_skills` SET `raw_excerpt` = '성령의 기도
[쿨타임] : 112
아군 2명
- 사망한 대상을 생명력 40%로
모든 적군
-
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 55%
아군 2명
- 효과 추가 : 부활 시
6초월 효과
- 대상 수 변경 : 아군 전체
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101226-6-10122603';
UPDATE `hero_skills` SET `raw_excerpt` = '망자의 축복
자신
-
- 자신의 생명력이 50% 이하가 되면
아군 (방어형, 만능형)
-
스킬 강화 효과
- 턴 상승 :
2초월 효과
- 효과 상승 : 효과 적용 확률 증가 26%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101226-6-10122604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100846-6-10084601';
UPDATE `hero_skills` SET `raw_excerpt` = '근거리 연사
[쿨타임] : 70
적군 3명
- 마법 공격력의 75%만큼 2회 피해
- 약점 공격 피해 발생 시 마법 공격력의 35% 만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 90%
- 피해량 상승 : 약점 공격 피해 발생 시 마법 공격력의 42%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100846-6-10084602';
UPDATE `hero_skills` SET `raw_excerpt` = '폭격 지원
[쿨타임] : 70
적군 3명
- 마법 공격력의 145%만큼 1회 피해
- 약점 공격 발생 시 마법 공격력의 130%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 170%
- 피해량 상승 : 약점 공격 발생 시 마법 공격력 155%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100846-6-10084603';
UPDATE `hero_skills` SET `raw_excerpt` = '뒷거래
자신
-
-
- 자신이 스킬 1회 발동 시 마법 공격력 증가 95%만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 마법 피해량 증가 효과 29%
- 효과 상승: 약점 공격 확률 증가 39%
2초월 효과
- 효과 추가: 자신의 스킬 1회 발동 시 약점 공격 피해량 증가 48% [5턴 지속]
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100846-6-10084604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 물리 공격력 감소 11%
부가효과 상세내용
- 
[쿨타임] : 95
- 시전자 방어력의 100%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 방어력의 120%
6초월 효과
아군 후열(마법형)
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100806-6-10080601';
UPDATE `hero_skills` SET `raw_excerpt` = '신비의 춤사위
[쿨타임] : 95
모든 아군
- 시전자 방어력의 100%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 방어력의 120%
6초월 효과
아군 후열(마법형)
- 효과 추가 : 스킬 쿨타임 감소 15초
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100806-6-10080602';
UPDATE `hero_skills` SET `raw_excerpt` = '신내림
[쿨타임] : 80
모든 아군
-
-
스킬 강화 효과
- 효과 상승 : 방어력 증가 22%
2초월 효과
- 효과 상승 : 디버프 해제 3개
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100806-6-10080603';
UPDATE `hero_skills` SET `raw_excerpt` = '영적능력
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 방어력의 92%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100806-6-10080604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12% 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 60%, 시전자 최대 생명력의 14%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100646-6-10064601';
UPDATE `hero_skills` SET `raw_excerpt` = '금강불괴
[쿨타임] : 90
자신
-
-
스킬 강화 효과
- 턴 상승 : 물리 피해 면역 지속 3턴
6초월 효과
- 쿨타임 감소 : 스킬 쿨타임 68초
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100646-6-10064602';
UPDATE `hero_skills` SET `raw_excerpt` = '패도멸악권
[쿨타임] : 90
단일 적군
-
- 물리 공격력의 120%, 시전자 최대 생명력의 29%만큼 1회 피해
스킬 강화 효과
- 효과 상승 : 생명력 전환 11%
2초월 효과
- 쿨타임 감소 : 스킬 쿨타임 68초
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100646-6-10064603';
UPDATE `hero_skills` SET `raw_excerpt` = '응보의 진언
자신
-
- 자신의 생명력이 50% 이하가 되면 시전자 최대 생명력의 29%만큼 생명력 회복 (전투당 1회 발동)
반격 발동 시 단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
-
스킬 강화 효과
- 확률 상승 : 반격 확률 38%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100646-6-10064604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공겨력의 60%, 시전자 최대 생명력의 14%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100896-6-10089601';
UPDATE `hero_skills` SET `raw_excerpt` = '투창
[쿨타임] : 108
적군 1명(후열 우선)
- 물리 공격력의 315%, 시전자 최대 생명력의 75%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 380%, 시전자 최대 생명력의 91%
2초월 효과
- 효과 추가 : 치명타 확률 100% 추가 적용
6초월 효과
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100896-6-10089602';
UPDATE `hero_skills` SET `raw_excerpt` = '진형 굳히기
[쿨타임] : 133
모든 아군
- 시전자 최대 생명력의 31%만큼
스킬 강화 효과
- 턴 상승 : 보호막 지속 3턴
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100896-6-10089603';
UPDATE `hero_skills` SET `raw_excerpt` = '공성 방패
모든 아군
-
자신
-
스킬 강화 효과
- 효과 상승: 막기 확률 증가 23%
- 효과 상승: 감쇄 효과 20%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100896-6-10089604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%
2초월 효과
자신
- 회복 추가: 마법 공격력의 45%만큼 생명력 회복', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101496-6-10149601';
UPDATE `hero_skills` SET `raw_excerpt` = '기공탄
[쿨타임] : 60
단일 적군
- 마법 공격력의 30%만큼 7회 피해
-
스킬 강화 효과
- 효과 상승: 피해량 감소 20%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101496-6-10149602';
UPDATE `hero_skills` SET `raw_excerpt` = '폭룡승천각
[쿨타임] : 70
적군 3명
- 마법 공격력의 20%만큼 5회
- 대상의
스킬 강화 효과
- 피해량 상승: 마법 공격력의 25%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101496-6-10149603';
UPDATE `hero_skills` SET `raw_excerpt` = '순기흡공
모든 아군
-
스킬 강화 효과
- 효과 상승: 효과 적중 증가 25%
6초월 효과
- 효과 추가: 자신의 스킬 1회 발동 시 시전자 마법 공격력의 45% 만큼 보호막 [2턴 지속]
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101496-6-10149604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
현재 생명력이 가장 낮은 아군(자신 제외)', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100726-6-10072601';
UPDATE `hero_skills` SET `raw_excerpt` = '행진가
[쿨타임] : 114
모든 아군
- 시전자 최대 생명력의 21% 만큼 생명력 회복
-
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 최대 생명력의 24%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100726-6-10072602';
UPDATE `hero_skills` SET `raw_excerpt` = '따뜻한 울림
[쿨타임] : 120
모든 아군
-
적군 전열
-
스킬 강화 효과
- 효과 상승 : 피해량 증가 효과 28%
6초월 효과
- 대상 수 변경 : 적군 전체
- 효과 상승 : 방어력 감소 41%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100726-6-10072603';
UPDATE `hero_skills` SET `raw_excerpt` = '불협화음
모든 아군
-
자신
- 시전자 최대 생명력의 39%만큼
스킬 강화 효과
- 효과 상승 : 효과 저항 증가 효과 34%
- 효과 상승 : 보호막 흡수량이 최대 생명력의 45%
2초월 효과
모든 아군
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100726-6-10072604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 마법 공격력의 55%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 65%
- 확률 상승 : 혼란 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101416-6-10141601';
UPDATE `hero_skills` SET `raw_excerpt` = '용린성하
[쿨타임] : 80
적군 4명
- 대상의
- 마법 공격력의 62%만큼 2회 피해
스킬 강화 효과
- 피해량 추가 : 약점 공격 피해 발생 시 각 공격마다 마법 공격력의 37%만큼 추가 피해
6초월 효과
- 효과 추가 : 해당 스킬의 직접 피해로 적군 처치 시 [용린성하]
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101416-6-10141602';
UPDATE `hero_skills` SET `raw_excerpt` = '용제의 진노
[쿨타임] : 96
적군 4명
- 마법 공격력의 70%만큼 2회 피해
- 대상의 현재 생명력이 50% 이상일 경우 각 공격마다 마법 공격력의 42%만큼 추가 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 90%
- 효과 추가: 약점 공격 확률 감소 30% [100% 확률] [3턴 지속]
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101416-6-10141603';
UPDATE `hero_skills` SET `raw_excerpt` = '홍린포
자신
-
- 사망 시 생명력 80%로
- 자신의 스킬 1회 발동 시
모든 아군
-
모든 적군
-
스킬 강화 효과
- 효과 상승: 약점 공격 피해량 증가: 23%
- 효과 상승: 약점 공격 확률 감소: 22%
2초월 효과
- 효과 상승 : 부활 시 생명력 100%
- 효과 추가 : 자신 부활 시
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101416-6-10141604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
- 전투 시작 시 아군에 마법형 영웅이 3명 이상 있을 경우,
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%
- 확률 상승: 마력 역류 50%
6초월 효과
- 효과 변경 : 마력 역류 피해량 15%로 변경, 마력 역류 전이 대상 4명으로 변경
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101126-6-10112601';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠 강탈
[쿨타임] : 96
모든 마법형 아군
- 시전자 마법 공격력의 40%만큼
모든 적군
- 마법 공격력의 60%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 70%
- 확률 상승 : 기절 확률 55%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101126-6-10112602';
UPDATE `hero_skills` SET `raw_excerpt` = '금지된 실험
[쿨타임] : 88
모든 적군
- 마법 공격력의 52%만큼 2회 피해
- 전투 시작 시 아군에 마법형 영웅이 3명 이상 있을 경우, 각 공격마다
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%
- 확률 상승 : 마력 역류 50%
6초월 효과
- 효과 변경 : 마력 역류 피해량 15%로 변경, 마력 역류 전이 대상 4명으로 변경
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101126-6-10112603';
UPDATE `hero_skills` SET `raw_excerpt` = '타락한 마법사
자신
-
모든 적군
-
스킬 강화 효과
- 효과 상승 : 축복의 피격 제한 수치가 최대 생명력의 25%를 넘을 수 없습니다.
2초월 효과
적군 3명
- 효과 추가 : 전투 시작 시 아군에 마법형 영웅이 3명 이상 있을 경우, 자신의 모든 공격 3회 발동 시
6초월 효과
- 효과 변경 : 마력 역류 피해량 15%로 변경, 마력 역류 전이 대상 4명으로 변경
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101126-6-10112604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100946-6-10094601';
UPDATE `hero_skills` SET `raw_excerpt` = '호신용 총
[쿨타임] : 72
공격력이 가장 높은 적군
- 물리 공격력의 95%만큼 3회 피해
-
스킬 강화 효과
- 턴 상승 : 실명 지속 4턴
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100946-6-10094602';
UPDATE `hero_skills` SET `raw_excerpt` = '무차별 난사
[쿨타임] : 98
적군 3명
- 물리 공격력의 38%만큼 3회 피해
-
-
-
스킬 강화 효과
- 확률 상승 : 화상 확률 40%
- 확률 상승 : 중독 확률 40%
- 확률 상승 : 출혈 확률 40%
6초월 효과
- 효과 상승 : 출혈 적용 횟수 2회
- 효과 상승 : 화상 적용 횟수 2회
- 효과 상승 : 중독 적용 횟수 2회
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100946-6-10094603';
UPDATE `hero_skills` SET `raw_excerpt` = '허세
모든 아군
-
스킬 강화 효과
- 효과 상승 : 물리 피해량 증가 15%
2초월 효과
자신
- 효과 추가 : 시전자 물리 공격력의 160%만큼
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100946-6-10094604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101726-6-10172601';
UPDATE `hero_skills` SET `raw_excerpt` = '깨어난 야수
[쿨타임] : 70
적군 3명
- 마법 공격력의 57%만큼 2회 피해
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 67%
- 확률 상승: 즉사 확률 40%
6초월 효과
- 대상 수 변경: 적군 전체
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101726-6-10172602';
UPDATE `hero_skills` SET `raw_excerpt` = '이 스킬 단일만 보면 평범한 광역 즉사 스킬이지만 패시브 효과와의 연계랑 죽음의 안개로 공포를 걸린 상대에게 쓸 때 성능이 제대로 나온다.
[쿨타임] : 80
적군 4명
- 마법 공격력의 57%만큼 2회 피해
- 대상의
-
- 대상의 공격력이 자신의 공격력보다 낮을 경우,
스킬 강화 효과
- 피해량 상승: 마법 공격력의 67%
- 확률 상승: 즉사 확률 45%
2초월 효과
자신
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101726-6-10172603';
UPDATE `hero_skills` SET `raw_excerpt` = '파멸의 안개
자신
-
- 사망 시 생명력 80%로
모든 아군
-
- 자신의 스킬 2회 발동 시
스킬 강화 효과
- 효과 상승: 부활 시 생명력 100%
- 효과 상승: 효과 적중 증가 34%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101726-6-10172604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101396-6-10139601';
UPDATE `hero_skills` SET `raw_excerpt` = '살육의 춤
[쿨타임] : 70
적군 3명
-
- 마법 공격력의 145%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 170%
2초월 효과
아군 후열
- 효과 추가:
6초월 효과
- 피해량 추가: 약점 공격 피해 발생 시 마법 공격력의 75%만큼 추가 피해
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101396-6-10139602';
UPDATE `hero_skills` SET `raw_excerpt` = '교만의 일격
[쿨타임] : 70
적군 3명
- 대상의
- 마법 공격력의 160%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 185%
6초월 효과
- 피해량 추가 : 약점 공격 피해 발생 시 마법 공격력의 85%만큼 추가 피해
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101396-6-10139603';
UPDATE `hero_skills` SET `raw_excerpt` = '호시탐탐
모든 아군
- 자신의 스킬 2회 발동 시
-
스킬 강화 효과
자신
- 효과 추가 :
- 회복 추가 : 권능 발동 시 최대 생명력의 30% 만큼 생명력 회복
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101396-6-10139604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100% 만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100636-6-10063601';
UPDATE `hero_skills` SET `raw_excerpt` = '모래열풍
[쿨타임] : 84
적군 3명
- 마법 공격력의 95% 만큼 2회
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 110%
- 효과 상승 : 스킬 쿨타임 증가 23초
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100636-6-10063602';
UPDATE `hero_skills` SET `raw_excerpt` = '메마른 해일
[쿨타임] : 96
적군 4명
- 마법 공격력의 70% 만큼 2회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 82%
- 확률 상승 : 석화 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100636-6-10063603';
UPDATE `hero_skills` SET `raw_excerpt` = '사막의 마법사
자신
-
모든 적군
-
스킬 강화 효과
- 턴 상승 : 모든 피해 면역 지속 3턴
- 효과 상승 : 방어력 감소 24%
6초월 효과
모든 적군
- 효과 추가 : 자신의 스킬 1회 발동 시
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100636-6-10063604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100916-6-10091601';
UPDATE `hero_skills` SET `raw_excerpt` = '죽음의 그림자
[쿨타임]: 60
적군 3명
- 물리 공격력의 95%만큼 2회
- 해당 스킬의 직접 피해로 적군 처치 시 100% 위력으로 연속 발동
스킬 강화 효과
- 피해량 상승: 물리 공격력의 110%
자신
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100916-6-10091603';
UPDATE `hero_skills` SET `raw_excerpt` = '사신의 딸
자신
-
-
협공 발동 시 단일 적군
- 물리 공격력의 100%만큼 1회 피해
적군 3명
- 자신의 모든 공격 3회 발동 시 1,285만큼 1회
스킬 강화 효과
- 확률 상승: 협공 확률 30%
2초월 효과
- 피해량 상승: 고정 피해 1485
6초월 효과
자신
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100916-6-10091604';
UPDATE `hero_skills` SET `raw_excerpt` = '사신의 딸
자신
-
-
협공 발동 시 단일 적군
- 물리 공격력의 100%만큼 1회 피해
적군 3명
- 자신의 모든 공격 3회 발동 시 1,285만큼 1회
스킬 강화 효과
- 확률 상승: 협공 확률 30%
2초월 효과
- 피해량 상승: 고정 피해 1485
6초월 효과
자신
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100916-6-10091614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100286-6-10028601';
UPDATE `hero_skills` SET `raw_excerpt` = '마력 분출
[쿨타임] : 60
단일 적군
- 마법 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 340%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100286-6-10028602';
UPDATE `hero_skills` SET `raw_excerpt` = '마력의 구슬
[쿨타임] : 70
적군 3명
- 마법 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 145%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100286-6-10028603';
UPDATE `hero_skills` SET `raw_excerpt` = '죽음 극복
자신
- 사망 시
스킬 강화 효과
- 턴 상승 : 불사 지속 3턴
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100286-6-10028604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101546-6-10154601';
UPDATE `hero_skills` SET `raw_excerpt` = '섬광십무
[쿨타임] : 81
단일 적군
- 물리 공격력의 340%만큼 1회
스킬 강화 효과
- 피해량 상승: 물리 공격력의 410%
2초월 효과
모든 아군
- 회복 추가: 물리 공격력의 30%만큼 생명력 회복
6초월 효과
- 효과 상승: 방어 무시 효율 증가 65%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101546-6-10154602';
UPDATE `hero_skills` SET `raw_excerpt` = '쌍절태풍격
[쿨타임] : 60
단일 적군
- 물리 공격력의 475%만큼 1회
스킬 강화 효과
- 피해량 상승: 물리 공격력의 575%
6초월 효과
- 효과 상승: 방어 무시 효율 증가 65%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101546-6-10154603';
UPDATE `hero_skills` SET `raw_excerpt` = '전설의 부활
자신
-
-
-
스킬 강화 효과
- 효과 상승: 치명타 확률 증가 33%
- 효과 상승: 방어 무시 효율 증가 10%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101546-6-10154604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
모든 아군
- 무한의 탑, 시련의 탑에서
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 효과 상승 : 스킬 쿨타임 감소 효과 12초
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100816-6-10081601';
UPDATE `hero_skills` SET `raw_excerpt` = '메테오
[쿨타임] : 80
모든 적군
- 마법 공격력의 105%만큼 1회 피해
- 치명타 발생 시 마법 공격력의 40%만큼 추가 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 피해량 추가 : 치명타 발생 시 마법 공격력의 50%만큼 추가 피해
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100816-6-10081602';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 환영
[쿨타임] : 88
모든 적군
- 마법 공격력의 105%만큼 1회 피해
- 치명타 발생 시 마법 공격력의 55%만큼 추가 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 효과 상승 : 마법 취약 22%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100816-6-10081603';
UPDATE `hero_skills` SET `raw_excerpt` = '흑월의 축복
자신
-
- 시전자 마법 공격력의 160%만큼
모든 아군
- 무한의 탑, 시련의 탑에서
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 33%
- 효과 상승 : 마법 피해량 증가 31%
2초월 효과
- 효과 상승 : 보호막 흡수량이 마법 공격력의 185%
- 효과 추가 : 자신의 생명력이 50% 이하가 되면 마법 공격력의 185%만큼
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100816-6-10081604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 60%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 75%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101456-6-10145601';
UPDATE `hero_skills` SET `raw_excerpt` = '괴력의 난동
[쿨타임] : 105
적군 3명
- 물리 공격력의 38%만큼 3회
- 각 공격마다
- 해당 스킬의 직접 피해로 적군 처치 시 100% 위력으로 연속 발동
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 45%
- 확률 상승 : 출혈 확률 35%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101456-6-10145602';
UPDATE `hero_skills` SET `raw_excerpt` = '구원의 일격
[쿨타임] : 96
적군 1명 (후열 우선)
- 물리 공격력의 247%만큼 2회 피해
- 생명력 24% 이하의 적을 즉시
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 297%
- 효과 추가 :
2초월 효과
자신
- 회복 추가 : 물리 공격력의 110%만큼 생명력 회복
6초월 효과
단일 아군
- 효과 추가 : 해당 스킬의 직접 피해로 적군 처치 시 사망한 대상을 생명력 40%로
- 효과 추가 : 부활 시
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101456-6-10145603';
UPDATE `hero_skills` SET `raw_excerpt` = '선악의 권능
자신
-
-
모든 아군
- 아군 사망 시
- 적군 사망 시 시전자 물리 공격력의 45%만큼
스킬 강화 효과
자신
- 효과 추가 : 권능 발동 시
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101456-6-10145604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101116-6-10111601';
UPDATE `hero_skills` SET `raw_excerpt` = '기습 침투
[쿨타임] : 60
단일 적군
- 물리 공격력의 340%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 410%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101116-6-10111602';
UPDATE `hero_skills` SET `raw_excerpt` = '떨어지는 장미
[쿨타임] : 88
모든 적군
-
- 물리 공격력의 125%만큼 1회 피해가 대상에게 해제 가능한 버프가 있어야 사용 가능
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 150%
6초월 효과
모든 아군
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101116-6-10111603';
UPDATE `hero_skills` SET `raw_excerpt` = '뛰어난 적응력
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 물리 공격력의 90%만큼 생명력 회복
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101116-6-10111604';
UPDATE `hero_skills` SET `raw_excerpt` = '뛰어난 적응력
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 물리 공격력의 90%만큼 생명력 회복
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101116-6-10111614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 물리 공격력의 55%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 65%
- 확률 상승 : 출혈 확률 40%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100706-6-10070601';
UPDATE `hero_skills` SET `raw_excerpt` = '거궁신포
[쿨타임] : 70
적군 3명
- 물리 공격력의 72%만큼 2회
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 85%
- 확률 상승 : 출혈 확률 60%
2초월 효과
- 쿨타임 감소 : 스킬 쿨타임 55초
- 효과 추가 : 대상이 [출혈] 상태일 경우
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100706-6-10070602';
UPDATE `hero_skills` SET `raw_excerpt` = '바로 다음 스킬인 ''태전포화''와 연계하여 사용한다.
[쿨타임] : 70
적군 3명
- 물리 공격력의 175%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 205%
6초월 효과
- 피해량 상승 : 출혈 폭발 위력 150%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100706-6-10070603';
UPDATE `hero_skills` SET `raw_excerpt` = '화랑의 후예
자신
- 자신의 스킬 1회 발동 시
- 자신의 모든 공격 3회 발동 후 시전자 물리 공격력의 50%만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 물리 피해량 증가 효과 35%
- 회복량 상승 : 생명력 회복량이 물리 공격력의 55%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100706-6-10070604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101106-6-10110601';
UPDATE `hero_skills` SET `raw_excerpt` = '장비 강화
[쿨타임] : 120
공격력이 가장 높은 아군
-
-
스킬 강화 효과
- 보스 대상 피해량 증가 40%
- 약점 공격 확률 증가 54%
6초월 효과
- 대상 수 변경 : 공격력이 가장 높은 아군 2명
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101106-6-10110602';
UPDATE `hero_skills` SET `raw_excerpt` = '리프 어택
[쿨타임] : 60
적군 3명(버프가 많은 순)
-
- 마법 공격력의 100%, 방어력의 115%만큼 1회
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 115%, 방어력의 135%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101106-6-10110603';
UPDATE `hero_skills` SET `raw_excerpt` = '대장장이의 강화
모든 적군
-
스킬 강화 효과
- 효과 상승 : 방어력 감소 24%
2초월 효과
모든 아군
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101106-6-10110604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100486-6-10048601';
UPDATE `hero_skills` SET `raw_excerpt` = '악마의 유혹
[쿨타임] : 72
적군 3명
- 마법 공격력의 95%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 방어력 감소 24%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100486-6-10048602';
UPDATE `hero_skills` SET `raw_excerpt` = '악마의 키스
아군 3명
-
스킬 강화 효과
- 효과 추가 :
6초월 효과
- 대상 수 변경 : 아군 전체
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100486-6-10048603';
UPDATE `hero_skills` SET `raw_excerpt` = '악마의 계약
자신
-
모든 아군
-
- 자신의 기본 공격 1회 발동 시
- 자신의 생명력이 30% 이하가 되면
- 자신의 생명력이 30% 이하가 되면 시전자 최대 생명력의 10%만큼 생명력 회복 (전투당 1회 발동)
스킬 강화 효과
- 효과 상승 : 감쇄 효과 16%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100486-6-10048604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100796-6-10079601';
UPDATE `hero_skills` SET `raw_excerpt` = '권총 사격
[쿨타임] : 60
단일 적군
- 마법 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 340%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100796-6-10079602';
UPDATE `hero_skills` SET `raw_excerpt` = '좋은 디버프 효과로 평가되는 취약인 만큼 때문에 2스킬인 ''사기 진작''보다 딜 기댓값이 높다.
[쿨타임] : 80
모든 아군
-
스킬 강화 효과
- 효과 상승 : 마법 공격력 증가 35%
6초월 효과
- 턴 상승 : 마법 공격력 증가 지속 4턴
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100796-6-10079603';
UPDATE `hero_skills` SET `raw_excerpt` = '해적왕의 위엄
모든 아군
-
- 자신이 기본 공격 1회 발동 시
스킬 강화 효과
자신
2초월 효과
아군 후열
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100796-6-10079604';
UPDATE `hero_skills` SET `raw_excerpt` = '해적왕의 위엄
모든 아군
-
- 자신이 기본 공격 1회 발동 시
스킬 강화 효과
자신
2초월 효과
아군 후열
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100796-6-10079614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-6-10187601';
UPDATE `hero_skills` SET `raw_excerpt` = '연환참
[쿨타임] : 91
적군 3명(후열 우선)
- 물리 공격력의 43%만큼 3회 피해
- [
스킬 강화 효과
- 피해량 상승: 물리 공격력의 51%
- 피해량 상승: [귀면] 3중첩당 각 공격마다 물리 공격력의 19%
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-6-10187602';
UPDATE `hero_skills` SET `raw_excerpt` = '무영비검
[쿨타임] : 98
적군 3명(후열 우선)
- 버프 해제 2개 [100% 확률]
- 물리 공격력의 43%, 대상 최대 생명력의 6%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
스킬 강화 효과
- 피해량 상승: 물리 공격력의 51%
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-6-10187603';
UPDATE `hero_skills` SET `raw_excerpt` = '귀면무사
자신
-
- 사망 시 생명력 80%로
- 자신이 적의 공격에 3회 적중 당할 시
- 자신의 스킬 2회 발동 시, 우위 1턴 증가, 우위 미보유 시 우위 1턴 (턴 증가 시, 버프의 본래 턴보다 초과 할 수 없음.)
모든 아군
-
적군 3명(후열 우선)
- [
-
- 물리 공격력의 43%, 대상 최대 생명력의 6%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
* 해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급
스킬 강화 효과
자신
- 턴 상승: 우위 [3턴 지속]
- 효과 상승: 부활 시 생명력 100%
적군 3명(후열 우선)
- 피해량 상승: 물리 공격력의 51%
2초월 효과
- 대상 수 변경: 적군 4명
6초월 효과
- 효과 추가: 전투 시작 시 귀면 3중첩
- 효과 추가: 약점 공격 확률 증가 100% [상시]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-6-10187604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101856-6-10185601';
UPDATE `hero_skills` SET `raw_excerpt` = '정기흡공
[쿨타임] : 78
단일 적군
- 물리 공격력의 230%만큼 1회 피해
- 대상이 [출혈] 상태일 경우 물리 공격력의 180%만큼 추가 피해
모든 아군
- 시전자 물리 공격력의 160%만큼
스킬 강화 효과
- 피해량 상승: 물리 공격력의 270%
2초월 효과
단일 적군
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101856-6-10185602';
UPDATE `hero_skills` SET `raw_excerpt` = '출혈 상태의 적에게는 추가 데미지를 준다. 출혈 반지를 준 게 아니면 ''혈강시 소환''을 연계해야 하는데 샤오를 사용할 때 ''혈강시 소환''을 쓸 일이 없다.
[쿨타임] : 60
단일 적군
- 물리 공격력의 170%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 205%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101856-6-10185603';
UPDATE `hero_skills` SET `raw_excerpt` = '강시의 부적
모든 아군
-
- 자신의 기본 공격 1회 발동 시
- 자신의 생명력이 50% 이하가 되면 시전자 물리 공격력의 40%만큼 생명력 회복 (전투당 1회 발동)
스킬 강화 효과
- 회복량 상승: 생명력 회복량이 물리 공격력의 45%
6초월 효과
모든 아군
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101856-6-10185604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 145%만큼 1회 피해', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-awakened-sunrana_basic';
UPDATE `hero_skills` SET `raw_excerpt` = '연환참
[쿨타임] : 91
적군 3명(후열 우선)
- 물리 공격력의 51%만큼 3회 피해
- [
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-awakened-sunrana_one';
UPDATE `hero_skills` SET `raw_excerpt` = '무영비검
[쿨타임] : 98
적군 3명(후열 우선)
-
- 물리 공격력의 55%, 대상 최대 생명력의 7%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
2초월 효과
- 대상 수 변경: 적군 4명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-awakened-sunrana_two';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 천검
[각성 게이지] : 130
모든 적군
- 물리 공격력의 117%, 대상 최대 생명력의 9%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
- [
스킬 강화 효과
- 효과 추가 : 관통
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-awakened-sunrana_awake';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100876-6-10087601';
UPDATE `hero_skills` SET `raw_excerpt` = '귀신 베기
[쿨타임] : 38
단일 적군
- 물리 공격력의 570%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 690%
6초월 효과
- 피해량 추가 : 대상이 보유하고 있는 디버프 1개당 50%만큼 피해량 증가 [최대 4개]', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100876-6-10087603';
UPDATE `hero_skills` SET `raw_excerpt` = '악마의 힘
자신
-
-
단일 적군
- 자신의 모든 공격 3회 발동 시 물리 공격력의 100% 1회 피해
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 효과 41%
- 효과 상승 : 마법 감쇄 효과 29%
2초월 효과
단일 적군
- 피해량 추가 : 대상이 보유하고 있는 디버프 1개당 20%만큼 피해량 증가 [최대 4개]
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100876-6-10087604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101526-6-10152601';
UPDATE `hero_skills` SET `raw_excerpt` = '우후죽순
[쿨타임] : 84
모든 아군
-
단일 적군
- 마법 공격력의 270%만큼 1회
- 약점 공격 피해 발생 시 마법 공격력의 215%만큼 추가
스킬 강화 효과
- 피해량 상승: 마법 공격력의 330%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101526-6-10152602';
UPDATE `hero_skills` SET `raw_excerpt` = '''호접지몽''보다 기본 데미지 계수는 낮으나 ''호접지몽''의 각종 딜 버프를 받은 채로 사용하기에 소교의 실질적 딜 스킬이다.
[쿨타임] : 108
공격력이 가장 높은 아군 2명
-
단일 적군
- 마법 공격력의 340%만큼 1회
-
스킬 강화 효과
- 효과 상승: 마법 공격력 증가 31%
6초월 효과
공격력이 가장 높은 아군 2명
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101526-6-10152603';
UPDATE `hero_skills` SET `raw_excerpt` = '전장의 공주
모든 아군
-
- 자신의 기본 공격 1회 발동 시
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 45% 만큼
자신
-
스킬 강화 효과
- 효과 상승: 마법 피해량 증가 29%
2초월 효과
자신
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101526-6-10152604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
- 대상이 [방어력 증가] 상태일 경우 마법 공격력의 45%만큼 추가 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101736-6-10173601';
UPDATE `hero_skills` SET `raw_excerpt` = '급소 찌르기
[쿨타임] : 96
적군 4명
- 마법 공격력의 57%, 대상 최대 생명력의 7%만큼 2회
스킬 강화 효과
- 피해량 상승: 마법 공격력의 67%, 대상 최대 생명력의 9%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101736-6-10173602';
UPDATE `hero_skills` SET `raw_excerpt` = '그림자 소환
[쿨타임] : 104
모든 적군
- 마법 공격력의 45%만큼 2회
- 대상의 속공이 자신의 속공보다 낮을 경우 각 공격마다 마법 공격력의 62%만큼 추가
스킬 강화 효과
- 피해량 상승: 마법 공격력의 55%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101736-6-10173603';
UPDATE `hero_skills` SET `raw_excerpt` = '레벨업
모든 아군
-
자신
-
- 사망 시 생명력 80%로
-
-
- 자신의 기본 공격 2회 발동 시 1
- 자신의 스킬 1회 발동 시 1
- 적군 사망 시 2
스킬 강화 효과
- 효과 상승: 마법 피해량 증가 20%
- 효과 상승: 부활 시 생명력 100%
- 효과 상승: 효과 저항 증가 49%
2초월 효과
자신
- 효과 상승: [레벨업] 최대 40레벨 증가
6초월 효과
모든 아군
- 효과 추가: 자신 부활 시
자신
- 효과 추가: 자신 부활 시
- 효과 추가: 자신 부활 시 10
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101736-6-10173604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100936-6-10093601';
UPDATE `hero_skills` SET `raw_excerpt` = '망령의 웃음
[쿨타임] : 70
적군 3명
- 마법 공격력의 60%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 72%
2초월 효과
- 피해량 추가 : 치명타 발생 시 각 공격마다 마법 공겨력의 32%만큼 추가 피해', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100936-6-10093602';
UPDATE `hero_skills` SET `raw_excerpt` = '망령의 그림자
[쿨타임] : 70
적군 3명
- 대상의
- 마법 공격력의 145%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 175%
6초월 효과
- 피해량 추가 : 치명타 발생 시 마법 공격력의 80%만큼 추가 피해
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100936-6-10093603';
UPDATE `hero_skills` SET `raw_excerpt` = '천둥의 그림자
자신
-
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 27%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100936-6-10093604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100716-6-10071601';
UPDATE `hero_skills` SET `raw_excerpt` = '심장 쏘기
[쿨타임] : 60
단일 적군
- 물리 공격력의 315%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 375%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100716-6-10071602';
UPDATE `hero_skills` SET `raw_excerpt` = '매 날리기
[쿨타임] : 70
적군 3명(버프가 많은 순)
- 물리 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 145%
2초월 효과
- 피해량 추가 : 피해 대상이 1명 줄어들 때마다 대상에게 피해량이 15% 증가
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100716-6-10071603';
UPDATE `hero_skills` SET `raw_excerpt` = '정찰
모든 아군
-
자신
-
스킬 강화 효과
- 효과 상승 : 5인 공격기 감쇄 15%
- 효과 상승 : 효과 적중 증가 40%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100716-6-10071604';
UPDATE `hero_skills` SET `raw_excerpt` = '난사', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100736-6-10073602';
UPDATE `hero_skills` SET `raw_excerpt` = '사형 선고', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100736-6-10073603';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 130%
부가효과 상세내용
- 
- 마법 공격력의 60%만큼 2회 피해 [치명타 확률 50% 추가 적용]
- 
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 75%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147601';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 130%
부가효과 상세내용
- 
- 마법 공격력의 60%만큼 2회 피해 [치명타 확률 50% 추가 적용]
- 
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 75%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147605';
UPDATE `hero_skills` SET `raw_excerpt` = '대봉승타격
[쿨타임] : 84
적군 3명
- 마법 공격력의 53%만큼 3회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 62%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147602';
UPDATE `hero_skills` SET `raw_excerpt` = '환. 대봉승타격
[쿨타임] : 84
적군 3명
- 피해 대상이 1명 줄어들 때마다 10%만큼 피해량 증가
- 마법 공격력의 86%, 대상 최대 생명력의 6%만큼 3회
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 102%, 대상 최대 생명력의 7%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147606';
UPDATE `hero_skills` SET `raw_excerpt` = '의 방호를 받지 않은 방덱 영웅에게도 유의미한 딜을 넣을 수 있다. 환. 여의난참무 의 막기 확률 감소와 연계하면 치명타 데미지까지 기대 가능한다.
[쿨타임] : 91
적군 3명
- 마법 공격력의 43%만큼 3회 피해
-
모든 아군
-
자신
-
-
스킬 강화 효과
- 효과 상승 : 감쇄 효과 15%
부가효과 상세내용
- 
- 
- 
- 
[쿨타임] : 91
- 
- 피해 대상이 1명 줄어들 때마다 5%만큼 피해량 증가
- 마법 공격력의 68%만큼 3회
방어 무시
피해 [치명타 확률 50% 추가 적용]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 82%
- 효과 상승 : 막기 확률 감소 33%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147603';
UPDATE `hero_skills` SET `raw_excerpt` = '의 방호를 받지 않은 방덱 영웅에게도 유의미한 딜을 넣을 수 있다. 환. 여의난참무 의 막기 확률 감소와 연계하면 치명타 데미지까지 기대 가능한다.
[쿨타임] : 91
적군 3명
- 마법 공격력의 43%만큼 3회 피해
-
모든 아군
-
자신
-
-
스킬 강화 효과
- 효과 상승 : 감쇄 효과 15%
부가효과 상세내용
- 
- 
- 
- 
[쿨타임] : 91
- 
- 피해 대상이 1명 줄어들 때마다 5%만큼 피해량 증가
- 마법 공격력의 68%만큼 3회
방어 무시
피해 [치명타 확률 50% 추가 적용]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 82%
- 효과 상승 : 막기 확률 감소 33%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147607';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 마법 공격력의 55%만큼 1회 피해
스킬 강화 효과
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101686-6-10168601';
UPDATE `hero_skills` SET `raw_excerpt` = '반짝! 별자리 여행
[쿨타임] : 104
아군(마법형)
-
모든 적군
- 마법 공격력의 32%만큼 2회 피해
-
- 대상이 [마법 취약] 상태일 경우
스킬 강화 효과
- 확률 상승 : 침묵 확률 60%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101686-6-10168602';
UPDATE `hero_skills` SET `raw_excerpt` = '성좌의 비밀
[쿨타임] : 96
모든 적군
- 마법 공격력의 26%만큼 3회 피해
- 대상의
- 대상이 [마법 취약] 상태일 경우
스킬 강화 효과
- 효과 추가:
- 효과 상승: 스킬 쿨타임 증가 23초
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101686-6-10168603';
UPDATE `hero_skills` SET `raw_excerpt` = '초승달 예언가
자신
-
- 자신이 적의 공격에 적중 당할 시 [
모든 적군
-
- 자신의 스킬 1회 발동 시
스킬 강화 효과
- 횟수 상승 : 모든 피해 무효화 횟수 4회
- 효과 상승 : 받는 보호막 감소 60%
2초월 효과
자신
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 165%만큼 생명력 회복 (전투당 2회 발동)
6초월 효과
자신
- 효과 상승 : 운명의 실 소모 시, 모든 피해 무효화 [피격 4회]
- 효과 추가 : 운명의 실 소모 시,
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101686-6-10168604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
아군 3명
- 자신의 기본 공격 2회 발동 후
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 65%, 시전자 최대 생명력의 15%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100626-6-10062601';
UPDATE `hero_skills` SET `raw_excerpt` = '혹한의 일격
[쿨타임] : 72
단일 적군
- 물리 공격력의 195%, 시전자 최대 생명력의 47%만큼 1회 피해
-
주 스킬 대상과 동일 열 적군
- 물리 공격력의 65%, 시전자 최대 생명력의 15%만큼 1회 피해
-
스킬 강화 효과
주 스킬 대상과 동일 열 적군
- 피해량 상승 : 물리 공격력의 75%, 시전자 최대 생명력의 18%
- 확률 상승 : 빙결 확률 70%
6초월 효과
자신
- 회복 추가 : 최대 생명력의 40%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100626-6-10062602';
UPDATE `hero_skills` SET `raw_excerpt` = '혹한의 지진
[쿨타임] : 80
모든 적군
- 물리 공격력의 32%, 시전자 최대 생명력의 8%만큼 2회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 40%, 시전자 최대 생명력의 9%
- 확률 상승 : 빙결 확률 50%
6초월 효과
자신
- 회복 추가 : 최대 생명력의 40%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100626-6-10062603';
UPDATE `hero_skills` SET `raw_excerpt` = '혹한의 심장
자신
-
- 대상이 [빙결] 상태일 경우 시전자 최대 생명력의 15% 만큼 추가 피해 [상시]
모든 아군
-
-
스킬 강화 효과
- 효과 상승 : 최대 생명력 비례 공격력 최대 증가 수치 1,320
- 효과 상승 : 효과 적중 증가 34%
2초월 효과
자신
- 효과 추가 :
- 회복 추가 : 권능 발동 시 최대 생명력의 60% 만큼 생명력 회복
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100626-6-10062604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100556-6-10055601';
UPDATE `hero_skills` SET `raw_excerpt` = '정의의 단죄
[쿨타임] : 84
적군 4명
- 마법 공격력의 80%만큼 2회 피해
- 해당 스킬의 직접 피해로 적군 처치시 100% 위력으로 최대 1회 연속 발동
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 95%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100556-6-10055602';
UPDATE `hero_skills` SET `raw_excerpt` = '정화의 일격
[쿨타임] : 88
모든 적군
- 마법 공격력의 62%, 대상 최대 생명력의 7%만큼 2회 피해 (생명력 비례 피해는 시전자 공격력의 75% 제한)
스킬 강화 효과
- 효과 추가:
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100556-6-10055603';
UPDATE `hero_skills` SET `raw_excerpt` = '기사의 의지
자신
-
-
- 권능 발동 시 시전자 마법 공격력의 135%만큼
스킬 강화 효과
- 효과 상승 : 축복의 피격 제한 수치가 최대 생명력의 25%
6초월 효과
- 회복 추가 : 자신의 스킬 1회 발동 시 마법 공격력의 96%만큼 생명력 회복
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100556-6-10055604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100826-6-10082601';
UPDATE `hero_skills` SET `raw_excerpt` = '영혼의 숨결
[쿨타임] : 70
적군 3명
- 마법 공격력의 150%만큼 1회
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 180%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100826-6-10082602';
UPDATE `hero_skills` SET `raw_excerpt` = '쇠약의 저주
[쿨타임] : 80
모든 적군
- 마법 공격력의 95%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 115%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100826-6-10082603';
UPDATE `hero_skills` SET `raw_excerpt` = '빛나는 악령
자신
-
- 사망 시
스킬 강화 효과
- 효과 상승 : 마법 공격력 증가 31%
6초월 효과
- 턴 상승 : 불사 지속 3턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100826-6-10082604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 130%만큼 1회 피해
-
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-각성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡 제1형 벽력일섬
[쿨타임] : 102
단일 적군
-
- 물리 공격력의 287%만큼 2회
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
6초월 효과
- 효과 추가 : 각 공격마다
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-각성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡 제1형 벽력일섬 8연
[쿨타임] : 116
모든 적군
- 대상의
- 물리 공격력의 60%만큼 2회
-
6초월 효과
- 효과 추가 : 각 공격마다
부가효과 상세내용
- 
- 
- 
- 
- 
- 시전자 물리 공격력의 160%만큼
보호막
[3턴 지속]
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제
* 디버프 해제 시 아래 효과 부여
- 
- 각성 게이지 증가 25
아군(공격형)
- 
- 
2초월 효과
자신
- 효과 추가 : 디버프 해제 시, 스킬
- 효과 추가 : 디버프 해제 시, 시전자 물리 공격력의 95%만큼
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-각성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡 제1형 벽력일섬
[쿨타임] : 102
단일 적군
-
- 물리 공격력의 287%만큼 2회
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
6초월 효과
- 효과 추가 : 각 공격마다
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-각성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 번개의 호흡 제7형 화뢰신
[각성 게이지] : 160
공격력이 가장 높은 적군 2명
- 물리 공격력의 215%만큼 2회
- 생명력 26% 이하의 적을 즉시
스킬 강화 효과
- 효과 추가 :
6초월 효과
- 효과 추가 : 각 공격마다
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-각성-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
자신
- 효과 추가 : 자신의 기본 공격 사용시
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100966-6-10096601';
UPDATE `hero_skills` SET `raw_excerpt` = '포격 지원
[쿨타임] : 84
적군 3명
- 물리 공격력의 110%, 방어력의 130%만큼 1회
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%, 방어력의 150%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100966-6-10096603';
UPDATE `hero_skills` SET `raw_excerpt` = '노장의 위엄
자신
- 피격 시 25% 확률로 시전자 방어력의 40%만큼 생명력 회복
모든 적군
-
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 방어력의 45%
2초월 효과
모든 적군
- 효과 추가 : 자신의 스킬 1회 발동 시
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100966-6-10096604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 대상 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101826-6-10182601';
UPDATE `hero_skills` SET `raw_excerpt` = '짓뭉개주마!
[쿨타임] : 78
단일 적군
- 물리 공격력의 51%, 대상 방어력의 59%만큼 5회 피해
스킬 강화 효과
- 효과 추가 :
2초월 효과
- 효과 추가 : 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101826-6-10182602';
UPDATE `hero_skills` SET `raw_excerpt` = '끝내볼까?
[쿨타임] : 100
모든 적군
- 물리 공격력의 35%, 대상 방어력의 40%만큼 2회 피해
- 기절 [45% 확률] [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 40%, 대상 방어력의 45%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101826-6-10182603';
UPDATE `hero_skills` SET `raw_excerpt` = '대지의 기운
자신
- 사망 시 생명력 80%로
- 자신이 적의 공격 1회 적중 당할 시
모든 아군
-
아군 전열
- 자신의 스킬 1회 발동 시 시전자 물리 공격력의 45% 만큼
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 100%
- 효과 상승 : 막기 확률 증가 23%
6초월 효과
- 효과 상승 : 지룡의 격노
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101826-6-10182604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 130%만큼 1회 피해
- 버프 해제 1개 [30% 확률]
부가효과 상세내용
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-6성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡 제1형 벽력일섬
[쿨타임] : 102
단일 적군
- 버프 해제 3개 [100% 확률]
- 물리 공격력의 287%만큼 2회 관통, 방어 무시 피해
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
6초월 효과
- 효과 추가 : 각 공격마다 감전 [70% 확률] [3턴 지속]
부가효과 상세내용
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.
- 관통
대상의 피해 면역 효과를 무시합니다.
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 감전
지속시간 동안 행동할 수 없으며, 적의 공격에 적중 당할 시 시전자 공격력의 40% 추가 피해를 입습니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-6성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡 제1형 벽력일섬 8연
[쿨타임] : 116
모든 적군
- 대상의 턴제 버프 감소 2턴 [100% 확률]
- 물리 공격력의 60%만큼 2회 방어 무시 피해
- 방어력 감소 [100% 확률] [3턴 지속]
6초월 효과
- 효과 추가 : 각 공격마다 감전 [35% 확률] [2턴 지속]
부가효과 상세내용
- 턴제 버프 감소
턴제 버프의 턴을 감소 시킵니다.
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 방어력 감소
방어력이 29% 감소합니다.
- 감전
지속시간 동안 행동할 수 없으며, 적의 공격에 적중 당할 시 시전자 공격력의 40% 추가 피해를 입습니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-6성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '번개의 호흡
자신
- 축복 [상시]
- 시전자 물리 공격력의 160%만큼 보호막 [3턴 지속]
- 자신이 행동 제어에 걸릴 시, 모든 디버프(행동 제어) 해제
* 디버프 해제 시 아래 효과 부여
- 행동 제어 면역 [1턴 지속]
- 각성 게이지 증가 25
아군(공격형)
- 치명타 확률 증가 [상시]
모든 적군
- 효과 저항 감소 [상시]
2초월 효과
자신
- 효과 추가 : 디버프 해제 시, 스킬 쿨타임 감소 26초
- 효과 추가 : 디버프 해제 시, 시전자 물리 공격력의 95%만큼 보호막 [3턴 지속]
부가효과 상세내용
- 축복
한번에 입는 피해가 최대 생명력의 25%를 넘을 수 없습니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.
- 치명타 확률 증가
치명타 확률이 25% 증가합니다.
- 효과 저항 감소
효과 저항이 34% 감소합니다.
- 쿨타임 감소
스킬 쿨타임이 감소합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-zenitsu-6성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100656-6-10065601';
UPDATE `hero_skills` SET `raw_excerpt` = '빛의 심판
[쿨타임] : 70
적군 3명
- 마법 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 145%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100656-6-10065602';
UPDATE `hero_skills` SET `raw_excerpt` = '눈부신 빛
[쿨타임] : 70
적군 3명
- 마법 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 145%
2초월 효과
- 효과 상승 : 방어력 감소 24%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100656-6-10065603';
UPDATE `hero_skills` SET `raw_excerpt` = '신의 은총
모든 아군
-
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
- 효과 상승 : 마법 피해량 증가 15%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100656-6-10065604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101406-6-10140601';
UPDATE `hero_skills` SET `raw_excerpt` = '통행금지
[쿨타임] : 70
자신
- 시전자 물리 공격력의 55%만큼
적군 3명
- 물리 공격력의 60%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 70%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101406-6-10140602';
UPDATE `hero_skills` SET `raw_excerpt` = '위기대응
[쿨타임] : 45
방어력이 가장 높은 적군
-
- 물리 공격력의 135%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 165%
2초월 효과
- 대상 수 변경 : 방어력이 가장 높은 적군 2명
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101406-6-10140603';
UPDATE `hero_skills` SET `raw_excerpt` = '첨단 나노 슈트
자신
-
- 사망 시 생명력 55%로
아군 2명 (자신 제외)
- 자신 사망 시 시전자 물리 공격력의 90%만큼
- 자신 사망 시
스킬 강화 효과
- 효과 상승 : 효과 적중 증가 49%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101406-6-10140604';
UPDATE `hero_skills` SET `raw_excerpt` = '첨단 나노 슈트
자신
-
- 사망 시 생명력 55%로
아군 2명 (자신 제외)
- 자신 사망 시 시전자 물리 공격력의 90%만큼
- 자신 사망 시
스킬 강화 효과
- 효과 상승 : 효과 적중 증가 49%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101406-6-10140614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100996-6-10099601';
UPDATE `hero_skills` SET `raw_excerpt` = '정령의 대검
[쿨타임] : 88
단일 적군
- 마법 공격력의 285%만큼 1회 피해
-
-
스킬 강화 효과
- 효과 상승 : 집중 공격 [100% 확률] [5턴 지속]
- 효과 상승 : 방어력 감소 [100% 확률] [4턴 지속]
2초월 효과
- 턴 상승: 집중 공격 지속 5턴
6초월 효과
- 턴 상승: 방어력 감소 지속 5턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100996-6-10099602';
UPDATE `hero_skills` SET `raw_excerpt` = '정령의 가호
[쿨타임] : 80
모든 아군
- 시전자 마법 공격력의 85%만큼
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 마법 공격력의 100%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100996-6-10099603';
UPDATE `hero_skills` SET `raw_excerpt` = '지혜의 눈동자
자신
-
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 115%만큼
스킬 강화 효과
- 효과 상승 : 약점 공격 확률 증가 80%
- 효과 상승 :보호막 흡수량이 마법 공격력의 135%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100996-6-10099604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 60%, 시전자 최대 생명력의 14%
현재 생명력이 가장 낮은 아군 2명(자신 제외)
- 효과 추가: 시전자 최대 생명력의 8% 만큼
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101446-6-10144601';
UPDATE `hero_skills` SET `raw_excerpt` = '잔혹한 폭풍
[쿨타임] : 104
모든 적군
- 물리 공격력의 13%, 시전자 최대 생명력의 3%만큼 2회 피해
- 각 공격마다 대상의
-
스킬 강화 효과
- 확률 상승: 즉사 턴 감소 확률 70%
- 효과 상승: 약점 공격 확률 감소 30%
2초월 효과
자신
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101446-6-10144602';
UPDATE `hero_skills` SET `raw_excerpt` = '칠흑의 장막
[쿨타임] : 91
모든 아군
- 시전자 최대 생명력의 22%만큼
-
적군 3명
- 물리 공격력의 30%, 시전자 최대 생명력의 7%만큼 1회 피해
-
스킬 강화 효과
- 확률 상승: 즉사 확률 40%
- 효과 상승: 보호막 흡수량이 최대 생명력의 25%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101446-6-10144603';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 인도자
자신
- 자신의 생명력이 50%이하가 되면 시전자 최대 생명력의 34%만큼 생명력 회복 (전투당 2회 발동)
모든 아군
-
스킬 강화 효과
자신
- 회복량 상승: 생명력 회복량이 시전자 최대 생명력의 40%
6초월 효과
모든 아군
- 효과 추가: 링크 [3턴 지속]
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101446-6-10144604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 대상이 [감전] 상태일 경우 물리 공격력의 45%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%
- 피해량 상승 : 대상이 [감전] 상태일 경우 물리 공격력의 55%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100596-6-10059601';
UPDATE `hero_skills` SET `raw_excerpt` = '뇌제의 분노
[쿨타임] : 60
단일 적군
- 물리 공격력의 113%만큼 3회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 136%
- 확률 상승 : 감전 확률 45%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100596-6-10059602';
UPDATE `hero_skills` SET `raw_excerpt` = '청천벽력
[쿨타임] : 80
모든 적군
- 물리 공격력의 70%만큼 2회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 87%
2초월 효과
- 효과 추가 :
6초월 효과
- 확률 상승 : 감전 확률 40%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100596-6-10059603';
UPDATE `hero_skills` SET `raw_excerpt` = '포디나의 분노
모든 아군
-
자신
- 사망 시 생명력 80%로
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 효과 25%
- 효과 상승 : 부활 시 생명력 100%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100596-6-10059604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력 60%, 방어력의 70%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100756-6-10075601';
UPDATE `hero_skills` SET `raw_excerpt` = '연속 공격
[쿨타임] : 60
단일 적군
- 물리 공격력의 145%, 방어력의 165%만큼 1회 피해
-
스킬 강화 효과
- 턴 상승 : 기절 지속 4턴
2초월 효과
- 피해량 상승 : 물리 공격력의 170% 방어력의 200%
- 확률 상승 : 기절 확률 100%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100756-6-10075602';
UPDATE `hero_skills` SET `raw_excerpt` = '균형의 방패
[쿨타임] : 114
모든 아군
- 시전자 방어력의 110%만큼
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 방어력의 130%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100756-6-10075603';
UPDATE `hero_skills` SET `raw_excerpt` = '의지
모든 아군
-
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
- 효과 상승 : 방어력 증가 18%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100756-6-10075604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100866-6-10086601';
UPDATE `hero_skills` SET `raw_excerpt` = '정화탄
[쿨타임] : 72
단일 적군
- 마법 공격력의 340%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 마법 취약 효과 33%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100866-6-10086602';
UPDATE `hero_skills` SET `raw_excerpt` = '신의 심판
[쿨타임] : 72
단일 적군', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100866-6-10086603';
UPDATE `hero_skills` SET `raw_excerpt` = '- 마력 정화를 4개 소모하여 대상 최대 생명력의 26% 추가 피해 (에스파다의 공격력 1,300% 제한)
- 마법 공격력의 425% 만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 515%
6초월 효과
- 피해량 상승 : 대상 최대 생명력의 32%
자신
- 적 1명 사망시
스킬 강화 효과
- 효과 상승 : 마법 피해량 증가 효과 10%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100866-6-10086604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100516-6-10051601';
UPDATE `hero_skills` SET `raw_excerpt` = '달빛 베기
[쿨타임] : 70
적군 3명
- 대상의
- 물리 공격력의 70%만큼 2회
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 85%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100516-6-10051602';
UPDATE `hero_skills` SET `raw_excerpt` = '또한 피해량이 감소한 대신 방어 무시가 붙었으며, 일도천화엽에 있던 받는 회복량 감소가 2초월 효과로 이전되었다.
[쿨타임] : 104
모든 적군
- 물리 공격력의 140%만큼 1회 피해
-
-
스킬 강화 효과
- 효과 상승 : 막기 확률 감소 33%
아군 3명
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100516-6-10051603';
UPDATE `hero_skills` SET `raw_excerpt` = '불굴의 지휘
모든 적군
-
-
자신
-
-
스킬 강화 효과
- 효과 상승 : 방어력 감소 24%
- 효과 상승 : 보호막 흡수량이 물리 공격력의 155%
6초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100516-6-10051604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
2초월 효과
현재 생명력이 가장 낮은 아군(자신 제외)
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100956-6-10095601';
UPDATE `hero_skills` SET `raw_excerpt` = '비밀의 문
[쿨타임] : 104
모든 아군
-
-
스킬 강화 효과
- 효과 상승 : 방어력 증가 39%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100956-6-10095602';
UPDATE `hero_skills` SET `raw_excerpt` = '내 카드 속엔?
[쿨타임] : 109
모든 아군
- 시전자 최대 생명력의 29%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 최대 생명력의 33%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100956-6-10095603';
UPDATE `hero_skills` SET `raw_excerpt` = '고유지속효과 - 나. 너. 로맨틱
모든 아군
-
자신
- 피격 시 25% 확률로 시전자 최대 생명력의 9%만큼 생명력 회복
스킬 강화 효과
- 턴 상승 : 방어력 증가 지속 2턴
- 회복량 상승 : 생명력 회복량이 최대 생명력의 10%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100956-6-10095604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100% 만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101276-6-10127601';
UPDATE `hero_skills` SET `raw_excerpt` = '천공의 빛
[쿨타임] : 104
모든 적군
- 물리 공격력의 80%만큼 1회 피해
- 775만큼 1회 고정 피해
-
스킬 강화 효과
- 피해량 상승 : 고정 피해 1,285
- 확률 상승 : 침묵 확률 60%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101276-6-10127602';
UPDATE `hero_skills` SET `raw_excerpt` = '별빛 낙하
[쿨타임] : 104
모든 적군
- 물리 공격력의 100%만큼 1회 피해
- 대상의
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 115%
- 효과 상승 : 빗나감 확률 증가 48%
6초월 효과
- 효과 상승 : 턴제 버프 감소 3턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101276-6-10127603';
UPDATE `hero_skills` SET `raw_excerpt` = '혁명단의 인도자
자신
- 시전자 물리 공격력의 160%만큼
- 자신의 생명력이 50% 이하가 되면
모든 아군
- 자신의 스킬 1회 발동 시
모든 적군
-
스킬 강화 효과
- 효과 상승: 방어력 감소 24%
2초월 효과
자신
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 물리 공격력의 165%만큼 생명력 회복 (전투당 1회 발동)
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101276-6-10127604';
UPDATE `hero_skills` SET `raw_excerpt` = '혁명단의 인도자
자신
- 시전자 물리 공격력의 160%만큼
- 자신의 생명력이 50% 이하가 되면
모든 아군
- 자신의 스킬 1회 발동 시
모든 적군
-
스킬 강화 효과
- 효과 상승: 방어력 감소 24%
2초월 효과
자신
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 물리 공격력의 165%만큼 생명력 회복 (전투당 1회 발동)
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101276-6-10127614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 물리 공격력의 80%만큼 1회 피해
- 피해 대상이 1명 줄어들 때마다 40%만큼 피해량 증가
스킬 강화 효과
- 피해량 상승: 물리 공격력의 100%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101486-6-10148601';
UPDATE `hero_skills` SET `raw_excerpt` = '혈풍벽파
[쿨타임] : 96
모든 적군
- 물리 공격력의 57%만큼 2회 피해
- 약점 공격 피해 발생 시 각 공격마다 물리 공격력의 25%만큼 추가 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 67%
- 확률 상승: 기절 확률 55%
2초월 효과
- 효과 추가:
6초월 효과
아군(자신, 후열 우선 1명)
- 회복 추가: 물리 공격력의 40%만큼 생명력 회복
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101486-6-10148602';
UPDATE `hero_skills` SET `raw_excerpt` = '적토질풍격
[쿨타임] : 112
모든 적군
- 물리 공격력의 52%만큼 2회
- 약점 공격 피해 발생 시 각 공격마다 물리 공격력의 27%만큼 추가
- 해당 스킬의 직접 피해로 적군 처치 시 100% 위력으로
스킬 강화 효과
- 피해량 상승: 물리 공격력의 60%
- 피해량 상승: 약점 공격 피해 발생 시 물리 공격력의 32%
2초월 효과
- 효과 추가:
6초월 효과
아군(자신, 후열 우선 1명)
- 회복 추가: 물리 공격력의 40%만큼 생명력 회복
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101486-6-10148603';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 130%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101806-6-10180601';
UPDATE `hero_skills` SET `raw_excerpt` = '불공정 거래
[쿨타임] : 104
적군 4명
- 물리 공격력의 50%만큼 2회
-
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 60%
- 효과 상승: 효과 적용 확률 감소 24%
6초월 효과
- 효과 추가: 방어 무시 40%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101806-6-10180602';
UPDATE `hero_skills` SET `raw_excerpt` = '무자비한 착취
[쿨타임] : 112
적군 4명
- 대상의
- 물리 공격력의 62%만큼 2회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 75%
6초월 효과
- 효과 추가: 방어 무시 40%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101806-6-10180603';
UPDATE `hero_skills` SET `raw_excerpt` = '잔혹한 거래
자신
-
- 사망 시
모든 아군
-
아군(공격형)(자신 제외)
- 자신 포함 아군이 스킬 2회 발동 시
스킬 강화 효과
자신
- 턴 상승: 불사 [3턴 지속]
모든 아군
- 효과 상승: 효과 적중 증가 34%
2초월 효과
자신
- 효과 추가: 효과 저항 증가 49% [상시]
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101806-6-10180604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
스킬 강화 효과
현재 생명력이 가장 낮은 아군(자신 제외)
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101266-6-10126601';
UPDATE `hero_skills` SET `raw_excerpt` = '고결한 유성
[쿨타임] : 70
적군 3명
- 마법 공격력의 60%, 시전자 최대 생명력의 14%만큼 1회 피해
-
스킬 강화 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101266-6-10126602';
UPDATE `hero_skills` SET `raw_excerpt` = '빛의 일갈
[쿨타임] : 104
모든 적군
- 마법 공격력의 20%, 시전자 최대 생명력의 5%만큼 2회 피해
아군 (자신, 마법형)
- 시전자 최대 생명력의 19%만큼
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 22%, 시전자 최대 생명력의 6%
2초월 효과
아군 (자신, 마법형)
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101266-6-10126603';
UPDATE `hero_skills` SET `raw_excerpt` = '통찰의 빛
자신
- 시전자 최대 생명력의 39%만큼
아군 (자신, 마법형)
-
-
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 최대 생명력의 45%
6초월 효과
아군 (자신, 마법형)
- 효과 추가 : 자신의 스킬 1회 발동 시
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101266-6-10126604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
아군 2명(자신 제외)
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101776-6-10177601';
UPDATE `hero_skills` SET `raw_excerpt` = '만월화차 맹호전
[쿨타임] : 136
모든 적군
- 마법 공격력의 70%, 대상 최대 생명력의 7%만큼 2회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 80%, 대상 최대 생명력의 9%
6초월 효과
- 효과 추가:
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101776-6-10177603';
UPDATE `hero_skills` SET `raw_excerpt` = '신목의 가호
자신
-
모든 아군
-
모든 적군
- 자신 사망 시,
스킬 강화 효과
모든 아군
- 효과 상승: 마법 공격력 증가 25%
모든 적군
- 효과 상승: 방어력 감소 34%
2초월 효과
자신
- 효과 추가:
- 효과 추가: 권능 발동 시 시전자 마법 공격력의 155%만큼
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101776-6-10177604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
- 치명타 발생 시
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100186-6-10018601';
UPDATE `hero_skills` SET `raw_excerpt` = '정기 흡수
[쿨타임] : 60
단일 적군
- 마법 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 340%
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100186-6-10018602';
UPDATE `hero_skills` SET `raw_excerpt` = '마력의 구슬
[쿨타임] : 72
단일 적군
- 마법 공격력의 285%만큼 1회
- 대상이 [화상] 상태일 경우 마법 공격력의 170%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 340%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100186-6-10018603';
UPDATE `hero_skills` SET `raw_excerpt` = '여우의 매력
자신
-
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 27%
6초월 효과
- 효과 추가 : 사망 시 생명력 80%로
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100186-6-10018604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 효과 상승 : 효과 저항 감소 16%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100696-6-10069601';
UPDATE `hero_skills` SET `raw_excerpt` = '뇌운 흑영랑
[쿨타임] : 81
적군 3명
- 마법 공격력의 80%만큼 2회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 92%
2초월 효과
아군 3명
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100696-6-10069602';
UPDATE `hero_skills` SET `raw_excerpt` = '번뇌
[쿨타임] : 88
모든 적군
- 마법 공격력의 115%만큼 1회 피해
-
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 135%
- 확률 상승 : 마비 확률 55%
6초월 효과
- 효과 상승 : 받는 회복량 감소 75%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100696-6-10069603';
UPDATE `hero_skills` SET `raw_excerpt` = '신선의 가르침
자신
-
모든 아군
-
스킬 강화 효과
- 턴 상승 : 모든 피해 면역 지속 3턴
- 효과 상승 : 효과 적중 증가 34%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100696-6-10069604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 마법 공격력 감소 11%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100836-6-10083601';
UPDATE `hero_skills` SET `raw_excerpt` = '축복의 선율
[쿨타임] : 124
모든 아군
-
스킬 강화 효과
- 턴 상승 : 지속 회복 지속 3턴
2초월 효과
- 효과 추가 :
6초월 효과
- 효과 상승 : 물리 피해량 증가 24%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100836-6-10083602';
UPDATE `hero_skills` SET `raw_excerpt` = '전장의 선율
[쿨타임] : 112
아군 2명
- 사망한 대상을 생명력 35%로
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 45%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100836-6-10083603';
UPDATE `hero_skills` SET `raw_excerpt` = '전장의 마에스트로
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
-
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 최대 생명력의 22%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100836-6-10083604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 60%, 방어력의 70%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101756-6-10175601';
UPDATE `hero_skills` SET `raw_excerpt` = '의지의 일격
[쿨타임] : 60
단일 적군
- 물리 공격력의 145%, 방어력의 165%만큼 1회 피해
-
스킬 강화 효과
- 턴 상승: 기절 [4턴 지속]
2초월 효과
- 피해량 상승: 물리 공격력의 170%, 방어력의 200%
- 확률 상승: 기절 확률 100%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101756-6-10175602';
UPDATE `hero_skills` SET `raw_excerpt` = '황금 방패
[쿨타임] : 114
모든 아군
- 시전자 방어력의 110%만큼
스킬 강화 효과
- 효과 상승: 보호막 흡수량이 방어력의 130%
6초월 효과
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101756-6-10175603';
UPDATE `hero_skills` SET `raw_excerpt` = '강철 근성
모든 아군
-
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
- 효과 상승: 방어력 증가 18%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101756-6-10175604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
- 대상의
스킬 강화 효과
- 피해량 상승: 마법 공격력의 130%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101906-6-10190601';
UPDATE `hero_skills` SET `raw_excerpt` = '십연자포
[쿨타임] : 104
적군 4명
- 마법 공격력의 35%만큼 3회 피해
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 43%
2초월 효과
- 효과 추가: 방어 무시 40%
6초월 효과', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101906-6-10190602';
UPDATE `hero_skills` SET `raw_excerpt` = '- 효과 추가 : 해당 스킬로 적군 처치 시 70% 위력으로 [신속연사] 최대 1회 연속 발동
부가효과 상세내용
- 
[쿨타임] : 112
- 대상의 현재 생명력이 50% 이상일 경우
오라
[40% 확률] [2턴 지속]
- 
- 마법 공격력의 50%만큼 3회 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 효과 추가:
2초월 효과
- 효과 추가: 방어 무시 40%
6초월 효과
- 효과 추가: 해당 스킬로 적군 처치 시 70% 위력으로 [십연자포] 최대 1회 연속 발동
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101906-6-10190603';
UPDATE `hero_skills` SET `raw_excerpt` = '신지의 관료
자신
-
-
-
- 시전자 마법 공격력의 160%만큼
* 마법형 영웅 3명 이상 편성 시 아래 효과 부여
- 자신의 기본 공격 1회 발동 시
- 자신의 스킬 1회 발동 시
- 자신이 행동 제어에 걸릴 시, 모든
- 디버프 해제 시,
적군 3명
- 자신의 모든 공격 2회 발동 시 마법 공격력의 65%, 대상 최대 생명력의 18%만큼 1회
스킬 강화 효과
- 효과 상승: 축복의 피격 제한 수치가 최대 생명력의 25%
- 효과 상승: 보호막 흡수량이 마법 공격력의 185%
부가효과 상세내용
- 
- 
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101906-6-10190604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101766-6-10176601';
UPDATE `hero_skills` SET `raw_excerpt` = '자애의 마음
[쿨타임] : 70
아군 3명
- 시전자 마법 공격력의 85%만큼 생명력 회복
아군 후열
-
스킬 강화 효과
- 회복량 상승: 생명력 회복량이 마법 공격력의 100%
2초월 효과
- 효과 상승: 디버프 해제 2개
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101766-6-10176602';
UPDATE `hero_skills` SET `raw_excerpt` = '치유의 손길
[쿨타임] : 98
아군 3명
- 시전자 마법 공격력의 85%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승: 생명력 회복량이 마법 공격력의 100%
6초월 효과
- 쿨타임 감소: 스킬 쿨타임 75초', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101766-6-10176603';
UPDATE `hero_skills` SET `raw_excerpt` = '겁쟁이의 용기
모든 아군
-
- 자신의 기본 공격 1회 발동 시
자신
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 115%만큼
스킬 강화 효과
- 효과 상승: 보호막 흡수량이 마법 공격력의 135%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101766-6-10176604';
UPDATE `hero_skills` SET `raw_excerpt` = '분노의 일격', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100616-6-10061602';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
2초월 효과
- 확률 상승 : 중독 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100926-6-10092601';
UPDATE `hero_skills` SET `raw_excerpt` = '암습
[쿨타임] : 60
단일 적군
- 물리 공격력의 135%만큼 2회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 162%
- 확률 상승 : 중독 확률 85%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100926-6-10092602';
UPDATE `hero_skills` SET `raw_excerpt` = '급소 강타
[쿨타임] : 60
단일 적군
- 물리 공격력의 285%만큼 1회 피해
- 대상이 [중독] 상태일 경우 물리 공격력의 190%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 240%
6초월 효과
- 피해량 상승 : 대상이 [중독] 상태일 경우 물리 공격력의 230%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100926-6-10092603';
UPDATE `hero_skills` SET `raw_excerpt` = '은신
자신
-
스킬 강화 효과
- 턴 상승 : 위장 지속 3턴
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100926-6-10092604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101596-6-10159601';
UPDATE `hero_skills` SET `raw_excerpt` = '천창투신각
[쿨타임] : 60
단일 적군
- 물리 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 340%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101596-6-10159602';
UPDATE `hero_skills` SET `raw_excerpt` = '회전 분열창
[쿨타임] : 84
적군 3명
- 물리 공격력의 90%만큼 1회 피해
-
자신
-
스킬 강화 효과
- 확률 상승: 출혈 확률 85%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101596-6-10159603';
UPDATE `hero_skills` SET `raw_excerpt` = '호위기세
모든 아군
-
- 자신의 기본 공격 1회 발동 시
자신
-
스킬 강화 효과
- 효과 상승: 효과 저항 증가 40%
2초월 효과
자신
- 효과 추가: 자신의 스킬 1회 발동 시 시전자 물리 공격력의 100% 만큼
6초월 효과
자신
- 효과 추가: 자신이 적 공격에 적중 당할 시
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101596-6-10159604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군(칠흑의 낙인 보유 우선)
- 물리 공격력의 120%만큼 1회 피해
- 대상이 [칠흑의 낙인] 상태일 경우 각 공격 마다 물리 공격력의 60%만큼 추가 피해
자신
-
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-judas-각성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '파멸의 소용돌이
[쿨타임] : 96
모든 적군
- 물리 공격력의 47%만큼 2회 피해
- 대상이 [칠흑의 낙인] 상태일 경우 각 공격 마다 물리 공격력의 85%만큼 추가 피해
- 대상의
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
6초월 효과
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-judas-각성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '최후의 권좌
[쿨타임] : 119
최대 생명력이 가장 높은 적군
-
-
모든 적군
- 물리 공격력의 31%만큼 3회
- 대상이 [칠흑의 낙인] 상태일 경우 각 공격 마다 물리 공격력의 56%만큼
- 최대 생명력이 가장 높은 적군일 경우 각 공격 마다 물리 공격력의 171%만큼
6초월 효과
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-judas-각성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '심연의 권세
자신
-
- 시전자 물리 공격력의 160%만큼 보호막 [2턴 지속]
- 자신의 모든 공격 2회 발동 시
- 자신의 모든 공격 2회 발동 시 시전자 물리 공격력의 110%만큼 보호막 [2턴 지속]
- 아군 사망 시 스킬 쿨타임 감소 17초
모든 적군
-
-
공격력이 가장 높은 적군 3명
-
2초월 효과
자신
- 효과 추가:
- 효과 추가:
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-judas-각성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 심판의 날
[각성 게이지] : 155
적군 4명(칠흑의 낙인 보유 우선)
- 물리 공격력의 60%만큼 2회
- 대상이 [칠흑의 낙인] 상태일 경우 각 공격 마다 물리 공격력의 90%만큼
스킬 강화 효과
- 효과 추가:
6초월 효과
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-judas-각성-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100776-6-10077601';
UPDATE `hero_skills` SET `raw_excerpt` = '풀하우스
[쿨타임] : 60
단일 적군
- 마법 공격력의 28%만큼 7회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 34%
- 확률 상승 : 기절 확률 100%
2초월 효과
- 턴 상승 : 기절 지속 4턴
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100776-6-10077602';
UPDATE `hero_skills` SET `raw_excerpt` = '마술 모자
[쿨타임] : 70
적군 3명(버프가 많은 순)
- 마법 공격력의 40%만큼 3회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 48%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100776-6-10077603';
UPDATE `hero_skills` SET `raw_excerpt` = '행운의 동전
모든 아군
-
스킬 강화 효과
- 효과 상승 : 치명타 피해 증가 25%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100776-6-10077604';
UPDATE `hero_skills` SET `raw_excerpt` = '저격자세', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100746-6-10074602';
UPDATE `hero_skills` SET `raw_excerpt` = '연사', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100746-6-10074605';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 마법 공격력의 55%, 대상 최대 생명력의 7%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 150% 제한)
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 70%, 대상 최대 생명력의 8%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101256-6-10125601';
UPDATE `hero_skills` SET `raw_excerpt` = '천상의 심판
[쿨타임] : 84
모든 적군
- 마법 공격력의 65%만큼 2회 관통 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 77%
- 효과 상승 : 방어력 감소 효과 29%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101256-6-10125602';
UPDATE `hero_skills` SET `raw_excerpt` = '최고 판결
[쿨타임] : 96
모든 적군
-
- 마법 공격력의 75%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 87%
- 확률 상승 : 영멸 확률 70%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101256-6-10125603';
UPDATE `hero_skills` SET `raw_excerpt` = '고유 지속 효과 : 신의 저울
자신
-
-
- 사망 시
- 불사 발동 시 협공 확률 증가 [3턴 지속]
- 자신의 모든 공격 3회 발동 시 턴제 버프 증가 1턴
협공 발동 시 적군 3명
- 마법 공격력의 40%, 대상 최대 생명력의 8%만큼 1회 피해 (생명력 비례 피해는 시전자 공격력의 300% 제한)(대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
스킬 강화 효과
- 턴 상승 : 불사 지속 3턴
- 협공 피해량 상승 : 마법 공격력의 50%, 대상 최대 생명력의 10%
2초월 효과
- 확률 상승 : 협공 확률 35%
- 효과 추가 : 효과 저항 증가 49% [상시]
6초월 효과
자신
- 효과 추가 : 행동 제어 면역 [3턴 지속]
- 효과 추가 : 불사 발동 시
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101256-6-10125604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100886-6-10088601';
UPDATE `hero_skills` SET `raw_excerpt` = '부숴버려!
[쿨타임] : 78
단일 적군
- 물리 공격력의 375%만큼 1회 피해
-
스킬 강화 효과
- 효과 상승 : 피해량 감소 23%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100886-6-10088602';
UPDATE `hero_skills` SET `raw_excerpt` = '봉인해제!
[쿨타임] : 72
단일 적군
- 물리 공격력의 545%만큼 1회 피해
모든 아군
- 시전자 물리 공격력의 25%만큼 생명력 회복
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 655%
- 피해량 상승 : 생명력 회복량이 물리 공격력의 30%
6초월 효과
단일 적군
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100886-6-10088603';
UPDATE `hero_skills` SET `raw_excerpt` = '나만 믿어
모든 아군
-
- 자신의 기본 공격 1회 발동 시
아군 후열
-
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 27%
2초월 효과
- 턴 상승 : 물리 공격력 증가 지속 3턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100886-6-10088604';
UPDATE `hero_skills` SET `raw_excerpt` = '나만 믿어
모든 아군
-
- 자신의 기본 공격 1회 발동 시
아군 후열
-
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 27%
2초월 효과
- 턴 상승 : 물리 공격력 증가 지속 3턴
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100886-6-10088614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 증가 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101166-6-10116601';
UPDATE `hero_skills` SET `raw_excerpt` = '진-파공권
[쿨타임] : 84
적군 3명
- 물리 공격력의 120%만큼 1회 피해
- 775만큼 1회 고정 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 145%
- 피해량 상승 : 고정 피해 1100', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101166-6-10116602';
UPDATE `hero_skills` SET `raw_excerpt` = '극한 연참권에 비해 기대 딜량이 낮아 사용할 일이 없다.
[쿨타임] : 98
적군 3명
- 물리 공격력의 145%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 175%
- 확률 상승 : 기절 65%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101166-6-10116603';
UPDATE `hero_skills` SET `raw_excerpt` = '수련의 성과
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 효과 추가 :
2초월 효과
자신
- 효과 추가 : 자신의 생명력이 50% 이하가 되면 물리 공격력의 160%만큼
6초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101166-6-10116604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승: 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101746-6-10174601';
UPDATE `hero_skills` SET `raw_excerpt` = '무희
[쿨타임] : 105
모든 아군
-
적군 3명
- 물리 공격력의 62%만큼 2회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 72%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101746-6-10174602';
UPDATE `hero_skills` SET `raw_excerpt` = '검무
[쿨타임] : 120
자신
- 해당 스킬의 직접 피해로 적군 처치 시 [검무]
적군 4명
- 물리 공격력의 62%만큼 2회 피해
- 치명타 발생 시 각 공격마다 물리 공격력의 27%만큼 추가 피해
- 피해 대상이 1명 줄어들 때마다 각 공격마다 7%만큼 피해량 증가
스킬 강화 효과
- 피해량 상승: 물리 공격력의 75%
6초월 효과
- 효과 상승: 해당 스킬의 직접 피해로 적군 처치 시 [검무] 쿨타임 초기화
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101746-6-10174603';
UPDATE `hero_skills` SET `raw_excerpt` = '마나 감지
자신
- 사망 시 생명력 80%로
모든 아군
* 무한의 탑, 시련의 탑에서 아래 효과 부여
-
- 자신의 스킬 1회 발동 시 스킬
스킬 강화 효과
- 효과 상승: 부활 시 생명력 100%
- 효과 상승: 효과 적용 확률 증가 32%
2초월 효과
모든 아군
- 회복 추가: 자신의 스킬 1회 발동 시 시전자 물리 공격력의 40%만큼 생명력 회복
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101746-6-10174604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 60%, 방어력 70%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100906-6-10090601';
UPDATE `hero_skills` SET `raw_excerpt` = '분쇄
[쿨타임] : 60
단일 적군
-
-
- 물리 공격력의 120%, 방어력의 135%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 145%, 방어력의 165%
- 효과 상승 : 방어력 감소 효과 44%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100906-6-10090602';
UPDATE `hero_skills` SET `raw_excerpt` = '대지 파괴
[쿨타임] : 70
적군 3명(후열 우선)
- 물리 공격력의 75%, 방어력의 85%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 85%, 방어력의 100%
- 효과 상승: 빗나감 확를 증가 효과 60%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100906-6-10090603';
UPDATE `hero_skills` SET `raw_excerpt` = '위압감
자신
- 자신의 생명력이 50% 이하가 되면 시전자 방어력의 165%만큼 생명력 회복 (전투당 1회 발동)
모든 적군
-
적군 3명
- 자신의 모든 공격 3회 발동 후 1,285만큼 1회
스킬 강화 효과
- 효과 상승 : 피해량 감소 13%
- 피해량 상승 : 고정 피해 1930
6초월 효과
자신
- 효과 추가 : 자신의 생명력이 50% 이하가 되면
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100906-6-10090604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
현재 생명력이 가장 낮은 아군(자신 제외)
- 시전자 최대 생명력의 6% 만큼 생명력 회복
스킬 강화 효과
- 회복량 상승: 생명력 회복량이 시전자 최대 생명력의 7%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101606-6-10160601';
UPDATE `hero_skills` SET `raw_excerpt` = '진군가
[쿨타임] : 85
아군 3명
- 시전자 최대 생명력의 25% 만큼 생명력 회복
스킬 강화 효과
- 회복량 상승: 생명력 회복량이 시전자 최대 생명력의 29%
2초월 효과
아군 2명(자신 제외)
- 효과 추가: 대상이 공격형, 마법형일 경우
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101606-6-10160602';
UPDATE `hero_skills` SET `raw_excerpt` = '보호의 노래
[쿨타임] : 84
아군 2명(자신 제외)
-
적군 3명
- 대상의
-
스킬 강화 효과
- 확률 상승: 수면 확률 100%
아군 2명(자신 제외)
- 효과 추가:
6초월 효과
적군 3명
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101606-6-10160603';
UPDATE `hero_skills` SET `raw_excerpt` = '폐월의 미소
자신
-
- 시전자 최대 생명력의 39%만큼
아군 2명(자신 제외)
* 대상이
일 경우 아래 효과 부여
- 자신의 기본 공격 1회 발동 시 시전자 최대 생명력의 20% 만큼
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 효과 상승: 보호막 흡수량이 최대 생명력의 45%
아군 2명(자신 제외)
- 효과 상승: 보호막 흡수량이 최대 생명력의 22%
2초월 효과
아군(자신, 방어형, 지원형)
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101606-6-10160604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101386-6-10138601';
UPDATE `hero_skills` SET `raw_excerpt` = '해방 - 팔사검
[쿨타임] : 88
적군 4명 (전열 우선)
- 물리 공격력의 62%만큼 2회 피해
-
스킬 강화 효과
- 효과 상승 : 받는 회복량 감소 68%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101386-6-10138602';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100786-6-10078601';
UPDATE `hero_skills` SET `raw_excerpt` = '자연의 회복
[쿨타임] : 98
단일 아군
- 시전자 마법 공격력의 180%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 마법 공격력의 230%
6초월 효과
- 대상 수 변경 : 아군 3명', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100786-6-10078602';
UPDATE `hero_skills` SET `raw_excerpt` = '자연의 숨결', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100786-6-10078603';
UPDATE `hero_skills` SET `raw_excerpt` = '「자연의 보호!」
[쿨타임] : 124
모든 아군
- 시전자 마법 공격력의 105%만큼 생명력 회복
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 마법 공격력의 125%
2초월 효과
- 쿨타임 감소 : 스킬 쿨타임 91초
모든 아군
-
- 자신의 기본 공격 1회 발동 시
자신
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 115%만큼
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 마법 공격력의 135%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100786-6-10078604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해
스킬 강화 효과
적군 3명
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101426-6-10142601';
UPDATE `hero_skills` SET `raw_excerpt` = '과오의 화옥
[쿨타임] : 105
적군 3명
- 마법 공격력의 25%, 방어력의 28%만큼 3회
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 28%, 방어력의 33%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101426-6-10142602';
UPDATE `hero_skills` SET `raw_excerpt` = '절망의 폭풍
[쿨타임] : 105
모든 아군
- 피해량의 31%만큼 생명력 회복
적군 3명
- 마법 공격력의 20%, 방어력의 23%만큼 3회
- [인고]를 4개 소모하여 각 공격마다 마법 공격력의 39%, 방어력의 45%
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 23%, 방어력의 26%
- 효과 상승 : 생명력 회복량이 피해량의 37%
6초월 효과
- 대상 수 변경 : 적군 전체
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101426-6-10142603';
UPDATE `hero_skills` SET `raw_excerpt` = '타락한 신선
아군 - 만능형
-
자신
- 자신이 피격 1회 시
모든 아군
-
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 효과 상승 : 피해량 증가 15%
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101426-6-10142604';
UPDATE `hero_skills` SET `raw_excerpt` = '타락한 신선
아군 - 만능형
-
자신
- 자신이 피격 1회 시
모든 아군
-
- 자신의 모든 공격 2회 발동 시
스킬 강화 효과
- 효과 상승 : 피해량 증가 15%
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101426-6-10142614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100766-6-10076601';
UPDATE `hero_skills` SET `raw_excerpt` = '회복
[쿨타임] : 83
단일 아군
- 시전자 마법 공격력의 200% 만큼 생명력 회복
-
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 마법 공격력의 230%
- 효과 상승 : 디버프 해제 3개
2초월 효과
- 쿨타임 감소 : 스킬 쿨타임 61초
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100766-6-10076602';
UPDATE `hero_skills` SET `raw_excerpt` = '소생
[쿨타임] : 90
단일 아군
- 사망한 대상을 생명력 50%로
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 70%
6초월 효과
- 대상 수 변경 : 아군 2명
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100766-6-10076603';
UPDATE `hero_skills` SET `raw_excerpt` = '축복의 소생
자신
- 사망 시 생명력 65%로
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 80%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100766-6-10076604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 145%만큼 1회 피해
-
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-각성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라 원무
[쿨타임] : 84
적군 3명
- 대상이 보유하고 있는 버프 1개당 각 공격마다 물리 공격력의 9%만큼 추가 피해 [최대 8개]
- 물리 공격력의 110%만큼 2회
- 각 공격마다
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-각성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라 원무
[쿨타임] : 84
적군 3명
- 대상이 보유하고 있는 버프 1개당 각 공격마다 물리 공격력의 9%만큼 추가 피해 [최대 8개]
- 물리 공격력의 110%만큼 2회
- 각 공격마다
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-각성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 히노카미 카구라 사양전신
[각성 게이지] : 85
단일 적군
- 물리 공격력의 147%만큼 4회 피해
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동
스킬 강화 효과
아군(공격형)
- 효과 추가:
- 효과 추가:
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-각성-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '뇌광포', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101786-6-10178602';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 자신의 기본 공격 2회 발동 시 물리 공격력의 130%만큼 1회 피해의 추가 공격
단일 적군 (강자 주시)
- 추가 공격 시,
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101436-6-10143601';
UPDATE `hero_skills` SET `raw_excerpt` = '철쇄폭압
[쿨타임] : 90
적군 4명
- 물리 공격력의 60%, 대상 최대 생명력의 8%만큼 2회 피해
단일 적군 (강자 주시)
- 물리 공격력의 65%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 72%, 대상 최대 생명력의 10%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101436-6-10143602';
UPDATE `hero_skills` SET `raw_excerpt` = '사슬의 무덤
[쿨타임] : 94
적군 4명
-
- 물리 공격력의 70%만큼 2회
단일 적군 (강자 주시)
- 물리 공격력의 65%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 90%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101436-6-10143603';
UPDATE `hero_skills` SET `raw_excerpt` = '소검쌍무
자신
-
- 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시,
공격력이 가장 높은 적군
-
모든 적군
- 자신의 모든 공격 2회 발동 시 대상 최대 생명력의 23%만큼 1회
스킬 강화 효과
- 횟수 상승 : 모든 피해 무효화 횟수 4회
- 피해량 상승: 대상 최대 생명력의 32%
2초월 효과
- 효과 추가 : 자신의 생명력이 70% 이하가 되면
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101436-6-10143604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 1명
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101156-6-10115601';
UPDATE `hero_skills` SET `raw_excerpt` = '마구 할퀴기
[쿨타임] : 60
적군 1명
- 물리 공격력의 230%만큼 1회 피해
- 회복 불가 [100% 확률] [4턴 지속]
- 물리 취약 [100% 확률] [5턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 270%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101156-6-10115602';
UPDATE `hero_skills` SET `raw_excerpt` = '약점 찾기
[쿨타임] : 64
모든 아군
-
스킬 강화 효과
- 효과 상승 : 치명타 확률 증가 27%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101156-6-10115603';
UPDATE `hero_skills` SET `raw_excerpt` = '날카로운 손톱
자신
-
스킬 강화 효과
- 효과 상승: 물리 공격력 증가 31%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101156-6-10115604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 145%만큼 1회 피해
- 화상 [50% 확률] [2턴 지속]
부가효과 상세내용
- 화상
매 턴마다 시전자 공격력의 80% 피해를 입습니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-6성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라 원무
[쿨타임] : 84
적군 3명
- 대상이 보유하고 있는 버프 1개당 각 공격마다 물리 공격력의 9%만큼 추가 피해 [최대 8개]
- 물리 공격력의 110%만큼 2회 방어 무시 피해
- 각 공격마다 화상 [55% 확률] [2턴 지속]
부가효과 상세내용
- 방어 무시
대상의 방어력을 40% 무시합니다.
- 화상
매 턴마다 시전자 공격력의 80% 피해를 입습니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-6성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라 원무일섬
[쿨타임] : 104
모든 적군
- 막기 확률 감소 [100% 확률] [3턴 지속]
- 버프 해제 2개 [100% 확률]
- 대상이 보유하고 있는 디버프 1개당 각 공격마다 물리 공격력의 4%만큼 추가 피해 [최대 8개]
- 물리 공격력의 38%만큼 3회 피해
- 각 공격마다 화상 [30% 확률] [2턴 지속]
자신
- 적군 사망 시 스킬 쿨타임 초기화
부가효과 상세내용
- 막기 확률 감소
막기 확률이 27% 감소합니다.
- 버프 해제
적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.
- 화상
매 턴마다 시전자 공격력의 80% 피해를 입습니다.
- 쿨타임 초기화
스킬 쿨타임을 초기화합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-6성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라
자신
- 모든 피해 무효화 [피격 3회]
- 사망 시 불굴 상태로 부활 [피격 8회] (전투당 1회 발동)
- 불굴 발동 시 내비치는 세계 [상시]
- 불굴 발동 시 치명타 피해 증가 [3턴 지속]
아군(공격형)
- 지연 버프 [2턴 지속]
- 효과 적중 증가 [상시]
모든 적군
- 물리 취약 [상시]
2초월 효과
- 효과 상승 : 적군 사망 시, 불굴 효과의 피격 횟수 2회 증가
6초월 효과
- 효과 변경 : 전투 시작 시 내비치는 세계 [상시]
부가효과 상세내용
- 불굴
사망 시 생명력 1인 상태로 부활하며, 8회 피격되기 전까지 사망하지 않습니다. 적군 사망 시, 불굴 효과의 피격 횟수가 1회만큼 증가합니다. 피격 횟수 증가 시, 8회를 초과해 증가할 수 없습니다.
- 내비치는 세계
자신의 모든 공격에 관통 효과가 적용됩니다. 약점 공격 확률이 100% 증가합니다.
- 치명타 피해 증가
치명타 피해가 49% 증가합니다.
- 지연 버프
2턴이 지나 버프가 만료되면, 모든 피해 무효화 [피격 3회]와 물리 공격력 증가 25% 2턴을 획득합니다. 2턴이 지나기 전에 버프가 해제될 경우 후속 효과가 발동하지 않지만, 턴제 버프 감소로 인해 강제로 만료될 경우 후속 효과가 발동합니다.
- 효과 적중 증가
효과 적중이 37% 증가합니다.
- 물리 취약
받는 물리 피해가 20% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-6성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 130%만큼 1회 피해
-
자신
-
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-각성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡 봉아의 춤 참된 휘어짐
[쿨타임] : 90
단일 적군(중독 보유 우선)
- 대상이 [중독] 상태일 경우 대상을 제외한 무작위 적군 4명에게
- 마법 공격력의 340%만큼 1회
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-각성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡 봉아의 춤 참된 휘어짐
[쿨타임] : 90
단일 적군(중독 보유 우선)
- 대상이 [중독] 상태일 경우 대상을 제외한 무작위 적군 4명에게
- 마법 공격력의 340%만큼 1회
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-각성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 벌레의 호흡 지네의 춤 백족사복
[각성 게이지] : 120
모든 적군
- 마법 공격력의 53%만큼 3회
-
- 해제한 버프 개수만큼
- 독 축적 4중첩 이상 보유 중이면
- 독 축적 5중첩 이상 보유 중이면
- 독 축적 6중첩 이상 보유 중이면
스킬 강화 효과
- 피해량 상승: 마법 공격력의 60%
- 피해량 추가: 대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-각성-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 130%만큼 1회 피해
- 극독 [40% 확률] [2턴 지속]
자신
- 독 축적 1중첩 [최대 6중첩]
부가효과 상세내용
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)
- 독 축적 (중첩)
마법 공격력이 5% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-6성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡 봉아의 춤 참된 휘어짐
단일 적군(중독 보유 우선)
- 대상이 [중독] 상태일 경우 대상을 제외한 무작위 적군 4명에게 극독 [75% 확률] [1턴 지속]
- 마법 공격력의 340%만큼 1회 관통 피해 (대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
부가효과 상세내용
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)
- 관통
대상의 피해 면역 효과를 무시합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-6성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡 잠자리의 춤 복안 육각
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
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-6성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡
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
1인 공격의 대상이 되지 않습니다.
- 독 축적 (중첩)
마법 공격력이 5% 증가합니다.
- 받는 회복량 감소
받는 회복량이 52% 감소합니다.
- 효과 저항 감소
효과 저항이 34% 감소합니다.
- 극독
매 턴마다 대상 최대 생명력의 30% 피해를 입습니다. (중독 효과로 간주되며, 피해량은 시전자 공격력의 150%를 넘을 수 없습니다.)', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-6성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 물리 공격력의 55%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 70%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101136-6-10113601';
UPDATE `hero_skills` SET `raw_excerpt` = '빠르고, 멋있게.
[쿨타임] : 72
적군 4명
- 물리 공격력의 40%만큼 2회 피해
- 각 공격마다
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 50%
- 확률 상승 : 폭탄 확률 45%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101136-6-10113602';
UPDATE `hero_skills` SET `raw_excerpt` = '어때, 화려하지?
[쿨타임] : 104
모든 적군
- 물리 공격력의 125% 만큼 1회 피해
-
- 150% 위력으로
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 150%
- 효과 상승 : 모든 공격력 감소 18%
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101136-6-10113603';
UPDATE `hero_skills` SET `raw_excerpt` = '방랑의 사냥꾼
자신
-
-
모든 아군
-
스킬 강화 효과
- 효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320
- 효과 상승 : 효과 적중 증가 34%
2초월 효과
자신
- 효과 추가 :
- 효과 추가 : 권능 발동 시 시전자 물리 공격력의 155%만큼
6초월 효과
자신
- 효과 추가 : 적군 사망 후
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101136-6-10113604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100% 만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100576-6-10057601';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 일격
[쿨타임] : 60
단일 적군
- 물리 공격력의 305%만큼 1회 피해
-
자신
- 해당 스킬로 적군 처치 시 물리 공격력의 135%만큼
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 370%
- 확률 상승 : 즉사 확률 60%
6초월 효과
단일 적군
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100576-6-10057602';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 속삭임
[쿨타임] : 80
모든 적군
- 물리 공격력의 100%만큼 1회 피해
-
자신
- 해당 스킬로 적군 처치 시 물리 공격력의 135%만큼
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 115%
- 확률 상승 : 즉사 확률 30%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100576-6-10057603';
UPDATE `hero_skills` SET `raw_excerpt` = '영혼 흡수
자신
- 시전자 물리 공격력의 160%만큼
- 사망 시
모든 아군
- 적 사망 후 시전자 물리 공격력의 20% 만큼 생명력 회복
스킬 강화 효과
- 턴 상승 : 불사 지속 3턴
2초월 효과
자신
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100576-6-10057604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101376-6-10137601';
UPDATE `hero_skills` SET `raw_excerpt` = '비호선풍
[쿨타임] : 76
모든 적군
- 대상의 현재 생명력이 50% 이하일 경우 물리 공격력의 100%만큼 추가
- 물리 공격력의 115%만큼 1회
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 150%
6초월 효과
- 피해량 상승 : 대상의 현재 생명력이 50% 이하일 경우 물리 공격력의 115%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101376-6-10137602';
UPDATE `hero_skills` SET `raw_excerpt` = '''질풍 몰아치기''로 원콤에 죽이지 못했을 경우 이 스킬이 마무리 역할을 한다.
[쿨타임] : 96
모든 적군
- 대상의 현재 생명력이 50% 이상일 경우 물리 공격력의 115%만큼 추가 피해
- 물리 공격력의 125%만큼 1회
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 165%
6초월 효과
- 피해량 상승 : 대상의 현재 생명력이 50% 이하일 경우 물리 공격력의 135%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101376-6-10137603';
UPDATE `hero_skills` SET `raw_excerpt` = '호랑이의 용맹
자신
-
-
- 적 사망 시 시전자 물리 공격력의 30% 만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 33%
2초월 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101376-6-10137604';
UPDATE `hero_skills` SET `raw_excerpt` = '레굴루스', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101286-6-10128602';
UPDATE `hero_skills` SET `raw_excerpt` = '유성우', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101286-6-10128603';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 시전자 최대 생명력의 12%만큼 1회 피해
현재 생명력이 가장 낮은 아군(자신 제외)
- 시전자 최대 생명력의 14%만큼
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%, 시전자 최대 생명력의 14%
- 효과 상승 : 보호막 흡수량이 최대 생명력의 15%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101796-6-10179601';
UPDATE `hero_skills` SET `raw_excerpt` = '완벽한 함정
[쿨타임] : 96
모든 적군
- 마법 공격력의 30%, 시전자 최대 생명력의 7%만큼 1회 피해
모든 아군
-
-
-
스킬 강화 효과
- 턴 상승 : 지속 회복 [3턴 지속]
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101796-6-10179602';
UPDATE `hero_skills` SET `raw_excerpt` = '섭리의 조율
[쿨타임] : 96
아군(공격형, 마법형)
-
아군(방어형, 지원형)
-
아군(만능형)
-
-
모든 적군
-
스킬 강화 효과
아군(공격형, 마법형)
- 효과 상승 : 치명타 피해 증가 49%
아군(방어형, 지원형)
- 효과 상승 : 방어력 증가 39%
아군(만능형)
- 효과 상승 : 피해량 증가 20%
6초월 효과
아군(공격형, 마법형)
- 턴 상승 : 치명타 피해 증가 [4턴 지속]
아군(방어형, 지원형)
- 턴 상승 : 방어력 증가 [4턴 지속]
아군(만능형)
- 턴 상승 : 피해량 증가 [4턴 지속]
- 턴 상승 : 효과 적중 증가 [4턴 지속]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101796-6-10179603';
UPDATE `hero_skills` SET `raw_excerpt` = '신묘한 지능
자신
-
- 사망 시 생명력 80%로
-
아군 역할 지원
모든 적군
-
모든 아군
- 자신의 스킬 1회 발동 시
스킬 강화 효과
자신
- 효과 상승 : 최대 생명력 비례 막기 확률 증가 최대 증가 수치 33%
모든 적군
- 효과 상승 : 모든 공격력 감소 16%
2초월 효과
자신
- 효과 추가 : 자신 부활 시
부가효과 상세내용
- 
- 
- 
- 5인 전투: 동일 역할군 3명 이상
- 3인 전투: 동일 역할군 2명 이상
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101796-6-10179604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100356-6-10035601';
UPDATE `hero_skills` SET `raw_excerpt` = '맹독
[쿨타임] : 60
적군 3명
- 마법 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 145%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100356-6-10035602';
UPDATE `hero_skills` SET `raw_excerpt` = '시선
[쿨타임] : 70
적군 3명
- 마법 공격력의 120%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 145%
- 효과 상승 : 석화 확률 60%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100356-6-10035603';
UPDATE `hero_skills` SET `raw_excerpt` = '아테나의 저주
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100356-6-10035604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100976-6-10097601';
UPDATE `hero_skills` SET `raw_excerpt` = '고양이의 은혜
[쿨타임] : 60
단일 적군
- 마법 공격력의 90%만큼 3회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 108%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100976-6-10097602';
UPDATE `hero_skills` SET `raw_excerpt` = '청소 시간
[쿨타임] : 80
모든 아군
-
-
스킬 강화 효과
- 효과 상승 : 모든 공격력 증가 20%
6초월 효과
- 효과 추가 : 치명타 확률 증가 27% [3턴 지속]
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100976-6-10097603';
UPDATE `hero_skills` SET `raw_excerpt` = '고양이 춤
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 최대 생명력의 22%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100976-6-10097604';
UPDATE `hero_skills` SET `raw_excerpt` = '고양이 춤
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 회복 추가 : 자신의 스킬 1회 발동 시 최대 생명력의 22%만큼 생명력 회복
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100976-6-10097614';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 130%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100526-6-10052601';
UPDATE `hero_skills` SET `raw_excerpt` = '흑풍참
[쿨타임] : 88
모든 적군
- 물리 공격력의 150%만큼 1회
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 170%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100526-6-10052602';
UPDATE `hero_skills` SET `raw_excerpt` = '흑익만월참
[쿨타임] : 88
모든 적군
- 대상의
- 물리 공격력의 77%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 90%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100526-6-10052603';
UPDATE `hero_skills` SET `raw_excerpt` = '까마귀 눈동자
자신
-
-
- 사망 시
모든 적군
- 적군 4명 사망 시
- 대상의 턴제 버프 감소 2턴 [100% 확률]
- 물리 공격력의 77%만큼 2회 피해
* 해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급
스킬 강화 효과
자신
- 효과 추가 : 불사 발동 시
모든 적군
- 피해량 상승 : 물리 공격력의 90%
2초월 효과
자신
- 효과 추가 : 불사 발동 시
6초월 효과
자신
- 효과 상승 : 치명타 확률 증가 100%
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100526-6-10052604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일적군
- 물리 공격력의 100%만큼 1회 피해
- 대상의 현재 생명력이 30% 이하일 경우 물리 공격력의 45%만큼 추가 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 피해량 상승 : 대상의 현재 생명력이 30% 이하일 경우 피해량이 물리 공격력의 55%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101146-6-10114601';
UPDATE `hero_skills` SET `raw_excerpt` = '바람의 칼날
[쿨타임] : 84
적군 3명
- 물리 공격력의 145%만큼 1회 피해 [치명타 피해 37% 추가 적용]
스킬 강화 효과
- 효과 상승 : 치명타 피해 46% 추가 적용
- 피해량 상승 : 물리 공격력의 170%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101146-6-10114602';
UPDATE `hero_skills` SET `raw_excerpt` = '죽음의 무도
[쿨타임] : 70
적군 3명
- 물리 공격력의 145%만큼 1회 피해
- 대상의 현재 생명력이 30% 이하일 경우 물리 공격력의 260%만큼 추가피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 170%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101146-6-10114603';
UPDATE `hero_skills` SET `raw_excerpt` = '매의 발톱
적군 3명(공격력이 높은 순)
- 자신의 모든 공격 2회 발동 시 [
스킬 강화 효과
- 효과 추가 : 자신의 스킬 1회 발동 시
2초월 효과
- 효과 상승 : [매의 발톱] 물리 취약 4%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101146-6-10114604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 65%, 방어력의 75%만큼 1회 피해
자신
- 시전자 방어력의 65% 만큼 생명력 회복
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-각성-basic';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡 제7형 물방울 파문 찌르기
[쿨타임] : 98
적군 3명(공격력이 높은 순)
- 물리 공격력의 95%, 방어력의 110%만큼 1회 피해
-
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-각성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡 제7형 물방울 파문 찌르기
[쿨타임] : 98
적군 3명(공격력이 높은 순)
- 물리 공격력의 95%, 방어력의 110%만큼 1회 피해
-
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-각성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '각성 - 물의 호흡 제11형 잔잔한 물결
[각성 게이지] : 120
자신
-
모든 적군
- 물리 공격력의 80%, 방어력의 90%만큼 1회 피해
아군(만능형)
-
스킬 강화 효과
- 피해량 상승: 물리 공격력의 90%, 방어력의 100%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-각성-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
-피해량 상승 : 물리 공격력의 120%
자신
- 회복 추가 : 물리 공격력의 20%만큼 생명력 회복', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101306-6-10130601';
UPDATE `hero_skills` SET `raw_excerpt` = '한 방이면 끝!
[쿨타임] : 80
적군 4명
- 물리 공격력의 125%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 150%
자신
- 효과 추가 :
-', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101306-6-10130602';
UPDATE `hero_skills` SET `raw_excerpt` = '놀아 볼까!
[쿨타임] : 76
자신
-
모든 적군
- 물리 공격력의 58%만큼 3회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 68%
- 효과 상승 : 치명타 피해 증가 37%
2초월 효과
자신
- 효과 추가 : 물리 공격력의 155%만큼
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101306-6-10130603';
UPDATE `hero_skills` SET `raw_excerpt` = '전투의 희열
자신
-
-
- 사망 시 생명력 80%로
스킬 강화 효과
- 효과 상승 : 막기 확률 증가 60%
- 효과 상승 : 부활 시 생명력 100%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101306-6-10130604';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡 제7형 물방울 파문 찌르기
[쿨타임] : 98
적군 3명(공격력이 높은 순)
- 물리 공격력의 95%, 방어력의 110%만큼 1회 피해
- 치명타 확률 감소 [100% 확률] [3턴 지속]
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- 치명타 확률 감소
치명타 확률이 31% 감소합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-6성-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡 제10형 생생유전
[쿨타임] : 128
모든 아군
- 피해량의 31% 만큼 생명력 회복
모든 적군
- 물리 공격력의 105%, 방어력의 120%만큼 1회 관통 피해
아군(만능형)
- 모든 피해 무효화 [피격 3회]
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- 관통
대상의 피해 면역 효과를 무시합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-6성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡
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
- 쿨타임 증가 면역
쿨타임 증가에 대해 면역 상태가 됩니다.
- 방호
- 방어력 증가
방어력이 24% 증가합니다.
- 치명타 확률 감소
치명타 확률이 23% 감소합니다.
- 피해량 증가
주는 피해량이 5% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-6성-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101006-6-10100601';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 문
[쿨타임] : 60
자신', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101006-6-10100602';
UPDATE `hero_skills` SET `raw_excerpt` = '- [파괴의 거인]
-
스킬 강화 효과
- 횟수 상승 : 모든 피해 무효화 횟수 2회
2초월 효과
- 쿨타임 감소 : 스킬 쿨타임 40초
부가효과 상세내용
- 
- 
[쿨타임] : 150
- 마법 공격력의 390%만큼 1회
방어 무시
피해 [
치명타 확률
50% 추가 적용]
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 470%
6초월 효과
- 효과 상승 : 치명타 확률 100% 추가 적용
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101006-6-10100603';
UPDATE `hero_skills` SET `raw_excerpt` = '천자의 권능
자신
-
-
스킬 강화 효과
- 효과 상승 : 마법 공격력 증가 효과 33%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101006-6-10100604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 17% 만큼 생명력 회복
스킬 강화 효과
단일 적군
- 효과 추가: 전투 시작 시 아군에 방어헝, 지원형 영웅이 각각 1명 이상 있을 시,
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101466-6-10146601';
UPDATE `hero_skills` SET `raw_excerpt` = '강고한 검격
[쿨타임] : 96
모든 적군
- 전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시,
- 물리 공격력의 57%만큼 2회
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우
- 대상의
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복
스킬 강화 효과
- 피해량 상승: 물리 공격력의 67%
6초월 효과
모든 적군
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101466-6-10146602';
UPDATE `hero_skills` SET `raw_excerpt` = '작전명 : 섬멸
[쿨타임] : 96
모든 적군
- 전투 시작 시 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시,
- 물리 공격력의 77%만큼 2회 피해
- 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우
모든 아군
- 대상이 [표식: 에네르게이아의 포화] 1중첩 이상일 경우 피해량의 24% 만큼 생명력 회복
스킬 강화 효과
- 피해량 상승: 물리 공격력의 90%
6초월 효과
모든 적군
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101466-6-10146603';
UPDATE `hero_skills` SET `raw_excerpt` = '지휘관의 저력
자신
-
-
현재 생명력이 가장 높은 적군
-
모든 아군
- 자신의 생명력이 30% 이하가 되면 모든
스킬 강화 효과
자신
- 효과 추가: 권능 발동 시
2초월 효과
아군(자신, 방어형, 지원형)
- 효과 추가:
부가효과 상세내용
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101466-6-10146604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 증가 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100686-6-10068601';
UPDATE `hero_skills` SET `raw_excerpt` = '구음검격
[쿨타임] : 70
적군 3명
- 물리 공격력의 155%만큼 1회 피해
스킬 강화 효과
- 피해량 증가 : 물리 공격력의 190%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100686-6-10068602';
UPDATE `hero_skills` SET `raw_excerpt` = '이기어검
[쿨타임] : 84
적군 3명
- 물리 공격력의 175%만큼 1회 피해
스킬 강화 효과
- 피해량 증가 : 물리 공격력의 210%
6초월 효과
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100686-6-10068603';
UPDATE `hero_skills` SET `raw_excerpt` = '검의 결계
자신
-
모든 아군
-
- 자신의 기본 공격 1회 발동 시
스킬 강화 효과
자신
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100686-6-10068604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 효과 추가 :
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101316-6-10131601';
UPDATE `hero_skills` SET `raw_excerpt` = '고결한 금풍
[쿨타임] : 112
모든 적군
-
- 해제한 버프 개수만큼
- 마법 공격력의 57%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 67%
- 효과 추가 :
6초월 효과
- 효과 추가 : 해당 스킬의 직접 피해로 적군 처치 시 100% 위력으로 연속 발동
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101316-6-10131602';
UPDATE `hero_skills` SET `raw_excerpt` = '금빛 검우
[쿨타임] : 120
모든 적군
- [신성]을 4개 우선 소모하여
- 마법 공격력의 70%만큼 2회
스킬 강화 효과
- 효과 상승 : 생명력 전환 39%
- 피해량 상승 : 마법 공격력의 80%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101316-6-10131603';
UPDATE `hero_skills` SET `raw_excerpt` = '아름다운 지배자
자신
-
-
- 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 160%만큼
- 자신의 모든 공격 1회 발동 시
모든 아군
- 마법형 영웅 3명 이상 편성 시
스킬 강화 효과
- 효과 상승 : 축복의 피격 제한 수치가 최대 생명력의 25%
- 효과 상승 : 효과 적중 증가 37%
2초월 효과
- 효과 추가 : 신성 4중첩 [최대 6중첩]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101316-6-10131604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 2명
- 마법 공격력의 55%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승: 마법 공격력의 70%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101886-6-10188601';
UPDATE `hero_skills` SET `raw_excerpt` = '귀결박
[쿨타임] : 88
모든 적군
-
- 해제한 버프 개수만큼
- 대상의
-
- 마법 공격력의 60%만큼 1회 피해
스킬 강화 효과
- 확률 상승: 마비 확률 55%
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101886-6-10188602';
UPDATE `hero_skills` SET `raw_excerpt` = '봉월문
[쿨타임] : 88
모든 아군
-
- 해제한 디버프 1개당
-
스킬 강화 효과
- 효과 추가: 모든 피해 면역 [1턴 지속]
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101886-6-10188603';
UPDATE `hero_skills` SET `raw_excerpt` = '심연의 고행자
자신
-
아군 역할 지원
-
-
- 권능 발동 시 시전자 마법 공격력의 135% 만큼
모든 아군
- 자신의 생명력이 50% 이하가 되면 시전자 최대 생명력의 19%만큼 생명력 회복 (전투당 1회 발동)
현재 생명력이 가장 높은 적군
- 권능 발동 시
- 권능 발동 시 회복 불가 [2턴 지속]
- 권능 발동 시 버프 차단 [2턴 지속]
스킬 강화 효과
- 확률 상승 : 엄호 확률 63%
- 회복량 상승 : 생명력 회복량이 시전자 최대 생명력의 22%
2초월 효과
모든 아군
- 효과 추가 : 자신의 생명력이 50% 이하가 되면 시전자 최대 생명력 25%만큼
6초월 효과
적군(공격형, 마법형)
- 효과 추가 : 모든 공격력 감소 22% [상시]
적군(방어형, 지원형, 만능형)
- 효과 추가 : 방어력 감소 24% [상시]
부가효과 상세내용
- 
- 5인 전투: 동일 역할군 3명 이상
- 3인 전투: 동일 역할군 2명 이상
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101886-6-10188604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 60%, 방어력의 75%
- 효과 상승 모든 공격력 감소 9%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100546-6-10054601';
UPDATE `hero_skills` SET `raw_excerpt` = '심판대행
[쿨타임] : 96
자신
- 피해량의 32%만큼 생명력 회복
모든 적군
- 마법 공격력의 42%, 방어력의 47%만큼 2회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 50%, 방어력의 55%
- 효과 상승 : 생명력 회복량이 피해량의 43%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100546-6-10054602';
UPDATE `hero_skills` SET `raw_excerpt` = '이계의 빛
[쿨타임] : 91
적군 2명 (버프가 많은 순)
-
-
스킬 강화 효과
- 효과 상승 : 생명력 전환 25%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100546-6-10054603';
UPDATE `hero_skills` SET `raw_excerpt` = '네스트라의 가호
자신
- 자신의 생명력이 50% 이하가 되면 시전자 방어력의 165%만큼 생명력 회복 (전투당 2회 발동)
모든 적군
- 자신이 적의 공격 4회 적중당할 시 1,100만큼 1회 고정 피해
스킬 강화 효과
- 피해량 상승 : 생명력 회복량이 방어력의 190%
2초월 효과
- 횟수 상승 : 생명력 회복 (전투당 3회 발동)
6초월 효과
- 피해량 상승 : 고정 피해 1,485', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100546-6-10054604';
UPDATE `hero_skills` SET `raw_excerpt` = '검의 심판', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100676-6-10067602';
UPDATE `hero_skills` SET `raw_excerpt` = '맹렬한 공격', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100676-6-10067603';
UPDATE `hero_skills` SET `raw_excerpt` = '하늘의 빛', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100666-6-10066602';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100076-6-10007601';
UPDATE `hero_skills` SET `raw_excerpt` = '무기 투척
[쿨타임] : 54
단일 적군
- 물리 공격력의 285%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 340%
2초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100076-6-10007602';
UPDATE `hero_skills` SET `raw_excerpt` = '민첩한 라이더
[쿨타임] : 48
자신
-
스킬 강화 효과
- 효과 상승 : 물리 피해 면역 지속 3턴
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100076-6-10007603';
UPDATE `hero_skills` SET `raw_excerpt` = '투쟁심
자신
- 생명력 50% 이하에서
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 31%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100076-6-10007604';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
- 중독 [40% 확률] [2턴 지속]
스킬 강화 효과
- 효과 추가 : 출혈 [40% 확률] [2턴 지속]
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101556-6-10155601';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 중독 [40% 확률] [2턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
- 확률 상승 : 중독 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100746-6-10074601';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군(전뢰의 표식 우선)
- 물리 공격력의 100%만큼 1회 피해
- 대상이 [전뢰의 표식] 상태일 경우 400만큼 추가 고정 피해
- 대상이 [전뢰의 표식] 상태일 경우 감전 [20% 확률] [1턴 지속]
스킬 강화 효과
- 피해량 상승 : 물리 공격력의 120%
2초월 효과
단일 적군(전뢰의 표식)
- 확률 상승 : 감전 확률 30%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101786-6-10178601';
UPDATE `hero_skills` SET `raw_excerpt` = '청천벽력·개(改)
[쿨타임] : 104
모든 적군
- 물리 공격력의 57%만큼 2회 피해
- 각 공격마다 감전 [30% 확률] [2턴 지속]
- 대상이 [전뢰의 표식] 상태일 경우 1,700만큼 추가 고정 피해
- 대상이 [전뢰의 표식] 상태일 경우 감전 [30% 확률] [2턴 지속]
스킬 강화 효과
- 확률 상승 : 감전 확률 35%
2초월 효과
단일 적군(전뢰의 표식)
- 확률 상승 : 감전 확률 50%
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101786-6-10178603';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 120%
- 효과 추가 : 마비 [35% 확률] [1턴 지속]
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101286-6-10128601';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해
- 빙결 [45% 확률] [1턴 지속]
스킬 강화 효과
- 확률 상승 : 빙결 확률 50%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100676-6-10067601';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격
적군 1명
- 마법 공격력의 100%만큼 1회 피해
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 130%만큼 1회 피해
2초월 효과
- 대상 수 변경 : 적군 2명
6초월 효과
- 효과 변경 : 수면이 최대 생명력의 30%이상 피해를 받을 시 해제되는 [
부가효과 상세내용
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100536-6-10053601';
UPDATE `hero_skills` SET `raw_excerpt` = '파괴의 손짓
[쿨타임] : 91
적군 3명
- 마법 공격력의 43%, 대상 최대 생명력의 6% 만큼 3회 피해
- (생명력 비례 피해는 시전자 공격력의 100% 제한)
6초월 효과
- 효과 추가 : 관통
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 51%, 대상 최대 생명력의 7%만큼 3회 피해', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100536-6-10053602';
UPDATE `hero_skills` SET `raw_excerpt` = '''종말의 영면'' 딜 차이가 크게 나지 않는데 3인기이기 때문에 결투장에서 취급은 박한 편이다.
[쿨타임] : 120
모든 적군
- 마법 공격력의 41%만큼 3회
-
스킬 강화 효과
- 피해량 상승 : 마법 공격력의 55%만큼 3회
6초월 효과
- 효과 추가 : 관통
- 효과 변경 : 수면이 최대 생명력의 30%이상 피해를 받을 시 해제되는 [
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100536-6-10053603';
UPDATE `hero_skills` SET `raw_excerpt` = '혜안
모든 아군
-
자신
-
- 자신의 생명력이 70% 이하가 되면
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 135% 만큼
스킬 강화 효과
- 효과 상승 : 마법 공격력 증가 25%
자신
- 효과 추가 : 마법 피해량 증가 35% [3턴 지속]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100536-6-10053604';
UPDATE `hero_skills` SET `raw_excerpt` = '준비된 병략
자신
-
- 자신이 적의 공격 3회에 적중당할 시, 시전자 방어력의 40%만큼 생명력 회복 및 시전자 방어력의 45%만큼
아군 후열(만능형)
-
적군 3명
- 아군이 적의 공격에 5회 적중당할 경우 아래 효과 부여
- 1,485만큼 1회
-
스킬 강화 효과
- 효과 상승: 방어력 증가 39%
- 효과 상승: 보호막 흡수량이 방어력의 55%
6초월 효과
아군 후열(만능형)
- 효과 추가: 자신이 적의 공격에 3회 적중당할 시, 시전자 방어력의 45%만큼
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101696-6-10169604';
UPDATE `hero_skills` SET `raw_excerpt` = '귀면무사
자신
-
- 사망 시 생명력 100%로
- 부활 시
- 자신이 적의 공격에 3회 적중 당할 시
- 자신의 스킬 2회 발동 시, 우위 1턴 증가, 우위 미보유 시 우위 1턴 (턴 증가 시, 버프의 본래 턴보다 초과 할 수 없음.)
모든 아군
-
적군 3명(후열 우선)
- [
-
- 물리 공격력의 55%, 대상 최대 생명력의 7%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
* 해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급
2초월 효과
- 대상 수 변경: 적군 4명
6초월 효과
- 효과 추가: 전투 시작 시 귀면 3중첩
- 효과 추가: 약점 공격 확률 증가 100% [상시]
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101876-awakened-sunrana_passive';
UPDATE `hero_skills` SET `raw_excerpt` = '미후분신술
자신
-
- 권능 발동 시 시전자 마법 공격력의 135%만큼
-
- 자신이 적의 공격에 적중 당할 시
모든 아군
- 자신의 스킬 1회 발동 시 시전자 마법 공격력의 35%만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 보호막 흡수량이 마법 공격력의 155%
- 회복량 상승 : 생명력 회복량이 마법 공격력의 55%
2초월 효과
모든 아군
- 회복 추가 : 자신의 생명력이 50% 이하가 되면 시전자 마법 공격력의 95%만큼 생명력 회복
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101476-6-10147604';
UPDATE `hero_skills` SET `raw_excerpt` = '초인적인 힘
자신
- 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 경우,
- 사망 시 생명력 80%로
-
모든 아군
-
모든 적군
- 자신의 기본 공격 2회 혹은 스킬 1회 발동마다
- 자신의 기본 공격 2회 혹은 스킬 1회 발동마다 물리 공격력의 45%만큼 1회 피해
스킬 강화 효과
- 효과 상승: 축복의 피격 제한 수치가 최대 생명력의 25%
- 효과 상승: 부활 시 생명력 100%
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101486-6-10148604';
UPDATE `hero_skills` SET `raw_excerpt` = '맹호의 무도
[쿨타임] : 98
방어력이 가장 높은 적군
-
- 마법 공격력의 305%만큼 1회 피해
아군(마법형)
-
스킬 강화 효과
아군(마법형)
- 효과 추가:
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101776-6-10177602';
UPDATE `hero_skills` SET `raw_excerpt` = '기본 공격 모션이 굉장히 빠르다. 곧바로 적에게 빠르게 다가가서 찌르는 모션이다. 하지만 치명타 셋팅을 하면 가려지는 장점.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100616-6-10061601';
UPDATE `hero_skills` SET `raw_excerpt` = '용의 분노', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100616-6-10061603';
UPDATE `hero_skills` SET `raw_excerpt` = '팔사의 저주
자신
- 사망 시
아군 (공격형, 만능형)
-
- 불굴 발동 시
- 불굴 발동 시
스킬 강화 효과
- 효과 상승 : 치명타 피해 증가 34%
2초월 효과
아군 (공격형, 만능형)
- 효과 추가 : 불굴 발동 시 시전자 물리 공격력의 65%만큼 생명력 회복
6초월 효과
모든 적군
- 효과 추가 : 자신의 스킬 1회 발동 시
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101386-6-10138604';
UPDATE `hero_skills` SET `raw_excerpt` = '히노카미 카구라 원무일섬
[쿨타임] : 104
모든 적군
-
-
- 대상이 보유하고 있는 디버프 1개당 각 공격마다 물리 공격력의 4%만큼 추가 피해 [최대 8개]
- 물리 공격력의 38%만큼 3회 피해
- 각 공격마다
자신
- 적군 사망 시 스킬
부가효과 상세내용
- 
- 
- 
- 
- 모든 피해 무효화 [피격 3회]
- 사망 시
불굴
상태로 부활 [피격 8회] (전투당 1회 발동)
- 불굴 발동 시
내비치는 세계
[상시]
- 불굴 발동 시
치명타 피해 증가
[3턴 지속]
아군(공격형)
- 
- 
- 
2초월 효과
- 효과 상승 : 적군 사망 시, 불굴 효과의 피격 횟수 2회 증가
6초월 효과
- 효과 변경 : 전투 시작 시 내비치는 세계 [상시]
부가효과 상세내용
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-tanjiro-각성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '벌레의 호흡 잠자리의 춤 복안 육각
[쿨타임] : 90
적군 1명(전열 우선)
-
- 마법 공격력의 98%만큼 6회
- 각 공격마다
부가효과 상세내용
- 
- 
- 
- 
- 자신이 적의 공격 2회 적중 당할 시,
독 축적
1중첩 [최대 6중첩]
- 자신이 적의 공격 2회 적중 당할 시, 시전자 마법 공격력의 35%만큼 생명력 회복
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 자신 부활 시
위장
[2턴 지속] (전투당 1회 발동)
모든 아군
- 아군이 스킬 2회 발동 시 시전자 마법 공격력의 30% 만큼 생명력 회복
모든 적군
- 
- 
- 자신 사망 시
극독
[100% 확률] [2턴 지속] [2회 부여] [해제 불가]
2초월 효과
- 효과 추가: 치명타 확률 증가 100% [상시]
6초월 효과
- 효과 추가:
- 효과 추가: 자신 부활 시
부가효과 상세내용
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-shinobu-각성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '물의 호흡 제10형 생생유전
[쿨타임] : 128
모든 아군
- 피해량의 31% 만큼 생명력 회복
모든 적군
- 물리 공격력의 105%, 방어력의 120%만큼 1회
아군(만능형)
-
2초월 효과
- 효과 추가: 약점 공격 확률 100% 추가 적용
부가효과 상세내용
- 
- 
- 
- 
- 
- 
- 
- 자신이 적의 공격 4회 적중 당할 시, 디버프 해제 1개 및 각성 게이지 증가 10
모든 적군
- 
6초월 효과
- 효과 추가: 자신의 모든 공격 1회 발동 시
부가효과 상세내용
- 
- 
- 
- 
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = 'kr-giyu-각성-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 방패
자신
- 모든 피해 면역 [2턴 지속]
- 도발 [2턴 지속]
아군 3명
- 지속 회복 [2턴 지속]
적군 후열
- 대상이 즉사를 보유하고 있지 않으면 즉사 [35% 확률] [3턴 지속]', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-awakened-skill1';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 일격
적군 3명
- 물리 공격력의 95%, 시전자 최대 생명력의 23%만큼 1회 피해
- 효과 저항 감소 [100% 확률] [3턴 지속]
- 즉사 [40% 확률] [3턴 지속]', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-awakened-skill2';
UPDATE `hero_skills` SET `raw_excerpt` = '지옥의 기사
모든 아군
- 즉사 효과 적용 확률 증가 [상시]
자신
- 시전자 최대 생명력의 45%만큼 보호막 [3턴 지속] (라운드당 1회 발동), 적 사망 시 각성 게이지 증가 10', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-awakened-passive';
UPDATE `hero_skills` SET `raw_excerpt` = '심연의 검풍
모든 적군
- 물리 공격력의 80%, 시전자 최대 생명력의 19%만큼 1회 피해, 즉사 [30% 확률] [3턴 지속], 버프 해제 2개 [100% 확률]', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100496-awakened-awakening';
UPDATE `hero_skills` SET `raw_excerpt` = '죽음의 경계
모든 아군
- 물리 피해량 증가 [상시]
자신
- 권능 (전투당 1회 발동)
- 권능 발동 시 모든 피해 무효화 [피격 4회]
- 모든 피해 무효화 [피격 3회]
스킬 강화 효과
- 효과 상승 : 물리 피해량 증가 20%
- 횟수 상승 : 모든 피해 무효화 횟수 4회
6초월 효과
자신
- 효과 추가 : 아군 사망 시 모든 피해 무효화 증가 (최대 6회) [피격 1회]
- 효과 추가 : 아군 사망 시 치명타 피해 증가 1중첩 [최대 8중첩]
부가효과 상세내용
- 물리 피해량 증가
주는 물리 피해량이 17% 증가합니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 치명타 피해 증가 (중첩)
치명타 피해가 16% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100586-6-10058604';
UPDATE `hero_skills` SET `raw_excerpt` = '복수의 갑옷
자신
- 공격력 비례 방어력 증가 [상시]
- 반격 [38% 확률] [상시]
반격 발동 시 적군 3명
- 물리 공격력의 40%만큼 1회 피해
- 화상 [35% 확률] [2턴 지속]
스킬 강화 효과
- 효과 상승 : 공격력 비례 방어력 최대 증가 수치 1375
- 반격 피해량 상승 : 물리 공격력의 50%
- 확률 상승 : 화상 확률 40%
2초월 효과
자신
- 효과 추가 : 행동 제어 면역 [3턴 지속]
6초월 효과
- 효과 변경 : 화상이 턴마다 공격력 120% 만큼 피해를 주는 [용염]으로 변경
부가효과 상세내용
- 공격력 비례 방어력 증가
자신의 공격력 수치 300마다 방어력이 125만큼 증가합니다. 최대 증가 수치 : 1125 (스킬 강화시 최대 1375)
- 반격
공격자에게 반격해 피해를 줍니다.
- 화상
매턴마다 시전자 공격력의 80% 피해를 입습니다.
- 용염
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100616-6-10061604';
UPDATE `hero_skills` SET `raw_excerpt` = '발키리의 저력
현재 생명력이 가장 낮은 아군 2명
- 자신이 적의 공격 3회 적중당할 시, 시전자 방어력의 30%만큼 생명력 회복
아군 후열 2명
- 대상이 만능형일 경우 아래 효과 부여
- 방호 [상시]
스킬 강화 효과
- 회복량 상승 : 생명력 회복량이 방어력의 40%
6초월 효과
- 대상 수 변경 : 현재 생명력이 가장 낮은 아군 3명
부가효과 상세내용
- 방호', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100666-6-10066604';
UPDATE `hero_skills` SET `raw_excerpt` = '마법 포착
자신
- 물리 공격력 증가 [상시]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [상시]
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 25%
6초월 효과
자신
- 효과 추가 : 모든 피해 면역 [2턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 19% 증가합니다.
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100676-6-10067604';
UPDATE `hero_skills` SET `raw_excerpt` = '사냥술
자신
- 적 1명 사망 시 사냥술 1중첩 [최대 4중첩]
스킬 강화 효과
- 효과 상승 : 물리 피해량 증가 13%
부가효과 상세내용
- 사냥술 (중첩)
주는 물리 피해량이 11% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100736-6-10073604';
UPDATE `hero_skills` SET `raw_excerpt` = '매의 눈
자신
- 치명타 피해 증가 [상시]
스킬 강화 효과
- 효과 상승 : 치명타 피해 증가 40%
부가효과 상세내용
- 치명타 피해 증가
치명타 피해가 31% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100746-6-10074604';
UPDATE `hero_skills` SET `raw_excerpt` = '별의 축제
자신
- 모든 피해 무효화 [피격 3회]
- 권능(전투당 1회 발동)
- 권능 발동 시 시전자 마법 공격력의 135% 만큼 보호막 [3턴 지속]
- 속공 비례 공격력 증가 [상시]
모든 아군
- 마법 피해량 증가 [상시]
스킬 강화 효과
- 효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320
- 효과 상승 : 마법 피해량 증가 20%
6초월 효과
자신
- 효과 상승 : 보호막 흡수량이 마법 공격력의 155%
- 효과 추가 : 행동 제어 면역 [3턴 지속]
부가효과 상세내용
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화 합니다.
- 권능
현재 생명력 이상의 피해를 입었을 때, 생명력 1로 1회 생존합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 속공 비례 공격력 증가
자신의 속공 수치 7마다 공격력이 120만큼 증가합니다. 최대 증가 수치: 1,080
- 마법 피해량 증가
주는 마법 피해량이 17% 증가합니다.
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101286-6-10128604';
UPDATE `hero_skills` SET `raw_excerpt` = '어둠의 주술
자신
- 모든 피해 면역 [2턴 지속]
모든 아군
- 자신의 모든 공격 2회 발동 시 시전자 마법 공격력의 32% 만큼 생명력 회복
스킬 강화 효과
- 턴 상승 : 모든 피해 면역 [3턴 지속]
2초월 효과
자신
- 효과 추가 : 효과 적용 확률 증가 [상시]
부가효과 상세내용
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.
- 효과 적용 확률 증가
효과 적용 확률이 22% 증가합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101556-6-10155604';
UPDATE `hero_skills` SET `raw_excerpt` = '쌍창의 달인
자신
- 모든 피해 면역 [2턴 지속]
- 사망 시 생명력 80%로 부활 (전투당 1회 발동)
아군(공격형)
- 치명타 피해 증가 [상시]
모든 아군
- 물리 피해량 증가 [3턴 지속]
- 효과 저항 증가 [3턴 지속]
모든 적군
- 받는 회복량 감소 [상시]
공격력이 가장 높은 적군
- 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 전뢰의 표식 [상시]
스킬 강화 효과
- 효과 상승: 부활 시 생명력 100%
- 효과 상승: 받는 회복량 감소 52%
6초월 효과
아군(공격형)
- 효과 추가: 자신 부활 시 모든 피해 무효화 [피격 2회] (전투당 1회 발동)
- 효과 추가: 자신 부활 시 디버프 해제 2개 (전투당 1회 발동)
- 효과 추가: 자신 부활 시 물리 피해량 증가 19% [3턴 지속] (전투당 1회 발동)
부가효과 상세내용
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.
- 부활
사망한 대상이 부활합니다.
- 치명타 피해 증가
치명타 피해가 31% 증가합니다.
- 물리 피해량 증가
주는 물리 피해량이 19% 증가합니다.
- 효과 저항 증가
효과 저항이 31% 증가합니다.
- 받는 회복량 감소
받는 회복량이 44% 감소합니다.
- 전뢰의 표식
칼 헤론이 스킬 사용 시 대상에게 추가 효과를 적용합니다. 전뢰의 표식 대상은 치명타 확률과 약점 공격 확률이 50% 감소합니다. 이 효과는 각 라운드에서 한 대상에게만 고정됩니다.
- 모든 피해 무효화
모든 피해를 일정 횟수만큼 무효화합니다.
- 디버프 해제
적용 순서대로 디버프를 해제합니다.', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101786-6-10178604';
UPDATE `hero_skills` SET `raw_excerpt` = '방어 준비
[쿨타임] : 96
모든 아군
-
-
스킬 강화 효과
- 효과 추가 : 링크 시 피해 감소율 20%
2초월 효과
- 턴 상승 : 링크 지속 3턴
6초월 효과
- 효과 추가 :
부가효과 상세내용
- 
- 
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '100566-6-10056603';
UPDATE `hero_skills` SET `raw_excerpt` = '해방 - 뱀 사냥
[쿨타임] : 80
모든 적군
- 물리 공격력의 57%만큼 2회 피해
-
스킬 강화 효과
- 확률 상승 : 석화 확률 55%
부가효과 상세내용
- ', `updated_at` = '2026-11-29T07:59:21Z' WHERE `id` = '101386-6-10138603';
INSERT OR IGNORE INTO `effect_candidates` (`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES ('namu_20261129_409365','unmapped_detail',NULL,'[표식 : 실타래]','대상: 턴제 버프 감소 1턴, 시전자 공격력의 20%만큼 추가 고정 피해 자신: 마법 공격력 15% 증가 1중첩 [최대 8중첩]','','[]','[]',1,0,'','pending','신규 영웅(이브/바엘/각성 파이) 부가효과 상세내용에서 자동 추출','2026-11-29T07:59:21Z');
UPDATE `effects` SET `detail_template` = '대상의 피해 면역 효과를 무시합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '관통' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '적을 도발해 대부분 적대적 공격에 대한 타겟이 됩니다. 진영 내 한명만 도발 혹은 집중 공격을 보유할 수 있습니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '도발' AND trim(`detail_template`) = '';
INSERT OR IGNORE INTO `effect_candidates` (`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES ('namu_20261129_896876','unmapped_detail',NULL,'마력 고치','마력 고치를 3개 보유할 시, 보유한 마력 고치를 모두 소모한 후 모든 피해 무효화 [피격 4회]와 모든 행동 제어 해제 효과를 획득합니다.','','[]','[]',1,0,'','pending','신규 영웅(이브/바엘/각성 파이) 부가효과 상세내용에서 자동 추출','2026-11-29T07:59:21Z');
UPDATE `effects` SET `detail_template` = '받는 마법 피해가 17% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '마법 취약' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '지속시간 동안 행동할 수 없으며, 막기 확률이 0%로 고정됩니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '마비' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '물리 공격력이 25% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '물리 공격력 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '받는 물리 피해가 20% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '물리 취약' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '대상의 방어력을 40% 무시합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '방어 무시' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '모든 피해가 대상의 방어력을 10% 무시합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '방어 무시 효율 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '방어력이 29% 감소합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '방어력 감소' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '적용 순서대로 버프를 해제합니다. 피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '버프 해제' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '보호막 수치만큼 피해를 흡수합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '보호막' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '사망한 대상이 부활합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '부활' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '지속하는 동안 생명력이 1로 고정되며, 만료 시 사망합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '불사' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '공격이 빗나갈 확률이 36% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '빗나감 확률 증가' AND trim(`detail_template`) = '';
INSERT OR IGNORE INTO `effect_candidates` (`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES ('namu_20261129_571871','unmapped_detail',NULL,'생명력 고정','생명력이 현재 수치에서 고정됩니다. 피해와 회복 효과를 받지 않습니다.','','[]','[]',1,0,'','pending','신규 영웅(이브/바엘/각성 파이) 부가효과 상세내용에서 자동 추출','2026-11-29T07:59:21Z');
UPDATE `effects` SET `detail_template` = '약점 공격 피해량이 26% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '약점 공격 피해량 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '적이 공격할 대상이 위장한 영웅 외에 없을 경우 위장 효과가 해제됩니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '위장' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '일정 생명력 비율 이하의 대상을 즉시 사망시킵니다. (현재 생명력이 시전자 공격력의 120%를 초과하는 대상에게는 효과가 없습니다.)', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '처형' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '한번에 입는 피해가 최대 생명력의 25%를 넘을 수 없습니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '축복' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '치명타 확률이 50% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '치명타 확률 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '턴제 버프의 턴을 감소 시킵니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '턴제 버프 감소' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '행동 제어에 대해 면역 상태가 됩니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '행동 제어 면역' AND trim(`detail_template`) = '';
INSERT OR IGNORE INTO `effect_candidates` (`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES ('namu_20261129_523425','unmapped_detail',NULL,'홍염','매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.','','[]','[]',1,0,'','pending','신규 영웅(이브/바엘/각성 파이) 부가효과 상세내용에서 자동 추출','2026-11-29T07:59:21Z');
UPDATE `effects` SET `detail_template` = '매턴마다 시전자 공격력의 80%의 피해를 입습니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '화상' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '효과 저항이 34% 감소합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '효과 저항 감소' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '효과 저항이 37% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '효과 저항 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '효과 적용 확률이 26% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '효과 적용 확률 증가' AND trim(`detail_template`) = '';
UPDATE `effects` SET `detail_template` = '효과 적중이 49% 증가합니다.', `is_missing_core` = 0, `updated_at` = '2026-11-29T07:59:21Z' WHERE `name` = '효과 적중 증가' AND trim(`detail_template`) = '';
