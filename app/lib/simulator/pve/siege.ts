// PvE 공성전: 적군 데이터(siegeData.ts) → 엔진 팀(CompiledTeamSpec) + Battle params.pve
// - 스킬은 영웅과 같은 원문 해석기(compileTeamSetup)로 만들고, 스탯은 명세서 고정값으로 덮어씀 (레벨·장비·진형 계산 없음)
// - 공성전 전용 규칙은 유닛 칸 spec.pve 로 넣고 엔진이 읽는다 (battle/pve.ts)
import { compileTeamSetup } from "../compiler";
import type { GuideHeroSlot, GuideTeamConfig } from "@/lib/guideCatalog";
import type { CompiledTeamSpec, CompiledUnitSpec, PveBattleConfig, PveUnitFlags, SimCatalog, SimHeroData } from "../simTypes";
import { siegeSkillIconPath } from "./siegeIcons";
import { DAY_REDUCTION, SIEGE_DAYS, getSiegeDay, withSiegeBossPassive, type SiegeDay, type SiegeEnemyDef, type SiegeRoundDef } from "./siegeData";

const FORMATION = "밸런스 진형 (전3 / 후2)"; // 진형 버프는 고정 스탯 덮어쓰기로 무시됨, 열은 적군 칸의 row

/** PvE 적군 이름(예: '절대 수호자 루디', '친위대 룩')에서 도감 영웅을 범용적으로 찾아 초상화·스킬 아이콘을 재사용 */
export function resolveSiegeEnemyVisuals(
  e: SiegeEnemyDef,
  heroes: ReadonlyArray<{ id: string; name: string; image_path?: string | null; skills?: ReadonlyArray<{ name: string; slot: string; icon_path?: string | null; form_id?: string | null }> }>,
): { matchedHeroId: string | null; imagePath: string | null; skillIconBySlot: Record<string, string | null>; skillIconByName: Record<string, string | null> } {
  const tokens = e.name.trim().split(/\s+/);
  const lastWord = tokens[tokens.length - 1] ?? e.name;
  const matched =
    heroes.find((h) => h.name === e.name) ??
    heroes.find((h) => h.name === lastWord) ??
    heroes.find((h) => lastWord.length >= 2 && h.name.includes(lastWord)) ??
    null;
  const skillIconBySlot: Record<string, string | null> = {};
  const skillIconByName: Record<string, string | null> = {};
  if (matched?.skills) {
    // 보스 스킬 = 그 영웅 6성 스킬 아이콘 (사용자 2026-12-10). 6성 형태(form_id …-6)를 먼저 넣고, 이름은 띄어쓰기 무시('방어준비' = '방어 준비')
    const six = (sk: { form_id?: string | null }) => (sk.form_id ? /-6$/.test(sk.form_id) : false);
    const ordered = [...matched.skills].sort((a, b) => Number(six(b)) - Number(six(a)));
    for (const sk of ordered) {
      if (sk.icon_path) {
        if (!skillIconBySlot[sk.slot]) skillIconBySlot[sk.slot] = sk.icon_path;
        if (!skillIconByName[sk.name]) skillIconByName[sk.name] = sk.icon_path;
        const bare = sk.name.replace(/\s+/g, "");
        if (!skillIconByName[bare]) skillIconByName[bare] = sk.icon_path;
      }
    }
  }
  return {
    matchedHeroId: matched?.id ?? null,
    imagePath: matched?.image_path ?? null,
    skillIconBySlot,
    skillIconByName,
  };
}

/** 공성전 적군 스킬 아이콘: 쫄 = 공성전 전용(siegeIcons), 보스 = 같은 영웅 6성 스킬 아이콘(이름 → 칸 순) */
export function siegeEnemySkillIcon(
  day: SiegeDay,
  e: SiegeEnemyDef,
  sk: Pick<SiegeEnemyDef["skills"][number], "slot" | "name">,
  heroes: Parameters<typeof resolveSiegeEnemyVisuals>[1],
): string | null {
  const own = siegeSkillIconPath(day, e, sk);
  if (own) return own;
  const vis = resolveSiegeEnemyVisuals(e, heroes);
  return vis.skillIconByName[sk.name] ?? vis.skillIconByName[sk.name.replace(/\s+/g, "")] ?? vis.skillIconBySlot[sk.slot] ?? null;
}

function enemyHero(day: SiegeDay, round: number, e: SiegeEnemyDef, catalog?: SimCatalog): SimHeroData {
  const id = `pve_siege_${day}_r${round}_${e.key}`;
  const formId = `${id}-form`;
  const vis = catalog ? resolveSiegeEnemyVisuals(e, catalog.heroes) : null;
  return {
    id,
    name: e.name,
    role: e.role,
    rarity_code: 0,
    rarity_label: "공성전",
    faction: "공성전",
    weapon_type: null,
    attack_type: "물리",
    image_path: vis?.imagePath ?? null,
    forms: [
      {
        id: formId,
        hero_id: id,
        form: "각성",
        image_path: vis?.imagePath ?? null,
        base_stats_json: JSON.stringify({ physical_attack: e.stats.atk, magic_attack: 0, defense: e.stats.def, hp: e.stats.hp, speed: e.stats.speed }),
        transcendence_json: "[]",
        potentials_json: JSON.stringify({ stage_rules: [], levels: [] }),
      },
    ],
    skills: e.skills.map((sk, i) => ({
      id: `${id}-${sk.slot}-${i}`,
      form_id: formId,
      hero_id: id,
      sort_order: i,
      slot: sk.slot,
      kind: sk.slot === "basic" ? "기본 공격" : sk.slot === "passive" ? "패시브" : "액티브",
      name: sk.name,
      cooldown_seconds: sk.cooldown ?? null,
      awakening_gauge_cost: null,
      // 공성전 적군 전용 아이콘 먼저, 없으면 같은 이름 영웅 아이콘
      icon_path: catalog ? siegeEnemySkillIcon(day, e, sk, catalog.heroes) : siegeSkillIconPath(day, e, sk),
      raw_excerpt: sk.text,
      components_json: "[]",
      // 엔진이 읽는 op (siegeOps.ts 로 손으로 적은 것). 원문은 표시용
      micro_ops_json: JSON.stringify(sk.ops),
    })),
  };
}

function flagsFor(day: SiegeDay, round: SiegeRoundDef, e: SiegeEnemyDef): PveUnitFlags {
  const red = DAY_REDUCTION[day];
  const r3 = round.round === 3;
  const f: PveUnitFlags = {
    round: round.round,
    reduction: { ...(e.mainBoss ? red.boss : red.minion) },
  };
  if (r3) {
    f.isBoss = true;
    f.ccImmune = true;
    f.executeImmune = true;
    f.hpFloorRatio = e.mainBoss ? 0.2 : 0.25;
  }
  // 레이첼 화상·델론즈 무효화·일요일 쿨타임 감소는 패시브 op(감시표)로, 아래 둘은 엔진 칸으로
  if (e.mainBoss) {
    f.berserk = true;
    if (day === "fri") f.gimmick = "jave_counter_crit";
    if (day === "sat") f.gimmick = "spike_frost";
  } else if (day === "sat" && r3 && e.key === "r3_chancellor") {
    f.gimmick = "frost_giver";
  }
  return f;
}

/** 명세서 고정 스탯으로 덮어씀 (치확 0, 치피 150, 효적은 표 값, 나머지 0) */
function applyFixedStats(u: CompiledUnitSpec, e: SiegeEnemyDef): void {
  u.s1Atk = e.stats.atk;
  u.s1Def = e.stats.def;
  u.s1Hp = e.stats.hp;
  u.baseSpeed = e.stats.speed;
  u.critRate = e.stats.critRate ?? 0;
  u.critDamage = e.stats.critDamage ?? 150;
  u.weakRate = 0;
  u.weakDmgUp = 0;
  u.blockRate = 0;
  u.effectHit = e.stats.effectHit ?? 0;
  u.effectResist = 0;
  u.effectApplyUp = 0;
  u.damageReduction = 0;
  u.damageAmp = 0;
  u.shred = 0;
  u.resilience = 0;
  u.regeneration = 0;
  u.defIgnorePct = 0;
  u.incomingHealPct = 0;
}

export function compileSiegeRound(day: SiegeDay, round: SiegeRoundDef, catalog: SimCatalog): CompiledTeamSpec {
  const heroes = round.units.map((e) => enemyHero(day, round.round, e, catalog));
  const slots: GuideHeroSlot[] = round.units.map((e, i) => ({
    slot: e.slot,
    position: e.row === "front" ? "전열" : "후열",
    heroId: heroes[i].id,
    form: "각성",
    transcendence: 0,
    gearSet: "노템",
    set1Id: "none",
    exclusiveEquipped: false,
    mainAccId: "",
    mainAccGrade: 6,
    refAccId: "",
    refAccGrade: 6,
    note: "",
  })) as GuideHeroSlot[];
  const teamConfig = {
    teamIndex: round.round,
    teamLabel: `공성전 ${round.round}라운드`,
    formation: FORMATION,
    petName: "",
    petSkillLevel: 0,
    slots,
    reservedSkills: [],
    timelineSkills: [],
  } as unknown as GuideTeamConfig;
  const team = compileTeamSetup(
    { side: "enemy", teamConfig, maxTeamSize: 5, controlMode: "full_ai" },
    { ...catalog, heroes: [...catalog.heroes, ...heroes] }
  );
  // 엔진 칸·스탯 덮어쓰기 (compileTeamSetup 이 넣은 순서 = slots 순서)
  team.units.forEach((u, i) => {
    const e = round.units[i];
    applyFixedStats(u, e);
    u.row = e.row;
    u.slot = e.slot;
    u.pve = flagsFor(day, round, e);
  });
  team.totalSpeed = round.units.reduce((s, e) => s + e.stats.speed, 0);
  team.ignoreFormationBonus = true;
  team.pveRound = round.round;
  if (round.skillPriority?.length) team.skillPriority = [...round.skillPriority];
  return team;
}

/** 공성전 하루치: 1라운드 팀(enemyTeam 자리) + PvE 설정(2·3라운드) */
export function buildSiegeBattle(day: SiegeDay, catalog: SimCatalog): { enemyTeam: CompiledTeamSpec; pve: PveBattleConfig } {
  const def = getSiegeDay(day);
  const teams = def.rounds.map((r) => compileSiegeRound(day, r, catalog));
  return {
    enemyTeam: teams[0],
    pve: { mode: "siege", label: def.label, maxTurns: 70, waves: teams.slice(1) },
  };
}

/** UI 도감/스킬 팝오버용: 월~일 1R~3R 모든 공성전 적군 영웅·스킬 목록 반환 */
export function getAllSiegeEnemyHeroes(catalog: SimCatalog): SimHeroData[] {
  const seen = new Set<string>();
  const out: SimHeroData[] = [];
  for (const day of SIEGE_DAYS) {
    const def = getSiegeDay(day);
    for (const round of def.rounds) {
      for (const e of round.units) {
        const hero = enemyHero(day, round.round, e, catalog);
        if (!seen.has(hero.id)) {
          seen.add(hero.id);
          out.push(hero);
        }
      }
    }
  }
  return out;
}

/**
 * 3R 보스 패시브 (전투 재생 상단 보스 스킬 줄 맨 오른쪽 표시용, 사용자 2026-12-10).
 * 모든 보스 = 공성전 감쇄·30턴 후 광폭화 (+ 레이첼·델론즈·제이브는 자기 패시브). 이름·아이콘 = 그 영웅 6성 패시브
 */
export function siegeBossPassive(
  day: SiegeDay,
  catalog?: SimCatalog | null,
): { name: string; iconPath: string | null; text: string } | null {
  const r3 = getSiegeDay(day).rounds.find((r) => r.round === 3);
  const b0 = r3?.units.find((u) => u.mainBoss);
  if (!b0) return null;
  const b = withSiegeBossPassive(day, b0);
  const p = b.skills.find((sk) => sk.slot === "passive");
  if (!p) return null;
  return { name: p.name, iconPath: catalog ? siegeEnemySkillIcon(day, b, p, catalog.heroes) : null, text: p.text };
}
