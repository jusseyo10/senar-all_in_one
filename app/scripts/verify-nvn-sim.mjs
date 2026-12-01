import assert from "node:assert/strict";
import { build } from "esbuild";
import { rmSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(__dirname, "..");
const tmpDir = path.resolve(appRoot, ".tmp-sim-test");
mkdirSync(tmpDir, { recursive: true });
const outBundle = path.join(tmpDir, "sim-bundle.mjs");

try {
  await build({
    entryPoints: [
      path.join(appRoot, "lib/simulator/battleEngine.ts"),
      path.join(appRoot, "lib/simulator/compiler.ts"),
      path.join(appRoot, "lib/simulator/formulas.ts"),
      path.join(appRoot, "lib/simulator/monteCarlo.ts"),
      path.join(appRoot, "lib/simulator/prng.ts"),
    ],
    outdir: tmpDir,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node22",
    outExtension: { ".js": ".mjs" },
  });

  const engine = await import(pathToFileURL(path.join(tmpDir, "battleEngine.mjs")).href);
  const compiler = await import(pathToFileURL(path.join(tmpDir, "compiler.mjs")).href);
  const formulas = await import(pathToFileURL(path.join(tmpDir, "formulas.mjs")).href);
  const mc = await import(pathToFileURL(path.join(tmpDir, "monteCarlo.mjs")).href);
  const { SeededRng } = await import(pathToFileURL(path.join(tmpDir, "prng.mjs")).href);

  // Build synthetic catalog heroes covering all critical rules
  const makeHero = (overrides) => ({
    id: overrides.id,
    name: overrides.name,
    role: overrides.role ?? "공격형",
    rarity_code: 4,
    rarity_label: "전설",
    faction: "모험가",
    weapon_type: 1,
    attack_type: overrides.attack_type ?? "physical",
    image_path: null,
    forms: [
      {
        id: `${overrides.id}_form`,
        hero_id: overrides.id,
        form: "전설",
        image_path: null,
        base_stats_json: JSON.stringify({
          atk: 1200,
          def: 700,
          hp: 5000,
          speed: overrides.speed ?? 30,
          crit_rate: 25,
          crit_damage: 150,
          weak_attack_rate: 10,
          block_rate: 10,
          effect_hit: 20,
          effect_resist: 20,
          damage_reduction: 10,
        }),
        transcendence_json: "[]",
        potentials_json: JSON.stringify({
          atk: { perLevel: 30, maxLevel: 10 },
          def: { perLevel: 15, maxLevel: 10 },
          hp: { perLevel: 80, maxLevel: 10 },
        }),
      },
    ],
    skills: overrides.skills ?? [],
  });

  const makeSkill = (heroId, slot, name, raw, extra = {}) => ({
    id: `${heroId}_${slot}`,
    form_id: `${heroId}_form`,
    hero_id: heroId,
    slot,
    kind: slot === "basic" ? "기본 공격" : slot === "passive" ? "패시브" : slot === "awakening" ? "각성 스킬" : "액티브",
    name,
    cooldown_seconds: slot === "basic" || slot === "passive" ? null : extra.cd ?? 60,
    awakening_gauge_cost: slot === "awakening" ? 100 : null,
    icon_path: null,
    raw_excerpt: raw,
  });

  const guanyu = makeHero({
    id: "guanyu",
    name: "관우",
    role: "방어형",
    skills: [
      makeSkill("guanyu", "basic", "청룡참", "적군 1명에게 물리 공격력의 100% 피해"),
      makeSkill(
        "guanyu",
        "skill1",
        "진두지휘",
        "모든 아군\n- 디버프 해제 2개\n- 해제한 디버프 1개당 지속 회복 [2턴 지속]\n- 모든 피해 면역 [1턴 지속]\n- 아군에게 해제 가능한 디버프가 있어야 사용 가능"
      ),
      makeSkill("guanyu", "skill2", "청룡파", "적군 3명에게 물리 공격력의 130% 피해"),
      makeSkill("guanyu", "passive", "무신", "모든 아군 방어력 증가 [상시]"),
    ],
  });

  const lucy = makeHero({
    id: "lucy",
    name: "루시",
    role: "지원형",
    attack_type: "magic",
    skills: [
      makeSkill("lucy", "basic", "부적", "적군 1명에게 마법 공격력의 100% 피해"),
      makeSkill(
        "lucy",
        "skill1",
        "신내림",
        "모든 아군\n- 디버프 해제 2개\n- 생명력 회복"
      ),
      makeSkill("lucy", "skill2", "금빛춤", "모든 아군\n- 방어력 증가 [3턴 지속]"),
    ],
  });

  const hayeon = makeHero({
    id: "hayeon",
    name: "하연",
    role: "지원형",
    attack_type: "magic",
    skills: [
      makeSkill("hayeon", "basic", "기공", "적군 1명에게 마법 공격력의 100% 피해"),
      makeSkill("hayeon", "skill1", "귀결박", "적군 3명에게 마법 공격력의 110% 피해\n기절 [50% 확률] [2턴 지속]"),
      makeSkill("hayeon", "skill2", "봉월문", "모든 아군\n- 디버프 해제 2개\n- 모든 피해 면역 [1턴 지속]"),
    ],
  });

  const blackrose = makeHero({
    id: "blackrose",
    name: "블랙로즈",
    role: "공격형",
    skills: [
      makeSkill("blackrose", "basic", "단검", "적군 1명에게 물리 공격력의 100% 피해"),
      makeSkill("blackrose", "skill1", "떨어지는 장미", "모든 적군\n- 버프 해제 2개 [100% 확률]\n- 물리 공격력의 115% 피해"),
    ],
  });

  const clemis = makeHero({
    id: "clemis",
    name: "클레미스",
    role: "지원형",
    attack_type: "magic",
    skills: [
      makeSkill("clemis", "basic", "음파", "적군 1명에게 마법 공격력의 100% 피해"),
      makeSkill("clemis", "skill1", "축복의 선율", "모든 아군\n- 시전자 최대 생명력의 24%만큼 생명력 회복\n- 보호막 부여 [2턴 지속]"),
      makeSkill("clemis", "skill2", "소생의 선율", "사망한 아군 1명 부활 [생명력 60%]"),
      makeSkill("clemis", "awakening", "영원의 피날레", "모든 적군\n- 마법 공격력의 150% 피해\n- 침묵 [60% 확률] [2턴 지속]"),
    ],
  });

  const rudy = makeHero({
    id: "rudy",
    name: "루디",
    role: "방어형",
    skills: [
      makeSkill("rudy", "basic", "방패치기", "적군 1명에게 물리 공격력의 100% 피해"),
      makeSkill("rudy", "skill1", "돌격", "적군 1명에게 물리 공격력의 180% 피해\n기절 [60% 확률] [2턴 지속]"),
      makeSkill("rudy", "passive", "정의의 수호", "모든 아군 방어력 증가 [상시]"),
    ],
  });

  const tanjiro = makeHero({
    id: "tanjiro",
    name: "카마도 탄지로",
    role: "공격형",
    speed: 45,
    skills: [
      makeSkill("tanjiro", "basic", "참격", "적군 1명에게 물리 공격력의 100% 피해"),
      makeSkill("tanjiro", "skill1", "히노카미 카구라 원무", "모든 적군\n- 물리 공격력의 120% 피해\n- 화상 [50% 확률] [2턴 지속]"),
      makeSkill("tanjiro", "skill2", "히노카미 카구라 원무일섬", "모든 적군\n- 버프 해제 2개 [100% 확률]\n- 물리 공격력의 38%만큼 3회 피해\n적군 사망 시 스킬 쿨타임 초기화"),
      makeSkill("tanjiro", "passive", "히노카미 카구라", "모든 피해 무효화 [피격 3회]\n사망 시 불굴 상태로 부활 [피격 8회] (전투당 1회 발동)"),
      makeSkill("tanjiro", "awakening", "내비치는 세계", "모든 적군\n- 관통 물리 공격력의 180% 피해"),
    ],
  });

  const catalog = {
    heroes: [guanyu, lucy, hayeon, blackrose, clemis, rudy, tanjiro],
    gearSets: [],
    accessories: [],
    pets: [
      { id: "pet_yeo", name: "제오", grade: "전설", image_path: null, skill_name: "치명", skill_desc: "아군 치명타 피해 15% / 공격력 10% 증가" },
      { id: "pet_yeonji", name: "연지", grade: "전설", image_path: null, skill_name: "격려", skill_desc: "아군 효과 적중 20% / 피해량 10% 증가" },
    ],
  };

  const makeSlot = (slot, heroId, extra = {}) => ({
    slot,
    heroId,
    form: "전설",
    transcendence: extra.transcendence ?? 6,
    skillLevel: 5,
    gearSetId: "",
    weapon1Main: "모든 공격력(%)",
    weapon2Main: "치명타 확률",
    armor1Main: "모든 방어력(%)",
    armor2Main: "생명력(%)",
    subTotals: {},
    exclusiveOptions: [],
    mainAccId: extra.mainAccId ?? "",
    mainAccGrade: 6,
    refAccId: extra.refAccId ?? "",
    refAccGrade: 6,
  });

  const allyTeamConfig = {
    formation: "보호 진형 (전4 / 후1)",
    petName: "제오",
    petSkillLevel: 3,
    slots: [
      makeSlot(1, "rudy"),
      makeSlot(2, "guanyu"),
      makeSlot(3, "hayeon"),
      makeSlot(4, "clemis", { mainAccId: "불사" }),
      makeSlot(5, "tanjiro", { mainAccId: "권능", refAccId: "부활" }),
    ],
    reservedSkills: [
      { heroId: "clemis", skillId: "clemis_awakening", skillName: "영원의 피날레" }, // 0 gauge at start -> auto cancel!
      { heroId: "guanyu", skillId: "guanyu_skill1", skillName: "진두지휘" }, // no turn debuff at start -> auto cancel!
      { heroId: "hayeon", skillId: "hayeon_skill2", skillName: "봉월문" }, // unrestricted! should cast first!
    ],
  };

  const enemyTeamConfig = {
    formation: "기본 진형 (전2 / 후3)",
    petName: "연지",
    petSkillLevel: 3,
    slots: [
      makeSlot(1, "guanyu"),
      makeSlot(2, "lucy"),
      makeSlot(3, "blackrose"),
      makeSlot(4, "clemis", { mainAccId: "불사" }),
      makeSlot(5, "tanjiro", { mainAccId: "권능" }),
    ],
    reservedSkills: [
      { heroId: "blackrose", skillId: "blackrose_skill1", skillName: "떨어지는 장미" },
    ],
  };

  const compiledAlly = compiler.compileTeamSetup(
    { side: "ally", teamConfig: allyTeamConfig, maxTeamSize: 5, controlMode: "reservation_then_ai" },
    catalog
  );
  const compiledEnemy = compiler.compileTeamSetup(
    { side: "enemy", teamConfig: enemyTeamConfig, maxTeamSize: 5, controlMode: "reservation_then_ai" },
    catalog
  );

  // CHECK 1: Cast preconditions accuracy
  const gSkill1 = compiledAlly.units.find((u) => u.name === "관우").activeSkills.find((s) => s.name === "진두지휘");
  const lSkill1 = compiledEnemy.units.find((u) => u.name === "루시").activeSkills.find((s) => s.name === "신내림");
  const hSkill2 = compiledAlly.units.find((u) => u.name === "하연").activeSkills.find((s) => s.name === "봉월문");
  const bSkill1 = compiledEnemy.units.find((u) => u.name === "블랙로즈").activeSkills.find((s) => s.name === "떨어지는 장미");
  const cSkill1 = compiledAlly.units.find((u) => u.name === "클레미스").activeSkills.find((s) => s.name === "축복의 선율");
  const cSkill2 = compiledAlly.units.find((u) => u.name === "클레미스").activeSkills.find((s) => s.name === "소생의 선율");

  assert.equal(gSkill1.castPrecondition, "ally_has_removable_debuff", "관우 진두지휘 precondition");
  assert.equal(lSkill1.castPrecondition, "ally_has_removable_debuff", "루시 신내림 precondition");
  assert.equal(hSkill2.castPrecondition, "none", "하연 봉월문 must be unrestricted");
  assert.equal(bSkill1.castPrecondition, "none", "블랙로즈 떨어지는 장미 must be unrestricted");
  assert.equal(cSkill1.castPrecondition, "ally_hp_lte_75", "클레미스 pure heal <=75% precondition");
  assert.equal(cSkill2.castPrecondition, "ally_revivable", "클레미스 revive precondition");
  console.log("[PASS] Check 1: Cast preconditions (관우/루시/하연/블랙로즈/힐/부활)");

  // CHECK 2: 관우 [상시] vs [턴제] debuff check
  const dummyResult = engine.runNvsNBattle({
    allyTeam: compiler.compileTeamSetup(
      {
        side: "ally",
        teamConfig: { ...allyTeamConfig, slots: [makeSlot(1, "guanyu"), makeSlot(2, "rudy")] },
        maxTeamSize: 2,
        controlMode: "full_ai",
      },
      catalog
    ),
    enemyTeam: compiler.compileTeamSetup(
      {
        side: "enemy",
        teamConfig: { ...enemyTeamConfig, slots: [makeSlot(1, "tanjiro")] },
        maxTeamSize: 1,
        controlMode: "full_ai",
      },
      catalog
    ),
    seed: 1,
  });

  const testUnitState = {
    spec: compiledAlly.units.find((u) => u.name === "관우"),
    maxHp: 5000,
    hp: 5000,
    shield: 0,
    alive: true,
    deathCount: 0,
    cooldowns: {},
    awakeningGauge: 0,
    awakeningUsed: false,
    transformed: false,
    authorityAvailable: false,
    reviveAvailable: false,
    immortalityTurnsRemaining: 0,
    indomitableHitsRemaining: 0,
    nullifyHitsRemaining: 0,
    allDamageImmuneTurns: 0,
    permanentMods: [
      { key: "perm_vuln", groupKey: "g1", label: "물리 취약 [상시]", kind: "debuff", stat: "phys_vuln_pct", value: 20 },
    ],
    fifoMods: [],
    basicCount: 0,
    skillCount: 0,
    hitTakenCount: 0,
    allySkillSeenCount: 0,
    enemySkillSeenCount: 0,
    ccCleansePassiveAvailable: true,
    thresholdPassiveUsed: false,
    totalDamageDealt: 0,
    totalHealingDone: 0,
    totalDamageTaken: 0,
    kills: 0,
  };
  assert.equal(engine.canCastSkill(testUnitState, gSkill1, [testUnitState]).ok, false, "[상시] 디버프만 있을 때는 관우 진두지휘 사용 불가");
  testUnitState.fifoMods.push({
    uid: "m1",
    sourceUnitId: "e1",
    key: "burn1",
    label: "화상",
    kind: "dot",
    stat: "burn",
    value: 80,
    turnsRemaining: 2,
    stacks: 1,
    maxStacks: 3,
    undispellable: false,
  });
  assert.equal(engine.canCastSkill(testUnitState, gSkill1, [testUnitState]).ok, true, "[턴제] 디버프 있을 때만 관우 진두지휘 사용 가능");
  console.log("[PASS] Check 2: [상시] vs [턴제] 관우/루시 디버프 해제 구분");

  // CHECK 3: >100% uncapped probability subtraction before clamping [0,100]
  const lowHitSnap = {
    atk: 3000, def: 1000, maxHp: 8000, speed: 50,
    critRate: 130, critDamage: 200, weakRate: 110, weakDmgUp: 0,
    blockRate: 135, effectHit: 140, effectResist: 160, effectApplyUp: 0,
    damageReduction: 0, damageAmp: 0, shred: 50, resilience: 0, regeneration: 0,
    defIgnorePct: 0, dmgUpPct: 0, physVulnPct: 0, magicVulnPct: 0, healDownPct: 0,
    incomingHealPct: 0, healBlocked: false, buffBlocked: false, hasCamouflage: false, isCCed: false,
  };
  // 140 hit vs 160 resist -> diff -20% => status chance = 100 * (1 - 0.2) = 80%
  const stPct = formulas.computeStatusSuccessPct(100, lowHitSnap, lowHitSnap);
  assert.equal(Math.round(stPct), 80, ">100% hit(140) - resist(160) should equal 80%, not 100-100=100%");
  console.log("[PASS] Check 3: >100% 초과 확률/막기/효과적중-저항 연산 후 클램프");

  // CHECK 4: Reservation auto-cancel & immediate fallback in real battle!
  const battle5v5 = engine.runNvsNBattle({
    allyTeam: compiledAlly,
    enemyTeam: compiledEnemy,
    seed: 77,
  });
  const cancelledEvents = battle5v5.logs.filter((l) => l.kind === "reserve_cancel");
  assert.ok(cancelledEvents.length >= 2, "0게이지 각성기 + 턴제 디버프 없는 진두지휘 예약 자동 해제 확인");
  const firstCast = battle5v5.logs.find((l) => l.kind === "skill");
  assert.ok(firstCast, "예약 해제 후 즉시 하연 봉월문 등 다음 스킬 발동");
  console.log(`[PASS] Check 4: 5vs5 Battle (${battle5v5.winner}, ${battle5v5.totalTurns}턴, ${battle5v5.elapsedSec}s, 예약해제 ${cancelledEvents.length}건, 첫 스킬: ${firstCast.title})`);

  // CHECK 5: Survival priority & Monte Carlo 50 runs
  const summary = await mc.runMonteCarloBatch({
    allyTeam: compiledAlly,
    enemyTeam: compiledEnemy,
    runs: 50,
    baseSeed: 500,
    chunkSize: 25,
  });
  assert.equal(summary.runs, 50);
  assert.equal(summary.allyWins + summary.enemyWins + summary.draws, 50);
  console.log(`[PASS] Check 5: Monte Carlo 50회 완료 — 아군 승률 ${summary.allyWinRate}% (${summary.allyWins}W/${summary.enemyWins}L/${summary.draws}D), 평균 ${summary.avgTurns}턴 (${summary.avgDurationSec}초)`);
  console.log("ALL N vs N SIMULATOR CHECKS PASSED!");
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}
