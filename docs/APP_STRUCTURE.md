# 추억 길드 포털 · 전체 구조 설명서

> 2026-12-01 기준 `swjin/dev` 브랜치(커밋 `6cc586c`)를 직접 실행해 보고 정리한 문서입니다.
> 코드는 하나도 바꾸지 않았고, 스크린샷은 `docs/structure/` 폴더에 있습니다.

---

## 0. 한 줄 요약

**"웹 화면(Next.js) + 로컬 DB(SQLite) + 전투 계산기(시뮬레이터 엔진)"** 세 덩어리로 된 앱입니다.

```text
 브라우저 화면 (app/app/page.tsx + app/components/*)
        │  fetch("/api/...")
        ▼
 API 서버 (app/app/api/*/route.ts)  ──►  로컬 DB (SQLite, app/.wrangler/state)
        │
        └─ 시뮬레이터 탭만 예외: 데이터를 한 번 받아온 뒤
           전투 계산은 브라우저 안에서 직접 돌림 (app/lib/simulator/*)
```

- 화면은 **한 페이지짜리 앱**입니다. 왼쪽 메뉴를 누르면 주소는 그대로이고 가운데 내용만 바뀝니다.
- 데이터는 전부 내 PC의 SQLite 파일에 저장됩니다(브라우저 저장소가 아님). 나중에 Cloudflare(인터넷)에 그대로 올릴 수 있게 만들어져 있습니다.

---

## 1. 실행 방법

### 1-1. 평소처럼 (Windows)

`추억 길드 포털 시작.cmd` 더블클릭 → 잠시 후 브라우저에서 http://127.0.0.1:5180/ 이 열립니다.

### 1-2. cmd 가 실제로 하는 일 (`app/scripts/start-local.mjs`)

| 순서 | 하는 일 | 비고 |
|---|---|---|
| ① | `app/` 폴더 전체를 `%LOCALAPPDATA%\SenariGuild\chueok-portal\app` 으로 **복사** | 실제 서버는 이 복사본에서 돌아갑니다. 바탕화면 폴더에서 코드를 고치면 0.4초 뒤 자동으로 다시 복사됩니다. |
| ② | (있으면) `..\..\세나리스탯계산기\image` 폴더의 영웅·스킬 이미지를 복사 | 아래 "이상한 점 1번" 참고 |
| ③ | 처음 한 번 `npm ci` 로 라이브러리 설치 | `package-lock.json` 이 바뀌면 다시 설치 |
| ④ | DB 만들기 + 데이터 넣기 (`app/drizzle/0000 ~ 0020.sql`) | 아래 7장에서 자세히 설명 |
| ⑤ | `vinext dev` 로 웹 서버 실행 (포트 5180) | 서버가 뜨면 브라우저 자동 열기 |

DB 파일 위치는 원본 쪽 **`app/.wrangler/state`** 입니다(복사본 쪽이 아님). Git 에는 올라가지 않습니다.

### 1-3. 클라우드(리눅스)에서 똑같이 띄운 방법

cmd 는 `npm.cmd` 를 쓰는 **Windows 전용**이라 리눅스에선 그대로 안 돌아갑니다. 같은 단계를 손으로 실행했습니다.

```bash
cd app
npm ci
# 0000 ~ 0020 SQL 을 순서대로 적용
for f in drizzle/*.sql; do
  npx wrangler d1 execute DB --local --config wrangler.local.jsonc --persist-to <DB폴더> --file $f
done
CHUEOK_PORTAL_DATA_DIR=<DB폴더> npx vinext dev --port 5180 --hostname 127.0.0.1
```

결과: 모든 API 정상(200), 8개 탭 모두 화면이 뜨고, 시뮬레이터 1회 전투도 끝까지 돌아갔습니다.
검증 스크립트 `verify-replays.mjs`(85/85 통과), `verify-nvn-sim.mjs`(전부 통과)도 정상입니다.

---

## 2. 화면(탭)별 기능

왼쪽 메뉴는 두 묶음입니다. 위쪽 6개가 "핵심 DB & 시뮬레이터", 아래 2개가 "길드 통합 탭"입니다.

| 메뉴 | 담당 파일 | 하는 일 | 쓰는 API |
|---|---|---|---|
| 전체 진행 대시보드 | `app/app/page.tsx` | 영웅 수, 효과 승인율, 덱 수 같은 숫자 요약 + 바로가기 카드 | `/api/overview` |
| 효과 사전 · 템플릿 정비 | `EffectsWorkspace.tsx` | 스킬 효과(예: "방어력 감소")의 공식 정의를 정리. ① 사전 정비 ② 미매핑 후보 ③ 오타 보정 ④ 조건 문형, 4단계 작업 큐 | `/api/effects`, `/api/effects/usage` |
| 영웅 도감 · 스탯 DB | `HeroesWorkspace.tsx`, `HeroInfoModal.tsx`, `HeroStatTable.tsx`, `SkillCardDisplay.tsx`, `HeroEquipModal.tsx` | 영웅 126명 목록, 초월·잠재능력 슬라이더로 스탯 계산, 장비·장신구·펫 끼운 최종 스탯, 스킬 원문 편집, **나무위키 주소로 새 영웅 추가** | `/api/heroes`, `/api/heroes/[id]`, `/api/namu-import` |
| 장비 · 장신구 · 펫 도감 | `GearPetsWorkspace.tsx` | 장비 세트 9종, 장신구 32종(4~6성 = 96개), 펫 44종 조회 (읽기 전용) | `/api/gear-pets` |
| 컨텐츠 공략 · 덱 편성 | `DecksWorkspace.tsx`, `TeamLoadoutPanel.tsx`, `InGameTeamCard.tsx`, `FormationSkillModals.tsx` | 인게임 편성 화면처럼 영웅 배치, 진형·펫·스킬 순서 저장. PVE(공성전·강림원정대·레이드), PVP(결투장·총력전·길드전) | `/api/decks` |
| 전투 시뮬레이터 | `SimulatorWorkspace.tsx` + `lib/simulator/*` | 3v3·5v5·N vs M 자동 전투. 1회 정밀(스텝별 리플레이) 또는 100~1000회 반복(승률 통계). 저장된 덱/길드전 방어덱·카운터를 불러와 바로 대결 | `/api/simulator/catalog` |
| 길드원 관리 | `GuildManagerWorkspace.tsx` + `guild-manager.css` | 길드원 명단, 2주 단위 콘텐츠 참여 보드(공성·강림·길드전 체크), 시즌 통계, 시즌·백업 | `/api/guild-data` |
| 장비 판매 프리셋 | `PresetsWorkspace.tsx` → `public/preset-editor/` | 장비 옵션 매트릭스로 판매용 프리셋 30개 만들기. **별도 HTML 앱을 iframe 으로 끼워 넣은 구조** | `/api/presets` |

스크린샷:

| | |
|---|---|
| 대시보드 ![](structure/overview.png) | 효과 사전 ![](structure/effects.png) |
| 영웅 도감 ![](structure/heroes.png) | 영웅 상세(선란) ![](structure/heroes-detail.png) |
| 장비·펫 도감 ![](structure/gearpets.png) | 덱 편성 ![](structure/decks.png) |
| 시뮬레이터 ![](structure/simulator.png) | 시뮬레이션 1회 결과 ![](structure/simulator-run.png) |
| 길드원 관리 ![](structure/guild.png) | 장비 판매 프리셋 ![](structure/presets.png) |

왼쪽 아래 **통합 DB JSON 백업** 버튼은 `/api/backup` 을 불러 파일로 내려받습니다.

---

## 3. 폴더 구조

```text
senar-all_in_one/
├── 추억 길드 포털 시작.cmd     # 실행기 (start-local.mjs 를 부름)
├── README.md
├── docs/                       # 전투 규칙 문서, 인게임 도움말 대조 문서, (이 문서)
├── scripts/                    # 파이썬 보조 스크립트 (나무위키 파싱 → SQL 생성 등). 앱 실행엔 안 쓰임
└── app/                        # 실제 웹 앱
    ├── app/
    │   ├── page.tsx            # 메인 화면: 왼쪽 메뉴 + 탭 전환 + 대시보드
    │   ├── layout.tsx, globals.css
    │   └── api/                # 서버 쪽 창구 (아래 4장)
    ├── components/             # 탭별 화면 조각 (2장 표)
    ├── lib/
    │   ├── growth.ts           # 스탯 계산: 초월·잠재·장비·장신구·펫 → 최종 능력치
    │   ├── guideCatalog.ts     # 컨텐츠 목록(공성전 요일·보스 등), 진형 정보, 영웅 정렬 규칙
    │   ├── skillParser.ts      # 나무위키 스킬 원문 → 구조화 데이터
    │   ├── effectiveSkill.ts   # 각성/폼에 따라 실제 적용되는 스킬 고르기
    │   └── simulator/          # 전투 엔진 (UI 작업 때 건드리지 않기)
    ├── db/schema.ts            # DB 표(테이블) 정의
    ├── drizzle/0000~0020.sql   # DB 만들기 + 마스터 데이터 (7장)
    ├── seed/                   # 길드원/프리셋 초기 데이터 JSON
    ├── public/                 # 이미지(장비·장신구·펫), 아이콘, 폰트, preset-editor
    ├── scripts/                # start-local.mjs(실행기), verify-*.mjs(엔진 검증)
    ├── tests/replays/          # 실제 전투 기록 6개 (엔진 검증용 정답지)
    └── worker/index.ts         # Cloudflare 배포용 입구 (거의 비어 있음)
```

### 시뮬레이터 엔진 파일 (참고용, 수정 금지)

| 파일 | 역할 |
|---|---|
| `compiler.ts` | 덱(영웅·장비·펫·진형) → 전투용 유닛 데이터로 변환 |
| `battleEngine.ts` | **실제 N vs N 전투 진행** (턴 순서, 스킬, 반격, CC 등). 시뮬레이터 탭이 쓰는 엔진 |
| `formulas.ts` | 피해·회복·보호막·상태이상 확률 공식 |
| `heroHooks.ts` | 영웅별 특수 패시브 (부활, 귀면 중첩 등) |
| `monteCarlo.ts` | 여러 번 반복해서 승률 계산 |
| `prng.ts` | 시드 고정 난수 (같은 시드 = 같은 결과) |
| `simTypes.ts`, `types.ts` | 데이터 모양 정의 |
| `engine.ts` | **옛날 리플레이 검증용 엔진**. 화면에서는 안 쓰고 `verify-replays.mjs` 만 씀 |

---

## 4. 데이터 구조 (DB 표)

| 표 이름 | 들어있는 것 | 현재 개수 |
|---|---|---|
| `heroes` | 영웅 기본 정보 (이름, 등급, 역할, 진영, 물리/마법) | 126 |
| `hero_forms` | 영웅의 형태별(일반/각성) 기본 스탯·초월·잠재 | 151 (각성 25) |
| `hero_skills` | 형태별 스킬 (쿨타임, 각성 게이지, 효과 목록) | 626 |
| `effects` | 효과 사전 (예: 방어력 감소의 정의 문장) | 181 |
| `effect_candidates` | 효과 정리 작업 후보 (미매핑·오타·적용문형) | 1038 (대기 0) |
| `decks` | 저장된 덱 / 공략 | 181 (전부 길드전) |
| `gear_sets` / `accessories` / `pets` / `pet_potentials` | 장비 세트 / 장신구 / 펫 / 펫 잠재 | 9 / 96 / 44 / 36 |
| `portal_meta` | 이름표+JSON 통째 저장소. 길드원 관리 데이터, 장비 프리셋 데이터가 여기 한 칸씩 들어감 | 3 |

포인트:
- 영웅·효과·덱은 **표로 잘게** 저장되고, 길드원 관리·장비 프리셋은 **JSON 한 덩어리**로 통째 저장됩니다. 두 탭은 원래 따로 있던 앱을 옮겨온 것이라 그렇습니다(메뉴에도 "4단계 이관 예정"이라고 적혀 있음).
- 길드원 관리와 프리셋은 DB 가 비어 있으면 `app/seed/*.json` 으로 자동 채워집니다.

---

## 5. 데이터 흐름

**처음 화면이 열릴 때** (`page.tsx`)
`/api/overview`, `/api/heroes`, `/api/gear-pets` 3개를 불러서 메뉴 옆 숫자와 영웅·장비·펫 목록을 준비해 두고, 각 탭에 나눠 줍니다.

**영웅 수정** → `PATCH /api/heroes/[id]` → `heroes`, `hero_forms`, `hero_skills` 표 갱신

**덱 저장** → `POST /api/decks` → `decks` 표에 저장 / 삭제는 `DELETE /api/decks`

**효과 정비** → `POST /api/effects` (승인, 병합, 신규 등록 등) → `effects`, `effect_candidates` 갱신

**시뮬레이터** → `/api/simulator/catalog` 로 영웅·스킬·장비·펫·효과·덱을 **한꺼번에(약 5.5MB)** 받은 뒤, 전투 계산은 서버를 거치지 않고 브라우저에서 바로 돌립니다.

**길드원 관리** → 바뀔 때마다 브라우저 저장소(localStorage)에 먼저 저장 + 잠시 뒤 `POST /api/guild-data` 로 DB 저장. DB 가 안 되면 브라우저 저장본으로 버팁니다.

**장비 판매 프리셋** → iframe 안의 `preset-editor/app.js` 가 직접 `/api/presets` 를 GET/PUT 합니다.

---

## 6. 이상하거나 확신이 없는 부분

### 코드·동작 쪽 (확인된 사실)

1. **영웅 초상화·스킬 아이콘이 저장소에 없음.** 실행해 보니 영웅·스킬 이미지가 전부 404(깨진 그림)로 나왔습니다(영웅 상세 스크린샷 참고). 이미지 출처는 아래와 같습니다.
   - **화면은 DB 에 적힌 경로를 그대로 씁니다.** `heroes.image_path`, `hero_forms.image_path`, `hero_skills.icon_path` 에 `/image/101196.png` 같은 경로가 들어 있고, 서버는 이 경로를 `app/public/image/` 폴더에서 찾습니다. 외부 URL 에서 실시간으로 받아오지는 않습니다.
   - DB 가 찾는 서로 다른 파일은 **642개**인데 저장소에는 **하나도 없습니다**. 종류는 영웅 ID 번호 이름(`101196.png`, 236곳), 스킬 텍스처(`skills/Tex_Skill_….png`, 503곳), 나무위키에서 받은 것(`namu_….png`, 82곳)입니다. Git 기록을 봐도 커밋된 적이 없습니다.
   - **펫·장비·장신구 이미지는 저장소(`app/public/image/`)에 직접 커밋되어 있어서** 보이는 것입니다.
   - 영웅·스킬 이미지는 원래 작성자 PC 의 별도 프로젝트 폴더 **`세나리스탯계산기\image`** 에 있습니다. 실행기(`start-local.mjs`)가 `app` 기준 두 단계 위(`..\..\세나리스탯계산기\image`)에서 이 폴더를 찾아 복사하는데, 작성자 PC 에서는 이 위치가 `OneDrive\workspace_giwook\세븐나이츠리버스\세나리스탯계산기\image` 이었습니다(`scripts/process_assets.py`, `sync_heroes_and_images.py` 에 경로가 남아 있음). 성욱님 PC 의 `Desktop\project` 에는 이 폴더가 없어서 복사가 조용히 건너뛰어집니다.
   - **경로 방식:** 실행기의 경로는 상대경로입니다(`start-local.mjs` 20번째 줄). 반면 `scripts/process_assets.py`, `clean_pet_bg.py`, `download_ring_images.py`, `download_pet_images.py` 에는 작성자 PC 의 절대경로(`c:\Users\jusse\OneDrive\...`)가 박혀 있습니다(데이터 생성용이라 앱 실행과는 무관).
   - **복사 조건의 함정:** `start-local.mjs` 57~60번째 줄은 실행 폴더에 `pet_clean_pet_1.png` 또는 `gear/10162100.png` 가 **없을 때만** 이미지 폴더를 복사합니다. 그런데 두 파일 모두 저장소에 들어 있어 앞 단계(소스 복사)에서 이미 생기므로, `세나리스탯계산기\image` 폴더를 놓아도 **복사가 일어나지 않습니다.**
   - 해결 방법(아직 안 함): 작성자에게 `세나리스탯계산기\image` 폴더를 받아 `Desktop\project\세나리스탯계산기\image` 에 두거나, 그 이미지들을 이 저장소 `app/public/image/` 에 커밋하는 방법이 있습니다.
2. **"통합 DB JSON 백업"이 통합이 아님.** 효과·영웅·덱만 담고, **길드원 관리, 장비 프리셋, 장비·장신구·펫 데이터는 빠져 있습니다.** 이 버튼만 믿고 백업하면 길드원 기록은 남지 않습니다(길드원 관리 탭 안에 별도 "데이터 백업" 버튼이 있음).
3. **대시보드 문구가 숫자와 안 맞음.** "미매핑 74건", "124명 전 영웅" 이 글자로 박혀 있는데 실제로는 미매핑 0건, 영웅 126명입니다.
4. **효과 승인 0/181, 검수 완료 영웅 0명.** 후보 큐는 다 처리됐는데 "승인" 표시는 하나도 안 된 상태입니다. 의도된 건지(아직 검토 전) 확인이 필요합니다.
5. **덱 181개가 전부 길드전.** serab.dev 에서 가져온 길드전 방어덱·카운터 180개 + 1개이고, 공성전·레이드 등 다른 컨텐츠 공략은 아직 비어 있습니다.
6. **길드원 관리 탭은 화면 안에 메뉴가 하나 더 있음.** 포털 왼쪽 메뉴 안에 "SENARI 길드 운영실" 이라는 두 번째 메뉴가 또 있고, 이름도 "추억"이 아니라 "세나리"입니다. 오른쪽 표가 잘려서 가로 스크롤이 필요합니다.
7. **장비 판매 프리셋 화면에 "presets.json 저장됨" 이라고 표시**되지만 실제 저장은 DB(`portal_meta`)입니다. 옛 앱 시절 문구가 남은 것으로 보입니다.
8. **전투 엔진이 2개.** 화면은 `battleEngine.ts` 를 쓰고, `engine.ts` 는 옛 검증 스크립트 전용입니다. 둘의 규칙이 서로 다를 수 있습니다.
9. **타입 검사 오류 17개.** README 는 커밋 전에 `npx tsc --noEmit` 를 통과하라고 하지만 지금도 17개가 납니다(`HeroesWorkspace.tsx` 12개, `EffectsWorkspace.tsx` 3개, `page.tsx` 1개, `engine.ts` 1개). 실행에는 영향 없습니다.
10. **실행기는 Windows 전용.** `npm.cmd` 를 직접 부르기 때문에 맥/리눅스에선 cmd 방식으로 못 띄웁니다.
11. **검증 스크립트가 package.json 에 등록돼 있지 않음.** `node scripts/verify-replays.mjs` 처럼 직접 불러야 합니다.

### 인게임 내용 쪽 (성욱님께 질문)

- Q1. 영웅 126명 / 형태 151개(각성 25개)가 현재 인게임 기준과 맞나요?
- Q2. 시뮬레이션 첫 줄에 "아군 속공 77 vs 적군 속공 77 → 선공: 적군" 이 나옵니다. 속공이 같으면 실제 게임에선 어느 쪽이 먼저인가요? (지금은 적군 선공으로 처리)
- Q3. 영웅 상세에서 선란(각성, 6초월, 장비 없음)의 치명타 확률이 23%, 치명타 피해 150%로 나옵니다. 장비 없는 기본값이 맞나요?
- Q4. 덱 편성의 "공성전 월~일 · 1팀 5인 · 70턴", "강림원정대 2팀 · 턴 이어받기", "총력전 일반2·고급3·희귀4·전설5팀" 이 현재 컨텐츠 규칙과 같은가요?
- Q5. 장신구 풀강 기본 능력치 "6성 +10% · 5성 +7% · 4성 +5%", 6성 +15 무기 "공격력 +304" 같은 고정 수치가 맞나요?
- Q6. 길드원 관리의 2주 단위 보드에서 "강림원정대 · 2주에 한 번" 과 요일별 "전투/준비" 배치(월·수·토 전투)가 실제 일정과 같은가요?

---

## 7. DB 버전별 적재 과정과 "하나로 합치기" 가능성

### 지금 어떻게 동작하나

`app/drizzle/` 에 SQL 파일 21개가 있고, 실행기가 **표식 파일**(`app/.wrangler/state/.seeded-v1` ~ `.seeded-v17`)을 보고 "아직 안 한 것만" 순서대로 적용합니다.

| 파일 | 내용 | 성격 |
|---|---|---|
| 0000 | 표 만들기 | 매번 실행 (이미 있으면 그냥 넘어감) |
| 0001 | 최초 마스터 데이터 (5.3MB) | 넣기 |
| 0002~0004 | 나무위키 업데이트, 전체 재파싱 | 고치기 + 지우고 다시 넣기 |
| 0005~0010 | 효과 사전 정리 1~3단계, 템플릿화, 태깅 | 대부분 고치기(UPDATE) |
| 0011 | 밀리아 리메이크 | 스킬 지우고 다시 넣기 |
| 0012 | 장비·장신구·펫 | **표를 지웠다가(DROP) 새로 만듦** |
| 0013~0015 | 덱/펫/장신구 표에 칸 추가 | **표 구조 변경(ALTER)** → 두 번 실행하면 오류 |
| 0016~0019 | 이미지 경로, 스탯 보정 | 고치기 |
| 0020 | serab 길드전 덱 180개 | serab 덱만 지우고 다시 넣기 |

처음 설치하는 PC 는 21개를 전부 차례로 돌리고, 이미 쓰던 PC 는 새로 추가된 번호만 돌립니다. 그래서 cmd 창에 "v11 적용… v12 적용…" 이 줄줄이 나옵니다.

### 하나로 합칠 수 있나? → 가능합니다

방법: 0000~0020 을 모두 적용한 **최종 상태 DB 를 통째로 SQL 1개로 뽑아서**(예: `0000_full_baseline.sql`), 새 PC 는 이 파일 하나만 실행하게 바꾸면 됩니다. 처음 실행이 빨라지고 cmd 코드도 짧아집니다.

### 주의할 점

1. **이미 쓰고 있는 PC 와의 호환.** 성욱님 PC 처럼 이미 v17 까지 적용된 DB 에 새 통합 파일을 또 돌리면, `ALTER TABLE` 이 "이미 있는 칸" 오류를 내거나 `INSERT OR REPLACE` 가 직접 고친 영웅 데이터를 원본으로 덮어쓸 수 있습니다. → "표식이 하나도 없는 새 DB 일 때만 통합본, 이미 있는 DB 는 아무것도 안 함" 처럼 갈라야 합니다.
2. **내가 앱에서 고친 데이터가 사라지지 않게.** 영웅 스킬 편집, 효과 승인, 직접 만든 덱은 DB 에만 있습니다. 통합본을 만들 때 기준을 "깨끗한 원본"으로 할지 "지금 내 DB"로 할지 정해야 합니다.
3. **길드원/프리셋 데이터는 별개.** `portal_meta` 의 길드원·프리셋 데이터는 seed JSON 으로 따로 채워지므로 통합본에 넣지 않는 게 안전합니다(넣으면 실제 길드 기록을 덮어쓸 위험).
4. **앞으로의 업데이트 규칙.** 합친 뒤에도 새 패치(예: 0021)는 지금처럼 "추가 파일 + 표식"으로 쌓이게 됩니다. 일정 주기(예: 시즌마다)로 다시 통합본을 만드는 식으로 운영하면 됩니다.
5. **실행 전 백업.** 바꾸기 전에 `app/.wrangler/state` 폴더를 통째로 복사해 두면 언제든 되돌릴 수 있습니다.
