-- 0008_effects_parameterize_details: Replace hardcoded hero numbers in effects.detail_template with {{ }} placeholders
UPDATE `effects` SET `detail_template`='받는 피해량이 {{percentage_1}}% 감소합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_df9703dc6c58a86e';
UPDATE `effects` SET `detail_template`='효과 저항이 {{percentage_1}}% 증가합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_ccaed61c6395c3e8';
UPDATE `effects` SET `detail_template`='주는 마법 피해량이 {{percentage_1}}% 증가합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_6a23b2c6f3650e18';
UPDATE `effects` SET `detail_template`='받는 물리 피해량이 {{percentage_1}}% 감소합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_2c67b86df59e8ae1';
UPDATE `effects` SET `detail_template`='지속시간 동안 행동할 수 없으며, 적의 공격에 적중 당할 시 시전자 공격력의 {{percentage_1}}% 추가 피해를 입습니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_40ff541fe00d48d5';
UPDATE `effects` SET `detail_template`='지속시간 동안 행동할 수 없으며, 피격 시 빙결 상태가 해제됩니다. 빙결 상태 해제 시 대상 최대 생명력의 {{percentage_1}}%만큼 방어 무시 피해를 입습니다. (대상의 방어력을 {{percentage_2}}%(고정) 무시하며, 피해량은 시전자 공격력의 {{percentage_3}}%를 넘을 수 없습니다.)', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_ebd482c252f11b86';
UPDATE `effects` SET `detail_template`='지속시간 동안 행동할 수 없으며, 해제 시 시전자 공격력의 {{percentage_1}}% 피해를 입습니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_cddf82b5f6a552e2';
UPDATE `effects` SET `detail_template`='지속 시간 동안 행동할 수 없으며, 효과 저항이 {{percentage_1}}%로 고정됩니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_6c82c24828d23371';
UPDATE `effects` SET `detail_template`='매 턴마다 시전자 공격력의 {{percentage_1}}% 피해를 입습니다. 화상 효과로 간주됩니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='eff_new_ef0eecd211ce';
UPDATE `effects` SET `detail_template`='매 턴마다 대상 현재 생명력에 {{percentage_1}}%의 피해를 입으며, 마지막 턴에는 즉시 사망합니다. 즉사 2회 중첩 시 즉시 사망합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_b85af0ca37a54e10';
UPDATE `effects` SET `detail_template`='매 턴마다 시전자 공격력의 {{percentage_1}}% 관통 피해를 입습니다. 대상에게 적용 중인 출혈 개수에 따라 피해량이 증가하며, 최대5개까지 증가합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_71d859d83cef2666';
UPDATE `effects` SET `detail_template`='매턴마다 시전자 공격력의 {{percentage_1}}%의 피해를 입습니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_447e879f7338c52c';
UPDATE `effects` SET `detail_template`='매 턴마다 대상 최대 생명력의 {{percentage_1}}% 피해를 입습니다. (피해량은 시전자 공격력의 {{percentage_2}}%를 넘을 수 없습니다.)', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_78e2cb418c997631';
UPDATE `effects` SET `detail_template`='대상의 방어력을 {{percentage_1}}% 무시합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='ignore_defense';
UPDATE `effects` SET `detail_template`='일정 생명력 비율 이하의 대상을 즉시 사망시킵니다. (현재 생명력이 시전자 공격력의 {{percentage_1}}%를 초과하는 대상에게는 효과가 없습니다.)', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='effect_b56209922de0f51e';
UPDATE `effects` SET `detail_template`='대상: 턴제 버프 감소 {{duration_turns_1}}턴, 시전자 공격력의 {{percentage_1}}%만큼 추가 고정 피해 자신: 마법 공격력 {{percentage_2}}% 증가 {{stack_count_1}}중첩 [최대 {{stack_count_2}}중첩]', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='eff_uniq_d619c4b3f51b';
UPDATE `effects` SET `detail_template`='마력 고치를 3개 보유할 시, 보유한 마력 고치를 모두 소모한 후 모든 피해 무효화 [피격 {{hit_count_1}}회]와 모든 행동 제어 해제 효과를 획득합니다.', `updated_at`='2026-11-29T08:35:08Z' WHERE `id`='eff_uniq_6ec91dea4420';
