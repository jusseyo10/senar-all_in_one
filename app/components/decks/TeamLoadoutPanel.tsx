"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Gem,
  Minus,
  PawPrint,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import type { HeroGearPresetsByHero, HeroGearPresetSlot } from "@/app/api/heroes/gear-presets/route";
import HeroStatTable, { formatCappedStatValue, HeroStatRowKey } from "@/components/heroes/HeroStatTable";
import {
  AccessoryItem,
  ARMOR_MAIN_OPTIONS,
  calculateFinalHeroStats,
  computeGearSubTotals,
  createDefaultExclusiveOptions,
  createDefaultLoadout,
  distributeCompactSubsTo4Gear,
  EMPTY_SUB_OPTIONS,
  EXCLUSIVE_EQUIP_OPTION_SPECS,
  ExclusiveEquipOptionSlot,
  ExclusiveEquipStatKey,
  ExclusiveEquipTier,
  GEAR_MAX_FIXED,
  GEAR_SET_ORDER,
  GEAR_SUB_OPTION_SPECS,
  GearMainOptionPreset,
  GearSetItem,
  getGearSetIconPath,
  getStatIconPath,
  getSubOptionCountBounds,
  isValidSubOptionCounts,
  maxPotentialLevel,
  normalizeSubOptionCounts,
  PetItem,
  PetPotentialSlot,
  PotentialsData,
  SubOptionTotals,
  TranscendenceEntry,
  WEAPON_MAIN_OPTIONS,
} from "@/lib/growth";
import {
  CompactSubOption,
  GuideHeroSlot,
  GuideTeamConfig,
  ReserveHeroLoadout,
  ReservePetConfig,
  sortHeroesOfficial,
  sortRingFamiliesOfficial,
  swapSlotHeroWithReserve,
  swapTeamPetWithReserve,
} from "@/lib/guideCatalog";

interface CachedHeroForm {
  form: string;
  base_stats_json: string;
  transcendence_json: string;
  potentials_json: string;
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

function optionKeyToStatRowKey(key: string): HeroStatRowKey | null {
  if (key === "attack_pct" || key === "attack_flat") return "attack";
  if (key === "defense_pct" || key === "defense_flat") return "defense";
  if (key === "hp_pct" || key === "hp_flat") return "hp";
  const direct: HeroStatRowKey[] = [
    "speed",
    "crit_rate",
    "crit_damage",
    "weak_attack_rate",
    "block_rate",
    "effect_hit",
    "effect_resist",
    "damage_reduction",
    "damage_amplification",
    "shred",
    "resilience",
    "regeneration",
  ];
  return direct.includes(key as HeroStatRowKey) ? (key as HeroStatRowKey) : null;
}

/** Rarity backgrounds: Yellow (전설) / Purple (희귀) / Green (고급) / White (일반) */
function ringRarityBg(cat: string): { bg: string; iconColor: string; rarityLabel: string } {
  if (cat.includes("전설 생존")) {
    return {
      bg: "bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border-amber-200",
      iconColor: "text-amber-950",
      rarityLabel: "전설",
    };
  }
  if (cat.includes("특수 패시브")) {
    return {
      bg: "bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-800 border-purple-300",
      iconColor: "text-purple-100",
      rarityLabel: "희귀",
    };
  }
  if (cat.includes("기본 공격")) {
    return {
      bg: "bg-gradient-to-b from-emerald-400 via-emerald-600 to-green-800 border-emerald-300",
      iconColor: "text-emerald-100",
      rarityLabel: "고급",
    };
  }
  return {
    bg: "bg-gradient-to-b from-white via-slate-100 to-slate-200 border-slate-300",
    iconColor: "text-slate-600",
    rarityLabel: "일반",
  };
}

function petRarityBg(rarity: string | undefined): string {
  if (rarity === "전설") return "bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 border-amber-300";
  if (rarity === "희귀") return "bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-800 border-purple-300";
  if (rarity === "고급") return "bg-gradient-to-b from-emerald-400 via-emerald-600 to-green-800 border-emerald-300";
  return "bg-gradient-to-b from-slate-200 via-slate-300 to-slate-500 border-slate-300";
}

/** Light, harmonious tier styling for Exclusive Equipment so it blends seamlessly with the light hero card */
function exclusiveTierLightStyle(tier: ExclusiveEquipTier): {
  rowBg: string;
  selectBadge: string;
  valText: string;
  darkSummaryChip: string;
  diamondColor: string;
} {
  if (tier === "전설") {
    return {
      rowBg: "bg-amber-50/75 border-amber-200/90",
      selectBadge: "bg-amber-100/90 text-amber-900 border-amber-300",
      valText: "text-amber-900",
      darkSummaryChip: "bg-amber-400/15 text-amber-200 border-amber-300/35",
      diamondColor: "text-amber-400",
    };
  }
  if (tier === "희귀") {
    return {
      rowBg: "bg-sky-50/75 border-sky-200/90",
      selectBadge: "bg-sky-100/90 text-sky-900 border-sky-300",
      valText: "text-sky-900",
      darkSummaryChip: "bg-sky-400/15 text-sky-200 border-sky-300/35",
      diamondColor: "text-sky-400",
    };
  }
  return {
    rowBg: "bg-emerald-50/75 border-emerald-200/90",
    selectBadge: "bg-emerald-100/90 text-emerald-900 border-emerald-300",
    valText: "text-emerald-900",
    darkSummaryChip: "bg-emerald-400/15 text-emerald-200 border-emerald-300/35",
    diamondColor: "text-emerald-400",
  };
}

type ActiveSlotPopover =
  | { slotIdx: number; kind: "set"; twoPlusTwo: boolean }
  | {
      slotIdx: number;
      kind: "main";
      field: "weaponMain1" | "weaponMain2" | "armorMain1" | "armorMain2";
      slotTitle: string;
    }
  | { slotIdx: number; kind: "ring"; target: "main" | "ref" }
  | { slotIdx: number; kind: "reserve_hero" }
  | { slotIdx: -1; kind: "reserve_pet" }
  | null;

export default function TeamLoadoutPanel({
  team,
  heroes,
  gearSets,
  accessories,
  pets,
  onUpdateTeam,
  onOpenPetModal,
}: {
  team: GuideTeamConfig;
  heroes: HeroListItem[];
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
  onUpdateTeam: (updater: (t: GuideTeamConfig) => GuideTeamConfig) => void;
  onOpenPetModal: () => void;
}) {
  const [heroFormsCache, setHeroFormsCache] = useState<Record<string, CachedHeroForm[]>>({});
  const fetchingRef = useRef<Set<string>>(new Set());

  const [isDetailExpanded, setIsDetailExpanded] = useState<boolean>(true);
  const [activePopover, setActivePopover] = useState<ActiveSlotPopover>(null);
  const [ringCatFilter, setRingCatFilter] = useState<string>("전체");
  const [reserveSearch, setReserveSearch] = useState<string>("");
  const [gearPresetsByHero, setGearPresetsByHero] = useState<HeroGearPresetsByHero>({});
  const [previewPreset, setPreviewPreset] = useState<{ slotIdx: number; preset: HeroGearPresetSlot } | null>(null);
  const subHoldRef = useRef<{ timer: number; interval: number; didRepeat: boolean }>({
    timer: 0,
    interval: 0,
    didRepeat: false,
  });

  const stopSubHold = () => {
    if (subHoldRef.current.timer) {
      window.clearTimeout(subHoldRef.current.timer);
      subHoldRef.current.timer = 0;
    }
    if (subHoldRef.current.interval) {
      window.clearInterval(subHoldRef.current.interval);
      subHoldRef.current.interval = 0;
    }
  };

  const stepTeamSub = (slotIdx: number, subIdx: number, delta: number) => {
    updateSlot(slotIdx, (s) => {
      const subs = ensureValidSubs(s.compactSubOptions);
      if (!subs[subIdx]) return s;
      const test = subs.map((x) => x.count);
      test[subIdx] += delta;
      if (!isValidSubOptionCounts(test)) {
        stopSubHold();
        return s;
      }
      const next = [...subs];
      next[subIdx] = { ...subs[subIdx], count: test[subIdx] };
      return { ...s, compactSubOptions: next };
    });
  };

  const startSubHold = (slotIdx: number, subIdx: number, delta: number) => {
    stopSubHold();
    subHoldRef.current.didRepeat = false;
    subHoldRef.current.timer = window.setTimeout(() => {
      subHoldRef.current.didRepeat = true;
      stepTeamSub(slotIdx, subIdx, delta);
      subHoldRef.current.interval = window.setInterval(() => {
        stepTeamSub(slotIdx, subIdx, delta);
      }, 65);
    }, 320);
  };

  useEffect(() => stopSubHold, []);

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

  const orderedHeroes = useMemo(() => sortHeroesOfficial(heroes), [heroes]);

  const heroMap = useMemo(() => {
    const m = new Map<string, HeroListItem>();
    heroes.forEach((h) => m.set(h.id, h));
    return m;
  }, [heroes]);

  const orderedGearSets = useMemo(() => {
    const byName = new Map(gearSets.map((g) => [g.name, g]));
    const ordered: GearSetItem[] = [];
    for (const nm of GEAR_SET_ORDER) {
      const found = byName.get(nm);
      if (found) ordered.push(found);
    }
    for (const g of gearSets) {
      if (!ordered.some((o) => o.id === g.id)) ordered.push(g);
    }
    return ordered;
  }, [gearSets]);

  const slottedEntries = useMemo(
    () =>
      team.slots
        .map((sl, idx) => ({ sl, idx, hero: heroMap.get(sl.heroId) || null }))
        .filter((x) => x.hero !== null) as Array<{
        sl: GuideHeroSlot;
        idx: number;
        hero: HeroListItem;
      }>,
    [team.slots, heroMap]
  );

  useEffect(() => {
    for (const { hero } of slottedEntries) {
      if (heroFormsCache[hero.id] || fetchingRef.current.has(hero.id)) continue;
      fetchingRef.current.add(hero.id);
      fetch(`/api/heroes/${hero.id}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ forms?: CachedHeroForm[] }>) : null))
        .then((data) => {
          if (data?.forms) {
            setHeroFormsCache((prev) => ({ ...prev, [hero.id]: data.forms! }));
          }
        })
        .catch(() => {})
        .finally(() => fetchingRef.current.delete(hero.id));
    }
  }, [slottedEntries, heroFormsCache]);

  const ringFamilies = useMemo(() => {
    const map = new Map<
      string,
      {
        base_name: string;
        category: string;
        image_path: string;
        byGrade: Record<number, AccessoryItem>;
      }
    >();
    for (const a of accessories) {
      let g = map.get(a.base_name);
      if (!g) {
        g = {
          base_name: a.base_name,
          category: a.category,
          image_path: a.image_path || "",
          byGrade: {},
        };
        map.set(a.base_name, g);
      }
      if (a.grade === 6 && a.image_path) g.image_path = a.image_path;
      else if (!g.image_path && a.image_path) g.image_path = a.image_path;
      g.byGrade[a.grade] = a;
    }
    return sortRingFamiliesOfficial(Array.from(map.values()));
  }, [accessories]);

  const matchedPet = useMemo(
    () => pets.find((p) => p.name === team.petName) || null,
    [pets, team.petName]
  );

  function updateSlot(slotIdx: number, updater: (sl: GuideHeroSlot) => GuideHeroSlot) {
    onUpdateTeam((t) => {
      const next = [...t.slots];
      next[slotIdx] = updater(next[slotIdx]);
      return { ...t, slots: next };
    });
  }

  // Pre-compute final stats, exclusive options, and stat investment weights for each slotted hero
  const computedHeroes = useMemo(() => {
    return slottedEntries.map(({ sl, idx, hero }) => {
      const set1 = sl.set1Id || "set_6";
      const set2 = sl.set2Id || set1;
      const setObj1 = orderedGearSets.find((g) => g.id === set1) || orderedGearSets[5];
      const setObj2 = orderedGearSets.find((g) => g.id === set2) || setObj1;
      const isFourSet = !setObj2 || setObj1?.id === setObj2?.id;

      const w1Key = sl.weaponMain1 || "crit_rate";
      const w2Key = sl.weaponMain2 || "crit_damage";
      const a1Key = sl.armorMain1 || "damage_reduction";
      const a2Key = sl.armorMain2 || "hp_pct";

      const w1Spec = WEAPON_MAIN_OPTIONS.find((o) => o.key === w1Key) || WEAPON_MAIN_OPTIONS[1];
      const w2Spec = WEAPON_MAIN_OPTIONS.find((o) => o.key === w2Key) || WEAPON_MAIN_OPTIONS[2];
      const a1Spec = ARMOR_MAIN_OPTIONS.find((o) => o.key === a1Key) || ARMOR_MAIN_OPTIONS[0];
      const a2Spec = ARMOR_MAIN_OPTIONS.find((o) => o.key === a2Key) || ARMOR_MAIN_OPTIONS[6];

      const compactSubs = ensureValidSubs(sl.compactSubOptions);
      const exEquipped = sl.exclusiveEquipped !== false;
      const exOptions = sl.exclusiveOptions || createDefaultExclusiveOptions(hero.role);

      // Compute investment points per stat row:
      // - MainSubWeights: strictly from Main Options (+6pt each) + Sub-Options (+count pt each)
      // - statWeights: Main + Sub + Exclusive Equipment tuning options (+2/+3/+4pt)
      const mainSubWeights: Partial<Record<HeroStatRowKey, number>> = {};
      const statWeights: Partial<Record<HeroStatRowKey, number>> = {};

      const addMainSubWeight = (rawKey: string, pts: number) => {
        const rk = optionKeyToStatRowKey(rawKey);
        if (!rk || pts <= 0) return;
        mainSubWeights[rk] = (mainSubWeights[rk] || 0) + pts;
        statWeights[rk] = (statWeights[rk] || 0) + pts;
      };

      // Main options: +6 pts each
      for (const mk of [w1Spec.key, w2Spec.key, a1Spec.key, a2Spec.key]) {
        addMainSubWeight(mk, 6);
      }
      // Sub-options: +count pts each
      for (const sub of compactSubs) {
        addMainSubWeight(sub.key, sub.count || 0);
      }
      // Exclusive equipment tuning options: 고급 +2 / 희귀 +3 / 전설 +4
      if (exEquipped) {
        for (const eo of exOptions) {
          if (!eo?.key) continue;
          const rk = optionKeyToStatRowKey(eo.key);
          if (!rk) continue;
          const tPts = eo.tier === "전설" ? 4 : eo.tier === "희귀" ? 3 : 2;
          statWeights[rk] = (statWeights[rk] || 0) + tPts;
        }
      }
      // Gear set bonuses (converted to sub-roll equivalents)
      if (set1 || set2) {
        const setCounts = new Map<string, number>();
        if (set1) setCounts.set(set1, (setCounts.get(set1) || 0) + 2);
        if (set2) setCounts.set(set2, (setCounts.get(set2) || 0) + 2);
        for (const [sid, cnt] of setCounts.entries()) {
          const gs = orderedGearSets.find((g) => g.id === sid);
          if (!gs) continue;
          const statsMap = cnt >= 4 ? gs.four_set_stats : cnt >= 2 ? gs.two_set_stats : null;
          if (!statsMap) continue;
          for (const [sk, sv] of Object.entries(statsMap)) {
            if (!sv) continue;
            const rk = optionKeyToStatRowKey(sk);
            if (!rk) continue;
            const subSpec = GEAR_SUB_OPTION_SPECS.find((sp) => sp.key === sk);
            const pts = Math.max(2, Math.round(sv / (subSpec?.perRoll || 4)));
            statWeights[rk] = (statWeights[rk] || 0) + pts;
          }
        }
      }

      const formsList = heroFormsCache[hero.id];
      const formDetail = formsList?.find((f) => f.form === sl.form) || formsList?.[0] || null;

      let lobbyStats: Record<string, number> | null = null;
      let atkLabel = hero.weapon_type === 102 ? "마법 공격력" : "물리 공격력";
      let atkKey = hero.weapon_type === 102 ? "magic_attack" : "physical_attack";
      let maxPotLv = 0;
      let potLevels: PotentialsData["levels"] = [];
      let resolvedPot = { attack: 0, defense: 0, hp: 0 };

      if (formDetail) {
        const subTotals: SubOptionTotals = { ...EMPTY_SUB_OPTIONS };
        for (const o of compactSubs) {
          const sp = GEAR_SUB_OPTION_SPECS.find((x) => x.key === o.key);
          if (sp) subTotals[o.key] += sp.perRoll * (o.count || 0);
        }

        const parsedPotentials = safeJson<PotentialsData>(formDetail.potentials_json, {
          stage_rules: [],
          levels: [],
        });
        maxPotLv = maxPotentialLevel(parsedPotentials, sl.transcendence);
        potLevels = parsedPotentials.levels || [];
        resolvedPot = sl.potentials
          ? {
              attack: Math.min(Math.max(0, sl.potentials.attack || 0), maxPotLv),
              defense: Math.min(Math.max(0, sl.potentials.defense || 0), maxPotLv),
              hp: Math.min(Math.max(0, sl.potentials.hp || 0), maxPotLv),
            }
          : { attack: maxPotLv, defense: maxPotLv, hp: maxPotLv };

        const equippedMainAccId =
          ringFamilies.find((r) => r.base_name === sl.mainAccId)?.byGrade[sl.mainAccGrade || 6]
            ?.id || "";

        const calc = calculateFinalHeroStats({
          weaponType: hero.weapon_type,
          baseStats: safeJson<Record<string, number | null>>(formDetail.base_stats_json, {}),
          transcendenceStats: safeJson<TranscendenceEntry[]>(formDetail.transcendence_json, []),
          potentials: parsedPotentials,
          transcendence: sl.transcendence,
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
        lobbyStats = calc.finalStats;
        atkKey = calc.attackField;
        atkLabel = calc.attackField === "magic_attack" ? "마법 공격력" : "물리 공격력";
      }

      return {
        sl,
        idx,
        hero,
        set1,
        set2,
        setObj1,
        setObj2,
        isFourSet,
        w1Key,
        w2Key,
        a1Key,
        a2Key,
        w1Spec,
        w2Spec,
        a1Spec,
        a2Spec,
        compactSubs,
        exEquipped,
        exOptions,
        mainSubWeights,
        statWeights,
        lobbyStats,
        atkLabel,
        atkKey,
        maxPotLv,
        potLevels,
        resolvedPot,
      };
    });
  }, [slottedEntries, orderedGearSets, heroFormsCache, gearSets, accessories, pets, ringFamilies]);

  const petPotentials: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot] =
    team.petPotentials || [
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
    ];
  const petPotChoices = matchedPet?.rarity === "전설" ? [7, 9, 11, 13, 15, 18] : [3, 4, 5, 6, 8, 10];
  const petMaxPot = petPotChoices[petPotChoices.length - 1];

  return (
    <div className="panel-card p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            {team.teamLabel} 통합 스탯 & 장비 · 전용장비 세팅 보드
          </h3>
          <span className="hidden sm:inline text-[11px] text-slate-500">
            (장비·전용장비·반지 기본스탯·초월 풀잠재 실시간 합산 · 반지 고유효과·펫 버프는 인게임 전투 진입 시 적용)
          </span>
        </div>

        {/* Collapse / Expand Detail Board Toggle for Pure Guide Viewing */}
        <button
          type="button"
          onClick={() => setIsDetailExpanded((prev) => !prev)}
          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
            isDetailExpanded
              ? "bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300"
              : "bg-[#17263d] hover:bg-[#223859] text-[#efcf8d] border-[#17263d] shadow-xs"
          }`}
        >
          {isDetailExpanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              세부 세팅 보드 접기 (공략 감상 모드)
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              세부 세팅 보드 펼치기 (스탯·장비·전용장비 편집)
            </>
          )}
        </button>
      </div>

      {/* ========================================================================
       * AT-A-GLANCE VISUAL TEAM BUILD SUMMARY BAR
       * (일정 이상 선택된 주/부옵션 최종 스탯을 선택 비중 내림차순으로 표시!)
       * ======================================================================== */}
      {computedHeroes.length > 0 && (
        <div className="rounded-2xl bg-[#1a1e2d] border border-slate-700/80 p-4 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#efcf8d] flex items-center gap-1.5">
              ✦ 한눈에 보는 {team.teamLabel} 장비 · 전용장비 · 장신구 · 주요 투자 최종 스탯 요약
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {matchedPet && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-xs font-semibold text-amber-200">
                  {matchedPet.image_path && (
                    <img src={matchedPet.image_path} alt={matchedPet.name} className="w-4 h-4 object-contain" />
                  )}
                  동행 펫: {matchedPet.name} ({team.petSkillLevel}강)
                </span>
              )}
              {(team.reservePets || []).map((rp, rpIdx) => {
                const rpMeta = pets.find((p) => p.name === rp.petName);
                return (
                  <button
                    key={`${rp.petName}-${rpIdx}`}
                    type="button"
                    onClick={() => onUpdateTeam((t) => swapTeamPetWithReserve(t, rpIdx))}
                    title={`클릭 시 주력 펫을 '${rp.petName} (${rp.petSkillLevel}강)'(으)로 즉시 교체`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/10 hover:bg-amber-400/25 border border-white/20 hover:border-amber-300/60 text-xs font-medium text-slate-200 hover:text-amber-200 transition"
                  >
                    <ArrowLeftRight className="w-3 h-3 text-amber-300" />
                    {rpMeta?.image_path && (
                      <img src={rpMeta.image_path} alt={rp.petName} className="w-4 h-4 object-contain" />
                    )}
                    <span>예비: {rp.petName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`grid grid-cols-1 md:grid-cols-2 gap-3 ${
              computedHeroes.length <= 3 ? "xl:grid-cols-3" : "xl:grid-cols-5"
            }`}
          >
            {computedHeroes.map((ch) => {
              const {
                sl,
                hero,
                setObj1,
                setObj2,
                isFourSet,
                w1Spec,
                w2Spec,
                a1Spec,
                a2Spec,
                exEquipped,
                exOptions,
                mainSubWeights,
                lobbyStats,
                atkLabel,
                atkKey,
                maxPotLv,
                potLevels,
                resolvedPot,
              } = ch;

              const mFam = ringFamilies.find((r) => r.base_name === sl.mainAccId);
              const rFam = ringFamilies.find((r) => r.base_name === sl.refAccId);
              const mGrade = sl.mainAccGrade || 6;
              const rGrade = sl.refAccGrade || 6;

              // Build sorted list of stats invested above threshold (pts >= 6: at least 1 main option or 6+ sub rolls)
              const STAT_META: Record<
                HeroStatRowKey,
                { label: string; iconPath: string; suffix: string; fieldKey: string }
              > = {
                attack: { label: atkLabel, iconPath: "/icons/stat-swords.png", suffix: "", fieldKey: atkKey },
                defense: { label: "방어력", iconPath: "/icons/stat-shield.png", suffix: "", fieldKey: "defense" },
                hp: { label: "생명력", iconPath: "/icons/stat-heart.png", suffix: "", fieldKey: "hp" },
                speed: { label: "속공", iconPath: "/icons/stat-speed.png", suffix: "", fieldKey: "speed" },
                crit_rate: { label: "치명타 확률", iconPath: "/icons/stat-crit.png", suffix: "%", fieldKey: "crit_rate" },
                crit_damage: { label: "치명타 피해", iconPath: "/icons/stat-critDamage.png", suffix: "%", fieldKey: "crit_damage" },
                weak_attack_rate: { label: "약점 공격 확률", iconPath: "/icons/stat-target.png", suffix: "%", fieldKey: "weak_attack_rate" },
                block_rate: { label: "막기 확률", iconPath: "/icons/stat-block.png", suffix: "%", fieldKey: "block_rate" },
                effect_hit: { label: "효과 적중", iconPath: "/icons/stat-stars.png", suffix: "%", fieldKey: "effect_hit" },
                effect_resist: { label: "효과 저항", iconPath: "/icons/stat-resist.png", suffix: "%", fieldKey: "effect_resist" },
                damage_reduction: { label: "받는 피해 감소", iconPath: "/icons/stat-reduce.png", suffix: "%", fieldKey: "damage_reduction" },
                damage_amplification: { label: "피해 증폭", iconPath: "/icons/stat-amplify.png", suffix: "%", fieldKey: "damage_amplification" },
                shred: { label: "파쇄", iconPath: "/icons/stat-shred.png", suffix: "%", fieldKey: "shred" },
                resilience: { label: "탄성", iconPath: "/icons/stat-resilience.png", suffix: "%", fieldKey: "resilience" },
                regeneration: { label: "재생", iconPath: "/icons/stat-regen.png", suffix: "%", fieldKey: "regeneration" },
              };

              const sortedEntries = (Object.entries(mainSubWeights) as Array<[HeroStatRowKey, number]>)
                .filter(([, pts]) => pts >= 6)
                .sort((a, b) => b[1] - a[1]);

              const displayEntries =
                sortedEntries.length >= 3
                  ? sortedEntries
                  : (Object.entries(mainSubWeights) as Array<[HeroStatRowKey, number]>)
                      .filter(([, pts]) => pts >= 4)
                      .sort((a, b) => b[1] - a[1]);

              const prioritizedStatBadges = displayEntries.map(([rk, pts]) => {
                const meta = STAT_META[rk];
                const rawVal = lobbyStats ? lobbyStats[meta.fieldKey] : null;
                const { display, excess } = formatCappedStatValue(rk, rawVal, meta.suffix);
                return {
                  rowKey: rk,
                  pts,
                  iconPath: meta.iconPath,
                  label: meta.label,
                  display,
                  excess,
                };
              });

              return (
                <div
                  key={`sum-${sl.slot}-${hero.id}`}
                  className="rounded-xl bg-[#24293d] border border-white/10 p-2.5 space-y-2 text-white flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    {/* Hero + Set + Rings Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {hero.image_path && (
                          <img
                            src={hero.image_path}
                            alt={hero.name}
                            className="w-9 h-9 rounded-lg object-cover object-top border border-amber-300/60 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate flex items-center gap-1.5">
                            <span>{hero.name}</span>
                            <span className="text-xs text-amber-300 font-semibold shrink-0">
                              {sl.transcendence}초
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-xs text-amber-100/90 font-medium truncate">
                            {setObj1 && (
                              <img
                                src={getGearSetIconPath(setObj1.name)}
                                alt={setObj1.name}
                                className="w-4 h-4 object-contain shrink-0"
                              />
                            )}
                            {isFourSet ? (
                              <span>{setObj1?.name} 4세트</span>
                            ) : (
                              <span className="flex items-center gap-0.5 truncate">
                                {setObj1?.name} 2 +{" "}
                                {setObj2 && (
                                  <img
                                    src={getGearSetIconPath(setObj2.name)}
                                    alt={setObj2.name}
                                    className="w-4 h-4 object-contain shrink-0"
                                  />
                                )}
                                {setObj2?.name} 2
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Grade-Specific Official Ring Picture Icons */}
                      <div className="flex items-center gap-1 shrink-0">
                        {[
                          { fam: mFam, grade: mGrade, tag: "메인" },
                          { fam: rFam, grade: rGrade, tag: "세공" },
                        ].map((rg, rIdx) => {
                          if (!rg.fam) {
                            return (
                              <div
                                key={rIdx}
                                title={`${rg.tag} 반지 미장착`}
                                className="w-8 h-8 rounded-lg border border-dashed border-slate-600 bg-slate-800/60 grid place-items-center text-[8px] text-slate-500 font-bold"
                              >
                                -
                              </div>
                            );
                          }
                          const st = ringRarityBg(rg.fam.category);
                          const gradeImg = rg.fam.byGrade[rg.grade]?.image_path || rg.fam.image_path;
                          return (
                            <div
                              key={rIdx}
                              title={`${rg.tag}: ${rg.grade}성 ${rg.fam.base_name}`}
                              className={`relative w-8 h-8 rounded-lg border p-0.5 grid place-items-center ${st.bg}`}
                            >
                              {gradeImg ? (
                                <img
                                  src={gradeImg}
                                  alt={rg.fam.base_name}
                                  className="w-full h-full object-contain drop-shadow"
                                />
                              ) : (
                                <Gem className={`w-3.5 h-3.5 ${st.iconColor}`} />
                              )}
                              <span className="absolute -bottom-1 -right-1 px-0.5 rounded bg-black/85 text-[7px] font-black text-amber-300 leading-tight">
                                {rg.grade}★
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 4 Main Options Compact Visual Chips */}
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {[
                        { tag: "무기 1", opt: w1Spec },
                        { tag: "무기 2", opt: w2Spec },
                        { tag: "방어구 1", opt: a1Spec },
                        { tag: "방어구 2", opt: a2Spec },
                      ].map((m, mi) => (
                        <div
                          key={mi}
                          className="flex items-center gap-1.5 px-2 py-1 rounded bg-white/10 text-slate-100 truncate"
                          title={`${m.tag}: ${m.opt.label} +${m.opt.defaultValue}${m.opt.unit}`}
                        >
                          <img
                            src={m.opt.iconPath}
                            alt=""
                            className="w-3.5 h-3.5 object-contain invert opacity-90 shrink-0"
                          />
                          <span className="truncate font-medium">{m.opt.label}</span>
                        </div>
                      ))}
                    </div>

                    {/* Exclusive Equipment 4 Tuning Options (Cohesive Compact Chips) */}
                    {exEquipped && (
                      <div className="pt-1.5 border-t border-white/10 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
                          <span>전용장비 +15</span>
                          <span className="text-slate-300 font-medium">
                            {hero.role === "방어형" || hero.role === "지원형"
                              ? "방어력+153 · 생명력+883"
                              : `${atkLabel}+247`}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {exOptions.map((eo, eIdx) => {
                            if (!eo?.key) return null;
                            const sp = EXCLUSIVE_EQUIP_OPTION_SPECS.find((x) => x.key === eo.key);
                            if (!sp) return null;
                            const val = sp.values[eo.tier || "전설"];
                            const tst = exclusiveTierLightStyle(eo.tier || "전설");
                            return (
                              <span
                                key={eIdx}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium ${tst.darkSummaryChip}`}
                              >
                                <span className={tst.diamondColor}>✦</span>
                                {sp.label.replace("(%)", "")} {val}%
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Prioritized Main/Sub Final Stats (Sorted by Investment Descending!) */}
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="text-[11px] font-medium text-slate-400">
                      주요 투자 최종 스탯 (선택 비중 순)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {prioritizedStatBadges.map((b) => (
                        <span
                          key={b.rowKey}
                          title={`투자 비중 ${b.pts}pt`}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-indigo-500/25 border border-indigo-300/35 text-xs font-medium text-white"
                        >
                          <img
                            src={b.iconPath}
                            alt=""
                            className="w-3.5 h-3.5 object-contain invert opacity-90 shrink-0"
                          />
                          <span>{b.label}</span>
                          <span className="text-amber-300 font-bold tabular-nums">
                            {b.display}
                          </span>
                          {b.excess > 0 && (
                            <span className="text-[10px] font-semibold text-orange-300">
                              ▲{b.excess}%
                            </span>
                          )}
                        </span>
                      ))}
                    </div>

                    {(sl.reserveHeroes || []).length > 0 && (
                      <div className="pt-1.5 mt-1 border-t border-white/10 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-slate-400 shrink-0">예비:</span>
                        {(sl.reserveHeroes || []).map((rh, rIdx) => {
                          const rMeta = heroMap.get(rh.heroId);
                          if (!rMeta) return null;
                          return (
                            <button
                              key={`${rh.heroId}-${rIdx}`}
                              type="button"
                              onClick={() => updateSlot(ch.idx, (cur) => swapSlotHeroWithReserve(cur, rIdx))}
                              title={`클릭 시 '${rMeta.name} (${rh.transcendence}초)' 세팅으로 즉시 교체`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/10 hover:bg-amber-400/25 border border-white/15 hover:border-amber-300/60 text-[11px] font-semibold text-slate-200 hover:text-amber-200 transition"
                            >
                              <ArrowLeftRight className="w-3 h-3 text-amber-300" />
                              {rMeta.image_path && (
                                <img
                                  src={rMeta.image_path}
                                  alt={rMeta.name}
                                  className="w-4 h-4 rounded-full object-cover object-top"
                                />
                              )}
                              <span>{rMeta.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================================
       * COLLAPSIBLE DETAIL EDITING BOARD (공략 감상 시 접어둘 수 있는 세부 세팅 보드)
       * ======================================================================== */}
      {isDetailExpanded && (
        <div className="space-y-3">
          {/* Progressive Single-Hue Gradient Intensity Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
            <span className="font-extrabold text-slate-700">
              스탯창 집중도 그라데이션 안내 (주옵·부옵·전용장비 선택 비중이 높을수록 색이 점점 진해집니다)
            </span>
            <div className="flex items-center gap-1.5 font-extrabold text-[10px]">
              <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-500">
                미선택
              </span>
              <span
                className="px-2 py-0.5 rounded-full border text-slate-800"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, rgba(79,70,229,0.14) 0%, rgba(99,102,241,0.06) 100%)",
                  borderColor: "rgba(79,70,229,0.32)",
                }}
              >
                소량
              </span>
              <span
                className="px-2 py-0.5 rounded-full border text-indigo-950"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, rgba(79,70,229,0.25) 0%, rgba(99,102,241,0.13) 100%)",
                  borderColor: "rgba(79,70,229,0.50)",
                }}
              >
                중간
              </span>
              <span
                className="px-2 py-0.5 rounded-full border text-indigo-950"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, rgba(79,70,229,0.42) 0%, rgba(99,102,241,0.23) 100%)",
                  borderColor: "rgba(79,70,229,0.80)",
                }}
              >
                핵심 집중
              </span>
            </div>
          </div>

          {/* 3-Column × 2-Row Grid: Row 1 = Heroes 1~3, Row 2 = Heroes 4~5 + Pet Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 items-start">
            {computedHeroes.map((ch) => {
              const {
                sl,
                idx,
                hero,
                set1,
                set2,
                setObj1,
                setObj2,
                isFourSet,
                w1Key,
                w2Key,
                a1Key,
                a2Key,
                w1Spec,
                w2Spec,
                a1Spec,
                a2Spec,
                compactSubs,
                exEquipped,
                exOptions,
                statWeights,
                lobbyStats,
                atkLabel,
                atkKey,
                maxPotLv,
                potLevels,
                resolvedPot,
              } = ch;

              const hasAwk = hero.forms?.some((f) => f.form === "각성");
              const countsArr = compactSubs.map((o) => o.count);
              const totalCount = countsArr.reduce((s, c) => s + c, 0);
              const enhCount = Math.max(0, totalCount - 16);
              const isSupportOrTank = hero.role === "방어형" || hero.role === "지원형";

              const mainRingFam = ringFamilies.find((r) => r.base_name === sl.mainAccId);
              const refRingFam = ringFamilies.find((r) => r.base_name === sl.refAccId);

              const isSetOpenHere = activePopover?.slotIdx === idx && activePopover.kind === "set";
              const isMainOpenHere = activePopover?.slotIdx === idx && activePopover.kind === "main";
              const isRingOpenHere = activePopover?.slotIdx === idx && activePopover.kind === "ring";

              return (
                <div
                  key={`${sl.slot}-${hero.id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-xs flex flex-col justify-between"
                >
                  {/* Card Header: Hero Portrait + Name + Form/Transcendence */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {hero.image_path && (
                        <img
                          src={hero.image_path}
                          alt={hero.name}
                          className="w-11 h-11 rounded-xl object-cover object-top border border-slate-300 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-black text-slate-900 truncate flex items-center gap-1.5">
                          <span>{hero.name}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              sl.position === "전열"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {sl.position}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-slate-400">
                          LV.30 +5 · {hero.role}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={sl.form}
                        disabled={!hasAwk}
                        onChange={(e) => updateSlot(idx, (s) => ({ ...s, form: e.target.value }))}
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold"
                      >
                        <option value="6성">6성</option>
                        {hasAwk && <option value="각성">각성</option>}
                      </select>
                      <select
                        value={sl.transcendence}
                        onChange={(e) =>
                          updateSlot(idx, (s) => ({ ...s, transcendence: Number(e.target.value) }))
                        }
                        className="px-2 py-1 rounded-lg border border-slate-200 bg-indigo-50 text-[11px] font-black text-indigo-800"
                      >
                        {Array.from({ length: 13 }, (_, n) => (
                          <option key={n} value={n}>
                            {n}초월
                          </option>
                        ))}
                      </select>
                      {sl.form !== "각성" && (
                        <select
                          value={sl.skillEnhanced === false ? "off" : "on"}
                          onChange={(e) => updateSlot(idx, (s) => ({ ...s, skillEnhanced: e.target.value === "on" }))}
                          title="6성 스킬 강화 효과 적용 (각성은 항상 적용)"
                          className="px-2 py-1 rounded-lg border border-slate-200 bg-emerald-50 text-[11px] font-bold text-emerald-800"
                        >
                          <option value="on">스킬 강화</option>
                          <option value="off">강화 안 함</option>
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Substitute / Reserve Heroes Strip (예비 영웅 — 각각의 전체 세팅 보존 및 1클릭 교체) */}
                  {(() => {
                    const reserves = sl.reserveHeroes || [];
                    const isResPickerOpen =
                      activePopover?.slotIdx === idx && activePopover.kind === "reserve_hero";
                    const rq = reserveSearch.trim().toLowerCase();
                    const pickPool = orderedHeroes.filter(
                      (h) =>
                        h.id !== hero.id &&
                        !reserves.some((r) => r.heroId === h.id) &&
                        (!rq || h.name.toLowerCase().includes(rq))
                    );
                    return (
                      <div className="px-2.5 py-1.5 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span className="text-[10px] font-extrabold text-slate-600 inline-flex items-center gap-1">
                            <Users className="w-3 h-3 text-indigo-600" />
                            예비 영웅 ({reserves.length}) · 교체 시 각 세팅 보존
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReserveSearch("");
                              setActivePopover(
                                isResPickerOpen ? null : { slotIdx: idx, kind: "reserve_hero" }
                              );
                            }}
                            className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[10px] font-extrabold inline-flex items-center gap-0.5"
                          >
                            <Plus className="w-2.5 h-2.5" /> 예비 영웅 추가
                          </button>
                        </div>

                        {reserves.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {reserves.map((rh, rIdx) => {
                              const rMeta = heroMap.get(rh.heroId);
                              if (!rMeta) return null;
                              const rSet = orderedGearSets.find((g) => g.id === (rh.set1Id || "set_6"));
                              return (
                                <div
                                  key={`${rh.heroId}-${rIdx}`}
                                  className="inline-flex items-center gap-1 pl-1 pr-1 py-0.5 rounded-lg bg-white border border-indigo-200/90 shadow-2xs text-[10px]"
                                >
                                  {rMeta.image_path && (
                                    <img
                                      src={rMeta.image_path}
                                      alt={rMeta.name}
                                      className="w-5 h-5 rounded-md object-cover object-top shrink-0"
                                    />
                                  )}
                                  <div className="leading-tight pr-0.5">
                                    <div className="font-black text-slate-800 flex items-center gap-1">
                                      <span>{rMeta.name}</span>
                                      <span className="text-[9px] text-indigo-600">{rh.transcendence}초</span>
                                    </div>
                                    <div className="text-[9px] text-slate-400 font-bold">
                                      {rSet ? `${rSet.name}` : rh.gearSet}
                                    </div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => updateSlot(idx, (s) => swapSlotHeroWithReserve(s, rIdx))}
                                    title="이 예비 영웅으로 교체해서 스탯·장비 편집 및 보기"
                                    className="px-1.5 py-0.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[9px] font-extrabold inline-flex items-center gap-0.5 shrink-0"
                                  >
                                    <ArrowLeftRight className="w-2.5 h-2.5" /> 교체
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSlot(idx, (s) => ({
                                        ...s,
                                        reserveHeroes: (s.reserveHeroes || []).filter((_, i) => i !== rIdx),
                                      }))
                                    }
                                    title="예비 영웅 삭제"
                                    className="p-0.5 text-slate-400 hover:text-red-600 shrink-0"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {isResPickerOpen && (
                          <div className="p-2 rounded-xl bg-[#181c28] border border-indigo-400/70 text-white space-y-2 shadow-lg">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-black text-amber-300">
                                슬롯 {sl.slot} ({sl.position}) 대체 예비 영웅 선택
                              </span>
                              <button
                                type="button"
                                onClick={() => setActivePopover(null)}
                                className="p-0.5 text-slate-400 hover:text-white"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="relative">
                              <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                              <input
                                value={reserveSearch}
                                onChange={(e) => setReserveSearch(e.target.value)}
                                placeholder="예비 영웅 검색..."
                                className="w-full pl-6 pr-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-300"
                              />
                            </div>
                            <div className="grid grid-cols-4 gap-1 max-h-44 overflow-y-auto pr-1">
                              {pickPool.slice(0, 40).map((cand) => {
                                const defForm = cand.forms?.some((f) => f.form === "각성")
                                  ? "각성"
                                  : "6성";
                                return (
                                  <button
                                    key={cand.id}
                                    type="button"
                                    onClick={() => {
                                      const newReserve: ReserveHeroLoadout = {
                                        heroId: cand.id,
                                        form: defForm,
                                        transcendence: 6,
                                        gearSet: "선봉장 4세트",
                                        set1Id: "set_2",
                                        set2Id: "set_2",
                                        exclusiveEquipped: true,
                                        exclusiveOptions: createDefaultExclusiveOptions(cand.role),
                                        mainAccId: "",
                                        mainAccGrade: 6,
                                        refAccId: "",
                                        refAccGrade: 6,
                                        note: "",
                                      };
                                      updateSlot(idx, (s) => ({
                                        ...s,
                                        reserveHeroes: [...(s.reserveHeroes || []), newReserve],
                                      }));
                                      setActivePopover(null);
                                    }}
                                    className="flex flex-col items-center p-1 rounded-lg bg-white/10 hover:bg-indigo-500/40 border border-white/10 text-center transition"
                                  >
                                    {cand.image_path ? (
                                      <img
                                        src={cand.image_path}
                                        alt={cand.name}
                                        className="w-9 h-9 rounded-md object-cover object-top"
                                      />
                                    ) : (
                                      <div className="w-9 h-9 rounded-md bg-slate-700 grid place-items-center text-[10px]">
                                        {cand.name.slice(0, 2)}
                                      </div>
                                    )}
                                    <span className="text-[10px] font-bold truncate w-full mt-0.5">
                                      {cand.name}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Hero Potential Sliders (0 / 10 / 20 / 30 horizontal range bars) */}
                  {maxPotLv > 0 && (
                    <div className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-[10px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-600">
                          잠재능력 (0 · 10 · 20 · 30단계 / 현재 최대 Lv.{maxPotLv})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const isAllMax =
                              resolvedPot.attack === maxPotLv &&
                              resolvedPot.defense === maxPotLv &&
                              resolvedPot.hp === maxPotLv;
                            const targetLv = isAllMax ? 0 : maxPotLv;
                            updateSlot(idx, (s) => ({
                              ...s,
                              potentials: {
                                attack: targetLv,
                                defense: targetLv,
                                hp: targetLv,
                              },
                            }));
                          }}
                          className="px-1.5 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[9px] font-extrabold shrink-0"
                        >
                          {resolvedPot.attack === maxPotLv &&
                          resolvedPot.defense === maxPotLv &&
                          resolvedPot.hp === maxPotLv
                            ? "0초기화"
                            : "전체최대"}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { key: "attack" as const, lbl: "공격력", icon: "/icons/stat-swords.png" },
                            { key: "defense" as const, lbl: "방어력", icon: "/icons/stat-shield.png" },
                            { key: "hp" as const, lbl: "생명력", icon: "/icons/stat-heart.png" },
                          ] as const
                        ).map((tr) => {
                          const curLv = Math.min(maxPotLv, Math.round((resolvedPot[tr.key] || 0) / 10) * 10);
                          const bonus =
                            potLevels.find((p) => p.stat_key === tr.key && p.level === curLv)
                              ?.bonus_value || 0;
                          const stepMax = Math.floor(maxPotLv / 10) * 10;
                          return (
                            <div
                              key={tr.key}
                              className="bg-white px-2 py-1 rounded-lg border border-slate-200/90 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="inline-flex items-center gap-1 font-extrabold text-slate-700">
                                  <img
                                    src={tr.icon}
                                    alt=""
                                    className="w-3 h-3 object-contain opacity-75 shrink-0"
                                  />
                                  {tr.lbl}
                                </span>
                                <span className="font-black text-indigo-700 tabular-nums">
                                  {curLv}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={stepMax}
                                step={10}
                                value={curLv}
                                onChange={(e) => {
                                  const nextLv = Number(e.target.value);
                                  updateSlot(idx, (s) => ({
                                    ...s,
                                    potentials: {
                                      ...(s.potentials || resolvedPot),
                                      [tr.key]: nextLv,
                                    },
                                  }));
                                }}
                                className="w-full h-1.5 accent-indigo-600 cursor-pointer"
                              />
                              <div className="flex items-center justify-between text-[9px] text-slate-400 font-bold tabular-nums">
                                <span>0</span>
                                <span className="text-slate-600 font-extrabold">
                                  {bonus > 0 ? `+${bonus.toLocaleString()}` : "+0"}
                                </span>
                                <span>{stepMax}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* In-Game 2-Column Stat Window with Progressive Gradient & 100% Cap ▲ Display */}
                  <HeroStatTable
                    compact
                    statWeights={statWeights}
                    values={{
                      attackLabel: atkLabel,
                      attack: lobbyStats ? Math.round(lobbyStats[atkKey] || 0) : null,
                      defense: lobbyStats ? Math.round(lobbyStats.defense || 0) : null,
                      hp: lobbyStats ? Math.round(lobbyStats.hp || 0) : null,
                      speed: lobbyStats ? lobbyStats.speed : null,
                      crit_rate: lobbyStats ? lobbyStats.crit_rate : null,
                      crit_damage: lobbyStats ? lobbyStats.crit_damage : null,
                      weak_attack_rate: lobbyStats ? lobbyStats.weak_attack_rate : null,
                      block_rate: lobbyStats ? lobbyStats.block_rate : null,
                      effect_hit: lobbyStats ? lobbyStats.effect_hit : null,
                      effect_resist: lobbyStats ? lobbyStats.effect_resist : null,
                      damage_reduction: lobbyStats ? lobbyStats.damage_reduction : null,
                      damage_amplification: lobbyStats ? lobbyStats.damage_amplification : null,
                      shred: lobbyStats ? lobbyStats.shred : null,
                      resilience: lobbyStats ? lobbyStats.resilience : null,
                      regeneration: lobbyStats ? lobbyStats.regeneration : null,
                    }}
                  />

                  {/* ============================================================
                   * UNIFIED SET + VISUAL RING SLOTS + 3×3 MAIN OPTIONS + SUB-OPTS
                   * ============================================================ */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    {/* 추천 장비 프리셋 (영웅 DB 저장 프리셋 1~3) */}
                    {(() => {
                      const hPresets = gearPresetsByHero[hero.id];
                      const presetList = ([1, 2, 3] as const)
                        .map((n) => hPresets?.[n])
                        .filter((p): p is HeroGearPresetSlot => Boolean(p));
                      if (presetList.length === 0) return null;

                      const activePrev =
                        previewPreset?.slotIdx === idx ? previewPreset.preset : null;

                      const computePreview = (p: HeroGearPresetSlot) => {
                        const fd =
                          heroFormsCache[hero.id]?.find((f) => f.form === (sl.form || "6성")) ??
                          heroFormsCache[hero.id]?.[0];
                        if (!fd) return null;
                        const baseStats = safeJson<Record<string, number>>(fd.base_stats_json, {});
                        const lo = createDefaultLoadout();
                        const allSlots = [...lo.weapons, ...lo.armors];
                        allSlots.forEach((s, i) => {
                          const sid = p.slotSets[i] || "";
                          const pg = p.gear[i];
                          if (!sid || !pg) {
                            s.setId = "";
                            s.mainOptionKey = "";
                            s.mainOptionValue = 0;
                            s.subRolls = (s.subRolls ?? []).map((r) => ({ ...r, rolls: 0 })) as typeof s.subRolls;
                            return;
                          }
                          const opts = i < 2 ? WEAPON_MAIN_OPTIONS : ARMOR_MAIN_OPTIONS;
                          const mo = opts.find((o) => o.key === pg.main) || opts[0];
                          s.setId = sid;
                          s.mainOptionKey = mo.key;
                          s.mainOptionValue = mo.defaultValue;
                          s.subRolls = pg.subs.map((x) => ({
                            key: x.key as keyof SubOptionTotals,
                            rolls: x.rolls,
                          })) as typeof s.subRolls;
                        });
                        lo.subOptions =
                          p.compactSubOptions && p.compactSubOptions.length > 0
                            ? computeGearSubTotals(
                                distributeCompactSubsTo4Gear(
                                  p.compactSubOptions.map((c) => ({
                                    key: c.key as keyof SubOptionTotals,
                                    count: c.count,
                                  }))
                                ).map((subRolls, si) => ({
                                  setId: p.slotSets[si] || "",
                                  mainOptionKey: allSlots[si]?.mainOptionKey || "",
                                  mainOptionValue: allSlots[si]?.mainOptionValue || 0,
                                  subRolls: subRolls as typeof allSlots[number]["subRolls"],
                                }))
                              )
                            : computeGearSubTotals(allSlots);
                        lo.exclusiveEquipped = p.exclusiveEquipped;
                        if (Array.isArray(p.exclusiveOptions) && p.exclusiveOptions.length === 4) {
                          lo.exclusiveOptions = p.exclusiveOptions as [
                            ExclusiveEquipOptionSlot,
                            ExclusiveEquipOptionSlot,
                            ExclusiveEquipOptionSlot,
                            ExclusiveEquipOptionSlot
                          ];
                        }
                        lo.heroRole = hero.role;
                        lo.petId = "";
                        lo.petSkillLevel = 3;
                        lo.petPotentials = [
                          { statKey: "", value: 0 },
                          { statKey: "", value: 0 },
                          { statKey: "", value: 0 },
                          { statKey: "", value: 0 },
                        ];
                        const mAcc = accessories.find(
                          (a) => a.base_name === p.acc.main && a.grade === (p.acc.mainG || 6)
                        );
                        const rAcc = accessories.find(
                          (a) => a.base_name === p.acc.ref && a.grade === (p.acc.refG || 6)
                        );
                        lo.mainAccessoryId = mAcc?.id || "";
                        lo.refinedAccessoryId = rAcc?.id || "";
                        const res = calculateFinalHeroStats({
                          weaponType: hero.weapon_type,
                          baseStats,
                          transcendenceStats: safeJson<TranscendenceEntry[]>(fd.transcendence_json, []),
                          potentials: safeJson<PotentialsData>(fd.potentials_json, {} as PotentialsData),
                          transcendence: sl.transcendence,
                          potentialSelections: resolvedPot,
                          loadout: lo,
                          gearSets,
                          accessories,
                          pets,
                          applyAccessoryBaseOnly: true,
                        });
                        const eW = [0, 1].filter((i) => !p.slotSets[i]).length;
                        const eA = [2, 3].filter((i) => !p.slotSets[i]).length;
                        if (eW) res.finalStats[res.attackField] -= eW * GEAR_MAX_FIXED.weaponAtk;
                        if (eA) {
                          res.finalStats.defense -= eA * GEAR_MAX_FIXED.armorDef;
                          res.finalStats.hp -= eA * GEAR_MAX_FIXED.armorHp;
                        }
                        return { baseStats, finalStats: res.finalStats, atkField: res.attackField };
                      };

                      const applyPresetToSlot = (p: HeroGearPresetSlot) => {
                        const s1 = p.slotSets[0] || p.slotSets[1] || "none";
                        const s2 = p.slotSets[2] || p.slotSets[3] || s1;
                        const g1 = orderedGearSets.find((g) => g.id === s1);
                        const g2 = orderedGearSets.find((g) => g.id === s2);
                        const hasAny = p.slotSets.some(Boolean);
                        const gearLabel = !hasAny
                          ? "노템"
                          : s1 === s2 && g1
                          ? `${g1.name} 4세트`
                          : `${g1?.name ?? ""} 2 + ${g2?.name ?? ""} 2`;
                        const compactSubOptions: CompactSubOption[] =
                          p.compactSubOptions && p.compactSubOptions.length > 0
                            ? p.compactSubOptions.map((c) => ({
                                key: c.key as keyof SubOptionTotals,
                                count: c.count,
                              }))
                            : (() => {
                                const subCounts = new Map<keyof SubOptionTotals, number>();
                                p.gear.forEach((g, gi) => {
                                  if (!p.slotSets[gi]) return;
                                  for (const sb of g.subs) {
                                    const k = sb.key as keyof SubOptionTotals;
                                    subCounts.set(k, (subCounts.get(k) || 0) + 1 + (sb.rolls || 0));
                                  }
                                });
                                return Array.from(subCounts.entries()).map(([key, count]) => ({
                                  key,
                                  count,
                                }));
                              })();
                        updateSlot(idx, (prev) => ({
                          ...prev,
                          gearSet: gearLabel,
                          set1Id: s1,
                          set2Id: s2,
                          weaponMain1: p.gear[0]?.main || prev.weaponMain1,
                          weaponMain2: p.gear[1]?.main || prev.weaponMain2,
                          armorMain1: p.gear[2]?.main || prev.armorMain1,
                          armorMain2: p.gear[3]?.main || prev.armorMain2,
                          compactSubOptions,
                          exclusiveEquipped: p.exclusiveEquipped,
                          ...(Array.isArray(p.exclusiveOptions) && p.exclusiveOptions.length === 4
                            ? {
                                exclusiveOptions: p.exclusiveOptions as [
                                  ExclusiveEquipOptionSlot,
                                  ExclusiveEquipOptionSlot,
                                  ExclusiveEquipOptionSlot,
                                  ExclusiveEquipOptionSlot
                                ],
                              }
                            : {}),
                          mainAccId: p.acc.main || "",
                          mainAccGrade: (p.acc.mainG || 6) as 4 | 5 | 6,
                          refAccId: p.acc.ref || "",
                          refAccGrade: (p.acc.refG || 6) as 4 | 5 | 6,
                        }));
                        setPreviewPreset(null);
                      };

                      const prevData = activePrev ? computePreview(activePrev) : null;
                      const statRows: Array<{ key: string; label: string; pct?: boolean }> = prevData
                        ? [
                            {
                              key: prevData.atkField,
                              label: prevData.atkField === "magic_attack" ? "마법 공격력" : "물리 공격력",
                            },
                            { key: "defense", label: "방어력" },
                            { key: "hp", label: "생명력" },
                            { key: "speed", label: "속공" },
                            { key: "crit_rate", label: "치명타 확률", pct: true },
                            { key: "crit_damage", label: "치명타 피해", pct: true },
                            { key: "weak_attack_rate", label: "약점 공격 확률", pct: true },
                            { key: "block_rate", label: "막기 확률", pct: true },
                            { key: "effect_hit", label: "효과 적중", pct: true },
                            { key: "effect_resist", label: "효과 저항", pct: true },
                            { key: "damage_reduction", label: "받는 피해 감소", pct: true },
                          ]
                        : [];

                      return (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="text-[10px] font-bold text-indigo-700 mr-0.5">
                              추천 프리셋:
                            </span>
                            {presetList.map((p) => {
                              const isSel = activePrev?.slot === p.slot;
                              return (
                                <button
                                  key={p.slot}
                                  type="button"
                                  onClick={() =>
                                    setPreviewPreset(isSel ? null : { slotIdx: idx, preset: p })
                                  }
                                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                                    isSel
                                      ? "bg-indigo-600 text-white border-indigo-600"
                                      : "bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100"
                                  }`}
                                >
                                  프리셋 {p.slot} · {p.label}
                                </button>
                              );
                            })}
                          </div>
                          {activePrev && prevData && (
                            <div className="p-2.5 rounded-xl border border-indigo-300 bg-indigo-50/40 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-extrabold text-indigo-900">
                                  프리셋 {activePrev.slot} · {activePrev.label} (상세 스탯 미리보기)
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => applyPresetToSlot(activePrev)}
                                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                                  >
                                    이 프리셋 적용
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewPreset(null)}
                                    className="px-2 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 text-[11px] font-bold"
                                  >
                                    닫기
                                  </button>
                                </div>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 bg-white rounded-lg border border-indigo-100 p-2 text-[11px]">
                                {statRows.map((sr) => {
                                  const tot = Math.round((prevData.finalStats[sr.key] ?? 0) * 10) / 10;
                                  const base = Math.round((prevData.baseStats[sr.key] ?? 0) * 10) / 10;
                                  const add = Math.round((tot - base) * 10) / 10;
                                  const u = sr.pct ? "%" : "";
                                  return (
                                    <div
                                      key={sr.key}
                                      className="flex items-center justify-between py-0.5 border-b border-slate-100 last:border-b-0"
                                    >
                                      <span className="text-slate-600 font-semibold">{sr.label}</span>
                                      <span className="flex items-center gap-2 font-mono">
                                        <b className="text-slate-900">
                                          {sr.pct ? tot : Math.round(tot).toLocaleString()}
                                          {u}
                                        </b>
                                        <span className="text-slate-400 text-[10px]">
                                          ({sr.pct ? base : Math.round(base).toLocaleString()}
                                          {u})
                                        </span>
                                        <span
                                          className={`text-[10px] font-bold ${
                                            add > 0 ? "text-emerald-600" : "text-slate-400"
                                          }`}
                                        >
                                          +{sr.pct ? add : Math.round(add).toLocaleString()}
                                          {u}
                                        </span>
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Row 1: Unified Gear Set Button (left) + 2 Square Ring Picture Tiles (right) */}
                    <div className="flex items-stretch gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setActivePopover(
                            isSetOpenHere
                              ? null
                              : { slotIdx: idx, kind: "set", twoPlusTwo: !isFourSet }
                          )
                        }
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-left transition ${
                          isSetOpenHere
                            ? "bg-[#2c2825] text-white border-[#2c2825] shadow-sm"
                            : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900"
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-[9px] font-bold opacity-60">
                            장비 세트 (무기·방어구 통합)
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold truncate">
                            {setObj1 && (
                              <img
                                src={getGearSetIconPath(setObj1.name)}
                                alt={setObj1.name}
                                className="w-4 h-4 object-contain shrink-0"
                              />
                            )}
                            {isFourSet ? (
                              <span>{setObj1?.name} 4세트</span>
                            ) : (
                              <span className="flex items-center gap-1 truncate">
                                <span>{setObj1?.name} 2세트</span>
                                <span className="opacity-50">+</span>
                                {setObj2 && (
                                  <img
                                    src={getGearSetIconPath(setObj2.name)}
                                    alt={setObj2.name}
                                    className="w-4 h-4 object-contain shrink-0"
                                  />
                                )}
                                <span>{setObj2?.name} 2세트</span>
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-black/10 shrink-0">
                          변경
                        </span>
                      </button>

                      {/* Main Ring & Refined Ring Square Picture Buttons */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(["main", "ref"] as const).map((tgt) => {
                          const fam = tgt === "main" ? mainRingFam : refRingFam;
                          const grade = tgt === "main" ? sl.mainAccGrade || 6 : sl.refAccGrade || 6;
                          const active = isRingOpenHere && activePopover?.target === tgt;
                          const st = fam ? ringRarityBg(fam.category) : null;
                          const gradeImg = fam ? fam.byGrade[grade]?.image_path || fam.image_path : "";
                          return (
                            <button
                              key={tgt}
                              type="button"
                              onClick={() =>
                                setActivePopover(
                                  active ? null : { slotIdx: idx, kind: "ring", target: tgt }
                                )
                              }
                              title={
                                fam
                                  ? `${tgt === "main" ? "메인 장신구" : "세공 장신구"}: ${grade}성 ${fam.base_name} (${fam.byGrade[grade]?.effect_text_6star || ""})`
                                  : `${tgt === "main" ? "메인 장신구" : "세공 장신구"} 선택`
                              }
                              className={`relative w-11 h-11 aspect-square rounded-xl border-2 flex items-center justify-center p-1 transition ${
                                st
                                  ? `${st.bg} ${active ? "ring-2 ring-amber-400 scale-95" : "hover:scale-[1.04]"}`
                                  : active
                                  ? "bg-[#2c2825] border-amber-400 text-amber-300"
                                  : "bg-slate-50 border-dashed border-slate-300 hover:border-amber-400 text-slate-400"
                              }`}
                            >
                              {fam ? (
                                <>
                                  {gradeImg ? (
                                    <img
                                      src={gradeImg}
                                      alt={fam.base_name}
                                      className="w-full h-full object-contain drop-shadow"
                                    />
                                  ) : (
                                    <Gem className={`w-5 h-5 ${st?.iconColor || ""}`} />
                                  )}
                                  <span className="absolute top-0.5 left-0.5 px-1 rounded bg-black/75 text-[8px] font-black text-white leading-tight">
                                    {tgt === "main" ? "주" : "세"}
                                  </span>
                                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-black/85 text-[8px] font-black text-amber-300 leading-tight">
                                    {grade}★
                                  </span>
                                </>
                              ) : (
                                <div className="flex flex-col items-center justify-center leading-none gap-0.5">
                                  <Gem className="w-3.5 h-3.5 opacity-55" />
                                  <span className="text-[8px] font-extrabold">
                                    {tgt === "main" ? "메인" : "세공"}
                                  </span>
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* IN-GAME 3×3 SET PICKER POPOVER (Consistent Compact Font!) */}
                    {isSetOpenHere && activePopover.kind === "set" && (
                      <div className="rounded-xl overflow-hidden border border-[#b7b1a8] bg-[#ebe8e3] shadow-md">
                        <div className="bg-gradient-to-r from-[#8d8a86] via-[#9e9b97] to-[#8d8a86] px-2.5 py-1 flex items-center justify-between text-white">
                          <span className="text-[11px] font-extrabold tracking-wide">세트</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const nextTwo = !activePopover.twoPlusTwo;
                                setActivePopover({ ...activePopover, twoPlusTwo: nextTwo });
                                if (!nextTwo && set1 !== set2) {
                                  const nm1 =
                                    orderedGearSets.find((g) => g.id === set1)?.name || "";
                                  updateSlot(idx, (s) => ({
                                    ...s,
                                    set1Id: set1,
                                    set2Id: set1,
                                    gearSet: `${nm1} 4세트`,
                                  }));
                                }
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition ${
                                activePopover.twoPlusTwo
                                  ? "bg-[#2c2825] text-[#f5d27a] border border-[#f5d27a]/60"
                                  : "bg-black/25 text-white/90 hover:bg-black/40"
                              }`}
                            >
                              {activePopover.twoPlusTwo ? "2+2세트 조합 켜짐" : "2+2세트 조합"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setActivePopover(null)}
                              className="p-0.5 rounded hover:bg-black/20 text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="p-1.5 grid grid-cols-3 gap-1">
                          {orderedGearSets.slice(0, 9).map((gs) => {
                            const checked = activePopover.twoPlusTwo
                              ? set1 === gs.id || set2 === gs.id
                              : set1 === gs.id && set2 === gs.id;
                            return (
                              <button
                                key={gs.id}
                                type="button"
                                onClick={() => {
                                  if (!activePopover.twoPlusTwo) {
                                    updateSlot(idx, (s) => ({
                                      ...s,
                                      set1Id: gs.id,
                                      set2Id: gs.id,
                                      gearSet: `${gs.name} 4세트`,
                                    }));
                                    setActivePopover(null);
                                  } else {
                                    let n1 = set1;
                                    let n2 = set2;
                                    if (n1 === n2) {
                                      n2 = gs.id;
                                    } else if (n1 === gs.id) {
                                      n1 = n2;
                                    } else if (n2 === gs.id) {
                                      n2 = n1;
                                    } else {
                                      n2 = gs.id;
                                    }
                                    const nm1 =
                                      orderedGearSets.find((g) => g.id === n1)?.name || "";
                                    const nm2 =
                                      orderedGearSets.find((g) => g.id === n2)?.name || "";
                                    updateSlot(idx, (s) => ({
                                      ...s,
                                      set1Id: n1,
                                      set2Id: n2,
                                      gearSet: n1 === n2 ? `${nm1} 4세트` : `${nm1}2+${nm2}2`,
                                    }));
                                    if (n1 !== n2) setActivePopover(null);
                                  }
                                }}
                                title={`2세트: ${gs.two_set_text} / 4세트: ${gs.four_set_text}`}
                                className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-[10px] font-extrabold whitespace-nowrap transition ${
                                  checked
                                    ? "bg-[#2c2825] text-white shadow-inner"
                                    : "bg-[#d2cdc6] hover:bg-[#c5bfb7] text-[#4c3f3b]"
                                }`}
                              >
                                <span
                                  className={`w-3 h-3 rounded-[3px] grid place-items-center shrink-0 ${
                                    checked ? "bg-[#3d352e] text-[#f5c869]" : "bg-[#2d2926]"
                                  }`}
                                >
                                  {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                </span>
                                <img
                                  src={getGearSetIconPath(gs.name)}
                                  alt={gs.name}
                                  className="w-4 h-4 object-contain shrink-0"
                                />
                                <span className="truncate">{gs.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* FLUID HALF-SIZE RING DROPDOWN (Same Window Size, Half-Size Tiles, Auto-Fill Columns!) */}
                    {isRingOpenHere && activePopover.kind === "ring" && (() => {
                      const curG =
                        activePopover.target === "main"
                          ? sl.mainAccGrade || 6
                          : sl.refAccGrade || 6;
                      return (
                        <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 space-y-2 shadow-xl">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-black text-slate-800">
                              {activePopover.target === "main" ? "메인 장신구 선택" : "세공 장신구 선택"}
                            </span>
                            <div className="flex items-center gap-1">
                              {([6, 5, 4] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() =>
                                    updateSlot(idx, (s) =>
                                      activePopover.target === "main"
                                        ? { ...s, mainAccGrade: g }
                                        : { ...s, refAccGrade: g }
                                    )
                                  }
                                  className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
                                    curG === g
                                      ? "bg-amber-500 text-white"
                                      : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                  }`}
                                >
                                  {g}성
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  updateSlot(idx, (s) =>
                                    activePopover.target === "main"
                                      ? { ...s, mainAccId: "" }
                                      : { ...s, refAccId: "" }
                                  );
                                  setActivePopover(null);
                                }}
                                className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 text-[10px] font-bold"
                              >
                                해제
                              </button>
                              <button
                                type="button"
                                onClick={() => setActivePopover(null)}
                                className="p-0.5 text-slate-400 hover:text-slate-700"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1">
                            {[
                              { id: "전체", label: "전체" },
                              { id: "전설 생존 장신구", label: "전설" },
                              { id: "특수 패시브 장신구", label: "희귀" },
                              { id: "기본 공격 효과 장신구", label: "고급" },
                              { id: "능력치·유틸 장신구", label: "일반" },
                            ].map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setRingCatFilter(cat.id)}
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  ringCatFilter === cat.id
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-600"
                                }`}
                              >
                                {cat.label}
                              </button>
                            ))}
                          </div>

                          {/* Half-size ring tiles (~46-52px) with fluid auto-fill row count */}
                          <div className="grid grid-cols-[repeat(auto-fill,minmax(46px,1fr))] gap-1.5 max-h-56 overflow-y-auto pr-1">
                            {ringFamilies
                              .filter((rf) => ringCatFilter === "전체" || rf.category === ringCatFilter)
                              .map((rf) => {
                                const isPicked =
                                  activePopover.target === "main"
                                    ? sl.mainAccId === rf.base_name
                                    : sl.refAccId === rf.base_name;
                                const st = ringRarityBg(rf.category);
                                const tileImg = rf.byGrade[curG]?.image_path || rf.image_path;
                                return (
                                  <button
                                    key={rf.base_name}
                                    type="button"
                                    onClick={() => {
                                      updateSlot(idx, (s) =>
                                        activePopover.target === "main"
                                          ? {
                                              ...s,
                                              mainAccId: rf.base_name,
                                              mainAccGrade: s.mainAccGrade || 6,
                                            }
                                          : {
                                              ...s,
                                              refAccId: rf.base_name,
                                              refAccGrade: s.refAccGrade || 6,
                                            }
                                      );
                                      setActivePopover(null);
                                    }}
                                    title={`${curG}성 ${rf.base_name} (${st.rarityLabel}) — ${rf.byGrade[curG]?.effect_text_6star || ""}`}
                                    className={`aspect-square rounded-lg border flex items-center justify-center p-1 transition ${st.bg} ${
                                      isPicked
                                        ? "ring-2 ring-amber-500 scale-95"
                                        : "hover:scale-[1.05]"
                                    }`}
                                  >
                                    {tileImg ? (
                                      <img
                                        src={tileImg}
                                        alt={rf.base_name}
                                        className="w-full h-full object-contain drop-shadow"
                                      />
                                    ) : (
                                      <Gem className={`w-4 h-4 ${st.iconColor} drop-shadow`} />
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* 4 MAIN OPTION BUTTONS & 3×3 PICKER POPOVER (Single-Line No-Wrap + Compact Font!) */}
                    <div className="space-y-1">
                      <div className="text-[10px] font-extrabold text-slate-500">
                        주옵션 (클릭 시 3×3 메인 옵션 선택)
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { title: "무기 1", spec: w1Spec, field: "weaponMain1" as const },
                            { title: "무기 2", spec: w2Spec, field: "weaponMain2" as const },
                            { title: "방어구 1", spec: a1Spec, field: "armorMain1" as const },
                            { title: "방어구 2", spec: a2Spec, field: "armorMain2" as const },
                          ] as const
                        ).map((mo) => {
                          const isThisOpen =
                            isMainOpenHere &&
                            activePopover.kind === "main" &&
                            activePopover.field === mo.field;
                          return (
                            <button
                              key={mo.field}
                              type="button"
                              onClick={() =>
                                setActivePopover(
                                  isThisOpen
                                    ? null
                                    : {
                                        slotIdx: idx,
                                        kind: "main",
                                        field: mo.field,
                                        slotTitle: mo.title,
                                      }
                                )
                              }
                              className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl border text-left transition ${
                                isThisOpen
                                  ? "bg-[#2c2825] text-white border-[#2c2825] shadow-xs"
                                  : "bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900"
                              }`}
                            >
                              <div className="min-w-0 flex items-center gap-1.5">
                                <img
                                  src={mo.spec.iconPath}
                                  alt=""
                                  className={`w-3.5 h-3.5 object-contain shrink-0 ${
                                    isThisOpen ? "invert" : ""
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="text-[9px] font-bold opacity-55 leading-none">
                                    {mo.title}
                                  </div>
                                  <div className="text-[11px] font-extrabold truncate whitespace-nowrap mt-0.5">
                                    {mo.spec.label}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-black shrink-0 tabular-nums ${
                                  isThisOpen ? "text-[#f5c869]" : "text-indigo-700"
                                }`}
                              >
                                +{mo.spec.defaultValue}
                                {mo.spec.unit}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* IN-GAME 3-COLUMN MAIN OPTION PICKER (No text wrap, consistent 10px font!) */}
                    {isMainOpenHere && activePopover.kind === "main" && (() => {
                      const isWeaponField =
                        activePopover.field === "weaponMain1" ||
                        activePopover.field === "weaponMain2";
                      const optionsList: GearMainOptionPreset[] = isWeaponField
                        ? WEAPON_MAIN_OPTIONS
                        : ARMOR_MAIN_OPTIONS;
                      const currentKey =
                        activePopover.field === "weaponMain1"
                          ? w1Key
                          : activePopover.field === "weaponMain2"
                          ? w2Key
                          : activePopover.field === "armorMain1"
                          ? a1Key
                          : a2Key;

                      return (
                        <div className="rounded-xl overflow-hidden border border-[#b7b1a8] bg-[#ebe8e3] shadow-md">
                          <div className="bg-gradient-to-r from-[#8d8a86] via-[#9e9b97] to-[#8d8a86] px-2.5 py-1 flex items-center justify-between text-white">
                            <span className="text-[11px] font-extrabold tracking-wide">
                              메인 옵션 · {activePopover.slotTitle}
                            </span>
                            <button
                              type="button"
                              onClick={() => setActivePopover(null)}
                              className="p-0.5 rounded hover:bg-black/20 text-white"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="p-1.5 grid grid-cols-3 gap-1">
                            {optionsList.map((opt) => {
                              const checked = currentKey === opt.key;
                              return (
                                <button
                                  key={opt.key}
                                  type="button"
                                  onClick={() => {
                                    updateSlot(idx, (s) => ({
                                      ...s,
                                      [activePopover.field]: opt.key,
                                    }));
                                    setActivePopover(null);
                                  }}
                                  className={`flex items-center gap-1 px-1.5 py-1.5 rounded-lg text-[10px] font-extrabold transition text-left whitespace-nowrap min-w-0 ${
                                    checked
                                      ? "bg-[#2c2825] text-white shadow-inner"
                                      : "bg-[#d2cdc6] hover:bg-[#c5bfb7] text-[#4c3f3b]"
                                  }`}
                                >
                                  <span
                                    className={`w-3 h-3 rounded-[3px] grid place-items-center shrink-0 ${
                                      checked ? "bg-[#3d352e] text-[#f5c869]" : "bg-[#2d2926]"
                                    }`}
                                  >
                                    {checked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                  </span>
                                  <img
                                    src={opt.iconPath}
                                    alt=""
                                    className={`w-3.5 h-3.5 object-contain shrink-0 ${
                                      checked ? "invert" : ""
                                    }`}
                                  />
                                  <span className="truncate tracking-tight">{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {/* ==========================================================
                     * SUB-OPTIONS (4~6 Options, Exact 4-Piece Bounds, Full Names)
                     * ========================================================== */}
                    <div className="space-y-1 pt-0.5">
                      <div className="flex items-center justify-between gap-2 text-[10px]">
                        <span
                          className={`font-extrabold ${
                            totalCount >= 36 ? "text-emerald-700" : "text-slate-500"
                          }`}
                        >
                          부옵션 {compactSubs.length}종 · 합계 {totalCount}/36 (기본 16 + 강화{" "}
                          {enhCount}/20)
                        </span>
                        {compactSubs.length < 6 && (
                          <button
                            type="button"
                            onClick={() => {
                              const used = new Set(compactSubs.map((c) => c.key));
                              const unused =
                                GEAR_SUB_OPTION_SPECS.find((sp) => !used.has(sp.key))?.key ||
                                "hp_pct";
                              const rawNext = [...compactSubs.map((c) => c.count), 1];
                              const norm = normalizeSubOptionCounts(rawNext);
                              const nextSubs: CompactSubOption[] = [
                                ...compactSubs.map((c, i) => ({ key: c.key, count: norm[i] })),
                                { key: unused, count: norm[norm.length - 1] },
                              ];
                              updateSlot(idx, (s) => ({ ...s, compactSubOptions: nextSubs }));
                            }}
                            className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-extrabold shrink-0"
                          >
                            + 부옵션 추가 ({compactSubs.length}/6)
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {compactSubs.map((sub, sIdx) => {
                          const sp =
                            GEAR_SUB_OPTION_SPECS.find((x) => x.key === sub.key) ||
                            GEAR_SUB_OPTION_SPECS[0];
                          const val = sp.perRoll * (sub.count || 0);
                          const bounds = getSubOptionCountBounds(countsArr, sIdx);
                          const decTest = [...countsArr];
                          decTest[sIdx] = sub.count - 1;
                          const canDec = sub.count > bounds.min && isValidSubOptionCounts(decTest);

                          const incTest = [...countsArr];
                          incTest[sIdx] = sub.count + 1;
                          const canInc = sub.count < bounds.max && isValidSubOptionCounts(incTest);

                          const barPct = Math.min(100, Math.round((sub.count / 24) * 100));

                          return (
                            <div
                              key={sIdx}
                              title={`현재 ${compactSubs.length}종 선택 기준 허용 범위: 최소 ${bounds.min} ~ 최대 ${bounds.max}`}
                              className="relative overflow-hidden flex items-center justify-between gap-1.5 bg-slate-50 px-2 py-1 rounded-xl border border-slate-200 text-[11px]"
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-indigo-500/8 pointer-events-none transition-all"
                                style={{ width: `${barPct}%` }}
                              />

                              <div className="relative flex items-center gap-1.5 min-w-0 flex-1">
                                <img
                                  src={sp.iconPath}
                                  alt=""
                                  className="w-3.5 h-3.5 object-contain shrink-0 opacity-85"
                                />
                                <select
                                  value={sub.key}
                                  onChange={(e) => {
                                    const nextKey = e.target.value as keyof SubOptionTotals;
                                    const next = [...compactSubs];
                                    next[sIdx] = { ...sub, key: nextKey };
                                    updateSlot(idx, (s) => ({ ...s, compactSubOptions: next }));
                                  }}
                                  className="flex-1 min-w-0 font-extrabold text-slate-800 bg-transparent focus:outline-none text-[11px]"
                                >
                                  {GEAR_SUB_OPTION_SPECS.map((opt) => {
                                    const takenElsewhere = compactSubs.some(
                                      (other, oIdx) => oIdx !== sIdx && other.key === opt.key
                                    );
                                    return (
                                      <option
                                        key={opt.key}
                                        value={opt.key}
                                        disabled={takenElsewhere}
                                      >
                                        {opt.label}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>

                              <div className="relative flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canDec}
                                  onPointerDown={() => {
                                    if (canDec) startSubHold(idx, sIdx, -1);
                                  }}
                                  onPointerUp={stopSubHold}
                                  onPointerLeave={stopSubHold}
                                  onPointerCancel={stopSubHold}
                                  onClick={() => {
                                    if (subHoldRef.current.didRepeat) {
                                      subHoldRef.current.didRepeat = false;
                                      return;
                                    }
                                    if (!canDec) return;
                                    stepTeamSub(idx, sIdx, -1);
                                  }}
                                  className="w-4.5 h-4.5 rounded bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-30 grid place-items-center"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span className="w-5 text-center font-black text-indigo-700 tabular-nums text-[11px]">
                                  {sub.count}
                                </span>
                                <button
                                  type="button"
                                  disabled={!canInc}
                                  onPointerDown={() => {
                                    if (canInc) startSubHold(idx, sIdx, 1);
                                  }}
                                  onPointerUp={stopSubHold}
                                  onPointerLeave={stopSubHold}
                                  onPointerCancel={stopSubHold}
                                  onClick={() => {
                                    if (subHoldRef.current.didRepeat) {
                                      subHoldRef.current.didRepeat = false;
                                      return;
                                    }
                                    if (!canInc) return;
                                    stepTeamSub(idx, sIdx, 1);
                                  }}
                                  className="w-4.5 h-4.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-900 disabled:opacity-30 grid place-items-center"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>

                              <span className="relative w-14 text-right font-black text-slate-900 tabular-nums shrink-0 text-[11px]">
                                +{val.toLocaleString()}
                                {sp.unit}
                              </span>

                              {compactSubs.length > 4 && (
                                <button
                                  type="button"
                                  title="이 부옵션 제외 (최소 4종 유지)"
                                  onClick={() => {
                                    const filtered = compactSubs.filter((_, i) => i !== sIdx);
                                    const norm = normalizeSubOptionCounts(
                                      filtered.map((f) => f.count)
                                    );
                                    const next = filtered.map((f, i) => ({
                                      key: f.key,
                                      count: norm[i],
                                    }));
                                    updateSlot(idx, (s) => ({ ...s, compactSubOptions: next }));
                                  }}
                                  className="relative text-slate-400 hover:text-red-600 shrink-0"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* ==========================================================
                     * EXCLUSIVE EQUIPMENT (Cohesive Light Style + Subtle Tier Colors)
                     * ========================================================== */}
                    <div className="pt-1.5 border-t border-slate-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-extrabold text-slate-500">
                            전용장비 (+15강)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateSlot(idx, (s) => ({
                                ...s,
                                exclusiveEquipped: !exEquipped,
                                exclusiveOptions:
                                  s.exclusiveOptions || createDefaultExclusiveOptions(hero.role),
                              }))
                            }
                            className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold border transition ${
                              exEquipped
                                ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                : "bg-slate-100 text-slate-400 border-slate-200"
                            }`}
                          >
                            {exEquipped ? "장착 중" : "미장착"}
                          </button>
                        </div>

                        {/* Automatic Role-based +15 Base Stat Display */}
                        <div className="flex items-center gap-2 text-[10px] font-extrabold text-slate-600 shrink-0">
                          {isSupportOrTank ? (
                            <>
                              <span className="inline-flex items-center gap-0.5">
                                <img
                                  src="/icons/stat-shield.png"
                                  alt=""
                                  className="w-3 h-3 object-contain opacity-75"
                                />
                                방어력 +{GEAR_MAX_FIXED.exclusiveDef}
                              </span>
                              <span className="inline-flex items-center gap-0.5">
                                <img
                                  src="/icons/stat-heart.png"
                                  alt=""
                                  className="w-3 h-3 object-contain opacity-75"
                                />
                                생명력 +{GEAR_MAX_FIXED.exclusiveHp}
                              </span>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <img
                                src="/icons/stat-swords.png"
                                alt=""
                                className="w-3 h-3 object-contain opacity-75"
                              />
                              {atkLabel} +{GEAR_MAX_FIXED.exclusiveAtk}
                            </span>
                          )}
                        </div>
                      </div>

                      {exEquipped && (
                        <div className="space-y-1">
                          {([0, 1, 2, 3] as const).map((eIdx) => {
                            const slot: ExclusiveEquipOptionSlot = exOptions[eIdx] || {
                              tier: "전설",
                              key: "damage_amplification",
                            };
                            const sp = EXCLUSIVE_EQUIP_OPTION_SPECS.find(
                              (x) => x.key === slot.key
                            );
                            const val = sp ? sp.values[slot.tier] : 0;
                            const tst = exclusiveTierLightStyle(slot.tier);

                            return (
                              <div
                                key={eIdx}
                                className={`flex items-center justify-between gap-2 px-2 py-1 rounded-xl border ${tst.rowBg}`}
                              >
                                {/* Tier Selector (고급 / 희귀 / 전설) */}
                                <select
                                  value={slot.tier}
                                  onChange={(e) => {
                                    const nextTier = e.target.value as ExclusiveEquipTier;
                                    const nextList = [...exOptions] as typeof exOptions;
                                    nextList[eIdx] = { ...slot, tier: nextTier };
                                    updateSlot(idx, (s) => ({
                                      ...s,
                                      exclusiveEquipped: true,
                                      exclusiveOptions: nextList,
                                    }));
                                  }}
                                  className={`px-1.5 py-0.5 rounded-md border text-[10px] font-black focus:outline-none shrink-0 ${tst.selectBadge}`}
                                >
                                  <option value="전설">전설</option>
                                  <option value="희귀">희귀</option>
                                  <option value="고급">고급</option>
                                </select>

                                {/* Option Selector (9 Official Tuning Options - Full Width, No Clip!) */}
                                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                  {sp && (
                                    <img
                                      src={sp.iconPath}
                                      alt=""
                                      className="w-3.5 h-3.5 object-contain opacity-80 shrink-0"
                                    />
                                  )}
                                  <select
                                    value={slot.key}
                                    onChange={(e) => {
                                      const nextKey = e.target.value as
                                        | ""
                                        | ExclusiveEquipStatKey;
                                      const nextList = [...exOptions] as typeof exOptions;
                                      nextList[eIdx] = { ...slot, key: nextKey };
                                      updateSlot(idx, (s) => ({
                                        ...s,
                                        exclusiveEquipped: true,
                                        exclusiveOptions: nextList,
                                      }));
                                    }}
                                    className="flex-1 min-w-0 text-[11px] font-extrabold text-slate-800 bg-transparent focus:outline-none"
                                  >
                                    <option value="">조율 슬롯 {eIdx + 1} (미설정)</option>
                                    {EXCLUSIVE_EQUIP_OPTION_SPECS.map((opt) => (
                                      <option key={opt.key} value={opt.key}>
                                        {opt.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <span
                                  className={`w-12 text-right text-[11px] font-black tabular-nums shrink-0 ${tst.valText}`}
                                >
                                  {sp ? `+${val}%` : "-"}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* ==================================================================
             * 6th Card (Row 2 Col 3): Companion Pet Stats & Potential Card
             * ================================================================== */}
            <div className="rounded-2xl border border-amber-300/80 bg-gradient-to-b from-amber-50/70 to-white p-3.5 space-y-3 shadow-xs">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-xl border-2 overflow-hidden grid place-items-center shrink-0 ${petRarityBg(
                      matchedPet?.rarity
                    )}`}
                  >
                    {matchedPet?.image_path ? (
                      <img
                        src={matchedPet.image_path}
                        alt={matchedPet.name}
                        className="w-full h-full object-contain p-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]"
                      />
                    ) : (
                      <PawPrint className="w-5 h-5 text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-slate-900 truncate">
                      {matchedPet ? matchedPet.name : "동행 펫 미선택"}
                    </div>
                    <div className="text-[11px] font-bold text-amber-800">
                      {matchedPet
                        ? `${matchedPet.rarity} 6성 +5 · 공격력 +${matchedPet.attack_bonus} · 방어력 +${matchedPet.defense_bonus} · 생명력 +${matchedPet.hp_bonus.toLocaleString()}`
                        : "상단 보드에서 펫을 선택하세요"}
                    </div>
                  </div>
                </div>

                {matchedPet && (
                  <button
                    type="button"
                    onClick={onOpenPetModal}
                    className="p-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 shrink-0"
                    title="펫 세부 설정"
                  >
                    <Settings2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {matchedPet ? (
                <>
                  {/* Skill Enhancement 0~3 */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-700">펫 스킬 강화</span>
                    <div className="inline-flex rounded-lg border border-amber-300 bg-white p-0.5">
                      {([0, 1, 2, 3] as const).map((lv) => (
                        <button
                          key={lv}
                          type="button"
                          onClick={() => onUpdateTeam((t) => ({ ...t, petSkillLevel: lv }))}
                          className={`px-2.5 py-0.5 rounded text-xs font-extrabold ${
                            team.petSkillLevel === lv
                              ? "bg-[#17263d] text-[#efcf8d]"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {lv}강
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-amber-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    <div className="text-[11px] font-extrabold text-indigo-700 mb-0.5">
                      [{matchedPet.cheer_target}] 펫의 응원 ({team.petSkillLevel}강)
                    </div>
                    {matchedPet.skill_levels?.[String(team.petSkillLevel)]?.text ||
                      matchedPet.cheer_text}
                  </div>

                  {/* 4 Pet Potential Slots */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-700">
                        펫 잠재능력 4슬롯 (팀 전체 적용)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateTeam((t) => ({
                            ...t,
                            petPotentials: [
                              { statKey: "attack_pct", value: petMaxPot },
                              { statKey: "attack_pct", value: petMaxPot },
                              { statKey: "attack_pct", value: petMaxPot },
                              { statKey: "attack_pct", value: petMaxPot },
                            ],
                          }))
                        }
                        className="text-[11px] font-extrabold text-amber-800 hover:underline"
                      >
                        모든 공격력(%) +{petMaxPot}% × 4 일괄 적용
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {([0, 1, 2, 3] as const).map((pIdx) => {
                        const psl = petPotentials[pIdx] || { statKey: "", value: 0 };
                        return (
                          <div
                            key={pIdx}
                            className="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-xl border border-amber-200/80"
                          >
                            <select
                              value={psl.statKey}
                              onChange={(e) => {
                                const sk = e.target.value as PetPotentialSlot["statKey"];
                                const next = [...petPotentials] as typeof petPotentials;
                                next[pIdx] = {
                                  statKey: sk,
                                  value: sk
                                    ? psl.value && petPotChoices.includes(psl.value)
                                      ? psl.value
                                      : petMaxPot
                                    : 0,
                                };
                                onUpdateTeam((t) => ({ ...t, petPotentials: next }));
                              }}
                              className="flex-1 min-w-0 text-xs font-extrabold text-slate-800 bg-transparent focus:outline-none"
                            >
                              <option value="">잠재능력 슬롯 {pIdx + 1} (미설정)</option>
                              <option value="attack_pct">모든 공격력(%)</option>
                              <option value="defense_pct">방어력(%)</option>
                              <option value="hp_pct">생명력(%)</option>
                            </select>
                            <select
                              disabled={!psl.statKey}
                              value={psl.value || petPotChoices[0]}
                              onChange={(e) => {
                                const next = [...petPotentials] as typeof petPotentials;
                                next[pIdx] = { ...psl, value: Number(e.target.value) };
                                onUpdateTeam((t) => ({ ...t, petPotentials: next }));
                              }}
                              className="w-20 text-xs font-black text-amber-950 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5 text-right disabled:opacity-40 shrink-0"
                            >
                              {petPotChoices.map((v) => (
                                <option key={v} value={v}>
                                  +{v}%
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-xs text-slate-400 text-center py-10">
                  보드 우측 펫 칸을 클릭해 동행 펫을 선택하면 여기서 스킬 강화(0~3강)와 잠재능력 4슬롯을 함께 조절할 수 있습니다.
                </div>
              )}

              {/* Substitute / Reserve Pets Section (예비 펫 — 각 펫 스킬 강화·잠재 보존 및 1클릭 교체) */}
              {(() => {
                const resPets = team.reservePets || [];
                const isPetPickerOpen =
                  activePopover?.slotIdx === -1 && activePopover.kind === "reserve_pet";
                const pq = reserveSearch.trim().toLowerCase();
                const petPool = pets.filter(
                  (p) =>
                    p.name !== team.petName &&
                    !resPets.some((rp) => rp.petName === p.name) &&
                    (!pq || p.name.toLowerCase().includes(pq))
                );
                return (
                  <div className="pt-2.5 border-t border-amber-200/70 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-amber-900 inline-flex items-center gap-1">
                        <PawPrint className="w-3.5 h-3.5 text-amber-700" />
                        예비 펫 ({resPets.length}) · 교체 시 강화·잠재 보존
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setReserveSearch("");
                          setActivePopover(
                            isPetPickerOpen ? null : { slotIdx: -1, kind: "reserve_pet" }
                          );
                        }}
                        className="px-2 py-0.5 rounded-md bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[10px] font-extrabold inline-flex items-center gap-0.5"
                      >
                        <Plus className="w-2.5 h-2.5" /> 예비 펫 추가
                      </button>
                    </div>

                    {resPets.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {resPets.map((rp, rpIdx) => {
                          const rpMeta = pets.find((p) => p.name === rp.petName);
                          return (
                            <div
                              key={`${rp.petName}-${rpIdx}`}
                              className="inline-flex items-center gap-1.5 pl-1.5 pr-1 py-1 rounded-xl bg-white border border-amber-300/90 shadow-2xs text-[10px]"
                            >
                              {rpMeta?.image_path ? (
                                <img
                                  src={rpMeta.image_path}
                                  alt={rp.petName}
                                  className="w-6 h-6 object-contain shrink-0"
                                />
                              ) : (
                                <PawPrint className="w-4 h-4 text-amber-600" />
                              )}
                              <div className="leading-tight">
                                <div className="font-black text-slate-900">
                                  {rp.petName}{" "}
                                  <span className="text-amber-700">{rp.petSkillLevel}강</span>
                                </div>
                                {rp.note && (
                                  <div className="text-[9px] text-slate-500 font-bold">{rp.note}</div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => onUpdateTeam((t) => swapTeamPetWithReserve(t, rpIdx))}
                                title="이 예비 펫으로 주력 펫 즉시 교체"
                                className="px-1.5 py-0.5 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[9px] font-black inline-flex items-center gap-0.5"
                              >
                                <ArrowLeftRight className="w-2.5 h-2.5" /> 교체
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateTeam((t) => ({
                                    ...t,
                                    reservePets: (t.reservePets || []).filter(
                                      (_, i) => i !== rpIdx
                                    ),
                                  }))
                                }
                                title="예비 펫 삭제"
                                className="p-0.5 text-slate-400 hover:text-red-600"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {isPetPickerOpen && (
                      <div className="p-2 rounded-xl bg-[#181c28] border border-amber-400/70 text-white space-y-2 shadow-lg">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-amber-300">
                            대체 예비 펫 선택
                          </span>
                          <button
                            type="button"
                            onClick={() => setActivePopover(null)}
                            className="p-0.5 text-slate-400 hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="relative">
                          <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1.5" />
                          <input
                            value={reserveSearch}
                            onChange={(e) => setReserveSearch(e.target.value)}
                            placeholder="예비 펫 검색..."
                            className="w-full pl-6 pr-2 py-1 rounded-lg bg-white/10 border border-white/15 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-300"
                          />
                        </div>
                        <div className="grid grid-cols-4 gap-1 max-h-40 overflow-y-auto pr-1">
                          {petPool.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                const nextReserve: ReservePetConfig = {
                                  petName: p.name,
                                  petSkillLevel: 3,
                                  petPotentials: [
                                    { statKey: "", value: 0 },
                                    { statKey: "", value: 0 },
                                    { statKey: "", value: 0 },
                                    { statKey: "", value: 0 },
                                  ],
                                };
                                onUpdateTeam((t) => ({
                                  ...t,
                                  reservePets: [...(t.reservePets || []), nextReserve],
                                }));
                                setActivePopover(null);
                              }}
                              className="flex flex-col items-center p-1 rounded-lg bg-white/10 hover:bg-amber-500/30 border border-white/10 text-center transition"
                            >
                              {p.image_path ? (
                                <img
                                  src={p.image_path}
                                  alt={p.name}
                                  className="w-8 h-8 object-contain"
                                />
                              ) : (
                                <PawPrint className="w-5 h-5 text-amber-300" />
                              )}
                              <span className="text-[10px] font-bold truncate w-full mt-0.5">
                                {p.name}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
