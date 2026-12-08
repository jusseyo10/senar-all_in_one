import {
  applyGearPresetToSlot,
  formationCounts,
  FORMATIONS_5,
  GuideHeroSlot,
  GuideTeamConfig,
  makeDefaultTeam,
} from "../guideCatalog";
import type { HeroGearPresetsByHero } from "@/app/api/heroes/gear-presets/route";
import type { SimCatalog } from "./simTypes";

export interface DebugPresetMember {
  heroId: string;
  heroName: string;
  form: "6성" | "각성";
  transcendence: number;
  mainAccName: "부활의 반지" | "불사의 반지" | "권능의 반지";
  refAccName: "부활의 반지" | "불사의 반지" | "권능의 반지";
  position: "전열" | "후열";
  note: string;
}

export interface DebugPreset3v3 {
  id: string;
  title: string;
  tags: string[];
  formation: string;
  petName: string;
  petPotStat: "attack_pct" | "defense_pct";
  members: [DebugPresetMember, DebugPresetMember, DebugPresetMember];
}

export const DEBUG_PRESETS_3V3: DebugPreset3v3[] = [
  {
    id: "dbg_team_1",
    title: "1. 선란·파이·하연 (보호진형 · 제오)",
    tags: ["보호진형", "제오(공18%×4)", "스순 미예약"],
    formation: FORMATIONS_5[3], // 보호 진형
    petName: "제오",
    petPotStat: "attack_pct",
    members: [
      {
        heroId: "101876",
        heroName: "선란",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 권불",
      },
      {
        heroId: "101216",
        heroName: "파이",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 권불",
      },
      {
        heroId: "101886",
        heroName: "하연",
        form: "각성",
        transcendence: 6,
        mainAccName: "부활의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 부불",
      },
    ],
  },
  {
    id: "dbg_team_2",
    title: "2. 윤건·바엘·밀리아 (밸런스 · 연지)",
    tags: ["밸런스진형", "연지(공18%×4)", "스순 미예약"],
    formation: FORMATIONS_5[1], // 밸런스 진형
    petName: "연지",
    petPotStat: "attack_pct",
    members: [
      {
        heroId: "101906",
        heroName: "윤건",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "부활의 반지",
        position: "후열",
        note: "후열 · 권부",
      },
      {
        heroId: "kr-bael",
        heroName: "바엘",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 권불",
      },
      {
        heroId: "101206",
        heroName: "밀리아",
        form: "6성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 권불",
      },
    ],
  },
  {
    id: "dbg_team_3",
    title: "3. 기유·쥬다스·아일린 (공격 · 루)",
    tags: ["공격진형", "루(방18%×4)", "스순 미예약"],
    formation: FORMATIONS_5[2], // 공격 진형
    petName: "루",
    petPotStat: "defense_pct",
    members: [
      {
        heroId: "kr-giyu",
        heroName: "토미오카 기유",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "부활의 반지",
        position: "전열",
        note: "전열 · 권부",
      },
      {
        heroId: "kr-judas",
        heroName: "쥬다스",
        form: "각성",
        transcendence: 6,
        mainAccName: "부활의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 부불",
      },
      {
        heroId: "100596",
        heroName: "아일린",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 권불",
      },
    ],
  },
  {
    id: "dbg_team_4",
    title: "4. 루디·겔리두스·클레미스 (밸런스 · 파이크)",
    tags: ["밸런스진형", "파이크(방18%×4)", "스순 미예약"],
    formation: FORMATIONS_5[1], // 밸런스 진형
    petName: "파이크",
    petPotStat: "defense_pct",
    members: [
      {
        heroId: "100566",
        heroName: "루디",
        form: "각성",
        transcendence: 6,
        mainAccName: "부활의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 부불",
      },
      {
        heroId: "101196",
        heroName: "겔리두스",
        form: "6성",
        transcendence: 6,
        mainAccName: "부활의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 부불",
      },
      {
        heroId: "101796",
        heroName: "클레미스",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 권불",
      },
    ],
  },
  {
    id: "dbg_team_5",
    title: "5. 이브·파이·탄지로 (밸런스 · 이린)",
    tags: ["밸런스진형", "이린(공18%×4)", "스순 미예약"],
    formation: FORMATIONS_5[1], // 밸런스 진형
    petName: "이린",
    petPotStat: "attack_pct",
    members: [
      {
        heroId: "kr-eve",
        heroName: "이브",
        form: "각성",
        transcendence: 6,
        mainAccName: "부활의 반지",
        refAccName: "불사의 반지",
        position: "전열",
        note: "전열 · 부불",
      },
      {
        heroId: "101216",
        heroName: "파이",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 권불",
      },
      {
        heroId: "kr-tanjiro",
        heroName: "카마도 탄지로",
        form: "각성",
        transcendence: 6,
        mainAccName: "권능의 반지",
        refAccName: "불사의 반지",
        position: "후열",
        note: "후열 · 권불",
      },
    ],
  },
];

export function buildDebugTeamConfig(
  preset: DebugPreset3v3,
  catalog: SimCatalog | null,
  sideLabel: string,
  gearPresetsByHero?: HeroGearPresetsByHero
): GuideTeamConfig {
  const { front } = formationCounts(preset.formation);
  const frontSlots = Array.from({ length: front }, (_, i) => i);
  const backSlots = Array.from({ length: 5 - front }, (_, i) => front + i);

  const slots: GuideHeroSlot[] = makeDefaultTeam(0, sideLabel, 3).slots.map((s, i) => ({
    ...s,
    slot: i + 1,
    position: i < front ? "전열" : "후열",
    heroId: "",
    form: "6성",
    transcendence: 6,
    gearSet: "노템",
    set1Id: "none",
    set2Id: "none",
    exclusiveEquipped: false,
    mainAccId: "",
    mainAccGrade: 6,
    refAccId: "",
    refAccGrade: 6,
    compactSubOptions: [],
  }));

  let appliedPresetCount = 0;
  for (const m of preset.members) {
    const targetIdx =
      m.position === "전열"
        ? frontSlots.shift() ?? backSlots.shift() ?? 0
        : backSlots.shift() ?? frontSlots.shift() ?? 0;

    const hero = catalog?.heroes.find((h) => h.id === m.heroId || h.name === m.heroName);
    const heroId = hero?.id ?? m.heroId;
    const hasAwakened = hero?.forms.some((f) => f.form === m.form);
    const resolvedForm = hasAwakened ? m.form : hero?.forms[0]?.form ?? m.form;

    let baseSlot: GuideHeroSlot = {
      ...slots[targetIdx],
      heroId,
      form: resolvedForm,
      transcendence: m.transcendence,
      gearSet: "노템",
      set1Id: "none",
      set2Id: "none",
      exclusiveEquipped: false,
      mainAccId: m.mainAccName,
      mainAccGrade: 6,
      refAccId: m.refAccName,
      refAccGrade: 6,
    };

    const p1 = gearPresetsByHero?.[heroId]?.[1];
    if (p1) {
      baseSlot = applyGearPresetToSlot(baseSlot, p1, catalog?.gearSets);
      appliedPresetCount += 1;
    }

    slots[targetIdx] = baseSlot;
  }

  return {
    teamIndex: 0,
    teamLabel: `${sideLabel}: ${preset.title}`,
    formation: preset.formation,
    petName: preset.petName,
    petSkillLevel: 3, // 스킬강화 전부 완료
    petPotentials: [
      { statKey: preset.petPotStat, value: 18 },
      { statKey: preset.petPotStat, value: 18 },
      { statKey: preset.petPotStat, value: 18 },
      { statKey: preset.petPotStat, value: 18 },
    ],
    slots,
    reservedSkills: [], // 스순 전부 미예약
    timelineSkills: [],
    teamNote: `[${appliedPresetCount > 0 ? "디버그 추천장비1" : "디버그 노템+전설반지"} · ${preset.petName}(잠재18%×4, 스강3)] ${preset.tags.join(" · ")}`,
  };
}
