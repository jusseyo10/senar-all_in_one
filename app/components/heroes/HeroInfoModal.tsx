"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Gem, Shield, X } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import { getHeroRoleStyle } from "@/components/decks/InGameTeamCard";
import { formatCappedStatValue, HeroStatRowKey } from "@/components/heroes/HeroStatTable";
import SkillCardDisplay, { GlossaryDictItem, SkillCompItem } from "@/components/decks/SkillCardDisplay";
import {
  AccessoryItem,
  ARMOR_MAIN_OPTIONS,
  calculateFinalHeroStats,
  createDefaultExclusiveOptions,
  EMPTY_SUB_OPTIONS,
  EXCLUSIVE_EQUIP_OPTION_SPECS,
  GEAR_MAX_FIXED,
  GEAR_SUB_OPTION_SPECS,
  GearSetItem,
  getGearSetIconPath,
  maxPotentialLevel,
  normalizeSubOptionCounts,
  PetItem,
  PotentialsData,
  SubOptionTotals,
  TranscendenceEntry,
  WEAPON_MAIN_OPTIONS,
} from "@/lib/growth";
import {
  CompactSubOption,
  GuideHeroSlot,
  GuideTeamConfig,
  sortRingFamiliesOfficial,
} from "@/lib/guideCatalog";
import {
  DRAWN_GRADE_BG,
  DRAWN_GUILDWAR_STYLE,
  DRAWN_PANEL_STYLE,
  DRAWN_PILL_STYLE,
  DRAWN_ROUND_SLOT_STYLE,
  DrawnCastle,
  DrawnCloseRing,
  DrawnEnhance,
  DrawnGearCog,
  DrawnHeroSilhouette,
  DrawnStar,
  drawnBandStyle,
} from "@/components/heroes/HeroInfoDrawn";
import { useUrlFlag } from "@/components/decks/DrawnDecor";
import HeroIcon, { HERO_ROLE_ICONS, HeroPortraitImg, heroPortraitSrc, useHeroPortraits } from "@/components/heroes/HeroIcon";

interface CachedHeroForm {
  form: string;
  base_stats_json: string;
  transcendence_json: string;
  potentials_json: string;
}

interface CachedHeroSkill {
  id: string;
  form_id: string;
  hero_id: string;
  slot: string;
  kind: string;
  name: string;
  cooldown_seconds: number | null;
  awakening_gauge_cost: number | null;
  icon_path: string | null;
  raw_excerpt?: string;
  components_json?: string;
  review_status?: string;
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function defaultCompactSubs(): CompactSubOption[] {
  return [
    { key: "speed", count: 8 },
    { key: "crit_rate", count: 6 },
    { key: "crit_damage", count: 6 },
    { key: "attack_pct", count: 6 },
  ];
}

function ensureValidSubs(raw: CompactSubOption[] | undefined): CompactSubOption[] {
  const base = raw && raw.length > 0 ? [...raw] : defaultCompactSubs();
  const defaults: Array<keyof SubOptionTotals> = [
    "speed",
    "crit_rate",
    "crit_damage",
    "attack_pct",
    "weak_attack_rate",
    "hp_pct",
  ];
  while (base.length < 4) {
    const used = new Set(base.map((b) => b.key));
    const nextKey = defaults.find((k) => !used.has(k)) || "defense_pct";
    base.push({ key: nextKey, count: 4 });
  }
  const trimmed = base.slice(0, 6);
  const normCounts = normalizeSubOptionCounts(trimmed.map((x) => x.count));
  return trimmed.map((item, idx) => ({ key: item.key, count: normCounts[idx] }));
}

function getRaidGearInfo(
  setName: string,
  slotKind: "weapon" | "armor",
  isMagic: boolean
): { iconPath: string; itemName: string } {
  const isOomawang = setName === "암살자" || setName === "수호자" || setName === "수문장";
  const isSteel = setName === "복수자" || setName === "조율자" || setName === "주술사";
  const raidCode = isOomawang ? "23" : isSteel ? "22" : "21";

  if (slotKind === "armor") {
    const itemName = isOomawang
      ? "빛나는 우마왕의 예복"
      : isSteel
      ? "빛나는 강철의 포식자 갑옷"
      : "빛나는 파멸의 눈동자 갑옷";
    return { iconPath: `/image/gear/1036${raidCode}00.png`, itemName };
  }

  const prefix = isMagic ? "1026" : "1016";
  const itemName = isOomawang
    ? isMagic
      ? "빛나는 우마왕의 경전"
      : "빛나는 우마왕의 철퇴"
    : isSteel
    ? isMagic
      ? "빛나는 강철의 포식자 지팡이"
      : "빛나는 강철의 포식자 검"
    : isMagic
    ? "빛나는 파멸의 눈동자 보주"
    : "빛나는 파멸의 눈동자 대검";
  return { iconPath: `/image/gear/${prefix}${raidCode}00.png`, itemName };
}

interface DistributedSubLine {
  key: keyof SubOptionTotals;
  rolls: number;
  enhCount: number;
}

function distributeSubOptionsAcross4Pieces(
  compactSubs: CompactSubOption[]
): DistributedSubLine[][] {
  const items = compactSubs
    .filter((s) => (s.count || 0) > 0)
    .map((s) => ({ key: s.key, count: s.count || 0 }))
    .sort((a, b) => b.count - a.count);

  if (items.length === 0) return [[], [], [], []];

  const k = items.length;
  const counts = items.map((x) => x.count);
  const sumCounts = counts.reduce((acc, c) => acc + c, 0);
  const targetOcc = Math.min(16, sumCounts);

  const p = counts.map((c) => Math.min(4, c, Math.max(c > 0 ? 1 : 0, Math.ceil(c / 6))));
  while (p.reduce((a, b) => a + b, 0) < targetOcc) {
    let bestIdx = -1;
    let bestScore = -1;
    for (let i = 0; i < k; i++) {
      if (p[i] < Math.min(4, counts[i])) {
        const sc = counts[i] / Math.max(1, p[i]);
        if (sc > bestScore) {
          bestScore = sc;
          bestIdx = i;
        }
      }
    }
    if (bestIdx === -1) break;
    p[bestIdx] += 1;
  }
  while (p.reduce((a, b) => a + b, 0) > targetOcc) {
    let bestIdx = -1;
    let maxP = -1;
    for (let i = 0; i < k; i++) {
      const minNeed = Math.max(counts[i] > 0 ? 1 : 0, Math.ceil(counts[i] / 6));
      if (p[i] > minNeed && p[i] > maxP) {
        maxP = p[i];
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    p[bestIdx] -= 1;
  }

  const pieces: number[][] = [[], [], [], []];
  const statOrder = Array.from({ length: k }, (_, i) => i).sort(
    (a, b) => p[b] - p[a] || counts[b] - counts[a]
  );
  for (const i of statOrder) {
    const pieceIds = [0, 1, 2, 3].sort((g1, g2) => pieces[g1].length - pieces[g2].length || g1 - g2);
    for (let j = 0; j < p[i]; j++) {
      pieces[pieceIds[j]].push(i);
    }
  }

  const occ: Array<Record<number, number>> = [{}, {}, {}, {}];
  for (let g = 0; g < 4; g++) {
    for (const i of pieces[g]) occ[g][i] = 1;
  }
  const budget = [5, 5, 5, 5];
  const rem = counts.map((c, i) => c - p[i]);

  const enhOrder = Array.from({ length: k }, (_, i) => i).sort(
    (a, b) => p[a] - p[b] || rem[b] - rem[a]
  );
  for (const i of enhOrder) {
    let left = rem[i];
    while (left > 0) {
      const cands = [0, 1, 2, 3].filter(
        (g) => occ[g][i] !== undefined && budget[g] > 0 && occ[g][i] < 6
      );
      if (cands.length === 0) break;
      cands.sort((g1, g2) => budget[g2] - budget[g1] || occ[g1][i] - occ[g2][i]);
      const gBest = cands[0];
      occ[gBest][i] += 1;
      budget[gBest] -= 1;
      left -= 1;
    }
  }

  const specOrderMap = new Map<string, number>();
  GEAR_SUB_OPTION_SPECS.forEach((sp, idx) => specOrderMap.set(sp.key, idx));

  return [0, 1, 2, 3].map((g) =>
    Object.entries(occ[g])
      .map(([statIdxStr, rolls]) => {
        const key = items[Number(statIdxStr)].key;
        return { key, rolls, enhCount: Math.max(0, rolls - 1) };
      })
      .sort((a, b) => (specOrderMap.get(a.key) ?? 99) - (specOrderMap.get(b.key) ?? 99))
  );
}

function ringRarityFrame(cat: string): { tile: string; dot: string } {
  if (cat.includes("전설 생존")) {
    return {
      tile: "border-[#f5c451] bg-gradient-to-b from-amber-500/45 via-amber-700/55 to-amber-950",
      dot: "bg-amber-400 border-amber-100",
    };
  }
  if (cat.includes("특수 패시브")) {
    return {
      tile: "border-purple-300 bg-gradient-to-b from-purple-500/45 via-purple-700/55 to-indigo-950",
      dot: "bg-purple-400 border-purple-100",
    };
  }
  if (cat.includes("기본 공격")) {
    return {
      tile: "border-emerald-300 bg-gradient-to-b from-emerald-500/45 via-emerald-700/55 to-green-950",
      dot: "bg-emerald-400 border-emerald-100",
    };
  }
  return {
    tile: "border-slate-300 bg-gradient-to-b from-slate-500/45 to-slate-900",
    dot: "bg-slate-200 border-white",
  };
}

/** 인게임 UI 조각 폴더 (드라이브 04_UI 에서 받은 원본 PNG) */
const HI = "/sim-ui/hero-info/";

/** 장신구 칸 배경: 전설 생존 = 주황(Item_GradeBG04), 특수 패시브 = 보라(03), 기본 공격 = 초록(02) */
function ringGradeBg(cat: string): string {
  if (cat.includes("특수 패시브")) return "Item_GradeBG03.png";
  if (cat.includes("기본 공격")) return "Item_GradeBG02.png";
  return "Item_GradeBG04.png";
}

/**
 * 인게임 별 6개 (드라이브 Icon/Textures/Stars/Atl_Symbol_Star_M00~M05).
 * 초월 1~6 = 앞에서부터 파란 테두리 별(M02) 개수, 7~12 = 붉은 테두리 별(M03) 개수 + 6, 나머지는 테두리 없는 별(M01).
 * 각성 형태는 보라 별 — 드라이브엔 노란 별만 있어서 노란 칠만 보라로 바꾼 사본(Atl_Symbol_Star_awk_M01~03) 사용.
 */
// 인게임 캡처 실측: 별 높이 ≈ LV 알약 높이의 0.65, 별 간격 = 별 폭의 0.72 (서로 약간 겹침) — 사용자 2026-12-09 18:05Z
function TranscendStars({ transcendence, awakened, drawn = false }: { transcendence: number; awakened: boolean; drawn?: boolean }) {
  const t = Math.max(0, Math.min(12, transcendence || 0));
  const red = Math.max(0, t - 6);
  const blue = t > 6 ? 6 - red : t;
  const pre = awakened ? "Atl_Symbol_Star_awk_M0" : "Atl_Symbol_Star_M0";
  return (
    <span className="flex items-center ml-0.5" title={`${t}초월${awakened ? " · 각성" : ""}`}>
      {Array.from({ length: 6 }, (_, i) => {
        const kind = i < red ? 3 : i < red + blue ? 2 : 1;
        if (drawn) return <DrawnStar key={i} kind={kind as 1 | 2 | 3} awakened={awakened} size={22} style={{ marginLeft: i > 0 ? -7 : 0, flexShrink: 0 }} />;
        return <img key={i} src={`${HI}${pre}${kind}.png`} alt="" className={`w-[22px] h-[22px] shrink-0 ${i > 0 ? "-ml-[7px]" : ""}`} />;
      })}
    </span>
  );
}

/** 장비 칸 왼쪽 위 흰 점 4개(⁘) */
function GearSlotDots() {
  return (
    <span className="absolute left-[8%] top-[7%] grid grid-cols-2 gap-[2px] pointer-events-none drop-shadow-[0_1px_1px_rgba(0,0,0,.8)]">
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="w-[3px] h-[3px] rounded-full bg-white/95" />
      ))}
    </span>
  );
}

/** 장비 칸 오른쪽 +15 — 인게임 캡처 기준: 밝은 연두 + 진녹색 테두리(테두리는 글자 바깥에만 그림), 별 줄 바로 위 (사용자 2026-12-10) */
function GearPlus15({ className = "bottom-[22%]" }: { className?: string }) {
  return (
    <span
      className={`absolute right-[6%] text-[10px] font-bold leading-none text-[#aef58c] pointer-events-none ${className}`}
      style={{
        WebkitTextStroke: "1.75px #0c2a07",
        paintOrder: "stroke fill",
        textShadow: "0 0 1px rgba(0,0,0,.7)",
      }}
    >
      +15
    </span>
  );
}

/**
 * 장비 세트 표시 (사용자 2026-12-10): 인게임처럼 진보라 네모 + 분홍 무늬가 네모를 거의 채움.
 * 무늬 = public/icons/set-glyph-N.png (set-N.png 에서 바깥 테두리를 뺀 흰 무늬) 를 mask 로 쓰고 분홍 그라데이션으로 칠함.
 * 색은 인게임 캡처 기준(무늬 #f0a0d0 계열), 그림자 없이 조금 밝게 (사용자 2026-12-10 06:09Z)
 */
export function GearSetBadge({ setName, className = "", title }: { setName: string; className?: string; title?: string }) {
  const glyph = getGearSetIconPath(setName).replace("/set-", "/set-glyph-");
  return (
    <span
      title={title ?? setName}
      className={`grid place-items-center rounded-[3px] ${className}`}
      style={{ background: "linear-gradient(180deg,#702a5e 0%,#561c48 100%)", boxShadow: "inset 0 0 0 1px rgba(190,90,160,.45)" }}
    >
      <span
        className="w-[86%] h-[86%]"
        style={{
          background: "linear-gradient(160deg,#ffd0ec 0%,#f6a8d6 45%,#d585b8 100%)",
          WebkitMask: `url("${glyph}") center / contain no-repeat`,
          mask: `url("${glyph}") center / contain no-repeat`,
        }}
      />
    </span>
  );
}

/** 장신구 세공 표시 (인게임: 칸 왼쪽 아래 동그라미 + 마름모). 세공한 반지 등급별 흰/녹/파/금 = 일반/고급/희귀/전설 (사용자 2026-12-10) */
const REFINE_MARK_COLORS: Record<string, { rim: string; fill: string; dia: string; diaStroke: string }> = {
  일반: { rim: "#ffffff", fill: "#b9c1c9", dia: "#ffffff", diaStroke: "#6f7a85" },
  고급: { rim: "#e3fbdc", fill: "#86dc8f", dia: "#0f6e26", diaStroke: "#0a4a18" },
  희귀: { rim: "#d6e6ee", fill: "#8cc4f4", dia: "#0a1d84", diaStroke: "#06125a" },
  전설: { rim: "#fff1c2", fill: "#ffc95a", dia: "#b0560a", diaStroke: "#7a3a04" },
};

export function ringRarityName(cat: string): "일반" | "고급" | "희귀" | "전설" {
  if (cat.includes("전설")) return "전설";
  if (cat.includes("특수 패시브")) return "희귀";
  if (cat.includes("기본 공격")) return "고급";
  return "일반";
}

export function RingRefineMark({ category, className = "", title }: { category: string; className?: string; title?: string }) {
  const c = REFINE_MARK_COLORS[ringRarityName(category)];
  return (
    <svg viewBox="0 0 32 32" className={className} aria-label={title} role="img">
      {title && <title>{title}</title>}
      <circle cx="16" cy="16" r="14.6" fill={c.fill} stroke={c.rim} strokeWidth="2.4" />
      <circle cx="16" cy="16" r="15.6" fill="none" stroke="rgba(0,0,0,.45)" strokeWidth="0.8" />
      <path d="M16 7.2 L24.8 16 L16 24.8 L7.2 16 Z" fill={c.dia} stroke={c.diaStroke} strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

/** 장비 칸 아래 별 6개 줄 — 영웅 별(TranscendStars)처럼 서로 약간 겹친 노란 별, 아래 어두운 갈색 띠 위 */
function GearStarStrip() {
  return (
    <span
      className="absolute inset-x-0 bottom-0 h-[24%] flex items-center justify-center rounded-b-[inherit] pointer-events-none"
      style={{ background: "linear-gradient(to bottom, rgba(110,72,24,0) 0%, rgba(110,72,24,.82) 22%, rgba(100,66,22,.88) 100%)" }}
    >
      {Array.from({ length: 6 }, (_, i) => (
        <img
          key={i}
          src={`${HI}Atl_Symbol_Star_M01.png`}
          alt=""
          className="w-[19%] shrink-0 drop-shadow-[0_0_1px_rgba(0,0,0,.9)]"
          style={{ marginLeft: i > 0 ? "-6%" : 0 }}
        />
      ))}
    </span>
  );
}

function skillSlotOrder(slot: string, kind: string): number {
  if (slot === "basic" || kind.includes("기본")) return 0;
  if (slot === "skill1" || slot.endsWith("1")) return 1;
  if (slot === "skill2" || slot.endsWith("2")) return 2;
  if (slot === "passive" || kind.includes("패시브")) return 3;
  if (slot === "awakening" || kind.includes("각성")) return 4;
  return 5;
}

type EquipSlotKey = "weapon1" | "weapon2" | "armor1" | "armor2" | "ring" | "exclusive";

type SelectedDetail =
  | { kind: "skill"; skillId: string }
  | { kind: "equip"; slotKey: EquipSlotKey }
  | null;

export default function HeroInfoModal({
  slot,
  team,
  hero,
  gearSets,
  accessories,
  pets,
  onClose,
}: {
  slot: GuideHeroSlot;
  slotIndex?: number;
  team: GuideTeamConfig;
  hero: HeroListItem;
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
  onClose: () => void;
}) {
  // 미리보기(사용자 2026-12-09 19:18Z): ?info=drawn 이면 클라이언트 그림 장식 대신 직접 그린 장식
  // 직접 그린 장식이 기본, ?info=client 이면 예전 클라이언트 그림 (별은 클라이언트 별 유지 — 사용자 2026-12-09 19:27Z)
  const drawnInfo = !useUrlFlag("info", "client");
  const gradeBg = (file: string) => (drawnInfo ? DRAWN_GRADE_BG[file] ?? `${HI}${file}` : `${HI}${file}`);
  const [formsList, setFormsList] = useState<CachedHeroForm[] | null>(null);
  const [fullSkills, setFullSkills] = useState<CachedHeroSkill[]>([]);
  const [effectGlossary, setEffectGlossary] = useState<GlossaryDictItem[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail>(null);
  const heroPortraits = useHeroPortraits();

  useEffect(() => {
    let alive = true;
    fetch(`/api/heroes/${hero.id}`)
      .then((r) =>
        r.ok
          ? (r.json() as Promise<{
              forms?: CachedHeroForm[];
              skills?: CachedHeroSkill[];
              effectGlossary?: GlossaryDictItem[];
            }>)
          : null
      )
      .then((data) => {
        if (!alive || !data) return;
        if (data.forms) setFormsList(data.forms);
        if (data.skills) setFullSkills(data.skills);
        if (data.effectGlossary) setEffectGlossary(data.effectGlossary);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hero.id]);

  const ringFamilies = useMemo(() => {
    const map = new Map<
      string,
      { base_name: string; category: string; image_path: string; byGrade: Record<number, AccessoryItem> }
    >();
    for (const a of accessories) {
      let g = map.get(a.base_name);
      if (!g) {
        g = { base_name: a.base_name, category: a.category, image_path: a.image_path || "", byGrade: {} };
        map.set(a.base_name, g);
      }
      if (a.grade === 6 && a.image_path) g.image_path = a.image_path;
      else if (!g.image_path && a.image_path) g.image_path = a.image_path;
      g.byGrade[a.grade] = a;
    }
    return sortRingFamiliesOfficial(Array.from(map.values()));
  }, [accessories]);

  const set1 = slot.set1Id || "set_2";
  const set2 = slot.set2Id || set1;
  const setObj1 = gearSets.find((g) => g.id === set1);
  const setObj2 = gearSets.find((g) => g.id === set2);
  const isFourSet = set1 === set2;

  const w1Spec = WEAPON_MAIN_OPTIONS.find((o) => o.key === slot.weaponMain1) || WEAPON_MAIN_OPTIONS[0];
  const w2Spec = WEAPON_MAIN_OPTIONS.find((o) => o.key === slot.weaponMain2) || WEAPON_MAIN_OPTIONS[1];
  const a1Spec = ARMOR_MAIN_OPTIONS.find((o) => o.key === slot.armorMain1) || ARMOR_MAIN_OPTIONS[0];
  const a2Spec = ARMOR_MAIN_OPTIONS.find((o) => o.key === slot.armorMain2) || ARMOR_MAIN_OPTIONS[1];
  const compactSubs = useMemo(() => ensureValidSubs(slot.compactSubOptions), [slot.compactSubOptions]);
  const distributedPieces = useMemo(
    () => distributeSubOptionsAcross4Pieces(compactSubs),
    [compactSubs]
  );

  const exEquipped = slot.exclusiveEquipped !== false;
  const exOptions = useMemo(
    () =>
      slot.exclusiveOptions && slot.exclusiveOptions.length === 4
        ? slot.exclusiveOptions
        : createDefaultExclusiveOptions(hero.role),
    [slot.exclusiveOptions, hero.role]
  );

  const mainRingFam = ringFamilies.find((r) => r.base_name === slot.mainAccId);
  const refRingFam = ringFamilies.find((r) => r.base_name === slot.refAccId);
  const mainGrade = slot.mainAccGrade || 6;
  const refGrade = slot.refAccGrade || 6;
  const mainRingAcc = mainRingFam?.byGrade[mainGrade] || null;
  const refRingAcc = refRingFam?.byGrade[refGrade] || null;

  const computed = useMemo(() => {
    const formDetail = formsList?.find((f) => f.form === slot.form) || formsList?.[0] || null;
    if (!formDetail) return null;

    const subTotals: SubOptionTotals = { ...EMPTY_SUB_OPTIONS };
    for (const o of compactSubs) {
      const sp = GEAR_SUB_OPTION_SPECS.find((x) => x.key === o.key);
      if (sp) subTotals[o.key] += sp.perRoll * (o.count || 0);
    }

    const parsedPotentials = safeJson<PotentialsData>(formDetail.potentials_json, {
      stage_rules: [],
      levels: [],
    });
    const maxPotLv = maxPotentialLevel(parsedPotentials, slot.transcendence);
    const resolvedPot = slot.potentials
      ? {
          attack: Math.min(Math.max(0, slot.potentials.attack || 0), maxPotLv),
          defense: Math.min(Math.max(0, slot.potentials.defense || 0), maxPotLv),
          hp: Math.min(Math.max(0, slot.potentials.hp || 0), maxPotLv),
        }
      : { attack: maxPotLv, defense: maxPotLv, hp: maxPotLv };

    const equippedMainAccId = mainRingFam?.byGrade[mainGrade]?.id || "";
    const calc = calculateFinalHeroStats({
      weaponType: hero.weapon_type,
      baseStats: safeJson<Record<string, number | null>>(formDetail.base_stats_json, {}),
      transcendenceStats: safeJson<TranscendenceEntry[]>(formDetail.transcendence_json, []),
      potentials: parsedPotentials,
      transcendence: slot.transcendence,
      potentialSelections: resolvedPot,
      loadout: {
        weapons: [
          { setId: set1, mainOptionKey: w1Spec.key, mainOptionValue: w1Spec.defaultValue },
          { setId: set1, mainOptionKey: w2Spec.key, mainOptionValue: w2Spec.defaultValue },
        ],
        armors: [
          { setId: set2, mainOptionKey: a1Spec.key, mainOptionValue: a1Spec.defaultValue },
          { setId: set2, mainOptionKey: a2Spec.key, mainOptionValue: a2Spec.defaultValue },
        ],
        subOptions: subTotals,
        mainAccessoryId: equippedMainAccId,
        refinedAccessoryId: "",
        petId: "",
        petSkillLevel: 3,
        petPotentials: [
          { statKey: "", value: 0 },
          { statKey: "", value: 0 },
          { statKey: "", value: 0 },
          { statKey: "", value: 0 },
        ],
        heroRole: hero.role,
        exclusiveEquipped: exEquipped,
        exclusiveOptions: exOptions,
      },
      gearSets,
      accessories,
      pets,
      applyAccessoryBaseOnly: true,
    });

    return {
      finalStats: calc.finalStats,
      atkKey: calc.attackField,
      atkLabel: calc.attackField === "magic_attack" ? "마법 공격력" : "물리 공격력",
    };
  }, [
    formsList,
    slot.form,
    slot.transcendence,
    slot.potentials,
    compactSubs,
    mainRingFam,
    mainGrade,
    hero.weapon_type,
    hero.role,
    set1,
    set2,
    w1Spec,
    w2Spec,
    a1Spec,
    a2Spec,
    exEquipped,
    exOptions,
    gearSets,
    accessories,
    pets,
  ]);

  const heroFormObj = hero.forms?.find((f) => f.form === slot.form) || hero.forms?.[0];
  const heroSkills = useMemo(() => {
    const source: CachedHeroSkill[] = fullSkills.length > 0 ? fullSkills : hero.skills || [];
    return source
      .filter((sk) => !heroFormObj || sk.form_id === heroFormObj.id)
      .sort((a, b) => skillSlotOrder(a.slot, a.kind) - skillSlotOrder(b.slot, b.kind));
  }, [fullSkills, hero.skills, heroFormObj]);

  const selectedSkillObj =
    selectedDetail?.kind === "skill"
      ? heroSkills.find((s) => s.id === selectedDetail.skillId) || null
      : null;

  const isMagic = (computed?.atkKey || (hero.weapon_type === 102 ? "magic_attack" : "physical_attack")) === "magic_attack";
  const isSupportOrTank = hero.role === "방어형" || hero.role === "지원형";
  const roleStyle = getHeroRoleStyle(hero.role);

  const leftStats: Array<{ key: HeroStatRowKey; icon: string; label: string; val: number | null; suffix: string }> = [
    {
      key: "attack",
      icon: "/icons/stat-swords.png",
      label: computed?.atkLabel || (isMagic ? "마법 공격력" : "물리 공격력"),
      val: computed ? computed.finalStats[computed.atkKey] ?? null : null,
      suffix: "",
    },
    { key: "defense", icon: "/icons/stat-shield.png", label: "방어력", val: computed ? computed.finalStats.defense ?? null : null, suffix: "" },
    { key: "hp", icon: "/icons/stat-heart.png", label: "생명력", val: computed ? computed.finalStats.hp ?? null : null, suffix: "" },
    { key: "speed", icon: "/icons/stat-speed.png", label: "속공", val: computed ? computed.finalStats.speed ?? null : null, suffix: "" },
    { key: "crit_rate", icon: "/icons/stat-crit.png", label: "치명타 확률", val: computed ? computed.finalStats.crit_rate ?? null : null, suffix: "%" },
    { key: "crit_damage", icon: "/icons/stat-critDamage.png", label: "치명타 피해", val: computed ? computed.finalStats.crit_damage ?? null : null, suffix: "%" },
    { key: "weak_attack_rate", icon: "/icons/stat-target.png", label: "약점 공격 확률", val: computed ? computed.finalStats.weak_attack_rate ?? null : null, suffix: "%" },
    { key: "block_rate", icon: "/icons/stat-block.png", label: "막기 확률", val: computed ? computed.finalStats.block_rate ?? null : null, suffix: "%" },
  ];

  const rightStats: Array<{ key: HeroStatRowKey; icon: string; label: string; val: number | null; suffix: string }> = [
    { key: "effect_hit", icon: "/icons/stat-stars.png", label: "효과 적중", val: computed ? computed.finalStats.effect_hit ?? null : null, suffix: "%" },
    { key: "effect_resist", icon: "/icons/stat-resist.png", label: "효과 저항", val: computed ? computed.finalStats.effect_resist ?? null : null, suffix: "%" },
    { key: "damage_reduction", icon: "/icons/stat-reduce.png", label: "받는 피해 감소", val: computed ? computed.finalStats.damage_reduction ?? null : null, suffix: "%" },
    { key: "damage_amplification", icon: "/icons/stat-amplify.png", label: "피해 증폭", val: computed ? computed.finalStats.damage_amplification ?? null : null, suffix: "%" },
    { key: "shred", icon: "/icons/stat-shred.png", label: "파쇄", val: computed ? computed.finalStats.shred ?? 0 : null, suffix: "%" },
    { key: "resilience", icon: "/icons/stat-resilience.png", label: "탄성", val: computed ? computed.finalStats.resilience ?? 0 : null, suffix: "%" },
    { key: "regeneration", icon: "/icons/stat-regen.png", label: "재생", val: computed ? computed.finalStats.regeneration ?? 0 : null, suffix: "%" },
  ];

  const w1Info = getRaidGearInfo(setObj1?.name || "선봉장", "weapon", isMagic);
  const a1Info = getRaidGearInfo(setObj2?.name || setObj1?.name || "선봉장", "armor", isMagic);

  const gearTileData: Record<
    "weapon1" | "weapon2" | "armor1" | "armor2",
    {
      kind: "weapon" | "armor";
      iconPath: string;
      itemName: string;
      setObj: GearSetItem | undefined;
      mainSpec: typeof w1Spec;
      subs: DistributedSubLine[];
    }
  > = {
    weapon1: {
      kind: "weapon",
      iconPath: w1Info.iconPath,
      itemName: w1Info.itemName,
      setObj: setObj1,
      mainSpec: w1Spec,
      subs: distributedPieces[0],
    },
    weapon2: {
      kind: "weapon",
      iconPath: w1Info.iconPath,
      itemName: w1Info.itemName,
      setObj: setObj1,
      mainSpec: w2Spec,
      subs: distributedPieces[1],
    },
    armor1: {
      kind: "armor",
      iconPath: a1Info.iconPath,
      itemName: a1Info.itemName,
      setObj: setObj2,
      mainSpec: a1Spec,
      subs: distributedPieces[2],
    },
    armor2: {
      kind: "armor",
      iconPath: a1Info.iconPath,
      itemName: a1Info.itemName,
      setObj: setObj2,
      mainSpec: a2Spec,
      subs: distributedPieces[3],
    },
  };

  const toggleEquipDetail = (slotKey: EquipSlotKey) => {
    setSelectedDetail((prev) =>
      prev?.kind === "equip" && prev.slotKey === slotKey ? null : { kind: "equip", slotKey }
    );
  };

  const renderGearTile = (slotKey: "weapon1" | "weapon2" | "armor1" | "armor2") => {
    const info = gearTileData[slotKey];
    const isSel = selectedDetail?.kind === "equip" && selectedDetail.slotKey === slotKey;
    return (
      <button
        key={slotKey}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggleEquipDetail(slotKey);
        }}
        className={`relative w-[58px] h-[58px] rounded-[6px] border shadow-[0_2px_4px_rgba(0,0,0,.5)] cursor-pointer overflow-visible select-none hover:brightness-110 transition ${
          isSel ? "border-amber-200 ring-2 ring-amber-300 scale-105" : "border-[#ffd27a]/80"
        }`}
        style={{ background: `url("${gradeBg("Item_GradeBG04.png")}") center / cover` }}
      >
        {/* 인게임 장비 칸 비율(사용자 2026-12-09 18:00Z 캡처): 그림은 칸을 꽉 채우고 살짝 위로, 왼쪽 위 ⁘ · 왼쪽 세트 칸 · 오른쪽 +15 · 아래 별 6개 */}
        <span className="absolute inset-0 rounded-[6px] overflow-hidden">
          <img
            src={info.iconPath}
            alt={info.itemName}
            className="absolute left-[2%] top-[-4%] w-[100%] h-[100%] object-contain"
          />
        </span>
        <GearSlotDots />
        {info.setObj && <GearSetBadge setName={info.setObj.name} className="absolute left-0 top-[55%] w-[25%] aspect-square" />}
        <GearPlus15 />
        <GearStarStrip />
      </button>
    );
  };

  const displayRingFam = mainRingFam || refRingFam;
  const displayRingGrade = mainRingFam ? mainGrade : refGrade;
  const displayRingAcc = mainRingAcc || refRingAcc;
  const ringStyle = displayRingFam ? ringRarityFrame(displayRingFam.category) : null;

  return (
    <div
      onClick={() => {
        if (selectedDetail) setSelectedDetail(null);
        else onClose();
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
      {/* 인게임 영웅 상세 팝업 재구성 (사용자 2026-12-09): 판·별·LV 알약·스킬 띠·장비 칸은 드라이브 04_UI 조각(/sim-ui/hero-info/) */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (selectedDetail) setSelectedDetail(null);
        }}
        className="w-full max-w-[700px] text-white relative shadow-[0_24px_64px_rgba(0,0,0,0.9)]"
        style={
          drawnInfo
            ? DRAWN_PANEL_STYLE
            : {
                // 판 = UI-PopUP_06_Sprite_86 (왼쪽 위·오른쪽 아래가 크게 둥근 잎 모양, 연갈색 테두리) 9분할
                borderStyle: "solid",
                borderWidth: 0,
                borderImage: `url("${HI}Atl_UI-PopUP_06_Sprite_86.png") 58 fill / 46px stretch`,
                borderRadius: 46,
              }
        }
      >
        {/* 머리: 초상화 · 소속 · 이름 · 역할 · LV · 별 */}
        <div className="pl-6 pr-5 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className="relative w-[96px] h-[96px] overflow-hidden shrink-0 shadow-[0_2px_8px_rgba(0,0,0,.6)]"
              style={{ borderRadius: "19px 4px 19px 4px" }}
            >
              <HeroIcon
                name={hero.name}
                role=""
                rarityLabel={hero.rarity_label}
                img={heroPortraitSrc(heroPortraits, hero.id, hero.image_path, heroFormObj?.id)}
                ingameBg
                rarityCode={hero.rarity_code}
                className="w-full h-full"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="text-[15px] font-semibold text-[#d9d2c8] leading-tight truncate">
                {hero.faction || hero.rarity_label}
              </div>
              <div className="text-[25px] font-extrabold tracking-tight text-white leading-tight truncate">
                {hero.name}
              </div>
              <div className="flex items-center gap-2 pt-1">
                {HERO_ROLE_ICONS[hero.role] ? (
                  <img src={HERO_ROLE_ICONS[hero.role]} alt={hero.role} title={hero.role} className="w-[24px] h-[24px] shrink-0" />
                ) : (
                  <span className={`w-[22px] h-[22px] rounded text-[10px] font-bold grid place-items-center ${roleStyle.bg}`}>
                    {roleStyle.icon}
                  </span>
                )}
                {/* LV 알약 = UI-Kit_01_Sprite_164 (검정 + 얇은 갈색 테두리) */}
                <span
                  className="inline-flex items-center px-3.5 h-[27px] text-[15px] font-extrabold leading-none tabular-nums"
                  style={
                    drawnInfo
                      ? DRAWN_PILL_STYLE
                      : {
                          borderStyle: "solid",
                          borderWidth: 0,
                          borderImage: `url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") 23 fill / 13px stretch`,
                        }
                  }
                >
                  <span className="text-white">LV.30</span>
                  <span className="text-[#a3e635]">+5</span>
                </span>
                <TranscendStars transcendence={slot.transcendence} awakened={slot.form === "각성"} />
              </div>
            </div>
          </div>

          {/* 닫기 = 오른쪽 위 원형 버튼 판 HeroInfoMain_01_Sprite_27 */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            title="닫기"
            className="relative w-[46px] h-[46px] grid place-items-center shrink-0 hover:brightness-125 transition"
          >
            {drawnInfo ? (
              <DrawnCloseRing className="absolute inset-0 w-full h-full" />
            ) : (
              <img src={`${HI}Atl_HeroInfoMain_01_Sprite_27.png`} alt="" className="absolute inset-0 w-full h-full" />
            )}
            <X className="relative w-5 h-5 text-[#efe1aa]" strokeWidth={3} />
          </button>
        </div>

        {/* 스탯 15줄: 인게임처럼 끝이 둥근 검정 줄 + 흰 아이콘(검정 테두리 그대로, 색 반전 안 함) */}
        <div className="px-5 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-x-3">
          {[leftStats, rightStats].map((col, ci) => (
            <div key={ci} className="space-y-[4px]">
              {col.map((st) => {
                const { display, excess } = formatCappedStatValue(st.key, st.val, st.suffix);
                return (
                  <div
                    key={st.key}
                    title={excess > 0 ? `실제 합산 +${excess}% (상한 100% 초과분)` : undefined}
                    className="flex items-center justify-between gap-2 pl-2.5 pr-3.5 h-[31px] rounded-full bg-[#1a1918]"
                  >
                    <span className="flex items-center gap-2 text-[15px] font-bold text-[#efe9e1] truncate">
                      <img src={st.icon} alt="" className="w-[22px] h-[22px] object-contain shrink-0" />
                      <span className="truncate">{st.label}</span>
                    </span>
                    <span className="text-[16px] font-bold text-white tabular-nums shrink-0">
                      {computed ? display : "..."}
                      {excess > 0 && (
                        <span className="ml-1 text-[10px] font-semibold text-amber-300">▲{excess}%</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* 아래 2칸: 스킬 / 장비 */}
        <div className="px-5 pb-6 pt-1 grid grid-cols-1 md:grid-cols-2 gap-3 items-stretch">
          {/* 스킬 — 머리 띠 = UI-Kit_01_Sprite_236 (별 무늬 회색 띠) */}
          <div className="rounded-[10px] bg-black/25 relative flex flex-col overflow-hidden">
            <div
              className="h-[34px] grid place-items-center text-[16px] font-bold text-[#f3ede5]"
              style={
                drawnInfo
                  ? drawnBandStyle()
                  : {
                      borderStyle: "solid",
                      borderWidth: 0,
                      borderImage: `url("${HI}Atl_UI-Kit_01_Sprite_236.png") 30 62 fill / 17px 34px stretch`,
                      backgroundColor: "rgba(140,134,128,.55)",
                    }
              }
            >
              스킬
            </div>
            <div className="flex-1 px-2 py-5 flex items-center justify-center gap-[7px]">
              {heroSkills.map((sk) => {
                const isAwk = sk.kind.includes("각성") || sk.slot === "awakening";
                const isSel = selectedDetail?.kind === "skill" && selectedDetail.skillId === sk.id;
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedDetail((prev) =>
                        prev?.kind === "skill" && prev.skillId === sk.id
                          ? null
                          : { kind: "skill", skillId: sk.id }
                      );
                    }}
                    title={`${sk.name} — 클릭하여 상세 정보 보기`}
                    className={`relative w-[56px] h-[56px] rounded-[7px] cursor-pointer transition hover:scale-105 shrink-0 ${
                      isSel ? "ring-2 ring-amber-300 scale-105 shadow-lg" : ""
                    }`}
                  >
                    <span className="absolute inset-0 rounded-[7px] overflow-hidden border border-[#5a534c] bg-[#2a2520]">
                      {sk.icon_path ? (
                        <img src={sk.icon_path} alt={sk.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="w-full h-full grid place-items-center text-[10px] font-bold text-slate-200 p-0.5 text-center">
                          {sk.name.slice(0, 4)}
                        </span>
                      )}
                    </span>
                    {/* 각성기 보라 테두리 = Item/BG/UI-Item_SelectChange02 */}
                    {isAwk && (
                      <span
                        className="absolute -inset-[3px] pointer-events-none"
                        style={
                          drawnInfo
                            ? { border: "2.5px solid #c9a6ff", borderRadius: 9, boxShadow: "0 0 6px rgba(190,140,255,.8), inset 0 0 3px rgba(190,140,255,.6)" }
                            : {
                                borderStyle: "solid",
                                borderWidth: 0,
                                borderImage: `url("${HI}Atl_UI-Item_SelectChange02.png") 12 / 7px stretch`,
                                filter: "hue-rotate(28deg) saturate(1.6)",
                              }
                        }
                      />
                    )}
                    {/* 스킬 강화 표시 = UI-Kit/Tex_Icon_Enchance_On */}
                    {drawnInfo ? (
                      <DrawnEnhance className="absolute -top-[5px] -left-[5px] w-[22px] h-[22px] pointer-events-none drop-shadow" />
                    ) : (
                      <img
                        src={`${HI}Tex_Icon_Enchance_On.png`}
                        alt=""
                        className="absolute -top-[5px] -left-[5px] w-[22px] h-[22px] pointer-events-none drop-shadow"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 장비 — 머리 = 길드전(공격) 띠 모양: 붉은 성 칸(GuildWar_Sprite_19 + Guild_03_Sprite_11) · 팀 이름 · 세트 칸 */}
          <div className="rounded-[10px] bg-black/25 relative flex flex-col overflow-hidden">
            <div className="h-[34px] flex items-center justify-between gap-2 pr-2 bg-black/35">
              <span className="flex items-center gap-2 min-w-0 h-full">
                <span
                  className="relative h-full w-[38px] grid place-items-center shrink-0"
                  style={drawnInfo ? DRAWN_GUILDWAR_STYLE : { background: `url("${HI}Atl_GuildWar_Sprite_19.png") left center / cover` }}
                >
                  {drawnInfo ? (
                    <DrawnCastle className="w-[22px] h-[22px]" />
                  ) : (
                    <img src={`${HI}Atl_Guild_03_Sprite_11.png`} alt="" className="w-[22px] h-[22px] object-contain" />
                  )}
                </span>
                <span className="text-[15px] font-bold text-[#f0708c] truncate">{team.teamLabel}</span>
              </span>
              {setObj1 && (
                <GearSetBadge
                  setName={setObj1.name}
                  title={isFourSet ? `${setObj1.name} 4세트` : `${setObj1.name} 2 + ${setObj2?.name || ""} 2`}
                  className="w-[26px] h-[26px] shrink-0"
                />
              )}
            </div>

            <div className="flex-1 px-3 py-3.5 flex items-center justify-center gap-3">
              {/* 왼쪽 원형 칸 = HeroInfoMain_01_Sprite_15 + 영웅 실루엣(TeamDeck_03_Sprite_26) / 장비 톱니(HeroInfoMain_01_Icon4) — 인게임 모양만 */}
              <div className="flex flex-col gap-3 shrink-0">
                {[`/sim-ui/Atl_TeamDeck_03_Sprite_26.png`, `${HI}Atl_HeroInfoMain_01_Icon4.png`].map((ic, i) => (
                  <span
                    key={ic}
                    title={i === 0 ? "장비" : "장비 설정"}
                    className="relative w-[50px] h-[50px] grid place-items-center"
                  >
                    {drawnInfo ? (
                      <span className="absolute inset-0 opacity-90" style={DRAWN_ROUND_SLOT_STYLE} />
                    ) : (
                      <img src={`${HI}Atl_HeroInfoMain_01_Sprite_15.png`} alt="" className="absolute inset-0 w-full h-full opacity-80" />
                    )}
                    <span className="absolute inset-0 rounded-full border border-white/25" />
                    {drawnInfo ? (
                      i === 0 ? (
                        <DrawnHeroSilhouette className="relative w-[28px] h-[28px] opacity-90" />
                      ) : (
                        <DrawnGearCog className="relative w-[28px] h-[28px] opacity-90" />
                      )
                    ) : (
                      <img src={ic} alt="" className="relative w-[30px] h-[30px] object-contain opacity-90" />
                    )}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-x-2.5 gap-y-2.5">
                {renderGearTile("weapon1")}
                {renderGearTile("armor1")}

                {/* Ring Tile */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (displayRingFam) toggleEquipDetail("ring");
                  }}
                  className={`relative w-[58px] h-[58px] rounded-[6px] border cursor-pointer overflow-visible select-none hover:brightness-110 transition ${
                    selectedDetail?.kind === "equip" && selectedDetail.slotKey === "ring"
                      ? "border-amber-200 ring-2 ring-amber-300 scale-105"
                      : displayRingFam && ringStyle
                      ? "border-[#ffd27a]/80 shadow-[0_2px_4px_rgba(0,0,0,.5)]"
                      : "border-white/15 bg-[#161412] opacity-55 cursor-default"
                  }`}
                  style={displayRingFam ? { background: `url("${gradeBg(ringGradeBg(displayRingFam.category))}") center / cover` } : undefined}
                >
                  {displayRingFam?.byGrade[displayRingGrade]?.image_path || displayRingFam?.image_path ? (
                    <span className="absolute inset-0 rounded-[6px] overflow-hidden">
                      <img
                        src={displayRingFam.byGrade[displayRingGrade]?.image_path || displayRingFam.image_path}
                        alt={displayRingFam.base_name}
                        className="absolute left-[2%] top-[-4%] w-full h-full object-contain"
                      />
                    </span>
                  ) : (
                    <div className="w-full h-full grid place-items-center">
                      <Gem className="w-5 h-5 text-slate-600" />
                    </div>
                  )}
                  {displayRingFam && ringStyle && (
                    <>
                      {/* 세공 표시: 인게임처럼 왼쪽 아래 동그라미+마름모, 세공한 반지 등급 색 (사용자 2026-12-10) */}
                      {refRingFam && (
                        <RingRefineMark
                          category={refRingFam.category}
                          title={`세공: ${ringRarityName(refRingFam.category)} ${refRingFam.base_name}`}
                          className="absolute left-[1%] top-[55%] w-[19%] h-[19%] drop-shadow-[0_1px_1px_rgba(0,0,0,.6)]"
                        />
                      )}
                      <GearPlus15 />
                      <GearStarStrip />
                    </>
                  )}
                </button>

                {renderGearTile("weapon2")}
                {renderGearTile("armor2")}

                {/* Exclusive Equipment Tile — Hero Portrait */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleEquipDetail("exclusive");
                  }}
                  className={`relative w-[58px] h-[58px] rounded-[6px] border overflow-hidden cursor-pointer select-none hover:brightness-110 transition shadow-[0_2px_4px_rgba(0,0,0,.5)] ${
                    selectedDetail?.kind === "equip" && selectedDetail.slotKey === "exclusive"
                      ? "border-amber-200 ring-2 ring-amber-300 scale-105"
                      : exEquipped
                      ? "border-[#ffd27a]/80"
                      : "border-white/15 opacity-45"
                  }`}
                  // 영웅 사진 뒤 = 장비 칸과 같은 주황 무늬 배경 (사용자 2026-12-10)
                  style={{ background: `url("${gradeBg("Item_GradeBG04.png")}") center / cover` }}
                >
                  {hero.image_path ? (
                    <HeroPortraitImg heroId={hero.id} fallback={hero.image_path} alt={`${hero.name} 전용장비`} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-[10px] font-bold">
                      {hero.name}
                    </div>
                  )}
                  {/* 이름 띠: 인게임처럼 얇고 반투명 (사용자 2026-12-10: 높이 처음의 75%) */}
                  <div className="absolute inset-x-0 bottom-0 bg-black/40 h-[16.5%] flex items-center justify-center text-[8px] leading-none font-bold text-white truncate px-0.5 [text-shadow:0_0_2px_rgba(0,0,0,.9)]">
                    {hero.name}
                  </div>
                  {exEquipped && <GearPlus15 className="bottom-[19%]" />}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ====================================================================
         * CLICK-OPEN INTERACTIVE POPUP OVERLAYS (Scrollable, Click-Outside Closes)
         * ==================================================================== */}
        {selectedSkillObj && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute left-1/2 -translate-x-1/2 bottom-[198px] z-50 w-[720px] max-w-[94vw] max-h-[415px] overflow-y-auto rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.9)] border-2 border-[#c7bdb1] bg-[#f8f9fb] text-slate-900"
          >
            {/* 위 안내 글 띠는 뺌 (사용자 2026-12-09 17:57Z), 닫기 버튼만 오른쪽 위에 */}
            <button
              type="button"
              onClick={() => setSelectedDetail(null)}
              title="닫기"
              className="sticky top-2 float-right mr-2 z-10 w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 text-white grid place-items-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div className="p-2">
              <SkillCardDisplay
                skill={{
                  id: selectedSkillObj.id,
                  slot: selectedSkillObj.slot,
                  kind: selectedSkillObj.kind,
                  name: selectedSkillObj.name,
                  cooldown_seconds: selectedSkillObj.cooldown_seconds,
                  awakening_gauge_cost: selectedSkillObj.awakening_gauge_cost,
                  icon_path: selectedSkillObj.icon_path,
                  raw_excerpt: selectedSkillObj.raw_excerpt || "",
                  review_status: selectedSkillObj.review_status || "parsed",
                }}
                components={safeJson<SkillCompItem[]>(selectedSkillObj.components_json, [])}
                effectGlossary={effectGlossary}
                transcendence={slot.transcendence}
                isEditing={false}
                onToggleEdit={() => {}}
                hideEditButton={true}
              />
            </div>
          </div>
        )}

        {selectedDetail?.kind === "equip" &&
          (selectedDetail.slotKey === "weapon1" ||
            selectedDetail.slotKey === "weapon2" ||
            selectedDetail.slotKey === "armor1" ||
            selectedDetail.slotKey === "armor2") &&
          (() => {
            const g = gearTileData[selectedDetail.slotKey];
            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-4 bottom-[206px] z-50 w-[345px] max-w-[92vw] max-h-[72vh] overflow-y-auto rounded-xl bg-[#272320] border-2 border-[#7b6c5e] shadow-[0_20px_54px_rgba(0,0,0,0.94)] text-left"
              >
                <div className="p-3 bg-[#1e1b18] border-b border-white/10 flex items-start gap-3">
                  <div className="relative w-16 h-16 rounded-md border-[1.5px] border-[#f2c45a] bg-gradient-to-b from-[#d89832]/45 via-[#8e5b18]/55 to-[#3d2509] shrink-0">
                    <img src={g.iconPath} alt={g.itemName} className="w-full h-full object-contain p-1" />
                    {g.setObj && (
                      <span className="absolute bottom-1 left-0.5 w-4 h-4 rounded-[3px] bg-[#3a1632]/95 border border-fuchsia-300/80 grid place-items-center">
                        <img src={getGearSetIconPath(g.setObj.name)} alt="" className="w-3 h-3 object-contain" />
                      </span>
                    )}
                    <span className="absolute bottom-0.5 right-0.5 text-[11px] font-bold text-[#a3e635]">
                      +15
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[13.5px] font-bold text-white truncate">
                      {g.itemName}
                      <span className="text-[#a3e635]">+15</span>
                    </div>
                    {g.kind === "weapon" ? (
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#e2dad1] px-1">
                        <span>{isMagic ? "마법 공격력" : "물리 공격력"}</span>
                        <span className="font-bold text-white">{GEAR_MAX_FIXED.weaponAtk}</span>
                      </div>
                    ) : (
                      <div className="space-y-0.5 text-[12.5px] font-semibold text-[#e2dad1] px-1">
                        <div className="flex items-center justify-between">
                          <span>방어력</span>
                          <span className="font-bold text-white">{GEAR_MAX_FIXED.armorDef}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>생명력</span>
                          <span className="font-bold text-white">
                            {GEAR_MAX_FIXED.armorHp.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-full bg-[#5b538a]/90 text-[12.5px] font-bold text-white">
                      <span className="flex items-center gap-1.5 truncate">
                        <img
                          src={g.mainSpec.iconPath}
                          alt=""
                          className="w-4 h-4 object-contain brightness-0 invert"
                        />
                        <span className="truncate">{g.mainSpec.label}</span>
                      </span>
                      <span className="shrink-0">
                        {g.mainSpec.defaultValue}
                        {g.mainSpec.unit}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-[#f2eee7] text-[#272320] space-y-1.5 text-[12.5px] font-semibold">
                  {g.subs.map((line) => {
                    const sp = GEAR_SUB_OPTION_SPECS.find((x) => x.key === line.key);
                    if (!sp) return null;
                    const val = sp.perRoll * line.rolls;
                    return (
                      <div key={line.key} className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <img src={sp.iconPath} alt="" className="w-4 h-4 object-contain opacity-85" />
                          <span>{sp.label}</span>
                        </span>
                        <span className="flex items-center gap-1.5 font-bold tabular-nums shrink-0">
                          <span>
                            {val}
                            {sp.unit}
                          </span>
                          {line.enhCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-sm bg-[#b92e4e] text-white text-[10.5px] font-bold leading-tight">
                              {line.enhCount}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}

                  {g.setObj && (
                    <div className="pt-2 mt-2 border-t border-[#d6cfc4] space-y-1">
                      <div className="flex items-center gap-1.5 font-bold text-[#8f2e62] text-[12.5px]">
                        <span className="w-4 h-4 rounded-[3px] bg-[#3a1632] border border-fuchsia-300/80 grid place-items-center shrink-0">
                          <img src={getGearSetIconPath(g.setObj.name)} alt="" className="w-3 h-3 object-contain" />
                        </span>
                        <span>{g.setObj.name}</span>
                      </div>
                      <div className="text-[11.5px] text-slate-600 pl-1">
                        2세트: {g.setObj.two_set_text}
                      </div>
                      <div
                        className={`text-[11.5px] px-2 py-1 rounded ${
                          isFourSet
                            ? "bg-[#ab4f78] text-white font-bold"
                            : "text-slate-600 pl-1"
                        }`}
                      >
                        4세트: {g.setObj.four_set_text.replace(/\r?\n/g, " / ")}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

        {selectedDetail?.kind === "equip" &&
          selectedDetail.slotKey === "ring" &&
          displayRingFam && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-4 bottom-[206px] z-50 w-[345px] max-w-[92vw] max-h-[72vh] overflow-y-auto rounded-xl bg-[#272320] border-2 border-[#7b6c5e] shadow-[0_20px_54px_rgba(0,0,0,0.94)] text-left"
            >
              <div className="p-3 bg-[#1e1b18] border-b border-white/10 space-y-2.5">
                <div className="flex items-start gap-3">
                  <div className={`relative w-16 h-16 rounded-md border-[1.5px] shrink-0 ${ringStyle?.tile || ""}`}>
                    {(displayRingFam.byGrade[displayRingGrade]?.image_path || displayRingFam.image_path) && (
                      <img
                        src={displayRingFam.byGrade[displayRingGrade]?.image_path || displayRingFam.image_path}
                        alt=""
                        className="w-full h-full object-contain p-1"
                      />
                    )}
                    {refRingFam && (
                      <RingRefineMark category={refRingFam.category} className="absolute bottom-1 left-1 w-3.5 h-3.5" />
                    )}
                    <span className="absolute bottom-0.5 right-0.5 text-[11px] font-bold text-[#a3e635]">
                      +15
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[13.5px] font-bold text-white truncate">
                      {mainRingAcc ? mainRingAcc.name : `${displayRingGrade}성 ${displayRingFam.base_name}`}
                      <span className="text-[#a3e635]">+15</span>
                    </div>
                    <div className="text-[12.5px] font-semibold text-[#ede6de] leading-snug whitespace-pre-line">
                      ✦ {displayRingAcc?.effect_text_6star || displayRingFam.category}
                    </div>
                  </div>
                </div>

                {refRingFam && refRingAcc && (
                  <div className="p-2.5 rounded-lg bg-[#2b251f] border border-amber-400/40 flex items-start gap-2 text-[12px]">
                    <RingRefineMark category={refRingFam.category} className="mt-0.5 w-3.5 h-3.5 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[11.5px] font-bold text-amber-300">
                        세공 옵션 · {refRingAcc.name}
                      </div>
                      <div className="text-[#f3ede5] font-semibold leading-snug whitespace-pre-line">
                        {refRingAcc.effect_text_6star}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-3 bg-[#f2eee7] text-[#272320] space-y-1.5 text-[12.5px] font-semibold">
                {[
                  { icon: "/icons/stat-swordsPercent.png", label: "모든 공격력(%)" },
                  { icon: "/icons/stat-shieldPercent.png", label: "방어력(%)" },
                  { icon: "/icons/stat-heartPercent.png", label: "생명력(%)" },
                ].map((bs) => {
                  const pctVal = displayRingGrade === 6 ? 10 : displayRingGrade === 5 ? 7 : 5;
                  return (
                    <div key={bs.label} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <img src={bs.icon} alt="" className="w-4 h-4 object-contain opacity-85" />
                        <span>{bs.label}</span>
                      </span>
                      <span className="font-bold">{pctVal}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

        {selectedDetail?.kind === "equip" && selectedDetail.slotKey === "exclusive" && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute right-4 bottom-[206px] z-50 w-[335px] max-w-[92vw] max-h-[72vh] overflow-y-auto rounded-xl bg-[#272320] border-2 border-[#7b6c5e] shadow-[0_20px_54px_rgba(0,0,0,0.94)] text-left"
          >
            <div className="p-3 bg-[#1e1b18] border-b border-white/10 flex items-start gap-3">
              <div className="relative w-16 h-16 rounded-md border-[1.5px] border-rose-300 bg-gradient-to-b from-rose-500/65 via-pink-700/75 to-rose-950 overflow-hidden shrink-0">
                {hero.image_path && (
                  <HeroPortraitImg heroId={hero.id} fallback={hero.image_path} alt="" className="w-full h-full object-cover" />
                )}
                <div className="absolute inset-x-0 bottom-0 bg-black/85 text-center text-[9px] font-bold text-rose-100">
                  {hero.name}
                </div>
                {exEquipped && (
                  <span className="absolute bottom-[14px] right-0.5 text-[11px] font-bold text-[#a3e635]">
                    +15
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-[13.5px] font-bold text-white truncate">
                  {hero.name}의 전용장비
                  {exEquipped && <span className="text-[#a3e635]">+15</span>}
                </div>
                {exEquipped ? (
                  isSupportOrTank ? (
                    <div className="space-y-0.5 text-[12.5px] font-semibold text-[#e2dad1]">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1">
                          <Shield className="w-3.5 h-3.5" /> 방어력
                        </span>
                        <span className="font-bold text-white">{GEAR_MAX_FIXED.exclusiveDef}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>♥ 생명력</span>
                        <span className="font-bold text-white">{GEAR_MAX_FIXED.exclusiveHp}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[12.5px] font-semibold text-[#e2dad1]">
                      <span>{isMagic ? "마법 공격력" : "물리 공격력"}</span>
                      <span className="font-bold text-white">{GEAR_MAX_FIXED.exclusiveAtk}</span>
                    </div>
                  )
                ) : (
                  <div className="text-[12px] text-slate-400">전용장비 미장착</div>
                )}
              </div>
            </div>

            {exEquipped && (
              <div className="p-3 bg-[#f2eee7] text-[#272320] space-y-1.5 text-[12.5px] font-semibold">
                <div className="px-2.5 py-0.5 rounded-full bg-[#5b7c87] text-white text-[11px] font-bold inline-flex items-center gap-1">
                  전용 옵션
                </div>
                <div className="text-[11.5px] font-bold text-slate-700">
                  [{hero.name} 장착 시 적용]
                </div>
                {exOptions.map((eo, eIdx) => {
                  const sp = EXCLUSIVE_EQUIP_OPTION_SPECS.find((x) => x.key === eo.key);
                  if (!sp) return null;
                  const tier = eo.tier || "전설";
                  const val = sp.values[tier];
                  const starColor =
                    tier === "전설"
                      ? "text-amber-500"
                      : tier === "희귀"
                      ? "text-sky-500"
                      : "text-emerald-600";
                  return (
                    <div key={eIdx} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <span className={`text-base leading-none ${starColor}`}>✦</span>
                        <span>{sp.label.replace("(%)", "")}</span>
                      </span>
                      <span className="font-bold">{val}%</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
