import { unitHasStatus, countTargetStatuses } from "./targetStatus";
import { computeUnitCombatSnapshot } from "./formulas";
import { delayedFollowUp } from "./opWatch";
import type { SeededRng } from "./prng";
import type {
  BattleEffectNote,
  BattleEventLog,
  CompiledModifierTemplate,
  CompiledSkillSpec,
  FifoModifier,
  PermanentModifier,
  UnitState,
} from "./simTypes";

/** 효과 사전 하위 부여(grant) 공통 실행 옵션 (사용자 2026-12-06 '본체 규칙 + 하위 부여') */
export interface EffectGrantOpts {
  sourceUnitId: string;
  /** 시전자 스킬 원문: 부가효과 상세 수치가 사전 기본값보다 우선 */
  skillRaw?: string | null;
  /** 확률 판정: status = 효과 적중·저항 반영(항상 굴림), raw = 확률 그대로(100% 면 굴리지 않음) */
  roll?: "status" | "raw";
  /** 피해 무효화: max = 남은 횟수와 큰 쪽, add = 더함 */
  nullify?: "max" | "add";
  /** 칸 덮어쓰기 (op 칸·초월 값이 사전·상세보다 우선): 부여 key → 값 */
  override?: Record<string, { value?: number; turns?: number }>;
  /** 붙일 버프·디버프 key·이름 (같은 효과 갱신 규칙이 key 로 묶임) */
  keyOf?: (grantKey: string, stat: string) => string;
  labelOf?: (grantLabel: string) => string;
  /** 부여한 버프·디버프를 해제 불가로 (악성 채무 변환 중첩) */
  undispellable?: boolean;
}

export interface HookRuntime {
  /** 상태이상 부여: 시전자 효과 적중 vs 대상 효과 저항으로 굴린 뒤 붙임 (시전자 사망 시 장비·펫·진형 스탯) */
  applyStatusMod: (src: UnitState, target: UnitState, tpl: CompiledModifierTemplate) => boolean;
  /** 효과 사전 하위 부여 실행 (holder 대상). 반환 = 로그용 글 목록, 사전에 부여가 없으면 null */
  applyEffectGrants: (effect: string, holder: UnitState, opts: EffectGrantOpts) => string[] | null;
  units: UnitState[];
  rng: SeededRng;
  turn: number;
  elapsedSec: number;
  addFifoMod: (
    target: UnitState,
    sourceUnitId: string,
    tpl: CompiledModifierTemplate
  ) => boolean;
  addPermMod: (target: UnitState, mod: PermanentModifier) => void;
  applyHeal: (caster: UnitState, target: UnitState, amount: number, label: string) => number;
  applyShield: (
    target: UnitState,
    amount: number,
    turns: number,
    sourceUnitId: string,
    label: string
  ) => void;
  applyDirectFixedDamage: (
    attacker: UnitState,
    defender: UnitState,
    amount: number,
    label: string,
    isPenetrate?: boolean
  ) => number;
  reduceCooldowns: (target: UnitState, sec: number) => void;
  increaseCooldowns: (target: UnitState, sec: number) => void;
  gainAwakening: (target: UnitState, amount: number) => void;
  cleanseCC: (target: UnitState, maxCount?: number) => number;
  triggerFreeSkill: (
    caster: UnitState,
    skill: CompiledSkillSpec,
    reason: "chain" | "counter" | "passive" | "reaction",
    label: string,
    powerScale?: number,
    /** 이 적 한 명에게만 (막기 성공 시 공격자 등) */
    forcedTarget?: UnitState
  ) => void;
  enqueueInterrupt: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  enqueuePostAction: (fn: () => void, ownerUnitId?: string, label?: string) => void;
  /** 행동 정산 묶음에 넣기 (①생존 후속 ②공격 쪽 후속 ③상태 변화 반응), 지금 행동이 끝난 직후 큐 맨 앞 */
  pushActionIrq: (tier: 1 | 2 | 3, fn: () => void, ownerUnitId?: string, label?: string) => void;
  pushLog: (
    kind: BattleEventLog["kind"],
    title: string,
    detail: string,
    actor?: UnitState
  ) => void;
  addEffectNote?: (kind: BattleEffectNote["kind"], text: string) => void;
}

function getAllies(rt: HookRuntime, unit: UnitState, aliveOnly = true): UnitState[] {
  return rt.units.filter(
    (u) => u.spec.side === unit.spec.side && (!aliveOnly || u.alive)
  );
}

function getEnemies(rt: HookRuntime, unit: UnitState, aliveOnly = true): UnitState[] {
  return rt.units.filter(
    (u) => u.spec.side !== unit.spec.side && (!aliveOnly || u.alive)
  );
}

export function isDelayedBuff(mod: FifoModifier): boolean {
  // 후속으로 얻은 버프(key delayed_<스탯>, 이름 '지연 버프 물리 공격력 증가')는 지연 버프 자체가 아님
  return mod.stat === "delayed_buff" || mod.key === "delayed_atk_nullify" || (mod.label.includes("지연 버프") && !mod.key.startsWith("delayed_"));
}

/**
 * Trigger effect when a delayed buff expires by turn countdown or turn reduction
 * (never when directly dispelled).
 */
export function onFifoModifierExpired(
  rt: HookRuntime,
  unit: UnitState,
  mod: FifoModifier,
  reason: "natural_tick" | "turn_reduction" | "dispel"
): void {
  if (!unit.alive) return;
  if (reason === "dispel") return;

  if (isDelayedBuff(mod)) {
    // 후속 효과 = 시전자 스킬 원문 부가효과 상세 (탄지로 지연 버프: 무효화 3회 + 물리 공격력 증가 25% 2턴)
    const src = rt.units.find((u) => u.spec.unitId === mod.sourceUnitId);
    const name = mod.label.replace(/\s*\(.*$/, "").trim() || "지연 버프";
    const raws = src
      ? [src.spec.passiveSkill, src.spec.awakeningSkill, src.spec.basicSkill, ...src.spec.activeSkills].map((k) => k?.rawExcerpt)
      : [];
    // 후속 효과 = 효과 사전 하위 부여 (스킬 상세 수치 우선, 2026-12-06 '본체 규칙 + 하위 부여'). 사전에 부여가 없으면 예전 상세 읽기
    const detailRaw = raws.find((r) => delayedFollowUp(r, name, false)) ?? null;
    const done = rt.applyEffectGrants(name, unit, {
      sourceUnitId: mod.sourceUnitId,
      skillRaw: detailRaw,
      nullify: "max",
      keyOf: (_k, stat) => `delayed_${stat}`,
      labelOf: (l) => `${name} ${l}`,
    });
    if (done) {
      if (done.length) rt.pushLog("survival", `${unit.spec.name} ${name} 발동`, done.join(" + ") + " 획득", unit);
      return;
    }
    // 스킬 상세 먼저, 없으면 효과 사전 (2026-12-06)
    const fu = raws.map((r) => delayedFollowUp(r, name, false)).find(Boolean) ?? delayedFollowUp(null, name, true);
    if (!fu) return;
    if (fu.nullify) unit.nullifyHitsRemaining = Math.max(unit.nullifyHitsRemaining, fu.nullify);
    for (const fm of fu.mods)
      rt.addFifoMod(unit, mod.sourceUnitId, { key: `delayed_${fm.stat}`, label: `${name} ${fm.label}`, kind: "buff", stat: fm.stat, value: fm.value, turns: fm.turns, baseChance: 100 });
    rt.pushLog(
      "survival",
      `${unit.spec.name} ${name} 발동`,
      [fu.nullify ? `모든 피해 무효화 ${fu.nullify}회` : "", ...fu.mods.map((x) => `${x.label} ${x.value}% (${x.turns}턴)`)].filter(Boolean).join(" + ") + " 획득",
      unit
    );
  }
  if (mod.stat === "guardian_spirit" || mod.key.includes("guardian_spirit") || mod.label.includes("수호령")) {
    // 만료 시 부여 = 효과 사전 하위 부여 (모든 피해 면역·행동 제어 면역)
    const src = rt.units.find((u) => u.spec.unitId === mod.sourceUnitId);
    const srcRaw = src
      ? [src.spec.passiveSkill, src.spec.awakeningSkill, src.spec.basicSkill, ...src.spec.activeSkills].map((k) => k?.rawExcerpt).find((r) => r && /부가\s*효과\s*상세[\s\S]*-\s*수호령/.test(r)) ?? null
      : null;
    const done = rt.applyEffectGrants("수호령", unit, {
      sourceUnitId: mod.sourceUnitId,
      skillRaw: srcRaw,
      keyOf: (_k, stat) => (stat === "all_immunity" ? "guardian_spirit_all_imm" : stat === "cc_immunity" ? "guardian_spirit_cc_imm" : `guardian_spirit_${stat}`),
      labelOf: (l) => `수호령 ${l}`,
    });
    if (done) {
      rt.pushLog("survival", `${unit.spec.name} 수호령 발동`, done.join(" + ") + " 획득", unit);
      return;
    }
    rt.addFifoMod(unit, mod.sourceUnitId, {
      key: "guardian_spirit_all_imm",
      label: "수호령 모든 피해 면역",
      kind: "buff",
      stat: "all_immunity",
      value: 1,
      turns: 2,
      baseChance: 100,
    });
    rt.addFifoMod(unit, mod.sourceUnitId, {
      key: "guardian_spirit_cc_imm",
      label: "수호령 행동 제어 면역",
      kind: "buff",
      stat: "cc_immunity",
      value: 1,
      turns: 2,
      baseChance: 100,
    });
    rt.pushLog(
      "survival",
      `${unit.spec.name} 수호령 발동`,
      "모든 피해 면역 + 행동 제어 면역 (2턴) 획득",
      unit
    );
  }
}

/**
 * Stage 0: 전투 시작 영웅별 처리 — 이름 하드코딩은 모두 원문 경로로 옮김 (2026-12-05). 남은 일 없음.
 * - 탄지로: 6초월 내비치는 세계 = 고유 효과 [상시](상세 스탯), 지연 버프 = 전투 시작 op + 만료 후속(상세), 불굴 증가 = survival.indomitable.gainOnEnemyDeath
 * - 루디 각성 링크 = 전투 시작 op, 방어력 증가 = 원문 오라 / 선란 우위 = 전투 시작 op(강화 '턴 상승' 반영)
 * - 기유 고통 감내 = survival.painEndurance / 하연 역할 지원 = hasRoleSupportBonus / 윤건 무효화 증가 = nullifyOnDeclare
 * - 여포 축복 = survival.blessingConditional, 용이무모 = 고유 효과 오라 / 프레이야 무효화 = survival, 신성 = 감시표 op
 */
export function onBattleStartHeroHook(_rt: HookRuntime, _unit: UnitState): void {}

/**
 * Dynamic conditional multiplier before damage hits target.
 */
export function getPreHitConditionalMult(
  attacker: UnitState,
  defender: UnitState,
  skill: CompiledSkillSpec,
  hitTargetCount?: number
): { condMult: number; forcePenetrate: boolean; extraIgnoreDefPct: number; extraAtkCoeff: number } {
  const name = attacker.spec.name;
  let condMult = 1.0;
  let forcePenetrate =
    skill.isPenetrate ||
    // 내비치는 세계 '자신의 모든 공격에 관통 효과가 적용' (부가효과 상세 → always_penetrate)
    attacker.permanentMods.some((m) => m.stat === "always_penetrate") ||
    attacker.fifoMods.some((m) => m.stat === "always_penetrate");
  let extraIgnoreDefPct = 0;
  let extraAtkCoeff = 0;

  // 선란 [연환참] 귀면 3중첩당 추가 피해 · 카마도 탄지로 원무일섬 디버프 1개당 추가 피해 는
  // 조건부 추가 피해 op(bonusDamage.ts)가 원문 계수로 실행한다

  // 시노부 중독 대상 배수, 이브 화상 +25%, 델론즈 강림 강화, 밀리아 2스 방무 +25% 는 원문에 없어 삭제 (사용자 결정 2026-12-05)
  // 겔리두스 빙결 대상 +30%, 여포·젠이츠 HP 45% 이하 +20% 는 원문에 없어 삭제 (사용자 확인 2026-12-05)

  // 대상의 현재 생명력 비율 비례 피해량 증가 (예: 윤건 신속연사 최대 50%) — 생명력 전환 후 최신 HP 반영
  // 대상 상태 조건 방어 무시 전환 (팔라누스 '[표식] 2중첩 이상일 경우 방어 무시 피해로 전환')
  if (skill.condIgnoreDef && unitHasStatus(defender, skill.condIgnoreDef.name, skill.condIgnoreDef.minStacks ?? 1)) {
    extraIgnoreDefPct += skill.condIgnoreDef.pct;
  }
  const hpReq = skill.hpRatioReqStatus;
  if (skill.hpRatioDmgUpMaxPct && skill.hpRatioDmgUpMaxPct > 0 && (!hpReq || unitHasStatus(defender, hpReq.name, hpReq.minStacks ?? 1))) {
    const curHpRatio = Math.max(0, Math.min(1, defender.hp / Math.max(1, defender.maxHp)));
    condMult *= 1 + (skill.hpRatioDmgUpMaxPct / 100) * curHpRatio;
  }
  // 대상 디버프(버프) 1개당 피해량 증가 (세인). 패시브 것은 모든 공격에
  const countStatus = (p: NonNullable<CompiledSkillSpec["dmgUpPerTargetStatus"]>) => {
    // 개수 = 걸린 효과 인스턴스 수. 겹쳐 하나로 합쳐지는 효과(같은 스탯 턴제 버프·중첩형)는 엔진에서 이미 1개,
    // 출혈 2개처럼 따로 걸리는 효과는 2개 (사용자 확인 2026-12-05: 해제도 하나씩)
    const n = countTargetStatuses(defender, p.kind);
    return 1 + (p.pct / 100) * Math.min(p.cap, n);
  };
  if (skill.dmgUpPerTargetStatus) condMult *= countStatus(skill.dmgUpPerTargetStatus);
  const pas = attacker.spec.passiveSkill;
  if (pas && pas !== skill && pas.dmgUpPerTargetStatus) condMult *= countStatus(pas.dmgUpPerTargetStatus);
  // 피해 대상이 1명 줄어들 때마다 N% (소이·차해인·오공)
  if (skill.dmgUpPerFewerTargetPct && hitTargetCount !== undefined && skill.targetCount > hitTargetCount) {
    condMult *= 1 + (skill.dmgUpPerFewerTargetPct / 100) * (skill.targetCount - hitTargetCount);
  }

  return { condMult, forcePenetrate, extraIgnoreDefPct, extraAtkCoeff };
}

/**
 * Post-skill additional hero effects (cooldown reset on kill, fixed dmg, crystal, dispel bonuses, etc.)
 */
export function onSkillResolvedHeroHook(
  rt: HookRuntime,
  caster: UnitState,
  skill: CompiledSkillSpec,
  hitTargets: UnitState[],
  killedTargets: UnitState[],
  dispelledCount: number,
  /** '해당 피해로 처치 시'용: 같은 열 피해(Mac2)로 죽인 적 뺀 목록 (없으면 killedTargets) */
  mainKilledTargets?: UnitState[]
): void {
  const name = caster.spec.name;
  const mainKilled = mainKilledTargets ?? killedTargets;

  // 1. 직접 공격 대상 처치 시 스킬 쿨타임 초기화 (탄지로 원무일섬, 파이 염룡의 연주, 란드그리드, 린, 차해인 등)
  if (mainKilled.length > 0 && (skill.resetCdOnKill || skill.rawExcerpt.includes("적군 사망 시 스킬 쿨타임 초기화"))) {
    caster.cooldowns[skill.skillId] = 0;
    rt.pushLog("skill", `${name} 처치 쿨초`, `[${skill.name}] 직접 대상 처치로 쿨타임 초기화`, caster);
  }

  // 1-A. 직접 피해로 처치 시 이 스킬 쿨타임 N초 감소 (차해인 검무 60초). 초기화가 있으면 그쪽이 먼저
  if (mainKilled.length > 0 && skill.killCdReduceSec && (caster.cooldowns[skill.skillId] ?? 0) > 0) {
    caster.cooldowns[skill.skillId] = Math.max(0, (caster.cooldowns[skill.skillId] ?? 0) - skill.killCdReduceSec);
    rt.pushLog("skill", `${name} 처치 쿨감`, `[${skill.name}] 직접 대상 처치로 쿨타임 ${skill.killCdReduceSec}초 감소`, caster);
  }

  // 1-B. 직접 공격 대상 처치 시 연속 발동 (델론즈 죽음의 일격, 윤건, 이브, 프레이야, 여포, 브란즈&브란셀, 바엘, 실베스타, 젠이츠, 아리스, 쥬다스, 탄지로, 키리엘, 발리스타)
  // 중요: 링크·방호로 비타겟 적이 대신 죽은 경우(killedTargets 비어 있음)에는 연속 발동 미발동!
  // 연속 발동 횟수 제한 (사용자 2026-12-06): 원래 스킬 1회 시전마다 카운터 하나(원문 '최대 N회', 없으면 1).
  // 연속 발동으로 나간 스킬이 또 처치하면 같은 카운터를 이어 씀 → N회에 닿으면 멈춤 (연속 발동 자체를 막는 규칙 아님)
  const budget = skill.chainBudget;
  const ch = budget ? budget.root : skill.chainOnKill;
  const remaining = budget ? budget.remaining : ch?.maxChains ?? 0;
  if (killedTargets.length > 0 && ch && remaining > 0) {
    const rootSkillId = budget?.rootSkillId ?? skill.skillId;
    const rootCooldownSec = budget?.rootCooldownSec ?? skill.cooldownSec;
    const rootSlot = budget?.rootSlot ?? skill.slot;
    const baseSkillId = rootSkillId.replace(/_chain_\d+(?:_\d+)?$/, "");
    const targetSkill = ch.targetSkillName
      ? caster.spec.activeSkills.find((s) => s.name === ch.targetSkillName) ?? skill
      : caster.spec.activeSkills.find((s) => s.skillId === baseSkillId) ?? skill;
    const used = ch.maxChains - remaining + 1;
    const scaledSkill: CompiledSkillSpec = {
      ...targetSkill,
      skillId: `${targetSkill.skillId}_chain_${Math.round(ch.powerScale * 100)}${used > 1 ? `_${used}` : ""}`,
      chainBudget: { remaining: remaining - 1, root: ch, rootSkillId, rootCooldownSec, rootSlot },
    };
    const pctLabel = Math.round(ch.powerScale * 100);
    const countLabel = ch.maxChains > 1 ? ` ${used}/${ch.maxChains}회` : "";
    // 연속 발동 = 행동 정산 ② (생존 후속 뒤, 사망 반응 앞, 사용자 2026-12-06)
    rt.pushActionIrq(2, () => {
      if (!caster.alive || caster.fifoMods.some((m) => m.kind === "cc")) return;
      rt.triggerFreeSkill(
        caster,
        scaledSkill,
        "chain",
        `${name} 연속 발동 [${targetSkill.name}] (${pctLabel}% 위력${countLabel})`,
        ch.powerScale
      );
      // 연속 발동이 나가면 원래 스킬 쿨타임은 연속 발동 시전이 끝난 뒤부터 돈다 (사용자 2026-12-06, 윤건 2스 112초).
      // 그 뒤 끼어든 행동(연속 발동으로 죽은 아일린 부활 등)의 시간은 다시 쿨에서 빠짐
      if (rootCooldownSec > 0 && rootSlot !== "basic" && (caster.cooldowns[rootSkillId] ?? 0) > 0) {
        const hastePct = computeUnitCombatSnapshot(caster).hastePct;
        caster.cooldowns[rootSkillId] = Math.max(0, rootCooldownSec * (1 - hastePct / 100));
      }
    }, caster.spec.unitId, `${name} 연속 발동 [${targetSkill.name}]`);
  } else if (killedTargets.length > 0 && budget && ch) {
    rt.pushLog("skill", `${name} 연속 발동 횟수 끝`, `[${skill.name}] 최대 ${ch.maxChains}회 연속 발동을 다 써서 더 안 나감`, caster);
  }

  // 2. 관우 해제한 디버프 1개당 지속 회복은 원문 줄(perDispelledDebuff)이 처리. 루시 지속 회복은 원문에 없어 삭제

  // 3. 밀리아: 수정 결정 / 수정 공명은 컴파일된 스킬 효과 및 피격·도트 파이프라인에서 정식 처리됨

  // 4. 클레미스 모든 아군 쿨타임 -10초는 원문에 없어 삭제 (사용자 결정 2026-12-05)

  // 5. 윤건·겔리두스 '자신의 모든 공격 2회 발동 시' 추격, 그 밖의 패시브 N회 발동은 감시표(op 공용 실행기)가 DB op 로 실행 (2026-12-05)

  // 6. 프레이야 신성 중첩은 감시표(self_attack_count custom op)가 실행 (2026-12-05)
  // 스쿨드 쿨 +10(원문 op 와 중복), 바엘 8% 고정 피해, 동영 피해 증폭 18%, 아리스 2스 보호막 18% 는 원문에 없거나 중복이라 삭제 (사용자 결정 2026-12-05)
}

/**
 * React when an enemy hero dies (tanjiro / lubu indomitable stack gain, etc.)
 */
export function onAnyUnitDiedHeroHook(
  rt: HookRuntime,
  deadUnit: UnitState
): void {
  // 하연 아군/적군 사망 시 각성 게이지 11 은 감시표(opWatch)가 DB op 로 실행한다
  const foesOfDead = rt.units.filter((u) => u.alive && u.spec.side !== deadUnit.spec.side);
  for (const hero of foesOfDead) {
    // 동영은 원문이 "아군 사망 시 불굴 피격 횟수 1회 증가"(6초월) → 감시표가 실행
    // 불굴 상세 '적군 사망 시 불굴 피격 횟수 N회 증가' (탄지로, 2초월 2회)
    const gainSpec = hero.spec.survival.indomitable?.gainOnEnemyDeath;
    if (gainSpec) {
      const maxHits = hero.initialIndomitableHits ?? hero.spec.survival.indomitable?.hits ?? 8;
      if (hero.indomitableHitsRemaining > 0 && hero.indomitableHitsRemaining < maxHits) {
        const gain = gainSpec;
        hero.indomitableHitsRemaining = Math.min(maxHits, hero.indomitableHitsRemaining + gain);
        rt.pushLog(
          "survival",
          `${hero.spec.name} 불굴 강화`,
          `적군 사망으로 불굴 피격 횟수 +${gain} (잔여 ${hero.indomitableHitsRemaining}회)`,
          hero
        );
      }
    }
  }
}

/**
 * React when survival (indomitable / authority / immortality / revive) activates.
 */
export function onSurvivalTriggeredHeroHook(
  rt: HookRuntime,
  unit: UnitState,
  kind: "authority" | "revive" | "immortality" | "indomitable"
): void {
  const name = unit.spec.name;
  // 아일린 각성 '자신 부활 시 [청천벽력·진] 발동'은 감시표(on_revive + 불사, callSkill)가 실행 (2026-12-05)
  // 선란 부활 시 우위·여포 부활 시 쿨타임 초기화·이브/하연 권능 후속은 감시표(opWatch)가 DB op 로 실행한다
  // 탄지로 불굴 발동 시 내비치는 세계·치명타 피해 증가는 감시표(on_indomitable op)가 실행 (2026-12-05)

}


/**
 * Stage 2 & 3 interrupt reactions: threshold passives (HP <= 50%), 1-per-battle CC cleanse,
 * count-triggered chain skills / passive counter bursts.
 */
export function onPostActionInterruptHooks(
  rt: HookRuntime,
  actor: UnitState,
  wasSkill: boolean,
  hitDefenders: UnitState[]
): void {
  const unitsBySpeedSlot = [...rt.units].sort((a, b) => {
    const sa = computeUnitCombatSnapshot(a).speed;
    const sb = computeUnitCombatSnapshot(b).speed;
    if (sb !== sa) return sb - sa;
    return a.spec.slot - b.spec.slot;
  });

  // A. '생명력 N% 이하가 되면' 패시브는 감시표(self_hp_below op)가 실행 (하연 위기 회복 등, 2026-12-05)

  // B. '자신이 행동 제어에 걸릴 시 디버프 해제' 는 원문 op(감시표 on_self_cc)가 영웅마다 대상·범위·횟수·편성 조건대로 실행 (2026-12-05)

  // C. 피격/행동 누적 카운트 발동 (선란 귀면 스택, 토미오카 기유 / 윤건 / 칼 헤론)
  for (const def of hitDefenders) {
    if (!def.alive) continue;
    if (def.customCounters["revived_this_action"]) {
      def.customCounters["revived_this_action"] = 0;
      continue;
    }

    // 선란 귀면 중첩·6중첩 무영비검 호출은 DB op(적중 3회 시 귀면 1중첩 / [귀면] 6중첩 보유 시 스킬 호출)를 감시표가 실행

    // 라드그리드 "아군이 적의 공격에 5회 적중" 은 감시표(ally_hit_received_count, 자신 제외·행동당 1회)가 실행한다
  }

  // D-2. 여포 '기본 공격 2회 혹은 스킬 1회 발동마다' 피해·표식은 감시표(self_basic_count + 혹은 스킬)가 DB op 로 실행 (2026-12-05)

  // D. 선란 '스킬 2회 발동 시 우위 1턴 증가, 미보유 시 1턴' 은 감시표(self_skill_count op)가 실행 (2026-12-05)
  if (wasSkill && actor.alive) {
    // 시노부 스킬 2회마다 연계 추격은 원문에 없어 삭제 (사용자 결정 2026-12-05)
  }
}

export function pickCounterattacker(
  rt: HookRuntime,
  attacker: UnitState,
  hitDefenders: UnitState[]
): UnitState | null {
  // 위장이 적용 중인 대상의 공격은 반격을 발동시키지 않음
  if (attacker.fifoMods.some((m) => m.stat === "camouflage")) return null;

  const seen = new Set<string>();
  const procced: UnitState[] = [];
  for (const d of hitDefenders) {
    if (seen.has(d.spec.unitId)) continue;
    seen.add(d.spec.unitId);
    if (!d.alive || d.spec.side === attacker.spec.side) continue;
    if (d.fifoMods.some((m) => m.kind === "cc")) continue;
    // 반격 = 보유 영웅만의 특수 공격 (사용자 2026-12-06): 반격 확률 증가를 받아도 미보유면 발동 X
    if (!d.spec.hasCounter) continue;
    // 모든 영웅 기본 반격 확률은 0% — 실제 반격 패시브/버프/옵션(counter_rate_pct)이 있을 때만 발동
    let counterPct = d.fifoMods
      .filter((m) => m.stat === "counter_rate_pct")
      .reduce((s, m) => s + m.value * Math.max(1, m.stacks), 0);
    counterPct += d.permanentMods
      .filter((m) => m.stat === "counter_rate_pct")
      .reduce((s, m) => s + m.value, 0);

    if (counterPct > 0 && rt.rng.chance(Math.min(100, counterPct))) {
      procced.push(d);
    }
  }
  if (procced.length === 0) return null;
  // 동일 턴에 여러 명(예: 리 + 루디)이 동시에 반격이 터진 경우 그중 1명만 발동
  return procced.length === 1 ? procced[0] : procced[rt.rng.int(procced.length)];
}
