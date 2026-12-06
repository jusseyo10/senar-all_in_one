# 엔진 회귀 확인 (D 0단계 안전망)

엔진을 나누는(리팩터링) 동안 "결과가 한 글자도 안 바뀌었나" 를 자동으로 확인하는 도구.

## 실행 (app 폴더에서)
```
node scripts/sim-regression/run.mjs                    # 지금 엔진을 baseline.tsv 와 비교
node scripts/sim-regression/run.mjs --update-baseline  # 지금 결과를 새 기준값으로 저장
node scripts/sim-regression/run.mjs --dump A0,B0       # 해당 판 전체 결과(JSON) 저장
```
필요: node 22, `npm ci`, python3(Windows 는 python). 약 30초.

## 무엇을 돌리나 (410판, 시드 고정)
| 묶음 | 판 수 | 내용 |
|---|---|---|
| A | 300 | 저장 덱(길드전 3인) 무작위 맞대결. 예전 /tmp 도구와 같은 순서·시드 |
| B | 60 | 5대5. 저장 덱이 전부 3인이라 덱 A 빈 칸을 덱 B 영웅으로 채워 만듦(30쌍 × 좌우 바꿔 2번) |
| C | 50 | 디버그 프리셋(노템·전설 반지) 5팀 전부 맞대결 × 시드 2개 |

판마다 `번호 · 아군 · 적군 · 승자 · 턴 · 로그 줄 수 · 스펙 해시 · 로그 해시` 한 줄.
로그 해시는 로그 글자 + 줄마다 찍는 상태 사진(HP·보호막·게이지·버프/디버프·쿨타임·생존 스택·큐) 전부를 포함 → HP 1 만 달라져도 잡힘.
스펙 해시는 컴파일 결과(영웅 스탯·스킬 스펙). 스펙만 다르면 컴파일러 쪽, 로그만 다르면 엔진 쪽 변화.

## 규칙
- 엔진 나누기(D 1~4단계)는 매 커밋 `같음: 410판` 이어야 다음으로 진행
- 결과를 일부러 바꾸는 작업(규칙 수정·PR 7 C 작업 등)이 merge 되면 그 main 에서 `--update-baseline` 후 기준값을 같이 커밋
- 이 밖에 `node scripts/verify-replays.mjs`(인게임 기록 대조)·`verify-nvn-sim.mjs` 도 PASS 유지

현재 기준값: main ee99d33 (PR 7·11 merge 전). 둘이 merge 되면 기준값 다시 저장할 것.
