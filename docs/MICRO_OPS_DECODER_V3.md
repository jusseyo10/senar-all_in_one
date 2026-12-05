# Micro-Op 분해기 v3 (구성요소 기반) 비교 보고서

2026-12-05. 새 분해기: app/lib/simulator/componentOpsDecoder.ts. DB 와 전투에는 아직 반영하지 않음.

## 요약

- 비교한 스킬 589개 (직접 나눈 op 가 있는 37개는 건드리지 않아 제외)
- 지금 DB op 와 같음 **200개**, 다름 **389개**
- 다른 점 종류: 새로 생김 448, 사라짐 288, 발동 244, 수치 213, 대상 121, 종류 85, 확률 12
  - 새로 생김: 예전 분해기가 빠뜨린 op (패시브 피해 줄, 조건부 추가 피해, 한 줄의 두 번째 효과 등)
  - 사라짐: 예전 분해기가 잘못 만든 op (디버프 해제를 버프 해제로 같이 만든 것, 조건 글을 효과로 만든 것 등) 또는 이름이 바뀐 op
  - 발동: 글로만 있던 조건(condition)이 엔진 트리거로 바뀐 것이 대부분

## 새 분해기가 고친 것

- 머리 줄 조건을 아래 효과 모두에 붙임 (라드그리드: 아군 5회 피격 → 1,485 관통 고정 피해 + 화상 35%)
- 한 줄의 여러 효과를 나눔 (회복 및 보호막), 수치 기준을 지킴 (방어력의 N%)
- 대상 줄 모든 꼴(아군 후열(만능형), 공격력이 가장 높은 아군 2명(자신 제외) 등)과 필터
- 스킬 강화 = 값 덮기(항상 적용), 2·6초월 = 단계별 값(variant) 또는 그 초월부터 붙는 op
- 치명타·약점 100% 추가 적용은 피해 op 칸으로, 연속 발동·[스킬] 발동은 callSkill op 로

## 아직 남은 것

- 엔진에 없는 트리거 98줄: on_authority 21, on_dispel 14, on_revive 12, on_enemy_death 12, ally_skill_count 11, on_self_cc 9, on_indomitable 7, on_ally_death 6, on_immortal 3, ally_hit_received_count 2, on_any_death 1
- 엔진에 칸이 없는 속성 26줄 (HP 비례 피해량 증가 등)
- 강화·초월 줄을 못 붙임 42줄, 효과 이름 못 찾음 18줄, 수치 못 찾음 24줄, 조건 못 읽음 1줄 → 직접 나눌 목록

### 강화·초월 줄을 못 붙임

- 겔리두스 passive: 효과 상승 : 방어력 비례 막기 확률 최대 증가 수치 33%
- 밀리아 basic: 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
- 밀리아 skill1: 효과 상승 : 수정 공명이 감소시키는 피격 횟수 5회로 증가
- 밀리아 skill1: 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
- 밀리아 passive: 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
- 델론즈 passive: 효과 상승: 아군 사망 시 각성 게이지 증가 15
- 루디 awakening: 효과 상승 : 각성 게이지 감소 20
- 바엘 passive: 효과 상승: 적군 4명 사망 시, [검은 밤의 탄식] 라운드당 발동 최대 횟수 2회
- 성진우 passive: 효과 상승: [레벨업] 최대 40레벨 증가
- 스쿨드 passive: 효과 상승 : 운명의 실 소모 시, 모든 피해 무효화 [피격 4회]
- 스파이크 passive: 효과 상승 : 최대 생명력 비례 공격력 최대 증가 수치 1,320
- 실베스타 skill2: 피해량 상승 : 마법 공격력의 75%, 대상 최대 생명력의 9%
- 아리스 passive: 효과 상승 : 지룡의 격노
- 이브 awakening: 피해량 추가: 대상이 [물리 취약] 보유 시 대상의 현재 생명력에 비례해 최대 100%만큼 피해량 증가
- 제이브 passive: 효과 상승 : 공격력 비례 방어력 최대 증가 수치 1375
- 쥬다스 basic: 자신: 감쇄 [피격 3회] 받는 피해 8% 감소
- 카마도 탄지로 passive: 효과 상승 : 적군 사망 시, 불굴 효과의 피격 횟수 2회 증가
- 카마도 탄지로 passive: 효과 변경 : 전투 시작 시 내비치는 세계 [상시]
- 코쵸우 시노부 awakening: 피해량 추가: 대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가
- 콜트 passive: 효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320
- 키리엘 passive: 효과 상승 : 속공 비례 공격력 최대 증가 수치 1,320
- 루리 skill2: 피해량 상승 : 약점 공격 발생 시 마법 공격력 155%
- 백룡 skill1: 효과 상승: 방어 무시 효율 증가 65%
- 백룡 skill2: 효과 상승: 방어 무시 효율 증가 65%
- 비담 skill2: 피해량 상승 : 출혈 폭발 위력 150%
- 세인 skill1: 피해량 추가 : 대상이 보유하고 있는 디버프 1개당 50%만큼 피해량 증가 [최대 4개]
- 세인 passive: 피해량 추가 : 대상이 보유하고 있는 디버프 1개당 20%만큼 피해량 증가 [최대 4개]
- 에스파다 passive: 효과 상승 : 마법 피해량 증가 효과 10%
- 차해인 skill2: 효과 상승: 해당 스킬의 직접 피해로 적군 처치 시 [검무] 쿨타임 초기화
- 타카 skill1: 효과 상승 : 치명타 피해 46% 추가 적용
- 리 awakening: 효과 상승: 혼란 타격 횟수 증가 4회
- 메이 skill2: 효과 상승 : 출혈 적용 횟수 2회
- 메이 skill2: 효과 상승 : 화상 적용 횟수 2회
- 메이 skill2: 효과 상승 : 중독 적용 횟수 2회
- 소이 skill2: 피해량 추가 : 피해 대상이 1명 줄어들 때마다 대상에게 피해량이 15% 증가
- 스니퍼 passive: 효과 상승 : 물리 피해량 증가 13%
- 쥬피 skill1: 피해량 상승 : 물리 공격력의 440%
- 쥬피 skill1: 턴 상승 : 저격 자세 지속 12턴
- 호킨 skill2: 효과 상승 : 물리 피해 면역 지속 3턴

### 효과 이름 못 찾음

- 밀리아 passive: 신체 강화 - 수정룡 [상시]
- 델론즈 awakening: 변신 [상시]
- 루디 basic: 방어자세 1중첩 [최대 4중첩]
- 루디 skill1: 방어자세 2중첩 [최대 4중첩]
- 루디 skill2: 방어자세 2중첩 [최대 4중첩]
- 성진우 passive: 역경을 이겨낸 자 [상시]
- 성진우 passive: 자신의 기본 공격 2회 발동 시 1레벨 증가 [최대 30레벨 증가]
- 성진우 passive: 자신의 스킬 1회 발동 시 1레벨 증가 [최대 30레벨 증가]
- 성진우 passive: 적군 사망 시 2레벨 증가 [최대 30레벨 증가]
- 성진우 passive: 자신 부활 시 10레벨 증가 [최대 40레벨 증가]
- 아일린 skill2: 구성요소 없음
- 연희 skill1: (생명력 비례 피해는 시전자 공격력의 100% 제한)
- 쥬다스 passive: 아군 사망 시 스킬 쿨타임 17초 감소
- 칼 헤론 passive: 전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시, 전뢰의 표식 [상시]
- 관우 skill2: 아군에게 해제 가능한 디버프가 있어야 사용 가능
- 벨리카 passive: 탑의 관용 [상시]
- 유이 passive: 자신
- 쥬피 skill1: 저격 자세 [6턴 지속]

### 수치 못 찾음

- 델론즈 passive: 치명타 피해 증가: 아군 사망 시 치명타 피해 증가 1중첩 [최대 8중첩]
- 델론즈 awakening: 치명타 피해 증가: 치명타 피해 증가 3중첩 [최대 8중첩]
- 동영 passive: 받는 회복량 감소: 아군의 스킬 2회 발동 시 받는 회복량 감소 [100% 확률] 1중첩 [최대 3중첩]
- 레긴레이프 basic: 마법 취약: 마법 취약 [100% 확률] 1중첩 [최대 4중첩] (마법형 5명 이상 편성 시)
- 레긴레이프 skill1: 마법 취약: 마법 취약 [100% 확률] 2중첩 [최대 4중첩] (마법형 5명 이상 편성 시)
- 레긴레이프 skill2: 마법 취약: 마법 취약 [100% 확률] 2중첩 [최대 4중첩] (마법형 5명 이상 편성 시)
- 레이첼 skill1: 모든 공격력 감소: 모든 공격력 감소 [100% 확률] [5턴 지속]
- 레이첼 skill1: 모든 피해량 감소: 피해량 감소 [100% 확률] [5턴 지속]
- 실베스타 passive: 마법 공격력 증가: 디버프 해제 시, 마법 공격력 증가 1중첩[최대 4중첩]
- 아일린 skill2: 방어력 감소: 각 공격마다 방어력 감소 [100% 확률] 1중첩 [최대 4중첩]
- 아일린 passive: 효과 적용 확률 증가: 감전 효과 적용 확률 증가 [상시]
- 쥬다스 skill2: 회복 불가: 회복 불가 [100% 확률] [3턴]
- 쥬다스 skill2: 회복 불가: 생명력 전환 18% 회복 불가 [100% 확률] [3턴 지속]
- 쥬다스 passive: 물리 공격력 증가: 자신의 공격 2회 발동 시 물리 공격력 증가 1중첩 [최대 15중첩]
- 쥬다스 passive: 물리 공격력 증가: 자신의 모든 공격 2회 발동 시 물리 공격력 증가 1중첩 [최대 15중첩] [전투 시작 시 자신을 제외한 아군 만능형 영웅 숫자만큼 추가 중첩]
- 쥬다스 passive: 물리 공격력 증가: 권능 발동 시 물리 공격력 증가 1중첩 [최대 15중첩] [전투 시작 시 자신을 제외한 아군 만능형 영웅 숫자만큼 추가 중첩]
- 클레미스 skill1: 효과 저항 증가: 효과 저항 증가 [3턴 지속]
- 키리엘 skill1: 모든 피해량 증가: 해제한 디버프 개수만큼 피해량 증가 1중첩 [최대 4중첩]
- 프레이야 skill1: 방어력 감소: 해제한 버프 개수만큼 방어력 감소 [100% 확률] 1중첩 [최대 4중첩]
- 하연 passive: 회복 불가: 권능 발동 시 회복 불가 [2턴 지속]

### 조건 못 읽음

- 스니퍼 skill2: 스니퍼 공격력의 1,000% 제한

## 스킬별 다른 점

### 겔리두스 6성 basic · 기본 공격
- [확률] 빙극: 50 → 45
- [새로 생김] 빙극 [단일 적군] on_hit 
- [새로 생김] 빙극 [단일 적군] on_hit 
- [새로 생김] 빙극 [단일 적군] on_hit 
- [새로 생김] 빙극 [단일 적군] on_hit 

### 겔리두스 6성 passive · 얼음 여왕의 가호
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 165
- [종류] 감쇄: custom → stat_mod
- [새로 생김] 방어력비례막기확률증가 [자신] always 3
- [종류] 효과적용확률감소: custom → stat_mod
- [수치] damage: - → atk60+def65x1
- [사라짐] 막기확률증가 [자신] always 

### 로지 6성 basic · 기본 공격
- [발동] 효과저항감소: on_hit → immediate

### 로지 6성 skill1 · 달빛의 심판
- [수치] damage: atk37+caster_max_hp10x2 → atk30+caster_max_hp7x2
- [확률] 즉사: 35 → 25

### 로지 6성 skill2 · 성령의 기도
- [발동] 부활: on_death → immediate
- [대상] 부활: ally/dead_ally/2 → ally/n_random/2
- [발동] 턴제버프감소: on_hit → immediate
- [대상] 턴제버프감소: ally/n_random/2 → enemy/all/5
- [새로 생김] 부활 [아군 2명] immediate 
- [새로 생김] 권능 [아군 2명] immediate 
- [사라짐] 권능부여 [부활 시킨 아군들] immediate 

### 로지 6성 passive · 망자의 축복
- [새로 생김] 최대생명력비례방어력증가 [자신] always 
- [발동] 피해면역: condition(글) → on_battle_start
- [대상] 효과적용확률증가: ally/single/1 → ally/all/5
- [사라짐] 방어력증가 [자신] always 

### 밀리아 6성 basic · 기본 공격
- [종류] 수정결정: stat_mod → custom
- [발동] 수정결정: condition(글) → on_hit
- [수치] 수정결정: 6 → 100

### 밀리아 6성 skill1 · 수정룡의 거울
- [종류] 수정결정: stat_mod → custom
- [발동] 수정결정: condition(글) → on_hit
- [수치] 수정결정: 6 → 100
- [종류] 수정공명: stat_mod → custom

### 밀리아 6성 skill2 · 수정의 숨결
- [새로 생김] 빗나감확률증가 [모든 적군] on_hit 48
- [종류] 수정결정: stat_mod → custom
- [발동] 수정결정: condition(글) → on_hit
- [수치] 수정결정: 4 → 100

### 밀리아 6성 passive · 광채의 수정비늘
- [새로 생김] 신체강화-수정룡 [자신] always 
- [발동] 행동제어면역: condition(글) → on_battle_start
- [새로 생김] 생명력고정 [자신] on_battle_start 
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [새로 생김] 받는보호막량증가 [모든 아군] always 22
- [발동] 보호막: condition(글) → on_attack_count/1
- [수치] 보호막: - → 45
- [대상] 마법취약: ally/all/5 → enemy/all/5
- [수치] 마법취약: - → 20
- [새로 생김] damage [반격 발동 시 적군 2명] on_battle_start atk30+def35x1
- [새로 생김] 수정결정 [반격 발동 시 적군 2명] on_battle_start 100
- [사라짐] 시전자방어력의45%만큼보호막 [모든 아군] on_attack_count/1 45
- [사라짐] 마법취약 [모든 적군] always 
- [사라짐] 반격 확률 증가 [자신] always 

### 쥬리 6성 skill1 · 천상의 심판
- [수치] 방어력감소: 20 → 29
- [사라짐] 방어력감소 [모든 적군] on_hit 20

### 쥬리 6성 skill2 · 최고 판결
- [종류] 영멸: stat_mod → custom

### 쥬리 6성 passive · 신의 저울
- [새로 생김] 협공 [자신] always 
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 협공확률증가 [자신] condition:on_immortal 24
- [새로 생김] 턴제버프증가 [자신] on_attack_count/3 1
- [새로 생김] damage [협공 발동 시 적군 3명] on_battle_start atk50+target_max_hp10x1
- [새로 생김] 피해량증가 [협공 발동 시 적군 3명] always 8
- [사라짐] 불사시효과 [자신] condition(글) 
- [사라짐] 턴제버프증가1턴 [자신] on_attack_count/3 

### 파이 각성 basic · 기본 공격
- [새로 생김] bonus [단일 적군] immediate atk70x1

### 파이 각성 skill1 · 아그니아의 창
- [새로 생김] bonus [모든 적군] immediate atk35x1

### 파이 6성 skill2 · 염룡의 연주
- [종류] 처형: survival → execute
- [발동] 처형: condition(글) → on_hit
- [수치] 처형: 24 → 120
- [대상] 화상: enemy/single/1 → enemy/all/5
- [새로 생김] damage [주 스킬 대상과 동일열 적군] immediate atk120+target_max_hp14x1

### 파이 각성 skill2 · 염룡의 연주
- [수치] damage: atk150+target_max_hp18x1 → atk410+target_max_hp26x1
- [새로 생김] bonus [단일 적군] immediate atk70x1
- [종류] 처형: survival → execute
- [발동] 처형: condition(글) → on_hit
- [수치] 처형: 24 → 120
- [새로 생김] 쿨타임초기화 [단일 적군] on_kill 999
- [대상] 홍염: enemy/single/1 → enemy/all/5
- [새로 생김] damage [주 스킬 대상과 동일 열 적군] immediate atk150+target_max_hp18x1
- [새로 생김] bonus [주 스킬 대상과 동일 열 적군] immediate atk70x1
- [사라짐] 처치시쿨타임초기화 [자신] on_kill 999

### 파이 6성 passive · 솟구치는 불꽃
- [대상] 물리취약: ally/all/5 → enemy/all/5
- [수치] 물리취약: - → 20
- [새로 생김] 부활 [자신] condition:on_revive 100
- [발동] 보호막: condition(글) → condition:on_revive
- [새로 생김] damage [자신] on_battle_start atk70x1
- [발동] 화상: condition(글) → on_battle_start
- [사라짐] 물리취약 [모든 적군] always 

### 파이 각성 passive · 영원한 불꽃
- [대상] 물리취약: ally/all/5 → enemy/all/5
- [수치] 물리취약: - → 20
- [새로 생김] 방어무시효율증가 [모든 아군] always 10
- [수치] 피해무효화: - → 3
- [새로 생김] 피해무효화 [자신] condition:on_any_death 1
- [새로 생김] 피해무효화 [자신] condition:on_revive 3
- [새로 생김] 각성게이지증가 [자신] condition:on_revive 180
- [수치] 효과적용확률증가: - → 26
- [수치] 효과적중증가: - → 49
- [사라짐] 부활시효과 [자신] condition(글) 
- [사라짐] 효과적용확률증가 [자신] always 26

### 파이 각성 awakening · 홍염의 대지
- [새로 생김] 피해량증가 [모든 적군] on_hit 9
- [새로 생김] bonus [모든 적군] immediate atk35x1
- [새로 생김] 방어무시 [모든 적군] on_hit 65
- [사라짐] 홍염 [모든 적군] on_hit 120

### 나타 6성 basic · 기본 공격
- [대상] 쿨타임감소: ally/single/1 → ally/highest_atk/1

### 나타 6성 skill1 · 화첨창술
- [새로 생김] 피해량증가 [적군 3명] on_hit 175

### 나타 6성 skill2 · 혼천릉파
- [새로 생김] 피해량증가 [적군 3명] on_hit 260

### 나타 6성 passive · 연꽃의 보호
- [발동] 피해면역: condition(글) → on_battle_start
- [수치] 치명타확률증가: - → 33
- [새로 생김] 3인공격기피해량증가 [아군(마법형)] always 33
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 치명타확률증가 [자신] always 
- [사라짐] 피해량증가 [아군(마법형)] always 

### 델론즈 6성 passive · 죽음의 경계
- [새로 생김] 물리피해량증가 [모든 아군] always 20
- [발동] 권능: condition(글) → on_battle_start
- [종류] 피해무효화: stat_mod → survival
- [발동] 피해무효화: condition(글) → condition:on_authority
- [수치] 피해무효화: - → 4
- [새로 생김] 피해무효화 [자신] on_battle_start 4
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 피해량증가 [모든 아군] always 

### 동영 6성 skill1 · 황천의 숨결
- [새로 생김] bonus [모든 적군] immediate atk22x1
- [대상] 보호막: enemy/all/5 → ally/all/5

### 동영 각성 skill1 · 황천의 숨결
- [수치] damage: atk22x1 → atk70x1
- [새로 생김] bonus [모든 적군] immediate atk22x1
- [대상] 보호막: enemy/all/5 → ally/all/5

### 동영 6성 passive · 황천의 동행자
- [새로 생김] 공격력비례효과적중증가 [자신] always 5
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 마법피해량증가 [모든 아군] always 20
- [발동] 회복: condition(글) → condition:on_indomitable
- [발동] damage: condition(글) → condition:ally_skill_count:2
- [수치] damage: - → atk50x1
- [새로 생김] 극독 [모든 적군] condition:ally_skill_count:2 30
- [새로 생김] 받는회복량감소 [모든 적군] condition:ally_skill_count:2 
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 효과적중증가 [자신] always 
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 아군의스킬2회발동시극독 [모든 적군] on_hit 100
- [사라짐] 아군의스킬2회발동시받는회복량감소 [모든 적군] on_hit 100

### 동영 각성 passive · 황천의 동행자
- [새로 생김] 공격력비례효과적중증가 [자신] always 5
- [새로 생김] 각성게이지증가 [자신] condition:on_indomitable 40
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 마법피해량증가 [모든 아군] always 20
- [발동] 회복: condition(글) → condition:on_indomitable
- [발동] damage: condition(글) → condition:ally_skill_count:2
- [수치] damage: - → atk50x1
- [새로 생김] 극독 [모든 적군] condition:ally_skill_count:2 30
- [새로 생김] 받는회복량감소 [모든 적군] condition:ally_skill_count:2 
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 효과적중증가 [자신] always 
- [사라짐] 불굴시효과 [자신] condition(글) 
- [사라짐] 아군의스킬2회발동시극독 [모든 적군] on_hit 100
- [사라짐] 아군의스킬2회발동시받는회복량감소 [모든 적군] on_hit 100

### 동영 각성 awakening · 필멸의 선고
- [새로 생김] bonus [모든 적군] immediate atk26x1

### 라드그리드 6성 skill2 · 작렬하는 창연
- [새로 생김] 피해량증가 [적군 4명] on_hit 47

### 라드그리드 6성 passive · 준비된 병략
- [수치] 방어력증가: - → 39
- [새로 생김] 회복 [자신] on_hit_received_count/3 40
- [발동] 보호막: condition(글) → on_hit_received_count/3
- [수치] 보호막: 40 → 55
- [새로 생김] 방호 [아군 후열(만능형)] always 35
- [새로 생김] damage [적군 3명] condition:ally_hit_received_count:5 fixed1485x1
- [발동] 화상: condition(글) → condition:ally_hit_received_count:5
- [사라짐] 방어력증가 [자신] always 

### 라이언 6성 basic · 기본 공격
- [대상] 쿨타임감소: ally/single/1 → ally/all/5

### 라이언 6성 skill1 · 강자 사냥
- [새로 생김] 도발 [자신] immediate 
- [새로 생김] 피해면역 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 

### 라이언 6성 skill2 · 광풍참
- [새로 생김] 피해량증가 [적군 3명] on_hit 145
- [새로 생김] bonus [적군 3명] immediate atk230x1
- [새로 생김] 피해량증가 [적군 3명] on_hit 230

### 라이언 6성 passive · 쾌속의 마검사
- [새로 생김] 3인공격기피해량증가 [모든 아군] always 31
- [발동] 화상면역: condition(글) → on_battle_start
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 피해량증가 [모든 아군] always 

### 란드그리드 6성 skill1 · 약속된 전장
- [새로 생김] 약점공격피해량증가 [자신] immediate 31
- [사라짐] 피해량증가 [자신] immediate 20

### 란드그리드 6성 skill2 · 절대 창의 주스트
- [발동] 생명력전환: condition(글) → on_battle_start
- [새로 생김] bonus [적군 1명(전열 우선)] immediate atk91x1

### 란드그리드 6성 passive · 영웅 무쌍
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 불굴 [자신] on_skill_count/1 
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 24
- [새로 생김] 막기확률감소 [모든 적군] always 23
- [사라짐] 방어력감소 [모든 아군] always 
- [사라짐] ,불굴효과의피격횟수1회증가 [자신] on_skill_count/1 
- [사라짐] 버프해제 [모든 아군] condition(글) 2
- [사라짐] 디버프해제 [모든 아군] condition(글) 2

### 레긴레이프 6성 skill1 · 광명의 도래
- [새로 생김] bonus [모든 적군] immediate atk9x1

### 레긴레이프 6성 passive · 조화의 비원
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 최후의심판 [자신] condition:on_immortal 40
- [새로 생김] 회복 [모든 아군] on_battle_start 32
- [새로 생김] 디버프해제 [모든 아군] on_battle_start 1
- [대상] 받는회복량감소: ally/all/5 → enemy/all/5
- [수치] 받는회복량감소: - → 44
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 24
- [사라짐] 불사시효과 [자신] condition(글) 
- [사라짐] 시전자마법공격력의32%만큼생명력회복(마법형5명이상편성시) [모든 아군] on_basic_count/2 32
- [사라짐] 디버프해제1개(마법형5명이상편성시) [모든 아군] on_basic_count/2 

### 레이첼 6성 skill1 · 염화
- [새로 생김] 피해량감소 [단일 적군] on_hit 

### 레이첼 6성 passive · 화염의 힘
- [수치] 약점공격확률증가: - → 27
- [발동] 부활: on_death → on_battle_start
- [사라짐] 약점공격확률증가 [모든 아군] always 

### 루디 각성 basic · 기본 공격
- [새로 생김] 방어자세1중첩 [자신] immediate 
- [사라짐] 방어자세 [자신] immediate 

### 루디 각성 skill1 · 규탄의 검격
- [새로 생김] 방어자세2중첩 [자신] immediate 
- [사라짐] 방어자세 [자신] immediate 2

### 루디 6성 skill2 · 방어 준비
- [새로 생김] 링크 [모든 아군] immediate 10
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] 링크 [모든 아군] immediate 10
- [사라짐] 버프해제 [모든 아군] on_hit 1

### 루디 각성 skill2 · 영겁의 성채
- [새로 생김] 링크 [모든 아군] immediate 20
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] 방어자세2중첩 [자신] immediate 
- [사라짐] 버프해제 [모든 아군] on_hit 1
- [사라짐] 방어자세 [자신] immediate 2

### 루디 6성 passive · 견고한 방패
- [수치] 방어력증가: - → 24
- [종류] 감쇄: custom → stat_mod
- [수치] 감쇄: 16 → 20
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [새로 생김] damage [반격 발동 시 단일 적군] on_battle_start atk50+def60x1
- [발동] 기절: condition(글) → on_battle_start
- [대상] 기절: self/self/1 → enemy/single/1
- [사라짐] 방어력증가 [모든 아군] always 
- [사라짐] 반격 확률 증가 [자신] always 

### 루디 각성 passive · 철옹의 방벽
- [수치] 방어력증가: - → 24
- [새로 생김] 링크 [모든 아군] on_battle_start 20
- [종류] 감쇄: custom → stat_mod
- [수치] 감쇄: - → 20
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [새로 생김] 감쇄 [아군 전열] on_hit_received_count/3 20
- [새로 생김] damage [반격 발동 시 단일 적군] on_battle_start atk50+def60x1
- [발동] 기절: condition(글) → on_battle_start
- [대상] 기절: ally/front_row/5 → enemy/single/1
- [사라짐] 반격 확률 증가 [자신] always 

### 루디 각성 awakening · 영광의 심판
- [새로 생김] 각성게이지감소 [모든 적군] on_hit 10
- [새로 생김] 링크 [모든 아군] immediate 20

### 린 6성 basic · 기본 공격
- [새로 생김] 혼란 [적군 2명] on_hit 

### 린 6성 skill1 · 용린성하
- [수치] damage: atk62x2 → atk37x2

### 린 6성 skill2 · 용제의 진노
- [새로 생김] bonus [적군 4명] immediate atk42x1
- [새로 생김] 혼란 [적군 4명] on_hit 

### 린 6성 passive · 홍린포
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 2
- [새로 생김] 피해무효화 [자신] on_skill_count/1 2
- [새로 생김] 약점공격피해량증가 [모든 아군] always 23
- [새로 생김] 약점공격확률감소 [모든 적군] always 22
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] damage [자신] on_skill_count/1 
- [사라짐] 피해량증가 [모든 아군] always 

### 멜키르 6성 basic · 기본 공격
- [새로 생김] 마력역류 [단일 적군] on_battle_start 12

### 멜키르 6성 skill1 · 어둠 강탈
- [대상] 보호막: enemy/all/5 → ally/all/5

### 멜키르 6성 skill2 · 금지된 실험
- [새로 생김] 마력역류 [모든 적군] on_battle_start 12

### 멜키르 6성 passive · 타락한 마법사
- [새로 생김] 축복 [자신] always 25
- [새로 생김] 효과저항감소 [모든 적군] always 28
- [새로 생김] 마력역류 [적군 3명] on_battle_start 12
- [사라짐] 타락한마법사 [자신 / 아군] condition(글) 

### 미스트 6성 skill1 · 깨어난 야수
- [새로 생김] 즉사 [적군 3명] on_hit 20

### 미스트 6성 skill2 · 죽음의 안개
- [새로 생김] 즉사 [적군 4명] on_hit 20

### 미스트 6성 passive · 파멸의 안개
- [새로 생김] 공격력비례약점공격확률증가 [자신] always 3
- [수치] 효과적중증가: - → 34
- [사라짐] 약점공격확률증가 [자신] always 
- [사라짐] 효과적중증가 [모든 아군] always 

### 바네사 6성 skill1 · 모래열풍
- [확률] 쿨타임증가: 100 → 70

### 바네사 6성 passive · 사막의 마법사
- [발동] 피해면역: condition(글) → on_battle_start
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 24
- [사라짐] 방어력감소 [모든 적군] always 

### 바엘 6성 basic · 기본 공격
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 각성 basic · 기본 공격
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 6성 skill1 · 은광의 여왕
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 각성 skill1 · 은광의 여왕
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 6성 skill2 · 검은 밤의 탄식
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 각성 skill2 · 검은 밤의 탄식
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 바엘 6성 passive · 거미 여왕의 저주
- [발동] 피해무효화: condition(글) → condition:on_revive
- [수치] 피해무효화: - → 4
- [새로 생김] 마력고치 [자신] on_hit_received_count/1 
- [새로 생김] 효과저항감소 [모든 적군] always 34
- [발동] callSkill: on_death → condition:on_enemy_death:4
- [새로 생김] damage [모든 적군] on_battle_start atk95x2
- [발동] 마비: condition(글) → on_battle_start
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_battle_start
- [새로 생김] 회복 [모든 아군] condition:ally_skill_count:2 30
- [사라짐]  [모든 적군] condition(글) 100
- [사라짐] 아군이스킬2회발동시시전자마법공격력의30%만큼생명력회복 [모든 아군] on_hit 30

### 바엘 각성 passive · 거미 여왕의 저주
- [발동] 피해무효화: condition(글) → condition:on_revive
- [수치] 피해무효화: - → 4
- [새로 생김] 마력고치 [자신] on_hit_received_count/1 
- [새로 생김] 효과저항감소 [모든 적군] always 34
- [발동] callSkill: on_death → condition:on_enemy_death:4
- [새로 생김] damage [모든 적군] on_battle_start atk95x2
- [발동] 마비: condition(글) → on_battle_start
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_battle_start
- [새로 생김] 회복 [모든 아군] condition:ally_skill_count:2 30
- [사라짐]  [모든 적군] condition(글) 100
- [사라짐] 아군이스킬2회발동시시전자마법공격력의30%만큼생명력회복 [모든 아군] on_hit 30

### 바엘 각성 awakening · 심연의 꿈잡이
- [종류] 표식:실타래: stat_mod → custom
- [발동] 표식:실타래: condition(글) → on_hit

### 브란즈&브란셀 6성 skill2 · 구원의 일격
- [종류] 처형: survival → execute
- [발동] 처형: condition(글) → on_hit
- [수치] 처형: 24 → 120

### 브란즈&브란셀 6성 passive · 선악의 권능
- [발동] 권능: condition(글) → on_battle_start
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 물리공격력증가 [모든 아군] condition:on_ally_death:1 25
- [발동] 보호막: on_death → condition:on_enemy_death:1
- [새로 생김] 피해면역 [자신] on_battle_start 
- [사라짐] 효과추가:피해면역 [자신] condition(글) 

### 비스킷 6성 basic · 기본 공격
- [새로 생김] 피해량감소 [단일 적군] on_hit 6

### 비스킷 6성 skill1 · 장비 강화
- [대상] 보스대상피해량증가: ally/single/1 → ally/highest_atk/1
- [수치] 보스대상피해량증가: 40 → 33
- [대상] 약점공격확률증가: ally/single/1 → ally/highest_atk/1
- [수치] 약점공격확률증가: 54 → 44
- [새로 생김] 보스대상피해량증가 [공격력이 가장 높은 아군] immediate 40
- [새로 생김] 약점공격확률증가 [공격력이 가장 높은 아군] immediate 54

### 비스킷 6성 passive · 대장장이의 강화
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 24
- [사라짐] 방어력감소 [모든 적군] always 

### 선란 6성 skill1 · 연환참
- [대상] damage: enemy/single/1 → enemy/n_random/3
- [수치] damage: atk51x3 → atk19x3
- [새로 생김] bonus [적군 3명(후열 우선)] immediate atk16x1
- [새로 생김] 귀면 [적군 3명(후열 우선)] on_hit 

### 선란 각성 skill1 · 연환참
- [대상] damage: enemy/single/1 → enemy/n_random/3
- [새로 생김] bonus [적군 3명(후열 우선)] immediate atk19x1
- [새로 생김] 귀면 [적군 3명(후열 우선)] on_hit 

### 선란 6성 skill2 · 무영비검
- [대상] 버프해제: enemy/single/1 → enemy/n_random/3
- [대상] damage: enemy/single/1 → enemy/n_random/3

### 선란 각성 skill2 · 무영비검
- [대상] 버프해제: enemy/single/1 → enemy/n_random/3
- [대상] damage: enemy/single/1 → enemy/n_random/3

### 선란 6성 passive · 귀면무사
- [새로 생김] 우위 [자신] on_battle_start 20
- [새로 생김] 귀면 [자신] on_battle_start 
- [새로 생김] 우위 [자신] on_skill_count/2 20
- [수치] 물리공격력증가: - → 19
- [새로 생김] 귀면 [적군 3명(후열 우선)] on_battle_start 
- [발동] 버프해제: condition(글) → on_battle_start
- [대상] 버프해제: enemy/back_row/5 → enemy/n_random/3
- [새로 생김] damage [적군 3명(후열 우선)] on_battle_start atk51+target_max_hp6x3
- [사라짐] 자신이적의공격에3회적중당할시귀면1중첩 [자신] condition(글) 
- [사라짐] ,우위1턴증가,우위미보유시우위1턴(턴증가시,버프의본래턴보다초과할수없음.) [자신] on_skill_count/2 
- [사라짐]  [적군 3명(후열 우선)] condition(글) 
- [사라짐] 우위디버프부여 [공격자] condition(글) 20

### 선란 각성 passive · 귀면무사
- [새로 생김] 우위 [자신] on_battle_start 20
- [새로 생김] 부활 [자신] condition:on_revive 
- [새로 생김] 우위 [자신] condition:on_revive 20
- [새로 생김] 귀면 [자신] on_battle_start 
- [새로 생김] 우위 [자신] on_skill_count/2 20
- [수치] 물리공격력증가: - → 25
- [새로 생김] 귀면 [적군 3명(후열 우선)] on_battle_start 
- [발동] 버프해제: condition(글) → on_battle_start
- [대상] 버프해제: enemy/back_row/5 → enemy/n_random/3
- [새로 생김] damage [적군 3명(후열 우선)] on_battle_start atk55+target_max_hp7x3
- [사라짐] 자신이적의공격에3회적중당할시귀면1중첩 [자신] condition(글) 
- [사라짐] ,우위1턴증가,우위미보유시우위1턴(턴증가시,버프의본래턴보다초과할수없음.) [자신] on_skill_count/2 
- [사라짐]  [적군 3명(후열 우선)] condition(글) 
- [사라짐] 우위디버프부여 [공격자] condition(글) 20

### 선란 각성 awakening · 천검
- [새로 생김] 귀면 [모든 적군] on_hit 
- [새로 생김] 피해량증가 [모든 적군] on_hit 100
- [새로 생김] 관통 [모든 적군] on_hit 

### 성진우 6성 basic · 기본 공격
- [새로 생김] bonus [단일 적군] immediate atk45x1
- [사라짐] 방어력증가 [단일 적군] on_hit 22

### 성진우 6성 skill2 · 그림자 소환
- [새로 생김] damage [모든 적군] immediate atk62x1

### 성진우 6성 passive · 레벨업
- [새로 생김] 마법피해량증가 [모든 아군] always 20
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [새로 생김] 역경을이겨낸자 [자신] always 
- [수치] 효과저항증가: - → 49
- [종류] 1레벨증가: passive_trigger → custom
- [종류] 1레벨증가: passive_trigger → custom
- [새로 생김] 2레벨증가 [자신] condition:on_enemy_death:1 
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 효과저항증가 [자신] always 

### 손오공 6성 passive · 기본 공격(분신)
- [새로 생김] damage [단일 적군] on_battle_start atk75x2
- [발동] 석화: condition(글) → on_battle_start
- [대상] 석화: self/self/1 → enemy/single/1

### 손오공 6성 skill2 · 환.대봉승타격
- [새로 생김] 피해량증가 [적군 3명] on_hit 10

### 손오공 6성 skill3 · 여의난참무
- [새로 생김] 감쇄 [모든 아군] immediate 15
- [새로 생김] 분신 [자신] immediate 
- [종류] 행동제어면역: stat_mod → survival

### 손오공 6성 skill4 · 환.여의난참무
- [새로 생김] 피해량증가 [모든 적군] on_hit 5

### 손오공 6성 passive_2 · 미후분신술
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 155
- [새로 생김] 공격력비례방어력증가 [자신] always 
- [발동] 쿨타임감소: condition(글) → on_battle_start
- [새로 생김] 회복 [모든 아군] on_skill_count/1 55
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] condition(글) 135
- [사라짐] 방어력증가 [자신] always 
- [사라짐] 시전자마법공격력의35%만큼생명력회복 [모든 아군] on_skill_count/1 35

### 스쿨드 6성 skill1 · 반짝! 별자리 여행
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [모든 적군] on_hit 2
- [사라짐] 마법취약 [모든 적군] on_hit 20

### 스쿨드 각성 skill1 · 반짝! 별자리 여행
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [모든 적군] on_hit 2
- [사라짐] 마법취약 [모든 적군] on_hit 20

### 스쿨드 6성 skill2 · 성좌의 비밀
- [확률] 쿨타임증가: 100 → 60
- [새로 생김] 관통 [모든 적군] on_hit 
- [사라짐] 마법취약 [모든 적군] on_hit 20

### 스쿨드 각성 skill2 · 성좌의 비밀
- [확률] 쿨타임증가: 100 → 70
- [사라짐] 마법취약 [모든 적군] on_hit 20

### 스쿨드 6성 passive · 초승달 예언가
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 4
- [새로 생김] 운명의실 [자신] on_battle_start 
- [새로 생김] 효과저항감소 [모든 적군] always 28
- [종류] 받는보호막감소: passive_trigger → stat_mod
- [수치] 받는보호막감소: 100 → 60

### 스쿨드 각성 passive · 초승달 예언가
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 4
- [새로 생김] 운명의실 [자신] on_battle_start 
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 165
- [새로 생김] 효과저항감소 [모든 적군] always 34
- [종류] 받는보호막감소: passive_trigger → stat_mod
- [수치] 받는보호막감소: 100 → 60

### 스쿨드 각성 awakening · 천운의 광휘
- [발동] 생명력전환: condition(글) → on_hit
- [사라짐] 마법취약 [적군 3명] on_hit 20

### 스파이크 6성 basic · 기본 공격
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/n_random/3
- [사라짐] 버프해제 [단일 적군] on_hit 1

### 스파이크 6성 skill1 · 혹한의 일격
- [확률] 빙결: 70 → 100
- [새로 생김] damage [주 스킬 대상과 동일 열 적군] immediate atk65+caster_max_hp15x1
- [대상] 빙결: enemy/single/1 → enemy/all/5

### 스파이크 6성 passive · 혹한의 심장
- [새로 생김] 최대생명력비례공격력증가 [자신] always 
- [새로 생김] damage [자신] always caster_max_hp15x1
- [수치] 효과적중증가: - → 34
- [수치] 효과저항증가: - → 28
- [사라짐] 빙결 [자신] condition(글) 15
- [사라짐] 효과적중증가 [모든 아군] always 

### 실베스타 6성 passive · 기사의 의지
- [새로 생김] 축복 [자신] always 25
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] condition(글) 135

### 아가츠마 젠이츠 6성 basic · 기본 공격
- [확률] 버프해제: 100 → 30

### 아가츠마 젠이츠 각성 basic · 기본 공격
- [확률] 버프해제: 100 → 30

### 아가츠마 젠이츠 6성 skill1 · 번개의 호흡 제1형 벽력일섬
- [사라짐] callSkill [단일 적군] on_kill 100

### 아가츠마 젠이츠 6성 passive · 번개의 호흡
- [새로 생김] 축복 [자신] always 25
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → on_battle_start
- [새로 생김] 각성게이지증가 [자신] on_battle_start 25
- [수치] 치명타확률증가: - → 25
- [새로 생김] 효과저항감소 [모든 적군] always 34

### 아가츠마 젠이츠 각성 passive · 번개의 호흡
- [새로 생김] 축복 [자신] always 25
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [새로 생김] 각성게이지증가 [자신] condition:on_dispel 25
- [수치] 치명타확률증가: - → 25
- [새로 생김] 효과저항감소 [모든 적군] always 34

### 아가츠마 젠이츠 각성 awakening · 번개의 호흡 제7형 화뢰신
- [대상] damage: enemy/highest_atk/1 → enemy/highest_atk/2
- [종류] 처형: survival → execute
- [발동] 처형: condition(글) → on_hit
- [대상] 처형: enemy/highest_atk/1 → enemy/highest_atk/2
- [수치] 처형: 26 → 120
- [대상] 턴제버프감소: enemy/highest_atk/1 → enemy/highest_atk/2

### 아리스 6성 skill1 · 짓뭉개주마!
- [새로 생김] 관통 [단일 적군] on_hit 

### 아리스 6성 skill2 · 끝내볼까?
- [수치] damage: atk40+def45x2 → atk40+def40+target_def45x2

### 아리스 6성 passive · 대지의 기운
- [새로 생김] 지룡의격노 [자신] on_battle_start 2
- [수치] 막기확률증가: - → 23
- [새로 생김] 보호막 [아군 전열] on_skill_count/1 45
- [사라짐] 자신이적의공격1회적중당할시지룡의격노1중첩 [자신] condition(글) 
- [사라짐] 막기확률증가 [모든 아군] always 
- [사라짐] 시전자물리공격력의45%만큼보호막 [아군 전열] on_skill_count/1 45

### 아리스 각성 passive · 대지의 기운
- [새로 생김] 지룡의격노 [자신] on_battle_start 2
- [새로 생김] 각성게이지증가 [자신] on_battle_start 3
- [새로 생김] 지룡의격노 [자신] condition:on_revive 2
- [수치] 막기확률증가: - → 23
- [새로 생김] 보호막 [아군 전열] on_skill_count/1 52
- [사라짐] 자신이적의공격1회적중당할시지룡의격노1중첩 [자신] condition(글) 
- [사라짐] 자신부활시지룡의격노10중첩 [자신] condition(글) 
- [사라짐] 시전자물리공격력의52%만큼보호막 [아군 전열] on_skill_count/1 52

### 아리스 각성 awakening · 위태로운 공존
- [수치] 받는회복량감소: 44 → 52
- [수치] 막기확률감소: 19 → 23
- [발동] 턴제버프감소: on_hit_received_count/1 → on_hit
- [대상] 턴제버프감소: enemy/attacker/1 → enemy/all/5
- [새로 생김] 방어무시 [자신] immediate 40
- [대상] 회복: enemy/all/5 → ally/all/5
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [모든 적군] on_hit 2
- [사라짐] 받는회복량감소 [모든 아군] immediate 52
- [사라짐] 막기확률감소 [모든 아군] immediate 23

### 아일린 6성 basic · 기본 공격
- [수치] damage: atk130x1 → atk55x1
- [새로 생김] bonus [단일 적군] immediate atk45x1
- [사라짐] 감전 [단일 적군] on_hit 

### 아일린 6성 skill2 · 청천벽력
- [사라짐] damage [모든 적군] immediate atk87x2
- [사라짐] 감전 [모든 적군] on_hit 

### 아일린 6성 passive · 포디나의 분노
- [수치] 물리공격력증가: - → 25
- [사라짐] 물리공격력증가 [모든 아군] always 

### 아킬라 6성 basic · 기본 공격
- [대상] 보호막: enemy/single/1 → ally/lowest_hp/2

### 아킬라 6성 skill1 · 잔혹한 폭풍
- [새로 생김] 즉사턴감소 [모든 적군] on_hit 

### 아킬라 6성 skill2 · 칠흑의 장막
- [대상] 보호막: enemy/n_random/3 → ally/all/5
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [적군 3명] on_hit 1

### 아킬라 6성 passive · 어둠의 인도자
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 40

### 에이스 6성 skill2 · 일도천화엽
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/n_random/3
- [사라짐] 버프해제 [모든 적군] on_hit 2

### 엘리시아 6성 skill1 · 천공의 빛
- [수치] damage: atk80+fixed775x1 → atk80x1
- [새로 생김] damage [모든 적군] immediate fixed775x1

### 엘리시아 6성 skill2 · 별빛 낙하
- [새로 생김] 빗나감확률증가 [모든 적군] on_hit 48

### 엘리시아 6성 passive · 혁명단의 인도자
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 디버프해제 [모든 아군] on_skill_count/1 2
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 24
- [사라짐] 디버프해제2개 [모든 아군] on_skill_count/1 
- [사라짐] 방어력감소 [모든 적군] always 

### 여포 6성 basic · 기본 공격
- [새로 생김] 피해량증가 [적군 2명] on_hit 40

### 여포 6성 skill1 · 혈풍벽파
- [새로 생김] bonus [모든 적군] immediate atk25x1

### 여포 6성 skill2 · 적토질풍격
- [새로 생김] damage [모든 적군] immediate atk27x1

### 여포 6성 passive · 초인적인 힘
- [새로 생김] 축복 [자신] on_battle_start 25
- [새로 생김] 쿨타임초기화 [자신] condition:on_revive 999
- [새로 생김] 용이무모 [모든 아군] always 31
- [종류] 표식:방천화극의분노: stat_mod → custom
- [발동] 표식:방천화극의분노: on_basic_count/2 → on_battle_start
- [발동] damage: on_basic_count/2 → on_battle_start
- [수치] damage: - → atk45x1
- [사라짐] 스킬쿨타임초기화 [자신] condition(글) 999

### 연희 6성 skill1 · 파괴의 손짓
- [새로 생김] (생명력비례피해는시전자공격력의100 [적군 3명] on_hit 

### 연희 6성 passive · 혜안
- [수치] 마법공격력증가: - → 25
- [새로 생김] 피해무효화 [자신] on_battle_start 4
- [새로 생김] 보호막 [자신] on_skill_count/1 135
- [새로 생김] 마법피해량증가 [자신] on_battle_start 35
- [사라짐] 마법공격력증가 [모든 아군] always 
- [사라짐] HP조건발동 [자신] condition(글) 70
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] on_skill_count/1 135

### 오르카 6성 basic · 기본 공격
- [새로 생김] 악성채무 [단일 적군] on_hit 100

### 오르카 각성 basic · 기본 공격
- [새로 생김] 악성채무 [단일 적군] on_hit 100

### 오르카 6성 skill1 · 불공정 거래
- [새로 생김] 효과적용확률감소 [적군 4명] on_hit 24
- [새로 생김] 악성채무 [적군 4명] on_hit 100

### 오르카 각성 skill1 · 불공정 거래
- [새로 생김] 효과적용확률감소 [적군 4명] on_hit 24
- [새로 생김] 악성채무 [적군 4명] on_hit 100

### 오르카 6성 passive · 잔혹한 거래
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 부활 [자신] on_death 
- [수치] 효과적중증가: - → 34
- [새로 생김] 불공정계약 [아군(공격형)(자신 제외)] condition:ally_skill_count:2 50
- [사라짐] 효과적중증가 [모든 아군] always 
- [사라짐] 자신포함아군이스킬2회발동시불공정계약 [모든 아군] on_hit 

### 오르카 각성 passive · 잔혹한 거래
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 각성게이지증가 [자신] condition:on_immortal 40
- [수치] 효과적중증가: - → 34
- [새로 생김] 불공정계약 [아군(공격형)(자신 제외)] condition:ally_skill_count:2 60
- [사라짐] 불사시효과 [자신] condition(글) 
- [사라짐] 자신포함아군이스킬2회발동시불공정계약 [모든 아군] on_hit 

### 오르카 각성 awakening · 최후통첩
- [새로 생김] bonus [모든 적군] immediate atk47x1

### 오를리 6성 skill2 · 빛의 일갈
- [대상] 보호막: enemy/all/5 → ally/all/5

### 오를리 6성 passive · 통찰의 빛
- [발동] 보호막: condition(글) → on_battle_start
- [수치] 보호막: 39 → 45
- [수치] 치명타확률증가: - → 17
- [수치] 치명타피해증가: - → 25

### 오목 6성 basic · 기본 공격
- [새로 생김] 마법피해량증가 [아군 2명(자신 제외)] immediate 10
- [사라짐] 피해량증가 [아군 2명] immediate 10

### 오목 6성 skill1 · 맹호의 무도
- [발동] 생명력전환: condition(글) → on_hit
- [새로 생김] 수호령 [아군(마법형)] immediate 
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [방어력 최고 적군] on_hit 2

### 오목 6성 passive · 신목의 가호
- [수치] 마법공격력증가: - → 25
- [새로 생김] 약점공격확률감소 [모든 적군] on_death 27
- [발동] 방어력감소: always → on_death
- [대상] 방어력감소: ally/all/5 → enemy/all/5
- [수치] 방어력감소: - → 34
- [사라짐] 마법공격력증가 [모든 아군] always 

### 윤건 6성 skill2 · 신속연사
- [종류] 오라: status_cc → custom
- [발동] 오라: condition(글) → on_hit
- [수치] 오라: 1 → 15
- [발동] 생명력전환: condition(글) → on_hit
- [새로 생김] 피해량증가 [모든 적군] on_hit 50
- [새로 생김] 관통 [모든 적군] on_hit 

### 윤건 각성 skill2 · 신속연사
- [종류] 오라: status_cc → custom
- [발동] 오라: condition(글) → on_hit
- [수치] 오라: 1 → 15
- [발동] 생명력전환: condition(글) → on_hit
- [새로 생김] 피해량증가 [모든 적군] on_hit 58

### 윤건 6성 passive · 신지의 관료
- [새로 생김] 축복 [자신] always 25
- [수치] 치명타확률증가: - → 27
- [수치] 약점공격확률증가: - → 32
- [발동] 보호막: condition(글) → on_battle_start
- [수치] 보호막: 160 → 185
- [새로 생김] 피해무효화 [자신] on_basic_count/1 1
- [새로 생김] 피해무효화 [자신] on_skill_count/1 2
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [발동] damage: on_basic_count/1 → on_attack_count/2
- [대상] damage: self/self/1 → enemy/n_random/3
- [수치] damage: - → atk65+target_max_hp18x1
- [사라짐] damage [자신] on_skill_count/1 
- [사라짐] 버프해제 [자신] condition(글) 2
- [사라짐] 디버프해제 [자신] condition(글) 2
- [사라짐] damage [적군 3명] on_attack_count/2 

### 윤건 각성 passive · 신지의 관료
- [새로 생김] 축복 [자신] always 25
- [수치] 치명타확률증가: - → 50
- [수치] 약점공격확률증가: - → 50
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 피해무효화 [자신] on_basic_count/1 1
- [새로 생김] 피해무효화 [자신] on_skill_count/1 2
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [발동] damage: on_basic_count/1 → on_attack_count/2
- [대상] damage: self/self/1 → enemy/n_random/3
- [수치] damage: - → atk75+target_max_hp22x1
- [사라짐] damage [자신] on_skill_count/1 
- [사라짐] 버프해제 [자신] condition(글) 2
- [사라짐] 디버프해제 [자신] condition(글) 2
- [사라짐] damage [적군 3명] on_attack_count/2 

### 윤건 각성 awakening · 일제 사격
- [종류] 오라: status_cc → custom
- [발동] 오라: condition(글) → on_hit
- [수치] 오라: 1 → 15
- [새로 생김] 방어무시 [모든 적군] on_hit 65

### 이브 6성 basic · 기본 공격
- [새로 생김] 각성게이지감소 [단일 적군] on_hit 8

### 이브 각성 basic · 기본 공격
- [새로 생김] 각성게이지감소 [단일 적군] on_hit 8

### 이브 6성 skill1 · 창생의 시간
- [새로 생김] 각성게이지강탈 [적군 3명] on_hit 8
- [새로 생김] 약점공격피해량증가 [모든 아군] immediate 26
- [사라짐] 피해량증가 [모든 아군] immediate 20

### 이브 각성 skill1 · 창생의 시간
- [새로 생김] 각성게이지강탈 [적군 3명] on_hit 8
- [새로 생김] 약점공격피해량증가 [모든 아군] immediate 26
- [사라짐] 피해량증가 [모든 아군] immediate 20

### 이브 6성 skill2 · 둘만의 낙원
- [발동] 피해량증가: immediate → on_hit
- [대상] 피해량증가: ally/all/5 → enemy/n_random/3
- [수치] 피해량증가: 20 → 61
- [새로 생김] 불사 [사망한 단일 아군] on_kill 
- [새로 생김] 부활 [사망한 단일 아군] on_kill 
- [새로 생김] 약점공격피해량증가 [모든 아군] immediate 26
- [사라짐] 처치시아군부활 [사망 아군 1명] on_kill 

### 이브 각성 skill2 · 둘만의 낙원
- [발동] 피해량증가: immediate → on_hit
- [대상] 피해량증가: ally/all/5 → enemy/n_random/3
- [수치] 피해량증가: 20 → 61
- [새로 생김] 불사 [사망한 단일 아군] on_kill 
- [새로 생김] 부활 [사망한 단일 아군] on_kill 
- [새로 생김] 약점공격피해량증가 [모든 아군] immediate 26
- [사라짐] 처치시아군부활 [사망 아군 1명] on_kill 

### 이브 6성 passive · 생명의 기원
- [새로 생김] 축복 [자신] always 25
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [수치] 치명타확률증가: - → 50
- [수치] 약점공격확률증가: - → 50
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [발동] 디버프해제: condition(글) → condition:on_authority
- [수치] 디버프해제: 2 → 99
- [새로 생김] 회복 [모든 아군] condition:on_authority 40
- [종류] 생명력고정: stat_mod → survival
- [발동] 생명력고정: condition(글) → condition:on_authority
- [사라짐] 시전자물리공격력의135%만큼보호막 [자신] condition(글) 135
- [사라짐] 버프해제 [모든 아군] condition(글) 2
- [사라짐] 디버프해제 [모든 아군] condition(글) 99
- [사라짐] 시전자물리공격력의40%만큼생명력회복 [모든 아군] condition(글) 40

### 이브 각성 passive · 생명의 기원
- [새로 생김] 축복 [자신] always 25
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [수치] 치명타확률증가: - → 50
- [수치] 약점공격확률증가: - → 50
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [발동] 디버프해제: condition(글) → condition:on_authority
- [수치] 디버프해제: 2 → 99
- [새로 생김] 회복 [모든 아군] condition:on_authority 40
- [종류] 생명력고정: stat_mod → survival
- [발동] 생명력고정: condition(글) → condition:on_authority
- [사라짐] 시전자물리공격력의135%만큼보호막 [자신] condition(글) 135
- [사라짐] 버프해제 [모든 아군] condition(글) 2
- [사라짐] 디버프해제 [모든 아군] condition(글) 99
- [사라짐] 시전자물리공격력의40%만큼생명력회복 [모든 아군] condition(글) 40

### 이브 각성 awakening · 비원의 무도회
- [새로 생김] 불사 [사망한 아군 2명] on_kill 
- [새로 생김] 부활 [사망한 아군 2명] on_kill 
- [사라짐] 물리취약 [사망 아군 최대 2명] immediate 20
- [사라짐] 처치시아군부활 [사망 아군 2명] on_kill 

### 제이브 6성 skill1 · 분노의 일격
- [새로 생김] 피해량증가 [모든 적군] on_hit 15

### 제이브 6성 skill2 · 용의 분노
- [새로 생김] 피해량증가 [모든 적군] on_hit 8

### 제이브 6성 passive · 복수의 갑옷
- [새로 생김] 공격력비례방어력증가 [자신] always 
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [새로 생김] damage [반격 발동 시 적군 3명] on_battle_start atk50x1
- [발동] 화상: condition(글) → on_battle_start
- [대상] 화상: self/self/1 → enemy/n_random/3
- [수치] 화상: 35 → 80
- [확률] 화상: 35 → 40
- [사라짐] 방어력증가 [자신] always 
- [사라짐] 반격 확률 증가 [자신] always 

### 쥬다스 각성 basic · 기본 공격
- [새로 생김] bonus [단일 적군(칠흑의 낙인 보유 우선)] immediate atk60x1
- [새로 생김] 감쇄 [자신] immediate 8

### 쥬다스 각성 skill1 · 파멸의 소용돌이
- [새로 생김] bonus [모든 적군] immediate atk85x1

### 쥬다스 각성 skill2 · 최후의 권좌
- [발동] 생명력전환: condition(글) → on_hit
- [대상] 생명력전환: enemy/all/5 → enemy/highest_max_hp/1
- [새로 생김] bonus [모든 적군] immediate atk56x1
- [새로 생김] bonus [모든 적군] immediate atk171x1

### 쥬다스 각성 passive · 심연의 권세
- [새로 생김] 축복 [자신] always 25
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 물리공격력증가 [자신] on_attack_count/2 
- [새로 생김] 보호막 [자신] on_attack_count/2 110
- [발동] 쿨타임감소: on_death → condition:on_ally_death:1
- [발동] 디버프해제: condition(글) → condition:on_self_cc
- [발동] 행동제어면역: condition(글) → condition:on_dispel
- [새로 생김] 피해량감소 [모든 적군] always 13
- [새로 생김] 치명타피해감소 [모든 적군] always 34
- [새로 생김] 칠흑의낙인 [공격력이 가장 높은 적군 3명] always 
- [사라짐] 물리공격력증가1중첩 [자신] on_attack_count/2 
- [사라짐] 시전자물리공격력의110%만큼보호막 [자신] on_attack_count/2 110
- [사라짐] 버프해제 [자신] condition(글) 2
- [사라짐] 디버프해제 [자신] condition(글) 2

### 쥬다스 각성 awakening · 심판의 날
- [새로 생김] bonus [적군 4명(칠흑의 낙인 보유 우선)] immediate atk90x1

### 카구라 6성 passive · 팔사의 저주
- [새로 생김] 부활 [자신] on_death 
- [수치] 치명타피해증가: - → 34
- [발동] 디버프해제: condition(글) → condition:on_indomitable
- [대상] 디버프해제: ally/single/1 → ally/all/5
- [새로 생김] 물리피해량증가 [아군 (공격형, 만능형)] condition:on_indomitable 20
- [사라짐] 치명타피해증가 [아군 (공격형, 만능형)] always 
- [사라짐] 불굴시효과 [아군 (공격형, 만능형)] condition(글) 

### 카르마 6성 basic · 기본 공격
- [새로 생김] 피해량감소 [적군 3명] on_hit 6

### 카르마 6성 skill2 · 절망의 폭풍
- [대상] 회복: enemy/n_random/3 → ally/all/5
- [새로 생김] bonus [적군 3명] immediate atk39+def45x1
- [새로 생김] 인고 [적군 3명] on_hit 

### 카르마 6성 passive · 타락한 신선
- [수치] 피해량증가: - → 15
- [새로 생김] 인고 [자신] on_battle_start 
- [종류] 감쇄: passive_trigger → stat_mod
- [발동] 감쇄: on_attack_count/2 → always
- [수치] 감쇄: - → 20
- [새로 생김] 감쇄 [모든 아군] on_attack_count/2 20
- [사라짐] 피해량증가 [자신] always 
- [사라짐] 자신이피격1회시인고1중첩 [자신] condition(글) 

### 카마도 탄지로 6성 skill1 · 히노카미 카구라 원무
- [새로 생김] bonus [적군 3명] immediate atk9x1

### 카마도 탄지로 각성 skill1 · 히노카미 카구라 원무
- [새로 생김] bonus [적군 3명] immediate atk9x1

### 카마도 탄지로 6성 skill2 · 히노카미 카구라 원무일섬
- [새로 생김] bonus [모든 적군] immediate atk4x1
- [발동] 쿨타임초기화: immediate → condition:on_enemy_death:1
- [대상] 쿨타임초기화: ally/single/1 → self/self/1
- [사라짐] 처치시쿨타임초기화 [자신] on_kill 999

### 카마도 탄지로 각성 skill2 · 히노카미 카구라 원무일섬
- [새로 생김] bonus [모든 적군] immediate atk4x1
- [발동] 쿨타임초기화: immediate → condition:on_enemy_death:1
- [대상] 쿨타임초기화: ally/single/1 → self/self/1
- [사라짐] 처치시쿨타임초기화 [자신] on_kill 999

### 카마도 탄지로 6성 passive · 히노카미 카구라
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [사라짐] 불굴 [자신] on_death 
- [사라짐] 효과적중증가 [모든 아군] always 
- [사라짐] 물리취약 [모든 아군] always 
- [사라짐] 불굴시효과 [자신] condition(글) 
- [사라짐] 불굴시효과 [자신] condition(글) 

### 카마도 탄지로 각성 passive · 히노카미 카구라
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 내비치는세계 [자신] condition:on_indomitable 100
- [새로 생김] 치명타피해증가 [자신] condition:on_indomitable 49
- [새로 생김] 지연버프 [아군(공격형)] on_battle_start 25
- [수치] 효과적중증가: - → 37
- [대상] 물리취약: ally/all/5 → enemy/all/5
- [수치] 물리취약: - → 20
- [사라짐] 불굴시효과 [자신] condition(글) 
- [사라짐] 불굴시효과 [자신] condition(글) 

### 카마도 탄지로 각성 awakening · 히노카미 카구라 사양전신
- [종류] 피해무효화: stat_mod → survival
- [새로 생김] 지연버프 [아군(공격형)] immediate 25

### 카일 6성 basic · 기본 공격
- [새로 생김] damage [단일 적군] on_basic_count/2 atk130x1
- [확률] 버프해제: 100 → 30

### 카일 6성 skill1 · 철쇄폭압
- [새로 생김] bonus [단일 적군 (강자 주시)] immediate atk65x1

### 카일 6성 skill2 · 사슬의 무덤
- [새로 생김] bonus [단일 적군 (강자 주시)] immediate atk65x1

### 카일 6성 passive · 소검쌍무
- [수치] 치명타확률증가: - → 27
- [수치] 피해무효화: - → 4
- [새로 생김] 강자주시 [공격력이 가장 높은 적군] always 
- [수치] damage: - → target_max_hp32x1

### 칼 헤론 6성 basic · 기본 공격
- [새로 생김] 고정피해 [단일 적군(전뢰의 표식 우선)] on_hit 

### 칼 헤론 6성 skill1 · 뇌광포
- [새로 생김] 관통 [적군 3명(전뢰의 표식 우선)] on_hit 
- [새로 생김] 고정피해 [적군 3명(전뢰의 표식 우선)] on_hit 

### 칼 헤론 6성 skill2 · 청천벽력·개(改)
- [확률] 감전: 35 → 30
- [새로 생김] 고정피해 [모든 적군] on_hit 

### 칼 헤론 6성 passive · 쌍창의 달인
- [발동] 피해면역: condition(글) → on_battle_start
- [수치] 치명타피해증가: - → 31
- [새로 생김] 물리피해량증가 [모든 아군] on_battle_start 19
- [새로 생김] 효과저항증가 [모든 아군] on_battle_start 31
- [대상] 받는회복량감소: ally/all/5 → enemy/all/5
- [수치] 받는회복량감소: - → 52
- [새로 생김] 전뢰의표식 [공격력이 가장 높은 적군] on_battle_start 
- [사라짐] 받는회복량감소 [모든 적군] always 
- [사라짐] 표식:전뢰의표식 [모든 적군] condition(글) 

### 코쵸우 시노부 6성 basic · 기본 공격
- [종류] 독축적: stat_mod → custom

### 코쵸우 시노부 각성 basic · 기본 공격
- [종류] 독축적: stat_mod → custom

### 코쵸우 시노부 6성 skill1 · 벌레의 호흡 봉아의 춤 참된 휘어짐
- [새로 생김] 극독 [단일 적군(중독 보유 우선)] immediate 30
- [사라짐] damage [단일 적군] immediate atk340x1

### 코쵸우 시노부 각성 skill1 · 벌레의 호흡 봉아의 춤 참된 휘어짐
- [새로 생김] 극독 [단일 적군(중독 보유 우선)] on_hit 30
- [새로 생김] 피해량증가 [단일 적군(중독 보유 우선)] on_hit 340

### 코쵸우 시노부 6성 skill2 · 벌레의 호흡 잠자리의 춤 복안 육각
- [종류] 버프차단: stat_mod → custom
- [발동] 버프차단: on_hit → immediate
- [사라짐] damage [적군] immediate atk98x6
- [사라짐] 극독 [적군] on_hit 30

### 코쵸우 시노부 각성 skill2 · 벌레의 호흡 잠자리의 춤 복안 육각
- [종류] 버프차단: stat_mod → custom
- [새로 생김] 피해량증가 [적군 1명(전열 우선)] on_hit 98

### 코쵸우 시노부 6성 passive · 벌레의 호흡
- [새로 생김] 독축적 [자신] on_hit_received_count/2 
- [새로 생김] 회복 [자신] on_hit_received_count/2 35
- [사라짐] 부활 [자신] on_death 100
- [사라짐] 받는회복량감소 [모든 아군] always 
- [사라짐] 자신이적의공격2회적중당할시,독축적1중첩 [자신] condition(글) 
- [사라짐] 아군이스킬2회발동시시전자마법공격력의30%만큼생명력회복 [모든 아군] condition(글) 30
- [사라짐] 극독 [모든 적군] on_death 100

### 코쵸우 시노부 각성 passive · 벌레의 호흡
- [새로 생김] 독축적 [자신] on_hit_received_count/2 
- [새로 생김] 회복 [자신] on_hit_received_count/2 35
- [새로 생김] 위장 [자신] condition:on_revive 
- [새로 생김] 회복 [모든 아군] condition:ally_skill_count:2 30
- [대상] 받는회복량감소: ally/all/5 → enemy/all/5
- [수치] 받는회복량감소: - → 52
- [새로 생김] 효과저항감소 [모든 적군] always 34
- [수치] 극독: 100 → 30
- [사라짐] 자신이적의공격2회적중당할시,독축적1중첩 [자신] condition(글) 
- [사라짐] 아군이스킬2회발동시시전자마법공격력의30%만큼생명력회복 [모든 아군] condition(글) 30

### 코쵸우 시노부 각성 awakening · 벌레의 호흡 지네의 춤 백족사복
- [발동] 극독: condition(글) → on_hit
- [종류] 독축적: stat_mod → custom
- [종류] 독축적: stat_mod → custom
- [종류] 버프차단: stat_mod → custom
- [종류] 독축적: stat_mod → custom

### 콜트 6성 skill1 · 빠르고, 멋있게.
- [종류] 폭탄: stat_mod → custom
- [수치] 폭탄: - → 120

### 콜트 6성 skill2 · 어때, 화려하지?
- [종류] 폭탄: stat_mod → custom
- [수치] 폭탄: - → 120
- [새로 생김] 폭탄폭파 [모든 적군] on_hit 

### 콜트 6성 passive · 방랑의 사냥꾼
- [새로 생김] 속공비례공격력증가 [자신] always 
- [수치] 효과적중증가: - → 34
- [사라짐] 효과적중증가 [모든 아군] always 

### 크리스 6성 skill1 · 어둠의 일격
- [발동] 보호막: immediate → on_kill
- [대상] 보호막: enemy/single/1 → self/self/1

### 크리스 6성 skill2 · 어둠의 속삭임
- [발동] 보호막: immediate → on_kill
- [대상] 보호막: enemy/all/5 → self/self/1

### 크리스 6성 passive · 영혼 흡수
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 부활 [자신] on_death 
- [새로 생김] 회복 [모든 아군] on_battle_start 20

### 클라한 6성 skill1 · 비호선풍
- [새로 생김] bonus [모든 적군] immediate atk100x1

### 클라한 6성 skill2 · 질풍 몰아치기
- [새로 생김] bonus [모든 적군] immediate atk115x1

### 클라한 6성 passive · 호랑이의 용맹
- [수치] 물리공격력증가: - → 33
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 회복 [자신] condition:on_enemy_death:1 30
- [사라짐] 물리공격력증가 [자신] always 

### 클레미스 6성 basic · 기본 공격
- [대상] 보호막: enemy/single/1 → ally/lowest_hp/1

### 클레미스 6성 skill1 · 완벽한 함정
- [사라짐] 지속회복 [모든 아군] immediate 15

### 클레미스 6성 skill2 · 섭리의 조율
- [새로 생김] 피해량감소 [모든 적군] immediate 16

### 클레미스 6성 passive · 신묘한 지능
- [새로 생김] 최대생명력비례막기확률증가 [자신] always 33
- [새로 생김] 아군역할지원 [자신] always 
- [대상] 공격력감소: ally/all/5 → enemy/all/5
- [수치] 공격력감소: - → 16
- [종류] 지속회복: passive_trigger → heal
- [수치] 지속회복: - → 15
- [사라짐] 공격력감소 [모든 아군] always 
- [사라짐] 막기확률증가 [자신] always 
- [사라짐] 막기확률증가 [자신] always 

### 키리엘 6성 skill1 · 레굴루스
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → self/self/1

### 키리엘 6성 passive · 별의 축제
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [새로 생김] 속공비례공격력증가 [자신] always 
- [새로 생김] 마법피해량증가 [모든 아군] always 20
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] condition(글) 135
- [사라짐] 피해량증가 [모든 아군] always 

### 태오 6성 passive · 까마귀 눈동자
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [수치] 치명타확률증가: - → 27
- [새로 생김] 부활 [자신] on_death 
- [발동] callSkill: on_death → condition:on_enemy_death:4
- [새로 생김] 턴제버프감소 [모든 적군] on_battle_start 2
- [새로 생김] damage [모든 적군] on_battle_start atk90x2
- [새로 생김] 물리공격력증가 [자신] on_battle_start 39
- [사라짐] 불사시효과 [자신] condition(글) 39

### 토미오카 기유 6성 basic · 기본 공격
- [대상] 회복: enemy/single/1 → self/self/1

### 토미오카 기유 각성 basic · 기본 공격
- [대상] 회복: enemy/single/1 → self/self/1

### 토미오카 기유 6성 skill2 · 물의 호흡 제10형 생생유전
- [대상] 회복: enemy/all/5 → ally/all/5
- [종류] 피해무효화: stat_mod → survival

### 토미오카 기유 각성 skill2 · 물의 호흡 제10형 생생유전
- [대상] 회복: enemy/all/5 → ally/all/5
- [종류] 피해무효화: stat_mod → survival

### 토미오카 기유 6성 passive · 물의 호흡
- [새로 생김] 방어력비례막기확률증가 [자신] always 3
- [새로 생김] 고통감내 [자신] always 
- [새로 생김] 쿨타임증가면역 [자신] on_battle_start 
- [새로 생김] 방호 [아군 후열(만능형)] always 
- [수치] 방어력증가: - → 24
- [발동] 디버프해제: condition(글) → on_hit_received_count/4
- [수치] 디버프해제: 4 → 1
- [새로 생김] 각성게이지증가 [모든 아군] on_hit_received_count/4 10
- [새로 생김] 치명타확률감소 [모든 적군] always 23
- [사라짐] 막기확률증가 [자신] always 
- [사라짐] 쿨타임증가 [자신] condition(글) 3
- [사라짐] 버프해제 [모든 아군] condition(글) 4

### 토미오카 기유 각성 passive · 물의 호흡
- [새로 생김] 방어력비례막기확률증가 [자신] always 3
- [새로 생김] 고통감내 [자신] always 
- [새로 생김] 쿨타임증가면역 [자신] on_battle_start 
- [새로 생김] 방호 [아군 후열(만능형)] always 35
- [수치] 방어력증가: - → 24
- [발동] 디버프해제: condition(글) → on_hit_received_count/4
- [수치] 디버프해제: 4 → 1
- [새로 생김] 각성게이지증가 [모든 아군] on_hit_received_count/4 10
- [새로 생김] 치명타확률감소 [모든 적군] always 23
- [사라짐] 막기확률증가 [자신] always 
- [사라짐] 쿨타임증가 [자신] condition(글) 3
- [사라짐] 버프해제 [모든 아군] condition(글) 4

### 토미오카 기유 각성 awakening · 물의 호흡 제11형 잔잔한 물결
- [새로 생김] 반점 [자신] immediate 30
- [종류] 피해면역: stat_mod → survival

### 트루드 6성 basic · 기본 공격
- [대상] 회복: enemy/single/1 → self/self/1

### 트루드 6성 skill1 · 한 방이면 끝!
- [종류] 행동제어면역: stat_mod → survival
- [종류] 행동제어면역: stat_mod → survival

### 트루드 6성 skill2 · 놀아 볼까!
- [수치] 치명타피해증가: 28 → 37
- [사라짐] 치명타피해증가 [모든 적군] on_hit 37

### 트루드 6성 passive · 전투의 희열
- [새로 생김] 고통감내 [자신] always 
- [수치] 막기확률증가: - → 60
- [사라짐] 막기확률증가 [자신] always 

### 팔라누스 6성 basic · 기본 공격
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [새로 생김] 방어무시 [단일 적군] on_hit 65
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [대상] 회복: enemy/single/1 → ally/all/5
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [발동] 표식:에네르게이아의포화: on_hit → on_battle_start
- [수치] 표식:에네르게이아의포화: - → 100

### 팔라누스 6성 skill1 · 강고한 검격
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [발동] 표식:에네르게이아의포화: on_hit → on_battle_start
- [수치] 표식:에네르게이아의포화: - → 100
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [새로 생김] 방어무시 [모든 적군] on_hit 65
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [대상] 회복: enemy/all/5 → ally/all/5

### 팔라누스 6성 skill2 · 작전명 : 섬멸
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [발동] 표식:에네르게이아의포화: on_hit → on_battle_start
- [수치] 표식:에네르게이아의포화: - → 100
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [새로 생김] 방어무시 [모든 적군] on_hit 65
- [종류] 표식:에네르게이아의포화: stat_mod → custom
- [수치] 표식:에네르게이아의포화: - → 100
- [대상] 회복: enemy/all/5 → ally/all/5

### 팔라누스 6성 passive · 지휘관의 저력
- [새로 생김] 공격력비례받는피해량감소증가 [자신] always 1.5
- [발동] 권능: condition(글) → on_battle_start
- [종류] 생명력교환: stat_mod → hp_swap
- [발동] 생명력교환: condition(글) → condition:on_authority
- [대상] 생명력교환: self/self/1 → enemy/highest_hp/1
- [발동] 디버프해제: condition(글) → on_battle_start
- [새로 생김] 피해면역 [자신] on_battle_start 
- [사라짐] 효과추가:피해면역 [자신] condition(글) 

### 프레이야 6성 skill1 · 고결한 금풍
- [발동] 방어력감소: condition(글) → on_hit

### 프레이야 6성 skill2 · 금빛 검우
- [새로 생김] 신성 [모든 적군] on_hit 
- [발동] 생명력전환: condition(글) → on_hit

### 프레이야 6성 passive · 아름다운 지배자
- [새로 생김] 축복 [자신] always 25
- [발동] 피해무효화: always → on_battle_start
- [수치] 피해무효화: - → 3
- [발동] 보호막: condition(글) → on_battle_start
- [수치] 보호막: 50 → 160
- [새로 생김] 신성 [자신] on_attack_count/1 
- [수치] 효과적중증가: - → 37
- [사라짐] 신성1회중첩 [자신] on_attack_count/1 
- [사라짐] 효과적중증가 [모든 아군] always 

### 플라튼 6성 basic · 기본 공격
- [수치] 공격력감소: 9 → 7
- [새로 생김] 공격력감소 [단일 적군] on_hit 9

### 플라튼 6성 skill1 · 심판대행
- [대상] 회복: enemy/all/5 → self/self/1

### 플라튼 6성 skill2 · 이계의 빛
- [발동] 버프해제: on_hit → immediate
- [발동] 생명력전환: condition(글) → immediate

### 플라튼 6성 passive · 네스트라의 가호
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 165
- [새로 생김] damage [모든 적군] on_hit_received_count/4 fixed1100+def190x1

### 하연 6성 skill1 · 귀결박
- [발동] 출혈: condition(글) → on_hit

### 하연 각성 skill1 · 귀결박
- [발동] 출혈: condition(글) → on_hit

### 하연 6성 skill2 · 봉월문
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] 턴제버프증가 [모든 아군] immediate 2
- [종류] 피해면역: stat_mod → survival
- [사라짐] 버프해제 [모든 아군] on_hit 2

### 하연 각성 skill2 · 봉월문
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] 턴제버프증가 [모든 아군] immediate 2
- [종류] 피해면역: stat_mod → survival
- [사라짐] 버프해제 [모든 아군] on_hit 2

### 하연 6성 passive · 심연의 고행자
- [새로 생김] 아군역할지원 [자신] always 
- [새로 생김] 엄호 [자신] always 
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 22
- [종류] 생명력교환: stat_mod → hp_swap
- [발동] 생명력교환: condition(글) → condition:on_authority
- [대상] 생명력교환: ally/all/5 → enemy/highest_hp/1
- [종류] 회복불가: heal → stat_mod
- [발동] 회복불가: condition(글) → condition:on_authority
- [대상] 회복불가: ally/all/5 → enemy/highest_hp/1
- [종류] 버프차단: stat_mod → custom
- [발동] 버프차단: condition(글) → condition:on_authority
- [대상] 버프차단: ally/all/5 → enemy/highest_hp/1
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] condition(글) 135

### 하연 각성 passive · 심연의 고행자
- [새로 생김] 아군역할지원 [자신] always 
- [새로 생김] 엄호 [자신] always 
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] condition:on_authority 135
- [새로 생김] 각성게이지증가 [자신] condition:on_ally_death:1 11
- [새로 생김] 각성게이지증가 [자신] condition:on_enemy_death:1 11
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 22
- [종류] 생명력교환: stat_mod → hp_swap
- [발동] 생명력교환: condition(글) → condition:on_authority
- [대상] 생명력교환: ally/all/5 → enemy/highest_hp/1
- [종류] 회복불가: heal → stat_mod
- [발동] 회복불가: condition(글) → condition:on_authority
- [대상] 회복불가: ally/all/5 → enemy/highest_hp/1
- [종류] 버프차단: stat_mod → custom
- [발동] 버프차단: condition(글) → condition:on_authority
- [대상] 버프차단: ally/all/5 → enemy/highest_hp/1
- [사라짐] 시전자마법공격력의135%만큼보호막 [자신] condition(글) 135

### 하연 각성 awakening · 봉천문
- [대상] 쿨타임감소: ally/single/1 → ally/all/5
- [발동] 쿨타임증가: on_hit → immediate
- [대상] 쿨타임증가: ally/all/5 → enemy/all/5
- [종류] 버프차단: stat_mod → custom
- [발동] 버프차단: on_hit → immediate

### 관우 6성 skill2 · 진두지휘
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] 아군에게해제가능한디버프가있어야사용 [모든 아군] immediate 
- [종류] 피해면역: stat_mod → survival
- [사라짐] 버프해제 [모든 아군] on_hit 2

### 관우 6성 passive · 만인지적
- [발동] 감전면역: condition(글) → on_battle_start
- [새로 생김] 물리피해량증가 [아군 후열] on_battle_start 20
- [새로 생김] 물리피해량증가 [아군 후열] on_attack_count/2 20
- [사라짐] damage [아군 후열] on_attack_count/2 

### 녹스 각성 basic · 기본 공격
- [대상] 회복: enemy/single/1 → self/self/1

### 녹스 6성 skill1 · 지옥의 방패
- [종류] 피해면역: stat_mod → survival
- [새로 생김] 도발 [자신] immediate 
- [수치] 지속회복: 15 → 20
- [사라짐] 지속회복 [아군 3명] immediate 15

### 녹스 각성 skill1 · 지옥의 파동
- [종류] 피해면역: stat_mod → survival
- [새로 생김] 도발 [자신] immediate 
- [발동] 즉사: on_hit → immediate

### 녹스 각성 passive · 심연의 저주
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 각성게이지증가 [자신] condition:on_enemy_death:1 10

### 녹스 각성 awakening · 심연의 검풍
- [대상] 쿨타임감소: ally/single/1 → ally/all/5

### 니아 6성 skill2 · 시간 조작
- [수치] 쿨타임증가: 16 → 19
- [확률] 쿨타임증가: 100 → 60

### 니아 6성 passive · 예비 전력
- [발동] 보호막: condition(글) → on_battle_start
- [수치] 보호막: 160 → 200
- [수치] 효과적중증가: - → 49
- [사라짐] 효과적중증가 [자신] always 

### 데이지 6성 skill1 · 비화선
- [수치] damage: atk330+target_max_hp20x1 → atk330x1
- [새로 생김] damage [적군 1명] immediate target_max_hp20x1

### 데이지 6성 skill2 · 불나비
- [수치] 마법공격력증가: 27 → 33
- [사라짐] 마법공격력증가 [모든 적군] on_hit 33

### 데이지 6성 passive · 기민한 움직임
- [발동] 석화면역: condition(글) → on_battle_start
- [대상] 마법공격력증가: ally/all/5 → ally/highest_atk/2
- [수치] 마법공격력증가: - → 27
- [사라짐] 마법공격력증가 [모든 아군] always 

### 돼오 6성 basic · 기본 공격
- [대상] damage: enemy/single/1 → self/self/1
- [발동] 출혈: on_hit → immediate
- [대상] 출혈: enemy/single/1 → self/self/1

### 돼오 6성 skill2 · 진수성참
- [새로 생김] bonus [적군 3명] immediate atk65x1
- [대상] 회복: enemy/n_random/3 → ally/all/5

### 돼오 6성 passive · 상회대표
- [발동] 침묵면역: condition(글) → on_battle_start
- [새로 생김] 7첩반상 [모든 아군] on_attack_count/1 5
- [사라짐] 추격효과 [모든 아군] on_attack_count/1 

### 루리 6성 skill1 · 근거리 연사
- [새로 생김] bonus [적군 3명] immediate atk35x1

### 루리 6성 skill2 · 폭격 지원
- [새로 생김] bonus [적군 3명] immediate atk130x1

### 루리 6성 passive · 뒷거래
- [새로 생김] 마법피해량증가 [자신] always 29
- [수치] 약점공격확률증가: - → 39
- [새로 생김] 마법공격력증가 [자신] on_skill_count/1 95
- [새로 생김] 회복 [자신] on_skill_count/1 95
- [사라짐] 피해량증가 [자신] always 
- [사라짐] 피해량증가 [자신] always 
- [사라짐] 약점공격확률증가 [자신] always 
- [사라짐] 자신이스킬1회발동시마법공격력증가95%만큼생명력회복 [자신] on_hit 95

### 룩 6성 basic · 기본 공격
- [수치] damage: atk50+caster_max_hp14x1 → atk60+caster_max_hp14x1

### 룩 6성 passive · 공성 방패
- [수치] 막기확률증가: - → 23
- [종류] 감쇄: custom → stat_mod
- [수치] 감쇄: 16 → 20
- [사라짐] 막기확률증가 [모든 아군] always 

### 리나 6성 skill1 · 행진가
- [수치] 회복: 24 → 21
- [수치] 지속회복: 15 → 24

### 리나 6성 skill2 · 따뜻한 울림
- [수치] 피해량증가: 23 → 28
- [발동] 방어력감소: on_hit → immediate

### 리나 6성 passive · 불협화음
- [수치] 효과저항증가: - → 34
- [발동] 보호막: condition(글) → on_battle_start
- [수치] 보호막: 39 → 45
- [사라짐] 효과저항증가 [모든 아군] always 

### 미호 6성 passive · 호시탐탐
- [종류] 흡혈: passive_trigger → heal
- [수치] 흡혈: - → 20
- [새로 생김] 약점공격피해량증가 [모든 아군] always 23
- [발동] 권능: condition(글) → on_battle_start
- [새로 생김] 회복 [자신] on_battle_start 30
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 회복추가:최대생명력의30%만큼생명력회복 [자신] condition(글) 30

### 발리스타 6성 skill1 · 죽음의 그림자
- [새로 생김] 협공확률증가 [자신] immediate 28

### 발리스타 6성 passive · 사신의 딸
- [새로 생김] 협공 [자신] always 
- [발동] damage: on_attack_count/3 → on_battle_start
- [대상] damage: enemy/n_random/3 → enemy/single/1
- [수치] damage: - → atk100x1
- [새로 생김] damage [적군 3명] on_attack_count/3 fixed1285x1

### 백각 6성 basic · 기본 공격
- [새로 생김] 중독 [단일 적군] on_hit 6

### 백각 6성 skill1 · 백각환독
- [새로 생김] 중독 [단일 적군] on_hit 6

### 백각 6성 skill2 · 마신주령
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [단일 적군] on_hit 1

### 백각 6성 passive · 어둠의 주술
- [발동] 피해면역: condition(글) → on_battle_start
- [새로 생김] 회복 [모든 아군] on_attack_count/2 32
- [사라짐] 시전자마법공격력의32%만큼생명력회복 [모든 아군] on_attack_count/2 32

### 백룡 6성 passive · 전설의 부활
- [수치] 치명타확률증가: - → 33
- [새로 생김] 방어무시효율증가 [자신] always 10
- [새로 생김] 무도의경지 [자신] always 29
- [사라짐] 치명타확률증가 [자신] always 

### 벨리카 6성 basic · 기본 공격
- [대상] 쿨타임감소: ally/single/1 → ally/all/5

### 벨리카 각성 basic · 기본 공격
- [수치] damage: atk115x1 → atk120x1
- [새로 생김] bonus [단일 적군] immediate atk115x1

### 벨리카 6성 skill1 · 메테오
- [수치] damage: atk50x1 → atk120x1
- [새로 생김] bonus [모든 적군] immediate atk50x1

### 벨리카 각성 skill1 · 메테오
- [수치] damage: atk235x1 → atk80x1
- [새로 생김] bonus [모든 적군] immediate atk235x1

### 벨리카 6성 skill2 · 어둠의 환영
- [새로 생김] bonus [모든 적군] immediate atk55x1

### 벨리카 각성 skill2 · 어둠의 환영
- [수치] damage: atk270x1 → atk95x1
- [새로 생김] bonus [모든 적군] immediate atk270x1

### 벨리카 6성 passive · 흑월의 축복
- [수치] 치명타확률증가: - → 33
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 마법피해량증가 [모든 아군] always 31
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 치명타확률증가 [자신] always 
- [사라짐] 피해량증가 [모든 아군] always 

### 벨리카 각성 passive · 흑월의 축복
- [새로 생김] 탑의관용 [자신] always 
- [수치] 치명타확률증가: - → 45
- [발동] 보호막: condition(글) → on_battle_start
- [발동] 쿨타임감소: on_death → condition:on_enemy_death:1
- [수치] 피해량증가: - → 28
- [수치] 치명타피해증가: - → 67

### 벨리카 각성 awakening · 마녀의 그림자
- [발동] 생명력전환: condition(글) → on_hit

### 비담 6성 skill2 · 태전포화
- [새로 생김] 출혈폭발 [적군 3명] on_hit 120
- [사라짐] damage [적군 3명] on_hit 

### 비담 6성 passive · 화랑의 후예
- [새로 생김] 물리피해량증가 [자신] on_skill_count/1 35
- [새로 생김] 회복 [자신] on_battle_start 55
- [사라짐] 피해량증가 [자신] always 
- [사라짐] damage [자신] on_skill_count/1 

### 세인 6성 passive · 악마의 힘
- [새로 생김] 마법감쇄 [자신] always 29
- [수치] 치명타확률증가: - → 41
- [대상] damage: self/self/1 → enemy/single/1
- [수치] damage: - → atk100x1
- [사라짐] 치명타확률증가 [자신] always 

### 소교 6성 skill1 · 우후죽순
- [발동] 디버프해제: condition(글) → immediate
- [새로 생김] damage [단일 적군] immediate atk215x1
- [사라짐] 버프해제 [단일 적군] on_hit 2

### 소교 6성 skill2 · 호접지몽
- [대상] 마법공격력증가: ally/n_random/2 → ally/highest_atk/2
- [수치] 마법공격력증가: 25 → 31
- [사라짐] 마법공격력증가 [단일 적군] on_hit 31

### 소교 6성 passive · 전장의 공주
- [발동] 마비면역: condition(글) → on_battle_start
- [새로 생김] 보호막 [모든 아군] on_skill_count/1 45
- [새로 생김] 마법피해량증가 [자신] always 29
- [사라짐] 시전자마법공격력의45%만큼보호막 [모든 아군] on_skill_count/1 45
- [사라짐] 피해량증가 [자신] always 
- [사라짐] 피해량증가 [자신] always 

### 아라곤 6성 basic · 기본 공격
- [대상] 쿨타임감소: ally/single/1 → self/self/1

### 아라곤 6성 passive · 노장의 위엄
- [새로 생김] 회복 [자신] on_battle_start 45
- [대상] 공격력감소: ally/all/5 → enemy/all/5
- [수치] 공격력감소: - → 13

### 아멜리아 6성 skill1 · 통행금지
- [대상] 보호막: enemy/n_random/3 → self/self/1
- [새로 생김] 진탕 [적군 3명] on_hit 

### 아멜리아 6성 passive · 첨단 나노 슈트
- [수치] 효과적중증가: - → 49
- [대상] 보호막: self/self/1 → ally/n_random/2
- [대상] 디버프해제: self/self/1 → ally/n_random/2
- [사라짐] 효과적중증가 [자신] always 
- [사라짐] 버프해제 [자신] on_death 3

### 에스파다 6성 skill1 · 정화탄
- [수치] 마법취약: 26 → 33
- [사라짐] 마법취약 [단일 적군] on_hit 26

### 에스파다 6성 skill2 · 신의 심판
- [새로 생김] bonus [단일 적군] immediate target_max_hp26x1
- [새로 생김] 마력정화 [단일 적군] on_hit 
- [수치] damage: atk515+target_max_hp26x1 → atk515x1

### 에스파다 6성 passive · 마력 정화
- [새로 생김] 마력정화 [자신] on_battle_start 
- [사라짐] 적1명사망시마력정화1중첩 [자신] on_death 
- [사라짐] 피해량증가 [자신] always 

### 엘리스 6성 passive · 나. 너. 로맨틱
- [새로 생김] 방어력증가 [모든 아군] on_battle_start 31
- [새로 생김] 회복 [자신] on_battle_start 10
- [사라짐] 나.너.로맨틱 [자신 / 아군] condition(글) 

### 유신 6성 passive · 신선의 가르침
- [발동] 피해면역: condition(글) → on_battle_start
- [수치] 효과적중증가: - → 34
- [사라짐] 효과적중증가 [모든 아군] always 

### 지크 6성 skill1 · 부숴버려!
- [새로 생김] 피해량감소 [단일 적군] on_hit 23

### 지크 6성 skill2 · 봉인해제!
- [대상] 회복: enemy/single/1 → ally/all/5
- [수치] 회복: 30 → 25

### 지크 6성 passive · 나만 믿어
- [발동] 기절면역: condition(글) → on_battle_start
- [발동] 물리공격력증가: always → on_battle_start
- [수치] 물리공격력증가: - → 23
- [종류] 물리공격력증가: passive_trigger → stat_mod
- [수치] 물리공격력증가: - → 27

### 차해인 6성 skill1 · 무희
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [적군 3명] on_hit 2

### 차해인 6성 skill2 · 검무
- [발동] 쿨타임감소: immediate → on_kill
- [대상] 쿨타임감소: ally/single/1 → self/self/1
- [새로 생김] bonus [적군 4명] immediate atk27x1
- [새로 생김] 피해량증가 [적군 4명] on_hit 7

### 차해인 6성 passive · 마나 감지
- [새로 생김] 쿨타임감소 [모든 아군] on_skill_count/1 15
- [사라짐] 효과적용확률증가 [모든 아군] always 28
- [사라짐] 스킬쿨타임감소15초 [모든 아군] on_skill_count/1 

### 챈슬러 6성 skill1 · 분쇄
- [수치] 방어력감소: 34 → 44
- [사라짐] 방어력감소 [단일 적군] on_hit 34

### 챈슬러 6성 skill2 · 대지 파괴
- [대상] damage: enemy/single/1 → enemy/n_random/3
- [새로 생김] 빗나감확률증가 [적군 3명(후열 우선)] on_hit 60

### 챈슬러 6성 passive · 위압감
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 165
- [새로 생김] 피해량감소 [모든 적군] always 13
- [새로 생김] damage [적군 3명] on_battle_start fixed1285x1

### 초선 6성 basic · 기본 공격
- [대상] 회복: enemy/single/1 → ally/lowest_hp/1

### 초선 6성 skill2 · 보호의 노래
- [발동] 턴제버프감소: on_hit → immediate
- [대상] 턴제버프감소: ally/n_random/2 → enemy/n_random/3
- [발동] 수면: on_hit → immediate

### 초선 6성 passive · 폐월의 미소
- [새로 생김] 최대생명력비례효과적중증가 [자신] always 5
- [발동] 보호막: condition(글) → on_battle_start
- [새로 생김] 보호막 [아군 2명(자신 제외)] on_basic_count/1 22
- [대상] 행동제어면역: self/self/1 → ally/n_random/2
- [사라짐] 효과적중증가 [자신] always 
- [사라짐] 시전자최대생명력의20%만큼보호막 [자신] on_basic_count/1 20

### 타카 6성 basic · 기본 공격
- [수치] damage: atk120x1 → atk55x1
- [새로 생김] bonus [단일적군] immediate atk45x1

### 타카 6성 skill2 · 죽음의 무도
- [새로 생김] bonus [적군 3명] immediate atk260x1

### 타카 6성 passive · 매의 발톱
- [새로 생김] 매의발톱 [적군 3명(공격력이 높은 순)] on_attack_count/2 
- [새로 생김] 피해무효화 [적군 3명(공격력이 높은 순)] on_battle_start 1
- [사라짐] 추격효과 [적군 3명(공격력이 높은 순)] on_attack_count/2 100
- [사라짐] damage [적군 3명(공격력이 높은 순)] on_skill_count/1 

### 파스칼 6성 skill1 · 어둠의 문
- [대상] 쿨타임초기화: ally/single/1 → self/self/1
- [종류] 피해무효화: stat_mod → survival

### 파스칼 6성 passive · 천자의 권능
- [수치] 마법공격력증가: - → 33
- [수치] 치명타피해증가: - → 40
- [사라짐] 권능 [자신] condition(글) 100
- [사라짐] 마법공격력증가 [자신] always 

### 노호 6성 skill1 · 잘못된 기록
- [발동] 생명력전환: condition(글) → immediate

### 노호 6성 passive · 칼보다 강한 펜
- [발동] 마법공격력증가: always → on_battle_start
- [수치] 마법공격력증가: - → 23

### 라니아 6성 basic · 기본 공격
- [수치] damage: atk120x1 → atk100x1
- [새로 생김] damage [단일 적군] immediate atk120x1

### 라쿤 6성 basic · 기본 공격
- [수치] damage: atk50+def60x1 → atk60+def70x1

### 라쿤 6성 skill2 · 오크킹의 함성
- [새로 생김] 도발 [자신] immediate 

### 레오 6성 skill2 · 사자의 포효
- [새로 생김] 피해량감소 [적군 3명] on_hit 13

### 레이 6성 skill1 · 쾌속살법
- [새로 생김] 중독 [모든 적군] on_hit 6
- [새로 생김] 관통 [모든 적군] on_hit 

### 레이 6성 passive · 은신
- [새로 생김] 물리공격력증가 [자신] on_battle_start 25
- [새로 생김] 위장 [자신] on_battle_start 

### 루시 6성 skill2 · 신내림
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [모든 아군] on_hit 2

### 루시 6성 passive · 영적능력
- [발동] 중독면역: condition(글) → on_battle_start
- [새로 생김] 회복 [자신] on_battle_start 92
- [사라짐] 회복추가:방어력의92%만큼생명력회복 [자신] on_skill_count/1 92

### 리 각성 basic · 기본 공격
- [대상] 쿨타임감소: ally/single/1 → ally/all/5

### 리 6성 skill1 · 금강불괴
- [새로 생김] 피해면역 [자신] immediate 
- [새로 생김] 도발 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 

### 리 각성 skill1 · 금강불괴
- [새로 생김] 피해면역 [자신] immediate 
- [새로 생김] 도발 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 

### 리 6성 skill2 · 패도멸악권
- [발동] 생명력전환: condition(글) → on_hit

### 리 각성 skill2 · 패도멸악권
- [발동] 생명력전환: condition(글) → on_hit

### 리 6성 passive · 응보의 진언
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 29
- [새로 생김] damage [반격 발동 시 단일 적군] on_battle_start atk50+caster_max_hp12x1
- [발동] 기절: condition(글) → on_battle_start
- [대상] 기절: self/self/1 → enemy/single/1
- [사라짐] 반격 확률 증가 [자신] always 

### 리 각성 passive · 응보의 진언
- [종류] 반격: passive_trigger → custom
- [발동] 반격: condition(글) → always
- [대상] 반격: enemy/attacker/1 → self/self/1
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 29
- [새로 생김] 물리감쇄 [아군 3명] always 20
- [새로 생김] 방호 [아군 후열 2명] always 35
- [새로 생김] damage [반격 발동 시 단일 적군] on_battle_start atk50+caster_max_hp12x1
- [발동] 기절: condition(글) → on_battle_start
- [대상] 기절: self/self/1 → enemy/single/1
- [사라짐] 반격 확률 증가 [자신] always 

### 리 각성 awakening · 파마염주공
- [새로 생김] 혼란 [적군 3명] on_hit 

### 링링 6성 skill1 · 기공탄
- [새로 생김] 피해량감소 [단일 적군] on_hit 20

### 링링 6성 passive · 순기흡공
- [수치] 효과적중증가: - → 25
- [사라짐] 효과적중증가 [모든 아군] always 

### 메이 6성 skill2 · 무차별 난사
- [새로 생김] 중독 [적군 3명] on_hit 6

### 메이 6성 passive · 허세
- [새로 생김] 물리피해량증가 [모든 아군] always 15
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 피해량증가 [모든 아군] always 

### 베인 6성 passive · 죽음 극복
- [새로 생김] 부활 [자신] on_death 

### 블랙로즈 6성 passive · 뛰어난 적응력
- [발동] 석화면역: condition(글) → on_battle_start
- [새로 생김] 회복 [자신] on_battle_start 90
- [사라짐] 회복추가:물리공격력의90%만큼생명력회복 [자신] on_skill_count/1 90

### 빅토리아 6성 passive · 해적왕의 위엄
- [발동] 마비면역: condition(글) → on_battle_start
- [새로 생김] 마비면역 [모든 아군] on_basic_count/1 
- [사라짐] 자신이기본공격1회발동시마비면역 [모든 아군] condition(글) 

### 사라 6성 skill2 · 악마의 키스
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/n_random/3
- [사라짐] 버프해제 [아군 3명] on_hit 2

### 샤오 6성 skill1 · 정기흡공
- [새로 생김] bonus [단일 적군] immediate atk180x1
- [대상] 보호막: enemy/single/1 → ally/all/5

### 샤오 6성 passive · 강시의 부적
- [발동] 즉사면역: condition(글) → on_battle_start
- [발동] 회복: condition(글) → on_battle_start
- [수치] 회복: 50 → 45

### 세라 6성 passive · 천둥의 그림자
- [수치] 치명타확률증가: - → 27
- [사라짐] 치명타확률증가 [자신] always 

### 소이 6성 passive · 정찰
- [새로 생김] 5인공격기감쇄 [모든 아군] always 15
- [수치] 효과적중증가: - → 40
- [사라짐] 효과적중증가 [자신] always 

### 스니퍼 6성 skill2 · 사형 선고
- [새로 생김] 사냥술 [단일 적군] on_hit 

### 스니퍼 6성 passive · 사냥술
- [새로 생김] 사냥술 [자신] condition:on_enemy_death:1 
- [사라짐] 적1명사망시사냥술1중첩 [자신] on_death 
- [사라짐] 피해량증가 [자신] always 

### 실비아 6성 passive · 빛나는 악령
- [발동] 마법공격력증가: always → on_battle_start
- [수치] 마법공격력증가: - → 31
- [새로 생김] 부활 [자신] on_death 

### 아리엘 6성 passive · 신의 은총
- [발동] 화상면역: condition(글) → on_battle_start
- [새로 생김] 마법피해량증가 [모든 아군] always 15
- [사라짐] 피해량증가 [모든 아군] always 
- [사라짐] 피해량증가 [모든 아군] always 

### 아수라 6성 skill1 · 정령의 대검
- [새로 생김] 집중공격 [단일 적군] on_hit 
- [사라짐] 방어력감소 [단일 적군] on_hit 29

### 아수라 6성 passive · 지혜의 눈동자
- [수치] 약점공격확률증가: - → 80
- [새로 생김] 보호막 [자신] on_skill_count/1 135
- [사라짐] 약점공격확률증가 [자신] always 
- [사라짐] 시전자마법공격력의115%만큼보호막 [자신] on_skill_count/1 115

### 에반 6성 passive · 의지
- [수치] 방어력증가: - → 18
- [발동] 기절면역: condition(글) → on_battle_start
- [사라짐] 방어력증가 [모든 아군] always 

### 유리 6성 skill2 · 마력의 구슬
- [새로 생김] bonus [단일 적군] immediate atk170x1

### 유리 6성 passive · 여우의 매력
- [수치] 치명타확률증가: - → 27
- [사라짐] 치명타확률증가 [자신] always 

### 유이 6성 skill1 · 축복의 선율
- [새로 생김] 물리피해량증가 [모든 아군] immediate 19
- [사라짐] 지속회복 [모든 아군] immediate 15

### 유이 6성 skill2 · 전장의 선율
- [발동] 부활: on_death → immediate
- [대상] 부활: ally/dead_ally/2 → ally/n_random/2

### 유이 6성 passive · 전장의 마에스트로
- [발동] 화상면역: condition(글) → on_battle_start
- [새로 생김] 자신 [모든 아군] on_battle_start 
- [새로 생김] 회복 [모든 아군] on_battle_start 22
- [사라짐] 회복추가:최대생명력의22%만큼생명력회복 [모든 아군] on_skill_count/1 22

### 유진호 6성 passive · 강철 근성
- [수치] 방어력증가: - → 18
- [발동] 침묵면역: condition(글) → on_battle_start
- [사라짐] 방어력증가 [모든 아군] always 

### 이주희 6성 skill1 · 자애의 마음
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/back_row/5
- [사라짐] 버프해제 [아군 3명] on_hit 1

### 이주희 6성 passive · 겁쟁이의 용기
- [발동] 출혈면역: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] on_skill_count/1 135
- [사라짐] 시전자마법공격력의115%만큼보호막 [자신] on_skill_count/1 115

### 제인 6성 basic · 기본 공격
- [새로 생김] 중독 [단일 적군] on_hit 6

### 제인 6성 skill1 · 암습
- [새로 생김] 중독 [단일 적군] on_hit 6

### 제인 6성 skill2 · 급소 강타
- [새로 생김] bonus [단일 적군] immediate atk190x1

### 조운 6성 skill2 · 회전 분열창
- [새로 생김] 피해면역 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 

### 조운 6성 passive · 호위기세
- [발동] 실명면역: condition(글) → on_battle_start
- [수치] 효과저항증가: - → 40
- [사라짐] 효과저항증가 [자신] always 

### 조커 6성 passive · 행운의 동전
- [수치] 치명타피해증가: - → 25
- [사라짐] 치명타피해증가 [모든 아군] always 

### 쥬피 6성 basic · 기본 공격
- [새로 생김] 중독 [단일 적군] on_hit 6

### 쥬피 6성 skill1 · 저격자세
- [새로 생김] 저격자세 [자신] immediate 
- [종류] 위장: stat_mod → survival
- [사라짐] damage [자신] immediate atk440x1

### 쥬피 6성 skill3 · 저격
- [새로 생김] bonus [단일 적군] immediate atk155x1

### 쥬피 6성 passive · 매의 눈
- [수치] 치명타피해증가: - → 40
- [사라짐] 치명타피해증가 [자신] always 

### 진 6성 basic · 기본 공격
- [수치] damage: atk100x1 → atk120x1

### 진 6성 skill1 · 진-파공권
- [수치] damage: atk145+fixed775x1 → atk145x1
- [새로 생김] damage [적군 3명] immediate fixed775x1

### 진 6성 passive · 수련의 성과
- [발동] 침묵면역: condition(글) → on_battle_start
- [수치] 치명타확률증가: - → 27

### 카론 6성 skill1 · 자연의 회복
- [대상] 회복: ally/lowest_hp/1 → ally/single/1

### 카론 6성 passive · 자연의 보호
- [발동] 출혈면역: condition(글) → on_battle_start
- [새로 생김] 보호막 [자신] on_skill_count/1 135
- [사라짐] 시전자마법공격력의115%만큼보호막 [자신] on_skill_count/1 115

### 카린 6성 skill1 · 회복
- [대상] 회복: ally/lowest_hp/1 → ally/single/1
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/single/1
- [사라짐] 버프해제 [생명력 최저 아군] on_hit 3

### 카린 6성 skill2 · 소생
- [발동] 부활: on_death → immediate
- [대상] 부활: ally/dead_ally/1 → ally/single/1

### 캐티 6성 passive · 날카로운 손톱
- [발동] 물리공격력증가: always → on_battle_start
- [수치] 물리공격력증가: - → 31

### 클레오 6성 basic · 기본 공격
- [새로 생김] 중독 [단일 적군] on_hit 6

### 클레오 6성 skill1 · 맹독
- [새로 생김] 중독 [적군 3명] on_hit 6

### 클레오 6성 skill2 · 시선
- [수치] 석화: - → 60

### 클레오 6성 passive · 아테나의 저주
- [발동] 침묵면역: condition(글) → on_battle_start
- [새로 생김] 마법공격력증가 [자신] on_battle_start 31

### 클로에 6성 skill2 · 청소 시간
- [발동] 디버프해제: condition(글) → immediate
- [사라짐] 버프해제 [모든 아군] on_hit 2

### 클로에 6성 passive · 고양이 춤
- [발동] 감전면역: condition(글) → on_battle_start
- [새로 생김] 회복 [자신] on_battle_start 22
- [사라짐] 회복추가:최대생명력의22%만큼생명력회복 [자신] on_skill_count/1 22

### 풍연 6성 basic · 기본 공격
- [수치] damage: atk100x1 → atk120x1

### 풍연 6성 skill1 · 구음검격
- [수치] damage: atk155x1 → atk190x1

### 풍연 6성 skill2 · 이기어검
- [수치] damage: atk175x1 → atk210x1

### 풍연 6성 passive · 검의 결계
- [발동] 피해면역: condition(글) → on_battle_start
- [발동] 빙결면역: condition(글) → on_battle_start
- [수치] 치명타피해증가: - → 40

### 헤브니아 6성 skill1 · 검의 심판
- [수치] damage: atk120x1 → atk145x1

### 헤브니아 6성 passive · 마법 포착
- [수치] 물리공격력증가: - → 19
- [대상] 물리공격력증가: self/self/1 → ally/highest_atk/2
- [수치] 물리공격력증가: - → 25
- [사라짐] 물리공격력증가 [자신] always 

### 헬레니아 6성 skill1 · 하늘의 빛
- [발동] 디버프해제: condition(글) → immediate
- [대상] 디버프해제: ally/all/5 → ally/n_random/3
- [사라짐] 버프해제 [적군 3명] on_hit 2

### 헬레니아 6성 skill2 · 하늘의 방패
- [새로 생김] 피해면역 [자신] immediate 
- [새로 생김] 도발 [자신] immediate 
- [사라짐] 마법피해면역 [자신] immediate 
- [사라짐] 마법피해면역 [자신] immediate 

### 헬레니아 6성 passive · 발키리의 저력
- [새로 생김] 회복 [현재 생명력이 가장 낮은 아군 2명] on_hit_received_count/3 40
- [새로 생김] 방호 [아군 후열 2명] always 35
- [사라짐] 발키리의저력 [자신 / 아군] condition(글) 

### 호킨 6성 skill2 · 민첩한 라이더
- [새로 생김] 피해면역 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 
- [사라짐] 물리피해면역 [자신] immediate 
