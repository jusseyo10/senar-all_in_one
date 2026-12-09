# 구 엔진 (D 전 보관본) — 고치지 말고 비교용으로만

- 무엇: `lib/simulator` 를 D(전투 엔진 나누기) 시작 직전에 그대로 복사한 것. main edec7f9 (PR 15·16 merge 직후, 2026-12-07). (git 에서 꺼낼 땐 `git show edec7f9:app/lib/simulator/…`)
- 왜: D 는 결과가 한 글자도 바뀌면 안 되는 정리 작업이라, 정답(sim:check 기준값)을 언제든 이 구 엔진으로 다시 만들 수 있게 둔다.
- 앱(Next)·tsc 는 이 폴더를 쓰지 않는다 (tsconfig exclude). `npm run sim:legacy` 와 `--engine legacy` 만 사용.

## D 도중 main 에 변경이 들어오면
- **데이터(SQL·seed·프리셋)만 바뀜** → 이 폴더는 그대로. `npm run sim:save -- --engine legacy` 로 정답을 다시 만들고 `npm run sim:check` 로 D 엔진 비교.
- **엔진 코드(lib/simulator)가 바뀜** → 같은 변경을 이 폴더에도 손으로 넣는다(구 엔진 = "D 없이 main 만 따라간 엔진"). 그다음 위와 같이 정답 다시 만들기.
- `npm run sim:legacy` = 기준값 파일 없이 같은 데이터로 구 엔진 vs 지금 엔진을 바로 비교.

D 가 끝나 main 에 들어가면 이 폴더는 지운다.

## 반영 기록
- 2026-12-08: PR 18(giwook/dev 470e492)의 엔진 수정(시간값 dtBasic 1.5·dtSkill 5.0·각성 6.0·도트 0.05·생존 1.2, skillMeta·basicTurnQueue, 스냅샷 초월·역할, compiler effectTitles, 디버그 프리셋 장비 인자)을 이 폴더에도 같이 넣음 → 기준값을 구 엔진으로 다시 저장
- 2026-12-08: PR 20(giwook/dev 6298840) 엔진 수정(스킬1 시간 dtSkill1Sec 4.5, 생존 1.5, 같은 열 분할 추가 피해 +1.0초)도 같이 넣음 → 기준값 다시 저장
- 2026-12-08: 로그·버프 표시 수정 PR(운명의 실·마력 고치 = 따로 쌓이는 해제 가능 턴제 버프 + 정산 ①, 로그 글자 `modText.ts`, 수정 결정 폭발 줄, 감시 보호막 이름·이름 중복·'N회'·쿨 초기화·행동 제어 중복 글자, 상태 사진 `hitsLeft`·도트 stackable)를 이 폴더에도 같이 넣음 → sim:legacy 425판 같음, 기준값 구 엔진으로 다시 저장(승자 4판 변화)
- 2026-12-08(2): 버프 특성 파라미터화(사용자 답) — 상태 사진 `hitsLeft` → `duration`·`countLeft`·`countBasis`, 피격 횟수제 `countHits`/`countLeft`(감쇄 [피격 2회] 등), 혼란 = 타격 횟수(스킬 op 경로에서도 소모, 다시 걸리면 더함), 우위·독 축적 해제불가 고정 → sim:legacy 425판 같음, 기준값 다시 저장(승자 10판 변화)
- 2026-12-08(3): PR 23(행동 정산 순서 ① 생존 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동, 시노부 부활 우선)을 PR 22 에 합침 → sim:legacy 425판 같음, 기준값 다시 저장(승자 20판 변화)
- 2026-12-08(4): 중첩형 디버프도 해제불가(사용자 답, 도트 제외) → sim:legacy 425판 같음, 기준값 다시 저장(승자 7판 변화)
- 2026-12-09: 초과 피해 표시·집계(받은 피해 `received`/`receivedDamage`, 로그 합계·통계는 초과분 포함, 처형 `HP+보호막`)를 이 폴더에도 같이 넣음 → sim:legacy 425판 같음, 기준값 다시 저장(승자 변화 0판, 로그 글자만)
