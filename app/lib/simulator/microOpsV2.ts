import type {
  EditableMicroOp,
  MacroStartCondition,
  MicroOpDamageScaling,
  MicroOpKind,
  MicroOpPayload,
  MicroOpScalingBasis,
  MicroOpTargetSelector,
  MicroOpTargetSide,
  MicroOpTriggerType,
  MicroOpVariant,
} from "./simTypes";

export const OP_KIND_META: Record<
  MicroOpKind,
  { label: string; desc: string }
> = {
  damage: { label: "직접 피해", desc: "스킬·반격·추가 타격 데미지" },
  conditional_bonus_damage: { label: "조건부 계수 추가", desc: "조건이 맞으면 주 피해 타격의 계수에 더함 (타수는 늘지 않음, '각 공격마다' 면 모든 타격, 아니면 첫 타격)" },
  execute: { label: "처형", desc: "생명력 % 이하 적군 즉시 처형" },
  stat_mod: { label: "스탯 버프/디버프", desc: "공·방·치확·피해량 등 능력치 증감" },
  status_cc: { label: "행동 제어(CC)", desc: "기절·마비·빙결·감전·침묵 등" },
  status_dot: { label: "지속 피해(DoT)", desc: "화상·출혈·중독 등 턴당 피해" },
  heal: { label: "생명력 회복", desc: "즉시 회복 또는 지속 회복" },
  shield: { label: "보호막", desc: "피해 흡수 보호막 부여" },
  revive: { label: "부활", desc: "사망 아군 또는 자신 부활" },
  survival: { label: "생존 / 특수방어", desc: "권능·불사·불굴·축복·무효화·면역" },
  buff_dispel: { label: "버프 해제", desc: "적군의 이로운 효과 제거" },
  debuff_dispel: { label: "디버프 해제", desc: "아군의 해로운 효과 제거" },
  turn_reduce: { label: "턴제 버프 감소", desc: "적군 턴제 버프 지속시간 단축" },
  turn_extend: { label: "턴 증가", desc: "턴제 효과 지속 턴 늘림 (적 디버프 증가·아군 버프 증가)" },
  cd_shift: { label: "쿨타임 증감", desc: "스킬 재사용 대기시간 단축/연장/초기화" },
  hp_conversion: { label: "생명력 전환", desc: "현재 HP를 지정 비율로 강제 변환" },
  hp_swap: { label: "생명력 교환", desc: "대상과 시전자 현재 HP 비율 교환" },
  resource_stack: { label: "고유 중첩/표식", desc: "영웅 고유 효과(귀면·표식·낙인·악성 채무 등) 부여·중첩" },
  awakening_gauge: { label: "각성 게이지", desc: "각성 게이지 증가·감소·강탈" },
  skill_transform: { label: "스킬 변환", desc: "버프가 있는 동안 기본 공격·스킬 칸 교체 (변신·분신·저격 자세)" },
  passive_trigger: { label: "패시브/연속 발동", desc: "조건 충족 시 연속 발동/반격/추가 스킬 발동" },
  custom: { label: "기타", desc: "특수 기믹" },
};

export const TARGET_SIDE_OPTIONS: Array<{ value: MicroOpTargetSide; label: string }> = [
  { value: "enemy", label: "적군" },
  { value: "ally", label: "아군" },
  { value: "self", label: "자신" },
];

export const TARGET_SELECTOR_OPTIONS: Array<{ value: MicroOpTargetSelector; label: string }> = [
  { value: "single", label: "단일 (기본)" },
  { value: "all", label: "전체" },
  { value: "n_random", label: "무작위 N명" },
  { value: "back_priority", label: "후열 우선 N명" },
  { value: "front_priority", label: "전열 우선 N명" },
  { value: "front_row", label: "전열" },
  { value: "back_row", label: "후열" },
  { value: "highest_atk", label: "공격력 높은 순" },
  { value: "lowest_atk", label: "공격력 낮은 순" },
  { value: "highest_def", label: "방어력 높은 순" },
  { value: "lowest_def", label: "방어력 낮은 순" },
  { value: "highest_hp", label: "현재 생명력 높은 순" },
  { value: "lowest_hp", label: "현재 생명력 낮은 순" },
  { value: "highest_max_hp", label: "최대 생명력 높은 순" },
  { value: "lowest_max_hp", label: "최대 생명력 낮은 순" },
  { value: "most_buffs", label: "버프 많은 순" },
  { value: "most_debuffs", label: "디버프 많은 순" },
  { value: "dead_ally", label: "사망한 아군" },
  { value: "attacker", label: "공격자" },
  { value: "self", label: "자신" },
];

export const TRIGGER_TYPE_OPTIONS: Array<{ value: MicroOpTriggerType; label: string }> = [
  { value: "immediate", label: "즉시 실행" },
  { value: "always", label: "상시" },
  { value: "on_battle_start", label: "전투 시작 시" },
  { value: "on_hit", label: "적중 시" },
  { value: "on_crit", label: "치명타 시" },
  { value: "on_kill", label: "적 처치 시" },
  { value: "on_attack_count", label: "모든 공격 N회" },
  { value: "on_basic_count", label: "기본 공격 N회" },
  { value: "on_skill_count", label: "스킬 N회" },
  { value: "on_hit_received_count", label: "피격 N회" },
  { value: "on_hp_below", label: "HP % 이하 시" },
  { value: "on_stack_reached", label: "중첩 도달 시" },
  { value: "on_death", label: "사망 시" },
  { value: "condition", label: "기타 조건부" },
];

export const SCALING_BASIS_OPTIONS: Array<{ value: MicroOpScalingBasis; label: string }> = [
  { value: "phys_atk", label: "물리 공격력" },
  { value: "magic_atk", label: "마법 공격력" },
  { value: "def", label: "시전자 방어력" },
  { value: "target_def", label: "대상 방어력" },
  { value: "caster_max_hp", label: "시전자 최대 HP" },
  { value: "target_max_hp", label: "대상 최대 HP" },
  { value: "target_cur_hp", label: "대상 현재 HP" },
  { value: "damage_ratio", label: "피해량 비례" },
  { value: "fixed", label: "고정 수치" },
];

export const STATUS_CONDITION_OPTIONS: string[] = [
  "화상",
  "홍염",
  "흑염",
  "출혈",
  "중독",
  "극독",
  "감전",
  "기절",
  "마비",
  "빙결",
  "수면",
  "침묵",
  "석화",
  "실명",
  "혼란",
  "즉사",
  "폭탄",
  "디버프 보유",
  "보호막 보유",
];

export const OP_NAME_PRESETS: Record<MicroOpKind, string[]> = {
  damage: ["직접 피해"],
  conditional_bonus_damage: ["조건부 추가 피해"],
  execute: ["처형"],
  status_cc: [
    "기절",
    "마비",
    "빙결",
    "감전",
    "침묵",
    "수면",
    "석화",
    "실명",
    "혼란",
    "도발",
    "집중 공격",
    "회복 불가",
    "버프 차단",
    "행동 불가",
  ],
  status_dot: [
    "화상",
    "홍염",
    "흑염",
    "열반의 불꽃",
    "출혈",
    "파열 출혈",
    "중독",
    "극독",
    "괴사",
    "즉사",
    "폭탄",
    "영멸",
  ],
  stat_mod: [
    "모든 공격력 증가",
    "물리 공격력 증가",
    "마법 공격력 증가",
    "방어력 증가",
    "피해량 증가",
    "물리 피해량 증가",
    "마법 피해량 증가",
    "보스 대상 피해량 증가",
    "치명타 확률 증가",
    "치명타 피해 증가",
    "약점 공격 확률 증가",
    "약점 공격 피해량 증가",
    "막기 확률 증가",
    "반격 확률 증가",
    "협공 확률 증가",
    "효과 적중 증가",
    "효과 저항 증가",
    "받는 피해 감소",
    "받는 회복량 증가",
    "모든 공격력 감소",
    "물리 공격력 감소",
    "마법 공격력 감소",
    "방어력 감소",
    "피해량 감소",
    "치명타 확률 감소",
    "약점 공격 확률 감소",
    "막기 확률 감소",
    "효과 저항 감소",
    "빗나감 확률 증가",
    "물리 취약",
    "마법 취약",
    "받는 회복량 감소",
  ],
  survival: [
    "권능",
    "불사",
    "불굴",
    "축복",
    "모든 피해 면역",
    "물리 피해 면역",
    "마법 피해 면역",
    "모든 피해 무효화",
    "행동 제어 면역",
    "위장",
    "우위",
    "링크",
    "방호",
    "감쇄",
    "생명력 고정",
    "엄호",
    "아군 역할 지원",
  ],
  resource_stack: [
    "귀면",
    "우위",
    "마력 고치",
    "표식 : 실타래",
    "표식 : 방천화극의 분노",
    "수정 결정",
    "전뢰의 표식",
    "칠흑의 낙인",
    "강자주시",
    "방어자세",
    "독 축적",
  ],
  awakening_gauge: ["각성 게이지 증가", "각성 게이지 감소", "각성 게이지 강탈"],
  skill_transform: ["변신", "분신", "저격 자세"],
  heal: ["생명력 회복", "지속 회복"],
  shield: ["보호막"],
  revive: ["부활", "패시브 부활"],
  buff_dispel: ["버프 해제", "보호막 해제"],
  debuff_dispel: ["디버프 해제", "행동 제어 해제"],
  turn_reduce: ["턴제 버프 감소"],
  turn_extend: ["턴제 디버프 증가", "턴제 버프 증가"],
  cd_shift: ["쿨타임 감소", "쿨타임 초기화", "쿨타임 증가"],
  hp_conversion: ["생명력 전환"],
  hp_swap: ["생명력 교환"],
  passive_trigger: ["연속 발동", "패시브 스킬 발동", "반격 발동", "협공 발동"],
  custom: ["기타 효과"],
};

export function formatPayloadSummary(opKind: MicroOpKind, payload: MicroOpPayload = {}): string {
  if (opKind === "damage" || opKind === "conditional_bonus_damage") {
    const parts: string[] = [];
    if (opKind === "conditional_bonus_damage" && payload.requireTargetStatus) {
      parts.push(`[${payload.requireTargetStatus}] 시`);
    }
    for (const sc of payload.scalings ?? []) {
      const lbl =
        sc.basis === "phys_atk"
          ? "물공"
          : sc.basis === "magic_atk"
          ? "마공"
          : sc.basis === "atk"
          ? "공"
          : sc.basis === "def"
          ? "시전자방"
          : sc.basis === "target_def"
          ? "대상방"
          : sc.basis === "caster_max_hp"
          ? "자신HP"
          : sc.basis === "target_max_hp"
          ? "대상HP"
          : sc.basis === "target_cur_hp"
          ? "대상현재HP"
          : sc.basis === "fixed"
          ? "고정"
          : "비례";
      const unit = sc.basis === "fixed" ? "" : "%";
      const cap = sc.atkCapPct ? `(공${sc.atkCapPct}%제한)` : "";
      parts.push(`${lbl} ${sc.coeffPct}${unit}${cap}`);
    }
    if (payload.piercing) parts.push("관통");
    if (payload.ignoreDefensePct) parts.push(`방무 ${payload.ignoreDefensePct}%`);
    if (payload.critRateBonusPct) parts.push(`치확+${payload.critRateBonusPct}%`);
    if (payload.weakRateBonusPct) parts.push(`약공+${payload.weakRateBonusPct}%`);
    if (payload.ignoreMiss) parts.push("빗나감무시");
    const hits = payload.hits ?? 1;
    return `${parts.join(" + ") || "피해"} × ${hits}타`;
  }
  if (opKind === "execute") {
    const cap = payload.executeAtkCapPct ? ` (현재 생명력 ≤ 공격력 ${payload.executeAtkCapPct}%)` : "";
    return `HP ${payload.value ?? 24}% 이하 처형${cap}`;
  }
  if (opKind === "revive") {
    // 부활은 '부활한 대상 생명력 N%' 또는 '불굴·불사 상태로 부활'
    const dur = payload.durationType === "count" ? ` (피격 ${payload.durationValue}회)` : payload.durationValue ? ` (${payload.durationValue}턴)` : "";
    if (payload.reviveState) return `${payload.reviveState} 상태로 부활${dur}`;
    return payload.value !== undefined ? `생명력 ${payload.value}%로 부활` : "부활 (수치 없음)";
  }
  if (opKind === "heal" || opKind === "shield") {
    const basisLbl = SCALING_BASIS_OPTIONS.find((b) => b.value === payload.basis)?.label ?? "공격력";
    const dur = opKind === "shield" && payload.durationValue ? ` (${payload.durationValue}턴)` : "";
    return `${basisLbl} ${payload.value ?? 0}%${dur}`;
  }
  if (opKind === "buff_dispel" || opKind === "debuff_dispel") {
    const amt = payload.amount ?? 1;
    return amt >= 99 ? "모든 개" : `${amt}개`;
  }
  if (opKind === "turn_reduce") return `-${payload.amount ?? 1}턴`;
  if (opKind === "turn_extend") return `+${payload.amount ?? 1}턴`;
  if (opKind === "cd_shift") {
    const amt = payload.amount ?? 0;
    if (Math.abs(amt) >= 999) return "쿨타임 초기화";
    return amt >= 0 ? `+${amt}초` : `${amt}초`;
  }
  if (opKind === "hp_conversion") return `HP ${payload.value ?? 50}%로 전환`;
  if (opKind === "hp_swap") return "생명력 교환";

  const valStr = payload.value ? `${payload.value}% ` : "";
  const durStr =
    payload.durationType === "always"
      ? "[상시]"
      : payload.durationType === "instant"
      ? "[즉시]"
      : payload.durationType === "count"
      ? `[${payload.durationValue ?? 1}회]`
      : payload.durationValue
      ? `(${payload.durationValue}턴)`
      : ""; // 지속 칸이 비면(귀면처럼 중첩 [상시]) 턴을 지어내지 않음
  const stkStr = payload.maxStacks ? ` [최대 ${payload.maxStacks}중첩]` : "";
  return `${valStr}${durStr}${stkStr}`.trim();
}

export function parseTargetTextToV2(targetText: string): {
  targetSide: MicroOpTargetSide;
  targetSelector: MicroOpTargetSelector;
  targetCount: number;
  targetFilter?: string;
} {
  const t = (targetText || "").trim();
  const countM = t.match(/(\d+)\s*명/);
  const count = countM ? Number(countM[1]) : 1;

  if (!t || t === "자신") {
    return { targetSide: "self", targetSelector: "self", targetCount: 1 };
  }
  if (t.includes("공격자")) {
    return { targetSide: "enemy", targetSelector: "attacker", targetCount: 1 };
  }
  if (t.includes("사망")) {
    return {
      targetSide: "ally",
      targetSelector: "dead_ally",
      targetCount: t.includes("전체") || t.includes("모든") ? 5 : count,
    };
  }

  let side: MicroOpTargetSide = "enemy";
  if (t.includes("아군") && !t.includes("적군")) side = "ally";
  else if (t === "자신" || (t.includes("자신") && !t.includes("적군") && !t.includes("아군"))) {
    side = "self";
  }

  let selector: MicroOpTargetSelector = "single";
  if (t.includes("모든") || t.includes("전체")) {
    selector = "all";
  } else if (t.includes("전열")) {
    selector = "front_row";
  } else if (t.includes("후열")) {
    selector = "back_row";
  } else if (t.includes("버프") && t.includes("많")) {
    selector = "most_buffs";
  } else if (t.includes("디버프") && t.includes("많")) {
    selector = "most_debuffs";
  } else if (t.includes("공격력") && (t.includes("높") || t.includes("최고"))) {
    selector = "highest_atk";
  } else if (t.includes("공격력") && (t.includes("낮") || t.includes("최저"))) {
    selector = "lowest_atk";
  } else if (t.includes("방어력") && (t.includes("높") || t.includes("최고"))) {
    selector = "highest_def";
  } else if (t.includes("방어력") && (t.includes("낮") || t.includes("최저"))) {
    selector = "lowest_def";
  } else if (t.includes("최대") && t.includes("생명력") && (t.includes("높") || t.includes("최고"))) {
    selector = "highest_max_hp";
  } else if (t.includes("최대") && t.includes("생명력") && (t.includes("낮") || t.includes("최저"))) {
    selector = "lowest_max_hp";
  } else if (t.includes("생명력") && (t.includes("높") || t.includes("최고"))) {
    selector = "highest_hp";
  } else if (t.includes("생명력") && (t.includes("낮") || t.includes("최저"))) {
    selector = "lowest_hp";
  } else if (count >= 2) {
    selector = "n_random";
  } else if (side === "ally" && t === "아군") {
    selector = "all";
  } else if (side === "self") {
    selector = "self";
  }

  const finalCount =
    selector === "all" || selector === "front_row" || selector === "back_row"
      ? 5
      : count;

  let targetFilter: string | undefined;
  const filterM = t.match(/\(([^)]+)\)/);
  if (filterM && !filterM[1].includes("높") && !filterM[1].includes("낮") && !filterM[1].includes("버프")) {
    targetFilter = filterM[1].trim();
  }

  return {
    targetSide: side,
    targetSelector: selector,
    targetCount: finalCount,
    ...(targetFilter ? { targetFilter } : {}),
  };
}

export function formatTargetV2ToText(
  side: MicroOpTargetSide = "enemy",
  selector: MicroOpTargetSelector = "single",
  count = 1,
  filter?: string
): string {
  if (side === "self" || selector === "self") return "자신";
  const sideLabel = side === "ally" ? "아군" : "적군";
  let base = "";
  switch (selector) {
    case "all":
      base = `모든 ${sideLabel}`;
      break;
    case "single":
      base = `단일 ${sideLabel}`;
      break;
    case "n_random":
      base = `${sideLabel} ${count}명`;
      break;
    case "front_row":
      base = `${sideLabel} 전열`;
      break;
    case "back_row":
      base = `${sideLabel} 후열`;
      break;
    case "highest_atk":
      base = count > 1 ? `공격력 높은 ${sideLabel} ${count}명` : `공격력 최고 ${sideLabel}`;
      break;
    case "lowest_atk":
      base = count > 1 ? `공격력 낮은 ${sideLabel} ${count}명` : `공격력 최저 ${sideLabel}`;
      break;
    case "highest_def":
      base = count > 1 ? `방어력 높은 ${sideLabel} ${count}명` : `방어력 최고 ${sideLabel}`;
      break;
    case "lowest_def":
      base = count > 1 ? `방어력 낮은 ${sideLabel} ${count}명` : `방어력 최저 ${sideLabel}`;
      break;
    case "highest_hp":
      base = count > 1 ? `생명력 높은 ${sideLabel} ${count}명` : `생명력 최고 ${sideLabel}`;
      break;
    case "lowest_hp":
      base = count > 1 ? `생명력 낮은 ${sideLabel} ${count}명` : `생명력 최저 ${sideLabel}`;
      break;
    case "highest_max_hp":
      base = count > 1 ? `최대 생명력 높은 ${sideLabel} ${count}명` : `최대 생명력 최고 ${sideLabel}`;
      break;
    case "lowest_max_hp":
      base = count > 1 ? `최대 생명력 낮은 ${sideLabel} ${count}명` : `최대 생명력 최저 ${sideLabel}`;
      break;
    case "most_buffs":
      base = count > 1 ? `버프 많은 ${sideLabel} ${count}명` : `버프 많은 ${sideLabel}`;
      break;
    case "most_debuffs":
      base = count > 1 ? `디버프 많은 ${sideLabel} ${count}명` : `디버프 많은 ${sideLabel}`;
      break;
    case "dead_ally":
      base = count >= 5 ? "사망한 아군 전체" : `사망 아군 ${count}명`;
      break;
    case "attacker":
      base = "공격자";
      break;
  }
  return filter ? `${base} (${filter})` : base;
}

export function parseConditionToTriggerV2(condition: string): {
  triggerType: MicroOpTriggerType;
  triggerCount?: number;
  triggerParam?: string;
} {
  const c = (condition || "").trim();
  if (!c || c === "없음" || c === "즉시 회복" || c === "일반 판정") {
    return { triggerType: "immediate" };
  }
  if (c.includes("상시")) return { triggerType: "always" };
  if (c.includes("전투 시작")) return { triggerType: "on_battle_start" };
  if (c.includes("치명타")) return { triggerType: "on_crit" };
  if (c.includes("처치")) return { triggerType: "on_kill" };
  if (c.includes("사망")) return { triggerType: "on_death" };
  const atkCnt = c.match(/모든\s*공격\s*(\d+)\s*회/);
  if (atkCnt) return { triggerType: "on_attack_count", triggerCount: Number(atkCnt[1]) };
  const basicCnt = c.match(/기본\s*공격\s*(\d+)\s*회/);
  if (basicCnt) return { triggerType: "on_basic_count", triggerCount: Number(basicCnt[1]) };
  const skillCnt = c.match(/스킬\s*(\d+)\s*회/);
  if (skillCnt) return { triggerType: "on_skill_count", triggerCount: Number(skillCnt[1]) };
  const hitRecvCnt = c.match(/(?:피격|적중당할\s*시|막기\s*성공)\s*(\d+)\s*회/);
  if (hitRecvCnt) return { triggerType: "on_hit_received_count", triggerCount: Number(hitRecvCnt[1]) };
  const hpBelow = c.match(/HP\s*(\d+)%\s*이하/);
  if (hpBelow) return { triggerType: "on_hp_below", triggerCount: Number(hpBelow[1]) };
  if (c.includes("중첩")) return { triggerType: "on_stack_reached", triggerParam: c };
  if (c.includes("적중 시")) return { triggerType: "on_hit" };
  return { triggerType: "condition", triggerParam: c };
}

export function parsePayloadFromLegacy(
  opKind: MicroOpKind,
  name: string,
  coeffOrValue: string
): MicroOpPayload {
  const txt = (coeffOrValue || "").trim();
  const payload: MicroOpPayload = {};

  if (opKind === "damage") {
    const scalings: MicroOpDamageScaling[] = [];
    const atkM = txt.match(/공\s*(\d+(?:\.\d+)?)%/);
    const defM = txt.match(/방\s*(\d+(?:\.\d+)?)%/);
    const selfHpM = txt.match(/자신\s*HP\s*(\d+(?:\.\d+)?)%/);
    const tgtHpM = txt.match(/대상\s*HP\s*(\d+(?:\.\d+)?)%/);
    const fixedM = txt.match(/고정\s*(\d+(?:,\d+)*)/);
    if (atkM) scalings.push({ basis: "atk", coeffPct: Number(atkM[1]) });
    if (defM) scalings.push({ basis: "def", coeffPct: Number(defM[1]) });
    if (selfHpM) scalings.push({ basis: "caster_max_hp", coeffPct: Number(selfHpM[1]) });
    if (tgtHpM) scalings.push({ basis: "target_max_hp", coeffPct: Number(tgtHpM[1]) });
    if (fixedM) scalings.push({ basis: "fixed", coeffPct: Number(fixedM[1].replace(/,/g, "")) });
    if (scalings.length > 0) payload.scalings = scalings;
    const hitM = txt.match(/(\d+)\s*타/);
    payload.hits = hitM ? Number(hitM[1]) : 1;
    const igDefM = txt.match(/방무\s*(\d+)%/);
    if (igDefM) payload.ignoreDefensePct = Number(igDefM[1]);
    if (txt.includes("관통")) payload.piercing = true;
    if (fixedM && scalings.length === 1) payload.damageKind = "fixed";
    return payload;
  }

  if (opKind === "heal" || opKind === "shield" || opKind === "revive") {
    if (txt.includes("방어") || txt.startsWith("def")) payload.basis = "def";
    else if (txt.includes("HP") || txt.includes("hp") || txt.includes("생명")) payload.basis = "caster_max_hp";
    else payload.basis = "atk";
    const pctM = txt.match(/(\d+(?:\.\d+)?)%/);
    if (pctM) payload.value = Number(pctM[1]);
    const turnM = txt.match(/(\d+)\s*턴/);
    if (turnM) {
      payload.durationType = "turn";
      payload.durationValue = Number(turnM[1]);
    }
    return payload;
  }

  if (opKind === "buff_dispel" || opKind === "debuff_dispel") {
    payload.amount = txt.includes("모든") ? 99 : Number(txt.match(/(\d+)/)?.[1] ?? 1);
    return payload;
  }
  if (opKind === "turn_reduce" || opKind === "turn_extend") {
    payload.amount = Number(txt.match(/(\d+)/)?.[1] ?? 1);
    return payload;
  }
  if (opKind === "cd_shift") {
    if (txt.includes("초기화")) payload.amount = 999;
    else {
      const n = Number(txt.match(/(\d+)/)?.[1] ?? 0);
      payload.amount = txt.includes("-") ? -n : n;
    }
    return payload;
  }

  // stat_mod, status_cc, status_dot, survival, resource_stack
  payload.effectName = name.replace(/^-/, "").trim();
  const pctM = txt.match(/(-?\d+(?:\.\d+)?)%/);
  if (pctM) {
    payload.value = Number(pctM[1]);
    payload.valueUnit = "%";
  }
  const stackM = txt.match(/최대\s*(\d+)\s*중첩/);
  if (stackM) payload.maxStacks = Number(stackM[1]);
  const turnM = txt.match(/(\d+)\s*턴/);
  if (turnM) {
    payload.durationType = "turn";
    payload.durationValue = Number(turnM[1]);
  } else if (txt.includes("상시")) {
    payload.durationType = "always";
  }
  return payload;
}

export function hydrateVariantV2(
  opKind: MicroOpKind,
  v: MicroOpVariant,
  base?: EditableMicroOp
): MicroOpVariant {
  // 초월 분기는 바뀌는 칸만 적어도 됨: 빈 칸(대상·발동·확률·수치)은 기본 op 를 이어받는다.
  // (예전엔 빈 대상 → '자신', 빈 발동 → '즉시' 로 채워 아일린 부활 시 청천벽력·진 2초월 분기가 자신 대상·즉시 발동이 됐음)
  const sameTarget = base && (!v.target || v.target === base.target);
  const sameCond = base && (!v.condition || v.condition === base.condition);
  const tgt = sameTarget
    ? { targetSide: base!.targetSide, targetSelector: base!.targetSelector, targetCount: base!.targetCount, targetFilter: base!.targetFilter }
    : parseTargetTextToV2(v.target);
  const trg = sameCond
    ? { triggerType: base!.triggerType, triggerCount: base!.triggerCount, triggerParam: base!.triggerParam }
    : parseConditionToTriggerV2(v.condition);
  const pay = base?.payload ?? parsePayloadFromLegacy(opKind, v.name, v.coeffOrValue);
  return {
    ...v,
    name: v.name || base?.name || "",
    target: v.target || base?.target || "",
    condition: v.condition ?? base?.condition ?? "",
    chancePct: v.chancePct ?? base?.chancePct ?? 100,
    ...(v.maxPerBattle === undefined && base?.maxPerBattle !== undefined ? { maxPerBattle: base.maxPerBattle } : {}),
    targetSide: v.targetSide ?? tgt.targetSide,
    targetSelector: v.targetSelector ?? tgt.targetSelector,
    targetCount: v.targetCount ?? tgt.targetCount,
    targetFilter: v.targetFilter ?? tgt.targetFilter,
    triggerType: v.triggerType ?? trg.triggerType,
    triggerCount: v.triggerCount ?? trg.triggerCount,
    triggerParam: v.triggerParam ?? trg.triggerParam,
    payload: v.payload ?? pay,
  };
}

export type { MacroStartCondition };

export const ALLY_ROLE_OPTIONS: Array<"공격형" | "마법형" | "방어형" | "지원형" | "만능형"> = [
  "공격형",
  "마법형",
  "방어형",
  "지원형",
  "만능형",
];

export function parseMacroConditionFromText(text: string): import("./simTypes").MacroStartCondition | undefined {
  const m = (text || "").match(/(공격형|마법형|방어형|지원형|만능형)(?:\s*영웅이)?\s*(\d+)\s*명\s*이상/);
  if (!m) return undefined;
  return {
    type: "ally_role_min",
    role: m[1] as "공격형" | "마법형" | "방어형" | "지원형" | "만능형",
    minCount: Number(m[2]) || 3,
  };
}

export function hydrateMicroOpV2(op: EditableMicroOp): EditableMicroOp {
  const tgt = parseTargetTextToV2(op.target);
  const trg = parseConditionToTriggerV2(op.condition);
  const pay = parsePayloadFromLegacy(op.opKind, op.name, op.coeffOrValue);
  const inferredMacroCond =
    op.macroCondition ?? parseMacroConditionFromText(`${op.condition || ""} ${op.triggerParam || ""}`);
  const hydrated: EditableMicroOp = {
    ...op,
    ...(inferredMacroCond ? { macroCondition: inferredMacroCond } : {}),
    targetSide: op.targetSide ?? tgt.targetSide,
    targetSelector: op.targetSelector ?? tgt.targetSelector,
    targetCount: op.targetCount ?? tgt.targetCount,
    targetFilter: op.targetFilter ?? tgt.targetFilter,
    triggerType: op.triggerType ?? trg.triggerType,
    triggerCount: op.triggerCount ?? trg.triggerCount,
    triggerParam: op.triggerParam ?? trg.triggerParam,
    payload: op.payload ?? pay,
  };
  if (op.variants) hydrated.variants = op.variants.map((v) => hydrateVariantV2(op.opKind, v, hydrated));
  return hydrated;
}

export function v2TargetToSelectorKind(
  side: MicroOpTargetSide = "enemy",
  selector: MicroOpTargetSelector = "single",
  count = 1
): { kind: import("./simTypes").TargetSelectorKind; count: number } {
  const c = Math.max(1, count);
  if (side === "self" || selector === "self") {
    return { kind: "self", count: 1 };
  }
  if (side === "ally") {
    switch (selector) {
      case "dead_ally":
        return { kind: "dead_allies", count: c };
      case "front_row":
        return { kind: "allies_front", count: 5 };
      case "back_row":
        return { kind: "allies_back", count: 5 };
      case "highest_atk":
        return { kind: "ally_highest_atk", count: c };
      case "lowest_atk":
        return { kind: "ally_lowest_atk", count: c };
      case "highest_def":
        return { kind: "ally_highest_def", count: c };
      case "lowest_def":
        return { kind: "ally_lowest_def", count: c };
      case "highest_hp":
        return { kind: "ally_highest_hp", count: c };
      case "lowest_hp":
        return { kind: "ally_lowest_hp", count: c };
      case "highest_max_hp":
        return { kind: "ally_highest_max_hp", count: c };
      case "lowest_max_hp":
        return { kind: "ally_lowest_max_hp", count: c };
      case "all":
        return { kind: "all_allies", count: 5 };
      default:
        return { kind: "all_allies", count: c };
    }
  }
  // enemy
  switch (selector) {
    case "back_priority":
      return { kind: c > 1 ? "enemies_n_back_priority" : "single_enemy_back_priority", count: c };
    case "front_priority":
      return { kind: c > 1 ? "enemies_n_front_priority" : "single_enemy_front_priority", count: c };
    case "all":
      return { kind: "all_enemies", count: 5 };
    case "front_row":
      return { kind: "enemies_front_row", count: 5 };
    case "back_row":
      return { kind: "enemies_back_row", count: 5 };
    case "most_buffs":
      return { kind: "enemies_n_most_buffs", count: c };
    case "highest_atk":
      return { kind: c > 1 ? "enemies_n_highest_atk" : "single_enemy_highest_atk", count: c };
    case "lowest_atk":
      return { kind: c > 1 ? "enemies_n_lowest_atk" : "single_enemy_lowest_atk", count: c };
    case "highest_def":
      return { kind: c > 1 ? "enemies_n_highest_def" : "single_enemy_highest_def", count: c };
    case "lowest_def":
      return { kind: c > 1 ? "enemies_n_lowest_def" : "single_enemy_lowest_def", count: c };
    case "highest_hp":
      return { kind: c > 1 ? "enemies_n_highest_hp" : "single_enemy_highest_hp", count: c };
    case "lowest_hp":
      return { kind: c > 1 ? "enemies_n_lowest_hp" : "single_enemy_lowest_hp", count: c };
    case "highest_max_hp":
      return { kind: c > 1 ? "enemies_n_highest_max_hp" : "single_enemy_highest_max_hp", count: c };
    case "lowest_max_hp":
      return { kind: c > 1 ? "enemies_n_lowest_max_hp" : "single_enemy_lowest_max_hp", count: c };
    case "n_random":
      return { kind: c > 1 ? "enemies_n" : "single_enemy", count: c };
    default:
      return { kind: c > 1 ? "enemies_n" : "single_enemy", count: c };
  }
}

/**
 * macro op 를 사용자 확인으로 나눠 두는 스킬 (사용자 2026-12-08). 스킬 id → 나누는 방식
 * - "target": 같은 편 안에서 대상 묶음이 달라지면 나눔 (편마다 첫 대상 = macro_1, 적군 macro_1 과 아군 macro_1 은 같은 macro op)
 * - "side": 자신·아군 = macro_1, 적군 = macro_2 (헤브니아 각성기: 버프 먼저 → 적군 피해)
 * 형태(6성·각성)가 달라도 같은 스킬이면 다 적음. 그 밖은 전부 macro 1개 (아래 macroGroupsByTarget)
 */
export const MACRO_SPLIT_KEEP: Record<string, "target" | "side"> = {
  "101826-awakened-awakening": "target", // 아리스 각성기 위태로운 공존: 적군 피해 → 아군 회복·디버프 해제
  "101796-awakened-awakening": "target", // 클레미스 각성기 구원의 힘: 불사·부활 → 모든 아군 회복
  "101456-6-skill2": "target", // 브란즈&브란셀 구원의 일격: 6초월 처치 시 부활·피해 무효화
  "kr-eve-6-skill2": "target", // 이브 둘만의 낙원
  "kr-eve-각성-skill2": "target",
  "100566-awakened-skill2": "target", // 루디 각성 영겁의 성채: 방어자세 2중첩
  "100676-awakened-awakening": "side", // 헤브니아 각성기 유성 폭발: 자신·아군 버프 → 적군 피해
};

/**
 * macro op 번호 (사용자 규칙 2026-12-05, 2026-12-08 갱신): 스킬 1개 = macro op 1개. 대상이 여럿이어도(파이·겔리두스 6초월 기본 공격,
 * 쥬다스 각성 2스 생명력 전환 + 피해) 한 macro 안에서 같이 적용.
 * 예외 ① 첫 적군 묶음과 뒤 적군 묶음에 각자 피해(damage op)가 있으면 뒤 묶음은 다음 macro (파이 2스·스파이크 1스 같은 열 피해)
 * 예외 ② MACRO_SPLIT_KEEP 에 적은 스킬 (사용자 확인)
 * 패시브는 감시표가 조건 묶음별로 따로 실행하므로 전부 macro_1.
 */
export function macroGroupsByTarget<T extends Pick<EditableMicroOp, "targetSide" | "target" | "targetSelector" | "targetFilter" | "macroGroupId"> & { opKind?: string }>(ops: T[], isPassive: boolean, withFilter = false, skillId?: string): T[] {
  if (isPassive) return ops.map((o) => ({ ...o, macroGroupId: "macro_1" }));
  const keep = skillId ? MACRO_SPLIT_KEEP[skillId] : undefined;
  if (keep === "side") return ops.map((o) => ({ ...o, macroGroupId: o.targetSide === "enemy" ? "macro_2" : "macro_1" }));
  const sets: Record<"E" | "A", string[]> = { E: [], A: [] };
  const byTarget = ops.map((o) => {
    const sd = o.targetSide === "enemy" ? "E" : "A";
    // 대상 = 머리줄 글 (분해기 op 는 머리줄 글이 대상 묶음 그대로. 거르기 칸엔 '대상이 ~일 경우' 조건도 들어 있어 안 씀)
    // 손으로 만든 op 는 '모든 아군' + 거르기 '공격형, 마법형' 처럼 적혀 있어 거르기까지 봄 (withFilter)
    const t = `${o.target || o.targetSelector || ""}|${withFilter ? o.targetFilter || "" : ""}`.replace(/\s+/g, "").replace(/^\|$/, "");
    let i = t ? sets[sd].indexOf(t) : 0;
    if (i < 0) {
      sets[sd].push(t);
      i = sets[sd].length - 1;
    }
    if (!t && !sets[sd].length) sets[sd].push("");
    return { ...o, macroGroupId: `macro_${Math.max(0, i) + 1}` };
  });
  if (keep === "target") return byTarget;
  // 기본: 전부 macro_1, 단 적군 쪽 두 번째 이후 대상 묶음 중 자기 피해가 있는 것만 따로 (파이 2스 같은 열 피해)
  const enemyGroups = [...new Set(byTarget.filter((o) => o.targetSide === "enemy").map((o) => o.macroGroupId))];
  // (첫 적군 묶음에도 피해가 있을 때만 = 주 대상 피해 + 같은 열 피해. 쥬다스 각성 2스처럼 첫 묶음이 생명력 전환뿐이면 한 macro)
  const hasDmg = (g: string) => byTarget.some((o) => o.targetSide === "enemy" && o.macroGroupId === g && o.opKind === "damage");
  const dmgGroups = enemyGroups.length > 1 && hasDmg(enemyGroups[0]) ? enemyGroups.slice(1).filter(hasDmg) : [];
  return byTarget.map((o) => {
    const k = o.targetSide === "enemy" ? dmgGroups.indexOf(o.macroGroupId) : -1;
    return { ...o, macroGroupId: k >= 0 ? `macro_${k + 2}` : "macro_1" };
  });
}

/** macro 칸이 하나도 없는 op 목록(손으로 만든 op)만 대상 규칙으로 채움. 하나라도 있으면 포털에서 고친 묶음이라 그대로 */
export function fillMissingMacroGroups<T extends Pick<EditableMicroOp, "targetSide" | "target" | "targetSelector" | "targetFilter" | "macroGroupId">>(ops: T[], isPassive: boolean): T[] {
  return ops.some((o) => o.macroGroupId) ? ops : macroGroupsByTarget(ops, isPassive, true);
}

export function assignDefaultMacroGroups(ops: EditableMicroOp[]): EditableMicroOp[] {
  let groupSeq = 1;
  let activePreGroup: string | null = null;
  return ops.map((op) => {
    if (op.macroGroupId) {
      if (op.queueType === "Pre") activePreGroup = op.macroGroupId;
      else activePreGroup = null;
      return op;
    }
    if (op.queueType === "Pre") {
      if (!activePreGroup) activePreGroup = `macro_${groupSeq++}`;
      return { ...op, macroGroupId: activePreGroup };
    }
    activePreGroup = null;
    return { ...op, macroGroupId: `macro_${groupSeq++}` };
  });
}
