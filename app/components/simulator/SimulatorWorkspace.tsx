"use client";

import { QueueLanes } from "./QueueLanes";
import { EffectGlossaryContext } from "./effectTooltip";
import { BuffBadge, BuffBadgeLegend, PetBadge } from "./BuffBadge";
import { buffBadgeText, splitByDispel, unitBuffBadges } from "@/lib/simulator/buffClass";
import type { BuffBadgeView } from "@/lib/simulator/buffClass";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DrawnCompass, DrawnVS, DrawnVsBeam, DRAWN_STAGE_BG, useDrawnDecor } from "@/components/decks/DrawnDecor";
import {
  ArrowLeftRight,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  List,
  Lock,
  Pause,
  PawPrint,
  Pencil,
  Plus,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Square,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import HeroInfoModal from "@/components/heroes/HeroInfoModal";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import InGameTeamCard, { calcSlotSpeed } from "@/components/decks/InGameTeamCard";
import { FormationModal, PetDetailModal, SkillReserveModal } from "@/components/decks/FormationSkillModals";
import TeamLoadoutPanel from "@/components/decks/TeamLoadoutPanel";
import HeroIcon, { CARD, cq, cornerBadgeStyle, NameBand, OverlapStars, PET_STAR_TRANSCENDENCE, HERO_ROLE_ICONS, heroIngameBgSrc, heroPortraitSrc, useHeroPortraits, UnitPortraitImg, HeroPortraitImg } from "@/components/heroes/HeroIcon";
import BattleStage25D from "@/components/simulator/BattleStage25D";
import BattleTimelineScrubber, { HeroSkillBarOverlay, type ManualTurnState } from "@/components/simulator/BattleTimelineScrubber";
import PveEnemyFormationCard from "@/components/simulator/PveEnemyFormationCard";
import SkillDetailPopover from "@/components/simulator/SkillDetailPopover";
import {
  buildPlaybackTimeline,
  sampleTimelineAt,
  type InterpolatedUnitState,
} from "@/lib/simulator/playbackTimeline";
import { AccessoryItem, GearSetItem, PetItem } from "@/lib/growth";
import {
  applyGearPresetToSlot,
  extractHeroLoadout,
  formationCounts,
  GuideHeroSlot,
  GuideSkillStep,
  GuideTeamConfig,
  makeDefaultSlotGear,
  makeDefaultTeam,
  swapSlotHeroWithReserve,
  swapTeamPetWithReserve,
} from "@/lib/guideCatalog";
import type { HeroGearPresetsByHero } from "@/app/api/heroes/gear-presets/route";
import { compileTeamSetup } from "@/lib/simulator/compiler";
import { buildDebugTeamConfig, DEBUG_PRESETS_3V3, DebugPreset3v3 } from "@/lib/simulator/debugPresets";
import { Battle, runNvsNBattle, type AllyManualSkillOption } from "@/lib/simulator/battleEngine";
import { buildSiegeBattle } from "@/lib/simulator/pve/siege";
import { SIEGE_DAY_LABEL, type SiegeDay } from "@/lib/simulator/pve/siegeData";
import { runMonteCarloBatch } from "@/lib/simulator/monteCarlo";
import { compareHeroes } from "@/components/encyclopedia/heroReleaseDates";
import { getAllSiegeEnemyHeroes, siegeBossPassive } from "@/lib/simulator/pve/siege";
import {
  BattleEventLog,
  BattleResult,
  DEFAULT_SIM_TUNING,
  MonteCarloSummary,
  SimCatalog,
  SimHeroData,
  UnitMiniSnapshot,
} from "@/lib/simulator/simTypes";
import { petCropSrc, hasPetCrop } from "@/components/pets/petCrop";

interface RawDeckRow {
  id: string;
  content_type: string;
  sub_target: string;
  role_kind?: string;
  parent_deck_id?: string;
  title: string;
  formation: string;
  pet_name: string;
  slots_json: string;
  skill_order_json: string;
  teams_json?: string;
  notes?: string;
  updated_at?: string;
  /** 0075: base(기본, 잠금) / personal(개인) / community(공유). 없으면 base */
  preset_kind?: string;
  source_deck_id?: string;
  copy_count?: number;
}
// 프리셋 묶음 (사용자 2026-12-10 16:26Z): 콘텐츠 안에서도 세부 구분별로 — 공성전은 요일(sub_target siege_<요일>)
function presetGroupKey(d: RawDeckRow): string {
  return d.content_type === "공성전" ? `공성전|${d.sub_target || ""}` : `${d.content_type}|`;
}
// 기본 프리셋(개발자가 넣은 것)은 시뮬레이터에서 수정·덮어쓰기·삭제 잠금 (사용자 2026-12-10 10:10Z)
function isBasePreset(d: RawDeckRow): boolean {
  return (d.preset_kind || "base") === "base";
}

// 프리셋 만든 순서 (사용자 2026-12-10 09:58Z: 위에서 아래로 추가 순): 새 프리셋 id 의 시각(deck_<ms>_n),
// 없으면 마지막 저장 시각. 수정·덮어쓰기해도 id 가 그대로라 순서·번호가 안 바뀜
function deckCreatedKey(d: RawDeckRow): number {
  const m = /^deck_(\d{12,})/.exec(d.id);
  if (m) return Number(m[1]);
  const t = d.updated_at ? Date.parse(d.updated_at) : NaN;
  return Number.isFinite(t) ? t : 0;
}
function sortDecksByCreated(list: RawDeckRow[]): RawDeckRow[] {
  return list
    .map((d, i) => ({ d, i, k: deckCreatedKey(d) }))
    .sort((a, b) => a.k - b.k || b.i - a.i)
    .map((x) => x.d);
}
// 프리셋 제목에 적힌 전적: 카운터 "이름들 (펫) · N전 승률 X%", 방어덱 "이름들 (N전 · 방어 X%)"
function deckTitleRecord(title: string | undefined | null) {
  const t = title || "";
  const mc = /^(.*?)\s*\(([^)]*)\)\s*·\s*([\d,]+)\s*전\s*승률\s*(\d+)\s*%/.exec(t);
  const md = mc ? null : /^(.*?)\s*\(\s*([\d,]+)\s*전\s*·\s*방어\s*(\d+)\s*%\s*\)/.exec(t);
  return { mc, md };
}
// PvP 프리셋 정렬 (사용자 2026-12-10 16:22Z): 번호(만든 순) / 승률 높은 순 / 판수 많은 순.
// 전적 없는 프리셋은 맨 아래(만든 순). 번호는 정렬과 상관없이 그대로
type PresetSort = "made" | "rate" | "games";
function sortDecksForPreset(list: RawDeckRow[], sort: PresetSort): RawDeckRow[] {
  const made = sortDecksByCreated(list);
  if (sort === "made") return made;
  const rec = made.map((d, i) => {
    const { mc, md } = deckTitleRecord(d.title);
    const g = mc?.[3] ?? md?.[2];
    const r = mc?.[4] ?? md?.[3];
    return { d, i, games: g ? Number(g.replace(/,/g, "")) : -1, rate: r ? Number(r) : -1 };
  });
  rec.sort((a, b) =>
    sort === "rate"
      ? b.rate - a.rate || b.games - a.games || a.i - b.i
      : b.games - a.games || b.rate - a.rate || a.i - b.i
  );
  return rec.map((x) => x.d);
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateDeckTeams(d: RawDeckRow): GuideTeamConfig[] {
  const defaultSize: 3 | 5 = d.content_type === "길드전" ? 3 : 5;
  const base = makeDefaultTeam(0, d.title || "팀", defaultSize);
  const parsed = safeJson<GuideTeamConfig[]>(d.teams_json, []);
  if (Array.isArray(parsed) && parsed.length > 0) {
    return parsed.map((t, idx) => ({
      ...makeDefaultTeam(idx, `${d.title} (${idx + 1}팀)`, defaultSize),
      ...t,
      reservedSkills: Array.isArray(t.reservedSkills) ? t.reservedSkills : [],
      timelineSkills: Array.isArray(t.timelineSkills) ? t.timelineSkills : [],
    }));
  }
  const legacySlots = safeJson<GuideHeroSlot[]>(d.slots_json, []);
  const legacySkills = safeJson<GuideSkillStep[]>(d.skill_order_json, []);
  return [
    {
      ...base,
      formation: d.formation || base.formation,
      petName: d.pet_name || "",
      slots: legacySlots.length ? legacySlots : base.slots,
      reservedSkills: legacySkills.slice(0, 3),
      timelineSkills: legacySkills.length > 3 ? legacySkills : [],
    },
  ];
}

function hydrateDeckFirstTeam(d: RawDeckRow): GuideTeamConfig {
  return hydrateDeckTeams(d)[0];
}

// 덱 프리셋 콘텐츠 구분 (사용자 2026-12-10): 프리셋은 콘텐츠마다 따로 저장(한 콘텐츠 = 한 줄).
// 여러 콘텐츠에 넣으면 콘텐츠별로 복사본이 따로 생겨, 한쪽을 고쳐도 다른 쪽은 그대로.
type PresetContent = "길드전" | "결투장" | "총력전" | "공성전";
// 공성전 편성 화면: 아군 편성 판(예약 스킬 포함)과 적군 3라운드 판의 전체 높이를 비슷하게 (사용자 2026-12-10)
const SIEGE_ALLY_ZOOM = 1;
const SIEGE_ENEMY_ZOOM = 1.03;
// 편성 화면 패널 공통 겉모양 (사용자 2026-12-10): 어두운 배경과 또렷이 구분되도록
// 배경보다 밝고 불투명한 판 + 밝은 테두리 + 위쪽 빛줄 + 아래 그림자
const SIM_PANEL_CLS =
  "rounded-xl bg-[#313a59]/95 border border-[#7d8abb]/60 shadow-[0_8px_22px_rgba(0,0,0,.6),inset_0_1px_0_rgba(255,255,255,.09)]";

const PRESET_CONTENTS: { id: PresetContent; label: string; maxHeroes: number }[] = [
  { id: "길드전", label: "길드전 공격", maxHeroes: 3 },
  { id: "결투장", label: "결투장", maxHeroes: 5 },
  { id: "총력전", label: "총력전", maxHeroes: 5 },
  { id: "공성전", label: "공성전", maxHeroes: 5 },
];
function presetContentLabel(contentType: string): string {
  return PRESET_CONTENTS.find((c) => c.id === contentType)?.label ?? contentType;
}

function limitTeamToMaxHeroes(team: GuideTeamConfig, maxHeroes: number): GuideTeamConfig {
  let kept = 0;
  const nextSlots = team.slots.map((s) => {
    if (!s.heroId) return s;
    kept++;
    if (kept <= maxHeroes) return s;
    return { ...s, heroId: "" };
  });
  return { ...team, slots: nextSlots };
}

// ── 같은 프리셋 판정 (사용자 2026-12-10) ──
// 이름·메모만 빼고 전부 같아야 같은 프리셋: 영웅·자리(전열/후열·칸 번호)·진형·펫(스킬 레벨·잠재)·스킬 순서,
// 영웅마다 장비(세트·주옵·부옵)·전용 장비(옵션)·장신구(등급)·초월·형태·잠재·스킬 강화, 대체 영웅/펫까지.
const PRESET_SIG_IGNORE = new Set(["note", "teamNote", "teamLabel", "teamIndex", "step", "iconPath"]);
function presetSigValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(presetSigValue);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as Record<string, unknown>).sort()) {
      if (PRESET_SIG_IGNORE.has(k)) continue;
      const x = (v as Record<string, unknown>)[k];
      // 없음·빈 목록은 같은 뜻으로 봄
      if (x === undefined || x === null || (Array.isArray(x) && x.length === 0)) continue;
      out[k] = presetSigValue(x);
    }
    return out;
  }
  return v;
}
function presetSkillSig(steps: GuideSkillStep[] | undefined) {
  return (steps ?? []).map((s) => ({
    heroId: s.heroId,
    skill: s.skillId || s.skillName,
    turn: s.turn ?? null,
  }));
}
function presetSignature(team: GuideTeamConfig): string {
  return JSON.stringify(
    presetSigValue({
      formation: team.formation || "",
      petName: team.petName || "",
      petSkillLevel: team.petName ? team.petSkillLevel : null,
      petPotentials: team.petName ? team.petPotentials : null,
      reservePets: team.reservePets ?? [],
      // 빈 칸은 남은 장비 값이 있어도 비교하지 않음
      slots: team.slots.filter((s) => Boolean(s.heroId)).sort((a, b) => a.slot - b.slot),
      reservedSkills: presetSkillSig(team.reservedSkills),
      timelineSkills: presetSkillSig(team.timelineSkills),
    })
  );
}

function getHeroCount(team: GuideTeamConfig): number {
  return team.slots.filter((s) => Boolean(s.heroId)).length;
}

const SIM_ALLY_STORAGE_KEY = "senari_sim_ally_team_v1";
const SIM_ENEMY_STORAGE_KEY = "senari_sim_enemy_team_v1";
const SIM_MODE_STORAGE_KEY = "senari_sim_mode_v1";

function loadStoredTeam(key: string): GuideTeamConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuideTeamConfig;
    if (!parsed || !Array.isArray(parsed.slots) || parsed.slots.length === 0) return null;
    return {
      ...parsed,
      reservedSkills: Array.isArray(parsed.reservedSkills) ? parsed.reservedSkills : [],
      timelineSkills: Array.isArray(parsed.timelineSkills) ? parsed.timelineSkills : [],
    };
  } catch {
    return null;
  }
}

export default function SimulatorWorkspace({
  heroes,
  gearSets,
  accessories,
  pets,
}: {
  heroes: HeroListItem[];
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
}) {
  const drawnDecor = useDrawnDecor();
  const [simCatalog, setSimCatalog] = useState<SimCatalog | null>(null);
  // 덱 편성 영웅 선택 카드용 도감 크롭 초상화
  const heroPortraits = useHeroPortraits();
  const [savedDecks, setSavedDecks] = useState<RawDeckRow[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string>("");

  // Workspace Sub-Tabs: 덱 편성 | 템 편성 | 시뮬레이션 | 통계
  const [workspaceTab, setWorkspaceTab] = useState<"deck" | "gear" | "replay" | "montecarlo">("deck");
  // 로그 패널: 기본 펼침, 폭은 가운데 손잡이로 끌어서 조절(사용자 2026-12-08), 마지막 폭은 브라우저에 저장
  const [showSidePane, setShowSidePane] = useState<boolean>(false);
  const [sidePaneWidth, setSidePaneWidth] = useState<number>(680);
  useEffect(() => {
    const v = Number(window.localStorage.getItem("sim.sidePaneWidth"));
    if (v >= 360 && v <= 2000) setSidePaneWidth(v);
  }, []);
  const startSidePaneResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = sidePaneWidth;
    const box = (e.currentTarget.parentElement as HTMLElement | null)?.getBoundingClientRect();
    const maxW = Math.max(360, (box?.width ?? 1600) - 420);
    let last = startW;
    const move = (ev: PointerEvent) => {
      last = Math.min(maxW, Math.max(360, startW + (startX - ev.clientX)));
      setSidePaneWidth(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.localStorage.setItem("sim.sidePaneWidth", String(Math.round(last)));
    };
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const [sidePaneTab, setSidePaneTab] = useState<"log" | "state">("state");

  // Battle Setup State
  const [modePreset, setModePreset] = useState<"gw_3v3" | "arena_5v5" | "custom_nvm" | "pve_siege">("gw_3v3");
  const [siegeDay, setSiegeDay] = useState<SiegeDay>("mon");
  const [siegePreviewRound, setSiegePreviewRound] = useState<1 | 2 | 3>(1);
  const [simPlayMode, setSimPlayMode] = useState<"auto" | "manual">("auto");
  const [liveAutoSkillOn, setLiveAutoSkillOn] = useState<boolean>(false);
  const [siegeSkillMode, setSiegeSkillMode] = useState<"guide_order" | "manual_live" | "full_ai">("guide_order");
  const [allyMaxSize, setAllyMaxSize] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [enemyMaxSize, setEnemyMaxSize] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [controlMode, setControlMode] = useState<"reservation_then_ai" | "full_ai">("reservation_then_ai");
  const [seed, setSeed] = useState<number>(777);

  // Live Manual Battle State (PvP: 양 진영 수동 조작 / PvE: 아군 수동 조작)
  const manualBattleRef = useRef<Battle | null>(null);
  const [manualTurnMeta, setManualTurnMeta] = useState<{
    waitingForAllySkill: boolean;
    pendingSide?: "ally" | "enemy";
    turn: number;
    elapsedSec: number;
    round: number;
    options: AllyManualSkillOption[];
  } | null>(null);

  const [allyTeam, setAllyTeam] = useState<GuideTeamConfig>(() => makeDefaultTeam(0, "아군 (공격팀)", 3));
  const [enemyTeam, setEnemyTeam] = useState<GuideTeamConfig>(() => makeDefaultTeam(0, "적군 (방어팀)", 3));

  const didHydrateStorageRef = useRef<boolean>(false);
  const hasSavedDecksRef = useRef<{ ally: boolean; enemy: boolean }>({ ally: false, enemy: false });
  const fallbackPropsRef = useRef({ gearSets, accessories, pets });
  fallbackPropsRef.current = { gearSets, accessories, pets };

  // Hydrate persisted decks & mode once on client mount (prevents SSR mismatch and deck resets)
  useEffect(() => {
    const savedAlly = loadStoredTeam(SIM_ALLY_STORAGE_KEY);
    const savedEnemy = loadStoredTeam(SIM_ENEMY_STORAGE_KEY);
    if (savedAlly) {
      hasSavedDecksRef.current.ally = true;
      setAllyTeam(savedAlly);
    }
    if (savedEnemy) {
      hasSavedDecksRef.current.enemy = true;
      setEnemyTeam(savedEnemy);
    }
    try {
      const modeRaw = window.localStorage.getItem(SIM_MODE_STORAGE_KEY);
      if (modeRaw) {
        const m = JSON.parse(modeRaw) as {
          modePreset?: "gw_3v3" | "arena_5v5" | "custom_nvm" | "pve_siege";
          siegeDay?: SiegeDay;
          siegeSkillMode?: "guide_order" | "manual_live" | "full_ai";
          allyMaxSize?: 1 | 2 | 3 | 4 | 5;
          enemyMaxSize?: 1 | 2 | 3 | 4 | 5;
          controlMode?: "reservation_then_ai" | "full_ai";
        };
        if (m.modePreset) setModePreset(m.modePreset);
        if (m.siegeDay) setSiegeDay(m.siegeDay);
        if (m.siegeSkillMode) setSiegeSkillMode(m.siegeSkillMode);
        if (m.allyMaxSize) setAllyMaxSize(m.allyMaxSize);
        if (m.enemyMaxSize) setEnemyMaxSize(m.enemyMaxSize);
        if (m.controlMode) setControlMode(m.controlMode);
      }
    } catch {
      // ignore storage errors
    }
    didHydrateStorageRef.current = true;
  }, []);

  useEffect(() => {
    if (!didHydrateStorageRef.current) return;
    try {
      window.localStorage.setItem(SIM_ALLY_STORAGE_KEY, JSON.stringify(allyTeam));
    } catch {
      // ignore quota/private-mode errors
    }
  }, [allyTeam]);

  useEffect(() => {
    if (!didHydrateStorageRef.current) return;
    try {
      window.localStorage.setItem(SIM_ENEMY_STORAGE_KEY, JSON.stringify(enemyTeam));
    } catch {
      // ignore
    }
  }, [enemyTeam]);

  useEffect(() => {
    if (!didHydrateStorageRef.current) return;
    try {
      window.localStorage.setItem(
        SIM_MODE_STORAGE_KEY,
        JSON.stringify({ modePreset, siegeDay, siegeSkillMode, allyMaxSize, enemyMaxSize, controlMode }),
      );
    } catch {
      // ignore
    }
  }, [modePreset, siegeDay, siegeSkillMode, allyMaxSize, enemyMaxSize, controlMode]);

  // Editing & Selection State
  const [activeSide, setActiveSide] = useState<"ally" | "enemy">("ally");
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(0);
  const [isPetSelected, setIsPetSelected] = useState<boolean>(false);
  const [showLoadoutEditor, setShowLoadoutEditor] = useState<boolean>(false);
  const [quickAssignQuery, setQuickAssignQuery] = useState<string>("");
  const [petAssignQuery, setPetAssignQuery] = useState<string>("");
  const [deckSearchQuery, setDeckSearchQuery] = useState<string>("");
  // 편성 판 옆 빠른 덱 고르기 (사용자 2026-12-09): 아군 = 덱 프리셋, 적군 = 길드전 방어팀 → 카운터
  const [heroStripH, setHeroStripH] = useState<number | null>(null);
  const [quickAllyType, setQuickAllyType] = useState<"all" | PresetContent>("all");
  // 덱 프리셋 추가 창 (사용자 2026-12-10): 넣을 콘텐츠 여러 개 고르기, 기본은 지금 고른 탭 하나
  const [presetAddOpen, setPresetAddOpen] = useState<boolean>(false);
  const [presetAddTitle, setPresetAddTitle] = useState<string>("");
  const [presetAddTargets, setPresetAddTargets] = useState<PresetContent[]>([]);
  const [presetAddBusy, setPresetAddBusy] = useState<boolean>(false);
  const [presetAddMsg, setPresetAddMsg] = useState<string>("");
  // 프리셋 수정·삭제·덮어쓰기 (사용자 2026-12-10 09:48Z)
  const [presetEdit, setPresetEdit] = useState<{ deck: RawDeckRow; team: GuideTeamConfig } | null>(null);
  const [presetEditSel, setPresetEditSel] = useState<number | null>(null);
  const [presetEditPetSel, setPresetEditPetSel] = useState<boolean>(false);
  const [presetEditModal, setPresetEditModal] = useState<"formation" | "skill" | null>(null);
  const [presetEditQuery, setPresetEditQuery] = useState<string>("");
  const [presetConfirm, setPresetConfirm] = useState<{
    kind: "delete" | "overwrite" | "save";
    deck: RawDeckRow;
    side: "ally" | "enemy";
  } | null>(null);
  // 편성 판마다 불러온 프리셋 id (개인 프리셋이면 편성 판 '저장'이 그 프리셋에 저장, 사용자 2026-12-10 10:10Z)
  const [loadedPresetId, setLoadedPresetId] = useState<{ ally: string; enemy: string }>({ ally: "", enemy: "" });
  const [presetActBusy, setPresetActBusy] = useState<boolean>(false);
  const [presetListOpen, setPresetListOpen] = useState<boolean>(false);
  const [presetSort, setPresetSort] = useState<PresetSort>("made");
  const [quickAllyQuery, setQuickAllyQuery] = useState<string>("");
  const [quickDefQuery, setQuickDefQuery] = useState<string>("");
  const [selectedDefenseDeckId, setSelectedDefenseDeckId] = useState<string>("");
  const [selectedCounterDeckId, setSelectedCounterDeckId] = useState<string>("");
  // 적군에 넣지 않고 카운터 목록만 펼쳐 본 방어덱 (사용자 2026-12-09 19:02Z)
  const [peekDefense, setPeekDefense] = useState<Record<string, boolean>>({});
  // 대체 영웅/펫 고르기 창 (사용자 2026-12-09): 어느 편의 어느 칸(영웅 칸 번호 또는 "pet")
  const [subPicker, setSubPicker] = useState<{ side: "ally" | "enemy"; target: number | "pet" } | null>(null);
  const [subQuery, setSubQuery] = useState<string>("");

  // Modals
  const [infoTarget, setInfoTarget] = useState<{ side: "ally" | "enemy"; slotIdx: number } | null>(null);
  const [formationModalSide, setFormationModalSide] = useState<"ally" | "enemy" | null>(null);
  const [skillModalSide, setSkillModalSide] = useState<"ally" | "enemy" | null>(null);
  // 예약 순서 줄에서 누른 스킬의 설명 창
  const [reserveSkillInfo, setReserveSkillInfo] = useState<{ side: "ally" | "enemy"; idx: number } | null>(null);
  const [petModalSide, setPetModalSide] = useState<"ally" | "enemy" | null>(null);

  // Results State
  const [battleResult, setBattleResult] = useState<BattleResult | null>(null);
  const [selectedStepIdx, setSelectedStepIdx] = useState<number>(0);
  const [logFilter, setLogFilter] = useState<"all" | "skill" | "survival" | "control">("all");
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(false);
  const [playheadSec, setPlayheadSec] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(2);
  const [selectedStageUnitId, setSelectedStageUnitId] = useState<string | null>(null);
  const [selectedSkillInfo, setSelectedSkillInfo] = useState<{
    unit: InterpolatedUnitState;
    cd: InterpolatedUnitState["cooldowns"][number];
  } | null>(null);
  const [expandedStatUnits, setExpandedStatUnits] = useState<Record<string, boolean>>({});

  const playbackTimeline = useMemo(
    () => (battleResult ? buildPlaybackTimeline(battleResult.logs) : null),
    [battleResult],
  );
  const playbackFrame = useMemo(
    () =>
      playbackTimeline
        ? sampleTimelineAt(playbackTimeline, playheadSec, isAutoPlaying ? null : selectedStepIdx)
        : null,
    [playbackTimeline, playheadSec, isAutoPlaying, selectedStepIdx],
  );

  const jumpToStep = (nextIdx: number) => {
    if (!battleResult) return;
    const clamped = Math.max(0, Math.min(battleResult.logs.length - 1, nextIdx));
    setIsAutoPlaying(false);
    setSelectedStepIdx(clamped);
    if (playbackTimeline) {
      setPlayheadSec(playbackTimeline.stepTimeSec.get(clamped) ?? 0);
    }
  };

  const handleScrubSec = (sec: number, targetStepIdx?: number) => {
    if (!playbackTimeline) return;
    setIsAutoPlaying(false);
    const clamped = Math.max(0, Math.min(playbackTimeline.totalDurationSec, sec));
    setPlayheadSec(clamped);
    const sampled = sampleTimelineAt(playbackTimeline, clamped, targetStepIdx ?? null);
    if (sampled) setSelectedStepIdx(sampled.activeStepIdx);
  };

  const [mcSummary, setMcSummary] = useState<MonteCarloSummary | null>(null);
  const [mcRunning, setMcRunning] = useState<boolean>(false);
  const [mcProgress, setMcProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const mcAbortRef = useRef<AbortController | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement | null>(null);

  // Temporary 3v3 Debug Arena (5 presets x 4 opponents = 20 matchups)
  const [showDebugArena, setShowDebugArena] = useState<boolean>(true);
  const [gearPresetsByHero, setGearPresetsByHero] = useState<HeroGearPresetsByHero>({});
  useEffect(() => {
    let alive = true;
    fetch("/api/heroes/gear-presets")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { presetsByHero?: HeroGearPresetsByHero }) => {
        if (alive && d?.presetsByHero) setGearPresetsByHero(d.presetsByHero);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const [debugBatchResults, setDebugBatchResults] = useState<
    Array<{
      allyPreset: DebugPreset3v3;
      enemyPreset: DebugPreset3v3;
      winner: string;
      turns: number;
      durationSec: number;
      logCount: number;
      error?: string;
    }>
  >([]);

  useEffect(() => {
    if (workspaceTab !== "replay") return;
    const container = timelineScrollRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-step-idx="${selectedStepIdx}"]`);
    if (!target) return;
    const cRect = container.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    const offsetInside = tRect.top - cRect.top + container.scrollTop;
    // Keep active step around the 2nd visible row (~72px from top)
    container.scrollTo({
      top: Math.max(0, offsetInside - 72),
      behavior: "smooth",
    });
  }, [selectedStepIdx, workspaceTab]);

  const heroMap = useMemo(() => {
    const m = new Map<string, HeroListItem>();
    heroes.forEach((h) => m.set(h.id, h));
    return m;
  }, [heroes]);

  const petMap = useMemo(() => {
    const m = new Map<string, PetItem>();
    pets.forEach((p) => m.set(p.name, p));
    return m;
  }, [pets]);

  const skillIconMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const h of simCatalog?.heroes ?? []) {
      for (const sk of h.skills ?? []) {
        if (sk.icon_path) m.set(sk.id, sk.icon_path);
      }
    }
    return m;
  }, [simCatalog]);

  // Fetch Full Simulation Catalog ONCE on mount (never overwrite saved user decks on re-renders)
  useEffect(() => {
    let alive = true;
    setLoadingCatalog(true);
    fetch("/api/simulator/catalog", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{
          heroes: SimHeroData[];
          gearSets: GearSetItem[];
          accessories: AccessoryItem[];
          pets: PetItem[];
          decks: RawDeckRow[];
          effects?: SimCatalog["effects"];
          opTiming?: Record<string, string>;
          dispelRules?: Record<string, string>;
        }>;
      })
      .then((data) => {
        if (!alive) return;
        const fb = fallbackPropsRef.current;
        setSimCatalog({
          heroes: data.heroes ?? [],
          gearSets: data.gearSets ?? fb.gearSets,
          accessories: data.accessories ?? fb.accessories,
          pets: data.pets ?? fb.pets,
          // 효과 사전(상세 수치·sub-op 기본값)과 해제 가능 규칙(16절)도 엔진에 넘김 (빠져 있던 것, 2026-12-06)
          effects: data.effects ?? [],
          // 발동 시점 검토 값 (Dev-engine architecture 15절)
          opTiming: data.opTiming ?? {},
          dispelRules: data.dispelRules ?? {},
        });
        const allDecks = data.decks ?? [];
        setSavedDecks(allDecks);

        // Only auto-load default Guild War Defense & Counter decks if user has no saved decks in localStorage
        const gwDefs = allDecks.filter((d) => d.content_type === "길드전" && d.role_kind === "defense");
        if (gwDefs.length > 0) {
          const topDef = gwDefs[0];
          if (!hasSavedDecksRef.current.enemy) {
            setSelectedDefenseDeckId(topDef.id);
            setEnemyTeam({ ...hydrateDeckFirstTeam(topDef), teamLabel: `적군: ${topDef.title}` });
          }
          if (!hasSavedDecksRef.current.ally) {
            const linkedCounter = allDecks.find(
              (d) => d.content_type === "길드전" && d.role_kind === "counter" && d.parent_deck_id === topDef.id
            );
            if (linkedCounter) {
              setSelectedCounterDeckId(linkedCounter.id);
              setAllyTeam({ ...hydrateDeckFirstTeam(linkedCounter), teamLabel: `아군: ${linkedCounter.title}` });
            } else {
              const anyDeck = allDecks.find((d) => d.id !== topDef.id);
              if (anyDeck) setAllyTeam({ ...hydrateDeckFirstTeam(anyDeck), teamLabel: `아군: ${anyDeck.title}` });
            }
          }
        } else if (allDecks.length >= 2) {
          if (!hasSavedDecksRef.current.ally) {
            setAllyTeam({ ...hydrateDeckFirstTeam(allDecks[0]), teamLabel: `아군: ${allDecks[0].title}` });
          }
          if (!hasSavedDecksRef.current.enemy) {
            setEnemyTeam({ ...hydrateDeckFirstTeam(allDecks[1]), teamLabel: `적군: ${allDecks[1].title}` });
          }
        }
        setLoadingCatalog(false);
      })
      .catch((err) => {
        if (!alive) return;
        setCatalogError(err instanceof Error ? err.message : "시뮬레이터 데이터 로드 실패");
        setLoadingCatalog(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Real-time 2.5D playback loop (requestAnimationFrame)
  useEffect(() => {
    if (!isAutoPlaying || !playbackTimeline) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dtSec = Math.min(0.1, Math.max(0, (now - lastTs) / 1000)) * playbackSpeed;
      lastTs = now;
      let reachedEnd = false;
      setPlayheadSec((prev) => {
        const next = Math.min(playbackTimeline.totalDurationSec, prev + dtSec);
        if (next >= playbackTimeline.totalDurationSec) reachedEnd = true;
        const sampled = sampleTimelineAt(playbackTimeline, next, null);
        if (sampled) setSelectedStepIdx(sampled.activeStepIdx);
        return next;
      });
      if (reachedEnd) {
        setIsAutoPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoPlaying, playbackTimeline, playbackSpeed]);

  // Strictly Left-Hand Keyboard Shortcuts (Q/W/E/R, A/S/D, Space, Tab, 1/2/3/4, Esc)
  useEffect(() => {
    const speeds: ReadonlyArray<0.5 | 1 | 2 | 4> = [0.5, 1, 2, 4];
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (e.code === "Digit1") {
        e.preventDefault();
        setWorkspaceTab("deck");
      } else if (e.code === "Digit2") {
        e.preventDefault();
        setWorkspaceTab("gear");
      } else if (e.code === "Digit3") {
        e.preventDefault();
        setWorkspaceTab("replay");
      } else if (e.code === "Digit4") {
        e.preventDefault();
        setWorkspaceTab("montecarlo");
      } else if (e.code === "Tab" && modePreset !== "pve_siege" && (workspaceTab === "deck" || workspaceTab === "gear")) {
        e.preventDefault();
        setActiveSide((s) => (s === "ally" ? "enemy" : "ally"));
      } else if (e.code === "KeyR") {
        if (compiledPair && !loadingCatalog) {
          e.preventDefault();
          handleRunSingleBattle();
        }
      } else if (e.code === "Escape") {
        if (!selectedSkillInfo && showSidePane) {
          e.preventDefault();
          setShowSidePane(false);
        }
      } else if (e.code === "KeyA" && workspaceTab === "replay") {
        e.preventDefault();
        setPlaybackSpeed((cur) => [...speeds].reverse().find((s) => s < cur - 0.05) ?? speeds[0]);
      } else if (e.code === "KeyD" && workspaceTab === "replay") {
        e.preventDefault();
        setPlaybackSpeed((cur) => speeds.find((s) => s > cur + 0.05) ?? speeds[speeds.length - 1]);
      } else if (e.code === "Space" && workspaceTab === "replay" && playbackTimeline) {
        e.preventDefault();
        if (!isAutoPlaying && playheadSec >= playbackTimeline.totalDurationSec - 0.01) {
          setPlayheadSec(0);
          setSelectedStepIdx(0);
        }
        setIsAutoPlaying((v) => !v);
      } else if ((e.code === "KeyQ" || e.key === "q" || e.key === "Q") && battleResult) {
        e.preventDefault();
        jumpToStep(selectedStepIdx - 1);
      } else if ((e.code === "KeyE" || e.key === "e" || e.key === "E") && battleResult) {
        e.preventDefault();
        jumpToStep(selectedStepIdx + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Switch preset mode (always auto-switch active workspace tab to 덱 편성)
  const handleSelectModePreset = (preset: "gw_3v3" | "arena_5v5" | "custom_nvm" | "pve_siege") => {
    setModePreset(preset);
    setWorkspaceTab("deck");
    setQuickAllyType("all");
    if (preset === "gw_3v3") {
      setAllyMaxSize(3);
      setEnemyMaxSize(3);
      setAllyTeam((t) => limitTeamToMaxHeroes(t, 3));
      setEnemyTeam((t) => limitTeamToMaxHeroes(t, 3));
    } else if (preset === "arena_5v5" || preset === "pve_siege") {
      setAllyMaxSize(5);
      setEnemyMaxSize(5);
      if (preset === "pve_siege") setActiveSide("ally");
    }
  };

  // Clean up stale reservedSkills whenever heroes in team.slots change
  const sanitizeReservedSkills = (team: GuideTeamConfig): GuideTeamConfig => {
    const activeHeroIds = new Set(team.slots.map((s) => s.heroId).filter(Boolean));
    const filtered = (team.reservedSkills || []).filter(
      (rs) => !rs.heroId || activeHeroIds.has(rs.heroId),
    );
    if (filtered.length === (team.reservedSkills || []).length) return team;
    return { ...team, reservedSkills: filtered };
  };

  // Update either team cleanly (always pruning stale skill reservations)
  const updateSideTeam = (side: "ally" | "enemy", updater: (t: GuideTeamConfig) => GuideTeamConfig) => {
    if (side === "ally") setAllyTeam((prev) => sanitizeReservedSkills(updater(prev)));
    else setEnemyTeam((prev) => sanitizeReservedSkills(updater(prev)));
  };

  const handleAssignHeroToSelected = (heroId: string) => {
    if (selectedSlotIdx === null) return;
    assignHeroToSlot(activeSide, selectedSlotIdx, heroId);
  };

  // 아래 선택 줄에서 끌어다 놓기·클릭 공용 (사용자 2026-12-09 08:40Z: 드래그로 편성)
  // 편성 판에 영웅 넣기 (편성 판·프리셋 수정 창 공용): 기본 장비 + 1번 장비 프리셋, 같은 영웅은 원래 칸에서 빠짐
  const teamWithHeroAssigned = (
    currentTeam: GuideTeamConfig,
    slotIdx: number,
    heroId: string,
    maxAllowed: number,
  ): GuideTeamConfig | null => {
    const targetHero = heroMap.get(heroId);
    if (!targetHero) return null;
    if (currentTeam.slots[slotIdx]?.heroId === heroId) return null;
    const currentAssigned = currentTeam.slots.filter(
      (s, i) => i !== slotIdx && Boolean(s.heroId) && s.heroId !== heroId,
    ).length;
    if (!currentTeam.slots[slotIdx]?.heroId && currentAssigned >= maxAllowed) {
      return null;
    }

    const nextSlots = currentTeam.slots.map((s, i) => {
      if (i === slotIdx) {
        const defaultGear = makeDefaultSlotGear();
        let nextSlot: GuideHeroSlot = {
          ...s,
          ...defaultGear,
          heroId,
          form: targetHero.forms?.some((f) => f.form === "각성")
            ? "각성"
            : targetHero.forms?.[0]?.form || "전설",
          transcendence: 6,
        };
        const p1 = gearPresetsByHero[heroId]?.[1];
        if (p1) {
          nextSlot = applyGearPresetToSlot(nextSlot, p1, gearSets);
        }
        return nextSlot;
      }
      // Prevent same hero duplicate within the same team
      if (s.heroId === heroId) return { ...s, heroId: "" };
      return s;
    });
    return { ...currentTeam, slots: nextSlots };
  };
  // 두 칸 맞바꾸기 (영웅은 장비째 이동, 칸 번호·전열/후열은 자리 것)
  const teamWithSlotsSwapped = (team: GuideTeamConfig, fromIdx: number, toIdx: number): GuideTeamConfig => {
    const next = [...team.slots];
    const a = next[fromIdx];
    const b = next[toIdx];
    if (!a || !b) return team;
    next[fromIdx] = { ...b, slot: a.slot, position: a.position };
    next[toIdx] = { ...a, slot: b.slot, position: b.position };
    return { ...team, slots: next };
  };
  const teamWithFormation = (t: GuideTeamConfig, label: string): GuideTeamConfig => {
    const { front } = formationCounts(label);
    return {
      ...t,
      formation: label,
      slots: t.slots.map((s, i) => ({ ...s, position: i < front ? "전열" : "후열" })),
    };
  };

  const assignHeroToSlot = (side: "ally" | "enemy", slotIdx: number, heroId: string) => {
    const maxAllowed = side === "ally" ? allyMaxSize : enemyMaxSize;
    const currentTeam = side === "ally" ? allyTeam : enemyTeam;
    const assigned = teamWithHeroAssigned(currentTeam, slotIdx, heroId, maxAllowed);
    if (!assigned) return;
    const nextSlots = assigned.slots;

    updateSideTeam(side, (team) => ({ ...team, slots: nextSlots }));

    // Smart auto-focus: jump to lowest-index empty slot (0 -> maxAllowed - 1)
    setActiveSide(side);
    setIsPetSelected(false);
    // 정원이 다 차면 선택 없음 (편성된 영웅 칸이 선택된 채로 남으면 다음 클릭이 자리 교체가 되어 버림)
    const filledCount = nextSlots.filter((s) => Boolean(s.heroId)).length;
    const nextEmptyIdx = filledCount < maxAllowed ? nextSlots.findIndex((s) => !s.heroId) : -1;
    setSelectedSlotIdx(nextEmptyIdx >= 0 ? nextEmptyIdx : null);
  };

  // 편성된 영웅(또는 펫)이 선택된 상태에서 편성 판·아래 목록 밖을 누르면 선택 해제 (사용자 2026-12-09 18:46Z)
  // 빈 칸 선택(다음에 넣을 자리)은 그대로 둠
  useEffect(() => {
    const team = activeSide === "ally" ? allyTeam : enemyTeam;
    const heroSelected = selectedSlotIdx !== null && !isPetSelected && Boolean(team.slots[selectedSlotIdx]?.heroId);
    const petSelected = isPetSelected && Boolean(team.petName);
    if (!heroSelected && !petSelected) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.("[data-keep-selection]")) return;
      if (heroSelected) setSelectedSlotIdx(null);
      setIsPetSelected(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [activeSide, allyTeam, enemyTeam, selectedSlotIdx, isPetSelected]);

  // 대체 영웅 = 편성과 같은 기본 세팅(각성 우선·6초·장비 프리셋 1번)으로 만들어 그 칸의 reserveHeroes 에 추가
  const addSubstituteHero = (side: "ally" | "enemy", slotIdx: number, heroId: string) => {
    const h = heroMap.get(heroId);
    if (!h) return;
    updateSideTeam(side, (team) => ({
      ...team,
      slots: team.slots.map((sl, i) => {
        if (i !== slotIdx || !sl.heroId || sl.heroId === heroId) return sl;
        if ((sl.reserveHeroes || []).some((r) => r.heroId === heroId)) return sl;
        let base: GuideHeroSlot = {
          ...sl,
          ...makeDefaultSlotGear(),
          heroId,
          form: h.forms?.some((f) => f.form === "각성") ? "각성" : h.forms?.[0]?.form || "전설",
          transcendence: 6,
          note: "",
        };
        const p1 = gearPresetsByHero[heroId]?.[1];
        if (p1) base = applyGearPresetToSlot(base, p1, gearSets);
        return { ...sl, reserveHeroes: [...(sl.reserveHeroes || []), extractHeroLoadout(base)] };
      }),
    }));
  };
  const removeSubstituteHero = (side: "ally" | "enemy", slotIdx: number, rIdx: number) =>
    updateSideTeam(side, (team) => ({
      ...team,
      slots: team.slots.map((sl, i) =>
        i === slotIdx ? { ...sl, reserveHeroes: (sl.reserveHeroes || []).filter((_, k) => k !== rIdx) } : sl
      ),
    }));
  const addSubstitutePet = (side: "ally" | "enemy", petName: string) =>
    updateSideTeam(side, (team) =>
      team.petName === petName || (team.reservePets || []).some((r) => r.petName === petName)
        ? team
        : { ...team, reservePets: [...(team.reservePets || []), { petName, petSkillLevel: 3 }] }
    );
  const removeSubstitutePet = (side: "ally" | "enemy", rIdx: number) =>
    updateSideTeam(side, (team) => ({ ...team, reservePets: (team.reservePets || []).filter((_, k) => k !== rIdx) }));

  const handleMoveOrSwapSlot = (side: "ally" | "enemy", fromIdx: number, toIdx: number) => {
    updateSideTeam(side, (team) => teamWithSlotsSwapped(team, fromIdx, toIdx));
    // 교체가 끝나면 선택 해제 → 다음 빈 칸(정원 안)으로, 없으면 선택 없음 (사용자 2026-12-09 17:58Z)
    const cur = side === "ally" ? allyTeam : enemyTeam;
    const maxAllowed = side === "ally" ? allyMaxSize : enemyMaxSize;
    const after = cur.slots.map((s, i) => (i === fromIdx ? cur.slots[toIdx] : i === toIdx ? cur.slots[fromIdx] : s));
    const filled = after.filter((s) => Boolean(s?.heroId)).length;
    const nextEmpty = filled < maxAllowed ? after.findIndex((s) => !s?.heroId) : -1;
    setSelectedSlotIdx(nextEmpty >= 0 ? nextEmpty : null);
  };

  const handleChangeFormation = (side: "ally" | "enemy", label: string) => {
    updateSideTeam(side, (t) => teamWithFormation(t, label));
  };

  const handleLoadDeck = (side: "ally" | "enemy", deckId: string, teamIndex = 0) => {
    const d = savedDecks.find((x) => x.id === deckId);
    if (!d) return;
    const allTeams = hydrateDeckTeams(d);
    const chosen = allTeams[teamIndex] || allTeams[0];
    const maxS = side === "ally" ? allyMaxSize : enemyMaxSize;
    const adjusted = limitTeamToMaxHeroes(chosen, maxS);
    const suffix = allTeams.length > 1 ? ` · ${teamIndex + 1}팀` : "";
    setLoadedPresetId((cur) => ({ ...cur, [side]: d.id }));
    if (side === "ally") {
      setAllyTeam({ ...adjusted, teamLabel: `아군: ${d.title}${suffix}` });
      if (d.role_kind === "counter") setSelectedCounterDeckId(d.id);
    } else {
      setEnemyTeam({ ...adjusted, teamLabel: `적군: ${d.title}${suffix}` });
      if (d.role_kind === "defense") setSelectedDefenseDeckId(d.id);
    }
  };

  // ── 덱 프리셋 추가 (사용자 2026-12-10) ──
  // '전체' 탭에서 열면 지금 전투 모드로 기본 콘텐츠를 고름: 길드전 3v3 → 길드전 공격, 결투장 5v5 → 결투장,
  // 공성전 → 공성전, 자유 N vs M → 영웅 3명 이하면 길드전 공격, 아니면 결투장
  // 콘텐츠 화면(전투 모드)마다 자기 콘텐츠 프리셋만 (사용자 2026-12-10 07:09Z):
  // 길드전 3v3 → 길드전 공격만, 공성전 → 공성전만, 결투장 5v5 → 결투장·총력전(총력전 전용 모드가 없어 같은 5v5 화면에서 탭으로),
  // 자유 N vs M → 전체 탭 포함 모두
  const presetModeContents: PresetContent[] | null =
    modePreset === "gw_3v3"
      ? ["길드전"]
      : modePreset === "pve_siege"
        ? ["공성전"]
        : modePreset === "arena_5v5"
          ? ["결투장", "총력전"]
          : null;
  const presetTab: "all" | PresetContent = presetModeContents
    ? quickAllyType !== "all" && presetModeContents.includes(quickAllyType)
      ? quickAllyType
      : presetModeContents[0]
    : quickAllyType;
  const presetAddTeam = activeSide === "ally" ? allyTeam : enemyTeam;
  const presetAddHeroCount = getHeroCount(presetAddTeam);
  const defaultPresetTargets = (): PresetContent[] => {
    if (presetTab !== "all") return [presetTab];
    if (modePreset === "gw_3v3") return ["길드전"];
    if (modePreset === "arena_5v5") return ["결투장"];
    if (modePreset === "pve_siege") return ["공성전"];
    return presetAddHeroCount <= 3 ? ["길드전"] : ["결투장"];
  };
  // 프리셋 번호 (사용자 2026-12-10 16:26Z): 기본 프리셋은 번호 없음, 개인 프리셋만 묶음(콘텐츠, 공성전은 요일)마다
  // 오래된 것부터 1번 — 새로 추가해도 기존 번호는 그대로
  const presetNumberById = new Map<string, number>();
  {
    const counts = new Map<string, number>();
    for (const d of sortDecksByCreated(savedDecks)) {
      if (d.content_type === "길드전" && d.role_kind === "defense") continue;
      if (isBasePreset(d)) continue;
      const g = presetGroupKey(d);
      const n = (counts.get(g) ?? 0) + 1;
      counts.set(g, n);
      presetNumberById.set(d.id, n);
    }
  }
  const addGroupKey = (c: PresetContent) => (c === "공성전" ? `공성전|siege_${siegeDay}` : `${c}|`);
  const nextPresetNumber = (c: PresetContent) =>
    savedDecks.filter((d) => !isBasePreset(d) && presetGroupKey(d) === addGroupKey(c) && !(c === "길드전" && d.role_kind === "defense"))
      .length + 1;
  // 추가 창이 열려 있을 때만: 콘텐츠마다 완전히 같은 프리셋이 이미 있는지 (사용자 2026-12-10)
  const presetAddDupes = new Map<PresetContent, { deck: RawDeckRow; no: number }>();
  if (presetAddOpen) {
    const sig = presetSignature(presetAddTeam);
    for (const c of PRESET_CONTENTS) {
      const hit = savedDecks.find((d) => {
        if (d.content_type !== c.id || (c.id === "길드전" && d.role_kind === "defense")) return false;
        // 공성전은 지금 고른 요일 묶음 안에서만
        if (presetGroupKey(d) !== addGroupKey(c.id)) return false;
        const teams = hydrateDeckTeams(d);
        return teams.length === 1 && presetSignature(teams[0]) === sig;
      });
      if (hit) presetAddDupes.set(c.id, { deck: hit, no: presetNumberById.get(hit.id) ?? 0 });
    }
  }
  const presetAddSaveTargets = presetAddTargets.filter((c) => !presetAddDupes.has(c));
  // forSide: 편성 판 아래 '프리셋 추가' 버튼은 그 판의 편성을 씀 (activeSide 바꾸기 전에 불러도 맞게)
  const openPresetAdd = (forSide: "ally" | "enemy" = activeSide) => {
    const addTeam = forSide === "ally" ? allyTeam : enemyTeam;
    const addCount = getHeroCount(addTeam);
    const names = addTeam.slots
      .map((sl) => (sl.heroId ? heroMap.get(sl.heroId)?.name : undefined))
      .filter(Boolean)
      .join("·");
    setPresetAddTitle(names);
    setPresetAddTargets(
      defaultPresetTargets().filter(
        (c) => addCount <= (PRESET_CONTENTS.find((x) => x.id === c)?.maxHeroes ?? 5)
      )
    );
    setPresetAddMsg("");
    setPresetAddOpen(true);
  };
  const reloadSavedDecks = async () => {
    const res = await fetch("/api/decks", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as { decks?: RawDeckRow[] };
    if (Array.isArray(data.decks)) setSavedDecks(data.decks);
  };
  const handleSavePreset = async () => {
    const title = presetAddTitle.trim();
    // 이미 같은 프리셋이 있는 콘텐츠는 건너뜀
    const targets = presetAddSaveTargets;
    if (!title || targets.length === 0 || presetAddHeroCount === 0) return;
    setPresetAddBusy(true);
    setPresetAddMsg("");
    try {
      const team = { ...presetAddTeam, teamLabel: title };
      const stamp = Date.now();
      // 콘텐츠마다 따로 한 줄씩 저장 (같은 덱이라도 콘텐츠별로 독립)
      for (let i = 0; i < targets.length; i++) {
        const c = targets[i];
        const body =
          c === "길드전"
            ? {
                contentType: "길드전",
                subTarget: "gw_defense",
                roleKind: "counter",
                // 아군 편성을 저장하면서 적군에 방어덱을 골라 두었으면 그 방어덱의 카운터로 연결
                parentDeckId: activeSide === "ally" ? selectedDefenseDeckId : "",
                teamSize: 3,
              }
            : c === "결투장"
              ? { contentType: "결투장", subTarget: "arena_main", roleKind: "standard", teamSize: 5 }
              : c === "총력전"
                ? { contentType: "총력전", subTarget: "", roleKind: "standard", teamSize: 5 }
                : { contentType: "공성전", subTarget: `siege_${siegeDay}`, roleKind: "standard", teamSize: 5 };
        const res = await fetch("/api/decks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: `deck_${stamp}_${i}`,
            title,
            ...body,
            formation: team.formation || "",
            petName: team.petName || "",
            slots: team.slots,
            skillOrder: team.reservedSkills || [],
            teams: [team],
            notes: "",
            presetKind: "personal",
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      // 새로 만든 개인 프리셋을 그 편성 판의 '불러온 프리셋'으로 (다음 '저장'은 여기에)
      setLoadedPresetId((cur) => ({ ...cur, [activeSide]: `deck_${stamp}_0` }));
      await reloadSavedDecks();
      if (presetTab !== "all" && !targets.includes(presetTab)) setQuickAllyType(targets[0]);
      setPresetAddOpen(false);
    } catch (e) {
      console.error("Preset save error:", e);
      setPresetAddMsg("저장하지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setPresetAddBusy(false);
    }
  };

  // ── 프리셋 수정·삭제·덮어쓰기 (사용자 2026-12-10 09:48Z) ──
  const presetMaxHeroes = (d: RawDeckRow) => PRESET_CONTENTS.find((c) => c.id === d.content_type)?.maxHeroes ?? 5;
  const heroNamesOf = (t: GuideTeamConfig) =>
    t.slots
      .map((sl) => (sl.heroId ? heroMap.get(sl.heroId)?.name : undefined))
      .filter(Boolean)
      .join("·");
  // 제목이 영웅 이름 나열 그대로였으면 새 영웅 이름으로, 직접 지은 이름이면 그대로
  const presetTitleFor = (d: RawDeckRow, next: GuideTeamConfig) => {
    const oldNames = heroNamesOf(hydrateDeckFirstTeam(d));
    return !d.title || d.title === oldNames ? heroNamesOf(next) || d.title : d.title;
  };
  const savePresetTeam = async (d: RawDeckRow, team: GuideTeamConfig) => {
    const title = presetTitleFor(d, team);
    const rest = hydrateDeckTeams(d).slice(1);
    const t0 = sanitizeReservedSkills({ ...team, teamLabel: title });
    const res = await fetch("/api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: d.id,
        title,
        contentType: d.content_type,
        subTarget: d.sub_target,
        roleKind: d.role_kind || "standard",
        parentDeckId: d.parent_deck_id || "",
        teamSize: d.content_type === "길드전" ? 3 : 5,
        formation: t0.formation || "",
        petName: t0.petName || "",
        slots: t0.slots,
        skillOrder: t0.reservedSkills || [],
        teams: [t0, ...rest],
        notes: d.notes || "",
        presetKind: d.preset_kind || "base",
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await reloadSavedDecks();
  };
  const openPresetEdit = (d: RawDeckRow) => {
    if (isBasePreset(d)) return;
    setPresetEdit({ deck: d, team: hydrateDeckFirstTeam(d) });
    setPresetEditSel(null);
    setPresetEditPetSel(false);
    setPresetEditModal(null);
    setPresetEditQuery("");
  };
  const updatePresetEditTeam = (fn: (t: GuideTeamConfig) => GuideTeamConfig) =>
    setPresetEdit((cur) => (cur ? { ...cur, team: sanitizeReservedSkills(fn(cur.team)) } : cur));
  const presetEditAssignHero = (heroId: string, slotIdx?: number) => {
    if (!presetEdit) return;
    const max = presetMaxHeroes(presetEdit.deck);
    const t = presetEdit.team;
    const filled = t.slots.filter((s) => Boolean(s.heroId)).length;
    const idx =
      slotIdx ?? presetEditSel ?? (filled < max ? t.slots.findIndex((s) => !s.heroId) : -1);
    if (idx === null || idx < 0) return;
    const next = teamWithHeroAssigned(t, idx, heroId, max);
    if (!next) return;
    updatePresetEditTeam(() => next);
    const nFilled = next.slots.filter((s) => Boolean(s.heroId)).length;
    const nextEmpty = nFilled < max ? next.slots.findIndex((s) => !s.heroId) : -1;
    setPresetEditSel(nextEmpty >= 0 ? nextEmpty : null);
  };
  const handleSavePresetEdit = async () => {
    if (!presetEdit) return;
    setPresetActBusy(true);
    try {
      await savePresetTeam(presetEdit.deck, presetEdit.team);
      setPresetEdit(null);
    } catch (e) {
      console.error("Preset edit save error:", e);
    } finally {
      setPresetActBusy(false);
    }
  };
  // 수정 창 → 상세 장비 편집: 고친 편성을 선택한 편성 판에 올리고 장비 탭으로 (저장은 덮어쓰기로)
  const presetEditToGear = () => {
    if (!presetEdit) return;
    const side = activeSide;
    const label = `${side === "ally" ? "아군" : "적군"}: ${presetEdit.deck.title}`;
    if (side === "ally") setAllyTeam({ ...presetEdit.team, teamLabel: label });
    else setEnemyTeam({ ...presetEdit.team, teamLabel: label });
    setPresetEdit(null);
    setWorkspaceTab("gear");
  };
  const handleConfirmPreset = async () => {
    if (!presetConfirm || isBasePreset(presetConfirm.deck)) return;
    setPresetActBusy(true);
    try {
      if (presetConfirm.kind === "delete") {
        const res = await fetch(`/api/decks?id=${encodeURIComponent(presetConfirm.deck.id)}`, { method: "DELETE" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await reloadSavedDecks();
        const gone = presetConfirm.deck.id;
        setLoadedPresetId((cur) => ({ ally: cur.ally === gone ? "" : cur.ally, enemy: cur.enemy === gone ? "" : cur.enemy }));
      } else {
        await savePresetTeam(presetConfirm.deck, presetConfirm.side === "ally" ? allyTeam : enemyTeam);
      }
      setPresetConfirm(null);
    } catch (e) {
      console.error("Preset action error:", e);
    } finally {
      setPresetActBusy(false);
    }
  };

  const handleToggleDefenseDeck = (def: RawDeckRow) => {
    if (selectedDefenseDeckId === def.id) {
      setSelectedDefenseDeckId("");
      setSelectedCounterDeckId("");
      setEnemyTeam(makeDefaultTeam(0, "적군 (방어팀)", enemyMaxSize <= 3 ? 3 : 5));
      return;
    }
    setSelectedDefenseDeckId(def.id);
    setSelectedCounterDeckId("");
    setPeekDefense((prev) => ({ ...prev, [def.id]: true }));
    const team = hydrateDeckFirstTeam(def);
    setEnemyTeam({ ...limitTeamToMaxHeroes(team, enemyMaxSize), teamLabel: `적군: ${def.title}` });
  };

  const handleSwapSides = () => {
    const prevAlly = { ...allyTeam, teamLabel: allyTeam.teamLabel.replace(/^아군:\s*/, "적군: ") };
    const prevEnemy = { ...enemyTeam, teamLabel: enemyTeam.teamLabel.replace(/^적군:\s*/, "아군: ") };
    setAllyTeam(prevEnemy);
    setEnemyTeam(prevAlly);
    const prevA = allyMaxSize;
    setAllyMaxSize(enemyMaxSize);
    setEnemyMaxSize(prevA);
  };

  // Compiled specs
  const compiledPair = useMemo(() => {
    if (!simCatalog) return null;
    if (modePreset === "pve_siege") {
      if (getHeroCount(allyTeam) === 0) return null;
      try {
        const useGuideSeq =
          siegeSkillMode === "guide_order" &&
          ((allyTeam.timelineSkills?.length ?? 0) > 0 || (allyTeam.reservedSkills?.length ?? 0) > 0);
        const guideOrderSteps =
          (allyTeam.timelineSkills?.length ?? 0) > 0
            ? allyTeam.timelineSkills
            : allyTeam.reservedSkills;
        const effectiveAllyTeam: GuideTeamConfig = useGuideSeq
          ? { ...allyTeam, reservedSkills: guideOrderSteps }
          : allyTeam;
        const compiledAlly = compileTeamSetup(
          {
            side: "ally",
            teamConfig: effectiveAllyTeam,
            maxTeamSize: 5,
            controlMode: useGuideSeq ? "reservation_then_ai" : "full_ai",
          },
          simCatalog,
        );
        if (useGuideSeq) {
          compiledAlly.reservationFallbackMode = "random_and_log";
        }
        const { enemyTeam: compiledEnemy, pve } = buildSiegeBattle(siegeDay, simCatalog);
        return { compiledAlly, compiledEnemy, pve };
      } catch (e) {
        console.error("Siege compile error:", e);
        return null;
      }
    }
    if (getHeroCount(allyTeam) === 0 || getHeroCount(enemyTeam) === 0) return null;
    try {
      const compiledAlly = compileTeamSetup(
        {
          side: "ally",
          teamConfig: allyTeam,
          maxTeamSize: allyMaxSize,
          controlMode,
        },
        simCatalog
      );
      const compiledEnemy = compileTeamSetup(
        {
          side: "enemy",
          teamConfig: enemyTeam,
          maxTeamSize: enemyMaxSize,
          controlMode,
        },
        simCatalog
      );
      return { compiledAlly, compiledEnemy, pve: undefined };
    } catch (e) {
      console.error("Team compile error:", e);
      return null;
    }
  }, [simCatalog, modePreset, siegeDay, siegeSkillMode, allyTeam, enemyTeam, allyMaxSize, enemyMaxSize, controlMode]);

  const glossaryCtx = useMemo(
    () => ({
      effects: simCatalog?.effects ?? [],
      heroes: simCatalog?.heroes ?? [],
      pets: simCatalog?.pets ?? [],
      petLevels: Object.fromEntries(
        [compiledPair?.compiledAlly, compiledPair?.compiledEnemy]
          .filter((t): t is NonNullable<typeof t> => Boolean(t?.petName))
          .map((t) => [t.petName, t.petSkillLevel]),
      ) as Record<string, number>,
    }),
    [simCatalog, compiledPair],
  );

  const handleRunSingleBattle = (customSeed?: number) => {
    if (!compiledPair) return;
    const useSeed = customSeed ?? seed;
    if (customSeed !== undefined) setSeed(customSeed);
    setIsAutoPlaying(false);

    if (simPlayMode === "manual") {
      const liveBattle = new Battle({
        allyTeam: compiledPair.compiledAlly,
        enemyTeam: compiledPair.compiledEnemy,
        ...(compiledPair.pve ? { pve: compiledPair.pve } : {}),
        seed: useSeed,
        tuning: DEFAULT_SIM_TUNING,
        captureSnapshots: true,
        manualMode: true,
      });
      manualBattleRef.current = liveBattle;
      setLiveAutoSkillOn(false);
      const st = liveBattle.stepUntilManualSkill();
      setBattleResult(liveBattle.buildLiveResult());
      setManualTurnMeta(
        st.waitingForSkill
          ? {
              waitingForAllySkill: true,
              pendingSide: st.pendingSide ?? "ally",
              turn: st.turn,
              elapsedSec: st.elapsedSec,
              round: st.round,
              options: liveBattle.getManualOptions(st.pendingSide ?? undefined),
            }
          : null,
      );
      setSelectedStepIdx(0);
      setPlayheadSec(0);
      setIsAutoPlaying(true);
      setWorkspaceTab("replay");
      return;
    }

    manualBattleRef.current = null;
    setManualTurnMeta(null);
    setLiveAutoSkillOn(false);
    const res = runNvsNBattle({
      allyTeam: compiledPair.compiledAlly,
      enemyTeam: compiledPair.compiledEnemy,
      ...(compiledPair.pve ? { pve: compiledPair.pve } : {}),
      seed: useSeed,
      tuning: DEFAULT_SIM_TUNING,
      captureSnapshots: true,
    });
    setBattleResult(res);
    setSelectedStepIdx(0);
    setPlayheadSec(0);
    setIsAutoPlaying(false);
    setWorkspaceTab("replay");
  };

  const handleManualChoice = (choice?: { skillId: string } | "skip") => {
    const liveBattle = manualBattleRef.current;
    if (!liveBattle || liveBattle.done) return;
    const prevEndSec = playbackTimeline?.totalDurationSec ?? playheadSec;
    const st =
      choice === undefined
        ? liveBattle.stepAutoSkillTurn()
        : liveBattle.stepUntilManualSkill(choice);
    setBattleResult(liveBattle.buildLiveResult());
    setManualTurnMeta(
      st.waitingForSkill
        ? {
            waitingForAllySkill: true,
            pendingSide: st.pendingSide ?? "ally",
            turn: st.turn,
            elapsedSec: st.elapsedSec,
            round: st.round,
            options: liveBattle.getManualOptions(st.pendingSide ?? undefined),
          }
        : null,
    );
    setPlayheadSec(Math.max(0, prevEndSec - 0.05));
    setIsAutoPlaying(true);
  };

  // Live 자동 스킬 ON in 수동모드: advance automatically whenever playback reaches the paused manual turn
  useEffect(() => {
    if (
      simPlayMode === "manual" &&
      liveAutoSkillOn &&
      manualTurnMeta?.waitingForAllySkill &&
      !isAutoPlaying &&
      playbackTimeline &&
      playheadSec >= playbackTimeline.totalDurationSec - 0.05
    ) {
      handleManualChoice(undefined);
    }
  }, [simPlayMode, liveAutoSkillOn, manualTurnMeta, isAutoPlaying, playheadSec, playbackTimeline]);

  const applyDebugPreset = (preset: DebugPreset3v3, side: "ally" | "enemy") => {
    setModePreset("gw_3v3");
    setAllyMaxSize(3);
    setEnemyMaxSize(3);
    const cfg = buildDebugTeamConfig(preset, simCatalog, side === "ally" ? "아군" : "적군", gearPresetsByHero);
    if (side === "ally") setAllyTeam(cfg);
    else setEnemyTeam(cfg);
  };

  const loadDebugMatchupAndRun = (allyPreset: DebugPreset3v3, enemyPreset: DebugPreset3v3) => {
    if (!simCatalog) return;
    setModePreset("gw_3v3");
    setAllyMaxSize(3);
    setEnemyMaxSize(3);
    const aCfg = buildDebugTeamConfig(allyPreset, simCatalog, "아군", gearPresetsByHero);
    const eCfg = buildDebugTeamConfig(enemyPreset, simCatalog, "적군", gearPresetsByHero);
    setAllyTeam(aCfg);
    setEnemyTeam(eCfg);
    const compiledAlly = compileTeamSetup(
      { side: "ally", teamConfig: aCfg, maxTeamSize: 3, controlMode },
      simCatalog
    );
    const compiledEnemy = compileTeamSetup(
      { side: "enemy", teamConfig: eCfg, maxTeamSize: 3, controlMode },
      simCatalog
    );
    const res = runNvsNBattle({
      allyTeam: compiledAlly,
      enemyTeam: compiledEnemy,
      seed,
      tuning: DEFAULT_SIM_TUNING,
      captureSnapshots: true,
    });
    setBattleResult(res);
    setSelectedStepIdx(0);
    setPlayheadSec(0);
    setIsAutoPlaying(false);
    setWorkspaceTab("replay");
  };

  const runDebug5x4Batch = () => {
    if (!simCatalog) return;
    const rows: typeof debugBatchResults = [];
    for (let i = 0; i < DEBUG_PRESETS_3V3.length; i++) {
      for (let j = i + 1; j < DEBUG_PRESETS_3V3.length; j++) {
        const aPreset = DEBUG_PRESETS_3V3[i];
        const ePreset = DEBUG_PRESETS_3V3[j];
        try {
          const aCfg = buildDebugTeamConfig(aPreset, simCatalog, "아군", gearPresetsByHero);
          const eCfg = buildDebugTeamConfig(ePreset, simCatalog, "적군", gearPresetsByHero);
          const compiledAlly = compileTeamSetup(
            { side: "ally", teamConfig: aCfg, maxTeamSize: 3, controlMode },
            simCatalog
          );
          const compiledEnemy = compileTeamSetup(
            { side: "enemy", teamConfig: eCfg, maxTeamSize: 3, controlMode },
            simCatalog
          );
          const res = runNvsNBattle({
            allyTeam: compiledAlly,
            enemyTeam: compiledEnemy,
            seed,
            tuning: DEFAULT_SIM_TUNING,
            captureSnapshots: false,
          });
          rows.push({
            allyPreset: aPreset,
            enemyPreset: ePreset,
            winner: res.winner,
            turns: res.totalTurns,
            durationSec: res.elapsedSec,
            logCount: res.logs.length,
          });
        } catch (err) {
          rows.push({
            allyPreset: aPreset,
            enemyPreset: ePreset,
            winner: "error",
            turns: 0,
            durationSec: 0,
            logCount: 0,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }
    setDebugBatchResults(rows);
  };

  const handleRunMonteCarlo = async (runs: 100 | 500 | 1000) => {
    if (!compiledPair || mcRunning) return;
    mcAbortRef.current?.abort();
    const ctrl = new AbortController();
    mcAbortRef.current = ctrl;
    setMcRunning(true);
    setMcProgress({ done: 0, total: runs });
    setWorkspaceTab("montecarlo");

    const freshBaseSeed = Math.floor(1 + Math.random() * 9000000);
    try {
      const summary = await runMonteCarloBatch({
        allyTeam: compiledPair.compiledAlly,
        enemyTeam: compiledPair.compiledEnemy,
        pve: compiledPair.pve,
        runs,
        baseSeed: freshBaseSeed,
        chunkSize: 25,
        signal: ctrl.signal,
        onProgress: (done, total) => setMcProgress({ done, total }),
      });
      if (!ctrl.signal.aborted) {
        setMcSummary(summary);
      }
    } finally {
      setMcRunning(false);
    }
  };

  // Filtered replay logs
  /**
   * 적재(Enqueue) 등록 표시: 큐 op 하나가 끝날 때 적재에 새로 들어간 항목을 그 op 의 마지막 로그 줄 아래에 한 줄로 붙임 (로그 줄 수는 그대로).
   * 엄호·반격 성공, 사망 반응, '~발동 시' 등 적재에 들어가는 모든 것에 같은 방식. stepIdx → 등록된 항목 이름들
   */
  const enqueueAddedAt = useMemo(() => {
    const out = new Map<number, string[]>();
    const logs = battleResult?.logs ?? [];
    for (let i = 0; i < logs.length; i++) {
      const tr = logs[i].queueTrace;
      if (!tr?.addedEnqueues?.length) continue;
      const nx = logs[i + 1]?.queueTrace;
      const sameOp = !!nx && JSON.stringify(nx) === JSON.stringify(tr);
      // '예약 취소' 는 행동 제어 때 예약을 지우는 내부 정리라 뺌
      const shown = tr.addedEnqueues.filter((x) => !/예약 취소/.test(x));
      if (!sameOp && shown.length) out.set(logs[i].stepIdx, shown);
    }
    return out;
  }, [battleResult]);

  const filteredLogs = useMemo(() => {
    if (!battleResult) return [];
    return battleResult.logs.filter((l) => {
      if (logFilter === "all") return true;
      // 차례 머리줄은 묶음 상자 제목이라 필터와 상관없이 남김 (빈 상자는 묶을 때 뺌)
      if (l.kind === "turn_start") return true;
      if (logFilter === "skill") return l.kind === "skill" || l.kind === "basic" || l.kind === "chain" || l.kind === "counter";
      if (logFilter === "survival") return l.kind === "survival" || l.kind === "death";
      return l.kind === "reserve_cancel" || l.kind === "cc_skip" || l.kind === "dot";
    });
  }, [battleResult, logFilter]);

  const currentLog: BattleEventLog | null = useMemo(() => {
    if (!battleResult || battleResult.logs.length === 0) return null;
    const safeIdx = Math.max(0, Math.min(battleResult.logs.length - 1, selectedStepIdx));
    return battleResult.logs[safeIdx];
  }, [battleResult, selectedStepIdx]);

  const exactHeroOrPetMatch = useMemo(() => {
    const q = deckSearchQuery.trim().toLowerCase();
    if (!q) return false;
    return (
      heroes.some((h) => h.name.toLowerCase() === q) ||
      pets.some((p) => p.name.toLowerCase() === q)
    );
  }, [deckSearchQuery, heroes, pets]);

  // Searchable deck browser & guild war defense <-> counter mapping
  const deckMatchesQuery = (d: RawDeckRow, q: string) => {
    if (!q) return true;
    const ql = q.toLowerCase();
    const matchName = (val: string) => {
      const vl = (val || "").toLowerCase();
      if (!vl) return false;
      return exactHeroOrPetMatch ? vl === ql : vl.includes(ql);
    };
    const titleTokens = d.title.toLowerCase().split(/[·()\s,/]+/).filter(Boolean);
    const titleMatched = exactHeroOrPetMatch
      ? titleTokens.includes(ql)
      : d.title.toLowerCase().includes(ql);
    if (titleMatched || matchName(d.pet_name)) return true;

    const teams = hydrateDeckTeams(d);
    for (const t of teams) {
      if (matchName(t.petName || "")) return true;
      for (const sl of t.slots || []) {
        const h = heroMap.get(sl.heroId);
        if (h && matchName(h.name)) return true;
        for (const rh of sl.reserveHeroes || []) {
          const rhObj = heroMap.get(rh.heroId);
          if (rhObj && matchName(rhObj.name)) return true;
        }
      }
      for (const rp of t.reservePets || []) {
        if (matchName(rp.petName || "")) return true;
      }
    }
    return false;
  };

  const gwCountersByDefense = useMemo(() => {
    const map = new Map<string, RawDeckRow[]>();
    for (const d of savedDecks) {
      if (d.content_type === "길드전" && d.role_kind === "counter" && d.parent_deck_id) {
        const arr = map.get(d.parent_deck_id) || [];
        arr.push(d);
        map.set(d.parent_deck_id, arr);
      }
    }
    return map;
  }, [savedDecks]);

  // Filtered hero & pet quick-assign lists (exact same order as 도감·스탯 DB `compareHeroes`)
  const quickAssignHeroes = useMemo(() => {
    const q = quickAssignQuery.trim().toLowerCase();
    return [...heroes]
      .sort((a, b) =>
        compareHeroes(
          { id: a.id, rar: a.rarity_label, forms: a.forms ?? [] },
          { id: b.id, rar: b.rarity_label, forms: b.forms ?? [] },
        ),
      )
      .filter(
        (h) => !q || h.name.toLowerCase().includes(q) || h.role.toLowerCase().includes(q),
      );
  }, [heroes, quickAssignQuery]);

  // 대체 영웅 고르기 창용: 도감 순서 그대로 (검색어는 창 안에서 따로)
  const orderedHeroesForSub = useMemo(
    () =>
      [...heroes].sort((a, b) =>
        compareHeroes(
          { id: a.id, rar: a.rarity_label, forms: a.forms ?? [] },
          { id: b.id, rar: b.rarity_label, forms: b.forms ?? [] },
        ),
      ),
    [heroes],
  );

  const quickAssignPets = useMemo(() => {
    const q = petAssignQuery.trim().toLowerCase();
    // 선택 가능한 펫 = 전설 펫만, 믹·에리·더지 제외 (사용자 2026-12-09)
    const EXCLUDED_PETS = new Set(["믹", "에리", "더지"]);
    return pets.filter(
      (p) =>
        p.rarity === "전설" &&
        !EXCLUDED_PETS.has(p.name) &&
        (!q || p.name.toLowerCase().includes(q)),
    );
  }, [pets, petAssignQuery]);

  const turnHierarchy = useMemo(() => {
    interface TurnGroup {
      id: string;
      kind: "init" | "skill_turn" | "basic_turn" | "end";
      title: string;
      turn: number;
      elapsedSec: number;
      actorSide?: "ally" | "enemy";
      headerStepIdx: number;
      items: BattleEventLog[];
    }
    const groups: TurnGroup[] = [];

    const pushNewGroup = (
      kind: TurnGroup["kind"],
      title: string,
      log: BattleEventLog,
      includeInItems = true
    ): TurnGroup => {
      const grp: TurnGroup = {
        id: `grp_${log.stepIdx}`,
        kind,
        title,
        turn: log.turn,
        elapsedSec: log.elapsedSec,
        actorSide: log.actorSide,
        headerStepIdx: log.stepIdx,
        items: includeInItems ? [log] : [],
      };
      groups.push(grp);
      return grp;
    };

    for (const log of filteredLogs) {
      const last = groups.length > 0 ? groups[groups.length - 1] : null;
      if (log.kind === "init") {
        pushNewGroup("init", "전투 시작 (상시 · 시작 패시브 · 펫)", log);
      } else if (log.kind === "end") {
        pushNewGroup("end", log.title, log);
      } else if (log.kind === "turn_start") {
        const isSkillTurn = log.title.startsWith("[스킬 차례]") || log.title.startsWith("스킬 턴");
        pushNewGroup(isSkillTurn ? "skill_turn" : "basic_turn", log.title, log, false);
      } else if (last) {
        // 엔진이 차례마다 [턴 시작]/[스킬 차례] 머리줄(turn_start)을 먼저 찍으므로, 그 밖의 줄은 모두 지금 차례 상자에 넣는다.
        // (예전: 도트·회복 줄이 오면 '[턴 시작] … 기본 공격 차례' 상자를 새로 만들어, 스킬 도중 터진 수정 결정 폭발이
        //  다음 영웅의 턴 시작처럼 보였음 — 사용자 2026-12-08 지적)
        last.items.push(log);
      } else {
        pushNewGroup("skill_turn", log.title, log);
      }
    }
    if (logFilter !== "all") return groups.filter((g) => g.items.length > 0);
    return groups;
  }, [filteredLogs, logFilter]);

  const allyCount = getHeroCount(allyTeam);
  const enemyCount = getHeroCount(enemyTeam);
  const canSimulate = Boolean(compiledPair) && !loadingCatalog;

  // 아래 선택 줄 탭(영웅/펫)·역할형 필터 — 인게임 하단 형태
  const [pickerTab, setPickerTab] = useState<"hero" | "pet">("hero");
  const [pickerRole, setPickerRole] = useState<string>("");
  const [pickerFilterOpen, setPickerFilterOpen] = useState<boolean>(false);
  useEffect(() => {
    setPickerTab(isPetSelected ? "pet" : "hero");
  }, [isPetSelected]);
  const heroStripRef = useRef<HTMLDivElement | null>(null);
  // 영웅 줄(스크롤바 포함) 높이를 재서 펫 탭에서도 같은 높이 유지
  useEffect(() => {
    const el = heroStripRef.current?.parentElement;
    if (!el || pickerTab !== "hero") return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setHeroStripH((prev) => (prev === h ? prev : h));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pickerTab, workspaceTab]);
  const petStripRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (workspaceTab !== "deck") return;
    const targets = [heroStripRef.current, petStripRef.current].filter(
      (el): el is HTMLDivElement => Boolean(el),
    );
    if (targets.length === 0) return;
    const onWheel = (e: WheelEvent) => {
      const el = e.currentTarget as HTMLDivElement;
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(e.deltaY) >= Math.abs(e.deltaX) && e.deltaY !== 0) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    for (const el of targets) {
      el.addEventListener("wheel", onWheel, { passive: false });
    }
    return () => {
      for (const el of targets) {
        el.removeEventListener("wheel", onWheel);
      }
    };
  }, [workspaceTab, pickerTab]);

  return (
    <div className="space-y-5">
      {/* 1. Top Control Header + 3 Sub-Tabs (덱 편성 / 시뮬레이션 / 통계) */}
      <div className="panel-card p-5 space-y-4">
        {/* 3-column grid: title (left) · step tabs (always centered) · mode switcher (right) */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <div className="flex items-center gap-2 justify-self-start">
            <h2 className="text-lg font-bold text-slate-900 whitespace-nowrap">전투 시뮬레이터</h2>
          </div>

          {/* 4 Clean Top-Level Sub-Tabs ([1]..[4]) */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: "deck" as const, keycap: "1", label: "덱 편성" },
              { id: "gear" as const, keycap: "2", label: "템 편성" },
              {
                id: "replay" as const,
                keycap: "3",
                label: `시뮬레이션${battleResult ? ` (${battleResult.totalTurns}턴)` : ""}`,
              },
              {
                id: "montecarlo" as const,
                keycap: "4",
                label: `통계${mcSummary ? ` (${mcSummary.runs}회)` : ""}`,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setWorkspaceTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  workspaceTab === t.id
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                }`}
              >
                <kbd
                  className={`px-1 py-0.5 rounded text-[10px] font-mono leading-none ${
                    workspaceTab === t.id
                      ? "bg-slate-700 text-slate-200"
                      : "bg-slate-200/80 text-slate-500"
                  }`}
                >
                  {t.keycap}
                </kbd>
                {t.label}
              </button>
            ))}
          </div>

          {/* 2-Tier Content Switcher: Content Sub-Tabs, then PvP | PvE pinned at far right (position fixed across PvP/PvE) */}
          <div className="flex flex-wrap items-center justify-end gap-2 justify-self-end">
            {modePreset !== "pve_siege" ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "gw_3v3" as const, label: "3 vs 3 길드전" },
                  { id: "arena_5v5" as const, label: "5 vs 5 결투장" },
                  { id: "custom_nvm" as const, label: "자유 N vs M" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectModePreset(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      modePreset === m.id
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSelectModePreset("pve_siege")}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-rose-600 text-white border-rose-600 shadow-xs cursor-pointer"
                >
                  공성전
                </button>
              </div>
            )}

            <span className="text-slate-300 text-xs select-none">|</span>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  if (modePreset === "pve_siege") handleSelectModePreset("gw_3v3");
                  else setWorkspaceTab("deck");
                }}
                className={`px-3 py-1 rounded-md text-xs font-black transition cursor-pointer ${
                  modePreset !== "pve_siege"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                PvP
              </button>
              <button
                type="button"
                onClick={() => handleSelectModePreset("pve_siege")}
                className={`px-3 py-1 rounded-md text-xs font-black transition cursor-pointer ${
                  modePreset === "pve_siege"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-rose-700"
                }`}
              >
                PvE
              </button>
            </div>
          </div>
        </div>

        {/* Custom N vs M counts + Control Mode + Seed + Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            {modePreset === "custom_nvm" && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                <span className="font-semibold text-amber-700">아군 인원</span>
                <select
                  value={allyMaxSize}
                  onChange={(e) => {
                    const n = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                    setAllyMaxSize(n);
                    setAllyTeam((t) => limitTeamToMaxHeroes(t, n));
                  }}
                  className="px-2 py-0.5 rounded border border-slate-300 bg-white font-bold"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}명
                    </option>
                  ))}
                </select>
                <span className="text-slate-400 font-bold">vs</span>
                <span className="font-semibold text-sky-700">적군 인원</span>
                <select
                  value={enemyMaxSize}
                  onChange={(e) => {
                    const n = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                    setEnemyMaxSize(n);
                    setEnemyTeam((t) => limitTeamToMaxHeroes(t, n));
                  }}
                  className="px-2 py-0.5 rounded border border-slate-300 bg-white font-bold"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}명
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Unified 2-Mode Selector: 자동모드 | 수동모드 (PvP & PvE) */}
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 p-1 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => {
                  setSimPlayMode("auto");
                  setControlMode("reservation_then_ai");
                  setSiegeSkillMode("guide_order");
                }}
                title="설정한 예약 스킬 순서대로 발동 후 AI가 자동 진행합니다 (N회 반복전투 기본)"
                className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                  simPlayMode === "auto"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                자동모드
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimPlayMode("manual");
                  setControlMode("full_ai");
                  setSiegeSkillMode("manual_live");
                }}
                title={
                  modePreset === "pve_siege"
                    ? "예약 스킬을 무시하고 아군 스킬 차례마다 직접 클릭하여 조작합니다"
                    : "예약 스킬을 무시하고 아군·적군 스킬 차례마다 직접 클릭하여 조작합니다"
                }
                className={`px-3 py-1 rounded-md font-bold transition cursor-pointer ${
                  simPlayMode === "manual"
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-emerald-700"
                }`}
              >
                수동모드
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-semibold">시드</span>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Number(e.target.value) || 1)}
                className="w-20 px-2 py-1 rounded-lg border border-slate-200 text-xs font-mono text-slate-800"
              />
              <button
                type="button"
                onClick={() => setSeed(Math.floor(1 + Math.random() * 99999))}
                title="랜덤 시드"
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canSimulate}
              onClick={() => handleRunSingleBattle()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition"
            >
              <Play className="w-3.5 h-3.5" /> 1회 정밀 시뮬레이션
              <kbd className="px-1 py-0.5 rounded bg-amber-600/80 text-amber-50 text-[10px] font-mono leading-none">
                R
              </kbd>
            </button>

            {([100, 500, 1000] as const).map((runs) => (
              <button
                key={runs}
                type="button"
                disabled={!canSimulate || mcRunning}
                onClick={() => handleRunMonteCarlo(runs)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs transition"
              >
                <BarChart3 className="w-3.5 h-3.5" /> {runs}회 측정
              </button>
            ))}

            {mcRunning && (
              <button
                type="button"
                onClick={() => mcAbortRef.current?.abort()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                <Square className="w-3 h-3" /> 중지 ({mcProgress.done}/{mcProgress.total})
              </button>
            )}
          </div>
        </div>

        {/* Quick Browser Toggle & Side Swap (shown in 덱 편성 tab) */}
        {workspaceTab === "deck" && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {/* 3v3 디버그 란은 PvP 에서만 (사용자 2026-12-10) */}
              {modePreset !== "pve_siege" && (
              <button
                type="button"
                onClick={() => setShowDebugArena((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                  showDebugArena
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                임시 3v3 디버그 란 (5개 조합 · 10매치업)
                {showDebugArena ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSwapSides}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> 아군(좌) ↔ 적군(우) 맞바꾸기
            </button>
          </div>
        )}

        {catalogError && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            카탈로그 로드 오류: {catalogError}
          </div>
        )}
      </div>

      {/* TAB 2 & 3: Simulation Replay & Monte Carlo Statistics */}
      {(workspaceTab === "replay" || workspaceTab === "montecarlo") && (
        <div className="panel-card p-5 space-y-5">
          {battleResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-3 py-1 rounded-full font-bold ${
                    manualTurnMeta?.waitingForAllySkill
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : battleResult.pveResult
                      ? "bg-rose-100 text-rose-800"
                      : battleResult.winner === "ally"
                      ? "bg-emerald-100 text-emerald-800"
                      : battleResult.winner === "enemy"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {manualTurnMeta?.waitingForAllySkill
                    ? `실시간 수동 진행 중 · ${manualTurnMeta.round}R (${battleResult.totalTurns}턴 / ${battleResult.elapsedSec}초)`
                    : battleResult.pveResult
                    ? `${battleResult.pveResult.allCleared ? "공성전 클리어" : "공성전 종료"} · 도달 ${battleResult.pveResult.roundReached}R (${battleResult.totalTurns}턴 / ${battleResult.elapsedSec}초)`
                    : `${
                        battleResult.winner === "ally"
                          ? "아군 승리"
                          : battleResult.winner === "enemy"
                          ? "적군 승리"
                          : "무승부"
                      } · ${battleResult.reason === "wipeout" ? "전멸" : "시간초과"} (${battleResult.totalTurns}턴 / ${battleResult.elapsedSec}초)`}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                  시드 #{battleResult.seed} · 선공:{" "}
                  {battleResult.firstSkillSide === "ally" ? "아군" : "적군"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWorkspaceTab("deck")}
                className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
              >
                덱 편성으로 돌아가기
              </button>
            </div>
          )}

          {/* VIEW A: Monte Carlo Win Rate Dashboard */}
          {workspaceTab === "montecarlo" && !mcSummary && (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700">
                {mcRunning
                  ? `몬테카를로 시뮬레이션 진행 중... (${mcProgress.done}/${mcProgress.total}회)`
                  : "아직 다회 측정 통계가 없습니다."}
              </p>
              {!mcRunning && (
                <div className="flex items-center justify-center gap-2">
                  {([100, 500, 1000] as const).map((runs) => (
                    <button
                      key={runs}
                      type="button"
                      disabled={!canSimulate}
                      onClick={() => handleRunMonteCarlo(runs)}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs"
                    >
                      <BarChart3 className="w-3.5 h-3.5" /> {runs}회 측정 실행
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {workspaceTab === "montecarlo" && mcSummary && (() => {
            const pve = mcSummary.pveSummary;
            const displayMetrics = pve
              ? mcSummary.heroMetrics.filter((m) => m.side === "ally")
              : mcSummary.heroMetrics;
            const totalAllyAvgDmg = Math.max(
              1,
              mcSummary.heroMetrics
                .filter((m) => m.side === "ally")
                .reduce((s, m) => s + m.avgDamage, 0),
            );
            const totalEnemyAvgDmg = Math.max(
              1,
              mcSummary.heroMetrics
                .filter((m) => m.side === "enemy")
                .reduce((s, m) => s + m.avgDamage, 0),
            );
            return (
            <div className="space-y-5">
              {pve ? (
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
                    <div className="text-xs font-semibold text-indigo-700">평균 점수 ({mcSummary.runs}회)</div>
                    <div className="text-2xl font-black text-indigo-950 mt-1 tabular-nums">
                      {Math.round(pve.avgScore).toLocaleString()}
                    </div>
                    <div className="text-xs text-indigo-600 mt-1">
                      평균 도달 {pve.avgRoundReached}R
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-semibold text-amber-800">최고 점수</div>
                      <div className="text-2xl font-black text-amber-950 mt-1 tabular-nums">
                        {Math.round(pve.maxScore).toLocaleString()}
                      </div>
                    </div>
                    {pve.maxScoreSeed !== null && (
                      <button
                        type="button"
                        onClick={() => handleRunSingleBattle(pve.maxScoreSeed!)}
                        className="mt-2 self-start px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                      >
                        최고 리플레이 (#{pve.maxScoreSeed})
                      </button>
                    )}
                  </div>
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-semibold text-rose-800">최저 점수</div>
                      <div className="text-2xl font-black text-rose-950 mt-1 tabular-nums">
                        {Math.round(pve.minScore).toLocaleString()}
                      </div>
                    </div>
                    {pve.minScoreSeed !== null && (
                      <button
                        type="button"
                        onClick={() => handleRunSingleBattle(pve.minScoreSeed!)}
                        className="mt-2 self-start px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                      >
                        최저 리플레이 (#{pve.minScoreSeed})
                      </button>
                    )}
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-600">평균 턴수 / 시간</div>
                    <div className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                      {mcSummary.avgTurns}턴
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      평균 {mcSummary.avgDurationSec}초
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-xs font-semibold text-emerald-800">평균 처치</div>
                    <div className="text-2xl font-black text-emerald-950 mt-1 tabular-nums">
                      {pve.avgKills.toFixed(2)}마리
                    </div>
                    <div className="text-xs text-emerald-700 mt-1">
                      전 라운드 합산 ({mcSummary.runs}회)
                    </div>
                  </div>
                </div>
              ) : (
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200">
                  <div className="text-xs font-semibold text-indigo-700">아군 종합 승률</div>
                  <div className="text-2xl font-bold text-indigo-950 mt-1">
                    {mcSummary.allyWinRate}%
                  </div>
                  <div className="text-xs text-indigo-600 mt-1">
                    {mcSummary.allyWins}승 {mcSummary.enemyWins}패 {mcSummary.draws}무
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-xs font-semibold text-amber-800">선공 잡았을 때 승률</div>
                  <div className="text-2xl font-bold text-amber-950 mt-1">
                    {mcSummary.firstTurnWinRate}%
                  </div>
                  <div className="text-xs text-amber-700 mt-1">
                    선공 비율 {mcSummary.firstTurnCount}/{mcSummary.runs}회
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
                  <div className="text-xs font-semibold text-sky-800">후공일 때 승률</div>
                  <div className="text-2xl font-bold text-sky-950 mt-1">
                    {mcSummary.secondTurnWinRate}%
                  </div>
                  <div className="text-xs text-sky-700 mt-1">
                    후공 {mcSummary.runs - mcSummary.firstTurnCount}회
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-semibold text-slate-600">평균 전투 턴 / 시간</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {mcSummary.avgTurns}턴
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    평균 {mcSummary.avgDurationSec}초 · 시간초과 {mcSummary.timeouts}회
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col justify-between gap-2">
                  <div className="text-xs font-semibold text-emerald-800">샘플 리플레이 바로 보기</div>
                  <div className="flex flex-wrap gap-1.5">
                    {mcSummary.winSampleSeed !== null && (
                      <button
                        type="button"
                        onClick={() => handleRunSingleBattle(mcSummary.winSampleSeed!)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        승리 (#{mcSummary.winSampleSeed})
                      </button>
                    )}
                    {mcSummary.lossSampleSeed !== null && (
                      <button
                        type="button"
                        onClick={() => handleRunSingleBattle(mcSummary.lossSampleSeed!)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                      >
                        패배 (#{mcSummary.lossSampleSeed})
                      </button>
                    )}
                  </div>
                </div>
              </div>
              )}

              {/* Hero Contribution Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                      <th className="py-2.5 px-3 font-bold">진영 / 영웅</th>
                      <th className="py-2.5 px-3 font-bold text-right">평균 가한 피해</th>
                      <th className="py-2.5 px-3 font-bold text-right">딜 비중</th>
                      <th className="py-2.5 px-3 font-bold text-right">평균 회복량</th>
                      <th className="py-2.5 px-3 font-bold text-right">생존률</th>
                      <th className="py-2.5 px-3 font-bold text-right">평균 처치</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayMetrics.map((m) => {
                      const denom = m.side === "ally" ? totalAllyAvgDmg : totalEnemyAvgDmg;
                      const dmgSharePct = (m.avgDamage / denom) * 100;
                      return (
                      <tr key={m.unitId} className="border-b border-slate-100 hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 flex items-center gap-2.5">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              m.side === "ally"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            {m.side === "ally" ? "아군" : "적군"}
                          </span>
                          {m.imagePath && (
                            <UnitPortraitImg imagePath={m.imagePath} alt={m.name} className="w-8 h-8 rounded-lg object-cover border border-slate-200" />
                          )}
                          <span className="font-bold text-slate-800">{m.name}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-800">
                          {Math.round(m.avgDamage).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-700">
                          {dmgSharePct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700">
                          {Math.round(m.avgHealing).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                          {m.survivalRate}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-slate-700">
                          {m.avgKills}
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
            );
          })()}

          {/* VIEW B: Step-by-Step Replay Timeline & Battlefield Board Inspector */}
          {workspaceTab === "replay" && !battleResult && (
            <div className="py-12 text-center space-y-3">
              <p className="text-sm font-bold text-slate-700">
                아직 실행된 시뮬레이션 리플레이가 없습니다.
              </p>
              <button
                type="button"
                disabled={!canSimulate}
                onClick={() => handleRunSingleBattle()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white text-xs font-bold shadow-xs"
              >
                <Play className="w-3.5 h-3.5" /> 1회 정밀 시뮬레이션 실행
              </button>
            </div>
          )}
          {workspaceTab === "replay" && battleResult && currentLog && (
            <div className="space-y-2.5">
              {/* Left-Hand Playback Shortcut Bar */}
              <div className="hidden sm:flex items-center justify-end gap-2 px-1 text-xs font-semibold text-slate-500">
                <span>[Space] 재생/일시정지</span>
                <span>·</span>
                <span>[Q/E] 이전/다음 스텝</span>
                <span>·</span>
                <span>[A/D] 배속</span>
              </div>

              <EffectGlossaryContext.Provider value={glossaryCtx}>
              {/* Integrated Single-Box Proportional Split Pane */}
              <div className="rounded-2xl border border-slate-300 bg-white overflow-hidden flex items-stretch shadow-sm">
                {/* Proportional Left Simulation Column (Stage + Scrubber + Bottom Skill Bar) */}
                <div className="flex-1 min-w-0 p-2.5 space-y-2.5 bg-slate-50/40">
                  {battleResult?.pveResult && (() => {
                    const pr = battleResult.pveResult;
                    const missedGuideLogs = battleResult.logs.filter((l) =>
                      l.title.startsWith("[공략 스킬 불가]"),
                    );
                    return (
                      <div className="rounded-xl border border-rose-200 bg-gradient-to-r from-slate-900 via-slate-900 to-rose-950/90 px-4 py-2.5 text-white space-y-2 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
                            <span className="px-2 py-0.5 rounded bg-rose-600 text-white">
                              공성전 · {pr.label ?? SIEGE_DAY_LABEL[siegeDay]}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-amber-200">
                              도달 {pr.roundReached}라운드
                            </span>
                            <span className="text-emerald-300 text-sm font-black tabular-nums">
                              총 누적 피해(점수): {Math.round(pr.totalDamage).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300 tabular-nums">
                            {pr.rounds.map((r) => (
                              <span
                                key={r.round}
                                className="px-2 py-0.5 rounded bg-white/10 border border-white/10"
                              >
                                {r.round}R: {Math.round(r.damage).toLocaleString()}
                                {r.cleared ? ` (${r.clearedTurn}턴 클리어)` : ""}
                              </span>
                            ))}
                          </div>
                        </div>
                        {(() => {
                          const allyStats = battleResult.unitStats
                            .filter((u) => u.side === "ally")
                            .sort((a, b) => b.damageDealt - a.damageDealt);
                          const totalDmg = Math.max(1, pr.totalDamage);
                          if (allyStats.length === 0) return null;
                          return (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10 text-[11px] tabular-nums">
                              <span className="text-slate-400 font-bold mr-1">영웅별 딜량:</span>
                              {allyStats.map((u) => {
                                const share = (u.damageDealt / totalDmg) * 100;
                                return (
                                  <span
                                    key={u.unitId}
                                    className="px-2 py-0.5 rounded bg-white/10 border border-white/15 text-slate-100"
                                  >
                                    <strong className="text-amber-200">{u.name}</strong>{" "}
                                    {Math.round(u.damageDealt).toLocaleString()}{" "}
                                    <span className="text-cyan-300 font-bold">({share.toFixed(1)}%)</span>
                                  </span>
                                );
                              })}
                            </div>
                          );
                        })()}
                        {missedGuideLogs.length > 0 && (
                          <div className="rounded-lg bg-amber-950/80 border border-amber-400/40 px-3 py-1.5 text-[11px] text-amber-100 space-y-1">
                            <div className="font-extrabold text-amber-300">
                              ⚠ 공략 스킬 불가 발생 ({missedGuideLogs.length}회 — 랜덤 스킬 대체 후 순서 유지)
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {missedGuideLogs.map((ml) => (
                                <button
                                  key={ml.stepIdx}
                                  type="button"
                                  onClick={() => jumpToStep(ml.stepIdx)}
                                  className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[10px] font-bold text-amber-100 cursor-pointer"
                                  title={ml.detail}
                                >
                                  {ml.turn}턴({ml.elapsedSec.toFixed(1)}s) {ml.title.replace("[공략 스킬 불가] ", "")} — {ml.detail.split("→")[0].trim()}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  {playbackFrame && playbackTimeline && (() => {
                    const isSiegeBattle = Boolean(battleResult?.pveResult);
                    let siegeRound = 1;
                    let siegeScore = 0;
                    if (isSiegeBattle && battleResult) {
                      const limit = Math.min(battleResult.logs.length - 1, playbackFrame.activeStepIdx);
                      for (let i = 0; i <= limit; i++) {
                        const lg = battleResult.logs[i];
                        const rm = lg.title.match(/(\d)라운드\s*전투\s*시작/);
                        if (rm) siegeRound = Number(rm[1]);
                        if (lg.actorSide === "ally" && lg.breakdowns) {
                          for (const bd of lg.breakdowns) {
                            siegeScore += (bd.finalHpLoss || 0) + (bd.shieldAbsorbed || 0);
                          }
                        }
                      }
                    }
                    return (
                    <div className="space-y-2">
                  <BattleStage25D
                    frame={playbackFrame}
                    allyFormation={allyTeam.formation}
                    enemyFormation={isSiegeBattle ? "밸런스 진형 (전3 / 후2)" : enemyTeam.formation}
                    allyTeamSpeed={playbackFrame.units
                      .filter((u) => u.side === "ally" && u.alive)
                      .reduce((s, u) => s + (u.liveStats?.speed ?? 0), 0)}
                    enemyTeamSpeed={playbackFrame.units
                      .filter((u) => u.side === "enemy" && u.alive)
                      .reduce((s, u) => s + (u.liveStats?.speed ?? 0), 0)}
                    timeoutSec={
                      isSiegeBattle
                        ? Number.POSITIVE_INFINITY
                        : // 엔진과 같은 기준: 한쪽이라도 4명 이상이면 5대5 시간 300초 (battle.ts bigTeam)
                          Math.max(
                            ...(["ally", "enemy"] as const).map(
                              (sd) => (battleResult?.logs[0]?.snapshot ?? []).filter((u) => u.side === sd).length,
                            ),
                          ) > 3
                            ? 300
                            : DEFAULT_SIM_TUNING.timeoutSec
                    }
                    playbackSpeed={playbackSpeed}
                    onChangeSpeed={setPlaybackSpeed}
                    selectedUnitId={selectedStageUnitId}
                    onSelectUnit={(u) => setSelectedStageUnitId(u.unitId)}
                    onSelectSkill={(unit, cd) =>
                      setSelectedSkillInfo((prev) =>
                        prev &&
                        prev.unit.unitId === unit.unitId &&
                        prev.cd.skillName === cd.skillName
                          ? null
                          : { unit, cd },
                      )
                    }
                    bottomOverlay={
                      <HeroSkillBarOverlay
                        frame={playbackFrame}
                        isPvp={!isSiegeBattle}
                        allyReserved={simPlayMode === "auto" ? allyTeam.reservedSkills : []}
                        enemyReserved={simPlayMode === "auto" ? enemyTeam.reservedSkills : []}
                        onSelectUnit={(u) => setSelectedStageUnitId(u.unitId)}
                        onSelectSkill={(unit, cd) =>
                          setSelectedSkillInfo((prev) =>
                            prev &&
                            prev.unit.unitId === unit.unitId &&
                            prev.cd.skillName === cd.skillName
                              ? null
                              : { unit, cd },
                          )
                        }
                        manualTurn={
                          manualTurnMeta?.waitingForAllySkill
                            ? ({
                                ...manualTurnMeta,
                                onCastSkill: (skillId) => handleManualChoice({ skillId }),
                                onSkip: () => handleManualChoice("skip"),
                                onAutoOne: () => handleManualChoice(undefined),
                              } satisfies ManualTurnState)
                            : null
                        }
                      />
                    }
                    isSiege={isSiegeBattle}
                    siegeBossPassive={isSiegeBattle ? siegeBossPassive(siegeDay, simCatalog) : null}
                    siegeRound={siegeRound}
                    siegeMaxTurns={70}
                    siegeScore={siegeScore}
                    autoSkillMode={simPlayMode}
                    autoSkillOn={simPlayMode === "auto" ? true : liveAutoSkillOn}
                    onToggleAutoSkill={() => {
                      if (simPlayMode !== "manual") return;
                      const next = !liveAutoSkillOn;
                      setLiveAutoSkillOn(next);
                      if (next && manualTurnMeta?.waitingForAllySkill) {
                        handleManualChoice(undefined);
                      }
                    }}
                  />
                  <BattleTimelineScrubber
                    hideSkillBar
                    isPvp={!isSiegeBattle}
                    frame={playbackFrame}
                    markers={playbackTimeline.markers}
                    isPlaying={isAutoPlaying}
                    playbackSpeed={playbackSpeed}
                    onTogglePlay={() => {
                      if (!isAutoPlaying && playheadSec >= playbackTimeline.totalDurationSec - 0.01) {
                        setPlayheadSec(0);
                        setSelectedStepIdx(0);
                      }
                      setIsAutoPlaying((v) => !v);
                    }}
                    onChangeSpeed={setPlaybackSpeed}
                    onScrubSec={handleScrubSec}
                    onStepDelta={(delta) => jumpToStep(selectedStepIdx + delta)}
                    onSelectUnit={(u) => setSelectedStageUnitId(u.unitId)}
                    onSelectSkill={(unit, cd) =>
                      setSelectedSkillInfo((prev) =>
                        prev &&
                        prev.unit.unitId === unit.unitId &&
                        prev.cd.skillName === cd.skillName
                          ? null
                          : { unit, cd },
                      )
                    }
                    manualTurn={
                      manualTurnMeta?.waitingForAllySkill
                        ? ({
                            ...manualTurnMeta,
                            onCastSkill: (skillId) => handleManualChoice({ skillId }),
                            onSkip: () => handleManualChoice("skip"),
                            onAutoOne: () => handleManualChoice(undefined),
                          } satisfies ManualTurnState)
                        : null
                    }
                  />
                  {selectedSkillInfo && (() => {
                    const siegeEnemies = simCatalog ? getAllSiegeEnemyHeroes(simCatalog) : [];
                    const matchedHero =
                      simCatalog?.heroes.find(
                        (h) => h.name === selectedSkillInfo.unit.name,
                      ) ??
                      siegeEnemies.find(
                        (h) => h.name === selectedSkillInfo.unit.name,
                      );
                    const bossPassive =
                      isSiegeBattle && simCatalog ? siegeBossPassive(siegeDay, simCatalog) : null;
                    const matchedSkill =
                      matchedHero?.skills.find(
                        (s) => s.name === selectedSkillInfo.cd.skillName,
                      ) ??
                      // 공성전 보스 패시브(감쇄·광폭화 표시용, 엔진 자료엔 없을 수 있음)
                      (bossPassive && bossPassive.name === selectedSkillInfo.cd.skillName && matchedHero
                        ? {
                            id: `${matchedHero.id}-siege-passive`,
                            form_id: matchedHero.forms[0]?.id ?? "",
                            hero_id: matchedHero.id,
                            sort_order: 99,
                            slot: "passive",
                            kind: "패시브",
                            name: bossPassive.name,
                            cooldown_seconds: null,
                            awakening_gauge_cost: null,
                            icon_path: bossPassive.iconPath,
                            raw_excerpt: bossPassive.text,
                            components_json: "[]",
                            micro_ops_json: "[]",
                          }
                        : undefined) ??
                      matchedHero?.skills.find(
                        (s) =>
                          selectedSkillInfo.cd.slot &&
                          s.slot === selectedSkillInfo.cd.slot,
                      ) ??
                      null;
                    return (
                      <SkillDetailPopover
                        unit={selectedSkillInfo.unit}
                        cooldown={selectedSkillInfo.cd}
                        skillData={matchedSkill}
                        effectGlossary={simCatalog?.effects ?? []}
                        onClose={() => setSelectedSkillInfo(null)}
                      />
                    );
                  })()}
                    </div>
                    );
                  })()}
                </div>

                {/* Sticky Fixed Right-Edge Midpoint Trapezoid Toggle Button (always visible even when scrolled) */}
                <button
                  type="button"
                  onClick={() => setShowSidePane((v) => !v)}
                  title={showSidePane ? "전투 로그 / 전장상태 접기" : "전투 로그 / 전장상태 열기"}
                  style={{ clipPath: "polygon(0 8%, 100% 0, 100% 100%, 0 92%)" }}
                  className="fixed right-0 top-1/2 -translate-y-1/2 z-40 w-9 py-6 bg-slate-900/95 hover:bg-indigo-700 text-white border border-r-0 border-slate-500 shadow-xl flex flex-col items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {showSidePane ? (
                    <ChevronRight className="w-4 h-4 text-cyan-300" />
                  ) : (
                    <ChevronLeft className="w-4 h-4 text-cyan-300" />
                  )}
                  <span
                    className="text-xs font-extrabold tracking-widest text-slate-100"
                    style={{ writingMode: "vertical-rl" }}
                  >
                    {showSidePane ? "패널 닫기" : "로그 / 전장상태"}
                  </span>
                </button>

                {/* Integrated Proportional Right-Side Split Panel (No blur, flush inside same outer box) */}
                {showSidePane && (
                  <div
                    onPointerDown={startSidePaneResize}
                    onDoubleClick={() => {
                      setSidePaneWidth(680);
                      window.localStorage.removeItem("sim.sidePaneWidth");
                    }}
                    title="끌어서 로그 패널 폭 조절 (두 번 누르면 기본 폭)"
                    className="w-2 shrink-0 cursor-col-resize bg-slate-100 hover:bg-indigo-200 active:bg-indigo-300 border-l border-slate-200 flex items-center justify-center group"
                  >
                    <div className="w-0.5 h-10 rounded bg-slate-400 group-hover:bg-indigo-500" />
                  </div>
                )}
                {showSidePane && (
                  <div
                    style={{ width: sidePaneWidth }}
                    className="shrink-0 bg-white flex flex-col max-h-[900px] overflow-hidden"
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-slate-50 border-b border-slate-200">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSidePaneTab("log")}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                            sidePaneTab === "log"
                              ? "bg-slate-900 text-white shadow-sm"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          전투 로그 ({battleResult.logs.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setSidePaneTab("state")}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition ${
                            sidePaneTab === "state"
                              ? "bg-slate-900 text-white shadow-sm"
                              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          전장상태 · 피해계산
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSidePane(false)}
                        title="패널 닫기"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {sidePaneTab === "log" && (
                    <div className="space-y-3">
                {/* Playback Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-100">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedStepIdx(0)}
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="이전 스텝 (Q)"
                      onClick={() => setSelectedStepIdx((i) => Math.max(0, i - 1))}
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAutoPlaying((v) => !v)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      {isAutoPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" /> 정지
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" /> 재생
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      title="다음 스텝 (E)"
                      onClick={() =>
                        setSelectedStepIdx((i) => Math.min(battleResult.logs.length - 1, i + 1))
                      }
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedStepIdx(battleResult.logs.length - 1)}
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700"
                    >
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-700">
                    스텝 {selectedStepIdx + 1} / {battleResult.logs.length} <span className="text-[11px] font-normal text-slate-400">(Q / E)</span>
                  </span>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all" as const, label: "전체 로그" },
                    { id: "skill" as const, label: "스킬 · 반격" },
                    { id: "survival" as const, label: "권능 · 부활 · 불굴" },
                    { id: "control" as const, label: "예약해제 · CC · 도트" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setLogFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                        logFilter === f.id
                          ? "bg-slate-800 text-white border-slate-800"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Scrollable Hierarchical Turn Timeline List */}
                <div
                  ref={timelineScrollRef}
                  className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1"
                >
                  {turnHierarchy.map((grp) => {
                    const isHeaderSelected = grp.headerStepIdx === currentLog.stepIdx;
                    const isGroupSelected =
                      isHeaderSelected || grp.items.some((x) => x.stepIdx === currentLog.stepIdx);
                    const headerStyle =
                      grp.kind === "init"
                        ? "bg-slate-100 border-slate-300 text-slate-800"
                        : grp.kind === "end"
                        ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                        : grp.kind === "skill_turn"
                        ? "bg-indigo-50/80 border-indigo-200 text-indigo-950"
                        : "bg-amber-50/70 border-amber-200 text-amber-950";
                    return (
                      <div
                        key={grp.id}
                        className={`rounded-xl border overflow-hidden ${
                          isGroupSelected ? "ring-2 ring-indigo-400/60" : "border-slate-200"
                        }`}
                      >
                        {/* Top-Level Turn Header (clickable pre-turn state check) */}
                        <button
                          type="button"
                          data-step-idx={grp.headerStepIdx}
                          onClick={() => jumpToStep(grp.headerStepIdx)}
                          className={`w-full text-left px-3 py-2 border-b flex items-center justify-between gap-2 text-xs font-bold transition ${headerStyle} ${
                            isHeaderSelected ? "ring-inset ring-2 ring-indigo-500" : "hover:brightness-95"
                          }`}
                        >
                          <span className="truncate">
                            <span className="font-mono text-[11px] opacity-80 mr-1.5">
                              {grp.turn}턴 · {grp.elapsedSec}s
                            </span>
                            {grp.title}
                          </span>
                          {grp.actorSide && (
                            <span
                              className={`shrink-0 text-[11px] font-bold ${
                                grp.actorSide === "ally" ? "text-amber-700" : "text-sky-700"
                              }`}
                            >
                              {grp.actorSide === "ally" ? "아군" : "적군"}
                            </span>
                          )}
                        </button>

                        {/* Sub-Steps (Single Battle Queue in exact execution order) */}
                        <div className="bg-white pl-4 pr-2.5 py-2 space-y-1">
                          {grp.items.map((log) => {
                            const isSel = log.stepIdx === currentLog.stepIdx;
                            const srcBadge =
                              log.queueSource === "interrupt"
                                ? { label: "Interrupt", cls: "bg-rose-50 text-rose-700 border-rose-200" }
                                : log.queueSource === "enqueue"
                                ? { label: "Enqueue", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
                                : { label: "Pre", cls: "bg-slate-50 text-slate-600 border-slate-200" };
                            const subBadge =
                              log.kind === "survival"
                                ? "bg-amber-100 text-amber-800"
                                : log.kind === "death"
                                ? "bg-rose-100 text-rose-800"
                                : log.kind === "expire_proc"
                                ? "bg-fuchsia-100 text-fuchsia-800"
                                : log.kind === "turn_tick"
                                ? "bg-emerald-100 text-emerald-800"
                                : log.kind === "reserve_cancel"
                                ? "bg-purple-100 text-purple-800"
                                : log.kind === "declare"
                                ? "bg-sky-100 text-sky-800"
                                : log.kind === "pre_passive" || log.kind === "passive_proc"
                                ? "bg-teal-100 text-teal-800"
                                : log.kind === "dot" || log.kind === "hot"
                                ? "bg-orange-100 text-orange-800"
                                : log.kind === "cc_skip"
                                ? "bg-rose-50 text-rose-700"
                                : log.kind === "skill" || log.kind === "basic"
                                ? "bg-indigo-100 text-indigo-800"
                                : log.kind === "chain"
                                ? "bg-violet-100 text-violet-800"
                                : log.kind === "counter"
                                ? "bg-cyan-100 text-cyan-800"
                                : "bg-slate-100 text-slate-700";
                            const kindLabel =
                              log.kind === "skill"
                                ? "스킬"
                                : log.kind === "basic"
                                ? "평타"
                                : log.kind === "declare"
                                ? "선언"
                                : log.kind === "pre_passive"
                                ? "선행패시브"
                                : log.kind === "dot"
                                ? log.title.includes("폭발")
                                  ? "폭발"
                                  : "도트"
                                : log.kind === "hot"
                                ? "회복"
                                : log.kind === "survival"
                                ? "생존기"
                                : log.kind === "death"
                                ? "사망"
                                : log.kind === "expire_proc"
                                ? "만료발동"
                                : log.kind === "cc_skip"
                                ? "행동불가"
                                : log.kind === "chain"
                                ? "연속 발동"
                                : log.kind === "counter"
                                ? (log.extraKind ?? "반격")
                                : log.kind === "passive_proc"
                                ? "패시브"
                                : log.kind === "turn_tick"
                                ? "턴 종료"
                                : log.kind === "reserve_cancel"
                                ? "예약해제"
                                : "진행";
                            return (
                              <button
                                key={log.stepIdx}
                                type="button"
                                data-step-idx={log.stepIdx}
                                onClick={() => jumpToStep(log.stepIdx)}
                                style={log.depth ? { marginLeft: `${log.depth * 16}px` } : undefined}
                                className={`w-full text-left pl-4 pr-3 py-2 rounded-lg border-l-2 transition ${
                                  isSel
                                    ? "bg-indigo-50/90 border-l-indigo-500 ring-1 ring-indigo-200"
                                    : "border-l-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-slate-900">
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-bold mr-1.5 ${srcBadge.cls}`}
                                    >
                                      {srcBadge.label}
                                    </span>
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold mr-1.5 ${subBadge}`}
                                    >
                                      {kindLabel}
                                    </span>
                                    {log.title}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">
                                  {log.detail}
                                </div>
                                {(() => {
                                  // 피해 줄의 타격마다 판정되는 부가 효과(수정 결정 확률·폭발, 권능 등)는 effectNotes 에만 있어 안 보였음 → 한 줄 요약
                                  if (!log.breakdowns?.length || !log.effectNotes?.length) return null;
                                  const extra = log.effectNotes.filter((n) => !log.detail.includes(n.text));
                                  if (!extra.length) return null;
                                  const resisted = extra.filter((n) => /저항됨/.test(n.text)).length;
                                  const shown = extra
                                    .filter((n) => !/저항됨/.test(n.text))
                                    .map((n) => n.text.replace(/\s*\(확률 [^)]*\)/, ""));
                                  return (
                                    <div className="text-[10px] text-violet-700 mt-0.5 line-clamp-2">
                                      부가: {[...shown, ...(resisted ? [`저항 ${resisted}회`] : [])].join(" · ")}
                                    </div>
                                  );
                                })()}
                                {enqueueAddedAt.get(log.stepIdx) && (
                                  <div className="text-[10px] text-emerald-700 mt-0.5">
                                    ＋ 적재 등록: {enqueueAddedAt.get(log.stepIdx)!.join(" · ")}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Current Turn & Single-Queue MECE Status Card (below log window) */}
                {(() => {
                  const activeGrp = turnHierarchy.find(
                    (g) =>
                      g.headerStepIdx === currentLog.stepIdx ||
                      g.items.some((x) => x.stepIdx === currentLog.stepIdx)
                  );
                  const isInitOrEnd = currentLog.kind === "init" || currentLog.kind === "end";
                  const activeSub =
                    currentLog.kind === "turn_start"
                      ? "turn_start"
                      : currentLog.kind === "hot"
                      ? "hot"
                      : currentLog.kind === "dot"
                      ? "dot"
                      : currentLog.kind === "declare"
                      ? "declare"
                      : currentLog.kind === "pre_passive"
                      ? "pre_passive"
                      : currentLog.kind === "skill" || currentLog.kind === "basic"
                      ? "action"
                      : currentLog.kind === "cc_skip"
                      ? "cc_skip"
                      : currentLog.kind === "turn_tick"
                      ? "turn_tick"
                      : currentLog.kind === "survival"
                      ? "survival"
                      : currentLog.kind === "death"
                      ? "death"
                      : currentLog.kind === "expire_proc"
                      ? "expire_proc"
                      : currentLog.kind === "chain"
                      ? "chain"
                      : currentLog.kind === "counter"
                      ? "counter"
                      : currentLog.kind === "passive_proc"
                      ? "passive_proc"
                      : currentLog.kind === "reserve_cancel"
                      ? "reserve_cancel"
                      : "";

                  const queueRows = [
                    {
                      id: "stage0" as const,
                      title: "1. 사전 큐 (Stage 0)",
                      subs: [
                        { id: "turn_start", label: "[턴 시작]" },
                        { id: "hot", label: "회복 효과" },
                        { id: "dot", label: "지속 피해" },
                        { id: "declare", label: "[행동] 선언" },
                        { id: "pre_passive", label: "시전 전 패시브" },
                        { id: "action", label: "스킬·평타 시전" },
                        { id: "cc_skip", label: "행동불가 스킵" },
                        { id: "turn_tick", label: "[턴 종료] 1턴 감소" },
                      ],
                    },
                    {
                      id: "dynamic" as const,
                      title: "2. 동적 큐 (끼어들기 · Enqueue)",
                      subs: [
                        { id: "survival", label: "생존기 발동" },
                        { id: "death", label: "사망 처리" },
                        { id: "expire_proc", label: "만료·지연 발동" },
                        { id: "chain", label: "연속 발동·추가타" },
                        { id: "counter", label: "반격·엄호·협공" },
                        { id: "passive_proc", label: "패시브 반응" },
                        { id: "reserve_cancel", label: "예약·상태 정리" },
                      ],
                    },
                  ];

                  return (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-900">
                          현재 진행: {currentLog.turn}턴 ·{" "}
                          {activeGrp?.kind === "skill_turn"
                            ? "스킬 차례"
                            : activeGrp?.kind === "basic_turn"
                            ? "기본 공격 차례"
                            : activeGrp?.kind === "init"
                            ? "전투 개시 (0턴)"
                            : "전투 종료"}
                          {currentLog.actorName ? ` (${currentLog.actorName})` : ""}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {currentLog.elapsedSec}s · {currentLog.title}
                        </span>
                      </div>

                      {isInitOrEnd && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-bold text-center">
                          {currentLog.kind === "init"
                            ? "전투 개시 (진형 · 펫 턴제/상시 · 영웅 상시/시작 턴제)"
                            : "전투 종료 (승패 판정 완료)"}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        {queueRows.map((pc) => {
                          const isRowActive = !isInitOrEnd && pc.subs.some((s) => s.id === activeSub);
                          return (
                            <div
                              key={pc.id}
                              className={`rounded-lg border px-2.5 py-2 flex flex-col sm:flex-row sm:items-center gap-2 transition ${
                                isRowActive
                                  ? "bg-indigo-50/85 border-indigo-400 ring-1 ring-indigo-300"
                                  : "bg-white border-slate-200 opacity-80"
                              }`}
                            >
                              <div
                                className={`shrink-0 w-44 text-[11px] font-extrabold ${
                                  isRowActive ? "text-indigo-900" : "text-slate-600"
                                }`}
                              >
                                {pc.title}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {pc.subs.map((sub) => {
                                  const isSubActive = !isInitOrEnd && activeSub === sub.id;
                                  return (
                                    <span
                                      key={sub.id}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                                        isSubActive
                                          ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                          : isRowActive
                                          ? "bg-white text-indigo-700 border-indigo-200"
                                          : "bg-slate-50 text-slate-400 border-slate-200"
                                      }`}
                                    >
                                      {sub.label}
                                    </span>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Current Turn Queue Op-Block Visualizer */}
                      {currentLog.queueTrace && (
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-extrabold text-slate-800">
                              현재 턴 큐 상태 (Op 블록)
                            </span>
                            {currentLog.queueTrace.currentOp ? (
                              <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                                <span className="text-[10px] font-bold opacity-75">
                                  처리 중 [{currentLog.queueTrace.currentOp.source === "interrupt" ? "Interrupt" : currentLog.queueTrace.currentOp.source === "enqueue" ? "Enqueue" : "Pre"}]:
                                </span>
                                {currentLog.queueTrace.currentOp.label}
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                턴 진입 · 사전 적재 완료
                              </span>
                            )}
                          </div>

                          {currentLog.queueTrace.remainingOps.length === 0 ? (
                            <div className="text-[10px] font-medium text-slate-400">
                              대기 중인 op 없음 (턴 종료)
                            </div>
                          ) : (
                            <QueueLanes
                              ops={currentLog.queueTrace.remainingOps}
                              heroNames={(currentLog.snapshot ?? []).map((u) => u.name)}
                              added={[
                                ...(currentLog.queueTrace.addedInterrupts ?? []),
                                ...(currentLog.queueTrace.addedEnqueues ?? []),
                              ]}
                              turnTitle={activeGrp?.title}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}
                    </div>
                    )}

              {/* Tab 2: Live Unit State Snapshot Board + Damage Formula Breakdown */}
              {sidePaneTab === "state" && (
                <div className="space-y-4">
                <details className="rounded-xl border border-slate-200 bg-white px-3 py-1.5">
                  <summary className="cursor-pointer text-xs font-bold text-slate-600">
                    버프·디버프 아이콘 뜻 (해제불가·해제가능 × 턴제 / 스택형(피격·타격 횟수) / 상시)
                  </summary>
                  <div className="pt-2 pb-1">
                    <BuffBadgeLegend />
                  </div>
                </details>
                <div className="grid grid-cols-2 gap-3">
                  {(["ally", "enemy"] as const).map((side) => {
                    const sideSnaps: UnitMiniSnapshot[] = currentLog.snapshot.filter(
                      (u) => u.side === side
                    );
                    return (
                      <div
                        key={side}
                        className={`rounded-2xl p-3.5 border space-y-2.5 ${
                          side === "ally"
                            ? "bg-amber-50/50 border-amber-200"
                            : "bg-sky-50/50 border-sky-200"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold ${
                              side === "ally" ? "text-amber-800" : "text-sky-800"
                            }`}
                          >
                            {side === "ally" ? "아군 전장 상태" : "적군 전장 상태"}
                          </span>
                          <span className="text-xs text-slate-500">
                            생존 {sideSnaps.filter((u) => u.alive).length}/{sideSnaps.length}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {sideSnaps.map((u) => {
                            const hpPct = Math.max(0, Math.min(100, (u.hp / Math.max(1, u.maxHp)) * 100));
                            const shPct = Math.max(
                              0,
                              Math.min(100, (u.shield / Math.max(1, u.maxHp)) * 100)
                            );
                            return (
                              <div
                                key={u.unitId}
                                className={`p-2.5 rounded-xl border bg-white ${
                                  u.alive ? "border-slate-200" : "border-slate-200 opacity-50 grayscale"
                                }`}
                              >
                                {/* 사진은 이름 왼쪽, 아래 칸(HP·버프)은 카드 가로폭 전체 (사용자 2026-12-08) */}
                                <div>
                                  <div className="min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="flex items-center gap-1.5 min-w-0">
                                        {u.imagePath && (
                                          <UnitPortraitImg imagePath={u.imagePath} alt={u.name} className="w-8 h-8 rounded-lg object-cover border border-slate-200 shrink-0" />
                                        )}
                                        <span className="text-xs font-bold text-slate-900 truncate">
                                          {u.name} ({u.row === "front" ? "전" : "후"})
                                        </span>
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <span className="text-xs font-mono font-semibold text-slate-700 whitespace-nowrap">
                                          {u.alive
                                            ? `${u.hp.toLocaleString()}/${u.maxHp.toLocaleString()} (${hpPct.toFixed(1)}%)`
                                            : "사망 (0%)"}
                                        </span>
                                        {u.liveStats && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedStatUnits((prev) => ({
                                                ...prev,
                                                [u.unitId]: !prev[u.unitId],
                                              }))
                                            }
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition ${
                                              expandedStatUnits[u.unitId]
                                                ? "bg-slate-800 text-white border-slate-800"
                                                : "bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100"
                                            }`}
                                          >
                                            능력치
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* 1. HP Bar */}
                                    <div className="relative h-2.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                                      <div
                                        style={{ width: `${hpPct}%` }}
                                        className={`h-full transition-all ${
                                          side === "ally" ? "bg-emerald-500" : "bg-rose-500"
                                        }`}
                                      />
                                    </div>

                                    {/* 2. Shield Line (under HP) */}
                                    <div className="mt-1 space-y-0.5">
                                      <div className="flex items-center justify-between text-[11px] font-mono">
                                        <span className="font-semibold text-amber-800">보호막</span>
                                        <span className="text-amber-700">
                                          {u.shield.toLocaleString()} / {u.shieldMax.toLocaleString()}
                                        </span>
                                      </div>
                                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                          style={{
                                            width: `${
                                              u.shieldMax > 0
                                                ? Math.min(100, (u.shield / u.shieldMax) * 100)
                                                : 0
                                            }%`,
                                          }}
                                          className="h-full bg-amber-400 transition-all"
                                        />
                                      </div>
                                    </div>

                                    {/* 3. Awakening Gauge Line (under Shield, outside buffs) */}
                                    <div className="mt-1 space-y-0.5">
                                      <div className="flex items-center justify-between text-[11px] font-mono">
                                        <span className="font-semibold text-purple-800">각성 게이지</span>
                                        <span className="text-purple-700">
                                          {u.awakeningGauge} / {u.awakeningMax}
                                        </span>
                                      </div>
                                      <div className="h-1.5 bg-purple-100 rounded-full overflow-hidden">
                                        <div
                                          style={{
                                            width: `${Math.min(
                                              100,
                                              (u.awakeningGauge / Math.max(1, u.awakeningMax)) * 100
                                            )}%`,
                                          }}
                                          className="h-full bg-purple-500 transition-all"
                                        />
                                      </div>
                                    </div>

                                    {/* 4. Skill Cooldowns Line (with Skill Icons + Awakening Ready) */}
                                    {u.cooldowns && u.cooldowns.length > 0 && (
                                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                        {u.cooldowns.map((cd, ci) => {
                                          const isAwk = Boolean(cd.isAwakening);
                                          const isReady = isAwk
                                            ? Boolean(cd.awakeningReady) && !cd.awakeningUsed
                                            : cd.remainingSec <= 0;
                                          const isUsedAwk = isAwk && Boolean(cd.awakeningUsed);
                                          const slotLabel =
                                            cd.slot === "awakening"
                                              ? "궁"
                                              : cd.slot === "skill2"
                                              ? "2스"
                                              : "1스";
                                          return (
                                            <div
                                              key={`${cd.skillName}_${ci}`}
                                              title={`${cd.skillName}${
                                                isAwk
                                                  ? isUsedAwk
                                                    ? " (사용 완료)"
                                                    : isReady
                                                    ? " (각성기 준비)"
                                                    : ` (${u.awakeningGauge}/${u.awakeningMax})`
                                                  : isReady
                                                  ? " (준비)"
                                                  : ` (${cd.remainingSec}초)`
                                              }`}
                                              className={`flex items-center gap-1 pr-1.5 rounded-md border text-[10px] font-mono font-semibold overflow-hidden ${
                                                isUsedAwk
                                                  ? "bg-slate-100 text-slate-400 border-slate-200 opacity-60"
                                                  : isAwk && isReady
                                                  ? "bg-purple-600 text-white border-purple-700 shadow-sm"
                                                  : isAwk
                                                  ? "bg-purple-50 text-purple-700 border-purple-200"
                                                  : isReady
                                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                  : "bg-slate-100 text-slate-700 border-slate-300"
                                              }`}
                                            >
                                              <div className="relative w-7 h-7 shrink-0 bg-slate-800 flex items-center justify-center">
                                                {cd.iconPath ? (
                                                  <img
                                                    src={cd.iconPath}
                                                    alt={cd.skillName}
                                                    className={`w-full h-full object-cover ${
                                                      (!isAwk && !isReady) || isUsedAwk ? "opacity-45 grayscale" : ""
                                                    }`}
                                                  />
                                                ) : (
                                                  <span className="text-[9px] font-bold text-slate-100">
                                                    {slotLabel}
                                                  </span>
                                                )}
                                                {!isAwk && !isReady && (
                                                  <span className="absolute inset-0 flex items-center justify-center bg-slate-900/55 text-[9px] font-bold text-white">
                                                    {cd.remainingSec}
                                                  </span>
                                                )}
                                              </div>
                                              <span className="max-w-[78px] truncate">
                                                {isAwk
                                                  ? isUsedAwk
                                                    ? "궁 완료"
                                                    : isReady
                                                    ? "궁 준비"
                                                    : `${u.awakeningGauge}/${u.awakeningMax}`
                                                  : isReady
                                                  ? "준비"
                                                  : `${cd.remainingSec}s`}
                                              </span>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {/* Live In-Game Stats Panel (toggle per turn) */}
                                    {expandedStatUnits[u.unitId] && u.liveStats && (
                                      <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono">
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">공격력</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.atk.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">방어력</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.def.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">속공</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.speed}</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">치확/치피</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.critRate}%/{u.liveStats.critDamage}%</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">약확/막기</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.weakRate}%/{u.liveStats.blockRate}%</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">적중/저항</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.effectHit}%/{u.liveStats.effectResist}%</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">받피감/피증</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.damageReduction}%/{u.liveStats.damageAmp}%</span>
                                        </div>
                                        <div className="flex justify-between">
                                          <span className="text-slate-500">탄성/방무</span>
                                          <span className="font-bold text-slate-800">{u.liveStats.resilience}%/{u.liveStats.defIgnorePct}%</span>
                                        </div>
                                      </div>
                                    )}

                                    {/* Badges: 해제가능(위) / 해제불가(스택형·턴제·상시) / 전장 (사용자 2026-12-08). 아이콘 = BuffBadge, 분류 lib/simulator/buffClass.ts */}
                                    {(() => {
                                      const bb = unitBuffBadges(u, currentLog.snapshot);
                                      const sp = splitByDispel([...bb.lasting, ...bb.timed]);
                                      const stock = (txt: string, cls: string, k: string) => (
                                        <span key={k} className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${cls}`}>{txt}</span>
                                      );
                                      const stackExtra = [
                                        u.authorityAvailable ? stock("권능 1회", "bg-amber-100 text-amber-800", "auth") : null,
                                        u.reviveAvailable ? stock("부활 1회", "bg-emerald-100 text-emerald-800", "rev") : null,
                                        u.indomitableHits > 0 ? stock(`불굴 ${u.indomitableHits}회`, "bg-orange-100 text-orange-800", "ind") : null,
                                      ].filter(Boolean);
                                      const turnExtra = u.immortalityTurns > 0 ? [stock(`불사 ${u.immortalityTurns}T`, "bg-amber-100 text-amber-800", "imm")] : [];
                                      const subRow = (label: string, items: BuffBadgeView[], extra: React.ReactNode[]) => (
                                        <div className="grid grid-cols-[40px_1fr] items-start gap-1">
                                          <span className="text-[10px] font-bold text-slate-500 pt-0.5">{label}</span>
                                          {items.length + extra.length === 0 ? (
                                            <span className="text-[10px] text-slate-300 pt-0.5">없음</span>
                                          ) : (
                                            <div className="flex flex-wrap items-center gap-1">
                                              {extra}
                                              {items.map((x, xi) => (
                                                <BuffBadge key={`${label}_${x.name}_${xi}`} b={x} />
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      );
                                      return (
                                    <div className="space-y-1.5 mt-2">
                                      {/* 칸 1: 해제가능 (턴제는 오래된 순 → 최신 순) */}
                                      <div className="rounded-lg border border-sky-200 bg-white p-1.5 space-y-1">
                                        <div className="text-[10px] font-bold text-sky-700">해제가능</div>
                                        {sp.dispellable.length === 0 ? (
                                          <div className="text-[10px] text-slate-300">없음</div>
                                        ) : (
                                          <div className="flex flex-wrap items-center gap-1">
                                            {sp.dispellable.map((x, xi) => (
                                              <BuffBadge key={`disp_${x.name}_${xi}`} b={x} />
                                            ))}
                                          </div>
                                        )}
                                      </div>

                                      {/* 칸 2: 해제불가 = 스택형 · 턴제 · 상시 */}
                                      <div className="rounded-lg border border-slate-300 bg-slate-50 p-1.5 space-y-1">
                                        <div className="text-[10px] font-bold text-slate-700">해제불가</div>
                                        {subRow("스택형", sp.lockedStack, stackExtra)}
                                        {subRow("턴제", sp.lockedTurn, turnExtra)}
                                        {subRow("상시", sp.lockedPerm, [])}
                                      </div>

                                      {/* 칸 3: 전장 (진형 / 펫) */}
                                      <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-1.5 space-y-1">
                                        <div className="text-[10px] font-bold text-indigo-700">전장 (진형 · 펫)</div>
                                        {(u.fieldBadges || []).length === 0 ? (
                                          <div className="text-[11px] text-indigo-400">전장 버프 없음</div>
                                        ) : (
                                          <div className="flex flex-wrap items-center gap-1">
                                            {(u.fieldBadges || []).map((fb, fi) =>
                                              /응원$|약화$/.test(fb.label) ? (
                                                <PetBadge key={`field_${fb.label}_${fi}`} label={fb.label} valueText={fb.valueText} kind={fb.kind} />
                                              ) : (
                                                <span
                                                  key={`field_${fb.label}_${fi}`}
                                                  className={`px-1.5 py-0.5 rounded text-[11px] font-semibold border ${
                                                    fb.kind === "buff"
                                                      ? "bg-white text-indigo-800 border-indigo-200"
                                                      : "bg-rose-50 text-rose-800 border-rose-200"
                                                  }`}
                                                >
                                                  {buffBadgeText(fb.label, fb.valueText, false)}
                                                </span>
                                              ),
                                            )}
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                      );
                                    })()}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Selected Step Effect Processing Notes (우위, 버프해제, 디버프, 생명력 전환 등) */}
                {currentLog.effectNotes && currentLog.effectNotes.length > 0 && (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2">
                    <div className="text-xs font-bold text-indigo-900">
                      발동 효과 · 상태 처리 상세 — {currentLog.title}
                    </div>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {currentLog.effectNotes.map((en, idx) => {
                        const tagColor =
                          en.kind === "superiority"
                            ? "bg-purple-100 text-purple-900 border-purple-300"
                            : en.kind === "survival"
                            ? "bg-amber-100 text-amber-900 border-amber-300"
                            : en.kind === "dispel"
                            ? "bg-sky-100 text-sky-900 border-sky-300"
                            : en.kind === "blocked"
                            ? "bg-slate-200 text-slate-700 border-slate-300"
                            : en.kind === "buff"
                            ? "bg-blue-100 text-blue-900 border-blue-200"
                            : "bg-rose-100 text-rose-900 border-rose-200";
                        const tagLabel =
                          en.kind === "superiority"
                            ? "우위"
                            : en.kind === "survival"
                            ? "생존·전환"
                            : en.kind === "dispel"
                            ? "해제"
                            : en.kind === "blocked"
                            ? "무효·저항"
                            : en.kind === "buff"
                            ? "버프"
                            : en.kind === "cd"
                            ? "쿨타임"
                            : "디버프";
                        return (
                          <div
                            key={idx}
                            className="flex items-start gap-2 p-2 rounded-xl bg-white border border-slate-200 text-xs"
                          >
                            <span
                              className={`shrink-0 px-1.5 py-0.5 rounded border text-[11px] font-bold ${tagColor}`}
                            >
                              {tagLabel}
                            </span>
                            <span className="text-slate-800 leading-relaxed">{en.text}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Step Damage Formula Inspector */}
                {currentLog.breakdowns && currentLog.breakdowns.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                        타격 공식 상세 내역 — {currentLog.title}
                      </span>
                      <span className="text-xs text-slate-500">
                        총 {currentLog.breakdowns.length}타
                      </span>
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                      {currentLog.breakdowns.map((bd, i) => (
                        <div
                          key={i}
                          className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold text-slate-900">
                              #{i + 1} {bd.attackerName} → {bd.defenderName}
                            </span>{" "}
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[11px]">
                              {bd.hitTag}
                            </span>
                            {bd.isPenetrate && (
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-bold text-[11px]">
                                관통
                              </span>
                            )}
                            {bd.survivalTriggered && (
                              <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[11px]">
                                {bd.survivalTriggered}
                              </span>
                            )}
                            <div className="text-[11px] text-slate-500 mt-1 font-mono leading-relaxed">
                              ATK {bd.atk.toLocaleString()} × 계수 {Math.round(bd.atkCoeff * 100)}%
                              {bd.hpCoeff > 0 ? ` (+HP ${Math.round(bd.hpCoeff * 100)}%)` : ""} · DEF{" "}
                              {bd.def.toLocaleString()} (방무 {bd.defIgnorePct}% → 방어계수 ×{bd.defMult ?? "-"})
                              <br />
                              치확×{bd.hitTag.includes("CRIT") ? (bd.cbMult ?? 1) : 1}
                              {bd.hitTag.includes("CRIT") && bd.critDamage !== undefined
                                ? `(치피${bd.critDamage}%-탄성${bd.resilience ?? 0}%)`
                                : ""}
                              {" "}· 약공×{bd.weakMult ?? 1} · 빗나감×{bd.missMult ?? 1} · 막기×
                              {bd.blockMult ?? 1} · 피증×{bd.dmgUpMult} · 취약×{bd.vulnMult} · 증폭×
                              {bd.ampMult} · 받피감×{bd.drMult}
                              {(bd.condMult ?? 1) !== 1 ? ` · 조건×${bd.condMult}` : ""}
                              {" "}→ <span className="font-bold text-slate-700">총계수 ×{bd.totalMult ?? bd.hitMult ?? "-"}</span>{" "}
                              (산출 {bd.rawDamage.toLocaleString()})
                            </div>
                          </div>

                          <div className="text-right font-mono">
                            <div className="font-bold text-rose-700">
                              받은 피해 {(bd.receivedDamage ?? bd.finalHpLoss + bd.shieldAbsorbed).toLocaleString()}
                            </div>
                            {(bd.receivedDamage ?? 0) > bd.finalHpLoss + bd.shieldAbsorbed && (
                              <div className="text-[11px] text-slate-500">
                                실제 HP 감소 {bd.finalHpLoss.toLocaleString()} (초과 {(bd.receivedDamage - bd.finalHpLoss - bd.shieldAbsorbed).toLocaleString()})
                              </div>
                            )}
                            {(bd.shieldAbsorbed > 0 || bd.linkSharedDamage) && (
                              <div className="text-[11px] text-slate-500">
                                {bd.shieldAbsorbed > 0 ? `보호막 ${bd.shieldAbsorbed} ` : ""}
                                {bd.linkSharedDamage ? `링크분산 ${bd.linkSharedDamage}` : ""}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                    </div>
              )}
                    </div>
                  </div>
                )}
              </div>
              </EffectGlossaryContext.Provider>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: 덱 편성 (Top: Formation Boards -> Middle: Hero/Pet Portrait Pickers -> Bottom: Saved Decks & Debug Presets) */}
      {workspaceTab === "deck" && (
        <>
          {/* 1. Side-by-Side In-Game Formation Boards + Quick Reserve Swap */}
      {/* 2. Side-by-Side In-Game Formation Boards + Quick Reserve Swap */}
      {/* 인게임 연습 전투 편성 화면 재현: 남색 배경(Tex_BGA01)·흐린 원 무늬·가운데 VS + 파랑/빨강 빛 (사용자 2026-12-09) */}
      {/* 편성 판 + 아래 영웅·펫 선택 줄 = 배경이 이어진 판 하나 (사용자 2026-12-09 19:15Z) */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[#3a4160]"
        style={{
          background: drawnDecor
            ? DRAWN_STAGE_BG
            : 'radial-gradient(ellipse at 50% 45%, rgba(70,82,120,.3) 0%, rgba(20,24,40,0) 60%), linear-gradient(180deg,rgba(8,10,18,.6) 0%,rgba(8,10,18,.68) 100%), url("/sim-ui/Tex_BGA01.png") center / cover no-repeat, linear-gradient(180deg,#1f2438 0%,#141826 100%)',
        }}
      >
      <div className="relative grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_120px_minmax(0,1fr)] gap-3 xl:gap-0 items-stretch p-2">
        {drawnDecor ? (
          <DrawnCompass className="pointer-events-none absolute left-[-6%] top-1/2 -translate-y-1/2 w-[46%] max-w-[620px] opacity-[0.06] mix-blend-screen" />
        ) : (
          <img
            src="/sim-ui/Tex_Circle_ArenaLoading01.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-[-6%] top-1/2 -translate-y-1/2 w-[46%] max-w-[620px] opacity-[0.06] mix-blend-screen"
          />
        )}
        {drawnDecor ? (
          <DrawnCompass className="pointer-events-none absolute right-[-6%] top-1/2 -translate-y-1/2 w-[46%] max-w-[620px] opacity-[0.06] mix-blend-screen" />
        ) : (
          <img
            src="/sim-ui/Tex_Circle_ArenaLoading01.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute right-[-6%] top-1/2 -translate-y-1/2 w-[46%] max-w-[620px] opacity-[0.06] mix-blend-screen"
          />
        )}
        {(["ally", "VS", "enemy"] as const).map((sideOrVs) => {
          if (sideOrVs === "VS") {
            return (
              <div key="vs" className="hidden xl:block relative pointer-events-none">
                {/* VS 뒤 파랑(왼쪽)·빨강(오른쪽) 빛 = Atl_Arena_HUD_01_Sprite_3/_4, VS = Atl_Arena_Result_01_Sprite_4 */}
                {drawnDecor ? (
                  <>
                    <DrawnVsBeam side="left" className="absolute right-1/2 top-1/2 -translate-y-1/2 w-[230px] h-[64px] opacity-95 mix-blend-screen" />
                    <DrawnVsBeam side="right" className="absolute left-1/2 top-1/2 -translate-y-1/2 w-[230px] h-[64px] opacity-95 mix-blend-screen" />
                    <DrawnVS className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[104px] max-w-none drop-shadow-[0_0_18px_rgba(255,214,120,.55)]" />
                  </>
                ) : (
                  <>
                <img
                  src="/sim-ui/Atl_Arena_HUD_01_Sprite_3.png"
                  alt=""
                  className="absolute right-1/2 top-1/2 -translate-y-1/2 w-[230px] h-[64px] opacity-95 mix-blend-screen"
                />
                <img
                  src="/sim-ui/Atl_Arena_HUD_01_Sprite_4.png"
                  alt=""
                  className="absolute left-1/2 top-1/2 -translate-y-1/2 w-[230px] h-[64px] opacity-95 mix-blend-screen"
                />
                <img
                  src="/sim-ui/Atl_Arena_Result_01_Sprite_4.png"
                  alt="VS"
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[104px] max-w-none drop-shadow-[0_0_18px_rgba(255,214,120,.55)]"
                />
                  </>
                )}
              </div>
            );
          }
          const side = sideOrVs;
          if (modePreset === "pve_siege" && side === "enemy") {
            return (
              <div key="enemy-pve-siege" className="relative z-[1] p-3 gap-3 flex flex-col rounded-xl">
                {/* '공성전 적군 (고정·편집 불가)' pill·요일 글씨는 뺌 (사용자 2026-12-10) */}
                {/* 편성 화면 안에서 위·아래 가운데 (사용자 2026-12-10) */}
                {/* 공성전 적군 판은 통째로 조금 키움(비율 유지) — 아군 편성 판과 높이 맞춤 (사용자 2026-12-10) */}
                <div className="flex-1 flex flex-col justify-center" data-siege-enemy="" style={{ zoom: SIEGE_ENEMY_ZOOM }}>
                  <PveEnemyFormationCard
                    day={siegeDay}
                    onChangeDay={setSiegeDay}
                    selectedRound={siegePreviewRound}
                    onSelectRound={setSiegePreviewRound}
                    heroes={heroes}
                    effectGlossary={simCatalog?.effects ?? []}
                  />
                </div>
              </div>
            );
          }
          const team = side === "ally" ? allyTeam : enemyTeam;
          const isSideActive = activeSide === side;
          const compiledSide =
            side === "ally" ? compiledPair?.compiledAlly : compiledPair?.compiledEnemy;
          const maxS = side === "ally" ? allyMaxSize : enemyMaxSize;

          // Collect available reserve heroes & pets on this team
          // (예비 영웅·펫 칸은 편성 판 아래 "대체 영웅 / 펫" 칸으로 옮김)

          return (
            <div
              key={side}
              className="relative z-[1] p-3 gap-3 flex flex-col rounded-xl transition"
            >
              {/* 위 '아군 (공격)·N/M명' pill·'장비·세부 편집' 글자 버튼은 뺌 → 편집은 편성 판 안쪽 아래 아이콘 (사용자 2026-12-10) */}
              {/* 아군 카드는 오른쪽(가운데 쪽), 적군 카드는 왼쪽(가운데 쪽)에 두고 적군은 좌우 대칭 → 마주보기 (사용자 2026-12-09) */}
              <div
                className={`flex-1 flex flex-col gap-4 items-center ${
                  side === "ally" ? "md:flex-row-reverse" : "md:flex-row"
                }`}
              >
                {/* 편성 판 + 바로 아래 예약 스킬 순서 (사용자 2026-12-10).
                    공성전: 적군 3라운드 판과 높이가 비슷하도록 통째로 조금 줄임(비율 유지, zoom 이라 남는 공간 없음) */}
                <div
                  className="shrink-0 flex flex-col items-center gap-3"
                  data-siege-ally-col={modePreset === "pve_siege" && side === "ally" ? "" : undefined}
                  style={modePreset === "pve_siege" && side === "ally" ? { zoom: SIEGE_ALLY_ZOOM } : undefined}
                >
                <div className="shrink-0 relative z-20" data-keep-selection>
                  <InGameTeamCard
                    ingameHeroBg
                    ingameFrame
                    mirrored={side === "enemy"}
                    team={team}
                    maxHeroes={maxS}
                    teamSize={maxS <= 3 ? 3 : 5}
                    heroes={heroes}
                    gearSets={gearSets}
                    pets={pets}
                    isActive={isSideActive}
                    selectedSlotIdx={isSideActive ? selectedSlotIdx : null}
                    isPetSelected={isSideActive && isPetSelected}
                    accent={side === "ally" ? "attack" : "defense"}
                    onSelectTeam={() => setActiveSide(side)}
                    onSelectSlot={(idx) => {
                      setActiveSide(side);
                      setIsPetSelected(false);
                      setSelectedSlotIdx(idx);
                    }}
                    onRemoveSlot={(idx) => {
                      updateSideTeam(side, (t) => ({
                        ...t,
                        slots: t.slots.map((s, i) => (i === idx ? { ...s, heroId: "" } : s)),
                      }));
                    }}
                    onMoveOrSwapSlot={(from, to) => handleMoveOrSwapSlot(side, from, to)}
                    onDropHero={(idx, heroId) => assignHeroToSlot(side, idx, heroId)}
                    onDropPet={(petName) => {
                      setActiveSide(side);
                      updateSideTeam(side, (t) => ({ ...t, petName }));
                    }}
                    onSelectPetSlot={() => {
                      // 펫도 영웅처럼: 첫 클릭 = 선택, 선택된 펫을 한 번 더 누르면 편성 해제 (사용자 2026-12-09 18:46Z)
                      if (isSideActive && isPetSelected && team.petName) {
                        updateSideTeam(side, (t) => ({ ...t, petName: "" }));
                        setIsPetSelected(false);
                        return;
                      }
                      setActiveSide(side);
                      setIsPetSelected(true);
                    }}
                    onOpenHeroInfo={(idx) => setInfoTarget({ side, slotIdx: idx })}
                    onOpenPetModal={() => setPetModalSide(side)}
                    onOpenFormationModal={() => setFormationModalSide(side)}
                    onOpenSkillReserveModal={() => setSkillModalSide(side)}
                    onOpenGearEdit={() => {
                      setActiveSide(side);
                      setWorkspaceTab("gear");
                    }}
                    // 편성 판 아래 '프리셋 추가' (덱 프리셋 머리줄 '+추가'를 옮김, 사용자 2026-12-10)
                    onAddPreset={() => {
                      if (presetAddOpen && activeSide === side) {
                        setPresetAddOpen(false);
                        return;
                      }
                      setActiveSide(side);
                      openPresetAdd(side);
                    }}
                    addPresetDisabled={getHeroCount(team) === 0}
                    // 불러온 개인 프리셋이 있으면 '저장'(그 프리셋에) + '다른 프리셋에 저장'(= 프리셋 추가 창) (사용자 2026-12-10 10:10Z)
                    onSavePreset={(() => {
                      const ld = savedDecks.find((x) => x.id === loadedPresetId[side]);
                      if (!ld || isBasePreset(ld)) return undefined;
                      if (getHeroCount(team) > (PRESET_CONTENTS.find((c) => c.id === ld.content_type)?.maxHeroes ?? 5)) return undefined;
                      return () => {
                        setActiveSide(side);
                        setPresetAddOpen(false);
                        setPresetConfirm({ kind: "save", deck: ld, side });
                      };
                    })()}
                    onResetTeam={() => {
                      setLoadedPresetId((cur) => ({ ...cur, [side]: "" }));
                      // 초기화해도 진형은 그대로 (사용자 2026-12-09 08:53Z)
                      updateSideTeam(side, (cur) => {
                        const fresh = makeDefaultTeam(0, side === "ally" ? "아군 (공격팀)" : "적군 (방어팀)", maxS <= 3 ? 3 : 5);
                        const { front } = formationCounts(cur.formation);
                        return {
                          ...fresh,
                          formation: cur.formation,
                          slots: fresh.slots.map((sl, i) => ({ ...sl, position: i < front ? "전열" : "후열" })),
                        };
                      });
                    }}
                  />
                </div>
                  <div className={`w-full flex justify-center ${SIM_PANEL_CLS} px-3 py-2`}>
                      {/* 제목·'순서 변경' 글자는 뺌, 아이콘과 > 만 (사용자 2026-12-10). 순서 변경 = 편성 판의 반짝이(예약) 버튼 */}
                      {team.reservedSkills.length > 0 ? (
                        // 예약 순서 = 스킬 아이콘 → 화살표 → 스킬 아이콘, 누르면 스킬 설명. 번호·영웅 이름은 표시 안 함 (사용자 2026-12-09 17:54Z)
                        <div className="flex flex-wrap items-center gap-1.5 min-h-12">
                          {team.reservedSkills.map((rs, idx) => {
                            const rHero = rs.heroId ? heroMap.get(rs.heroId) : undefined;
                            const rSkill = rHero?.skills?.find((sk) => sk.id === rs.skillId);
                            const icon = rs.iconPath || rSkill?.icon_path || null;
                            return (
                              <React.Fragment key={`${rs.skillId}_${idx}`}>
                                {idx > 0 && (
                                  <ChevronRight className="w-5 h-5 text-amber-500 shrink-0" strokeWidth={3} />
                                )}
                                <button
                                  type="button"
                                  onClick={() => setReserveSkillInfo({ side, idx })}
                                  title={`${idx + 1}순: ${rHero?.name ?? ""} · ${rs.skillName} — 눌러서 스킬 설명`}
                                  className="relative flex items-center group"
                                >
                                  <span className="relative w-12 h-12 rounded-lg overflow-hidden border-2 border-amber-400 shadow-[0_0_8px_rgba(251,191,36,.55)] bg-slate-800 group-hover:scale-105 transition transform-gpu [backface-visibility:hidden]">
                                    {icon ? (
                                      <img src={icon} alt={rs.skillName} className="w-full h-full object-cover" />
                                    ) : (
                                      <span className="w-full h-full grid place-items-center text-[9px] font-bold text-white p-0.5 text-center">
                                        {rs.skillName.slice(0, 4)}
                                      </span>
                                    )}
                                  </span>
                                </button>
                              </React.Fragment>
                            );
                          })}
                        </div>
                      ) : (
                        // 예약이 없어도 아이콘 한 줄(48px) 높이 유지 → 화면 흔들림 방지 (사용자 2026-12-09)
                        <p className="min-h-12 flex items-center text-xs text-slate-400">예약 없음 (AI 우선순위로 자동 발동)</p>
                      )}
                  </div>
                </div>

                {/* Reserve Swapper + Active Team Summary */}
                <div className="flex-1 w-full min-w-0 space-y-3">
                  {/* 팀 속공 순서 (예약 스킬 순서는 편성 판 아래로 옮김, 사용자 2026-12-10) */}
                  <div className={`${SIM_PANEL_CLS} p-3 space-y-1.5`}>
                    {/* 팀 속공 순서 */}
                    {(() => {
                      const spdEntries = team.slots
                        .map((sl, sIdx) => {
                          const hm = sl.heroId ? heroMap.get(sl.heroId) : undefined;
                          if (!hm) return null;
                          const spd = calcSlotSpeed(sl);
                          return {
                            sIdx,
                            slotNum: sIdx + 1,
                            hero: hm,
                            speed: spd,
                          };
                        })
                        .filter((x): x is NonNullable<typeof x> => Boolean(x))
                        .sort((a, b) => b.speed - a.speed || a.slotNum - b.slotNum);
                      if (spdEntries.length === 0) return null;
                      // 같은 속공끼리 묶음(이미 속공 내림차순 → 진형 순서로 정렬됨). 묶음마다 속공 숫자 색 하나 (사용자 2026-12-10)
                      const spdGroups: (typeof spdEntries)[] = [];
                      spdEntries.forEach((en) => {
                        const last = spdGroups[spdGroups.length - 1];
                        if (last && last[0].speed === en.speed) last.push(en);
                        else spdGroups.push([en]);
                      });
                      const SPD_GROUP_COLORS = [
                        { text: "text-cyan-300", border: "border-cyan-400/70", bg: "bg-cyan-500/10" },
                        { text: "text-amber-300", border: "border-amber-400/70", bg: "bg-amber-500/10" },
                        { text: "text-emerald-300", border: "border-emerald-400/70", bg: "bg-emerald-500/10" },
                        { text: "text-pink-300", border: "border-pink-400/70", bg: "bg-pink-500/10" },
                        { text: "text-violet-300", border: "border-violet-400/70", bg: "bg-violet-500/10" },
                      ];
                      const gt = (k: string) => (
                        <span key={k} className="shrink-0 px-0.5 text-[11px] font-black text-slate-400 select-none">&gt;</span>
                      );
                      const teamSpdSum = spdEntries.reduce((s, e) => s + e.speed, 0);
                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-100">팀 속공 순서</span>
                            {/* 편성 판 위 속공 알약과 같은 그림(속공 아이콘 + 수치), 조금 작게 (사용자 2026-12-10) */}
                            <span
                              title="팀 속공 합계"
                              className="inline-flex items-center justify-center gap-1 h-[26px] w-[64px] pl-1 pr-1.5 text-[13px] font-black text-white tabular-nums"
                              style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center / 100% 100% no-repeat' }}
                            >
                              <img src="/sim-ui/Atl_HUD_05_Sprite_27.png" alt="속공" className="w-[18px] h-[18px] object-contain" />
                              {teamSpdSum}
                            </span>
                          </div>
                          {/* 빠름 > 중간 > 낮음. 같은 속공은 테두리 하나로 묶고(진형 순서라 묶음 안에도 >), 숫자 색 같게 */}
                          <div className="flex items-stretch">
                            {spdGroups.map((group, gIdx) => {
                              const col = SPD_GROUP_COLORS[gIdx % SPD_GROUP_COLORS.length];
                              const tied = group.length > 1;
                              return (
                                <React.Fragment key={`spd-group-${side}-${gIdx}`}>
                                  {gIdx > 0 && <span className="flex items-center">{gt(`gt-${gIdx}`)}</span>}
                                  <div
                                    className={`flex items-center rounded-lg ${
                                      tied ? `border ${col.border} ${col.bg} px-0.5` : ""
                                    }`}
                                    style={{ flex: group.length }}
                                  >
                                    {group.map((entry, i) => (
                                      <React.Fragment key={`inline-spd-${side}-${entry.sIdx}`}>
                                        {i > 0 && gt(`gt-in-${entry.sIdx}`)}
                                        <div
                                          className={`flex-1 min-w-0 flex flex-col items-center rounded-lg p-1 ${
                                            tied ? "" : "bg-slate-900/80 border border-white/10"
                                          }`}
                                        >
                                          <div className="w-10 h-10 rounded-md overflow-hidden border border-white/25 bg-slate-800 shrink-0">
                                            <img
                                              src={heroPortraitSrc(heroPortraits, entry.hero.id, entry.hero.image_path)}
                                              alt={entry.hero.name}
                                              className="w-full h-full object-cover object-top"
                                              draggable={false}
                                            />
                                          </div>
                                          <span className="mt-0.5 w-full text-center text-[10px] font-bold text-slate-200 truncate">
                                            {entry.hero.name}
                                          </span>
                                          <span className={`text-[10px] font-black tabular-nums leading-tight ${col.text}`}>
                                            {entry.speed}
                                          </span>
                                        </div>
                                      </React.Fragment>
                                    ))}
                                  </div>
                                </React.Fragment>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 빠른 덱 고르기: 아군 = 저장 덱 프리셋, 적군 = 길드전 방어팀 → 카운터 (사용자 2026-12-09) */}
                  {(() => {
                    // 덱 프리셋 한 줄 정보 (사용자 2026-12-09): 큰 영웅 사진 3장 + 이름 + 펫 + 전적·승률
                    const presetRow = (d: RawDeckRow, face = 44) => {
                      const team0 = hydrateDeckFirstTeam(d);
                      const hs = team0.slots
                        .filter((sl) => Boolean(sl.heroId))
                        .map((sl) => ({ sl, hm: heroMap.get(sl.heroId) }))
                        .filter((x): x is { sl: (typeof team0.slots)[number]; hm: HeroListItem } => Boolean(x.hm));
                      const faces = hs.map(({ sl, hm }) => (
                        <span
                          key={`${d.id}-${sl.slot}`}
                          className="relative shrink-0 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,.6)]"
                          style={{
                            width: face,
                            height: face,
                            borderRadius: face >= 40 ? "9px 2px 9px 2px" : "7px 2px 7px 2px",
                            background: `url("${heroIngameBgSrc(hm.rarity_code ?? 4)}") center/cover`,
                          }}
                          title={hm.name}
                        >
                          <img
                            src={heroPortraitSrc(heroPortraits, hm.id, hm.image_path)}
                            alt={hm.name}
                            className="absolute inset-0 w-full h-full object-cover"
                            draggable={false}
                          />
                        </span>
                      ));
                      const { mc, md } = deckTitleRecord(d.title);
                      const names = mc?.[1] || md?.[1] || hs.map((x) => x.hm.name).join("·") || d.title;
                      const games = mc?.[3] || md?.[2] || null;
                      const rate = mc ? Number(mc[4]) : md ? Number(md[3]) : null;
                      const rateLabel = md ? "방어" : "승률";
                      // 카운터 제목 괄호 안 = 펫 이름
                      const petName = team0.petName || d.pet_name || (mc ? mc[2] : "");
                      const pet = petName ? petMap.get(petName) : undefined;
                      return { faces, names, games, rate, rateLabel, petName, pet, face };
                    };
                    // 한 줄 안쪽: 영웅 사진 · 이름 · 펫 · 전적/승률 (아군 프리셋·방어덱·카운터 공용)
                    const presetRowInner = (row: ReturnType<typeof presetRow>, tag?: React.ReactNode) => (
                      <>
                        <span className="flex gap-1 shrink-0">{row.faces}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-bold text-slate-100 truncate ${row.face >= 40 ? "text-[13px]" : "text-[12px]"}`}>
                            {row.names}
                          </span>
                          <span className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-300 min-w-0">
                            {row.petName ? (
                              <>
                                <span
                                  className="relative w-[18px] h-[18px] shrink-0 rounded-[4px] overflow-hidden"
                                  style={{ background: `url("${heroIngameBgSrc()}") center/cover` }}
                                >
                                  {row.pet?.image_path && (
                                    <img
                                      src={row.pet.image_path}
                                      alt={row.petName}
                                      className="absolute max-w-none"
                                      style={{ width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }}
                                      draggable={false}
                                    />
                                  )}
                                </span>
                                <span className="shrink-0 font-semibold text-slate-200">{row.petName}</span>
                              </>
                            ) : (
                              <span className="text-slate-500">펫 없음</span>
                            )}
                            {tag}
                          </span>
                        </span>
                        {row.games && (
                          <span className="shrink-0 text-right leading-tight">
                            <span className="block text-[11px] text-slate-400">{row.games}전</span>
                            <span
                              className={`block text-[13px] font-extrabold ${
                                (row.rate ?? 0) >= 60
                                  ? "text-emerald-300"
                                  : (row.rate ?? 0) >= 50
                                    ? "text-amber-300"
                                    : "text-rose-300"
                              }`}
                              title={row.rateLabel === "방어" ? "방어 성공률" : "승률"}
                            >
                              {row.rateLabel === "방어" ? "방어 " : ""}
                              {row.rate}%
                            </span>
                          </span>
                        )}
                      </>
                    );
                    // 속공 순서 | 스킬 순서 한 줄 (공성전 프리셋 줄·프리셋 수정 창 공용, 사용자 2026-12-10)
                    const speedSkillStrip = (team0: GuideTeamConfig, keyId: string) => {
                      const d = { id: keyId };
                      const filled = team0.slots.filter((sl) => Boolean(sl.heroId));
                      // 속공 순서: 빠른 순 > , 같은 속공은 한 테두리 (PR 51 양식)
                      const spdEntries = filled
                        .map((sl) => ({ sl, hm: heroMap.get(sl.heroId)!, speed: calcSlotSpeed(sl) }))
                        .filter((e) => Boolean(e.hm))
                        .sort((a, b) => b.speed - a.speed || a.sl.slot - b.sl.slot);
                      const spdGroups: (typeof spdEntries)[] = [];
                      spdEntries.forEach((e) => {
                        const last = spdGroups[spdGroups.length - 1];
                        if (last && last[0].speed === e.speed) last.push(e);
                        else spdGroups.push([e]);
                      });
                      const TIE_COLORS = ["border-cyan-400/80 bg-cyan-400/10", "border-amber-400/80 bg-amber-400/10", "border-emerald-400/80 bg-emerald-400/10", "border-pink-400/80 bg-pink-400/10", "border-violet-400/80 bg-violet-400/10"];
                      let tieIdx = 0;
                      const gt = <span className="shrink-0 text-[11px] font-black text-slate-400">&gt;</span>;
                      const miniFace = (e: (typeof spdEntries)[number]) => (
                        <span key={`spd-${d.id}-${e.sl.slot}`} className="flex flex-col items-center leading-none">
                          <span
                            className="relative shrink-0 overflow-hidden"
                            style={{ width: 22, height: 22, borderRadius: "6px 2px 6px 2px", background: `url("${heroIngameBgSrc(e.hm.rarity_code ?? 4)}") center/cover` }}
                            title={`${e.hm.name} · 속공 ${e.speed}`}
                          >
                            <img src={heroPortraitSrc(heroPortraits, e.hm.id, e.hm.image_path)} alt={e.hm.name} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
                          </span>
                          <span className="mt-0.5 text-[9px] font-bold tabular-nums text-slate-200">{e.speed}</span>
                        </span>
                      );
                      const reserved = team0.reservedSkills ?? [];
                      // 속공 순서 | 스킬 순서 가로로 나란히, 각자 칸에서 상하·좌우 가운데 (사용자 2026-12-10)
                      return (
                        <span className="grid w-full grid-cols-[minmax(0,3fr)_auto_minmax(0,2fr)] xl:grid-cols-[minmax(0,1fr)_auto_max-content] items-stretch gap-x-2 border-t border-white/10 pt-1">
                          <span className="flex min-w-0 flex-nowrap items-center justify-center gap-1.5" title="속공 순서">
                            {spdGroups.map((g, gi) => (
                              <React.Fragment key={`sg-${gi}`}>
                                {gi > 0 && gt}
                                {g.length > 1 ? (
                                  // 같은 속공은 한 테두리, 그래도 영웅 사이 간격은 다른 영웅 사이와 같게 (사용자 2026-12-10)
                                  <span className={`flex shrink-0 items-center gap-1.5 rounded-md border px-1 py-0.5 ${TIE_COLORS[tieIdx++ % TIE_COLORS.length]}`}>
                                    {g.map(miniFace)}
                                  </span>
                                ) : (
                                  miniFace(g[0])
                                )}
                              </React.Fragment>
                            ))}
                          </span>
                        <span className="self-stretch w-px bg-white/15" />
                        <span className="flex min-w-0 flex-wrap xl:flex-nowrap items-center justify-center gap-1" title="스킬 순서">
                          {reserved.length === 0 ? (
                            <span className="text-[10px] font-bold text-slate-400">스킬 예약 없음</span>
                          ) : (
                            reserved.map((rs, idx) => {
                              const rHero = rs.heroId ? heroMap.get(rs.heroId) : undefined;
                              const rSkill = rHero?.skills?.find((sk) => sk.id === rs.skillId);
                              const icon = rs.iconPath || rSkill?.icon_path || null;
                              return (
                                <React.Fragment key={`rs-${d.id}-${idx}`}>
                                  {idx > 0 && <ChevronRight className="w-3 h-3 text-amber-500 shrink-0" strokeWidth={3} />}
                                  <span
                                    className="relative shrink-0 w-8 h-8 rounded-md overflow-hidden border-[1.5px] border-amber-400 bg-slate-800 transform-gpu [backface-visibility:hidden]"
                                    title={`${idx + 1}순: ${rHero?.name ?? ""} · ${rs.skillName}`}
                                  >
                                    {icon ? (
                                      <img src={icon} alt={rs.skillName} className="w-full h-full object-cover" draggable={false} />
                                    ) : (
                                      <span className="w-full h-full grid place-items-center text-[8px] font-bold text-white">{rs.skillName.slice(0, 2)}</span>
                                    )}
                                  </span>
                                </React.Fragment>
                              );
                            })
                          )}
                        </span>
                        </span>
                      );
                    };
                    // 공성전 프리셋 줄 (사용자 2026-12-10 07:09Z): 글씨 없이 배치 그대로 — 왼쪽 후열(위)·전열(아래), 가운데 +, 오른쪽 펫
                    const siegePresetInner = (d: RawDeckRow) => {
                      const team0 = hydrateDeckFirstTeam(d);
                      // 아이콘 조금 줄이고 아래에 속공 순서·스킬 순서 (사용자 2026-12-10)
                      // 촘촘하게 (사용자 2026-12-10 16:32Z): 38 → 34, 위아래 여백 줄임
                      const SZ = 34;
                      const face = (sl: (typeof team0.slots)[number]) => {
                        const hm = heroMap.get(sl.heroId);
                        if (!hm) return null;
                        return (
                          <span
                            key={`${d.id}-${sl.slot}`}
                            className="relative shrink-0 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,.6)]"
                            style={{
                              width: SZ,
                              height: SZ,
                              borderRadius: "9px 2px 9px 2px",
                              background: `url("${heroIngameBgSrc(hm.rarity_code ?? 4)}") center/cover`,
                            }}
                            title={`${hm.name} (${sl.position})`}
                          >
                            <img
                              src={heroPortraitSrc(heroPortraits, hm.id, hm.image_path)}
                              alt={hm.name}
                              className="absolute inset-0 w-full h-full object-cover"
                              draggable={false}
                            />
                          </span>
                        );
                      };
                      const filled = team0.slots.filter((sl) => Boolean(sl.heroId));
                      const back = filled.filter((sl) => sl.position === "후열");
                      const front = filled.filter((sl) => sl.position !== "후열");
                      const petName = team0.petName || d.pet_name || "";
                      const pet = petName ? petMap.get(petName) : undefined;
                      return (
                        <span className="flex w-full flex-col items-center gap-1">
                        <span className="flex w-full items-center justify-center gap-2.5">
                          <span className="flex flex-col items-center gap-1">
                            {back.length > 0 && <span className="flex gap-1">{back.map(face)}</span>}
                            {front.length > 0 && <span className="flex gap-1">{front.map(face)}</span>}
                          </span>
                          <Plus className="w-5 h-5 shrink-0 text-[#efcf8d]" strokeWidth={3} />
                          <span
                            className="relative shrink-0 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,.6)]"
                            style={{
                              width: SZ,
                              height: SZ,
                              borderRadius: "9px 2px 9px 2px",
                              background: `url("${heroIngameBgSrc()}") center/cover`,
                            }}
                            title={petName || "펫 없음"}
                          >
                            {pet?.image_path && (
                              <img
                                src={pet.image_path}
                                alt={petName}
                                className="absolute max-w-none"
                                style={{ width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }}
                                draggable={false}
                              />
                            )}
                          </span>
                        </span>
                        {speedSkillStrip(team0, d.id)}
                        </span>
                      );
                    };
                    const boxCls =
                      `${SIM_PANEL_CLS} p-3 space-y-2`;
                    const searchBox = (val: string, set: (v: string) => void, ph: string) => (
                      <div className="relative w-36">
                        <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                        <input
                          type="text"
                          value={val}
                          onChange={(e) => set(e.target.value)}
                          placeholder={ph}
                          className="w-full pl-6 pr-2 py-0.5 rounded-md bg-black/30 border border-white/15 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#efcf8d]/70"
                        />
                      </div>
                    );
                    // ── 프리셋 수정·삭제·덮어쓰기 팝업 부품 (사용자 2026-12-10 09:48Z) ──
                    const deckFromTeam = (base: RawDeckRow, team: GuideTeamConfig, title = base.title): RawDeckRow => ({
                      ...base,
                      title,
                      formation: team.formation || "",
                      pet_name: team.petName || "",
                      slots_json: JSON.stringify(team.slots),
                      skill_order_json: JSON.stringify(team.reservedSkills || []),
                      teams_json: JSON.stringify([{ ...team, teamLabel: title }]),
                    });
                    // 저장된 목록 줄과 같은 그림 (번호 배지 포함)
                    const presetCard = (d: RawDeckRow, tone: "gold" | "rose" | "plain" = "plain") => (
                      <div
                        className={`relative w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-lg border ${
                          tone === "rose"
                            ? "border-rose-300/70 bg-rose-400/10"
                            : tone === "gold"
                              ? "border-[#efcf8d] bg-[#efcf8d]/10"
                              : "border-white/15 bg-white/[.04]"
                        }`}
                      >
                        {presetNumberById.has(d.id) && (
                          <span className="absolute -top-2 left-2 px-1 rounded bg-[#141827] border border-white/15 text-[9px] font-bold tabular-nums text-slate-300">
                            {presetNumberById.get(d.id)}번
                          </span>
                        )}
                        {d.content_type === "공성전" ? siegePresetInner(d) : presetRowInner(presetRow(d))}
                      </div>
                    );
                    const popupShell = (body: React.ReactNode, onClose: () => void, maxW = "max-w-[520px]") =>
                      typeof document === "undefined"
                        ? null
                        : createPortal(
                            <div
                              className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
                              onMouseDown={(e) => {
                                if (e.target === e.currentTarget && !presetActBusy) onClose();
                              }}
                            >
                              <div
                                className={`w-full ${maxW} max-h-[92vh] overflow-y-auto rounded-2xl border border-[#efcf8d]/50 bg-[#141827] p-4 space-y-3 shadow-[0_10px_40px_rgba(0,0,0,.6)]`}
                              >
                                {body}
                              </div>
                            </div>,
                            document.body
                          );
                    // 가운데 정렬 아니오/예 (수정 창은 취소/저장) — 세 팝업 같은 배치
                    const centerButtons = (noLabel: string, onNo: () => void, yesLabel: string, onYes: () => void, yesDisabled = false, danger = false) => (
                      <div className="flex justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={onNo}
                          className="min-w-[84px] px-4 py-1.5 rounded-md text-[13px] font-bold border border-white/15 text-slate-200 hover:bg-white/10"
                        >
                          {noLabel}
                        </button>
                        <button
                          type="button"
                          onClick={onYes}
                          disabled={yesDisabled || presetActBusy}
                          className={`min-w-[84px] px-4 py-1.5 rounded-md text-[13px] font-extrabold disabled:opacity-40 ${
                            danger ? "bg-rose-500 text-white hover:bg-rose-400" : "bg-[#efcf8d] text-[#1b1e2b]"
                          }`}
                        >
                          {presetActBusy ? "…" : yesLabel}
                        </button>
                      </div>
                    );
                    // 받침 따라 을/를
                    const eulReul = (w: string) => {
                      const c = w.trim().charCodeAt(w.trim().length - 1);
                      if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28 ? "을" : "를";
                      return "을";
                    };
                    const presetLabel = (d: RawDeckRow) =>
                      presetNumberById.has(d.id) ? `프리셋 ${presetNumberById.get(d.id)} - ${d.title}` : `기본 프리셋 - ${d.title}`;
                    const confirmPopup = () => {
                      if (!presetConfirm) return null;
                      const d = savedDecks.find((x) => x.id === presetConfirm.deck.id) ?? presetConfirm.deck;
                      const close = () => setPresetConfirm(null);
                      if (presetConfirm.kind === "delete") {
                        return popupShell(
                          <>
                            <div className="pt-1.5">{presetCard(d)}</div>
                            <p className="text-center text-[14px] font-bold text-slate-100">
                              {presetLabel(d)}
                              {eulReul(d.title)} 삭제하시겠습니까?
                            </p>
                            {centerButtons("아니오", close, "예", handleConfirmPreset, false, true)}
                          </>,
                          close
                        );
                      }
                      const sideTeam = presetConfirm.side === "ally" ? allyTeam : enemyTeam;
                      const newDeck = deckFromTeam(d, sideTeam, presetTitleFor(d, sideTeam));
                      // 기존 > 신규 (사용자 2026-12-10 10:10Z: 새 것이 부등호 오른쪽)
                      return popupShell(
                        <>
                          <div className="flex items-center gap-3 pt-1">
                            <div className="min-w-0 flex-1 space-y-2 opacity-75">
                              <div className="text-center text-[12px] font-extrabold text-slate-400">기존</div>
                              {presetCard(d)}
                            </div>
                            <span className="shrink-0 pt-6 text-3xl font-black text-[#efcf8d]">&gt;</span>
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="text-center text-[12px] font-extrabold text-[#efcf8d]">
                                {presetConfirm.kind === "save" ? "변경" : "새 편성"}
                              </div>
                              {presetCard(newDeck, "gold")}
                            </div>
                          </div>
                          <p className="text-center text-[14px] font-bold text-slate-100">
                            {presetLabel(d)}
                            {eulReul(d.title)} {presetConfirm.kind === "save" ? "저장하시겠습니까?" : "덮어쓰시겠습니까?"}
                          </p>
                          {centerButtons("아니오", close, "예", handleConfirmPreset)}
                        </>,
                        close,
                        "max-w-[920px]"
                      );
                    };
                    const editPopup = () => {
                      if (!presetEdit) return null;
                      const d = presetEdit.deck;
                      const t = presetEdit.team;
                      const max = presetMaxHeroes(d);
                      const close = () => setPresetEdit(null);
                      const q = presetEditQuery.trim().toLowerCase();
                      const EXCLUDED_PETS = new Set(["믹", "에리", "더지"]);
                      return popupShell(
                        <>
                          <div className="text-sm font-extrabold text-slate-100">{presetLabel(d)}</div>
                          <div className="flex flex-col md:flex-row items-start gap-4">
                            <div className="shrink-0" data-keep-selection>
                              <InGameTeamCard
                                ingameHeroBg
                                ingameFrame
                                team={t}
                                maxHeroes={max}
                                teamSize={t.slots.length <= 3 ? 3 : 5}
                                heroes={heroes}
                                gearSets={gearSets}
                                pets={pets}
                                isActive
                                selectedSlotIdx={presetEditPetSel ? null : presetEditSel}
                                isPetSelected={presetEditPetSel}
                                accent="attack"
                                onSelectSlot={(idx) => {
                                  setPresetEditPetSel(false);
                                  setPresetEditSel(idx);
                                }}
                                onRemoveSlot={(idx) =>
                                  updatePresetEditTeam((cur) => ({
                                    ...cur,
                                    slots: cur.slots.map((s, i) => (i === idx ? { ...s, heroId: "" } : s)),
                                  }))
                                }
                                onMoveOrSwapSlot={(from, to) => {
                                  updatePresetEditTeam((cur) => teamWithSlotsSwapped(cur, from, to));
                                  setPresetEditSel(null);
                                }}
                                onDropHero={(idx, heroId) => presetEditAssignHero(heroId, idx)}
                                onDropPet={(petName) => updatePresetEditTeam((cur) => ({ ...cur, petName }))}
                                onSelectPetSlot={() => {
                                  if (presetEditPetSel && t.petName) {
                                    updatePresetEditTeam((cur) => ({ ...cur, petName: "" }));
                                    setPresetEditPetSel(false);
                                    return;
                                  }
                                  setPresetEditPetSel(true);
                                }}
                                onOpenFormationModal={() => setPresetEditModal("formation")}
                                onOpenSkillReserveModal={() => setPresetEditModal("skill")}
                                onOpenGearEdit={presetEditToGear}
                              />
                            </div>
                            {/* 영웅/펫 고르기: 칸을 고르고 누르면 그 칸에, 아니면 빈 칸에 (끌어다 놓기도 됨) */}
                            <div className="min-w-0 flex-1 w-full space-y-2" data-keep-selection>
                              <div className="flex items-center gap-1.5">
                                {(["hero", "pet"] as const).map((k) => (
                                  <button
                                    key={k}
                                    type="button"
                                    onClick={() => setPresetEditPetSel(k === "pet")}
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                      (k === "pet") === presetEditPetSel
                                        ? "bg-[#efcf8d] text-[#1b1e2b] border-[#efcf8d]"
                                        : "bg-black/25 text-slate-300 border-white/15 hover:border-white/40"
                                    }`}
                                  >
                                    {k === "hero" ? "영웅" : "펫"}
                                  </button>
                                ))}
                                {!presetEditPetSel && searchBox(presetEditQuery, setPresetEditQuery, "영웅 검색")}
                              </div>
                              <div className="flex flex-wrap content-start gap-1 h-[300px] overflow-y-auto pr-1">
                                {presetEditPetSel
                                  ? pets
                                      .filter((p) => p.rarity === "전설" && !EXCLUDED_PETS.has(p.name))
                                      .map((p) => (
                                        <button
                                          key={p.id}
                                          type="button"
                                          onClick={() => updatePresetEditTeam((cur) => ({ ...cur, petName: p.name }))}
                                          draggable
                                          onDragStart={(e) => {
                                            e.dataTransfer.effectAllowed = "copy";
                                            e.dataTransfer.setData("application/x-sim-pet", p.name);
                                          }}
                                          title={p.name}
                                          className={`relative w-[56px] h-[56px] shrink-0 rounded-[7px] overflow-hidden border-[1.5px] ${
                                            t.petName === p.name
                                              ? "border-[#ffd76a] shadow-[0_0_8px_rgba(255,200,70,.8)]"
                                              : "border-[#11141c] hover:border-[#c9b27e]"
                                          }`}
                                          style={{ background: `url("${heroIngameBgSrc()}") center/cover` }}
                                        >
                                          {p.image_path && (
                                            <img
                                              src={petCropSrc(p.image_path)}
                                              alt={p.name}
                                              className="absolute max-w-none"
                                              style={
                                                hasPetCrop(p.image_path)
                                                  ? { width: "100%", height: "100%", left: 0, top: 0, objectFit: "cover" }
                                                  : { width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }
                                              }
                                              draggable={false}
                                            />
                                          )}
                                          <span className="absolute inset-x-0 bottom-0 bg-black/60 text-center text-[9px] font-bold text-white truncate">
                                            {p.name}
                                          </span>
                                        </button>
                                      ))
                                  : orderedHeroesForSub
                                      .filter((h) => !q || h.name.toLowerCase().includes(q) || h.role.toLowerCase().includes(q))
                                      .map((h) => {
                                        const inTeam = t.slots.some((sl) => sl.heroId === h.id);
                                        return (
                                          <button
                                            key={h.id}
                                            type="button"
                                            onClick={() => presetEditAssignHero(h.id)}
                                            draggable
                                            onDragStart={(e) => {
                                              e.dataTransfer.effectAllowed = "copy";
                                              e.dataTransfer.setData("application/x-sim-hero", h.id);
                                            }}
                                            title={h.name}
                                            style={{ containerType: "inline-size" }}
                                            className={`relative w-[56px] shrink-0 rounded-[7px] overflow-hidden border-[1.5px] ${
                                              inTeam
                                                ? "border-[#ffd76a] shadow-[0_0_8px_rgba(255,200,70,.8)]"
                                                : "border-[#11141c] hover:border-[#c9b27e]"
                                            }`}
                                          >
                                            <HeroIcon
                                              name={h.name}
                                              role={h.role}
                                              rarityLabel={h.rarity_label}
                                              img={heroPortraitSrc(heroPortraits, h.id, h.image_path)}
                                              awakened={h.forms?.some((f) => f.form === "각성")}
                                              nameBand
                                              bg
                                              rarityCode={h.rarity_code}
                                              className="w-full"
                                            />
                                          </button>
                                        );
                                      })}
                              </div>
                            </div>
                          </div>
                          {/* 배치를 바꾸면 속공 순서도 바로 다시 계산 */}
                          <div className="rounded-lg border border-white/12 bg-white/[.03] px-2 pb-2">
                            {speedSkillStrip(t, `edit-${d.id}`)}
                          </div>
                          {centerButtons("취소", close, "저장", handleSavePresetEdit, getHeroCount(t) === 0)}
                          {presetEditModal === "formation" && (
                            <FormationModal
                              currentFormation={t.formation}
                              teamSize={t.slots.length <= 3 ? 3 : 5}
                              onSelect={(label) => {
                                updatePresetEditTeam((cur) => teamWithFormation(cur, label));
                                setPresetEditModal(null);
                              }}
                              onClose={() => setPresetEditModal(null)}
                            />
                          )}
                          {presetEditModal === "skill" && (
                            <SkillReserveModal
                              team={t}
                              heroes={heroes}
                              onChangeReserved={(next) => updatePresetEditTeam((cur) => ({ ...cur, reservedSkills: next }))}
                              onClose={() => setPresetEditModal(null)}
                            />
                          )}
                        </>,
                        () => {
                          if (!presetEditModal) close();
                        },
                        "max-w-[900px]"
                      );
                    };
                    if (side === "ally") {
                      const q = quickAllyQuery.trim();
                      // 정렬은 PvP(공성전 아닌) 목록에만 (사용자 2026-12-10 16:22Z)
                      const sortOn = presetTab !== "공성전" && modePreset !== "pve_siege";
                      const sortKey: PresetSort = sortOn ? presetSort : "made";
                      const list = sortDecksForPreset(
                        savedDecks.filter((d) => {
                          if (d.content_type === "길드전" && d.role_kind === "defense") return false;
                          if (presetTab !== "all" && d.content_type !== presetTab) return false;
                          return !q || deckMatchesQuery(d, q);
                        }),
                        sortKey
                      );
                      const sortButtons = () =>
                        sortOn ? (
                          <span className="ml-auto inline-flex shrink-0 overflow-hidden rounded-md border border-white/15">
                            {(
                              [
                                ["made", "번호"],
                                ["rate", "승률"],
                                ["games", "판수"],
                              ] as const
                            ).map(([k, label]) => (
                              <button
                                key={k}
                                type="button"
                                onClick={() => setPresetSort(k)}
                                className={`px-1.5 py-0.5 text-[10px] font-bold transition ${
                                  presetSort === k ? "bg-[#efcf8d] text-[#1b1e2b]" : "text-slate-300 hover:bg-white/10"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </span>
                        ) : null;
                      // 목록 한 줄 (옆 목록·전체 목록 창 공용): 누르면 선택한 편성 판에 넣기 + 수정·덮어쓰기·삭제
                      const presetListItem = (d: RawDeckRow, onPicked?: () => void) => {
                              const tgtTeam = activeSide === "ally" ? allyTeam : enemyTeam;
                              const tgtPrefix = activeSide === "ally" ? "아군" : "적군";
                              const isOn =
                                tgtTeam.teamLabel === `${tgtPrefix}: ${d.title}` ||
                                tgtTeam.teamLabel.startsWith(`${tgtPrefix}: ${d.title} · `);
                              const row = presetRow(d);
                              const overwriteOk = presetAddHeroCount > 0 && presetAddHeroCount <= presetMaxHeroes(d);
                              const actBtn =
                                "grid place-items-center h-[18px] rounded border bg-[#141827] transition disabled:opacity-35 disabled:cursor-not-allowed";
                              return (
                                <div key={d.id} className="relative">
                                {/* 수정·덮어쓰기·삭제 (사용자 2026-12-10 09:48Z) */}
                                <span className="absolute -top-2.5 right-2 z-[1] flex items-center gap-1">
                                  {isBasePreset(d) ? (
                                    // 기본 프리셋 = 잠금 (사용자 2026-12-10 10:10Z)
                                    <span title="기본 프리셋" className={`${actBtn} w-[18px] border-white/15 text-slate-400`}>
                                      <Lock className="w-2.5 h-2.5" />
                                    </span>
                                  ) : (
                                  <>
                                  <button
                                    type="button"
                                    onClick={() => openPresetEdit(d)}
                                    title="수정"
                                    className={`${actBtn} w-[18px] border-white/20 text-slate-200 hover:border-[#efcf8d] hover:text-[#efcf8d]`}
                                  >
                                    <Pencil className="w-2.5 h-2.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!overwriteOk}
                                    onClick={() => setPresetConfirm({ kind: "overwrite", deck: d, side: activeSide })}
                                    className={`${actBtn} px-1 border-white/20 text-[9px] leading-none font-bold text-slate-200 hover:border-[#efcf8d] hover:text-[#efcf8d]`}
                                  >
                                    덮어쓰기
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPresetConfirm({ kind: "delete", deck: d, side: activeSide })}
                                    title="삭제"
                                    className={`${actBtn} w-[18px] border-rose-400/60 text-rose-400 hover:bg-rose-500 hover:text-white`}
                                  >
                                    <Trash2 className="w-2.5 h-2.5" />
                                  </button>
                                  </>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleLoadDeck(activeSide, d.id, 0);
                                    onPicked?.();
                                  }}
                                  title={`${d.title} — 눌러서 ${tgtPrefix}(선택한 편성 판)에 넣기`}
                                  className={`relative w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-lg border transition ${
                                    isOn
                                      ? "border-[#efcf8d] bg-[#efcf8d]/15"
                                      : "border-white/10 bg-white/[.04] hover:border-[#efcf8d]/60 hover:bg-white/10"
                                  }`}
                                >
                                  {/* 프리셋 번호 (같은 프리셋 알림에 쓰는 번호, 콘텐츠마다 오래된 것부터 1번) */}
                                  {presetNumberById.has(d.id) && (
                                    <span className="absolute -top-2 left-2 px-1 rounded bg-[#141827] border border-white/15 text-[9px] font-bold tabular-nums text-slate-300">
                                      {presetNumberById.get(d.id)}번
                                    </span>
                                  )}
                                  {d.content_type === "공성전" ? siegePresetInner(d) : presetRowInner(
                                    row,
                                    presetTab === "all" ? (
                                      <span className="shrink-0 px-1.5 rounded bg-white/10 text-[10px] font-bold text-slate-300">
                                        {presetContentLabel(d.content_type)}
                                      </span>
                                    ) : undefined
                                  )}
                                </button>
                                </div>
                              );
                      };
                      // 묶어서 보여 주기 (사용자 2026-12-10 16:26Z): 콘텐츠 → 세부 구분(공성전 요일) → 기본 / 내 프리셋
                      const DAY_ORDER: SiegeDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
                      const renderPresetSections = (
                        items: RawDeckRow[],
                        itemFn: (d: RawDeckRow) => React.ReactNode,
                        bodyCls: string
                      ) => {
                        const groups = new Map<string, RawDeckRow[]>();
                        items.forEach((d) => {
                          const g = presetGroupKey(d);
                          if (!groups.has(g)) groups.set(g, []);
                          groups.get(g)!.push(d);
                        });
                        const contentIdx = (k: string) => {
                          const i = PRESET_CONTENTS.findIndex((c) => k.startsWith(`${c.id}|`));
                          return i < 0 ? 99 : i;
                        };
                        const dayIdx = (k: string) => {
                          const day = k.split("|")[1]?.replace("siege_", "") as SiegeDay;
                          if (day === siegeDay) return -1; // 지금 고른 요일 먼저
                          const i = DAY_ORDER.indexOf(day);
                          return i < 0 ? 99 : i;
                        };
                        const keys = [...groups.keys()].sort((a, b) => contentIdx(a) - contentIdx(b) || dayIdx(a) - dayIdx(b));
                        const multiContent = new Set(keys.map((k) => k.split("|")[0])).size > 1;
                        return keys.map((k) => {
                          const [ct, sub] = k.split("|");
                          const day = sub?.startsWith("siege_") ? (sub.slice(6) as SiegeDay) : null;
                          const title = [multiContent ? presetContentLabel(ct) : "", day ? SIEGE_DAY_LABEL[day] ?? sub : ""]
                            .filter(Boolean)
                            .join(" · ");
                          const ds = groups.get(k)!;
                          const base = ds.filter(isBasePreset);
                          const mine = ds.filter((d) => !isBasePreset(d));
                          return (
                            <div key={k} className="space-y-2">
                              {title && <div className="text-[12px] font-extrabold text-[#efcf8d]">{title}</div>}
                              {[
                                ["기본", base],
                                ["내 프리셋", mine],
                              ].map(([label, arr]) =>
                                (arr as RawDeckRow[]).length > 0 ? (
                                  <div key={label as string} className="space-y-1">
                                    <div className="text-[11px] font-bold text-slate-400">{label as string}</div>
                                    <div className={bodyCls}>{(arr as RawDeckRow[]).map(itemFn)}</div>
                                  </div>
                                ) : null
                              )}
                            </div>
                          );
                        });
                      };
                      // 전체 목록 창 (사용자 2026-12-10 09:59Z): 지금 콘텐츠의 모든 프리셋을 여러 열로
                      const listPopup = () => {
                        if (!presetListOpen) return null;
                        const all = sortDecksForPreset(
                          savedDecks.filter((d) => {
                            if (d.content_type === "길드전" && d.role_kind === "defense") return false;
                            return presetTab === "all" || d.content_type === presetTab;
                          }),
                          sortKey
                        );
                        const close = () => setPresetListOpen(false);
                        return popupShell(
                          <>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-extrabold text-slate-100">
                                덱 프리셋 · {presetTab === "all" ? "전체" : presetContentLabel(presetTab)}
                              </span>
                              {sortButtons()}
                              <button
                                type="button"
                                onClick={close}
                                className={`${sortOn ? "" : "ml-auto "}grid place-items-center w-7 h-7 rounded-md border border-white/15 text-slate-300 hover:bg-white/10`}
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="space-y-4">
                              {renderPresetSections(
                                all,
                                (d) => presetListItem(d, close),
                                "grid grid-cols-[repeat(auto-fill,minmax(325px,1fr))] gap-x-2.5 gap-y-4 pt-2"
                              )}
                            </div>
                          </>,
                          close,
                          "max-w-[1400px]"
                        );
                      };
                      return (
                        <div className={boxCls}>
                          {/* 머리줄 한 줄: 덱 프리셋 · 검색창 · (공성전 아니면 적용 배지) · 추가 (사용자 2026-12-10) */}
                          <div className="flex items-center gap-2">
                            <span className="shrink-0 text-sm font-bold text-slate-100">덱 프리셋</span>
                            {searchBox(quickAllyQuery, setQuickAllyQuery, "영웅·펫·이름")}
                            {modePreset !== "pve_siege" && (
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  activeSide === "ally" ? "bg-sky-500/30 text-sky-100" : "bg-rose-500/30 text-rose-100"
                                }`}
                                title="위 편성 판을 눌러 아군/적군을 고르면 그쪽에 적용돼요"
                              >
                                → {activeSide === "ally" ? "아군" : "적군"}에 적용
                              </span>
                            )}
                            {/* '+추가' 버튼은 편성 판 아래 '프리셋 추가'로 옮김 (사용자 2026-12-10) */}
                            <button
                              type="button"
                              onClick={() => setPresetListOpen(true)}
                              className="ml-auto inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-md border border-white/15 text-[11px] font-bold text-slate-200 hover:border-[#efcf8d]/70 hover:text-[#efcf8d]"
                            >
                              <List className="w-3.5 h-3.5" />
                              목록
                            </button>
                          </div>
                          {((presetModeContents ? presetModeContents.length > 1 : true) || sortOn) && (
                          <div className="flex flex-wrap items-center gap-1">
                            {(presetModeContents
                              ? presetModeContents.length > 1
                                ? presetModeContents
                                : []
                              : (["all", ...PRESET_CONTENTS.map((c) => c.id)] as const)
                            ).map((t) => (
                              <button
                                key={t}
                                type="button"
                                onClick={() => setQuickAllyType(t)}
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold border transition ${
                                  presetTab === t
                                    ? "bg-[#efcf8d] text-[#1b1e2b] border-[#efcf8d]"
                                    : "bg-black/25 text-slate-300 border-white/15 hover:border-white/40"
                                }`}
                              >
                                {t === "all" ? "전체" : presetContentLabel(t)}
                              </button>
                            ))}
                            {sortButtons()}
                          </div>
                          )}
                          {listPopup()}
                          {confirmPopup()}
                          {editPopup()}
                          {/* 프리셋 추가 확인 창 (사용자 2026-12-10): 저장되면 아래 목록에 보일 모습 그대로 미리 보여 주고,
                              콘텐츠마다 완전히 같은 프리셋이 이미 있으면 번호와 함께 알려 줌 */}
                          {presetAddOpen &&
                            typeof document !== "undefined" &&
                            createPortal(
                              <div
                                className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
                                onMouseDown={(e) => {
                                  if (e.target === e.currentTarget && !presetAddBusy) setPresetAddOpen(false);
                                }}
                              >
                                <div className="w-full max-w-[520px] max-h-[90vh] overflow-y-auto rounded-2xl border border-[#efcf8d]/50 bg-[#141827] p-4 space-y-3 shadow-[0_10px_40px_rgba(0,0,0,.6)]">
                                  <div className="flex flex-wrap items-center gap-1">
                                    <span className="text-sm font-extrabold text-slate-100 mr-1.5">프리셋 추가</span>
                                    {PRESET_CONTENTS.map((c) => {
                                      const on = presetAddTargets.includes(c.id);
                                      const tooMany = presetAddHeroCount > c.maxHeroes;
                                      const dup = presetAddDupes.get(c.id);
                                      return (
                                        <button
                                          key={c.id}
                                          type="button"
                                          disabled={tooMany}
                                          onClick={() =>
                                            setPresetAddTargets((prev) =>
                                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                                            )
                                          }
                                          title={
                                            tooMany
                                              ? `${c.label}은 ${c.maxHeroes}명까지예요`
                                              : dup
                                                ? `${c.label}에 이미 같은 프리셋이 있어요 (${dup.no}번)`
                                                : undefined
                                          }
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition disabled:opacity-35 disabled:cursor-not-allowed ${
                                            on
                                              ? dup
                                                ? "bg-rose-400/25 text-rose-100 border-rose-300/70"
                                                : "bg-[#efcf8d] text-[#1b1e2b] border-[#efcf8d]"
                                              : "bg-black/25 text-slate-300 border-white/15 hover:border-white/40"
                                          }`}
                                        >
                                          <span>{on ? "✓" : "+"}</span>
                                          {c.label}
                                        </button>
                                      );
                                    })}
                                  </div>
                                  <input
                                    type="text"
                                    value={presetAddTitle}
                                    onChange={(e) => setPresetAddTitle(e.target.value)}
                                    placeholder="프리셋 이름"
                                    className="w-full px-2 py-1 rounded-md bg-black/30 border border-white/15 text-[12px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#efcf8d]/70"
                                  />
                                  {/* 미리보기: 고른 콘텐츠마다 목록에 들어갈 한 줄 (같은 줄 부품 사용) */}
                                  <div className="space-y-2.5 pt-1.5">
                                    {(presetAddTargets.length > 0 ? presetAddTargets : [null]).map((c) => {
                                      const contentType = c ?? defaultPresetTargets()[0] ?? "결투장";
                                      const team = { ...presetAddTeam, teamLabel: presetAddTitle.trim() || "새 프리셋" };
                                      const preview: RawDeckRow = {
                                        id: `preview_${contentType}`,
                                        content_type: contentType,
                                        sub_target: "",
                                        title: presetAddTitle.trim(),
                                        formation: team.formation || "",
                                        pet_name: team.petName || "",
                                        slots_json: JSON.stringify(team.slots),
                                        skill_order_json: JSON.stringify(team.reservedSkills || []),
                                        teams_json: JSON.stringify([team]),
                                      };
                                      const dup = c ? presetAddDupes.get(c) : undefined;
                                      return (
                                        <div key={contentType} className="space-y-1">
                                          {c && (
                                            <div className="text-[11px] font-bold text-slate-300">{presetContentLabel(c)}</div>
                                          )}
                                          <div
                                            className={`relative w-full text-left flex items-center gap-2.5 px-2 py-2 rounded-lg border ${
                                              dup ? "border-rose-300/70 bg-rose-400/10" : "border-[#efcf8d] bg-[#efcf8d]/10"
                                            }`}
                                          >
                                            <span className="absolute -top-2 left-2 px-1 rounded bg-[#141827] border border-white/15 text-[9px] font-bold tabular-nums text-slate-300">
                                              {dup ? (dup.no ? `${dup.no}번` : "기본") : `${c ? nextPresetNumber(c) : "새"}번`}
                                            </span>
                                            {contentType === "공성전" ? siegePresetInner(preview) : presetRowInner(presetRow(preview))}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                  {presetAddMsg && <p className="text-[11px] text-rose-300">{presetAddMsg}</p>}
                                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                                    {/* 같은 프리셋 알림은 버튼 왼쪽 이 자리에만 (사용자 2026-12-10 09:28Z) */}
                                    <span className="min-w-0 space-y-0.5">
                                      {presetAddTargets.map((c) => {
                                        const dup = presetAddDupes.get(c);
                                        return dup ? (
                                          <span key={c} className="block text-[13px] font-bold text-rose-200">
                                            이미 존재하는 프리셋입니다. ({presetContentLabel(c)} {dup.no ? `${dup.no}번` : "기본"}
                                            {dup.deck.title ? ` · ${dup.deck.title}` : ""})
                                          </span>
                                        ) : null;
                                      })}
                                      {(presetAddTargets.length === 0 || presetAddSaveTargets.length > 0) && (
                                        <span className="block text-[13px] font-bold text-slate-100">프리셋으로 추가하시겠습니까?</span>
                                      )}
                                    </span>
                                    <span className="flex shrink-0 gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setPresetAddOpen(false)}
                                        className="px-3 py-1 rounded-md text-[12px] font-bold border border-white/15 text-slate-300 hover:bg-white/10"
                                      >
                                        취소
                                      </button>
                                      <button
                                        type="button"
                                        onClick={handleSavePreset}
                                        disabled={presetAddBusy || !presetAddTitle.trim() || presetAddSaveTargets.length === 0}
                                        className="px-3 py-1 rounded-md text-[12px] font-extrabold bg-[#efcf8d] text-[#1b1e2b] disabled:opacity-40"
                                      >
                                        {presetAddBusy
                                          ? "저장 중…"
                                          : presetAddSaveTargets.length < presetAddTargets.length && presetAddSaveTargets.length > 0
                                            ? `추가 (나머지 ${presetAddSaveTargets.length}곳)`
                                            : presetAddSaveTargets.length > 1
                                              ? `추가 (${presetAddSaveTargets.length}곳)`
                                              : "추가"}
                                      </button>
                                    </span>
                                  </div>
                                </div>
                              </div>,
                              document.body
                            )}
                          <div className="space-y-3 h-[260px] overflow-y-auto [scrollbar-gutter:stable] pr-1 pt-2.5">
                            {list.length === 0 && <p className="text-[11px] text-slate-400">저장된 덱이 없어요</p>}
                            {renderPresetSections(list, (d) => presetListItem(d), "space-y-3 pt-2")}
                          </div>
                        </div>
                      );
                    }
                    const q = quickDefQuery.trim();
                    const defs = savedDecks.filter(
                      (d) => d.content_type === "길드전" && d.role_kind === "defense" && (!q || deckMatchesQuery(d, q))
                    );
                    return (
                      <div className={boxCls}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-100">길드전 방어팀 → 카운터</span>
                          {searchBox(quickDefQuery, setQuickDefQuery, "방어덱 검색")}
                        </div>
                        <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                          {defs.length === 0 && <p className="text-[11px] text-slate-400">저장된 방어덱이 없어요</p>}
                          {defs.map((def) => {
                            const counters = gwCountersByDefense.get(def.id) || [];
                            const isDefSel = selectedDefenseDeckId === def.id;
                            const isOpen = peekDefense[def.id] ?? isDefSel;
                            return (
                              <div
                                key={def.id}
                                className={`rounded-lg border overflow-hidden transition ${
                                  isDefSel ? "border-rose-300/70 bg-rose-400/10" : "border-white/10 bg-white/[.04]"
                                }`}
                              >
                                <div className="flex items-stretch">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleDefenseDeck(def)}
                                    title={`${def.title} — 눌러서 적군에 넣기 (한 번 더 누르면 빼기)`}
                                    className="min-w-0 flex-1 text-left flex items-center gap-2.5 px-2 py-2 hover:bg-white/10 transition"
                                  >
                                    {presetRowInner(presetRow(def))}
                                  </button>
                                  {/* 적군에 넣지 않고 카운터 덱 목록만 펼쳐 보기 (사용자 2026-12-09 19:02Z) */}
                                  <button
                                    type="button"
                                    disabled={counters.length === 0}
                                    onClick={() =>
                                      setPeekDefense((prev) => ({ ...prev, [def.id]: !isOpen }))
                                    }
                                    title={isOpen ? "카운터 목록 접기" : "카운터 덱 목록 펼쳐 보기 (적군에는 안 넣음)"}
                                    className={`shrink-0 w-[52px] flex flex-col items-center justify-center gap-0.5 border-l border-white/10 text-[10px] font-bold transition disabled:opacity-40 ${
                                      isOpen ? "bg-rose-500/20 text-rose-100" : "text-rose-200 hover:bg-white/10"
                                    }`}
                                  >
                                    <span>카운터</span>
                                    <span className="text-[13px] leading-none">{counters.length}</span>
                                    <ChevronDown className={`w-3.5 h-3.5 transition ${isOpen ? "rotate-180" : ""}`} strokeWidth={3} />
                                  </button>
                                </div>
                                {isOpen && counters.length > 0 && (
                                  <div className="px-1.5 pb-1.5 space-y-1">
                                    {counters.map((c) => (
                                      <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => handleLoadDeck("ally", c.id)}
                                        title={`${c.title} — 눌러서 아군(공격)에 넣기`}
                                        className={`w-full text-left flex items-center gap-2 px-1.5 py-1.5 rounded-md border transition ${
                                          selectedCounterDeckId === c.id
                                            ? "border-[#efcf8d] bg-[#efcf8d]/15"
                                            : "border-white/10 bg-black/20 hover:border-[#efcf8d]/60"
                                        }`}
                                      >
                                        <ChevronRight className="w-3 h-3 text-[#efcf8d] shrink-0" strokeWidth={3} />
                                        {presetRowInner(presetRow(c, 36))}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* 대체 영웅 / 펫 (사용자 2026-12-09): 편성된 영웅마다 대체 영웅을 골라 두고 눌러서 1클릭 교체.
                      2026-12-10 07:10Z: 덱 프리셋 아래로 옮김, 세로 3줄까지 쌓고 넘치면 오른쪽 열(펫은 맨 끝) */}
                  {(() => {
                    const filled = team.slots.map((sl, idx) => ({ sl, idx })).filter((x) => Boolean(x.sl.heroId));
                    const tile = "relative w-9 h-9 shrink-0 overflow-hidden";
                    const tileStyle = (rc?: number): React.CSSProperties => ({
                      borderRadius: "7px 2px 7px 2px",
                      background: `url("${heroIngameBgSrc(rc ?? 4)}") center/cover`,
                    });
                    const petImg = (name: string) => {
                      const po = petMap.get(name);
                      return po?.image_path ? (
                        <img
                          src={po.image_path}
                          alt={name}
                          className="absolute max-w-none"
                          style={{ width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }}
                          draggable={false}
                        />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-[9px] font-bold">{name.slice(0, 2)}</span>
                      );
                    };
                    const addBtn = (target: number | "pet") => {
                      const open = subPicker?.side === side && subPicker.target === target;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            setSubQuery("");
                            setSubPicker(open ? null : { side, target });
                          }}
                          title={target === "pet" ? "대체 펫 추가" : "대체 영웅 추가"}
                          className={`w-9 h-9 shrink-0 grid place-items-center border border-dashed transition ${
                            open ? "border-[#efcf8d] text-[#efcf8d] bg-[#efcf8d]/10" : "border-white/30 text-slate-300 hover:border-[#efcf8d]/70 hover:text-[#efcf8d]"
                          }`}
                          style={{ borderRadius: "7px 2px 7px 2px" }}
                        >
                          <Plus className="w-4 h-4" strokeWidth={3} />
                        </button>
                      );
                    };
                    const xBtn = (onClick: () => void) => (
                      <span
                        role="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClick();
                        }}
                        title="대체 목록에서 빼기"
                        className="absolute -top-1 -right-1 z-[2] hidden group-hover:grid w-4 h-4 place-items-center rounded-full bg-black/80 border border-white/40 text-white"
                      >
                        <X className="w-2.5 h-2.5" strokeWidth={3} />
                      </span>
                    );
                    const picker =
                      subPicker?.side === side
                        ? (() => {
                            const q = subQuery.trim().toLowerCase();
                            if (subPicker.target === "pet") {
                              const list = pets.filter(
                                (p) =>
                                  p.rarity === "전설" &&
                                  !["믹", "에리", "더지"].includes(p.name) &&
                                  p.name !== team.petName &&
                                  !(team.reservePets || []).some((r) => r.petName === p.name) &&
                                  (!q || p.name.toLowerCase().includes(q))
                              );
                              return { kind: "pet" as const, list };
                            }
                            const sl = team.slots[subPicker.target];
                            const used = new Set([
                              ...team.slots.map((x) => x.heroId).filter(Boolean),
                              ...(sl?.reserveHeroes || []).map((r) => r.heroId),
                            ]);
                            const list = orderedHeroesForSub.filter(
                              (h) => !used.has(h.id) && (!q || h.name.toLowerCase().includes(q))
                            );
                            return { kind: "hero" as const, list };
                          })()
                        : null;
                    return (
                      <div className={`w-full ${SIM_PANEL_CLS} p-3 space-y-1.5`}>
                        <div className="text-xs font-bold text-slate-100">대체 영웅 / 펫</div>
                        {filled.length === 0 && <p className="text-[11px] text-slate-400">먼저 영웅을 편성해 주세요</p>}
                        <div className="grid grid-flow-col grid-rows-3 auto-cols-fr gap-x-3 gap-y-1.5">
                        {filled.map(({ sl, idx }) => {
                          const mh = heroMap.get(sl.heroId);
                          return (
                            <div key={sl.slot} className="flex items-center gap-1.5">
                              <span className={`${tile} ring-1 ring-[#efcf8d]/70`} style={tileStyle(mh?.rarity_code)} title={`편성: ${mh?.name ?? ""}`}>
                                {mh && (
                                  <img src={heroPortraitSrc(heroPortraits, mh.id, mh.image_path)} alt={mh.name} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
                                )}
                              </span>
                              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              <div className="flex flex-wrap items-center gap-1 min-w-0">
                                {(sl.reserveHeroes || []).map((rh, rIdx) => {
                                  const rm = heroMap.get(rh.heroId);
                                  return (
                                    <button
                                      key={`${rh.heroId}_${rIdx}`}
                                      type="button"
                                      onClick={() =>
                                        updateSideTeam(side, (cur) => ({
                                          ...cur,
                                          slots: cur.slots.map((x, xi) => (xi === idx ? swapSlotHeroWithReserve(x, rIdx) : x)),
                                        }))
                                      }
                                      title={`${rm?.name ?? rh.heroId} — 눌러서 ${mh?.name ?? ""} 대신 편성 (세팅 그대로 보존)`}
                                      className={`group ${tile} opacity-80 hover:opacity-100 hover:ring-2 hover:ring-[#efcf8d] transition`}
                                      style={tileStyle(rm?.rarity_code)}
                                    >
                                      {rm && (
                                        <img src={heroPortraitSrc(heroPortraits, rm.id, rm.image_path)} alt={rm.name} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
                                      )}
                                      {xBtn(() => removeSubstituteHero(side, idx, rIdx))}
                                    </button>
                                  );
                                })}
                                {addBtn(idx)}
                              </div>
                            </div>
                          );
                        })}
                        <div className="flex items-center gap-1.5">
                          <span className={`${tile} ring-1 ring-[#efcf8d]/70`} style={tileStyle()} title={`펫: ${team.petName || "없음"}`}>
                            {team.petName ? petImg(team.petName) : <PawPrint className="absolute inset-0 m-auto w-4 h-4 text-white/60" />}
                          </span>
                          <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <div className="flex flex-wrap items-center gap-1 min-w-0">
                            {(team.reservePets || []).map((rp, rIdx) => (
                              <button
                                key={`${rp.petName}_${rIdx}`}
                                type="button"
                                onClick={() => updateSideTeam(side, (cur) => swapTeamPetWithReserve(cur, rIdx))}
                                title={`${rp.petName} (${rp.petSkillLevel}스강) — 눌러서 지금 펫과 교체`}
                                className={`group ${tile} opacity-80 hover:opacity-100 hover:ring-2 hover:ring-[#efcf8d] transition`}
                                style={tileStyle()}
                              >
                                {petImg(rp.petName)}
                                {xBtn(() => removeSubstitutePet(side, rIdx))}
                              </button>
                            ))}
                            {addBtn("pet")}
                          </div>
                        </div>
                        </div>
                        {picker && (
                          <div className="mt-1 rounded-lg bg-black/40 border border-[#efcf8d]/40 p-1.5 space-y-1.5">
                            <div className="flex items-center gap-1.5">
                              <div className="relative flex-1">
                                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                                <input
                                  autoFocus
                                  type="text"
                                  value={subQuery}
                                  onChange={(e) => setSubQuery(e.target.value)}
                                  placeholder={picker.kind === "pet" ? "대체 펫 검색" : "대체 영웅 검색"}
                                  className="w-full pl-6 pr-2 py-0.5 rounded-md bg-black/30 border border-white/15 text-[11px] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#efcf8d]/70"
                                />
                              </div>
                              <button type="button" onClick={() => setSubPicker(null)} title="닫기" className="text-slate-300 hover:text-white">
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1 max-h-[132px] overflow-y-auto">
                              {picker.kind === "pet"
                                ? picker.list.map((p) => (
                                    <button
                                      key={p.name}
                                      type="button"
                                      onClick={() => {
                                        addSubstitutePet(side, p.name);
                                        setSubPicker(null);
                                      }}
                                      title={p.name}
                                      className={`${tile} hover:ring-2 hover:ring-[#efcf8d]`}
                                      style={tileStyle()}
                                    >
                                      {petImg(p.name)}
                                    </button>
                                  ))
                                : picker.list.map((h) => (
                                    <button
                                      key={h.id}
                                      type="button"
                                      onClick={() => {
                                        if (typeof subPicker?.target === "number") addSubstituteHero(side, subPicker.target, h.id);
                                        setSubPicker(null);
                                      }}
                                      title={h.name}
                                      className={`${tile} hover:ring-2 hover:ring-[#efcf8d]`}
                                      style={tileStyle(h.rarity_code)}
                                    >
                                      <img src={heroPortraitSrc(heroPortraits, h.id, h.image_path)} alt={h.name} className="absolute inset-0 w-full h-full object-cover" draggable={false} />
                                    </button>
                                  ))}
                              {picker.list.length === 0 && <span className="text-[11px] text-slate-400">고를 수 있는 게 없어요</span>}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Middle: 영웅·펫 선택 — 인게임 연습 전투 화면 하단 형태 (사용자 2026-12-09) */}
      <div className="relative z-[1] overflow-hidden" data-keep-selection>
        <div
          className="relative text-white border-t border-white/10"
          style={{ background: "linear-gradient(180deg,rgba(18,20,32,.35) 0%,rgba(14,16,26,.7) 100%)" }}
        >
          {/* 도구 줄(한 줄로 압축, 사용자 2026-12-09 08:25Z): 편성 대상 · 진영 전환 · 필터 · 검색 */}
          <div className="flex flex-wrap items-center gap-1.5 px-2 pt-1.5 pb-1">
            {/* 공성전은 적군 편성이 없어 편성 대상 pill·진영 전환 뺌 → 필터·검색이 맨 왼쪽 (사용자 2026-12-10) */}
            {modePreset !== "pve_siege" && (
            <>
            <span
              className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold ${
                activeSide === "ally" ? "bg-sky-500/30 text-sky-100" : "bg-rose-500/30 text-rose-100"
              }`}
            >
              편성 대상: {activeSide === "ally" ? "아군(좌)" : "적군(우)"}{" "}
              {pickerTab === "pet" ? "펫" : selectedSlotIdx !== null ? `${selectedSlotIdx + 1}번 슬롯` : ""}
            </span>
            <button
              type="button"
              onClick={() => setActiveSide((s) => (s === "ally" ? "enemy" : "ally"))}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-white/15 bg-black/25 hover:bg-white/10 text-[11px] font-bold text-slate-200"
            >
              <kbd className="px-1 rounded bg-white/15 text-slate-200 text-[9px] font-mono leading-none py-0.5">Tab</kbd>
              진영 전환
            </button>
            </>
            )}
            {/* 인게임 원형 버튼: A 검색(HeroInfoMain_01_Sprite_23) · 필터(UI-Kit_01_Sprite_65) */}
            {pickerTab === "hero" && (
              <button
                type="button"
                onClick={() => setPickerFilterOpen((v) => !v)}
                title="역할형 필터"
                className={`w-7 h-7 rounded-full grid place-items-center border-[1.5px] transition ${
                  pickerFilterOpen || pickerRole
                    ? "bg-[#3a3f52] border-[#f1e2b4]"
                    : "bg-[#1b1f2b] border-[#8c7d5c] hover:border-[#f1e2b4]"
                }`}
              >
                <img src="/sim-ui/Atl_UI-Kit_01_Sprite_65.png" alt="필터" className="w-3.5 h-4 object-contain" />
              </button>
            )}
            <div className="flex items-center gap-1 h-7 pl-0.5 pr-2 rounded-full bg-[#141824]/90 border-[1.5px] border-[#8c7d5c] shadow-inner">
              <span className="w-6 h-6 rounded-full bg-[#1b1f2b] grid place-items-center">
                <img src="/sim-ui/Atl_HeroInfoMain_01_Sprite_23.png" alt="검색" className="w-5 h-5 object-contain" />
              </span>
              {pickerTab === "hero" ? (
                <input
                  type="text"
                  value={quickAssignQuery}
                  onChange={(e) => setQuickAssignQuery(e.target.value)}
                  placeholder="영웅 이름/역할 검색"
                  className="bg-transparent outline-none text-[11px] font-bold text-white placeholder:text-slate-400 w-32"
                />
              ) : (
                <input
                  type="text"
                  value={petAssignQuery}
                  onChange={(e) => setPetAssignQuery(e.target.value)}
                  placeholder="펫 검색"
                  className="bg-transparent outline-none text-[11px] font-bold text-white placeholder:text-slate-400 w-32"
                />
              )}
            </div>
            {pickerTab === "hero" && (pickerFilterOpen || pickerRole) && (
              <div className="flex items-center gap-1">
                {(["", "공격형", "마법형", "방어형", "지원형", "만능형"] as const).map((r) => {
                  const on = pickerRole === r;
                  return (
                    <button
                      key={r || "all"}
                      type="button"
                      onClick={() => setPickerRole(r)}
                      title={r || "전체"}
                      className={`h-7 min-w-7 px-1 rounded-full border grid place-items-center transition ${
                        on
                          ? "bg-[#f1e2b4] border-[#f1e2b4] text-slate-900"
                          : "bg-[#141824]/90 border-[#c9b27e]/60 hover:border-[#f1e2b4] text-[#e8d7a8]"
                      }`}
                    >
                      {r ? (
                        <img src={HERO_ROLE_ICONS[r]} alt={r} className="w-[18px] h-[18px]" />
                      ) : (
                        <span className="text-[10px] font-black px-0.5">전체</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-stretch">
            {/* 왼쪽 탭: 영웅 / 펫 (인게임 보유 수 칸) */}
            {/* 영웅/펫 탭 폭 30% 늘림 78→101px (사용자 2026-12-10) */}
            {/* 두 탭 합친 높이 = 영웅 카드 세로(68px 카드 ≈ 85px), 카드 위 끝에 맞춤 (사용자 2026-12-10) */}
            <div className="w-[101px] h-[85px] mt-1 self-start shrink-0 flex flex-col overflow-hidden rounded-[7px]">
              {([
                ["hero", "영웅", `${quickAssignHeroes.length} / ${heroes.length}`],
                ["pet", "펫", `${quickAssignPets.length}`],
              ] as const).map(([key, label, count]) => {
                const on = pickerTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPickerTab(key)}
                    className={`flex-1 flex flex-col items-center justify-center gap-0 py-0.5 border-r border-black/30 transition ${
                      on ? "text-white" : "text-slate-400 hover:text-slate-200"
                    }`}
                    style={{
                      background: on
                        ? "repeating-conic-gradient(#20242f 0% 25%, #171a23 0% 50%) 0 0/16px 16px"
                        : "repeating-conic-gradient(#5a5f6b 0% 25%, #4d525d 0% 50%) 0 0/16px 16px",
                      opacity: on ? 1 : 0.75,
                    }}
                  >
                    <img
                      src={key === "hero" ? "/sim-ui/Atl_TeamDeck_03_Sprite_26.png" : "/sim-ui/Atl_TeamDeck_03_Sprite_25.png"}
                      alt=""
                      className="w-4 h-4 object-contain"
                    />
                    <span className="text-[10px] font-black leading-tight">{label}</span>
                    <span className="text-[9px] font-bold opacity-90 leading-tight">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* 카드 줄 */}
            <div
              className="flex-1 min-w-0 pt-1 pr-2 pl-1.5"
              // 영웅(가로 스크롤바 있음)·펫(없음) 탭을 바꿔도 높이가 같도록 스크롤바 자리까지 고정 (사용자 2026-12-09 09:17Z)
              style={{ minHeight: heroStripH ?? undefined }}
            >
              {pickerTab === "hero" ? (
                <div ref={heroStripRef} data-hero-picker-strip="true" className="flex gap-1 overflow-x-auto pb-1.5">
                  {quickAssignHeroes
                    .filter((h) => !pickerRole || h.role === pickerRole)
                    .map((h) => {
                      const activeTeam = activeSide === "ally" ? allyTeam : enemyTeam;
                      const assignedSlot = activeTeam.slots.find((sl) => sl.heroId === h.id);
                      const isAssigned = Boolean(assignedSlot);
                      // 편성돼 있으면 그 슬롯의 형태, 아니면 넣을 때 기본값(각성 있으면 각성). 초월 pill 은 편성 슬롯에만 (사용자 2026-12-09)
                      const defaultForm = h.forms?.some((f) => f.form === "각성") ? "각성" : h.forms?.[0]?.form || "";
                      const iconForm = assignedSlot?.form || defaultForm;
                      const iconFormId = h.forms?.find((f) => f.form === iconForm)?.id;
                      const iconImg =
                        (iconFormId && heroPortraits?.form[iconFormId]) ||
                        heroPortraits?.hero[h.id] ||
                        h.forms?.find((f) => f.form === iconForm)?.image_path ||
                        h.image_path ||
                        "";
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => handleAssignHeroToSelected(h.id)}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "copy";
                            e.dataTransfer.setData("application/x-sim-hero", h.id);
                          }}
                          title={`${h.name} · ${h.role}${isAssigned ? " (편성됨)" : ""}`}
                          style={{ containerType: "inline-size" }}
                          className={`relative w-[68px] shrink-0 rounded-[7px] overflow-hidden border-[1.5px] transition ${
                            isAssigned
                              ? "border-[#ffd76a] shadow-[0_0_8px_rgba(255,200,70,.8)]"
                              : "border-[#11141c] hover:border-[#c9b27e]"
                          }`}
                        >
                          {/* 목록 = 이름 + 별 (사용자 2026-12-10). 편성됐으면 그 칸 초월, 아니면 넣을 때 기본값 6초월 */}
                          <HeroIcon
                            name={h.name}
                            role={h.role}
                            rarityLabel={h.rarity_label}
                            img={iconImg}
                            awakened={iconForm === "각성"}
                            stars={assignedSlot?.transcendence ?? 6}
                            nameBand
                            roleIcon
                            bg
                            rarityCode={h.rarity_code}
                            className="w-full"
                          />
                          {isAssigned && (
                            <span className="absolute px-0.5 rounded-sm bg-black/75 font-black text-[#ffd76a]" style={cornerBadgeStyle()}>
                              편성
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              ) : (
                <div ref={petStripRef} data-pet-picker-strip="true" className="flex gap-1 overflow-x-auto pb-1.5">
                  {quickAssignPets.map((p) => {
                    const activePetName = (activeSide === "ally" ? allyTeam : enemyTeam).petName;
                    const isSelPet = activePetName === p.name;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => updateSideTeam(activeSide, (t) => ({ ...t, petName: p.name }))}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "copy";
                          e.dataTransfer.setData("application/x-sim-pet", p.name);
                        }}
                        title={p.name}
                        style={{ containerType: "inline-size" }}
                        className={`relative w-[68px] shrink-0 rounded-[7px] overflow-hidden border-[1.5px] transition ${
                          isSelPet
                            ? "border-[#ffd76a] shadow-[0_0_8px_rgba(255,200,70,.8)]"
                            : "border-[#11141c] hover:border-[#c9b27e]"
                        }`}
                      >
                        <div
                          className="relative w-full overflow-hidden flex items-center justify-center"
                          style={{ height: cq(CARD.photoH), background: `url("${heroIngameBgSrc()}") center/cover` }}
                        >
                          {p.image_path ? (
                            // 인게임 펫 카드처럼 1.3배 확대, 위쪽 기준으로 잘라 머리가 보이게 (사용자 2026-12-09)
                            <img
                              src={petCropSrc(p.image_path)}
                              alt={p.name}
                              className="absolute max-w-none drop-shadow-[0_2px_3px_rgba(0,0,0,.45)]"
                              style={
                                hasPetCrop(p.image_path)
                                  ? { width: "100%", height: "100%", left: 0, top: 0, objectFit: "cover" }
                                  : { width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }
                              }
                              draggable={false}
                            />
                          ) : (
                            <span className="text-xs font-bold text-white">{p.name.slice(0, 3)}</span>
                          )}
                        </div>
                        {/* 펫 목록도 영웅과 같은 자리에 별 줄 + 이름 (사용자 2026-12-10) */}
                        <NameBand text={p.name} />
                        <OverlapStars transcendence={PET_STAR_TRANSCENDENCE} />
                        {isSelPet && (
                          <span className="absolute px-0.5 rounded-sm bg-black/75 font-black text-[#ffd76a]" style={cornerBadgeStyle()}>
                            장착
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      </div>

      {/* 3. Bottom: Saved Content Deck Browser & 3v3 Debug Presets */}
      {showDebugArena && modePreset !== "pve_siege" && (
        <div className="panel-card p-4 border border-rose-200 bg-rose-50/40 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-rose-900">
                임시 3v3 디버그 란 (전설+·구세나 전용 / 노템 / 6성 전설 반지·세공 반지 · 패시브 생존기 비겹침)
              </h4>
              <p className="text-[11px] text-rose-700 mt-0.5">
                5개 덱을 아군(좌)/적군(우)에 자유롭게 넣거나 5C2=10가지 조합 매치업을 일괄 테스트할 수 있습니다. (스순 전부 미예약)
              </p>
            </div>
            <button
              type="button"
              disabled={!simCatalog}
              onClick={runDebug5x4Batch}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold shadow-xs"
            >
              <Zap className="w-3.5 h-3.5" /> 10조합 일괄 디버그 실행
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {DEBUG_PRESETS_3V3.map((preset) => (
              <div
                key={preset.id}
                className="p-2.5 rounded-lg border border-rose-200 bg-white flex flex-col justify-between gap-2"
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-900">{preset.title}</div>
                  <div className="flex flex-wrap gap-1">
                    {preset.tags.map((tg) => (
                      <span
                        key={tg}
                        className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold"
                      >
                        {tg}
                      </span>
                    ))}
                  </div>
                  <div className="space-y-1 pt-1 border-t border-slate-100">
                    {preset.members.map((m) => (
                      <div key={m.heroId} className="text-[11px] leading-tight">
                        <span className="font-bold text-slate-800">
                          {m.heroName}({m.form})
                        </span>{" "}
                        <span className="text-[10px] text-slate-500">· {m.note}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={!simCatalog}
                    onClick={() => applyDebugPreset(preset, "ally")}
                    className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold"
                  >
                    아군(좌) 적용
                  </button>
                  <button
                    type="button"
                    disabled={!simCatalog}
                    onClick={() => applyDebugPreset(preset, "enemy")}
                    className="px-2 py-1 rounded bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 text-[11px] font-bold"
                  >
                    적군(우) 적용
                  </button>
                </div>
              </div>
            ))}
          </div>

          {debugBatchResults.length > 0 && (
            <div className="pt-2 border-t border-rose-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>
                  5×4 일괄 결과 ({debugBatchResults.filter((r) => !r.error).length}/{debugBatchResults.length} 정상 완료, 오류{" "}
                  {debugBatchResults.filter((r) => r.error).length}건)
                </span>
                <button
                  type="button"
                  onClick={() => setDebugBatchResults([])}
                  className="text-[11px] text-slate-500 hover:text-slate-800"
                >
                  결과 닫기
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-50 text-slate-600 sticky top-0">
                    <tr>
                      <th className="px-2.5 py-1.5">아군(좌)</th>
                      <th className="px-2.5 py-1.5">적군(우)</th>
                      <th className="px-2.5 py-1.5">결과</th>
                      <th className="px-2.5 py-1.5">턴 / 시간</th>
                      <th className="px-2.5 py-1.5">로그</th>
                      <th className="px-2.5 py-1.5 text-right">상세</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {debugBatchResults.map((row) => (
                      <tr key={`${row.allyPreset.id}__${row.enemyPreset.id}`} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-semibold text-slate-800">{row.allyPreset.title}</td>
                        <td className="px-2.5 py-1.5 font-semibold text-slate-800">{row.enemyPreset.title}</td>
                        <td className="px-2.5 py-1.5">
                          {row.error ? (
                            <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold">
                              오류: {row.error}
                            </span>
                          ) : row.winner === "ally" ? (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">아군 승</span>
                          ) : row.winner === "enemy" ? (
                            <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-bold">적군 승</span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">무승부</span>
                          )}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-600">
                          {row.turns}턴 · {row.durationSec.toFixed(1)}s
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-slate-500">{row.logCount}건</td>
                        <td className="px-2.5 py-1.5 text-right">
                          <button
                            type="button"
                            onClick={() => loadDebugMatchupAndRun(row.allyPreset, row.enemyPreset)}
                            className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200"
                          >
                            로그 보기
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

        </>
      )}

      {/* TAB 2: 템 편성 (Dedicated Equipment / Accessory / Transcendence / Skill Enhancement Tab) */}
      {workspaceTab === "gear" && (
        <div className="panel-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSide("ally")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                  activeSide === "ally"
                    ? "bg-amber-500 text-white border-amber-500"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                아군 (공격팀) 장비·세팅
              </button>
              <button
                type="button"
                onClick={() => setActiveSide("enemy")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold border transition ${
                  activeSide === "enemy"
                    ? "bg-sky-600 text-white border-sky-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                적군 (방어팀) 장비·세팅
              </button>
              <span className="text-xs font-semibold text-slate-400 ml-1">
                [Tab] 진영 전환
              </span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceTab("deck")}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700"
            >
              덱 편성으로 돌아가기
            </button>
          </div>

          <TeamLoadoutPanel
            team={activeSide === "ally" ? allyTeam : enemyTeam}
            heroes={heroes}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            onUpdateTeam={(updater) => updateSideTeam(activeSide, updater)}
            onOpenPetModal={() => setPetModalSide(activeSide)}
          />
        </div>
      )}

      {/* Modals for Hero Info / Formation / Skill Order / Pet Detail */}
      {infoTarget && (() => {
        const team = infoTarget.side === "ally" ? allyTeam : enemyTeam;
        const sl = team.slots[infoTarget.slotIdx];
        const hero = sl ? heroMap.get(sl.heroId) : undefined;
        if (!sl || !hero) return null;
        return (
          <HeroInfoModal
            slot={sl}
            slotIndex={infoTarget.slotIdx}
            team={team}
            hero={hero}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            onClose={() => setInfoTarget(null)}
          />
        );
      })()}

      {formationModalSide && (
        <FormationModal
          currentFormation={(formationModalSide === "ally" ? allyTeam : enemyTeam).formation}
          teamSize={(formationModalSide === "ally" ? allyMaxSize : enemyMaxSize) <= 3 ? 3 : 5}
          onSelect={(label) => {
            handleChangeFormation(formationModalSide, label);
            setFormationModalSide(null);
          }}
          onClose={() => setFormationModalSide(null)}
        />
      )}

      {skillModalSide && (
        <SkillReserveModal
          team={skillModalSide === "ally" ? allyTeam : enemyTeam}
          heroes={heroes}
          onChangeReserved={(next) =>
            updateSideTeam(skillModalSide, (t) => ({ ...t, reservedSkills: next }))
          }
          onClose={() => setSkillModalSide(null)}
        />
      )}

      {reserveSkillInfo && (() => {
        const team = reserveSkillInfo.side === "ally" ? allyTeam : enemyTeam;
        const rs = team.reservedSkills[reserveSkillInfo.idx];
        if (!rs) return null;
        const slot = team.slots.find((sl) => sl.heroId === rs.heroId);
        const catHero = simCatalog?.heroes.find((h) => h.id === rs.heroId);
        const skillData = catHero?.skills.find((sk) => sk.id === rs.skillId) ?? null;
        const unit = {
          name: heroMap.get(rs.heroId)?.name ?? catHero?.name ?? "",
          transcendence: slot?.transcendence ?? 6,
        } as unknown as InterpolatedUnitState;
        const cd = {
          skillName: rs.skillName,
          slot: (skillData?.slot as "skill1" | "skill2" | "awakening" | undefined) ?? undefined,
          iconPath: rs.iconPath ?? skillData?.icon_path ?? null,
          remainingSec: 0,
          isAwakening: skillData?.slot === "awakening",
        } as InterpolatedUnitState["cooldowns"][number];
        return (
          <EffectGlossaryContext.Provider value={glossaryCtx}>
            <SkillDetailPopover
              unit={unit}
              cooldown={cd}
              skillData={skillData}
              effectGlossary={simCatalog?.effects ?? []}
              onClose={() => setReserveSkillInfo(null)}
            />
          </EffectGlossaryContext.Provider>
        );
      })()}

      {petModalSide && (() => {
        const team = petModalSide === "ally" ? allyTeam : enemyTeam;
        const matchedPet = pets.find((p) => p.name === team.petName) || pets[0];
        if (!matchedPet) return null;
        return (
          <PetDetailModal
            pet={matchedPet}
            skillLevel={team.petSkillLevel}
            potentials={
              team.petPotentials || [
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
              ]
            }
            onChangeSkillLevel={(lv) =>
              updateSideTeam(petModalSide, (cur) => ({ ...cur, petSkillLevel: lv }))
            }
            onChangePotentials={(nextPot) =>
              updateSideTeam(petModalSide, (cur) => ({ ...cur, petPotentials: nextPot }))
            }
            onClose={() => setPetModalSide(null)}
          />
        );
      })()}
    </div>
  );
}
