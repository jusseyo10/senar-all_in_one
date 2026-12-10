"use client";

import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useState } from "react";
import {
  BookOpen,
  Compass,
  FlaskConical,
  Network,
  Download,
  Gem,
  Layers,
  Library,
  Menu,
  Shield,
  Sliders,
  Sparkles,
  Swords,
  Users,
} from "lucide-react";
import type { HeroListItem } from "@/components/heroes/HeroesWorkspace";

// 탭 화면은 그 탭을 처음 열 때 불러온다 (첫 화면에서 모든 탭 코드를 한꺼번에 받으면
// 개발 서버가 수백 개 모듈을 변환하느라 첫 로딩·클릭이 늦어짐, 2026-12-10 측정).
// 첫 화면이 뜬 뒤 잠시 쉬었다가 나머지 탭도 뒤에서 미리 받아 두어 탭 전환은 그대로 빠르게 유지한다.
const tabLoaders = {
  effects: () => import("@/components/effects/EffectsWorkspace"),
  encyclopedia: () => import("@/components/encyclopedia/EncyclopediaWorkspace"),
  devops: () => import("@/components/dev-skill-ops/SkillOpsStudio"),
  devarch: () => import("@/components/dev-engine-architecture/EngineArchitectureWorkspace"),
  heroes: () => import("@/components/heroes/HeroesWorkspace"),
  gearpets: () => import("@/components/gear-pets/GearPetsWorkspace"),
  decks: () => import("@/components/decks/DecksWorkspace"),
  simulator: () => import("@/components/simulator/SimulatorWorkspace"),
  guild: () => import("@/components/guild-manager/GuildManagerWorkspace"),
  presets: () => import("@/components/presets/PresetsWorkspace"),
} as const;
const EffectsWorkspace = lazy(tabLoaders.effects);
const EncyclopediaWorkspace = lazy(tabLoaders.encyclopedia);
const SkillOpsStudio = lazy(tabLoaders.devops);
const EngineArchitectureWorkspace = lazy(tabLoaders.devarch);
const HeroesWorkspace = lazy(tabLoaders.heroes);
const GearPetsWorkspace = lazy(tabLoaders.gearpets);
const DecksWorkspace = lazy(tabLoaders.decks);
const SimulatorWorkspace = lazy(tabLoaders.simulator);
const GuildManagerWorkspace = lazy(tabLoaders.guild);
const PresetsWorkspace = lazy(tabLoaders.presets);

function TabLoading() {
  return <div className="p-8 text-sm font-bold text-slate-500">화면을 불러오는 중…</div>;
}
import type { AccessoryItem, GearSetItem, PetItem, PetPotentialItem } from "@/lib/growth";

// 예전 영웅 DB 탭(다른 개발자 작업)을 메뉴에 다시 보이게 하려면 true
const SHOW_LEGACY_HERO_TAB = false;

const TAB_KEYS = ["overview", "effects", "encyclopedia", "devops", "devarch", "heroes", "gearpets", "decks", "simulator", "guild", "presets"] as const;
type TabKey = (typeof TAB_KEYS)[number];

// 주소 끝(#devarch 등)에 지금 탭을 적어 두어 새로고침해도 같은 탭이 열리게 한다.
function tabFromHash(): TabKey {
  const key = window.location.hash.slice(1);
  if (key === "heroes" && !SHOW_LEGACY_HERO_TAB) return "overview";
  return (TAB_KEYS as readonly string[]).includes(key) ? (key as TabKey) : "overview";
}

interface OverviewStats {
  heroes: number;
  forms: number;
  awakenedForms: number;
  reviewedHeroes: number;
  effects: number;
  approvedEffects: number;
  missingDetailEffects: number;
  unmappedCandidates: number;
  typoCandidates: number;
  pendingAppCandidates: number;
  decks: number;
  gearSets?: number;
  accessories?: number;
  pets?: number;
}

export default function ChueokGuildPortalPage() {
  const [tab, setTabState] = useState<TabKey>("overview");
  // 왼쪽 메뉴 접기 (임시): 창이 좁으면 기본 접힘, 넓어지면 다시 펼침
  const [navOpen, setNavOpen] = useState(true);
  useLayoutEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    setNavOpen(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setNavOpen(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // 처음 열 때·뒤로/앞으로 가기 때 주소의 탭을 읽는다.
  useLayoutEffect(() => {
    const sync = () => setTabState(tabFromHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const setTab = useCallback((next: TabKey) => {
    setTabState(next);
    const target = next === "overview" ? "" : `#${next}`;
    if (window.location.hash !== target) {
      window.history.pushState(null, "", target || window.location.pathname + window.location.search);
    }
  }, []);
  const [overview, setOverview] = useState<OverviewStats | null>(null);
  const [heroes, setHeroes] = useState<HeroListItem[]>([]);
  const [gearSets, setGearSets] = useState<GearSetItem[]>([]);
  const [accessories, setAccessories] = useState<AccessoryItem[]>([]);
  const [pets, setPets] = useState<PetItem[]>([]);
  const [petPotentials, setPetPotentials] = useState<PetPotentialItem[]>([]);
  const [heroFocus, setHeroFocus] = useState<{
    heroId: string;
    formName?: string;
    skillId?: string;
    nonce: number;
  } | null>(null);

  const navigateToHero = useCallback((heroId: string, formName?: string, skillId?: string) => {
    setHeroFocus({ heroId, formName, skillId, nonce: Date.now() });
    setTab("encyclopedia");
  }, [setTab]);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/overview");
      if (res.ok) setOverview(await res.json());
    } catch {
      // ignore transient startup
    }
  }, []);

  const loadHeroes = useCallback(async () => {
    try {
      const res = await fetch("/api/heroes");
      if (res.ok) {
        const data = await res.json();
        setHeroes(data.heroes || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadGearPets = useCallback(async () => {
    try {
      const res = await fetch("/api/gear-pets");
      if (res.ok) {
        const data = (await res.json()) as {
          gearSets?: GearSetItem[];
          accessories?: AccessoryItem[];
          pets?: PetItem[];
          petPotentials?: PetPotentialItem[];
        };
        setGearSets(data.gearSets || []);
        setAccessories(data.accessories || []);
        setPets(data.pets || []);
        setPetPotentials(data.petPotentials || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadOverview();
    loadHeroes();
    loadGearPets();
  }, [loadOverview, loadHeroes, loadGearPets]);

  // 첫 화면이 자리 잡은 뒤 나머지 탭 코드를 하나씩 미리 받아 둔다 (지금 탭은 먼저).
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      for (const load of Object.values(tabLoaders)) {
        if (cancelled) return;
        try {
          await load();
        } catch {
          // 미리 받기 실패는 무시 (탭을 열 때 다시 시도됨)
        }
      }
    }, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  async function downloadBackupJson() {
    const res = await fetch("/api/backup");
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chueok-guild-portal-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className={`portal-shell ${navOpen ? "" : "nav-closed"}`}>
      <button
        type="button"
        className="portal-nav-toggle"
        onClick={() => setNavOpen((v) => !v)}
        aria-label={navOpen ? "메뉴 접기" : "메뉴 펼치기"}
        title={navOpen ? "메뉴 접기" : "메뉴 펼치기"}
      >
        <Menu className="w-5 h-5" />
      </button>
      {/* Persistent Left Sidebar */}
      <aside className="portal-sidebar">
        <div className="flex items-center gap-3 px-2 pl-11">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#efcf8d] to-[#b8893b] text-[#17263d] grid place-items-center font-black text-lg shadow">
            추억
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-white tracking-wide">추억 길드 포털</h1>
            <p className="text-[10px] font-bold text-[#8ea0bc] tracking-widest uppercase">
              Seven Knights Rebirth
            </p>
          </div>
        </div>

        <div className="mt-5 mb-4 px-3 py-2.5 rounded-xl bg-[#202f47] border border-[#324563] flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#efcf8d]">로컬 마스터 모드</div>
            <div className="text-[11px] text-[#95a6c0]">D1 SQLite 실시간 저장 중</div>
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
        </div>

        <div className="text-[10px] font-bold text-[#7588a3] tracking-wider px-2.5 mb-1.5">
          핵심 DB & 시뮬레이터 (3번 프로젝트)
        </div>
        <nav className="space-y-1">
          <button
            onClick={() => setTab("overview")}
            className={`nav-btn ${tab === "overview" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Compass className="w-4 h-4" /> 전체 진행 대시보드
            </span>
          </button>

          <button
            onClick={() => setTab("effects")}
            className={`nav-btn ${tab === "effects" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4" /> 효과 사전 · 템플릿 정비
            </span>
            {overview && (
              <span className="px-1.5 py-0.5 rounded bg-amber-400/20 text-[#efcf8d] text-[10px] font-bold">
                {overview.approvedEffects}/{overview.effects}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab("encyclopedia")}
            className={`nav-btn ${tab === "encyclopedia" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Library className="w-4 h-4" /> 도감·스탯 DB
            </span>
            {overview && (
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] font-bold">
                {overview.heroes}명
              </span>
            )}
          </button>

          <button
            onClick={() => setTab("devops")}
            className={`nav-btn ${tab === "devops" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <FlaskConical className="w-4 h-4" /> Dev-스킬 ops 분리
            </span>
          </button>

          <button
            onClick={() => setTab("devarch")}
            className={`nav-btn ${tab === "devarch" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Network className="w-4 h-4" /> Dev-engine architecture
            </span>
          </button>

          {/* 예전 "영웅 도감 · 스탯 DB" 탭: 도감·스탯 DB 로 통합하면서 메뉴에서만 숨김 (코드는 그대로, 되돌리려면 SHOW_LEGACY_HERO_TAB 을 true 로) */}
          {SHOW_LEGACY_HERO_TAB && (
            <button
              onClick={() => setTab("heroes")}
              className={`nav-btn ${tab === "heroes" ? "active" : ""}`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4" /> 영웅 도감 · 스탯 DB
              </span>
              {overview && (
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] font-bold">
                  {overview.heroes}명
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => setTab("gearpets")}
            className={`nav-btn ${tab === "gearpets" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Gem className="w-4 h-4" /> 장비 · 장신구 · 펫 도감
            </span>
            {overview && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-200 text-[10px] font-bold">
                {(overview.gearSets ?? 0) + (overview.accessories ?? 0) + (overview.pets ?? 0)}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab("decks")}
            className={`nav-btn ${tab === "decks" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Layers className="w-4 h-4" /> 컨텐츠 공략 · 덱 편성
            </span>
            {overview && (
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200 text-[10px] font-bold">
                {overview.decks}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab("simulator")}
            className={`nav-btn ${tab === "simulator" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Swords className="w-4 h-4" /> 전투 시뮬레이터
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 text-emerald-200 text-[10px] font-bold">
              N vs N
            </span>
          </button>
        </nav>

        <div className="text-[10px] font-bold text-[#7588a3] tracking-wider px-2.5 mt-6 mb-1.5">
          길드 통합 탭 (4단계 이관 예정)
        </div>
        <nav className="space-y-1">
          <button
            onClick={() => setTab("guild")}
            className={`nav-btn ${tab === "guild" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4" /> 길드원 관리
            </span>
          </button>
          <button
            onClick={() => setTab("presets")}
            className={`nav-btn ${tab === "presets" ? "active" : ""}`}
          >
            <span className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4" /> 장비 판매 프리셋
            </span>
          </button>
        </nav>

        <div className="mt-auto pt-4 border-t border-[#293c59] space-y-2">
          <button
            onClick={downloadBackupJson}
            className="w-full py-2 px-3 rounded-lg bg-[#243756] hover:bg-[#2d456b] text-xs font-bold text-white flex items-center justify-center gap-2 transition"
          >
            <Download className="w-3.5 h-3.5" /> 통합 DB JSON 백업
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="portal-main">
        {tab === "overview" && (
          <div className="space-y-6 max-w-6xl">
            <div className="panel-card p-6 bg-gradient-to-r from-[#17263d] to-[#243b5e] text-white border-none">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[#efcf8d] text-xs font-bold">
                    추억 길드 통합 웹 포털 · Phase 1 구축 완료
                  </span>
                  <h2 className="text-2xl font-extrabold mt-2">
                    영웅 · 효과 마스터 DB & 컨텐츠 덱 빌더 워크스페이스
                  </h2>
                  <p className="text-sm text-slate-300 mt-1">
                    모든 변경 사항은 브라우저 임시 저장소가 아닌 로컬 Cloudflare D1(SQLite) 파일에 즉시 영구 저장되며, 완성 후 그대로 웹에 배포할 수 있습니다.
                  </p>
                </div>
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="panel-card p-4">
                <div className="text-xs font-bold text-slate-500">정제된 고유 영웅 로스터</div>
                <div className="text-2xl font-black text-slate-900 mt-1">
                  {overview?.heroes ?? "-"}명
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  형태 {overview?.forms ?? 0}개 (각성 {overview?.awakenedForms ?? 0}개 · 리 중복 병합 완료)
                </div>
              </div>

              <div className="panel-card p-4">
                <div className="text-xs font-bold text-slate-500">공식 효과 사전 승인율</div>
                <div className="text-2xl font-black text-blue-600 mt-1">
                  {overview ? `${overview.approvedEffects} / ${overview.effects}` : "-"}
                </div>
                <div className="text-xs text-amber-700 font-semibold mt-1">
                  상세 정의 누락 {overview?.missingDetailEffects ?? 0}종
                </div>
              </div>

              <div className="panel-card p-4">
                <div className="text-xs font-bold text-slate-500">정리 대기 후보 큐</div>
                <div className="text-2xl font-black text-amber-600 mt-1">
                  미매핑 {overview?.unmappedCandidates ?? 0}건
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  오타 의심 {overview?.typoCandidates ?? 0}건 · 적용 후보 {overview?.pendingAppCandidates ?? 0}건
                </div>
              </div>

              <div className="panel-card p-4">
                <div className="text-xs font-bold text-slate-500">컨텐츠별 추천 덱 DB</div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  {overview?.decks ?? 0}개 프리셋
                </div>
                <div className="text-xs text-slate-500 mt-1">3인/5인 편성 & 스킬 예약 순서 지원</div>
              </div>
            </div>

            {/* Recommended Workflow Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="panel-card p-5 flex flex-col justify-between space-y-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-xs font-bold">
                    추천 1순위 작업
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-2">
                    효과 사전 · 템플릿 정비하기
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    ① 오타 후보 일괄 교정 → ② 미매핑 74건 별칭 병합/신규 등록 → ③ 정의 누락 핵심 효과 채우기 및 적용 문형 일괄 승인을 한 화면에서 처리합니다.
                  </p>
                </div>
                <button
                  onClick={() => setTab("effects")}
                  className="w-full py-2 rounded-lg bg-[#17263d] text-white text-xs font-bold"
                >
                  효과 정비 워크스페이스 열기 →
                </button>
              </div>

              <div className="panel-card p-5 flex flex-col justify-between space-y-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-xs font-bold">
                    전 영웅 스탯 계산기 탑재
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-2">
                    영웅 도감 & 스킬 수치 검수
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    선란에만 있던 초월(0~12)·잠재능력(Lv.0~30) 계산기를 124명 전 영웅으로 확장했습니다. 스킬 쿨타임·각성 게이지·원문도 바로 고치고 저장할 수 있습니다.
                  </p>
                </div>
                <button
                  onClick={() => setTab("encyclopedia")}
                  className="w-full py-2 rounded-lg bg-blue-600 text-white text-xs font-bold"
                >
                  도감·스탯 DB 열기 →
                </button>
              </div>

              <div className="panel-card p-5 flex flex-col justify-between space-y-4">
                <div>
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-xs font-bold">
                    실사용 가능 v0.1
                  </span>
                  <h3 className="text-base font-extrabold text-slate-900 mt-2">
                    컨텐츠별 덱 빌더 & 스킬 예약
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    길드전(3인)·공성전·강림원정대·결투장·레이드(5인) 덱을 짜고 스킬 아이콘 클릭만으로 1순·2순·3순 스킬 예약 순서를 저장합니다.
                  </p>
                </div>
                <button
                  onClick={() => setTab("decks")}
                  className="w-full py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                >
                  덱 빌더 · 스킬 예약 열기 →
                </button>
              </div>
            </div>
          </div>
        )}

        <Suspense fallback={<TabLoading />}>
        {tab === "effects" && (
          <EffectsWorkspace onChanged={loadOverview} onNavigateToHero={navigateToHero} />
        )}

        {tab === "encyclopedia" && (
          <EncyclopediaWorkspace
            focus={heroFocus}
            onChanged={() => {
              loadHeroes();
              loadOverview();
            }}
          />
        )}

        {tab === "devops" && <SkillOpsStudio />}
        {tab === "devarch" && <EngineArchitectureWorkspace />}

        {tab === "heroes" && (
          <HeroesWorkspace
            heroes={heroes}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            petPotentials={petPotentials}
            initialFocus={heroFocus}
            onReloadHeroes={() => {
              loadHeroes();
              loadOverview();
            }}
          />
        )}

        {tab === "gearpets" && (
          <GearPetsWorkspace
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            petPotentials={petPotentials}
          />
        )}

        {tab === "decks" && (
          <DecksWorkspace
            heroes={heroes}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            onChanged={loadOverview}
          />
        )}

        {tab === "simulator" && (
          <SimulatorWorkspace
            heroes={heroes}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
          />
        )}

        {tab === "guild" && <GuildManagerWorkspace />}

        {tab === "presets" && <PresetsWorkspace />}
        </Suspense>
      </main>
    </div>
  );
}
