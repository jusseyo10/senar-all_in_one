-- 헤브니아 패시브·각성기 원문·op 를 인게임 캡처 기준으로 바로잡음 (사용자 확인 2026-12-06)
-- 나무위키 원문 오류: 패시브 기본 물공 19%·강화 25% (각성 형태 원문은 25%·31% 로 잘못), 강화 '효과 상승' 은 자신과 공격력이 가장 높은 아군 2명 모두
-- 각성기 유성 폭발: 강화 '효과 상승 : 물리 공격력 증가 23%'·'효과 추가 : 치명타 피해 증가 34% [5턴]' 모두 자신 + 아군 2명
-- raw_excerpt·micro_ops_json 이 지금과 같을 때만 바꿈
UPDATE hero_skills SET raw_excerpt = '마법 포착
자신
- 물리 공격력 증가 [상시]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [상시]
모든 아군
- 자신의 모든 공격 2회 발동 시 시전자 물리 공격력의 35% 만큼 생명력 회복
스킬 강화 효과
자신, 공격력이 가장 높은 아군 2명(자신 제외)
- 효과 상승 : 물리 공격력 증가 25%
6초월 효과
자신
- 효과 추가: 모든 피해 면역 [2턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 19% 증가합니다.
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.' WHERE id = '100676-awakened-passive' AND raw_excerpt = '마법 포착
자신
- 물리 공격력 증가 [상시]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [상시]
모든 아군
- 자신의 모든 공격 2회 발동 시 시전자 물리 공격력의 35% 만큼 생명력 회복
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 31%
6초월 효과
자신
- 효과 추가: 모든 피해 면역 [2턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 25% 증가합니다.
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.';
UPDATE hero_skills SET micro_ops_json = '[{"id":"100676-awakened-passive_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}}},{"id":"100676-awakened-passive_v3_op_2","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}}},{"id":"100676-awakened-passive_v3_op_3","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"heal","transcendenceTag":"base","name":"-회복","target":"모든 아군","chancePct":100,"condition":"","coeffOrValue":"자신의 모든 공격 2회 발동 시 시전자 물리 공격력의 35% 만큼 생명력 회복","targetSide":"ally","targetSelector":"all","targetCount":5,"triggerType":"on_attack_count","triggerCount":2,"payload":{"effectName":"회복","basis":"phys_atk","value":35,"valueUnit":"%"}},{"id":"100676-awakened-passive_v3_op_4","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"survival","transcendenceTag":"t6_add","name":"-피해 면역","target":"자신","chancePct":100,"condition":"전투 시작 시","coeffOrValue":"모든 피해 면역 [2턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"on_battle_start","payload":{"effectName":"피해 면역","durationType":"turn","durationValue":2}}]' WHERE id = '100676-awakened-passive' AND micro_ops_json = '[{"id":"100676-awakened-passive_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":31,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"}}},{"id":"100676-awakened-passive_v3_op_2","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"}},{"id":"100676-awakened-passive_v3_op_3","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"heal","transcendenceTag":"base","name":"-회복","target":"모든 아군","chancePct":100,"condition":"","coeffOrValue":"자신의 모든 공격 2회 발동 시 시전자 물리 공격력의 35% 만큼 생명력 회복","targetSide":"ally","targetSelector":"all","targetCount":5,"triggerType":"on_attack_count","triggerCount":2,"payload":{"effectName":"회복","basis":"phys_atk","value":35,"valueUnit":"%"}},{"id":"100676-awakened-passive_v3_op_4","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"survival","transcendenceTag":"t6_add","name":"-피해 면역","target":"자신","chancePct":100,"condition":"전투 시작 시","coeffOrValue":"모든 피해 면역 [2턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"on_battle_start","payload":{"effectName":"피해 면역","durationType":"turn","durationValue":2}}]';
UPDATE hero_skills SET raw_excerpt = '마법 포착
자신
- 물리 공격력 증가 [상시]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [상시]
스킬 강화 효과
자신, 공격력이 가장 높은 아군 2명(자신 제외)
- 효과 상승 : 물리 공격력 증가 25%
6초월 효과
자신
- 효과 추가 : 모든 피해 면역 [2턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 19% 증가합니다.
- 모든 피해 면역
모든 피해에 대해 면역 상태가 됩니다.' WHERE id = '100676-6-passive' AND raw_excerpt = '마법 포착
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
모든 피해에 대해 면역 상태가 됩니다.';
UPDATE hero_skills SET micro_ops_json = '[{"id":"100676-6-passive_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}}},{"id":"100676-6-passive_v3_op_2","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}}},{"id":"100676-6-passive_v3_op_3","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"survival","transcendenceTag":"t6_add","name":"-피해 면역","target":"자신","chancePct":100,"condition":"전투 시작 시","coeffOrValue":"모든 피해 면역 [2턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"on_battle_start","payload":{"effectName":"피해 면역","durationType":"turn","durationValue":2}}]' WHERE id = '100676-6-passive' AND micro_ops_json = '[{"id":"100676-6-passive_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":25,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}}},{"id":"100676-6-passive_v3_op_2","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"상시","coeffOrValue":"물리 공격력 증가 [상시]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"always","payload":{"effectName":"물리 공격력 증가","durationType":"always","value":19,"valueUnit":"%"}},{"id":"100676-6-passive_v3_op_3","macroGroupId":"macro_1","queueType":"Enqueue","opKind":"survival","transcendenceTag":"t6_add","name":"-피해 면역","target":"자신","chancePct":100,"condition":"전투 시작 시","coeffOrValue":"모든 피해 면역 [2턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"on_battle_start","payload":{"effectName":"피해 면역","durationType":"turn","durationValue":2}}]';
UPDATE hero_skills SET raw_excerpt = '유성 폭발
[각성 게이지] : 120
자신
- 물리 공격력 증가 [5턴 지속]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [5턴 지속]
단일 적군
- 물리 공격력의 350%만큼 1회 피해
스킬 강화 효과
자신, 공격력이 가장 높은 아군 2명(자신 제외)
- 효과 상승 : 물리 공격력 증가 23%
- 효과 추가 : 치명타 피해 증가 34% [5턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 19% 증가합니다.' WHERE id = '100676-awakened-awakening' AND raw_excerpt = '유성 폭발
[각성 게이지] : 120
자신
- 물리 공격력 증가 [5턴 지속]
공격력이 가장 높은 아군 2명(자신 제외)
- 물리 공격력 증가 [5턴 지속]
단일 적군
- 물리 공격력의 350%만큼 1회 피해
스킬 강화 효과
- 효과 상승 : 물리 공격력 증가 23%
자신, 공격력이 가장 높은 아군 2명(자신 제외)
- 효과 추가 : 치명타 피해 증가 34% [5턴 지속]
부가효과 상세내용
- 물리 공격력 증가
물리 공격력이 19% 증가합니다.';
UPDATE hero_skills SET micro_ops_json = '[{"id":"100676-awakened-awakening_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력 증가 [5턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"immediate","payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":23,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":19,"valueUnit":"%"}}},{"id":"100676-awakened-awakening_v3_op_2","macroGroupId":"macro_2","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력 증가 [5턴 지속]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"immediate","payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":23,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":19,"valueUnit":"%"}}},{"id":"100676-awakened-awakening_v3_op_3","macroGroupId":"macro_1","queueType":"Pre","opKind":"damage","transcendenceTag":"base","name":"-피해","target":"단일 적군","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력의 350%만큼 1회 피해","targetSide":"enemy","targetSelector":"single","targetCount":1,"triggerType":"immediate","payload":{"damageKind":"physical","scalings":[{"basis":"phys_atk","coeffPct":350}],"hits":1}},{"id":"100676-awakened-awakening_v3_op_4_self","macroGroupId":"macro_3","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"upgrade","name":"-치명타 피해 증가","target":"자신","chancePct":100,"condition":"즉시","coeffOrValue":"치명타 피해 증가 34% [5턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"targetFilter":null,"triggerType":"immediate","payload":{"effectName":"치명타 피해 증가","durationType":"turn","durationValue":5,"value":34,"valueUnit":"%"}},{"id":"100676-awakened-awakening_v3_op_4","macroGroupId":"macro_3","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"upgrade","name":"-치명타 피해 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"즉시","coeffOrValue":"치명타 피해 증가 34% [5턴 지속]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"immediate","payload":{"effectName":"치명타 피해 증가","durationType":"turn","durationValue":5,"value":34,"valueUnit":"%"}}]' WHERE id = '100676-awakened-awakening' AND micro_ops_json = '[{"id":"100676-awakened-awakening_v3_op_1","macroGroupId":"macro_1","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"자신","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력 증가 [5턴 지속]","targetSide":"self","targetSelector":"self","targetCount":1,"triggerType":"immediate","payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":23,"valueUnit":"%"},"upgradeBase":{"name":"-물리 공격력 증가","target":"자신","targetSide":"self","targetSelector":"self","targetCount":1,"chancePct":100,"payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":19,"valueUnit":"%"}}},{"id":"100676-awakened-awakening_v3_op_2","macroGroupId":"macro_2","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"base","name":"-물리 공격력 증가","target":"공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력 증가 [5턴 지속]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"immediate","payload":{"effectName":"물리 공격력 증가","durationType":"turn","durationValue":5,"value":19,"valueUnit":"%"}},{"id":"100676-awakened-awakening_v3_op_3","macroGroupId":"macro_1","queueType":"Pre","opKind":"damage","transcendenceTag":"base","name":"-피해","target":"단일 적군","chancePct":100,"condition":"즉시","coeffOrValue":"물리 공격력의 350%만큼 1회 피해","targetSide":"enemy","targetSelector":"single","targetCount":1,"triggerType":"immediate","payload":{"damageKind":"physical","scalings":[{"basis":"phys_atk","coeffPct":350}],"hits":1}},{"id":"100676-awakened-awakening_v3_op_4","macroGroupId":"macro_3","queueType":"Pre","opKind":"stat_mod","transcendenceTag":"upgrade","name":"-치명타 피해 증가","target":"자신, 공격력이 가장 높은 아군 2명(자신 제외)","chancePct":100,"condition":"즉시","coeffOrValue":"치명타 피해 증가 34% [5턴 지속]","targetSide":"ally","targetSelector":"highest_atk","targetCount":2,"targetFilter":"자신 제외","triggerType":"immediate","payload":{"effectName":"치명타 피해 증가","durationType":"turn","durationValue":5,"value":34,"valueUnit":"%"}}]';
