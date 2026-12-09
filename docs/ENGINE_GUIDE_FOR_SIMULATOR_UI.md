# 새 전투 엔진 안내 — 시뮬레이터 화면·로그를 고치는 개발자(와 AI)용

> 처음 작성 2026-12-08 (PR 22) · **개정 2026-12-09 = main 통합 기준 (PR 26 + PR 27 + PR 28 giwook/dev)**
> (PR 24·25 반지 + PR 26 사망 반응·반격 + PR 27 평타 대기열·부활 순서 + PR 28 화면·승패 판정, 엔진 시간은 화면에 맞춤)
> 이 문서 하나만 읽고 시뮬레이터를 고칠 수 있게 쓴 **요약 지도**입니다. 자세한 규칙은 끝의 "더 읽을 문서"로.
> 무엇이 언제 바뀌었는지는 9절 "변경 이력"에 있습니다.

---

## 0. 먼저 지킬 것 (요약)

1. **엔진 코드는 `app/lib/simulator/battle/` 에 있습니다.** `battleEngine.ts` 는 10줄짜리 입구(`runNvsNBattle`, `Battle`)일 뿐입니다.
   예전 6,450줄 통짜 `battleEngine.ts` 를 기준으로 만든 코드·프롬프트·패치는 더 이상 맞지 않습니다. 파일 지도는 2절.
2. `app/lib/simulator-legacy/` 는 **비교용 보관본(구 엔진)** 입니다. 앱은 쓰지 않습니다. 엔진 동작을 바꾸면 **같은 변경을 legacy 에도** 넣고 `npm run sim:legacy` 로 두 엔진이 같은지 확인합니다 (8절).
3. **로그 글자·버프 분류·평타 대기열·시간은 엔진이 만듭니다.** 화면은 엔진이 준 값(`BattleEventLog`, `UnitMiniSnapshot`)을 그대로 보여 주고,
   - 스킬 설명 글을 화면에서 다시 정규식으로 읽어 수치를 만들지 마세요 (예전 로그 버그 `수정 결정 5%`, `피해 무효화 3% (99턴)`, `9997T` 의 원인).
   - **평타 대기열을 화면에서 흉내 내지 마세요.** 로그 줄의 `basicTurnQueue` 가 엔진 대기열 그대로입니다 (7-2절). 부활한 영웅을 맨 뒤로 보내는 것도 엔진이 이미 합니다.
4. 버프 아이콘 분류는 `lib/simulator/buffClass.ts` 한 곳에서 합니다 (자세히: `docs/BUFF_CLASSIFICATION.md`).
5. 엔진·DB 를 바꾸면 `npm run sim:check`(425판 회귀)와 `npm run sim:cases`(확정 순서 사례 35개)를 돌리고, 일부러 바꾼 거면 기준값 재저장 (8절).
6. **사용자가 인게임으로 확정한 규칙**(3~6절)은 엔진이 맞춰 둔 상태입니다. 화면 연출 때문에 엔진 순서·시간을 바꾸지 말고, 연출이 다르게 보여야 하면 화면에서만 처리하세요.

---

## 1. 데이터 흐름: DB → catalog → compiler → 전투

```
SQLite(D1) ──/api/simulator/catalog──▶ 브라우저 ──compileTeamSetup()──▶ CompiledTeamSpec ──new Battle()/runNvsNBattle()──▶ BattleResult
 heroes, hero_forms, hero_skills,          (한 번에 전부)        lib/simulator/compiler.ts                 lib/simulator/battle/*          logs[] + 사진
 effects, gear_sets, accessories,
 pets, decks, portal_meta(opTiming·dispelRules)
```

| 단계 | 파일 | 무엇을 하나 |
|---|---|---|
| DB | `app/drizzle/*.sql` (+ `scripts/start-local.mjs` 의 적용 순서) | 영웅·스킬·효과 원문과 **이미 분해된 op** 저장 |
| catalog | `app/app/api/simulator/catalog/route.ts` | 위 표 전부 + `opTiming`(발동 시점 덮어쓰기) + `dispelRules`(16절 해제 규칙) 를 JSON 하나로 |
| compiler | `lib/simulator/compiler.ts` `compileTeamSetup` | 덱(영웅·초월·장비·장신구·펫·진형·예약) → 영웅마다 **전투 카드**(`CompiledUnitSpec`): 최종 스탯, 스킬 카드(`CompiledSkillSpec`), 생존기(`CompiledSurvivalSpec`, **장신구 반지 덮어쓰기 포함** 5절), [상시] 패시브, **감시 묶음**(`watchGroups`) |
| 전투 | `lib/simulator/battle/battle.ts` `Battle` | `step()` 한 번 = 전투 시작 / 스킬 차례 하나 / 기본 공격 차례 하나 / 전투 끝 |

### 1-1. 스킬 원문 → op (사전 uop 분해)

스킬 한 줄 한 줄은 **op(micro-op)** 로 분해되어 DB 에 들어 있습니다. 엔진은 원문을 전투 중에 다시 읽지 않습니다.

| 칸 | 내용 | 만드는 곳 |
|---|---|---|
| `hero_skills.components_json` | 원문을 머리줄·대상·조건·효과 단위로 나눈 구조 | DB (나무위키 대조 반영) |
| `hero_skills.micro_ops_json` | **op 목록** (`EditableMicroOp`: `opKind`, `targetSide`·`targetSelector`, `triggerParam`(조건), `payload`(value·durationType·durationValue·maxStacks·unremovable·applyTimes…), `queueType` Pre/Interrupt/Enqueue) | 분해기 `lib/simulator/componentOpsDecoder.ts`(v3)를 `scripts/gen-component-ops-sql.mjs` 로 돌려 SQL 생성(0040). Dev-스킬 ops 탭·도감 Micro-Ops 편집기에서 손으로 고친 것은 `micro_ops_dirty`. macro 나누기 규칙은 `microOpsV2.ts` `MACRO_SPLIT_KEEP` |
| `effects.sub_ops_json` | **효과 사전 하위 op**: 효과 하나(수정 결정·운명의 실·폭탄…)가 터질 때·N개 모일 때 주는 것(grant) | `lib/simulator/effectSubOps.ts`, SQL 0046·0047 |
| `portal_meta` `op_timing` | op 하나의 발동 시점 덮어쓰기 | 포털 '발동 시점' 화면 (`opTiming.ts`, 저장 `opTimingStore.ts`) |
| `portal_meta` `dispel_rule_v1` | 효과 이름별 해제 가능/불가 덮어쓰기 (16절) | `dispelRules.ts`, `dispelRuleStore.ts`, `seed/dispel-rule.seed.json` |

compiler 가 op 를 두 갈래로 나눕니다.
- **시전 op**(조건 없음: 피해·버프·디버프·회복…) → 스킬 카드(`CompiledSkillSpec`) 칸. 스킬을 쓰면 `battle/skillOps.ts` 가 **op 처리기 표**(`skillOpTable.ts`)를 차례로 돌려 실행 단계를 만듭니다.
- **조건 op**('~시', 'N회 발동 시', 'HP N% 이하' …) → **감시 묶음**(`CompiledWatchGroup`). 전투 중 사건(적중·사망·부활·스킬 사용·해제…)이 방송되면 `opWatch.ts` 가 카운터를 세고 조건이 차면 실행합니다. 기본 발동 시점은 `opTiming.ts defaultWatchTiming` 한 곳에서 정합니다.
- 효과의 본체 규칙(만료·폭발·N개 소모)은 엔진 코드, "무엇을 얼마나 주는가"는 효과 사전 하위 op → 공통 실행기 `applyEffectGrants`(`battle/effectRules.ts`). 수치 우선순위 = op 칸(초월) > 스킬 부가효과 상세 > 사전 기본값.

---

## 2. 엔진 파일 구조 (지금 코드 기준)

### 2-1. 전투 상황 상자 `ctx` + install 방식

- `new Battle(params)` 가 **전투 상황 상자 `BattleContext`**(`battle/context.ts`, 유닛·로그·턴·난수·큐 등 전부)를 만들고, 기능별 파일의 `installXxx(ctx)` 를 차례로 불러 함수를 `ctx.<이름>` 에 등록합니다. 파일끼리는 import 대신 **`ctx.<이름>(…)` 으로 서로 부릅니다.**
  순서: effectRules → queue → log → mods → survival → recovery → dispel → gauge → counters → damage → transform → targeting → skillOps → skillExec → pets → turn.
- **큐·행동 정산은 하위 상자 `ctx.queue`**(`BattleQueue` 타입)에 따로 모여 있습니다: `ctx.queue.pushActionIrq`·`flushActionBatch`·`runSingleTurnQueue`·`runAtTiming`·`drainMacroEnd`·`queueDeathSettle`·`dropIfOwnerDied` 등. (예전 문서·패치의 `ctx.flushActionBatch` 같은 이름은 `ctx.queue.flushActionBatch`.)
- `ctx.hookRt` = opWatch·heroHooks 쪽에서 엔진을 부르는 창구(`enqueuePostAction`, `pushActionIrq`, `pushLog` …).
- `Battle.step()`: `start`(개전 큐) → [`skill` → `basic0` → `basic1`(여기서 턴 +1) → 턴 끝] 반복 → `end`. 각 칸 앞뒤로 `ctx.isBattleOver()` 확인.

### 2-2. `lib/simulator/battle/` 파일별 역할

| 파일 | 내용 (주요 함수) |
|---|---|
| `battle.ts` | `Battle` 클래스: 준비·`step()`·`runToEnd()`·결과 |
| `context.ts` | `BattleContext`·`BattleQueue`·`BattleQueueOp` 타입 (함수 본체 없음) |
| `battleStart.ts` | 개전 큐 (전투 시작 시 발동·시작 버프·첫 순서) `buildInitQueueOps` |
| `turnLoop.ts` | 스킬 차례 하나 `runSkillTurn`, 기본 공격 차례 하나 `runBasicTurn`(평타 대기열에서 다음 영웅) |
| `turn.ts` | 개인 턴 `runPersonalTurn`(턴 시작·평타·턴 종료), 스킬 고르기 `pickSkillForSide`, **평타 대기열** `refillBasicQueue`·`basicQueueOnDeath`·`basicQueueOnRevive`, **승패 판정** `isBattleOver`, 쿨 경과 `elapseCooldowns` |
| `queue.ts` | `ctx.queue.*`: 끼어들기·적재·**행동 정산 ①②③④**(`flushActionBatch`, 부활 순서 `REVIVE_RANK`)·**끼어든 행동 자기 적재**(`eqScopes`)·macro 끝 목록 `drainMacroEnd`·턴 큐 실행 `runSingleTurnQueue` |
| `skillExec.ts` | 스킬 실행 입구 `executeSkill`·`executeSkillBody`, 선언 `declareAttack`, **반격 판정** `judgeCounterOnStrike`, 조건 발동 스킬 `triggerFreeSkill` |
| `skillOps.ts` + `skillOpTable.ts` | 스킬 카드 → op 목록 `buildSkillMicroOps`, 처리기 표. 처리기 본체: `skillOpDamage.ts`(피해·같은 열 피해) · `skillOpSupport.ts`(부활·회복·보호막·해제·게이지 등) · `skillOpEnemy.ts`(적 버프 해제·출혈 폭발 등) · 공용 `skillOpRun.ts` |
| `skillBodyRun.ts` + `skillBodyTable.ts` | 끼어든 행동(연속 발동·반격·조건 발동)의 스킬 본문. 처리기 `skillBodySteps.ts`·`skillBodyDamage.ts` |
| `damage.ts` | 피해 적용·방호·링크 전이(`runTransfer`, macro 끝으로 미룸)·HP 감소 사건 `hpDropped` |
| `survival.ts` | 생존(부활·불사·불굴·권능) `scheduleSurvival`·`resetOnRevival`, 사망 −10% `applyDeathAwakeningLoss`, 부활 스킬 `reviveUnitBySkill` |
| `recovery.ts` | 회복 `applyHeal`, 보호막 `applyShield`(보호막 하나: 남은 수치보다 크면 덮어씀) |
| `mods.ts` | 버프·디버프 붙이기 `addFifoMod`(턴제·스택형) · `addPermMod`([상시]) |
| `dispel.ts` | 해제·턴 감소 (해제 불가 판정 `../dispelRules.ts isUndispellableMod`) |
| `effectRules.ts` | 효과 사전 하위 op 실행 `applyEffectGrants`, 우위·역류 등 고유 효과 |
| `counters.ts` | 수정 결정·악성 채무 피격 카운터 |
| `gauge.ts` | 쿨타임 증감·각성 게이지 `gainAwakening` |
| `targeting.ts` | 대상 고르기 `selectTargets` |
| `transform.ts` | 변신 |
| `pets.ts` | 펫·진형·오라 |
| `log.ts` | 로그 한 줄 `pushLog`, 재생 화면용 평타 대기열 `getCurrentBasicTurnQueue` |
| `unitState.ts` | 유닛 상태 만들기, 상태 사진 `buildSnapshot` |

### 2-3. `lib/simulator/` 의 그 밖 파일

| 파일 | 내용 |
|---|---|
| `compiler.ts` | 덱 → 전투 카드, 감시 묶음 `buildWatchGroups`, 장신구 반지 `applyRingOverrides` |
| `opWatch.ts` | 감시표(조건 발동): 사건 받기 → 카운터 → 시점별 실행(사망 반응 적재 포함) |
| `opTiming.ts` / `opClass.ts` | 발동 시점 값·기본 시점 `defaultWatchTiming` / op 종류(상태·자원·행동) |
| `heroHooks.ts` | 반격자 고르기 `pickCounterattacker`, 영웅 공통 사망 훅 등 |
| `formulas.ts` | 스탯·피해·효과 적중 확률 계산식 |
| `modText.ts` / `buffClass.ts` | 로그 글자 도우미 / 버프 배지 분류 |
| `simTypes.ts` | 타입·시간값 `DEFAULT_SIM_TUNING` |
| `pve/siegeData.ts`·`pve/siegeOps.ts`·`pve/siege.ts`·`pve/pveRules.ts` + `battle/pve.ts` | **PvE 공성전** (적군 데이터·팀 만들기·피해 규칙·라운드 진행, 9-7) |
| `playbackTimeline.ts` | **화면 재생 시간표**(2.5D 무대). 엔진 결과를 읽기만 함 (giwook/dev 에서 크게 바뀌는 중) |
| `engine.ts`·`types.ts`·`monteCarlo.ts`·`debugPresets.ts`·`prng.ts` 등 | 입구·옛 타입·반복 실행·디버그 덱·난수 |

---

## 3. 행동 로직과 순서

### 3-1. 한 판

`start(개전 큐)` → `(스킬 차례 1번 → 기본 공격 차례 2번 → 턴 +1)` 반복 → `end`.
스킬 차례는 선공·후공 팀이 번갈아, 기본 공격 차례는 **평타 대기열** 맨 앞 영웅 1명씩.

**시간**(`DEFAULT_SIM_TUNING`, `simTypes.ts`): 평타 차례 **2.0초**(`dtBasicSec`), 상태이상으로 행동 불가한 평타 차례 **1.0초**(`dtCcSkipSec`), 반격·엄호·협공·반응 공격·패시브 타격 **2.0초**(`dtCounterSec`, 평타와 같음), 쓸 스킬이 없어 넘기는 스킬 차례 0.1초(`dtSkipSec`), 스킬1 4.5초, 스킬2 5.0초, 각성 6.0초, 지속 피해·회복 틱 0.05초, 생존기 1.5초, 같은 열 분할 추가 피해 +1.0초, 시간 초과 210초.
> 평타 2.0초·행동 불가 1.0초는 **화면(playbackTimeline, PR 28)에 엔진을 맞춘 값**입니다 (사용자 2026-12-08). 화면 평타 = 선언 1.0 + 선행 0.05×N + 피해 1.0 이고, 선행 0.05초 블록은 엔진도 따로 더합니다. 화면 시계·쿨타임 표시는 로그의 `elapsedSec`(엔진 시간)를 기준으로 하세요. 엔진 값을 바꾸려면 사용자 확인 + 기준값 재저장이 필요합니다.

### 3-2. 평타 대기열 = 계속 도는 줄 (PR 27, 사용자 2026-12-08)

- 전투 시작 때 한 번 **속공 순**(같으면 무작위)으로 세웁니다. 전투 중 속공은 안 바뀌므로 다시 정렬하지 않습니다.
- 평타 친 영웅은 **맨 뒤로**.
- **사망하면 바로 빠지고**, 부활·불사·불굴·아군 부활 스킬로 **전장에 돌아온 순간 맨 뒤**에 들어갑니다 (돌아온 순서대로).
- 동시에 살아나면 **부활 → 불사 → 불굴**, 같은 종류는 **속공 높은 순 → 진형 번호 → 무작위**. (예전 '부활+위장(시노부) 먼저' 규칙은 **폐기**.)
- 평타로 죽였다 살아나면, 평타 친 영웅이 이미 맨 뒤로 갔으므로 살아난 영웅이 그 뒤.
- 코드: `turn.ts` `refillBasicQueue`·`basicQueueOnDeath`(사망 6곳에서 호출)·`basicQueueOnRevive`(`survival.ts resetOnRevival`), `turnLoop.ts runBasicTurn`.

### 3-3. 한 차례 = 블록의 연속 (`docs/ENGINE_RESOLUTION_ORDER.md`)

| # | 블록 | 생기는 것 |
|---|---|---|
| 0 | 턴 시작 (기본 공격 차례만) | 지속 회복 · 고통 감내 · 지속 피해 (틱 하나 = 행동 하나) |
| 1 | 선언 | '자기 공격 1회 발동 시' 효과, 스킬 각성 게이지 +45 |
| 2 | 타격 | 피해·적중·피격 판정, 피격·적중 카운터, **반격 판정**(3-6) |
| 2' | macro 끝 | 권능·권능 보호막 → 방호·링크 전이 피해 (`drainMacroEnd`) |
| 3 | 사망 판정 | 사망 확정(살아나는 사망 포함), 사망 −10%, 평타 대기열에서 빠짐 |
| 4 | **행동 정산 ①** 생존 (`settle_1`) | 부활 → 불사 → 불굴(같은 종류 속공 → 진형 → 무작위), '부활 시'·'자신 사망 시' 효과, CC 걸릴 시, 운명의 실·마력 고치 획득과 3개 소모 |
| 5 | **행동 정산 ②** 상태 반응 (`settle_react`) | **자신** 사망 시(시노부 극독), 해제 시 등 상태 변화 반응. ※ 남의 사망 반응은 여기 아님 → 8번 적재 |
| 6 | **행동 정산 ③** HP N% 이하·권능 후속 (`settle_hp`) | 'HP N% 이하' 발동, '권능 발동 시' 후속(생명력 교환 등). **항상 행동 끝** (피해 macro 가 더 남아도) |
| 7 | **행동 정산 ④** 연속 발동 (`settle_chain`) | 처치 시 연속 발동 (새 행동 → 1~7 반복) |
| 8 | 적재(EQ) | 'N회 발동/적중당할 시' 추가타, 반격·엄호·협공, 자원(각성 게이지), **다른 영웅(편 무관) '사망 시' 반응** — 등록 순서대로 |
| 9 | 턴 종료 (기본 공격 차례만) | 턴제 효과 −1, 기본 공격 게이지 +15 |

- 큐 두 종류: **끼어들기(IRQ)** = 맨 앞, **적재(EQ)** = 맨 뒤. 행동 하나가 끝나면 모은 반응을 `[행동 정산] ① … → ② … → ③ … → ④ …` 한 묶음으로 끼어들기 맨 위에 올립니다 (`ctx.queue.flushActionBatch`). 시점 값 예전 이름 `settle_2`(연속)·`settle_3`(반응)은 자동으로 새 이름으로 읽음.
- 같은 칸 안 순서: 속공 빠른 순 → 진형 순 → 아군/적군 → 사건 순 (① 의 살아나기만 위 부활 순서).
- op 종류(`opClass.ts`): **상태**(바로) / **자원**(적재) / **행동**(카운터형 = 적재, 사건형 = 끼어들기).

### 3-4. 사망 반응 = 그 사망을 낸 행동의 적재 (PR 26, 사용자 확정 B안)

- **다른 영웅이 죽어서 생기는 '사망 시' 반응은 편에 상관없이**, 그 사망을 일으킨 행동의 **적재(연속 발동 ④ 뒤)** 로 갑니다. 예: 윤건 2스로 3명 사망 → 윤건 연속 발동 → 파이 무효화 +3 → 바엘 '검은 밤의 탄식'(적군 4명 사망 시).
- 반응 주인이 그 사이에 죽었다 부활해도 반응은 유지됩니다.
- **끼어든 행동(연속 발동, '부활 시 청천벽력' 같은 사건형 조건 발동)은 자기 적재를 그 가지가 끝나면 바로** 처리하고 바깥 정산으로 돌아갑니다 (아일린 청천벽력 처치 → 태오 → 윤건 연속 발동). 적재에서 나간 행동(추가타·태오·반격)의 적재는 차례 적재 줄 끝 그대로.
- **자신 사망 시**만 예외로 정산 ② (연속 발동 앞).
- 코드: `opWatch.ts` `allyDeathLater` → `enqueuePostAction`, 끼어든 행동 자기 적재 = `queue.ts eqScopes`(`SCOPE_EQ`).
- 함께 고친 버그: '모아서 터지는 효과'(운명의 실·마력 고치) 판정이 스킬 전체 효과를 봐서 바엘의 다른 묶음까지 정산 ① 로 나가던 것 → 묶음 자기 op 만 봄.

### 3-5. HP N% 이하·권능 (PR 24)

- 권능·권능 보호막 = macro 끝. 'HP N% 이하'·'권능 발동 시' 후속 = **항상 행동 끝 ③** (스파이크 1스 첫 묶음 권능 → 둘째 묶음 맞고 사망 = 인게임과 같음).
- HP N% 위에서 한 번에 죽으면 'N% 이하' 발동 X, 횟수 소모 X.
- 같은 열 피해·효과는 **주 대상도 포함**(스파이크 1스·파이 2스).

### 3-6. 반격·엄호·협공 (PR 26)

- 반격·엄호·협공은 **보유 영웅만** 발동 (반격 = 밀리아·루디·제이브·리 등, 엄호 = 하연, 협공 = 쥬리·발리스타).
- 반격 판정은 **적중 순간**: 보유자의 아군 누구든 맞으면(보유자 본인이 안 맞아도) 그 행동의 첫 적중에서 편마다 한 번, 후보 = 그 편 살아 있는 보유자(CC 중 제외) 중 성공자 무작위 1명, 성공하면 바로 적재 등록 → 같은 타격의 막기 반응(아리스)보다 앞. 편당 차례 1회.
- **피격도 반격을 부름**: 조건 발동(청천벽력 같은 복제 스킬·추가타)은 적중이 아니라 상대 적중 스택(선란 귀면)은 안 쌓이지만 반격은 부릅니다. 연속 발동·반격 자체는 반격 X.
- 코드: `skillExec.ts judgeCounterOnStrike`, `heroHooks.ts pickCounterattacker`.

---

## 4. 행동 정산과 무관하게 알아 둘 규칙

- **보호막은 하나**: 새 보호막이 지금 남은 수치보다 크면 수치·턴·해제 속성을 전부 덮어씀 (해제불가 권능 보호막도 남은 수치가 낮으면 덮어써짐). `recovery.ts applyShield`.
- 사망하면 그 영웅이 걸어 둔 대기 항목(큐·자원)은 전부 제거 (`dropIfOwnerDied`). 감시 카운터는 부활해도 유지, 죽어 있는 동안 사건은 안 셈.
- 마지막 1명이 죽어도 부활·불사·불굴 대기 중이면 아직 전멸이 아님 (`sideStanding`).

---

## 5. 장신구 반지 덮어쓰기 (PR 24·25, compiler)

반지 생존기는 영웅 패시브와 겹쳐 적용되지 않습니다. **덮어쓰거나 무시**합니다 (`compiler.ts applyRingOverrides`).

| 반지 | 덮어쓰는 조건 | 덮어쓰면 |
|---|---|---|
| 권능 | 패시브 권능에 묶인 효과가 권능·권능 보호막뿐이고(실베스타 등) 반지 보호막 수치가 더 높을 때 → 수치·턴·해제불가 전부 반지 값. 생명력 교환·회복 등 다른 후속이 있으면(팔라누스 등) 반지 미적용. **미호만 예외**(회복 있어도 덮어씀) | '권능 발동 시' 묶음 제외 |
| 부활 | 반지 생명력 % ≥ 패시브 부활 % | '자신 부활 시'·'부활 발동 시' 묶음 **제외** |
| 불사 | 반지 턴 ≥ 패시브 불사 턴 | '불사 발동 시' 묶음 제외. 불사는 부활로 치지 않음 |
| (공통) | 패시브에 그 생존기가 없으면 반지 그대로 | — |

- 덮어써도 **그냥 '부활 시'**(선란 우위, 남이 부활해도 반응하는 종류)는 유지 = 선란 예외.
- 파이 6성 '부활 시 보호막' 옛 문구는 무시.
- 결과는 `CompiledSurvivalSpec.ringOverride` 로 남고, `buildWatchGroups` 가 위 묶음을 빼고 만듭니다. 사례 C24~C31.

---

## 6. 승패 판정 (사용자 확정 2026-12-08, PR 28 → main 통합)

| 경우 | 판정 |
|---|---|
| 한쪽 전멸 | 남은 쪽 승 |
| **동시 전멸** | **공격팀(ally) 승** — 무승부 없음 |
| 시간 초과(210초 또는 300턴) | **양쪽 다 불사·불굴 영웅만 남았을 때만** 남은 머릿수 많은 쪽 승. 그 밖에는 **HP 비율(현재/최대) 합**이 높은 쪽 승 |
| HP 비율 합도 같음 | 공격팀(ally) 승 |

- 시간 초과는 **차례 단위**로 판정합니다: 시간 초과 전에 나간 스킬은 시전 시간·후속 처리(정산·적재·턴 종료까지) 전부 끝낸 뒤 판정 (사례 C34).
- 코드: `turn.ts isBattleOver` (구 엔진 `simulator-legacy/battleEngine.ts` 도 같음). main 통합 때 PR 27 평타 대기열 함수와 PR 28 판정 함수를 둘 다 살렸습니다. `resultOutcome.winner` 타입의 `"draw"` 는 남아 있어도 더는 나오지 않습니다.

---

## 7. 엔진이 내보내는 것 (화면이 읽는 값)

### 7-1. 로그

`BattleResult.logs: BattleEventLog[]` — 한 줄 = 한 사건. 타입은 `simTypes.ts`.

| 칸 | 뜻 |
|---|---|
| `stepIdx`, `turn`, `elapsedSec` | 줄 번호, 턴 번호, 전투 시간(초, **엔진 시간 = 시간 초과 판정 기준**) |
| `kind` | `init` 전투 시작 · `turn_start` **차례 머리줄** · `declare` 선언/추가 행동 머리줄 · `skill`/`basic` 스킬·기본 공격 op · `counter`/`chain` 반격·연속 발동 · `passive_proc`/`pre_passive` 조건 발동(`[행동 정산]` 줄 포함) · `dot`/`hot` 지속 피해·회복·수정 결정 폭발 · `survival` 생존기·무효화 · `death` · `cc_skip` 행동 불가 · `turn_tick` 턴 종료 · `expire_proc` 만료 발동 · `end` |
| `queueSource` | `stage0`(Pre, 차례 본 흐름) · `interrupt` · `enqueue` |
| `depth` | 추가 행동(반격·연속 발동 등) 안쪽 깊이 → 들여쓰기 |
| `title` / `detail` | 제목 / 설명. **엔진이 다 만든 글자** |
| `effectNotes[]` | 줄 하나 안의 세부 처리 (`kind`: buff·debuff·blocked·dispel·survival·cd·superiority·heal) |
| `breakdowns[]` | 타격별 피해 계산 내역. **피해 숫자는 `receivedDamage`(받은 피해 = 보호막 흡수 + HP 피해, 남은 HP 를 넘는 초과분 포함)** 를 띄우세요. `finalHpLoss` 는 실제로 깎인 HP(초과분 제외), `shieldAbsorbed` 는 보호막이 막은 양 (9-6) |
| `queueTrace` | 지금 실행 op·남은 큐·이번에 들어간 끼어들기/적재 (라벨에 `[행동 정산①]`, `[적재] …`, `(사망 반응)` 등) |
| `skillMeta` | 스킬 이름·칸·효과 제목·컷인 여부 (2.5D 무대용) |
| `basicTurnQueue` | **평타 대기열 그대로** (0 = 다음 평타, 끝 = 맨 뒤). 7-2 참고 |
| `snapshot: UnitMiniSnapshot[]` | 그 줄 직후 전원 상태 사진 |

**로그 묶기 규칙**: 엔진은 차례마다 `turn_start` 줄(`[턴 시작] X 기본 공격 차례` / `[스킬 차례] X [스킬]`)을 **먼저** 찍습니다. 화면은 이 줄로만 상자를 새로 만들고, 나머지 줄은 전부 지금 상자에 넣으면 됩니다.
**사망 반응 줄 위치**: 3-4 규칙 때문에 '사망 시' 반응 줄은 사망 줄 바로 뒤가 아니라 **연속 발동 줄들 뒤**에 나옵니다. 컷인 창을 '사망 줄'에서 끊는 화면이라면 앞 행동의 사망·반응 줄이 다음 컷인 창에 묶이지 않게 확인하세요.

`UnitMiniSnapshot` 의 버프 관련 칸:

| 칸 | 뜻 |
|---|---|
| `fifoBadges[]` | 턴제·스택형 효과 목록, 걸린 순서. `undispellable`, `duration`(turn·stack·permanent), `turns`, `countLeft`·`countBasis`(hit 피격 / strike 타격), `stacks`, `stackable`, `turnReduceImmune` |
| `permanentBadges[]` | [상시] 효과(패시브·장신구·오라·고유 효과 중첩). 진형·펫은 빠짐 |
| `fieldBadges[]` | 진형·펫 (화면 그대로) |
| `nullifyHits` | 피해 무효화 남은 횟수 |
| `authorityAvailable`·`reviveAvailable`·`immortalityTurns`·`indomitableHits` | 권능·부활·불사·불굴 (반지로 덮어쓴 값 포함) |

분류 방법은 `docs/BUFF_CLASSIFICATION.md`.

### 7-2. 화면(재생) 쪽 주의 — main 통합 뒤 (해결됨)

- **평타 대기열 표시**: 해결됨. 통합 때 `battle/log.ts getCurrentBasicTurnQueue` 의 '방금 부활한 영웅 맨 뒤' 흉내(`revivedTailOrder`·`syncRevivedTail`)를 뺐고, 엔진 `ctx.basicQueue`(3-2) 순서를 그대로 내보냅니다. 화면에서 따로 부활 순서를 다시 만들지 마세요.
- **부활 동점 무작위**: 해결됨. PR 27 의 `queue.ts`(`tieKey`, `ctx.rng`) 하나만 남겼습니다.
- **시간**: 엔진 평타 2.0초·행동 불가 1.0초를 화면 값에 맞췄습니다 (3-1). 쿨타임·남은 시간·시간 초과 표시는 엔진 `elapsedSec` 를 쓰세요.

---

## 8. 시뮬레이터(엔진)를 고칠 때 순서

앱 폴더(`app/`)에서:

1. 엔진 코드는 `lib/simulator/battle/*`(또는 `compiler.ts`·`opWatch.ts` 등)에서 고칩니다. 함수 위치는 2절.
2. **같은 변경을 `lib/simulator-legacy/`** 에도 넣습니다 (구 엔진은 통짜 `battleEngine.ts` 라 위치만 다름). → `npm run sim:legacy` = ✅ 같음이어야 합니다. 반영 기록은 `lib/simulator-legacy/README.md`.
3. `npm run sim:check` → 기준값과 비교. 일부러 동작을 바꾼 거면 **`npm run sim:save -- --engine legacy`** 로 기준값을 다시 저장하고, 승자가 바뀐 판 수를 PR 에 적습니다.
4. `npm run sim:cases` → 사용자가 인게임으로 확정한 순서 사례(`scripts/order-cases/cases.ts`, C01~C35) 전부 통과. 새로 확정된 사례는 여기에 추가.
5. `node scripts/verify-replays.mjs`, `npx tsc --noEmit` (기존 오류 수가 기준, 늘면 안 됨).
6. 새 drizzle SQL 을 넣었으면 `scripts/start-local.mjs` 적용 목록(extraMigrations)에도 넣습니다 (sim 도구가 "연결 안 된 SQL" 경고).
7. 화면(`components/simulator/*`, `playbackTimeline.ts`)만 고친 경우 엔진 비교는 필요 없지만, **엔진 출력에서 값을 읽고 글자·순서를 다시 만들지 않기**(0절 3번).

`--dump <판 키>` 로 한 판 로그 전체를 `.tmp-sim-regression/` 에 꺼낼 수 있습니다 (README: `scripts/sim-regression/README.md`).

---

## 9. 변경 이력

### 9-1. PR 24·25 (main merge) — 권능 시점·반지

| 바뀐 것 | 내용 |
|---|---|
| HP N% 이하·권능 후속 | macro 끝 예외 없앰 → 항상 행동 끝 정산 ③. macro 끝 = 권능·권능 보호막 → 방호·링크 |
| 같은 열 피해 | 주 대상도 맞음 |
| 장신구 반지 | 5절 덮어쓰기 규칙, 덮어쓰면 자신 부활/불사·권능 후속 묶음 제거(그냥 '부활 시'는 유지). 사례 C22~C31 |

### 9-2. PR 26 (열림) — 사망 반응·반격

| 바뀐 것 | 내용 |
|---|---|
| 다른 영웅 사망 반응 | 정산 ② → 그 사망을 낸 행동의 적재(연속 발동 뒤), 편 무관. 자신 사망 시만 ② (3-4). 사례 C07 기대값 정정, C32 |
| 반격 | 조건 발동(복제 스킬·추가타)에 맞아도 반격 (적중 스택은 X). 사례 C33 |
| 바엘 묶음 버그 | 모아서 터지는 효과 판정을 묶음 자기 op 로 한정 |

### 9-3. PR 27 (열림, PR 26 위) — 평타 대기열·부활 순서

| 바뀐 것 | 내용 |
|---|---|
| 평타 대기열 | 매 바퀴 다시 세우던 줄 → 계속 도는 줄, 사망 시 빠지고 살아난 순간 맨 뒤 (3-2) |
| 동시 부활 순서 | 부활 → 불사 → 불굴, 같은 종류 속공 → 진형 → 무작위. '부활+위장 먼저'(시노부) 폐기 |
| 타임오버 | 나간 스킬은 후속까지 다 처리한 뒤 판정 (엔진 원래 그대로, 사례 C34) |
| 결과 | PR 26 대비 425판 중 로그·승자 75판 변경, 사례 C03 정정·C34·C35 |

### 9-4. PR 28 (giwook/dev) main 통합 — 승패 판정·시간

6절. 무승부 없음, 시간 초과 판정 변경. 평타 대기열·부활 순서는 PR 27 엔진 기준, 화면 흉내 코드 제거. 엔진 시간을 화면에 맞춤: 평타 차례 1.5→2.0초, 행동 불가 0.1→1.0초 (스킬 넘김 0.1초는 그대로). 이어서 반격·엄호·반응 공격도 1.5→2.0초 (사용자 2026-12-08). 패시브 조건 발동은 **피해가 있을 때만** 2.0초, 효과만 거는 묶음(시노부 사망 시 극독, 스쿨드 보호막 감소, 여포 공격형 편성 표식)은 0초. 불굴 강화·증가·해제 줄은 생존 시간 안 씀. 구 엔진도 같이 고치고 425판 기준값 다시 저장, 사례 35/35 통과.

### 9-5. PR 22 (main 3f4e3f9) — 로그·버프 표시

| 증상 | 원인 | 고침 |
|---|---|---|
| 수정 결정 폭발이 스킬 도중인데 `[턴 시작] 이브 기본 공격 차례` 상자로 뜸 | 화면 묶기가 `dot` 줄마다 새 상자 | 화면: `turn_start` 로만 상자. 엔진: 폭발 줄 제목 `[수정 결정 폭발] X` |
| `수정 결정 5% (피격 5회)`, `피해 무효화 3% (99턴)` | op 실행기가 모든 수치를 `%` 로 | `modText.ts describeModApply`: 수치 칸 뜻대로 (`피격 5회 뒤 폭발`, `피해 무효화 3회`, `+20% (2턴)`, 턴 ≥20 = `상시`) |
| `(성공률 51%)` 뜻 불명 | — | `저항됨 (확률 51%, 기본 65%)` (`formulas.ts computeStatusSuccessPct`) |
| `표식 … 9997T` | 상시 효과를 턴 9999 로 | 아이콘 4분류(BuffBadge), 턴 ≥20 = 상시 |
| 운명의 실·마력 고치 = 중첩 1개 | 규칙 오해 | 적중마다 해제가능 턴제 버프 하나씩, 3개 되는 순간 소모 (정산 ①) |
| 감쇄·혼란이 `상시` | 횟수 지속 미반영 | 피격 횟수제 `countLeft`, 혼란 = 타격 횟수 |
| 우위·독 축적·중첩형 디버프가 해제가능 | 고정 규칙 없음 | `dispelRules.ts`: 우위 해제불가·턴제, 중첩형 버프·디버프 해제불가(도트 제외) |
| 행동 정산 순서 | 사용자 규칙 변경 | ① 생존 → ② 상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동 |
| 그 밖 로그 글자 | — | 보호막 이름 `[스킬 이름] 보호막`, 이름 중복 제거, `맞힐 대상 없음`, 실제 N회, `쿨타임 초기화`, `감전 ×2`, `파이: 피해 무효화 → 남은 3회` |

### 9-6. 초과 피해(받은 피해) 표시·집계 (PR 33, 사용자 2026-12-09)

사용자 규칙: 피해가 남은 HP 를 넘어도 **받은 피해 전체**를 계산·표시한다. PVE 점수도 적을 넘치게 때린 초과분까지 점수에 넣는다.

| 무엇 | 기준 |
|---|---|
| 화면 피해 숫자, 피해 상세 칸, 로그 `총 N 피해`, 방호·링크 정산 합계, 오라·감전·빙결·빙극·마력 역류·수정 결정 줄 `(받은 피해 N)` | **받은 피해** (`receivedDamage`, `applyDirectSingleHpDamage` 의 `received`) |
| 통계 `damageDealt`·`damageTaken`(PVE 점수 재료) | HP 쪽 받은 피해(초과분 포함, 보호막 흡수분은 예전처럼 제외) |
| 권능·불사·불굴·부활로 버틴 타격 | 받은 피해 전체 (HP 1 까지만 깎여도 숫자는 다 뜸) |
| 흡혈·빙극 회복·피해량 비례 회복(팔라누스) | **실제 깎인 HP** 기준, 초과분 제외. **보호막에 막힌 피해는 흡혈·회복 안 됨** (사용자 2026-12-09, 예전엔 빙극 회복·피해량 비례 회복이 보호막 흡수분도 넣었음 → 승자 4판 변화) |
| 수면 해제, HP N% 이하 | 그대로 실제 깎인 HP 기준 |
| 처형 | 예전엔 `HP + 999999` 를 넣어 숫자가 이상했음 → `남은 HP + 보호막` 만큼 (결과 같음) |

축복(받는 피해 상한)은 상한을 적용한 뒤 값이 받은 피해. 무효화·면역·고통 감내로 미뤄진 타격은 0. 구 엔진도 같이 고침(sim:legacy 425판 같음), 승자 변화 0판, 기준값 다시 저장, 사례 35/35.

---

### 9-7. PvE 공성전 엔진 (2026-12-09, `docs/PVE_SIEGE_SPEC.md`)

PVP 와 같은 엔진에 **`Battle` params.pve 가 있을 때만** 켜지는 기능으로 넣었습니다. PVP 는 한 줄도 안 바뀜 (425판 같음, 사례 35/35).

| 무엇 | 어디 | 내용 |
|---|---|---|
| 적군 데이터 | `lib/simulator/pve/siegeData.ts` | 요일 7개 × 1~3R 적군 스탯(명세서 고정값)·진형(1·2R 전열 3, 3R 전열 보스 1 + 후열 룩·챈슬러)·스킬 원문·**op**(`siegeOps.ts` 로 손으로 적음: 원문 해석기는 '동일 열'·보호막 10,000%·연속 발동 등을 놓침)·3R 스킬 우선순위 |
| 팀 만들기 | `lib/simulator/pve/siege.ts` `buildSiegeBattle(day, catalog)` | 적군을 영웅처럼 컴파일 → 스탯 덮어쓰기(진형·장비 무시) → `{ enemyTeam(1R), pve: { maxTurns: 70, waves: [2R, 3R] } }`. 사용: `new Battle({ allyTeam, enemyTeam, pve })` |
| 유닛 칸 | `CompiledUnitSpec.pve` | `isBoss`·`ccImmune`·`executeImmune`·`hpFloorRatio`(보스 0.2, 3R 쫄 0.25)·`reduction`(공성전 감쇄)·`berserk`·`gimmick` |
| 팀 칸 | `CompiledTeamSpec` | `ignoreFormationBonus`(진형 배지 X), `skillPriority`(3R: 이름 순서대로 쓸 수 있는 첫 스킬, 없으면 그 차례 넘김), `pveRound` |
| 진행 | `battle/pve.ts` | 라운드 전이·광폭화·혹한의 기운·결과 집계 |
| 피해 규칙 | `pve/pveRules.ts` | 감쇄·광폭화·보스 대상 피해·치명 강화·HP 하한 값 |

**라운드 전이** (적군 전멸, `ctx.pveTryNextWave`, 사용자 2026-12-09 확정 = '이로운 버프만 들고 새 전투 시작'): 누적 턴·경과 시간·아군 쿨타임·각성 게이지 유지 → 아군 **디버프 전부 제거**([상시]·턴제·스택형·행동 제어·지속 피해), **이로운 버프는 전부 유지**([상시]·턴제·중첩·보호막·남은 생존 상태) → **개전 시 패시브 다시 읽기**(부활 때처럼): 권능·부활·불사·불굴 다시 사용 가능, 개전 무효화·귀면 같은 중첩은 더해짐(선란 귀면 3 → 2R 6) → 첫 스킬 차례 = 살아 있는 아군 속공 합 vs 새 적군 속공 합 → 평타 대기열 비움 → **개전 큐 다시**. 개전 큐 중 조건이 맞아 나가는 스킬(귀면 6중첩 무영비검 등)은 바로 안 나가고 `… 대기` 로그 뒤 **새 라운드 첫 스킬 차례 다음에 적재로 실행**(`ctx.pveRunDeferredSkills`). **'전투당 N회' = 모든 라운드 통틀어 N회**(감시표·HP N% 이하 사용 기록 그대로, 사용자 확정), **'라운드당 N회'(바엘·태오 연속 발동, 메이·리나·녹스 등 보호막) = 라운드마다 새로**(감시표 `getRound`; PVP 는 한 라운드라 전투 전체 — 예전엔 엔진 턴마다였지만 425판 결과 같음). 원문 '전투당 1회'인 권능·부활·불사·불굴은 지금 라운드마다 다시 쓸 수 있게 둠(사용자 '권능도 다시 읽음' 답 기준, 확인 중). 스킬 차례에 클리어하면 턴 그대로, 첫 평타 차례에 클리어하면 턴 +1 뒤 새 라운드는 스킬 차례부터. 로그 `N라운드 클리어` / `N라운드 전투 시작` (kind `init`). 같은 칸 번호라 unitId(`enemy_1`…)는 라운드마다 다시 쓰임.

**턴**: 엔진 턴 = 기본 공격 차례 1번. 통산 70턴(`maxTurns`)이 되면 그 턴은 스킬·평타 없이 바로 끝(끝 턴 표시 70), 또는 아군 전멸 시 끝. 시간 초과 없음. 광폭화는 통산 턴 기준(30→+50% … 60→+500%), [상시] 배지 `광폭화 (주는 피해 +N%)`(stat `pve_berserk_pct`), 다른 피해량 증가와 따로 곱함.

**공성전 감쇄** (받는 쪽 배수, 서로 곱함): 물리/마법 N% × 1인기 70% × 5인기 90% × (일요일 쫄) 모든 피해 99%. **1인/5인 = 공격의 원래 대상 수**(적이 줄어도 '모든 적군' 스킬은 5인기), **기본 공격·반격 등 모든 공격에 적용**(사용자 2026-12-09). 지속 피해 틱은 물리/마법·모든 피해만. 배수는 `breakdowns[].condMult` 에 들어감. 배지 `공성전 감쇄 (…)`, `보스 · 행동 제어 면역 · 처형 면역 · 생명력 하한 N%`.

**HP 하한**: HP 는 하한에서 멈추고 `survivalTriggered: "생명력 하한"`, 받은 피해·가한 피해(점수)는 전부 집계. 생명력 전환·생명력 교환·즉사 만료도 하한 밑으로 못 내림. 처형 면역 = 처형 판정 자체를 건너뜀.

**요일 기믹**: 레이첼 '적중당할 시 적군 3명 화상', 델론즈 '적군 사망 시 무효화 4회', 일요일 쫄 '적중당할 시 공격력 최고 아군 쿨 −15초'는 **패시브 op(감시표)**. 제이브 반격 치명(+500%), 토 3R 챈슬러 분쇄 → 공격력 최고 아군 `혹한의 기운`·`혹한의 숨결` [5턴](스파이크 액티브: 치확 100% / 치피 +500%)은 엔진 칸(`gimmick`).

**결과**: `BattleResult.pveResult` = `{ roundReached, allCleared, totalDamage(점수), rounds[{round, startTurn, cleared, clearedTurn, damage, byHero}], byHero, finalEnemies }`. 끝 줄 `공성전 종료 (턴 상한/아군 전멸)` 또는 `공성전 클리어`. `winner` 는 전부 클리어 = ally, 아니면 enemy.

**시험**: `npm run sim:siege` (7요일, 기본 아군 아일린·파이·에반·리·이브) · `-- --day mon --log --bd`(로그·타격 내역) · `-- --ally 이름,이름,…` · `-- --dump-enemies --ops`(적군 컴파일 결과).

**사용자 확정 (2026-12-09)**: 70턴·광폭화 턴 = 엔진 턴, 감쇄는 곱·모든 공격에 원래 대상 수로, 라운드 전이 = 디버프 전부 제거·이로운 버프 유지·개전 패시브 다시 읽기, 결과 = 누적 피해. **추정**: 2R 기본 공격 계수(명세서에 없음 → 1R 과 같게), 3R 챈슬러 기본 공격 100%, 3R 진형 번호(보스 1, 룩 2, 챈슬러 3), 라운드 전이 때 '전투당 N회' 기록 유지. 아직 안 한 것: 명세서 3절 PvE 적군 DB 분리·시뮬레이터 화면(공성전 선택·라운드 미리보기·점수 표시), 구 엔진(legacy)은 PVP 비교용이라 PvE 미반영.

## 10. 더 읽을 문서

| 문서 | 내용 |
|---|---|
| `docs/SIMULATOR_ENGINE.md` | 엔진 전체 설명서 (피해 계산식, 행동 정산·생존·로그 구조 규칙) |
| `docs/ENGINE_RESOLUTION_ORDER.md` | 판정 순서(블록 read/write, op 종류, 확정 사례) |
| `docs/MICRO_OPS_DECODER_V3.md` | 분해기 v3 |
| `docs/BUFF_CLASSIFICATION.md` | 버프 4분류를 엔진 출력에서 가져오는 법 |
| `scripts/order-cases/cases.ts` | 확정 순서 사례 C01~C35 (각 사례 주석 = 사용자 인게임 근거) |
| `docs/PVE_SIEGE_SPEC.md` | PvE 공성전 명세 (요일별 적군·규칙). 엔진 반영 내용은 9-7 |
| `scripts/sim-regression/README.md`, `lib/simulator-legacy/README.md` | 회귀 도구·구 엔진 |
