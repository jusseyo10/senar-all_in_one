-- 0070_seed_pve_advent: 강림원정대(구사황 태오·카일·연희·카르마 + 파괴신) 1·2라운드 적군 스펙·스킬 원문 (docs/PVE_ADVENT_SPEC.md, 2026-12-09)
-- 다시 실행해도 같은 결과가 되도록 advent 데이터만 지우고 다시 넣는다. micro_ops_json 은 엔진 구현 때 채움(지금은 '[]')
DELETE FROM `pve_enemy_skills` WHERE `enemy_id` IN (SELECT e.`id` FROM `pve_enemies` e JOIN `pve_rounds` r ON e.`round_id` = r.`id` JOIN `pve_contents` c ON r.`content_id` = c.`id` WHERE c.`mode_id` = 'advent');
DELETE FROM `pve_enemies` WHERE `round_id` IN (SELECT r.`id` FROM `pve_rounds` r JOIN `pve_contents` c ON r.`content_id` = c.`id` WHERE c.`mode_id` = 'advent');
DELETE FROM `pve_rounds` WHERE `content_id` IN (SELECT `id` FROM `pve_contents` WHERE `mode_id` = 'advent');
DELETE FROM `pve_contents` WHERE `mode_id` = 'advent';
DELETE FROM `pve_modes` WHERE `id` = 'advent';
INSERT INTO `pve_modes` (`id`,`name`,`rules_json`,`rules_text`,`notes`,`updated_at`) VALUES ('advent','강림원정대','{"ignoreFormationBonus": true, "teams": 2, "teamByRound": {"1": 1, "2": 2}, "noDuplicateHeroOrPetAcrossTeams": true, "gearDuplicateAllowed": true, "enemyFormationReadOnly": true, "turnLimit": 70, "turnLimitAcrossRounds": true, "endWhen": ["turnLimit", "currentTeamWiped", "lastRoundCleared"], "roundTransition": "carryTurnCountOnly", "roundTransitionNote": "누적 턴 수만 이어받고 쿨타임·버프/디버프·적군 상태·평타 큐는 전부 초기화. 2팀의 [상시]·전투 시작 시 효과 새로 발동", "berserk": false, "allEnemiesBoss": true, "enemyImmunities": ["cc", "execute"], "scoring": "damageDealt", "reductionStacking": "multiply", "enemyAi": "skillPriority"}','1. 진형·편성: 적군은 진형 버프를 받지 않음(슬롯 번호·전열/후열만 평타 순서·타겟팅에 사용). 2팀 고정 편성(1팀 → 1라운드, 2팀 → 2라운드), 1팀·2팀 사이 영웅·펫 중복 불가(장비는 중복 허용). 적군 편성은 읽기 전용.
2. 라운드·턴: 전체 라운드 통산 70턴, 현재 팀 전멸, 2라운드 적군 전멸 시 전투 종료. 1R 클리어 시 누적 턴 수만 이어받고 나머지(아군 쿨타임·버프/디버프·적군 상태·평타 큐)는 전부 초기화해 2팀 vs 2R 적군으로 새 전투. 2R 진입 시 2팀의 [상시]·전투 시작 시 효과가 새로 발동. 광폭화 없음.
3. 보스·면역·HP 하한·점수: 1·2R 메인 보스와 쫄(파괴석) 모두 보스 취급. 모든 적군 행동제어(CC) 면역·처형 면역. 구사황 4종 1·2R과 파괴신 1R은 HP 0이면 정상 사망, 가한 피해량이 점수. 파괴신 2R은 HP 10% 미만으로 내려가지 않고 들어간 피해량이 계속 누적되어 점수.
4. 적군 AI: 우선순위대로 사용 가능한 첫 스킬 사용(쫄은 평타만).
5. 감쇄 겹침(사용자 확정 2026-12-09): 피해 종류 감쇄(물리/마법)와 대상 수 감쇄가 둘 다 맞으면 곱한다 (예: 태오에게 물리 광역기 = 0.1 × 0.1 → 99% 감소).','','2026-12-09T00:00:00Z');
INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo','advent','파괴의 그림자 · 태오','태오',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_teo_r1','advent_teo',1,29,'["흑익만월참", "흑풍참"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r1_teo','advent_teo_r1','teo','태오','공격형',30,1,'front',1,1,'physical',4282,962,1000000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [2, 3, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r1_teo_basic','advent_teo_r1_teo','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r1_teo_skill1','advent_teo_r1_teo','skill1','흑풍참',15,2,'흑풍참
[쿨타임] : 15
모든 적군
- 물리 공격력의 130%만큼 1회 관통 피해','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r1_teo_skill2','advent_teo_r1_teo','skill2','흑익만월참',40,1,'흑익만월참
[쿨타임] : 40
모든 적군
- 물리 공격력의 65%만큼 2회 피해
- 대상의 턴제 버프 감소 2턴 [100% 확률]','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r1_teo_passive','advent_teo_r1_teo','passive','까마귀 눈동자',NULL,NULL,'까마귀 눈동자
자신
- 강림원정대 감쇄 [상시]
- 사망 시 불사 상태로 부활 [4턴 지속] (전투당 1회 발동)
- 불사 발동 시 물리 공격력 증가 [4턴 지속]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 2~5인 공격기에 받는 피해량 90% 감소합니다.
- 물리 공격력 증가
물리 공격력이 250% 증가합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_teo_r2','advent_teo',2,29,'["흑익만월참", "흑풍참"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r2_teo','advent_teo_r2','teo','태오','공격형',50,1,'front',1,1,'physical',4810,1061,5000000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [2, 3, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r2_teo_basic','advent_teo_r2_teo','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r2_teo_skill1','advent_teo_r2_teo','skill1','흑풍참',15,2,'흑풍참
[쿨타임] : 15
모든 적군
- 물리 공격력의 130%만큼 1회 관통 피해','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r2_teo_skill2','advent_teo_r2_teo','skill2','흑익만월참',40,1,'흑익만월참
[쿨타임] : 40
모든 적군
- 물리 공격력의 65%만큼 2회 피해
- 대상의 턴제 버프 감소 2턴 [100% 확률]','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_teo_r2_teo_passive','advent_teo_r2_teo','passive','까마귀 눈동자',NULL,NULL,'까마귀 눈동자
자신
- 강림원정대 감쇄 [상시]
- 치명타 확률 증가 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 2~5인 공격기에 받는 피해량 90% 감소합니다.
- 치명타 확률 증가
치명타 확률이 25% 증가합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle','advent','파괴의 그림자 · 카일','카일',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_kyle_r1','advent_kyle',1,29,'["철쇄폭압", "사슬의 무덤"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r1_kyle','advent_kyle_r1','kyle','카일','공격형',30,1,'front',1,1,'physical',3576,1047,1000000,29,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [2, 3, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r1_kyle_basic','advent_kyle_r1_kyle','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r1_kyle_skill1','advent_kyle_r1_kyle','skill1','철쇄폭압',20,1,'철쇄폭압
[쿨타임] : 20
적군 4명
- 물리 공격력의 50%만큼 3회 피해
자신
- 모든 디버프 해제
- 해제한 디버프 개수만큼 공격력 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 공격력 증가
물리 공격력이 10% 증가합니다.','[]','pending',2,'사용자 확정(2026-12-09): 해제한 디버프 1개당 공격력 증가 1중첩(3개 해제 = 3중첩). 이 버프는 해제불가, 최대 10중첩까지 계속 쌓임','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r1_kyle_skill2','advent_kyle_r1_kyle','skill2','사슬의 무덤',20,2,'사슬의 무덤
[쿨타임] : 20
모든 적군
- 물리 공격력의 40%만큼 3회 피해
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r1_kyle_passive','advent_kyle_r1_kyle','passive','소검쌍무',NULL,NULL,'소검쌍무
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 2~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_kyle_r2','advent_kyle',2,29,'["철쇄폭압", "사슬의 무덤"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r2_kyle','advent_kyle_r2','kyle','카일','공격형',50,1,'front',1,1,'physical',4203,1202,5000000,29,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [2, 3, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r2_kyle_basic','advent_kyle_r2_kyle','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 물리 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r2_kyle_skill1','advent_kyle_r2_kyle','skill1','철쇄폭압',20,1,'철쇄폭압
[쿨타임] : 20
적군 4명
- 물리 공격력의 50%만큼 3회 피해
자신
- 모든 디버프 해제
- 해제한 디버프 개수만큼 공격력 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 공격력 증가
물리 공격력이 20% 증가합니다.','[]','pending',2,'사용자 확정(2026-12-09): 해제한 디버프 1개당 공격력 증가 1중첩(3개 해제 = 3중첩). 이 버프는 해제불가, 최대 10중첩까지 계속 쌓임','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r2_kyle_skill2','advent_kyle_r2_kyle','skill2','사슬의 무덤',20,2,'사슬의 무덤
[쿨타임] : 20
모든 적군
- 물리 공격력의 40%만큼 3회 피해
- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_kyle_r2_kyle_passive','advent_kyle_r2_kyle','passive','소검쌍무',NULL,NULL,'소검쌍무
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 2~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee','advent','파괴의 그림자 · 연희','연희',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1','advent_yeonhee',1,87,'["파괴의 손짓", "종말의 영면"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_yeonhee','advent_yeonhee_r1','yeonhee','연희','마법형',30,1,'front',1,1,'magic',3382,1045,400000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_yeonhee_basic','advent_yeonhee_r1_yeonhee','basic','기본 공격',NULL,NULL,'기본 공격
적군 2명
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_yeonhee_skill1','advent_yeonhee_r1_yeonhee','skill1','파괴의 손짓',80,1,'파괴의 손짓
[쿨타임] : 80
적군 3명 (후열 우선)
- 마법 공격력의 43%, 대상 최대 생명력의 6%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
- 수면 [100% 확률] [2턴 지속]','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_yeonhee_skill2','advent_yeonhee_r1_yeonhee','skill2','종말의 영면',15,2,'종말의 영면
[쿨타임] : 15
모든 적군
- 마법 공격력의 41%만큼 3회 방어 무시 피해
부가효과 상세내용
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_yeonhee_passive','advent_yeonhee_r1_yeonhee','passive','혜안',NULL,NULL,'혜안
자신
- 강림원정대 감쇄 [상시]
- 치명타 피해 증가 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.
- 치명타 피해 증가
치명타 피해가 100% 증가합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_a','advent_yeonhee_r1','stone_a','연희의 파괴석','마법형',30,2,'back',0,1,'magic',3782,1045,300000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_a_basic','advent_yeonhee_r1_stone_a','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_a_passive','advent_yeonhee_r1_stone_a','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_b','advent_yeonhee_r1','stone_b','연희의 파괴석','마법형',30,3,'back',0,1,'magic',3782,1045,300000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_b_basic','advent_yeonhee_r1_stone_b','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r1_stone_b_passive','advent_yeonhee_r1_stone_b','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2','advent_yeonhee',2,87,'["파괴의 손짓", "종말의 영면"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_yeonhee','advent_yeonhee_r2','yeonhee','연희','마법형',50,1,'front',1,1,'magic',3921,1202,2000000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_yeonhee_basic','advent_yeonhee_r2_yeonhee','basic','기본 공격',NULL,NULL,'기본 공격
적군 2명
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_yeonhee_skill1','advent_yeonhee_r2_yeonhee','skill1','파괴의 손짓',80,1,'파괴의 손짓
[쿨타임] : 80
적군 3명 (후열 우선)
- 마법 공격력의 43%, 대상 최대 생명력의 6%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)
- 수면 [100% 확률] [2턴 지속]','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_yeonhee_skill2','advent_yeonhee_r2_yeonhee','skill2','종말의 영면',15,2,'종말의 영면
[쿨타임] : 15
모든 적군
- 마법 공격력의 41%만큼 3회 방어 무시 피해
부가효과 상세내용
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_yeonhee_passive','advent_yeonhee_r2_yeonhee','passive','혜안',NULL,NULL,'혜안
자신
- 강림원정대 감쇄 [상시]
- 치명타 피해 증가 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.
- 치명타 피해 증가
치명타 피해가 150% 증가합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_a','advent_yeonhee_r2','stone_a','연희의 파괴석','마법형',50,2,'back',0,1,'magic',4591,1202,1500000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_a_basic','advent_yeonhee_r2_stone_a','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_a_passive','advent_yeonhee_r2_stone_a','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_b','advent_yeonhee_r2','stone_b','연희의 파괴석','마법형',50,3,'back',0,1,'magic',4591,1202,1500000,29,0,150,100,0,'{}','{"physicalPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_b_basic','advent_yeonhee_r2_stone_b','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_yeonhee_r2_stone_b_passive','advent_yeonhee_r2_stone_b','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 물리 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma','advent','파괴의 그림자 · 카르마','카르마',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_karma_r1','advent_karma',1,57,'["절망의 폭풍", "과오의 화옥"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_karma','advent_karma_r1','karma','카르마','만능형',30,1,'front',1,1,'magic',3085,545,400000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_karma_basic','advent_karma_r1_karma','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_karma_skill1','advent_karma_r1_karma','skill1','과오의 화옥',20,2,'과오의 화옥
[쿨타임] : 20
모든 아군
- 인고 1중첩 [최대 8중첩]
적군 3명
- 마법 공격력의 25%, 방어력의 28%만큼 3회 방어 무시 피해
부가효과 상세내용
- 인고
방어력이 8% 증가합니다.
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',2,'인고 중첩은 절망의 폭풍에서 8개 소모 시 0으로 돌아감 (사용자 확정 2026-12-09)','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_karma_skill2','advent_karma_r1_karma','skill2','절망의 폭풍',15,1,'절망의 폭풍
[쿨타임] : 15
모든 아군
- 인고 1중첩 [최대 8중첩]
모든 적군
- 마법 공격력의 20%, 방어력의 23%만큼 3회 관통 피해
- 모든 아군의 [인고]를 8개 소모하여 각 공격마다 마법 공격력의 40%, 방어력의 46% 관통 추가 피해
부가효과 상세내용
- 인고
방어력이 8% 증가합니다.','[]','pending',3,'사용자 확정(2026-12-09): 모든 아군(적군 측)의 인고가 8중첩씩 다 쌓였을 때 그것을 소모(0중첩으로)하여 추가 피해. 추가 피해는 각 공격마다 = 3타 모두에 붙음','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_karma_passive','advent_karma_r1_karma','passive','타락한 신선',NULL,NULL,'타락한 신선
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_a','advent_karma_r1','stone_a','카르마의 파괴석','만능형',30,2,'back',0,1,'magic',3782,545,300000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_a_basic','advent_karma_r1_stone_a','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_a_passive','advent_karma_r1_stone_a','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_b','advent_karma_r1','stone_b','카르마의 파괴석','만능형',30,3,'back',0,1,'magic',3782,545,300000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_b_basic','advent_karma_r1_stone_b','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r1_stone_b_passive','advent_karma_r1_stone_b','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_karma_r2','advent_karma',2,57,'["절망의 폭풍", "과오의 화옥"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_karma','advent_karma_r2','karma','카르마','만능형',50,1,'front',1,1,'magic',3691,767,2000000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_karma_basic','advent_karma_r2_karma','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_karma_skill1','advent_karma_r2_karma','skill1','과오의 화옥',20,2,'과오의 화옥
[쿨타임] : 20
모든 아군
- 인고 1중첩 [최대 8중첩]
적군 3명
- 마법 공격력의 25%, 방어력의 28%만큼 3회 방어 무시 피해
부가효과 상세내용
- 인고
방어력이 13% 증가합니다.
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',2,'인고 중첩은 절망의 폭풍에서 8개 소모 시 0으로 돌아감 (사용자 확정 2026-12-09)','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_karma_skill2','advent_karma_r2_karma','skill2','절망의 폭풍',15,1,'절망의 폭풍
[쿨타임] : 15
모든 아군
- 인고 1중첩 [최대 8중첩]
모든 적군
- 마법 공격력의 20%, 방어력의 23%만큼 3회 관통 피해
- 모든 아군의 [인고]를 8개 소모하여 각 공격마다 마법 공격력의 40%, 방어력의 46% 관통 추가 피해
부가효과 상세내용
- 인고
방어력이 13% 증가합니다.','[]','pending',3,'사용자 확정(2026-12-09): 모든 아군(적군 측)의 인고가 8중첩씩 다 쌓였을 때 그것을 소모(0중첩으로)하여 추가 피해. 추가 피해는 각 공격마다 = 3타 모두에 붙음','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_karma_passive','advent_karma_r2_karma','passive','타락한 신선',NULL,NULL,'타락한 신선
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_a','advent_karma_r2','stone_a','카르마의 파괴석','만능형',50,2,'back',0,1,'magic',4591,767,1500000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_a_basic','advent_karma_r2_stone_a','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_a_passive','advent_karma_r2_stone_a','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_b','advent_karma_r2','stone_b','카르마의 파괴석','만능형',50,3,'back',0,1,'magic',4591,767,1500000,19,0,150,100,0,'{}','{"magicPct": 90, "targetCountPct": 90, "targetCounts": [1, 2, 4, 5]}','["cc", "execute"]',NULL,'',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_b_basic','advent_karma_r2_stone_b','basic','기본 공격',NULL,NULL,'기본 공격
단일 적군
- 마법 공격력의 100%만큼 1회 피해','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_karma_r2_stone_b_passive','advent_karma_r2_stone_b','passive','파괴의 조각',NULL,NULL,'파괴의 조각
자신
- 강림원정대 감쇄 [상시]
부가효과 상세내용
- 강림원정대 감쇄
받는 마법 피해량 90% 감소, 1~2인, 4~5인 공격기에 받는 피해량 90% 감소합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god','advent','멸망의 시작 · 파괴신','파괴신',5,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_god_r1','advent_god',1,100,'["파괴의 징벌", "파괴의 손길", "멸망의 빛"]','{"hpFloorRatio": null, "killable": true}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god','advent_god_r1','god','파괴신','만능형',30,1,'front',1,1,'physical',4066,1510,1000000,100,0,150,100,0,'{}','{"physicalPct": 90}','["cc", "execute"]',NULL,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god_basic','advent_god_r1_god','basic','기본 공격',NULL,NULL,'기본 공격
모든 적군
- 물리 공격력의 100%만큼 1회 피해
자신
- 물리 공격력 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 10% 증가합니다.','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god_skill1','advent_god_r1_god','skill1','파괴의 징벌',35,1,'파괴의 징벌
[쿨타임] : 35
모든 적군
- 물리 공격력의 57%만큼 3회 방어 무시 피해
부가효과 상세내용
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god_skill2','advent_god_r1_god','skill2','파괴의 손길',72,2,'파괴의 손길
[쿨타임] : 72
모든 적군
- 물리 공격력의 50%만큼 1회 피해
- 생명력 전환 50%','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god_skill3','advent_god_r1_god','skill3','멸망의 빛',60,3,'멸망의 빛
[쿨타임] : 60
적군 3명
- 물리 공격력의 300%만큼 1회 피해','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r1_god_passive','advent_god_r1_god','passive','파괴의 의지',NULL,NULL,'파괴의 의지
자신
- 물리 감쇄 [상시]
부가효과 상세내용
- 물리 감쇄
받는 물리 피해량이 90% 감소합니다.','[]','pending',5,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ('advent_god_r2','advent_god',2,100,'["파괴의 징벌", "파괴의 손길", "멸망의 빛"]','{"hpFloorRatio": 0.1, "killable": false}','','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god','advent_god_r2','god','파괴신','만능형',50,1,'front',1,1,'physical',4231,1733,5000000,100,0,150,100,0,'{}','{"magicPct": 90}','["cc", "execute"]',0.1,'',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god_basic','advent_god_r2_god','basic','기본 공격',NULL,NULL,'기본 공격
모든 적군
- 물리 공격력의 100%만큼 1회 피해
자신
- 물리 공격력 증가 1중첩 [최대 10중첩]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 10% 증가합니다.','[]','pending',1,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god_skill1','advent_god_r2_god','skill1','파괴의 징벌',35,1,'파괴의 징벌
[쿨타임] : 35
모든 적군
- 물리 공격력의 57%만큼 3회 방어 무시 피해
부가효과 상세내용
- 방어 무시
대상 방어력의 40%를 무시합니다.','[]','pending',2,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god_skill2','advent_god_r2_god','skill2','파괴의 손길',72,2,'파괴의 손길
[쿨타임] : 72
모든 적군
- 물리 공격력의 50%만큼 1회 피해
- 생명력 전환 30%','[]','pending',3,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god_skill3','advent_god_r2_god','skill3','멸망의 빛',60,3,'멸망의 빛
[쿨타임] : 60
적군 3명
- 물리 공격력의 300%만큼 1회 피해','[]','pending',4,'','2026-12-09T00:00:00Z');
INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES ('advent_god_r2_god_passive','advent_god_r2_god','passive','파괴의 의지',NULL,NULL,'파괴의 의지
자신
- 마법 감쇄 [상시]
부가효과 상세내용
- 마법 감쇄
받는 마법 피해량이 90% 감소합니다.','[]','pending',5,'','2026-12-09T00:00:00Z');
