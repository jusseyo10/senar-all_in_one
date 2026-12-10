// PvE 공성전 적군 데이터 (PVE_SIEGE_SPEC.md 4절, 2026-12-09 인게임 스크린샷 기준)
// - 스킬은 영웅 DB 원문과 같은 모양의 글로 적고, 영웅과 같은 원문 해석기(compiler)로 전투 카드를 만든다 (siege.ts)
// - 공성전 감쇄·광폭화·HP 하한·보스·면역·요일 기믹은 글이 아니라 엔진 칸(CompiledUnitSpec.pve)으로 넣는다 (원문 해석기가 모름)
// - 나중에 PvE 적군 DB(명세서 3절)로 옮기면 이 파일은 그 DB 를 채우는 씨앗 데이터가 된다

import type { EditableMicroOp } from "../simTypes";
import { allImmunity, cdDownHighestAtkAlly, chainOnKill, condDmg, counter, dmg, hpConv, link, nullify, onEnemyDeath, onHitReceived, shieldDef, statDebuff, status } from "./siegeOps";

export type SiegeDay = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const SIEGE_DAYS: SiegeDay[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

export const SIEGE_DAY_LABEL: Record<SiegeDay, string> = {
  mon: "월요일 · 수호자의 성 (루디)",
  tue: "화요일 · 포디나의 성 (아일린)",
  wed: "수요일 · 불멸의 성 (레이첼)",
  thu: "목요일 · 죽음의 성 (델론즈)",
  fri: "금요일 · 고대 용의 성 (제이브)",
  sat: "토요일 · 혹한의 성 (스파이크)",
  sun: "일요일 · 지옥의 성 (크리스)",
};

export interface SiegeStats {
  atk: number;
  def: number;
  hp: number;
  speed: number;
  critRate?: number;
  critDamage?: number;
  effectHit?: number;
}

export interface SiegeSkillDef {
  slot: "basic" | "skill1" | "skill2" | "passive";
  name: string;
  cooldown?: number;
  /** 원문 (첫 줄 = 이름, [쿨타임] 줄, 대상 머리줄, '- 효과' 줄, 부가효과 상세내용). 표시·확인용 */
  text: string;
  /** 엔진이 읽는 op (siegeOps.ts 로 만듦) */
  ops: EditableMicroOp[];
}

/** 공성전 감쇄 (받는 피해 감소, 서로 곱함) */
export interface SiegeReduction {
  /** 받는 물리 피해 N% 감소 */
  physicalPct?: number;
  /** 받는 마법 피해 N% 감소 */
  magicPct?: number;
  /** 1인 공격기(대상 1명 스킬) N% 감소 */
  singlePct?: number;
  /** 5인 공격기(모든 적군 스킬) N% 감소 */
  fivePct?: number;
  /** 받는 모든 피해 N% 감소 (일요일 쫄 '받는 모든 피해가 크게 감소') */
  allPct?: number;
}

export interface SiegeEnemyDef {
  key: string;
  name: string;
  role: "방어형" | "만능형" | "공격형";
  level: number;
  slot: 1 | 2 | 3 | 4 | 5;
  row: "front" | "back";
  stats: SiegeStats;
  skills: SiegeSkillDef[];
  /** 3R 전열 진짜 보스 */
  mainBoss?: boolean;
}

export interface SiegeRoundDef {
  round: 1 | 2 | 3;
  units: SiegeEnemyDef[];
  /** 3R: 스킬 우선순위 (스킬 이름 순서, 쓸 수 있는 첫 스킬). 없으면 무작위 */
  skillPriority?: string[];
}

export interface SiegeDayDef {
  day: SiegeDay;
  label: string;
  rounds: SiegeRoundDef[];
}

// ---------------------------------------------------------------------------
// 요일 공통 값

/** 요일 상태이상 (룩·챈슬러 스킬) */
interface DayStatus {
  rook: string;
  chancellor: string;
}
const DAY_STATUS: Record<SiegeDay, DayStatus> = {
  mon: { rook: "기절", chancellor: "기절" },
  tue: { rook: "감전", chancellor: "감전" },
  wed: { rook: "화상", chancellor: "화상" },
  thu: { rook: "침묵", chancellor: "침묵" },
  fri: { rook: "기절", chancellor: "용염" },
  sat: { rook: "빙결", chancellor: "빙결" },
  sun: { rook: "즉사", chancellor: "즉사" },
};

/** 부가효과 상세 (원문 해석기가 효과 수치를 읽는 곳) */
const STATUS_DETAIL: Record<string, string> = {
  기절: "- 기절\n지속시간 동안 행동할 수 없습니다.",
  감전: "- 감전\n지속시간 동안 행동할 수 없으며, 적의 공격에 적중 당할 시 시전자 공격력의 30% 추가 피해를 입습니다.",
  화상: "- 화상\n매 턴마다 시전자 공격력의 80% 피해를 입습니다.",
  침묵: "- 침묵\n지속시간 동안 액티브 스킬을 사용할 수 없습니다.",
  용염: "- 용염\n매 턴마다 시전자 공격력의 120% 피해를 입습니다. 화상 효과로 간주됩니다.",
  빙결: "- 빙결\n지속시간 동안 행동할 수 없으며, 피격 시 빙결 상태가 해제됩니다.",
  즉사: "- 즉사\n매 턴마다 대상 현재 생명력에 20%의 피해를 입으며, 마지막 턴에는 즉시 사망합니다. 즉사 2회 중첩 시 즉시 사망합니다.",
};

/**
 * 공성전 감쇄 = 공성전 적군 전용 부가효과 (사용자 2026-12-10). 이름은 같지만 수치가 요일 묶음마다 다름:
 * 월화수 / 목금토 / 일. 요일 → 묶음은 SIEGE_REDUCTION_GROUP, 수치는 SIEGE_REDUCTION_VERSIONS 에서 받아 옴 (명세서 4절)
 */
export type SiegeReductionGroup = "월화수" | "목금토" | "일";
export const SIEGE_REDUCTION_EFFECT_NAME = "공성전 감쇄";
export const SIEGE_REDUCTION_GROUP: Record<SiegeDay, SiegeReductionGroup> = {
  mon: "월화수",
  tue: "월화수",
  wed: "월화수",
  thu: "목금토",
  fri: "목금토",
  sat: "목금토",
  sun: "일",
};
export const SIEGE_REDUCTION_VERSIONS: Record<SiegeReductionGroup, { boss: SiegeReduction; minion: SiegeReduction }> = {
  월화수: { boss: { physicalPct: 90, singlePct: 70, fivePct: 90 }, minion: { physicalPct: 90, singlePct: 70, fivePct: 90 } },
  목금토: { boss: { magicPct: 90, singlePct: 70, fivePct: 90 }, minion: { magicPct: 90, singlePct: 70, fivePct: 90 } },
  // 일요일: 크리스 = 5인기 90%만, 쫄 = 5인기 90% + 받는 모든 피해 99%
  일: { boss: { fivePct: 90 }, minion: { fivePct: 90, allPct: 99 } },
};

/** 요일 공성전 감쇄 (엔진이 읽는 값 = 요일 묶음 버전) */
export const DAY_REDUCTION: Record<SiegeDay, { boss: SiegeReduction; minion: SiegeReduction }> = Object.fromEntries(
  (Object.keys(SIEGE_REDUCTION_GROUP) as SiegeDay[]).map((d) => [d, SIEGE_REDUCTION_VERSIONS[SIEGE_REDUCTION_GROUP[d]]]),
) as Record<SiegeDay, { boss: SiegeReduction; minion: SiegeReduction }>;

/** '공성전 감쇄' 부가효과 상세 줄 (부가효과 상세내용에 그대로 들어감, 사용자 원문 양식 2026-12-10) */
export function siegeReductionDetailLines(r: SiegeReduction): string[] {
  return [
    r.physicalPct ? `받는 물리 피해량이 ${r.physicalPct}% 감소합니다.` : "",
    r.magicPct ? `받는 마법 피해량이 ${r.magicPct}% 감소합니다.` : "",
    r.singlePct ? `1인 공격기에 받는 피해량이 ${r.singlePct}% 감소합니다.` : "",
    r.fivePct ? `5인 공격기에 받는 피해량이 ${r.fivePct}% 감소합니다.` : "",
    r.allPct ? `받는 모든 피해량이 ${r.allPct}% 감소합니다.` : "",
  ].filter(Boolean);
}

/** '광폭화' 부가효과 상세 (모든 요일 같음, 엔진 pveRules.berserkPct 와 같은 수치) */
export const SIEGE_BERSERK_DETAIL = "주는 피해량이 50% 증가합니다.\n이 후 40턴에 100%, 50턴에 150%, 55턴에 200%, 60턴에 500% 증가합니다.";

const statusLine = (name: string, turns: number) => `- ${name} [100% 확률] [${turns}턴 지속]`;
const detail = (...names: string[]) => {
  const uniq = [...new Set(names)].filter((n) => STATUS_DETAIL[n]);
  return uniq.length ? `\n부가효과 상세내용\n${uniq.map((n) => STATUS_DETAIL[n]).join("\n")}` : "";
};

const basic = (pct: number): SiegeSkillDef => ({
  slot: "basic",
  name: "기본 공격",
  text: `기본 공격\n단일 적군\n- 물리 공격력의 ${pct}%만큼 1회 피해`,
  ops: [dmg("단일 적군", pct)],
});

/** 룩 '투창' / 챈슬러 '분쇄' 공통 모양: 생명력 전환 N% + 물공 M% 1회 + 요일 상태이상 3턴 */
const minionSkill = (name: string, cd: number, convPct: number | null, atkPct: number, st: string): SiegeSkillDef => ({
  slot: "skill1",
  name,
  cooldown: cd,
  text:
    `${name}\n[쿨타임] : ${cd}\n단일 적군\n` +
    (convPct ? `- 생명력 전환 ${convPct}%\n` : "") +
    `- 물리 공격력의 ${atkPct}%만큼 1회 피해\n${statusLine(st, 3)}` +
    detail(st),
  ops: [...(convPct ? [hpConv("단일 적군", convPct)] : []), dmg("단일 적군", atkPct), status("단일 적군", st, 3)],
});

// ---------------------------------------------------------------------------
// 1·2라운드 (전 요일 공유, 상태이상만 요일별)

function round1(day: SiegeDay): SiegeRoundDef {
  const st = DAY_STATUS[day];
  const rook = (slot: 1 | 3): SiegeEnemyDef => ({
    key: `r1_rook_${slot}`,
    name: "경비대 룩",
    role: "방어형",
    level: 70,
    slot,
    row: "front",
    stats: { atk: 542, def: 689, hp: 8650, speed: 15 },
    skills: [basic(80), minionSkill("투창", 70, 90, 275, st.rook)],
  });
  return {
    round: 1,
    units: [
      rook(1),
      {
        key: "r1_chancellor",
        name: "경비대장 챈슬러",
        role: "만능형",
        level: 70,
        slot: 2,
        row: "front",
        stats: { atk: 867, def: 466, hp: 7870, speed: 21 },
        skills: [basic(100), minionSkill("분쇄", 70, 90, 275, st.chancellor)],
      },
      rook(3),
    ],
  };
}

function round2(day: SiegeDay): SiegeRoundDef {
  const st = DAY_STATUS[day];
  const rook = (slot: 1 | 3): SiegeEnemyDef => ({
    key: `r2_rook_${slot}`,
    name: "근위대 룩",
    role: "방어형",
    level: 80,
    slot,
    row: "front",
    stats: { atk: 873, def: 1123, hp: 10790, speed: 17 },
    // 2R 기본 공격 계수는 명세서에 없음 → 1R 과 같게 (룩 80%, 챈슬러 100%)
    skills: [basic(80), minionSkill("투창", 70, 80, 305, st.rook)],
  });
  return {
    round: 2,
    units: [
      rook(1),
      {
        key: "r2_chancellor",
        name: "근위대장 챈슬러",
        role: "만능형",
        level: 80,
        slot: 2,
        row: "front",
        stats: { atk: 1336, def: 784, hp: 9870, speed: 23 },
        skills: [basic(100), minionSkill("분쇄", 70, 80, 305, st.chancellor)],
      },
      rook(3),
    ],
  };
}

// ---------------------------------------------------------------------------
// 3라운드 쫄 (후열, 요일별 스탯)

const R3_MINION_STATS: Record<SiegeDay, { rookAtk: number; chanAtk: number; def: number; hp: number }> = {
  mon: { rookAtk: 1502, chanAtk: 1784, def: 1030, hp: 40000 },
  tue: { rookAtk: 1502, chanAtk: 1754, def: 1814, hp: 40000 },
  wed: { rookAtk: 1502, chanAtk: 1754, def: 1814, hp: 40000 },
  thu: { rookAtk: 1502, chanAtk: 1754, def: 1344, hp: 40000 },
  fri: { rookAtk: 1502, chanAtk: 1754, def: 1123, hp: 20000 },
  sat: { rookAtk: 1502, chanAtk: 1754, def: 1423, hp: 40000 },
  sun: { rookAtk: 1502, chanAtk: 1754, def: 2725, hp: 40000 },
};

function round3Minions(day: SiegeDay): SiegeEnemyDef[] {
  const st = DAY_STATUS[day];
  const s = R3_MINION_STATS[day];
  let rookSkill = minionSkill("투창", 70, 70, 340, st.rook);
  let chanSkill = minionSkill("분쇄", 70, 70, 340, st.chancellor);
  if (day === "tue") {
    rookSkill = {
      slot: "skill1",
      name: "투창",
      cooldown: 80,
      text:
        `투창\n[쿨타임] : 80\n단일 적군\n- 물리 공격력의 340%만큼 1회 피해\n${statusLine("감전", 3)}\n` +
        `아군 3명\n- 모든 피해 면역 [2턴 지속]` +
        detail("감전"),
      ops: [dmg("단일 적군", 340), status("단일 적군", "감전", 3), allImmunity("아군 3명", 2)],
    };
    chanSkill = minionSkill("분쇄", 70, null, 340, "감전");
  }
  if (day === "sat") {
    chanSkill = {
      slot: "skill1",
      name: "분쇄",
      cooldown: 85,
      text:
        `분쇄\n[쿨타임] : 85\n단일 적군\n- 물리 공격력의 340%만큼 1회 피해\n${statusLine("빙결", 3)}\n` +
        `공격력이 가장 높은 아군\n- 혹한의 기운 [5턴 지속]\n- 혹한의 숨결 [5턴 지속]` +
        detail("빙결") +
        "\n- 혹한의 기운\n스파이크의 액티브 스킬이 치명타 확률 100%로 적용됩니다.\n- 혹한의 숨결\n스파이크의 액티브 스킬이 치명타 피해 500% 추가 적용됩니다.",
      ops: [dmg("단일 적군", 340), status("단일 적군", "빙결", 3)] /* 혹한의 기운·숨결 = 엔진 기믹 frost_giver */,
    };
  }
  return [
    {
      key: "r3_rook",
      name: "친위대 룩",
      role: "방어형",
      level: 100,
      slot: 4,
      row: "back",
      stats: { atk: s.rookAtk, def: s.def, hp: s.hp, speed: 19, effectHit: 100 },
      skills: [basic(100), rookSkill],
    },
    {
      key: "r3_chancellor",
      name: "친위대장 챈슬러",
      role: "만능형",
      level: 100,
      slot: 5,
      row: "back",
      stats: { atk: s.chanAtk, def: s.def, hp: s.hp, speed: 25, effectHit: 100 },
      // 챈슬러 3R 기본 공격 계수는 명세서에 '룩 기본 공격 100%' 만 있음 → 같게
      skills: [basic(100), chanSkill],
    },
  ];
}

// ---------------------------------------------------------------------------
// 3라운드 보스 (밸런스 진형 전열 중앙 2번 칸, 후열 4·5번 사이)

const boss = (key: string, name: string, role: SiegeEnemyDef["role"], stats: SiegeStats, skills: SiegeSkillDef[]): SiegeEnemyDef => ({
  key,
  name,
  role,
  level: 100,
  slot: 2,
  row: "front",
  stats: { effectHit: 100, ...stats },
  skills,
  mainBoss: true,
});

const BOSS: Record<SiegeDay, { unit: SiegeEnemyDef; priority: string[] }> = {
  mon: {
    unit: boss("r3_boss", "절대 수호자 루디", "방어형", { atk: 1601, def: 930, hp: 70000, speed: 19 }, [
      basic(130),
      {
        slot: "skill1",
        name: "돌격",
        cooldown: 30,
        text: `돌격\n[쿨타임] : 30\n적군 3명\n- 물리 공격력의 320%만큼 1회 피해\n${statusLine("기절", 3)}` + detail("기절"),
        ops: [dmg("적군 3명", 320), status("적군 3명", "기절", 3)],
      },
      {
        slot: "skill2",
        name: "방어준비",
        cooldown: 80,
        text:
          "방어준비\n[쿨타임] : 80\n모든 아군\n- 링크 [5턴 지속]\n- 시전자 방어력의 10,000%만큼 보호막 [5턴 지속]\n" +
          "부가효과 상세내용\n- 링크\n링크 효과가 있는 아군의 피해를 균등하게 분배하여 10% 만큼 감소된 피해를 입습니다.",
        ops: [link("모든 아군", 5, 10), shieldDef("모든 아군", 10000, 5)],
      },
    ]),
    priority: ["방어준비", "돌격", "분쇄", "투창"],
  },
  tue: {
    unit: boss("r3_boss", "포디나의 여제 아일린", "만능형", { atk: 3181, def: 1714, hp: 60000, speed: 25 }, [
      {
        slot: "basic",
        name: "기본 공격",
        text: "기본 공격\n단일 적군\n- 물리 공격력의 130%만큼 1회 피해\n- 대상이 [감전] 상태일 경우 물리 공격력의 75%만큼 추가 피해",
        ops: [dmg("단일 적군", 130), condDmg("단일 적군", 75, "감전")],
      },
      {
        slot: "skill1",
        name: "뇌제의 분노",
        cooldown: 40,
        text: `뇌제의 분노\n[쿨타임] : 40\n적군 3명\n- 물리 공격력의 80%만큼 3회 관통 피해\n- 각 공격마다 감전 [100% 확률] [3턴 지속]` + detail("감전"),
        ops: [dmg("적군 3명", 80, { hits: 3, piercing: true }), status("적군 3명", "감전", 3)],
      },
      {
        slot: "skill2",
        name: "청천벽력",
        cooldown: 80,
        text: `청천벽력\n[쿨타임] : 80\n모든 적군\n- 물리 공격력의 80%만큼 2회 관통 피해\n- 각 공격마다 감전 [100% 확률] [2턴 지속]` + detail("감전"),
        ops: [dmg("모든 적군", 80, { hits: 2, piercing: true }), status("모든 적군", "감전", 2)],
      },
    ]),
    priority: ["뇌제의 분노", "청천벽력", "투창", "분쇄"],
  },
  wed: {
    unit: boss("r3_boss", "불멸의 화신 레이첼", "만능형", { atk: 3181, def: 1714, hp: 60000, speed: 25 }, [
      {
        slot: "basic",
        name: "기본 공격",
        text: `기본 공격\n단일 적군\n- 물리 공격력의 120%만큼 1회 피해\n${statusLine("화상", 2)}` + detail("화상"),
        ops: [dmg("단일 적군", 120), status("단일 적군", "화상", 2)],
      },
      {
        slot: "skill1",
        name: "염화",
        cooldown: 30,
        text: "염화\n[쿨타임] : 30\n적군 3명\n- 물리 공격력의 120%만큼 2회 피해",
        ops: [dmg("적군 3명", 120, { hits: 2 })],
      },
      {
        slot: "skill2",
        name: "불새",
        cooldown: 80,
        text:
          "불새\n[쿨타임] : 80\n모든 적군\n- 물리 공격력의 160%만큼 1회 피해\n- 방어력 감소 [100% 확률] [5턴 지속]\n- 모든 공격력 감소 [100% 확률] [5턴 지속]\n" +
          "부가효과 상세내용\n- 방어력 감소\n방어력이 36% 감소합니다.\n- 모든 공격력 감소\n모든 공격력이 24% 감소합니다.",
        ops: [dmg("모든 적군", 160), statDebuff("모든 적군", "방어력 감소", 36, 5), statDebuff("모든 적군", "모든 공격력 감소", 24, 5)],
      },
      {
        slot: "passive",
        name: "화염의 힘",
        text: "화염의 힘\n적군 3명\n- 자신이 적의 공격 1회 적중당할 시 화상 [100% 확률] [2턴 지속]" + detail("화상"),
        ops: [onHitReceived(status("적군 3명", "화상", 2))],
      },
    ]),
    priority: ["염화", "불새", "분쇄", "투창"],
  },
  thu: {
    unit: boss("r3_boss", "죽음의 군주 델론즈", "공격형", { atk: 3407, def: 1044, hp: 50000, speed: 29 }, [
      {
        slot: "basic",
        name: "기본 공격",
        text: `기본 공격\n단일 적군\n- 물리 공격력의 120%만큼 1회 피해\n${statusLine("침묵", 1)}` + detail("침묵"),
        ops: [dmg("단일 적군", 120), status("단일 적군", "침묵", 1)],
      },
      {
        slot: "skill1",
        name: "사신강림",
        cooldown: 70,
        text: `사신강림\n[쿨타임] : 70\n모든 적군\n- 물리 공격력의 170%만큼 1회 피해\n${statusLine("침묵", 4)}` + detail("침묵"),
        ops: [dmg("모든 적군", 170), status("모든 적군", "침묵", 4)],
      },
      {
        slot: "skill2",
        name: "죽음의 일격",
        cooldown: 60,
        text: "죽음의 일격\n[쿨타임] : 60\n단일 적군\n- 물리 공격력의 300%만큼 5회 피해\n- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동",
        ops: [dmg("단일 적군", 300, { hits: 5 }), chainOnKill("단일 적군", 100, 1)],
      },
      {
        slot: "passive",
        name: "죽음의 경계",
        text: "죽음의 경계\n자신\n- 적군 사망 시 모든 피해 무효화 [피격 4회]",
        ops: [onEnemyDeath(nullify(4))],
      },
    ]),
    priority: ["사신강림", "죽음의 일격", "투창", "분쇄"],
  },
  fri: {
    unit: boss("r3_boss", "수호신 제이브", "만능형", { atk: 3181, def: 1023, hp: 30000, speed: 25 }, [
      {
        slot: "basic",
        name: "기본 공격",
        text: `기본 공격\n단일 적군\n- 물리 공격력의 120%만큼 1회 피해\n${statusLine("용염", 2)}` + detail("용염"),
        ops: [dmg("단일 적군", 120), status("단일 적군", "용염", 2)],
      },
      {
        slot: "skill1",
        name: "분노의 일격",
        cooldown: 60,
        text:
          `분노의 일격\n[쿨타임] : 60\n모든 적군\n- 물리 공격력의 120%만큼 1회 피해\n- 피해 대상이 1명 줄어들 때마다 15%만큼 피해량 증가\n${statusLine("기절", 2)}` +
          detail("기절"),
        ops: [dmg("모든 적군", 120, { perFewerTargetPct: 15 }), status("모든 적군", "기절", 2)],
      },
      {
        slot: "skill2",
        name: "용의 분노",
        cooldown: 60,
        text:
          `용의 분노\n[쿨타임] : 60\n모든 적군\n- 물리 공격력의 55%만큼 2회 관통 피해\n- 피해 대상이 1명 줄어들 때마다 각 공격마다 8%만큼 피해량 증가\n${statusLine("용염", 2)}` +
          detail("용염"),
        ops: [dmg("모든 적군", 55, { hits: 2, piercing: true, perFewerTargetPct: 8 }), status("모든 적군", "용염", 2)],
      },
      {
        slot: "passive",
        name: "복수의 갑옷",
        text:
          "복수의 갑옷\n자신\n- 반격 [25% 확률] [상시]\n반격 발동 시 적군 3명\n- 물리 공격력의 60%만큼 1회 피해 [치명타 확률 100%, 치명타 피해 500% 추가 적용]\n" +
          `${statusLine("용염", 2)}` +
          detail("용염"),
        ops: [counter(25), dmg("반격 발동 시 적군 3명", 60, { counter: true, critRateBonusPct: 100 }), status("반격 발동 시 적군 3명", "용염", 2, { counter: true })] /* 치명타 피해 +500% = 엔진 기믹 */,
      },
    ]),
    priority: ["분노의 일격", "용의 분노", "분쇄", "투창"],
  },
  sat: {
    unit: boss("r3_boss", "혹한의 폭군 스파이크", "만능형", { atk: 3181, def: 1323, hp: 60000, speed: 25 }, [
      basic(120),
      {
        slot: "skill1",
        name: "혹한의 일격",
        cooldown: 40,
        text:
          `혹한의 일격\n[쿨타임] : 40\n단일 적군\n- 물리 공격력의 195%만큼 1회 피해\n${statusLine("빙결", 3)}\n` +
          `주 스킬 대상과 동일 열 적군\n- 물리 공격력의 75%만큼 1회 피해\n${statusLine("빙결", 3)}` +
          detail("빙결"),
        ops: [dmg("단일 적군", 195), status("단일 적군", "빙결", 3), dmg("주 스킬 대상과 동일 열 적군", 75, { macro: 2 }), status("주 스킬 대상과 동일 열 적군", "빙결", 3, { macro: 2 })],
      },
      {
        slot: "skill2",
        name: "혹한의 지진",
        cooldown: 80,
        text: `혹한의 지진\n[쿨타임] : 80\n모든 적군\n- 물리 공격력의 80%만큼 2회 피해\n- 각 공격마다 빙결 [100% 확률] [2턴 지속]` + detail("빙결"),
        ops: [dmg("모든 적군", 80, { hits: 2 }), status("모든 적군", "빙결", 2)],
      },
      // 혹한의 기운(치확 100%)·혹한의 숨결(치피 +500%): 스파이크 액티브 스킬에만 → 엔진 칸 (pve.frostAura)
    ]),
    priority: ["분쇄", "혹한의 지진", "혹한의 일격", "투창"],
  },
  sun: {
    unit: boss("r3_boss", "지옥의 군주 크리스", "만능형", { atk: 2983, def: 1625, hp: 60000, speed: 25 }, [
      {
        slot: "basic",
        name: "기본 공격",
        text: `기본 공격\n단일 적군\n- 물리 공격력의 120%만큼 1회 피해\n${statusLine("즉사", 3)}` + detail("즉사"),
        ops: [dmg("단일 적군", 120), status("단일 적군", "즉사", 3)],
      },
      {
        slot: "skill1",
        name: "어둠의 일격",
        cooldown: 30,
        // 원문에 즉사가 두 줄 = 한 번에 2회 중첩 → 즉시 사망
        text: `어둠의 일격\n[쿨타임] : 30\n단일 적군\n- 물리 공격력의 300%만큼 1회 피해\n${statusLine("즉사", 3)}\n${statusLine("즉사", 3)}` + detail("즉사"),
        ops: [dmg("단일 적군", 300), status("단일 적군", "즉사", 3), status("단일 적군", "즉사", 3)],
      },
      {
        slot: "skill2",
        name: "어둠의 속삭임",
        cooldown: 70,
        text: `어둠의 속삭임\n[쿨타임] : 70\n모든 적군\n- 물리 공격력의 160%만큼 1회 피해\n${statusLine("즉사", 3)}` + detail("즉사"),
        ops: [dmg("모든 적군", 160), status("모든 적군", "즉사", 3)],
      },
    ]),
    priority: ["어둠의 속삭임", "어둠의 일격", "투창", "분쇄"],
  },
};

/** 일요일 쫄 '공성 방패': 자신이 적의 공격에 적중당할 시 공격력이 가장 높은 아군 스킬 쿨타임 감소 15초 (감쇄 99%는 엔진 칸) */
const SUN_SHIELD: SiegeSkillDef = {
  slot: "passive",
  name: "공성 방패",
  text: "공성 방패\n공격력이 가장 높은 아군\n- 자신이 적의 공격에 적중당할 시 스킬 쿨타임 감소 15초",
  ops: [onHitReceived(cdDownHighestAtkAlly(15))],
};

/**
 * 공성전 보스 패시브 (사용자 2026-12-10): 모든 보스 = <자신> 공성전 감쇄 [상시] · 30턴 후 광폭화 [상시].
 * 레이첼·델론즈·제이브는 자기 패시브가 더 있음. 이름·아이콘 = 그 영웅 6성 패시브.
 * 감쇄·광폭화는 엔진 칸(PveUnitFlags reduction·berserk)이 이미 처리 → 여기 줄은 화면 표시용(withSiegeBossPassive)
 */
/** 보스 패시브 줄 + 부가효과 상세('공성전 감쇄' 요일 묶음 수치 · '광폭화') */
function bossSiegePassiveLines(day: SiegeDay): { lines: string; detail: string } {
  const g = SIEGE_REDUCTION_GROUP[day];
  return {
    lines: `- ${SIEGE_REDUCTION_EFFECT_NAME} [상시]\n- 30턴 후 광폭화 [상시]`,
    detail:
      `- ${SIEGE_REDUCTION_EFFECT_NAME}\n${siegeReductionDetailLines(SIEGE_REDUCTION_VERSIONS[g].boss).join("\n")}\n` +
      `- 광폭화\n${SIEGE_BERSERK_DETAIL}`,
  };
}
const BOSS_PASSIVE_NAME: Partial<Record<SiegeDay, string>> = {
  mon: "견고한 방패",
  tue: "포디나의 분노",
  sat: "혹한의 심장",
  sun: "영혼 흡수",
};
/** 화면 표시용 보스(패시브 줄 더함). 엔진 자료(getSiegeDay)는 그대로 — 빈 패시브를 넣으면 원문 해석으로 전투 결과가 바뀜 */
export function withSiegeBossPassive(day: SiegeDay, unit: SiegeEnemyDef): SiegeEnemyDef {
  const { lines, detail } = bossSiegePassiveLines(day);
  const own = unit.skills.find((sk) => sk.slot === "passive");
  if (own) {
    // 이름 줄 → 자신: 공성전 감쇄·광폭화 → 원래 패시브 줄 → 부가효과 상세(공성전 감쇄·광폭화 → 원래 상세)
    const [nameLine, ...rest] = own.text.split("\n");
    const body = rest.join("\n");
    const cut = body.indexOf("부가효과 상세내용");
    const main = (cut >= 0 ? body.slice(0, cut) : body).trimEnd();
    const ownDetail = cut >= 0 ? body.slice(cut + "부가효과 상세내용".length).trim() : "";
    const text = `${nameLine}\n자신\n${lines}\n${main}\n부가효과 상세내용\n${detail}${ownDetail ? `\n${ownDetail}` : ""}`;
    return { ...unit, skills: unit.skills.map((sk) => (sk === own ? { ...sk, text } : sk)) };
  }
  const name = BOSS_PASSIVE_NAME[day] ?? "공성전 보스";
  return {
    ...unit,
    skills: [...unit.skills, { slot: "passive", name, text: `${name}\n자신\n${lines}\n부가효과 상세내용\n${detail}`, ops: [] }],
  };
}

export function getSiegeDay(day: SiegeDay): SiegeDayDef {
  const b = BOSS[day];
  const rounds: SiegeRoundDef[] = [round1(day), round2(day), { round: 3, units: [b.unit, ...round3Minions(day)], skillPriority: b.priority }];
  if (day === "sun") for (const r of rounds) for (const u of r.units) if (!u.mainBoss) u.skills = [...u.skills, SUN_SHIELD];
  return { day, label: SIEGE_DAY_LABEL[day], rounds };
}
