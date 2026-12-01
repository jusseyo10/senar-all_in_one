"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Gem, Shield, Sparkles, Star, X } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import { getHeroRarityBg, getHeroRoleStyle } from "@/components/decks/InGameTeamCard";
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
  const [formsList, setFormsList] = useState<CachedHeroForm[] | null>(null);
  const [fullSkills, setFullSkills] = useState<CachedHeroSkill[]>([]);
  const [effectGlossary, setEffectGlossary] = useState<GlossaryDictItem[]>([]);
  const [selectedDetail, setSelectedDetail] = useState<SelectedDetail>(null);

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
  const rarityStyle = getHeroRarityBg(hero.rarity_label);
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
        className={`relative w-[58px] h-[58px] rounded-md border-[1.5px] bg-gradient-to-b from-[#d89832]/45 via-[#8e5b18]/55 to-[#3d2509] shadow-sm cursor-pointer overflow-visible select-none hover:brightness-110 transition ${
          isSel ? "border-amber-200 ring-2 ring-amber-300 scale-105" : "border-[#f2c45a]"
        }`}
      >
        <img
          src={info.iconPath}
          alt={info.itemName}
          className="w-full h-full object-contain p-1 drop-shadow-[0_2px_3px_rgba(0,0,0,0.65)]"
        />
        <span className="absolute top-0.5 left-0.5 grid grid-cols-2 gap-[1.5px] p-0.5 rounded bg-black/55">
          <span className="w-[2.5px] h-[2.5px] rounded-full bg-amber-100" />
          <span className="w-[2.5px] h-[2.5px] rounded-full bg-amber-100" />
          <span className="w-[2.5px] h-[2.5px] rounded-full bg-amber-100" />
          <span className="w-[2.5px] h-[2.5px] rounded-full bg-amber-100" />
        </span>
        {info.setObj && (
          <span className="absolute bottom-[6px] left-0.5 w-[16px] h-[16px] rounded-[3px] bg-[#3a1632]/95 border border-fuchsia-300/80 grid place-items-center shadow">
            <img
              src={getGearSetIconPath(info.setObj.name)}
              alt={info.setObj.name}
              className="w-3.5 h-3.5 object-contain"
            />
          </span>
        )}
        <span className="absolute bottom-[5px] right-0.5 text-[11px] font-bold text-[#a3e635] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-none">
          +15
        </span>
      </button>
    );
  };

  const displayRingFam = mainRingFam || refRingFam;
  const displayRingGrade = mainRingFam ? mainGrade : refGrade;
  const displayRingAcc = mainRingAcc || refRingAcc;
  const ringStyle = displayRingFam ? ringRarityFrame(displayRingFam.category) : null;
  const refRingStyle = refRingFam ? ringRarityFrame(refRingFam.category) : null;

  return (
    <div
      onClick={() => {
        if (selectedDetail) setSelectedDetail(null);
        else onClose();
      }}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3"
    >
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (selectedDetail) setSelectedDetail(null);
        }}
        className="w-full max-w-[680px] rounded-xl bg-[#272320] border border-[#4f463e] shadow-[0_24px_64px_rgba(0,0,0,0.9)] text-white relative"
      >
        {/* Top Banner — Crisp Readable In-Game Proportions */}
        <div className="px-4 pt-3.5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`relative w-[68px] h-[68px] rounded-lg border-[1.5px] overflow-hidden shrink-0 shadow-md ${rarityStyle.cardBg} ${rarityStyle.border}`}
            >
              {hero.image_path ? (
                <img
                  src={hero.image_path}
                  alt={hero.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full grid place-items-center text-sm font-bold">
                  {hero.name}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="text-[13px] font-medium text-[#d6cec4] leading-tight truncate">
                {hero.faction || hero.rarity_label}
              </div>
              <div className="text-[21px] font-bold tracking-tight text-white leading-tight truncate">
                {hero.name}
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <span className={`w-[18px] h-[18px] rounded text-[10px] font-bold grid place-items-center ${roleStyle.bg}`}>
                  {roleStyle.icon}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#13110f] text-[13px] font-bold leading-none">
                  <span className="text-white">LV.30</span>
                  <span className="text-[#a3e635]">+5</span>
                </span>
                <div className="flex items-center gap-0.5" title={`${slot.transcendence}초월`}>
                  {Array.from({ length: 6 }, (_, i) => {
                    const isGold = slot.transcendence >= i + 7;
                    const isPurple = slot.transcendence >= i + 1;
                    return (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          isGold
                            ? "text-amber-300 fill-amber-400 drop-shadow-[0_0_4px_rgba(251,191,36,0.9)]"
                            : isPurple
                            ? "text-fuchsia-300 fill-fuchsia-400 drop-shadow-[0_0_3px_rgba(217,70,239,0.75)]"
                            : "text-slate-600 fill-slate-700/60"
                        }`}
                      />
                    );
                  })}
                  {slot.transcendence > 0 && (
                    <span className="ml-1 text-[11px] font-bold text-amber-200">
                      {slot.transcendence}초
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            title="닫기"
            className="w-8 h-8 rounded-full bg-[#36312c] hover:bg-[#49423c] border border-[#5c5249] grid place-items-center text-slate-200 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 15 Stats Grid — Clean Legible Font Sizes & Weights Matching In-Game */}
        <div className="px-4 pb-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-3">
          <div className="space-y-[3px]">
            {leftStats.map((st, idx) => {
              const { display, excess } = formatCappedStatValue(st.key, st.val, st.suffix);
              return (
                <div
                  key={st.key}
                  title={excess > 0 ? `실제 합산 +${excess}% (상한 100% 초과분)` : undefined}
                  className={`flex items-center justify-between gap-2 px-3 py-[5.5px] rounded-[5px] ${
                    idx % 2 === 0 ? "bg-[#1a1715]" : "bg-[#221f1c]"
                  }`}
                >
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#ede6de] truncate">
                    <img
                      src={st.icon}
                      alt=""
                      className="w-[17px] h-[17px] object-contain brightness-0 invert opacity-85 shrink-0"
                    />
                    <span className="truncate">{st.label}</span>
                  </span>
                  <span className="text-[14px] font-bold text-white tabular-nums shrink-0">
                    {computed ? display : "..."}
                    {excess > 0 && (
                      <span className="ml-1 text-[10px] font-semibold text-amber-300">▲{excess}%</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="space-y-[3px]">
            {rightStats.map((st, idx) => {
              const { display, excess } = formatCappedStatValue(st.key, st.val, st.suffix);
              return (
                <div
                  key={st.key}
                  title={excess > 0 ? `실제 합산 +${excess}% (상한 100% 초과분)` : undefined}
                  className={`flex items-center justify-between gap-2 px-3 py-[5.5px] rounded-[5px] ${
                    idx % 2 === 0 ? "bg-[#1a1715]" : "bg-[#221f1c]"
                  }`}
                >
                  <span className="flex items-center gap-2 text-[13.5px] font-semibold text-[#ede6de] truncate">
                    <img
                      src={st.icon}
                      alt=""
                      className="w-[17px] h-[17px] object-contain brightness-0 invert opacity-85 shrink-0"
                    />
                    <span className="truncate">{st.label}</span>
                  </span>
                  <span className="text-[14px] font-bold text-white tabular-nums shrink-0">
                    {computed ? display : "..."}
                    {excess > 0 && (
                      <span className="ml-1 text-[10px] font-semibold text-amber-300">▲{excess}%</span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom 2-Panel Row: Click Skills or Gear Tiles to Open Interactive Detail Card */}
        <div className="px-4 pb-4 pt-1.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
          {/* Bottom-Left: Skills Card */}
          <div className="md:col-span-6 rounded-lg bg-[#1d1a17] border border-white/10 relative flex flex-col">
            <div className="bg-[#49433e] py-1.5 text-center text-[13px] font-bold text-[#f3ede5] rounded-t-[7px]">
              스킬
            </div>
            <div className="flex-1 px-2.5 py-4 flex items-center justify-center gap-2">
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
                    className={`relative w-[54px] h-[54px] rounded-md border-[1.5px] overflow-hidden cursor-pointer transition hover:scale-105 shrink-0 ${
                      isSel
                        ? "border-amber-300 ring-2 ring-amber-300 scale-105 shadow-lg"
                        : isAwk
                        ? "border-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.4)]"
                        : "border-[#5d5349] hover:border-amber-300"
                    }`}
                  >
                    {sk.icon_path ? (
                      <img src={sk.icon_path} alt={sk.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-[#2a2520] grid place-items-center text-[10px] font-bold text-slate-200 p-0.5 text-center">
                        {sk.name.slice(0, 4)}
                      </div>
                    )}
                    <span
                      className={`absolute top-0.5 left-0.5 w-2.5 h-2.5 rounded-full border border-black/70 ${
                        isAwk ? "bg-purple-400" : "bg-emerald-400"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bottom-Right: Equipped Gear 2x3 Grid */}
          <div className="md:col-span-6 rounded-lg bg-[#1d1a17] border border-white/10 relative flex flex-col">
            <div className="bg-[#49433e] px-3 py-1.5 flex items-center justify-between gap-2 rounded-t-[7px]">
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="w-4 h-4 rounded bg-fuchsia-600/80 border border-fuchsia-300/70 grid place-items-center shrink-0">
                  <Sparkles className="w-2.5 h-2.5 text-white" />
                </span>
                <span className="text-[13px] font-bold text-white truncate">{team.teamLabel}</span>
              </span>
              {setObj1 && (
                <span
                  title={
                    isFourSet
                      ? `${setObj1.name} 4세트`
                      : `${setObj1.name} 2 + ${setObj2?.name || ""} 2`
                  }
                  className="w-6 h-6 rounded bg-[#2a1426] border border-fuchsia-300/75 grid place-items-center shrink-0"
                >
                  <img
                    src={getGearSetIconPath(setObj1.name)}
                    alt={setObj1.name}
                    className="w-4 h-4 object-contain"
                  />
                </span>
              )}
            </div>

            <div className="flex-1 px-3 py-3.5 flex items-center justify-center">
              <div className="grid grid-cols-3 gap-x-3 gap-y-3">
                {renderGearTile("weapon1")}
                {renderGearTile("armor1")}

                {/* Ring Tile */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (displayRingFam) toggleEquipDetail("ring");
                  }}
                  className={`relative w-[58px] h-[58px] rounded-md border-[1.5px] cursor-pointer overflow-visible select-none hover:brightness-110 transition ${
                    selectedDetail?.kind === "equip" && selectedDetail.slotKey === "ring"
                      ? "border-amber-200 ring-2 ring-amber-300 scale-105"
                      : displayRingFam && ringStyle
                      ? ringStyle.tile
                      : "border-white/15 bg-[#161412] opacity-55 cursor-default"
                  }`}
                >
                  {displayRingFam?.byGrade[displayRingGrade]?.image_path || displayRingFam?.image_path ? (
                    <img
                      src={displayRingFam.byGrade[displayRingGrade]?.image_path || displayRingFam.image_path}
                      alt={displayRingFam.base_name}
                      className="w-full h-full object-contain p-1 drop-shadow"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center">
                      <Gem className="w-5 h-5 text-slate-600" />
                    </div>
                  )}
                  {displayRingFam && ringStyle && (
                    <>
                      <span
                        className={`absolute bottom-[7px] left-1 w-2.5 h-2.5 rounded-full border ${ringStyle.dot} shadow`}
                      />
                      {refRingFam && refRingStyle && (
                        <span
                          className={`absolute top-1 left-1 w-2.5 h-2.5 rounded-full border ${refRingStyle.dot} shadow`}
                          title={`세공: ${refGrade}성 ${refRingFam.base_name}`}
                        />
                      )}
                      <span className="absolute bottom-[5px] right-0.5 text-[11px] font-bold text-[#a3e635] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-none">
                        +15
                      </span>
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
                  className={`relative w-[58px] h-[58px] rounded-md border-[1.5px] overflow-hidden cursor-pointer select-none hover:brightness-110 transition ${
                    selectedDetail?.kind === "equip" && selectedDetail.slotKey === "exclusive"
                      ? "border-amber-200 ring-2 ring-amber-300 scale-105"
                      : exEquipped
                      ? "border-rose-300 bg-gradient-to-b from-rose-500/65 via-pink-700/75 to-rose-950"
                      : "border-white/15 bg-[#161412] opacity-45"
                  }`}
                >
                  {hero.image_path ? (
                    <img
                      src={hero.image_path}
                      alt={`${hero.name} 전용장비`}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-[10px] font-bold">
                      {hero.name}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-black/85 py-[1px] text-center text-[8.5px] font-bold text-rose-100 truncate px-0.5">
                    {hero.name}
                  </div>
                  {exEquipped && (
                    <span className="absolute bottom-[14px] right-0.5 text-[11px] font-bold text-[#a3e635] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] leading-none">
                      +15
                    </span>
                  )}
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
            <div className="sticky top-0 z-10 flex items-center justify-between px-3.5 py-2 bg-[#efeae1] border-b border-[#d9d1c5]">
              <span className="text-xs font-extrabold text-slate-700">
                스킬 상세 정보 · 다른 곳이나 다른 아이콘을 클릭하면 닫히거나 전환됩니다
              </span>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="w-6 h-6 rounded-full bg-slate-800 hover:bg-slate-700 text-white grid place-items-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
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
                    {ringStyle && (
                      <span className={`absolute bottom-1 left-1 w-2.5 h-2.5 rounded-full border ${ringStyle.dot}`} />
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
                    <span className={`mt-1 w-2.5 h-2.5 rounded-full border shrink-0 ${refRingStyle?.dot || "bg-amber-400"}`} />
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
                  <img src={hero.image_path} alt="" className="w-full h-full object-cover object-top" />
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
