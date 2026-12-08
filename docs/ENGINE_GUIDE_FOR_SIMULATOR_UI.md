# 새 전투 엔진 안내 — 시뮬레이터 화면·로그를 고치는 개발자(와 AI)용

> 작성 2026-12-08 · 기준 main `67929fa`(D 엔진 나누기 PR 17 + 2.5D 무대·시간값 PR 19·21) + 이 PR
> 이 문서 하나만 읽고 시뮬레이터를 고칠 수 있게 쓴 **요약 지도**입니다. 자세한 규칙은 끝의 "더 읽을 문서"로.

---

## 0. 먼저 지킬 것 (요약)

1. **엔진 코드는 `app/lib/simulator/battle/` 에 있습니다.** `battleEngine.ts` 는 10줄짜리 입구(`runNvsNBattle`, `Battle`)일 뿐입니다.
   예전 6,450줄 통짜 `battleEngine.ts` 를 기준으로 만든 코드·프롬프트·패치는 더 이상 맞지 않습니다.
2. `app/lib/simulator-legacy/` 는 **비교용 보관본(구 엔진)** 입니다. 앱은 쓰지 않습니다. 엔진 동작을 바꾸면 **같은 변경을 legacy 에도** 넣고 `npm run sim:legacy` 로 두 엔진이 같은지 확인합니다 (5절).
3. **로그 글자·버프 분류는 엔진이 만듭니다.** 화면은 엔진이 준 값(`BattleEventLog`, `UnitMiniSnapshot`)을 그대로 보여 주고, **스킬 설명 글을 화면에서 다시 정규식으로 읽어 수치를 만들지 마세요.**
   이번에 고친 로그 버그(`수정 결정 5%`, `피해 무효화 3% (99턴)`, `9997T`)는 모두 "수치 칸의 뜻(%, 횟수, 턴)을 모르고 글자를 만든 것"이 원인이었습니다.
4. 버프 아이콘 분류는 `lib/simulator/buffClass.ts` 한 곳에서 합니다 (자세히: `docs/BUFF_CLASSIFICATION.md`).
5. 엔진·DB 를 바꾸면 `npm run sim:check` 로 425판 회귀 확인, 일부러 바꾼 거면 기준값 재저장 (5절).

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
| compiler | `lib/simulator/compiler.ts` `compileTeamSetup` | 덱(영웅·초월·장비·펫·진형·예약) → 영웅마다 **전투 카드**(`CompiledUnitSpec`): 최종 스탯, 스킬 카드(`CompiledSkillSpec`), 생존기, [상시] 패시브, **감시 묶음**(`watchGroups`) |
| 전투 | `lib/simulator/battle/battle.ts` `Battle` | `step()` 한 번 = 전투 시작 / 스킬 차례 하나 / 기본 공격 차례 하나 / 전투 끝 |

### 1-1. 스킬 원문 → op (사전 uop 분해)

스킬 한 줄 한 줄은 **op(micro-op)** 로 분해되어 DB 에 들어 있습니다. 엔진은 원문을 전투 중에 다시 읽지 않습니다.

| 칸 | 내용 | 만드는 곳 |
|---|---|---|
| `hero_skills.components_json` | 원문을 머리줄·대상·조건·효과 단위로 나눈 구조 | DB (나무위키 대조 반영) |
| `hero_skills.micro_ops_json` | **op 목록** (`EditableMicroOp`: `opKind`, `targetSide`·`targetSelector`, `triggerParam`(조건), `payload`(value·durationType·durationValue·maxStacks·unremovable·applyTimes…), `queueType` Pre/Interrupt/Enqueue) | 분해기 `lib/simulator/componentOpsDecoder.ts`(v3)를 `scripts/gen-component-ops-sql.mjs` 로 돌려 SQL 생성(0040). Dev-스킬 ops 탭·도감 Micro-Ops 편집기에서 손으로 고친 것은 `micro_ops_dirty` |
| `effects.sub_ops_json` | **효과 사전 하위 op**: 효과 하나(수정 결정·운명의 실·폭탄…)가 터질 때·N개 모일 때 주는 것(grant) | `lib/simulator/effectSubOps.ts`, SQL 0046·0047 |
| `portal_meta` `op_timing` | op 하나의 발동 시점 덮어쓰기 | 포털 '발동 시점' 화면 (`opTiming.ts`) |
| `portal_meta` `dispel_rule_v1` | 효과 이름별 해제 가능/불가 덮어쓰기 (16절) | `dispelRules.ts`, `seed/dispel-rule.seed.json` |

compiler 가 op 를 두 갈래로 나눕니다.
- **시전 op**(조건 없음: 피해·버프·디버프·회복…) → 스킬 카드(`CompiledSkillSpec`) 칸. 스킬을 쓰면 `battle/skillOps.ts` 가 **op 처리기 표**(`skillOpTable.ts` `SKILL_OP_HANDLERS`)를 차례로 돌려 실행 단계를 만듭니다.
- **조건 op**('~시', 'N회 발동 시', 'HP N% 이하' …) → **감시 묶음**(`CompiledWatchGroup`). 전투 중 사건(적중·사망·부활·스킬 사용·해제…)이 방송되면 `opWatch.ts` 가 카운터를 세고 조건이 차면 실행합니다.
- 효과의 본체 규칙(만료·폭발·N개 소모)은 엔진 코드, "무엇을 얼마나 주는가"는 효과 사전 하위 op → 공통 실행기 `applyEffectGrants`(`battle/effectRules.ts`). 수치 우선순위 = op 칸(초월) > 스킬 부가효과 상세 > 사전 기본값.

---

## 2. 행동 로직과 순서

### 2-1. 한 판

`start(개전 큐)` → `(스킬 차례 1번 → 기본 공격 차례 2번 → 턴 +2)` 반복 → `end`.
스킬 차례는 선공·후공 팀이 번갈아, 기본 공격 차례는 살아 있는 전원을 속공 순으로 한 줄로 세운 대기열에서 1명씩.
시간: 기본 공격 1.5초, 스킬1 4.5초, 스킬2 5.0초, 각성 6.0초 등 (`DEFAULT_SIM_TUNING`, `simTypes.ts`).

### 2-2. 한 차례 = 블록의 연속 (`docs/ENGINE_RESOLUTION_ORDER.md`)

| # | 블록 | 생기는 것 |
|---|---|---|
| 0 | 턴 시작 (기본 공격 차례만) | 지속 회복 · 고통 감내 · 지속 피해 (틱 하나 = 행동 하나) |
| 1 | 선언 | '자기 공격 1회 발동 시' 효과, 스킬 각성 게이지 |
| 2 | 타격 | 피해·적중·피격 판정, 피격·적중 카운터 |
| 3 | 사망 판정 | 사망 확정(살아나는 사망 포함), 사망 −10% |
| 4 | **행동 정산 ①** 생존 (`settle_1`) | 부활·불사·불굴, '부활 시'·자신 '사망 시' 효과, CC 걸릴 시, **운명의 실·마력 고치 획득과 3개 소모** |
| 5 | **행동 정산 ②** 사망·상태 반응 (`settle_react`) | 남의 '사망 시', 해제 시 등 상태 변화 반응 |
| 6 | **행동 정산 ③** HP N% 이하·권능 후속 (`settle_hp`) | 'HP N% 이하' 발동, 권능 '아래 효과' 후속 |
| 7 | **행동 정산 ④** 연속 발동 (`settle_chain`) | 처치 시 연속 발동 (새 행동 → 1~7 반복) |
| 8 | 적재(EQ) | 'N회 발동/적중당할 시' 추가타, 반격·엄호·협공, 자원(각성 게이지) — 등록 순서대로 |
| 9 | 턴 종료 (기본 공격 차례만) | 턴제 효과 −1, 기본 공격 게이지 |

- 큐 두 종류: **끼어들기(IRQ, Interrupt)** = 맨 앞, **적재(EQ, Enqueue)** = 맨 뒤. 행동 하나가 끝나면 모은 반응을 `[행동 정산] ① … → ② … → ③ … → ④ …` 한 묶음 (사용자 2026-12-08 순서. 시점 값 이름 `settle_1`·`settle_react`·`settle_hp`·`settle_chain`, 예전 `settle_2`(연속)·`settle_3`(반응)은 자동으로 새 이름으로 읽음 — `opTiming.ts`)으로 끼어들기 맨 위에 올립니다 (`battle/queue.ts` `flushActionBatch`).
- 같은 칸 안 순서: 속공 빠른 순 → 진형 순 → 아군/적군.
- op 종류(`opClass.ts`): **상태**(바로) / **자원**(적재) / **행동**(카운터형 = 적재, 사건형 = 끼어들기).

### 2-3. 코드 위치

| 내용 | 파일 (`lib/simulator/battle/`) |
|---|---|
| 준비·`step()`·결과 | `battle.ts` |
| 스킬 차례·기본 공격 차례 하나 | `turnLoop.ts`, 개인 턴 `turn.ts` |
| 큐·행동 정산 ①②③④ | `queue.ts` |
| 스킬 실행 → op 처리기 표 | `skillExec.ts` → `skillOps.ts` + `skillOpTable.ts` (처리기 `skillOpDamage/Support/Enemy.ts`, 공용 `skillOpRun.ts`) |
| 끼어든 행동의 스킬 본문 | `skillBodyRun.ts` + `skillBodyTable.ts` (처리기 `skillBodySteps/Damage.ts`) |
| 버프·디버프 붙이기 | `mods.ts` `addFifoMod`(턴제) · `addPermMod`([상시]) |
| 해제·턴 감소 | `dispel.ts` (해제 불가 판정 `../dispelRules.ts` `isUndispellableMod`) |
| 피해·방호·링크·생존 | `damage.ts`, `survival.ts` |
| 수정 결정·악성 채무 카운터 | `counters.ts` |
| 로그 한 줄 기록 | `log.ts` `pushLog` |
| 상태 사진 | `unitState.ts` `buildSnapshot` |
| 조건 발동(감시표) | `../opWatch.ts` |
| 로그 글자 도우미 | `../modText.ts` (이번 PR) |

---

## 3. 엔진이 내보내는 것 (화면이 읽는 값)

`BattleResult.logs: BattleEventLog[]` — 한 줄 = 한 사건. 타입은 `simTypes.ts`.

| 칸 | 뜻 |
|---|---|
| `stepIdx`, `turn`, `elapsedSec` | 줄 번호, 턴 번호, 전투 시간(초) |
| `kind` | `init` 전투 시작 · `turn_start` **차례 머리줄** · `declare` 선언/추가 행동 머리줄 · `skill`/`basic` 스킬·기본 공격 op · `counter`/`chain` 반격·연속 발동 · `passive_proc`/`pre_passive` 조건 발동 · `dot`/`hot` 지속 피해·회복·수정 결정 폭발 · `survival` 생존기·무효화 · `death` · `cc_skip` 행동 불가 · `turn_tick` 턴 종료 · `expire_proc` 만료 발동 · `end` |
| `queueSource` | `stage0`(Pre, 차례 본 흐름) · `interrupt` · `enqueue` — 로그 줄의 Pre/Interrupt/Enqueue 표 |
| `depth` | 추가 행동(반격·연속 발동 등) 안쪽 깊이 → 들여쓰기 |
| `title` / `detail` | 제목 / 설명. **엔진이 다 만든 글자** |
| `effectNotes[]` | 줄 하나 안의 세부 처리 (`kind`: buff·debuff·blocked·dispel·survival·cd·superiority·heal) |
| `breakdowns[]` | 타격별 피해 계산 내역 |
| `queueTrace` | 지금 실행 op·남은 큐·이번에 들어간 끼어들기/적재 (라벨에 `[행동 정산①]` 등) |
| `skillMeta` | 스킬 이름·칸·효과 제목·컷인 여부 (2.5D 무대용) |
| `basicTurnQueue` | 기본 공격 대기열 |
| `snapshot: UnitMiniSnapshot[]` | 그 줄 직후 전원 상태 사진 |

**로그 묶기 규칙**: 엔진은 차례마다 `turn_start` 줄(`[턴 시작] X 기본 공격 차례` / `[스킬 차례] X [스킬]`)을 **먼저** 찍습니다. 화면은 이 줄로만 상자를 새로 만들고, 나머지 줄은 전부 지금 상자에 넣으면 됩니다. (예전 화면은 `dot` 줄이 오면 '[턴 시작] … 기본 공격 차례' 상자를 새로 만들어서, 스킬 도중 터진 수정 결정 폭발이 다음 영웅의 턴 시작처럼 보였음 — 이번 PR 에서 고침.)

`UnitMiniSnapshot` 의 버프 관련 칸:

| 칸 | 뜻 |
|---|---|
| `fifoBadges[]` | 턴제 효과(턴이 줄어드는 효과) 목록, 걸린 순서. `undispellable`, `duration`(turn·stack·permanent), `turns`(턴제), `countLeft`·`countBasis`(스택형: hit 피격 / strike 타격), `stacks`, `stackable`, `turnReduceImmune` — 특성은 효과 이름이 아니라 걸린 효과마다 다름 |
| `permanentBadges[]` | [상시] 효과(패시브·장신구·오라·고유 효과 중첩). 진형·펫은 빠짐 |
| `fieldBadges[]` | 진형·펫 (화면 그대로) |
| `nullifyHits` | 피해 무효화 남은 횟수 (턴제 목록이 아니라 숫자 칸) |
| `authorityAvailable`·`reviveAvailable`·`immortalityTurns`·`indomitableHits` | 권능·부활·불사·불굴 |

분류 방법은 `docs/BUFF_CLASSIFICATION.md`.

---

## 4. 이번 PR 에서 바뀐 것 (로그·버프)

| 증상 (사용자 사진) | 원인 | 고침 |
|---|---|---|
| 수정 결정 폭발이 스킬 도중인데 `[턴 시작] 이브 기본 공격 차례` 상자로 뜸 | 화면 묶기가 `dot` 줄마다 새 상자 | 화면: `turn_start` 로만 상자. 엔진: 폭발 줄 제목 `[수정 결정 폭발] X`, 설명 '남은 피격 횟수를 다 채워 폭발 → 고정 피해', 화면 종류 표 '폭발' |
| `수정 결정 5% (피격 5회)` | op 실행기가 모든 수치를 `%` 로 붙임 (`value` 5 = 피격 횟수) | `modText.ts describeModApply`: 수치 칸 뜻대로 (`수정 결정 (피격 5회 뒤 폭발)`, `피해 무효화 3회`, `+20% (2턴)`, 턴 ≥20 = `상시`) |
| 오른쪽 `(성공률 51%)` 뜻 불명 | — | `저항됨 (확률 51%, 기본 65%)` — 확률 = 효과 적중·저항까지 반영한 최종 적용 확률. 계산은 그대로: 최종 = 기본 × (1 + 효과 적용 확률 증가 [+ 도트면 도트 적용 증가]) × (1 + 효과 적중 − 효과 저항), 0~100% (`formulas.ts computeStatusSuccessPct`) |
| `표식: 방천화극의 분노 9997T · 중첩 · 해제불가` | 상시 효과를 턴 9999 로 두고 화면이 숫자를 그대로 | 아이콘 4분류(BuffBadge), 턴 ≥20 = 상시 |
| `피해 무효화 3% (99턴) 획득` | 위와 같음 | `피해 무효화 3회 획득`, 아이콘 = 해제불가 스택형 ×3 |
| 운명의 실·마력 고치 = 중첩 1개(×N) | 규칙 오해 | **엔진 수정**: 적중마다 해제 가능한 턴제 버프 **하나씩 따로**(각자 남은 턴), 보유 3개가 되는 순간 3개 소모 → 무효화 등. 획득·소모는 행동 정산 ①(연속 발동 ④ 전) |
| (사진 밖) 보호막 이름이 `라드그리드 자신이 적의 공격 3회에 적중당할 시` | 감시 묶음 조건 글을 보호막 이름으로 | `[스킬 이름] 보호막` |
| (사진 밖) `↳ 윤건 윤건 [신지의 관료] …` | 조건 발동 이름에 영웅 이름이 이미 있는데 또 붙임 | 한 번만 |
| (사진 밖) `… 대상 발동` 앞이 빈 칸 | 대상 0명 | `맞힐 대상 없음 (…)` |
| (사진 밖) `자신의 기본 공격 N회 발동 시` | 기본 이름표의 N 그대로 | 실제 횟수 |
| (사진 밖) `쿨타임 999초 감소` | 초기화를 999초로 둔 값 | `쿨타임 초기화` |
| (사진 밖) `감전, 감전 상태로 기본 공격 건너뜀` | 같은 행동 제어 여러 개 | `감전 ×2` |
| (사진 밖) `파이 피해 무효화` (횟수 없음) | — | `파이: 피해 무효화 → 남은 3회` |
| (사진 밖) 2.5D 무대 작은 표에도 `9997` | 위와 같음 | 턴제만 숫자, 스택형 `×N` |
| 감쇄·혼란이 해제가능인데 `상시`(99턴) | 감쇄 [피격 2회] op 에 횟수 지속이 안 읽힘 / 혼란 타격 소모가 스킬 op 경로에 없어 안 끝남 | **엔진 수정**: 피격 횟수제 = `countLeft`(직접 피격마다 −1), 혼란 = 타격 횟수(남아 있으면 그 공격 모든 타격 적용, 타수만큼 소모, 다시 걸리면 더함) |
| 우위가 해제가능 | 고유 효과 특성 고정 없음 | `dispelRules.ts` 고정: 우위 해제불가·턴제, 독 축적 해제불가 |
| 버프 특성이 효과 이름에 묶임 | — | 사진에 `duration`·`countLeft`·`countBasis` 추가, 아이콘 = 해제불가/가능 × 턴제/스택형(피격·타격)/상시 (`docs/BUFF_CLASSIFICATION.md`) |
| (PR 23 합침) 행동 정산 순서 | 사용자 규칙 변경 | ① 생존 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동, 동시 부활 때 '부활+위장'(시노부) 먼저, 하연 2초월 보호막 기준(최대 생명력) 원문에서 읽음. Dev ops 표·15절·`ENGINE_RESOLUTION_ORDER.md` 같이 바뀜 |
| 방어력 감소·받는 회복량 감소 중첩이 해제가능 | 엔진 기본값이 '중첩형 버프만 해제불가' | 중첩형은 버프·디버프 모두 해제불가 (`dispelRules.ts`, 도트 제외) |

---

## 5. 시뮬레이터(엔진)를 고칠 때 순서

앱 폴더(`app/`)에서:

1. 엔진 코드는 `lib/simulator/battle/*`(또는 `compiler.ts`·`opWatch.ts` 등)에서 고칩니다.
2. **같은 변경을 `lib/simulator-legacy/`** 에도 넣습니다 (구 엔진은 통짜 `battleEngine.ts` 라 위치만 다름). → `npm run sim:legacy` = ✅ 같음이어야 합니다.
3. `npm run sim:check` → 기준값과 비교. 일부러 동작을 바꾼 거면 **`npm run sim:save -- --engine legacy`** 로 기준값을 다시 저장하고, 승자가 바뀐 판 수를 PR 에 적습니다.
4. `node scripts/verify-replays.mjs` (85/85), `npx tsc --noEmit` (기존 오류 17개가 기준, 늘면 안 됨).
5. 새 drizzle SQL 을 넣었으면 `scripts/start-local.mjs` 적용 목록(extraMigrations)에도 넣습니다 (sim 도구가 "연결 안 된 SQL" 경고).
6. 화면(`components/simulator/*`)만 고친 경우 엔진 비교는 필요 없지만, **엔진 출력에서 값을 읽고 글자를 다시 만들지 않기**(0절 3번).

`--dump <판 키>` 로 한 판 로그 전체를 `.tmp-sim-regression/` 에 꺼낼 수 있습니다 (README: `scripts/sim-regression/README.md`).

---

## 6. 더 읽을 문서

| 문서 | 내용 |
|---|---|
| `docs/SIMULATOR_ENGINE.md` | 엔진 전체 설명서 (파일별 역할, 피해 계산식, 행동 정산·생존·로그 구조 규칙) |
| `docs/ENGINE_RESOLUTION_ORDER.md` | 판정 순서(블록 read/write, op 종류) |
| `docs/MICRO_OPS_DECODER_V3.md` | 분해기 v3 |
| `docs/BUFF_CLASSIFICATION.md` | 버프 4분류를 엔진 출력에서 가져오는 법 |
| `scripts/sim-regression/README.md`, `lib/simulator-legacy/README.md` | 회귀 도구·구 엔진 |
