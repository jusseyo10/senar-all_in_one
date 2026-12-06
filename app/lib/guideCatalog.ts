export type GuideMode = "pve" | "pvp";

export type GuideContentId =
  | "공성전"
  | "강림원정대"
  | "레이드"
  | "결투장"
  | "총력전"
  | "길드전";

export interface GuideSubTarget {
  id: string;
  label: string;
  shortLabel: string;
  teamCount: number;
  teamLabels: string[];
  teamSize: 3 | 5;
  hint: string;
}

export interface GuideContentSpec {
  id: GuideContentId;
  mode: GuideMode;
  label: string;
  badge: string;
  supportsTimeline70: boolean;
  supportsCounterMatch: boolean;
  preventDuplicateAcrossTeams: boolean;
  subTargets: GuideSubTarget[];
}

export const GUIDE_CONTENTS: GuideContentSpec[] = [
  {
    id: "공성전",
    mode: "pve",
    label: "공성전",
    badge: "월~일 · 1팀 5인 · 70턴",
    supportsTimeline70: true,
    supportsCounterMatch: false,
    preventDuplicateAcrossTeams: false,
    subTargets: [
      {
        id: "siege_mon",
        label: "월요일 · 수호자의 성 (루디)",
        shortLabel: "월·루디",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "기절 면역 · 보호막 버프 해제 · 3~4인기/마법 딜러 유리",
      },
      {
        id: "siege_tue",
        label: "화요일 · 포디나의 성 (아일린)",
        shortLabel: "화·아일린",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "감전 면역 · 모든 피해 면역 해제용 턴제 버프 감소 필수",
      },
      {
        id: "siege_wed",
        label: "수요일 · 불멸의 성 (레이첼)",
        shortLabel: "수·레이첼",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "화상 면역 · 부활 및 지속 피해 대응 세팅",
      },
      {
        id: "siege_thu",
        label: "목요일 · 죽음의 성 (델론즈)",
        shortLabel: "목·델론즈",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "침묵 면역 · 마법 피해 감소 · 3인 물리 딜러 추천",
      },
      {
        id: "siege_fri",
        label: "금요일 · 고대용의 성 (제이브)",
        shortLabel: "금·제이브",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "반사/광역 피해 대응 · 회복 및 보호막 생존력 중요",
      },
      {
        id: "siege_sat",
        label: "토요일 · 혹한의 성 (스파이크)",
        shortLabel: "토·스파이크",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "빙결 면역 · 보스 강화 해제",
      },
      {
        id: "siege_sun",
        label: "일요일 · 지옥의 성 (크리스)",
        shortLabel: "일·크리스",
        teamCount: 1,
        teamLabels: ["공성 1팀"],
        teamSize: 5,
        hint: "즉사 면역 · 부활/암흑 대응 및 보스 집중 화력",
      },
    ],
  },
  {
    id: "강림원정대",
    mode: "pve",
    label: "강림원정대",
    badge: "전 보스 2팀 · 턴 이어받기",
    supportsTimeline70: true,
    supportsCounterMatch: false,
    preventDuplicateAcrossTeams: true,
    subTargets: [
      {
        id: "advent_teo",
        label: "파괴의 그림자 · 태오 (2팀)",
        shortLabel: "그림자 태오",
        teamCount: 2,
        teamLabels: ["1팀", "2팀"],
        teamSize: 5,
        hint: "1팀과 2팀이 턴 수를 바로 이어받아 진행 · 팀 간 영웅 중복 불가",
      },
      {
        id: "advent_kyle",
        label: "파괴의 그림자 · 카일 (2팀)",
        shortLabel: "그림자 카일",
        teamCount: 2,
        teamLabels: ["1팀", "2팀"],
        teamSize: 5,
        hint: "1팀과 2팀이 턴 수를 바로 이어받아 진행 · 팀 간 영웅 중복 불가",
      },
      {
        id: "advent_yeonhee",
        label: "파괴의 그림자 · 연희 (2팀)",
        shortLabel: "그림자 연희",
        teamCount: 2,
        teamLabels: ["1팀", "2팀"],
        teamSize: 5,
        hint: "1팀과 2팀이 턴 수를 바로 이어받아 진행 · 팀 간 영웅 중복 불가",
      },
      {
        id: "advent_karma",
        label: "파괴의 그림자 · 카르마 (2팀)",
        shortLabel: "그림자 카르마",
        teamCount: 2,
        teamLabels: ["1팀", "2팀"],
        teamSize: 5,
        hint: "1팀과 2팀이 턴 수를 바로 이어받아 진행 · 팀 간 영웅 중복 불가",
      },
      {
        id: "advent_god",
        label: "멸망의 시작 · 파괴신 (2팀)",
        shortLabel: "파괴신 (2팀)",
        teamCount: 2,
        teamLabels: ["1팀 (1R 물리 감쇄 · 마덱)", "2팀 (2R 마법 감쇄 · 공덱)"],
        teamSize: 5,
        hint: "1라운드 물리 감쇄(마덱) → 2라운드 마법 감쇄(공덱) 턴 이어받기 · 팀 간 영웅 중복 불가",
      },
    ],
  },
  {
    id: "레이드",
    mode: "pve",
    label: "레이드",
    badge: "일반 3종 + 돌발 3종",
    supportsTimeline70: true,
    supportsCounterMatch: false,
    preventDuplicateAcrossTeams: false,
    subTargets: [
      {
        id: "raid_eye",
        label: "일반 · 파멸의 눈동자",
        shortLabel: "파멸의 눈동자",
        teamCount: 1,
        teamLabels: ["레이드 1팀"],
        teamSize: 5,
        hint: "기절/화상 면역 · 마법 감쇄(물리 딜러) · 보상: 추적자/선봉장/성기사",
      },
      {
        id: "raid_ox",
        label: "일반 · 우마왕",
        shortLabel: "우마왕",
        teamCount: 1,
        teamLabels: ["레이드 1팀"],
        teamSize: 5,
        hint: "석화 면역 · 광역 쫄 처리 · 보상: 수문장/수호자/암살자",
      },
      {
        id: "raid_iron",
        label: "일반 · 강철의 포식자",
        shortLabel: "강철의 포식자",
        teamCount: 1,
        teamLabels: ["레이드 1팀"],
        teamSize: 5,
        hint: "중독/마비 면역 · 파스칼 중심 스킬 예약 · 보상: 복수자/주술사/조율자",
      },
      {
        id: "raid_astrea",
        label: "돌발 · 아스트레아",
        shortLabel: "돌발·아스트레아",
        teamCount: 1,
        teamLabels: ["돌발 1팀"],
        teamSize: 5,
        hint: "돌발 레이드 아스트레아 공략 덱 및 스킬 순서",
      },
      {
        id: "raid_leonid",
        label: "돌발 · 레오니드",
        shortLabel: "돌발·레오니드",
        teamCount: 1,
        teamLabels: ["돌발 1팀"],
        teamSize: 5,
        hint: "돌발 레이드 레오니드 공략 덱 및 스킬 순서",
      },
      {
        id: "raid_calistra",
        label: "돌발 · 칼리스트라",
        shortLabel: "돌발·칼리스트라",
        teamCount: 1,
        teamLabels: ["돌발 1팀"],
        teamSize: 5,
        hint: "돌발 레이드 칼리스트라 공략 덱 및 스킬 순서",
      },
    ],
  },
  {
    id: "결투장",
    mode: "pvp",
    label: "결투장",
    badge: "1팀 5인 · 통합 덱",
    supportsTimeline70: false,
    supportsCounterMatch: false,
    preventDuplicateAcrossTeams: false,
    subTargets: [
      {
        id: "arena_main",
        label: "결투장 · 5인 통합 덱",
        shortLabel: "결투장 덱",
        teamCount: 1,
        teamLabels: ["결투장 팀"],
        teamSize: 5,
        hint: "결투장 공격·방어 구분 없는 단일 5인 메타 덱 세팅 및 선스킬 3개 예약",
      },
    ],
  },
  {
    id: "총력전",
    mode: "pvp",
    label: "총력전",
    badge: "일반2 · 고급3 · 희귀4 · 전설5팀",
    supportsTimeline70: false,
    supportsCounterMatch: false,
    preventDuplicateAcrossTeams: true,
    subTargets: [
      {
        id: "total_war_2",
        label: "총력전 · 일반 (2팀)",
        shortLabel: "일반 (2팀)",
        teamCount: 2,
        teamLabels: ["1팀", "2팀"],
        teamSize: 5,
        hint: "일반 단계 2개 팀(10명) 동시 편성 · 팀 간 동일 영웅 중복 출전 불가",
      },
      {
        id: "total_war_3",
        label: "총력전 · 고급 (3팀)",
        shortLabel: "고급 (3팀)",
        teamCount: 3,
        teamLabels: ["1팀", "2팀", "3팀"],
        teamSize: 5,
        hint: "고급 단계 3개 팀(15명) 동시 편성 · 팀 간 동일 영웅 중복 출전 불가",
      },
      {
        id: "total_war_4",
        label: "총력전 · 희귀 (4팀)",
        shortLabel: "희귀 (4팀)",
        teamCount: 4,
        teamLabels: ["1팀", "2팀", "3팀", "4팀"],
        teamSize: 5,
        hint: "희귀 단계 4개 팀(20명) 동시 편성 · 팀 간 동일 영웅 중복 출전 불가",
      },
      {
        id: "total_war_5",
        label: "총력전 · 전설 & 신화 (5팀)",
        shortLabel: "전설·신화 (5팀)",
        teamCount: 5,
        teamLabels: ["1팀", "2팀", "3팀", "4팀", "5팀"],
        teamSize: 5,
        hint: "전설 & 신화 단계 5개 팀(25명) 동시 편성 · 팀 간 동일 영웅 중복 출전 불가",
      },
    ],
  },
  {
    id: "길드전",
    mode: "pvp",
    label: "길드전",
    badge: "3인 · 방어덱 ↔ 카운터",
    supportsTimeline70: false,
    supportsCounterMatch: true,
    preventDuplicateAcrossTeams: false,
    subTargets: [
      {
        id: "gw_defense",
        label: "길드전 · 방어덱 & 카운터 공략",
        shortLabel: "방어덱 ↔ 카운터",
        teamCount: 1,
        teamLabels: ["길드전 3인 팀"],
        teamSize: 3,
        hint: "상대/아군 3인 방어덱을 등록하고, 해당 방어덱을 잡는 카운터 공격덱을 1:N으로 연결해 관리합니다.",
      },
    ],
  },
];

import {
  createDefaultSubRolls,
  ExclusiveEquipOptionSlot,
  GearSlotConfig,
  PetPotentialSlot,
  SubOptionTotals,
} from "./growth";

export interface CompactSubOption {
  key: keyof SubOptionTotals;
  /** Total count of base lines + enhancement rolls (each unit = 1× perRoll). Max total across up to 6 subs <= 36 (enhancements <= 20). */
  count: number;
}

export interface ReserveHeroLoadout {
  heroId: string;
  form: string;
  transcendence: number;
  /** 6성 '스킬 강화 효과' 적용 여부 (없으면 적용). 각성은 스킬 강화가 전제라 항상 적용 */
  skillEnhanced?: boolean;
  potentials?: { attack: number; defense: number; hp: number };
  gearSet: string;
  set1Id?: string;
  set2Id?: string;
  weaponMain1?: string;
  weaponMain2?: string;
  armorMain1?: string;
  armorMain2?: string;
  compactSubOptions?: CompactSubOption[];
  exclusiveEquipped?: boolean;
  exclusiveOptions?: [
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
    ExclusiveEquipOptionSlot,
  ];
  weapons?: [GearSlotConfig, GearSlotConfig];
  armors?: [GearSlotConfig, GearSlotConfig];
  mainAccId?: string;
  mainAccGrade?: 4 | 5 | 6;
  refAccId?: string;
  refAccGrade?: 4 | 5 | 6;
  note: string;
}

export interface GuideHeroSlot extends ReserveHeroLoadout {
  slot: number;
  position: "전열" | "후열";
  /** Substitute / alternative heroes for this slot, each keeping its own full gear/ring/exclusive loadout */
  reserveHeroes?: ReserveHeroLoadout[];
}

export interface ReservePetConfig {
  petName: string;
  petSkillLevel: 0 | 1 | 2 | 3;
  petPotentials?: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot];
  note?: string;
}

export interface GuideSkillStep {
  step: number;
  turn?: number;
  teamIndex?: number;
  heroId: string;
  skillId?: string;
  skillName: string;
  iconPath?: string | null;
  note: string;
}

export function makeDefaultSlotGear(): {
  weapons: [GearSlotConfig, GearSlotConfig];
  armors: [GearSlotConfig, GearSlotConfig];
} {
  return {
    weapons: [
      { setId: "set_6", mainOptionKey: "crit_rate", mainOptionValue: 24, subRolls: createDefaultSubRolls("dps") },
      { setId: "set_6", mainOptionKey: "crit_damage", mainOptionValue: 36, subRolls: createDefaultSubRolls("dps") },
    ],
    armors: [
      { setId: "set_6", mainOptionKey: "damage_reduction", mainOptionValue: 16, subRolls: createDefaultSubRolls("dps") },
      { setId: "set_6", mainOptionKey: "hp_pct", mainOptionValue: 28, subRolls: createDefaultSubRolls("dps") },
    ],
  };
}

export interface GuideTeamConfig {
  teamIndex: number;
  teamLabel: string;
  formation: string;
  petName: string;
  petSkillLevel: 0 | 1 | 2 | 3;
  petPotentials?: [PetPotentialSlot, PetPotentialSlot, PetPotentialSlot, PetPotentialSlot];
  /** Alternative / substitute pets with their own skill level & potentials */
  reservePets?: ReservePetConfig[];
  slots: GuideHeroSlot[];
  /** Always max 3 reserved skills (in-game skill reservation slots) */
  reservedSkills: GuideSkillStep[];
  /** PvE only: up to 69-turn skill sequence */
  timelineSkills: GuideSkillStep[];
  teamNote: string;
}

/** Extract pure loadout fields from a GuideHeroSlot (excluding slot/position/reserveHeroes) */
export function extractHeroLoadout(sl: GuideHeroSlot): ReserveHeroLoadout {
  return {
    heroId: sl.heroId,
    form: sl.form,
    transcendence: sl.transcendence,
    skillEnhanced: sl.skillEnhanced,
    potentials: sl.potentials ? { ...sl.potentials } : undefined,
    gearSet: sl.gearSet,
    set1Id: sl.set1Id,
    set2Id: sl.set2Id,
    weaponMain1: sl.weaponMain1,
    weaponMain2: sl.weaponMain2,
    armorMain1: sl.armorMain1,
    armorMain2: sl.armorMain2,
    compactSubOptions: sl.compactSubOptions ? sl.compactSubOptions.map((c) => ({ ...c })) : undefined,
    exclusiveEquipped: sl.exclusiveEquipped,
    exclusiveOptions: sl.exclusiveOptions
      ? (sl.exclusiveOptions.map((o) => ({ ...o })) as ReserveHeroLoadout["exclusiveOptions"])
      : undefined,
    weapons: sl.weapons,
    armors: sl.armors,
    mainAccId: sl.mainAccId,
    mainAccGrade: sl.mainAccGrade,
    refAccId: sl.refAccId,
    refAccGrade: sl.refAccGrade,
    note: sl.note || "",
  };
}

/** Swap the active hero in a slot with reserveHeroes[reserveIdx], preserving both loadouts in full */
export function swapSlotHeroWithReserve(
  sl: GuideHeroSlot,
  reserveIdx: number
): GuideHeroSlot {
  const reserves = [...(sl.reserveHeroes || [])];
  const chosen = reserves[reserveIdx];
  if (!chosen) return sl;
  const previousMain = extractHeroLoadout(sl);
  reserves[reserveIdx] = previousMain;
  return {
    slot: sl.slot,
    position: sl.position,
    ...chosen,
    reserveHeroes: reserves,
  };
}

/** Swap the active team pet with reservePets[reserveIdx], preserving both pet configs in full */
export function swapTeamPetWithReserve(
  team: GuideTeamConfig,
  reserveIdx: number
): GuideTeamConfig {
  const reserves = [...(team.reservePets || [])];
  const chosen = reserves[reserveIdx];
  if (!chosen) return team;
  const previousPet: ReservePetConfig | null = team.petName
    ? {
        petName: team.petName,
        petSkillLevel: team.petSkillLevel,
        petPotentials: team.petPotentials
          ? ([...team.petPotentials] as ReservePetConfig["petPotentials"])
          : undefined,
      }
    : null;
  if (previousPet) reserves[reserveIdx] = previousPet;
  else reserves.splice(reserveIdx, 1);

  return {
    ...team,
    petName: chosen.petName,
    petSkillLevel: chosen.petSkillLevel,
    petPotentials: chosen.petPotentials || [
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
    ],
    reservePets: reserves,
  };
}

export interface FormationInfo {
  id: string;
  name: string;
  label: string;
  front: number;
  back: number;
  backEffect: string;
  frontEffect: string;
}

export const FORMATION_INFOS_5: FormationInfo[] = [
  {
    id: "기본 진형 (전2 / 후3)",
    name: "기본 진형",
    label: "기본 진형 (전2 / 후3)",
    front: 2,
    back: 3,
    backEffect: "모든 공격력(%) +18%",
    frontEffect: "방어력(%) +18%",
  },
  {
    id: "밸런스 진형 (전3 / 후2)",
    name: "밸런스 진형",
    label: "밸런스 진형 (전3 / 후2)",
    front: 3,
    back: 2,
    backEffect: "모든 공격력(%) +24%",
    frontEffect: "방어력(%) +14%",
  },
  {
    id: "공격 진형 (전1 / 후4)",
    name: "공격 진형",
    label: "공격 진형 (전1 / 후4)",
    front: 1,
    back: 4,
    backEffect: "모든 공격력(%) +10.5%",
    frontEffect: "방어력(%) +42%",
  },
  {
    id: "보호 진형 (전4 / 후1)",
    name: "보호 진형",
    label: "보호 진형 (전4 / 후1)",
    front: 4,
    back: 1,
    backEffect: "모든 공격력(%) +42%",
    frontEffect: "방어력(%) +10.5%",
  },
];

export const FORMATION_INFOS_3: FormationInfo[] = [
  {
    id: "길드전 기본 (전1 / 후2)",
    name: "기본 진형",
    label: "길드전 기본 (전1 / 후2)",
    front: 1,
    back: 2,
    backEffect: "모든 공격력(%) +21%",
    frontEffect: "방어력(%) +21%",
  },
  {
    id: "길드전 밸런스 (전2 / 후1)",
    name: "밸런스 진형",
    label: "길드전 밸런스 (전2 / 후1)",
    front: 2,
    back: 1,
    backEffect: "모든 공격력(%) +30%",
    frontEffect: "방어력(%) +15%",
  },
  {
    id: "길드전 공격 (전0 / 후3)",
    name: "공격 진형",
    label: "길드전 공격 (전0 / 후3)",
    front: 0,
    back: 3,
    backEffect: "모든 공격력(%) +14%",
    frontEffect: "방어력(%) +0%",
  },
  {
    id: "길드전 보호 (전3 / 후0)",
    name: "보호 진형",
    label: "길드전 보호 (전3 / 후0)",
    front: 3,
    back: 0,
    backEffect: "모든 공격력(%) +0%",
    frontEffect: "방어력(%) +14%",
  },
];

export const FORMATIONS_5 = FORMATION_INFOS_5.map((f) => f.label);
export const FORMATIONS_3 = FORMATION_INFOS_3.map((f) => f.label);

/** Sort heroes: 1) Rarity desc -> 2) Awakened desc -> 3) Newer release desc */
export function sortHeroesOfficial<
  T extends {
    id: string;
    name: string;
    rarity_label: string;
    rarity_code?: number;
    forms?: Array<{ form: string }>;
  },
>(list: T[]): T[] {
  const rarityRank = (lbl: string): number => {
    if (lbl.includes("구세나")) return 5;
    if (lbl.includes("전설 스페셜") || lbl.includes("스페셜")) return 4;
    if (lbl.includes("전설")) return 3;
    if (lbl.includes("희귀")) return 2;
    if (lbl.includes("고급")) return 1;
    return 0;
  };
  const NEW_HERO_ORDER: Record<string, number> = {
    "kr-tanjiro": 1000,
    "kr-zenitsu": 999,
    "kr-shinobu": 998,
    "kr-giyu": 997,
    "kr-judas": 990,
    "kr-bael": 985,
    "kr-eve": 980,
    "101216": 975,
    "101206": 970,
  };
  const releaseScore = (id: string): number => {
    if (NEW_HERO_ORDER[id]) return NEW_HERO_ORDER[id];
    if (id.startsWith("kr-")) return 950;
    const num = Number(id.replace(/\D/g, ""));
    return Number.isNaN(num) ? 0 : num;
  };
  return [...list].sort((a, b) => {
    const rDiff = rarityRank(b.rarity_label) - rarityRank(a.rarity_label);
    if (rDiff !== 0) return rDiff;
    const aAwk = a.forms?.some((f) => f.form === "각성") ? 1 : 0;
    const bAwk = b.forms?.some((f) => f.form === "각성") ? 1 : 0;
    if (bAwk !== aAwk) return bAwk - aAwk;
    const relDiff = releaseScore(b.id) - releaseScore(a.id);
    if (relDiff !== 0) return relDiff;
    return a.name.localeCompare(b.name, "ko");
  });
}

/** Sort ring families: 1) Category rarity desc -> 2) Newer/index desc */
export function sortRingFamiliesOfficial<T extends { base_name: string; category: string }>(
  list: T[]
): T[] {
  const catRank = (cat: string): number => {
    if (cat.includes("전설 생존")) return 4;
    if (cat.includes("특수 패시브")) return 3;
    if (cat.includes("기본 공격")) return 2;
    return 1;
  };
  return [...list].sort((a, b) => {
    const cDiff = catRank(b.category) - catRank(a.category);
    if (cDiff !== 0) return cDiff;
    return a.base_name.localeCompare(b.base_name, "ko");
  });
}

export function formationCounts(formation: string, _teamSize?: 3 | 5): { front: number; back: number } {
  const m = formation.match(/전(\d)\s*\/\s*후(\d)/);
  if (m) {
    const f = Number(m[1]);
    const b = Number(m[2]);
    if (f + b === 5) return { front: f, back: b };
  }
  return { front: 1, back: 4 };
}

export function makeDefaultTeam(
  teamIndex: number,
  teamLabel: string,
  _teamSize: 3 | 5
): GuideTeamConfig {
  // Guild War (3vs3) also uses the exact 5-slot formation board (placing up to 3 heroes in any of the 5 slots)
  const formation = FORMATIONS_5[2]; // 공격 진형 (전1 / 후4)
  const { front } = formationCounts(formation);
  return {
    teamIndex,
    teamLabel,
    formation,
    petName: "",
    petSkillLevel: 3,
    petPotentials: [
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
      { statKey: "", value: 0 },
    ],
    slots: Array.from({ length: 5 }, (_, i) => ({
      slot: i + 1,
      position: i < front ? "전열" : "후열",
      heroId: "",
      form: "각성",
      transcendence: 6,
      gearSet: "선봉장 4세트",
      mainAccId: "",
      mainAccGrade: 6,
      refAccId: "",
      refAccGrade: 6,
      note: "",
    })),
    reservedSkills: [],
    timelineSkills: [],
    teamNote: "",
  };
}

export function getContentSpec(contentId: string): GuideContentSpec {
  return GUIDE_CONTENTS.find((c) => c.id === contentId) || GUIDE_CONTENTS[0];
}

/**
 * Convert a saved HeroGearPresetSlot (from /api/heroes/gear-presets) into GuideHeroSlot gear fields.
 */
export function applyGearPresetToSlot(
  prev: GuideHeroSlot,
  p: {
    slotSets: string[];
    excl: boolean;
    exclusiveOptions?: Array<{ tier: string; key: string }>;
    gear: Array<{ main: string; subs: Array<{ key: string; rolls: number }> }>;
    compactSubOptions?: Array<{ key: string; count: number }>;
    acc: { main: string; mainG: number; ref: string; refG: number };
  },
  gearSets?: Array<{ id: string; name: string }>
): GuideHeroSlot {
  const s1 = p.slotSets?.[0] || p.slotSets?.[1] || "none";
  const s2 = p.slotSets?.[2] || p.slotSets?.[3] || s1;
  const g1 = gearSets?.find((g) => g.id === s1);
  const g2 = gearSets?.find((g) => g.id === s2);
  const hasAny = Array.isArray(p.slotSets) && p.slotSets.some(Boolean);
  const gearLabel = !hasAny
    ? "노템"
    : s1 === s2 && g1
    ? `${g1.name} 4세트`
    : g1 || g2
    ? `${g1?.name ?? ""} 2 + ${g2?.name ?? ""} 2`
    : prev.gearSet;

  const compactSubOptions =
    p.compactSubOptions && p.compactSubOptions.length > 0
      ? p.compactSubOptions.map((c) => ({
          key: c.key as keyof import("./growth").SubOptionTotals,
          count: c.count,
        }))
      : (() => {
          const subCounts = new Map<keyof import("./growth").SubOptionTotals, number>();
          (p.gear || []).forEach((g, gi) => {
            if (!p.slotSets?.[gi]) return;
            for (const sb of g.subs || []) {
              const k = sb.key as keyof import("./growth").SubOptionTotals;
              subCounts.set(k, (subCounts.get(k) || 0) + 1 + (sb.rolls || 0));
            }
          });
          return Array.from(subCounts.entries()).map(([key, count]) => ({ key, count }));
        })();

  return {
    ...prev,
    gearSet: gearLabel,
    set1Id: s1,
    set2Id: s2,
    weaponMain1: p.gear?.[0]?.main || prev.weaponMain1,
    weaponMain2: p.gear?.[1]?.main || prev.weaponMain2,
    armorMain1: p.gear?.[2]?.main || prev.armorMain1,
    armorMain2: p.gear?.[3]?.main || prev.armorMain2,
    compactSubOptions,
    exclusiveEquipped: !!p.excl,
    ...(Array.isArray(p.exclusiveOptions) && p.exclusiveOptions.length === 4
      ? {
          exclusiveOptions: p.exclusiveOptions as [
            import("./growth").ExclusiveEquipOptionSlot,
            import("./growth").ExclusiveEquipOptionSlot,
            import("./growth").ExclusiveEquipOptionSlot,
            import("./growth").ExclusiveEquipOptionSlot
          ],
        }
      : {}),
    mainAccId: p.acc?.main || prev.mainAccId || "",
    mainAccGrade: (p.acc?.mainG || prev.mainAccGrade || 6) as 4 | 5 | 6,
    refAccId: p.acc?.ref || prev.refAccId || "",
    refAccGrade: (p.acc?.refG || prev.refAccGrade || 6) as 4 | 5 | 6,
  };
}
