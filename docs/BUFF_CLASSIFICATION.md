# 버프·디버프 특성 — 엔진 출력에서 구분해 가져오는 법

> 작성 2026-12-08, 같은 날 사용자 답으로 개정(효과 이름 고정 → 부여마다 파라미터)
> 코드: `app/lib/simulator/buffClass.ts`(분류), `app/components/simulator/BuffBadge.tsx`(아이콘), 엔진 쪽 값은 `app/lib/simulator/modText.ts modDurationView`·`dispelRules.ts`
> 진형·펫 버프(`fieldBadges`)는 이 분류에 넣지 않고 지금 화면 그대로 둡니다.

## 1. 특성 = 효과 이름이 아니라 "이번에 걸린 효과 하나"의 파라미터

같은 이름이라도 걸린 방식마다 특성이 다릅니다. 예) **감쇄**

| 감쇄 | 출처 | 특성 |
|---|---|---|
| 상시 | 루디 패시브 (자신) | 해제불가 · 상시 |
| 피격 2회 | 루디 '적중 3회 시 아군 전열' | 해제가능 · 스택형(피격 횟수) `[피격 2회]` |
| 턴제 | 아킬라 1스킬 2초월 (28%, 5턴) | 해제가능 · 턴제 `5T` |

그래서 화면은 이름으로 분류하지 말고, 배지마다 엔진이 넣어 주는 세 칸을 읽습니다.

| 축 | 값 | 사진 칸 |
|---|---|---|
| 해제 | 해제불가 / 해제가능 | `undispellable` |
| 지속 | 턴제 / 스택형 / 상시 | `duration` = `"turn"` / `"stack"` / `"permanent"` |
| 스택형 세부 | 피격 횟수 / 타격 횟수 | `countBasis` = `"hit"` / `"strike"`, 남은 횟수 `countLeft` |
| 중첩 | ×N (같은 효과가 몇 겹) | `stacks` (2 이상이면 표시) |

규칙: **상시는 해제불가와만** 묶입니다. 해제가능인데 상시로 나오면 DB·엔진 쪽 누락이라 배지에 노란 테두리(`check`)를 그립니다(2026-12-08 425판 집계 기준 0건).

### 고유 효과 = 특성 고정

| 효과 | 고정 특성 | 엔진 위치 |
|---|---|---|
| 우위 | 해제불가 · 턴제 | `dispelRules.ts FIXED_UNDISPELLABLE_STATS` |
| 독 축적 (시노부) | 해제불가 (상시 중첩) | `dispelRules.ts FIXED_UNDISPELLABLE_NAMES` |
| 피해 무효화 | 해제불가 · 스택형(피격 횟수) | 사진 `nullifyHits` 칸 |

그 밖의 해제 여부는 16절 편집값 > op `unremovable` > 원문 `[해제 불가]` > 중첩형(해제불가) 순으로 정합니다(`isUndispellableMod`). **중첩형은 버프·디버프 모두 해제불가**(사용자 2026-12-08: 아일린·프레이야·오르카 방어력 감소 중첩, 아일린·동영 받는 회복량 감소 중첩). 지속 피해(출혈 등)는 하나하나 따로 걸리는 효과라 중첩형이 아닙니다.

## 2. 스택형 두 가지

- **피격 횟수** (`countBasis: "hit"`): 직접 피격 1번마다 1 줄고 0이면 사라짐. 화면 `[피격 N회]`.
  예: 수정 결정(밀리아, 다 차면 폭발), 악성 채무(오르카), 감쇄 [피격 2회](루디).
  DB 에서는 op `durationType: "count"` + `durationValue` 또는 원문 `[피격 N회]` → compiler·opWatch 가 `countHits` 로 넘기고 엔진 `FifoModifier.countLeft` 로 셈(`battle/damage.ts`).
- **타격 횟수** (`countBasis: "strike"`): 공격 한 번의 타수만큼 줄어듦. 화면 `[타격 N회]`.
  예: **혼란** — 1회라도 남아 있으면 그 공격의 **모든 타격**이 혼란 적용, 타수만큼 소모(남은 1 + 6타 공격 → 6타 전부 혼란, 혼란 소멸). 다시 걸리면 남은 횟수에 더함.
  엔진 `battle/skillOpDamage.ts`·`skillBodyDamage.ts`.

## 3. 운명의 실 · 마력 고치

- 적중당할 때마다 **해제가능 · 턴제 버프 하나**를 따로 얻음(각자 얻은 턴부터 자기 턴). "3중첩" 효과가 아님.
- 해제·만료로 하나씩 사라질 수 있고, **보유 3개가 되는 순간** 3개 소모 → 효과 발동. 획득·소모는 행동 정산 ①(사망 반응 ②·HP N% 이하 ③·연속 발동 ④ 보다 먼저) = 사실상 즉시.
- 엔진: `opWatch.ts`(collect, 정산 ①), `battle/mods.ts`(`collect_stack` 인스턴스). 화면: `마력 고치 3T`, `마력 고치 2T` 처럼 개수만큼 따로 뜸.

## 4. 엔진 사진(`UnitMiniSnapshot`)에서 가져오는 법

```ts
u.fifoBadges[]        // 걸린 효과 (걸린 순서)
  .label .valueText .kind      // 이름, '+20%' 등 수치 글자, buff|debuff|cc|dot|hot|shield|special
  .undispellable               // 해제불가
  .duration                    // "turn" | "stack" | "permanent"
  .turns                       // 턴제일 때 남은 턴 (상시는 엔진 안에서 99·9999 = 쓰지 말 것)
  .countLeft .countBasis       // 스택형일 때 남은 횟수, "hit"(피격) | "strike"(타격)
  .stacks .stackable           // 중첩 수, 중첩형인지 (도트는 하나하나 따로라 중첩형 아님)
u.permanentBadges[]   // [상시] 패시브·장신구·오라. 이름 끝 '(N중첩)' = 고유 효과 중첩 → 해제불가·상시 ×N
u.nullifyHits         // 피해 무효화 남은 횟수 → 해제불가·스택형(피격) 배지로 그림
u.fieldBadges[]       // 진형·펫 → 분류 안 함
```

가장 쉬운 방법은 그대로 함수 쓰기:

```ts
import { unitBuffBadges, buffClassLabel } from "@/lib/simulator/buffClass";
const { lasting, timed } = unitBuffBadges(u); // lasting = 상시·스택형, timed = 턴제(오래된 순)
// 각 배지: { name, valueText, kind, undispellable, duration, turns?, countLeft?, countBasis?, stacks?, check? }
buffClassLabel(b) // "해제가능 · 스택형(피격 횟수)" 같은 글
```

## 5. 아이콘 (BuffBadge)

| 특성 | 모양 |
|---|---|
| 해제불가 | 자물쇠 |
| 턴제 | 실선 테두리, `2T` |
| 상시 | 점선 테두리, `상시` |
| 스택형 | `[피격 N회]` / `[타격 N회]` |
| 중첩 | 앞에 `×N` |
| 확인 필요 | 노란 테두리 |

색은 종류(`kind`): 버프 파랑 · 디버프 빨강 · 행동 제어 보라 · 지속 피해 주황 · 지속 회복 초록 · 보호막 청록.

## 6. 425판 집계 (2026-12-08, 저장 덱 300 + 5대5 100 + 디버그 25)

| 조합 | 종류 수 | 예 |
|---|---|---|
| 해제가능 · 턴제 | 85 | 일반 버프·디버프, 행동 제어, 도트, 보호막, 운명의 실, 감쇄(아킬라) |
| 해제불가 · 턴제 · 중첩 | 2 | 방어력 감소 ×4(아일린·프레이야·오르카), 받는 회복량 감소 ×4(아일린·동영) — 사용자 답으로 해제불가 |
| 해제불가 · 턴제 | 7 | 우위, 모든/물리/마법 피해 면역, 권능 보호막, 고통 감내 분할 |
| 해제불가 · 상시 (×N 포함) | 11 | 방어자세, 표식, 독 축적, 변신 중 행동 제어 면역 |
| 해제가능 · 스택형(피격) | 3 | 수정 결정, 악성 채무, 감쇄 [피격 2회] |
| 해제가능 · 스택형(타격) | 1 | 혼란 |
| 해제가능 · 상시 | 0 | (규칙상 없어야 함) |
