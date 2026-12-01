# 추억 길드 통합 웹 포털 (Seven Knights Rebirth)

길드원 관리, 장비 판매 프리셋, 영웅·효과 마스터 DB, 컨텐츠별 덱 빌더·스킬 예약, 전투 시뮬레이터를 하나로 통합한 로컬 우선(Local-First) + Cloudflare Workers(D1) 호환 웹 포털입니다.

---

## 1. 로컬 실행 방법 (최초 클론 포함)

1. 저장소를 클론합니다:
   ```bash
   git clone https://github.com/jusseyo10/senar-all_in_one.git
   cd senar-all_in_one
   ```
2. `추억 길드 포털 시작.cmd`를 더블클릭합니다.
   - 최초 실행 시 의존성 설치, 이미지 에셋(`app/public/image`, `app/public/icons`, `app/public/preset-editor`) 동기화, 로컬 D1(SQLite) 스키마 및 마스터 데이터(`app/drizzle/0000` ~ `0020`) 적재가 자동으로 수행됩니다.
   - 길드 관리(`/api/guild-data`) 및 장비 프리셋(`/api/presets`)은 최초 접속 시 `app/seed/`의 시드 JSON으로 자동 초기화됩니다.
3. 브라우저에서 `http://127.0.0.1:5180/`이 열립니다.

---

## 2. 폴더 구조

```text
├── 추억 길드 포털 시작.cmd      # 원클릭 로컬 실행기 (포트 5180)
├── docs/                        # 전투 시스템 규칙 및 인게임 도움말 감사 문서
├── scripts/                     # 데이터/이미지 파싱 보조 스크립트
└── app/                         # Next.js + Cloudflare D1 (Drizzle) 웹 앱
    ├── app/                     # 페이지 및 API 라우트 (/api/heroes, /api/guild-data, /api/presets 등)
    ├── components/              # 7대 도메인별 UI 컴포넌트
    │   ├── effects/             # 1. 효과 사전 및 템플릿 (EffectsWorkspace)
    │   ├── heroes/              # 2. 영웅 도감 및 스탯 DB (HeroesWorkspace, 모달/테이블)
    │   ├── gear-pets/           # 3. 장비 · 장신구 · 펫 도감 (GearPetsWorkspace)
    │   ├── decks/               # 4. 덱 편성 및 컨텐츠 공략 (DecksWorkspace, 로드아웃)
    │   ├── simulator/           # 5. 전투 시뮬레이터 (SimulatorWorkspace)
    │   ├── presets/             # 6. 장비 판매 프리셋 (PresetsWorkspace)
    │   └── guild-manager/       # 7. 길드원 관리 (GuildManagerWorkspace, guild-manager.css)
    ├── db/                      # Drizzle 스키마 및 D1 바인딩
    ├── drizzle/                 # SQL 마이그레이션 및 마스터 시드 (0000 ~ 0020)
    ├── lib/simulator/           # 전투 시뮬레이터 코어 엔진 (수식·컴파일러·훅·엔진)
    ├── public/                  # 영웅/장비/반지/펫 이미지 및 프리셋 에디터 정적 에셋
    └── seed/                    # 길드 관리 / 장비 프리셋 초기 시드 JSON
```

---

## 3. 협업 & 브랜치 워크플로우 (UI 작업 시)

- `main` 브랜치는 항상 동작 가능한 기준 버전으로 유지합니다.
- UI 수정이나 신규 기능 작업은 반드시 새 브랜치를 생성해서 진행합니다:
  ```bash
  git checkout main
  git pull origin main
  git checkout -b feat/ui-개선내용
  ```
- **참고**:
  - UI 작업은 주로 `app/app/page.tsx`, `app/app/globals.css`, `app/components/*`에서 진행합니다.
  - 전투 엔진(`app/lib/simulator/*`)은 실측 검증 스위트(`verify-replays.mjs`, `verify-nvn-sim.mjs`)와 연동되어 있으므로, UI 브랜치에서는 가급적 건드리지 않는 것을 권장합니다.
  - 커밋 전 `npx tsc --noEmit`으로 타입 오류가 없는지 확인 후 Pull Request를 올려주세요.

---

## 4. 데이터 저장 구조

- 로컬 D1 SQLite DB는 `app/.wrangler/state` 아래에 영구 저장되며 `.gitignore`에 의해 Git에 올라가지 않습니다.
- 좌측 하단 **통합 DB JSON 백업** 버튼으로 언제든 전체 DB 스냅샷을 파일로 내려받을 수 있습니다.
