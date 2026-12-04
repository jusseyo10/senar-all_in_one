/**
 * Dev-스킬 ops 분리: 스킬 원문 ↔ Micro-Ops 대조 분석기 (프론트 전용, 읽기만)
 *
 * - 스킬 원문(raw_excerpt)을 구역(기본 / 스킬 강화 / N초월)·대상 줄·효과 줄로 나눈다.
 * - 각 효과 줄을 "현재 Micro-Ops v2 종류로 표현할 수 있는지" 규칙(GAP_RULES)으로 판정한다.
 * - 저장된 op 목록과 원문을 대조해 "조건을 효과로 잘못 해석"·"op 누락 의심"을 찾는다.
 *
 * 엔진·DB 는 건드리지 않는다. 판정 규칙은 이 파일만 고치면 된다.
 */

export type Severity = "gap" | "partial" | "wrong" | "missing";

export const SEVERITY_META: Record<Severity, { label: string; short: string; cls: string; desc: string }> = {
  gap: {
    label: "표현 불가",
    short: "불가",
    cls: "bg-rose-100 text-rose-700 border-rose-300",
    desc: "지금 있는 op 종류·필드로는 이 효과를 만들 수 없음 (새 op/필드가 필요)",
  },
  partial: {
    label: "글로만 표현",
    short: "글로만",
    cls: "bg-amber-100 text-amber-800 border-amber-300",
    desc: "op 의 '조건/대상 메모' 같은 자유 글 칸에만 적을 수 있음. 엔진은 이 글을 읽지 않음",
  },
  wrong: {
    label: "op 오류 의심",
    short: "오류",
    cls: "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300",
    desc: "저장된 op 가 원문과 다르게 만들어진 것으로 보임 (예: 조건을 효과로 부여)",
  },
  missing: {
    label: "op 누락 의심",
    short: "누락",
    cls: "bg-slate-100 text-slate-700 border-slate-300",
    desc: "원문 효과 줄에 대응하는 op 를 찾지 못함 (자동 대조라 틀릴 수 있음)",
  },
};

/** 표현 못 하는 패턴 종류 (분석 보고서와 같은 번호) */
export interface GapKind {
  id: string;
  severity: "gap" | "partial";
  title: string;
  why: string;
  need: string;
}

export const GAP_KINDS: Record<string, GapKind> = {
  G01: {
    id: "G01",
    severity: "gap",
    title: "상태 조건부 피해량 % 증가",
    why: "'대상이 [물리 취약] 보유 시 피해량 증가'처럼 상태가 있을 때 피해를 % 로 키우는 op 가 없음. 조건부 추가 피해(conditional_bonus_damage)는 공격력 비례 '고정 추가 피해'만 가능",
    need: "damage_amp op: { requireTargetStatus, ampPct, 비례 기준 }",
  },
  G02: {
    id: "G02",
    severity: "gap",
    title: "생명력 비례 피해량 증가",
    why: "'대상의 현재/잃은 생명력, 자신이 잃은 생명력에 비례해 최대 N% 피해량 증가'를 담을 필드가 없음 (피해 계수 기준은 고정 배율만)",
    need: "damage payload.hpRatioAmp: { basis: target_cur | target_lost | self_lost, maxPct }",
  },
  G03: {
    id: "G03",
    severity: "gap",
    title: "개수·중첩 수 비례",
    why: "'버프/디버프 N개당', '[귀면] N중첩당', '해제한 개수만큼', '영웅 숫자만큼'처럼 개수에 따라 커지는 값을 표현할 수 없음",
    need: "payload.perCount: { source: target_buffs | target_debuffs | own_stack | dispelled | ally_role_count, per, max }",
  },
  G04: {
    id: "G04",
    severity: "gap",
    title: "대상 수치 조건",
    why: "'대상의 현재 생명력이 N% 이상/이하일 경우', '최대 생명력이 가장 높은 적군일 경우'처럼 대상의 수치로 거는 조건이 없음 (on_hp_below 는 자신 기준 발동 시점)",
    need: "op.targetCondition: { stat: cur_hp_pct | max_hp_rank, op: '>=' | '<=', value }",
  },
  G05: {
    id: "G05",
    severity: "partial",
    title: "대상 상태 조건부 효과 부여",
    why: "'대상이 [마법 취약] 상태일 경우 받는 회복량 감소', '즉사를 보유하고 있지 않으면'처럼 상태를 조건으로 거는 효과. requireTargetStatus 필드는 있지만 피해 op 요약에서만 쓰이고 엔진은 읽지 않음",
    need: "모든 op 에서 requireTargetStatus(+ 없을 때 조건) 를 정식 지원",
  },
  G06: {
    id: "G06",
    severity: "partial",
    title: "중첩 N 이상일 때 조건",
    why: "'독 축적 N중첩 이상 보유 중이면', '[표식] N중첩 이상일 경우' — on_stack_reached 트리거는 있지만 어떤 표식이 몇 중첩인지는 triggerParam 글로만 적힘",
    need: "trigger { stackName, stackMin, 대상(자신/적) }",
  },
  G07: {
    id: "G07",
    severity: "gap",
    title: "없는 발동 시점(트리거)",
    why: "아군 스킬 N회, 아군·적군 사망, 부활 시, 권능·불굴·반격 발동 시, 행동 제어에 걸릴 시, 디버프 해제 시, 아군 피격 등은 트리거 종류에 없음 (on_kill·on_death 는 자신 기준)",
    need: "on_ally_skill_count, on_unit_death, on_revive, on_effect_proc(효과명), on_cc_received, on_dispel, on_ally_hit_count",
  },
  G08: {
    id: "G08",
    severity: "gap",
    title: "앞 op 결과·대상 참조",
    why: "'처치 시 사망한 대상을 부활 → 그 대상에게 버프', '대상을 제외한 무작위 적군', '주 스킬 대상과 동일 열' 처럼 앞 op 의 대상/결과를 다음 op 가 이어받는 방법이 없음",
    need: "targetSelector: prev_op_targets | exclude_prev | same_row_as_main",
  },
  G09: {
    id: "G09",
    severity: "gap",
    title: "각성 게이지 조작",
    why: "각성 게이지 증가·감소·강탈 op 종류가 없음 (기타(custom)로만 적을 수 있음)",
    need: "gauge_shift op: { amount, 대상, steal }",
  },
  G10: {
    id: "G10",
    severity: "gap",
    title: "스탯 비례 스탯",
    why: "'방어력 비례 막기 확률 증가', '공격력 비례 효과 적중 증가', '속공 비례 공격력 증가'처럼 다른 스탯에 따라 값이 정해지는 버프를 표현할 수 없음",
    need: "stat_mod payload.scaleFrom: { stat, ratio, cap }",
  },
  G11: {
    id: "G11",
    severity: "gap",
    title: "효과 변경·전환",
    why: "'수면 → 깊은 수면으로 변경', '방어 무시 피해로 전환', '효과 변경 : …' 처럼 다른 효과를 바꾸는 op 가 없음",
    need: "modify_effect op: { targetEffect, newEffect | 변경 필드 }",
  },
  G12: {
    id: "G12",
    severity: "gap",
    title: "기존 효과에 가산(상한)",
    why: "'우위 N턴 증가, 미보유 시 N턴', '모든 피해 무효화 [피격 N회] 증가 (최대 N회)', '불굴 피격 횟수 N회 증가' — 이미 걸린 효과의 턴/횟수를 늘리는 방식. turn_extend 는 적 디버프 턴 연장만 가능",
    need: "stack_mode: add_to_existing + cap, 미보유 시 새로 부여",
  },
  G13: {
    id: "G13",
    severity: "partial",
    title: "복합 편성 조건",
    why: "'방어형, 지원형 영웅이 각각 N명 이상' 같은 여러 역할 조건. macroCondition 은 역할 1개만 지원",
    need: "macroCondition.roles: [{ role, min }]",
  },
  G14: {
    id: "G14",
    severity: "gap",
    title: "스킬 사용 조건",
    why: "'아군에게 해제 가능한 디버프가 있어야 사용 가능' 처럼 스킬을 쓸 수 있는 조건을 op 에 적을 곳이 없음",
    need: "스킬 단위 castCondition",
  },
  G15: {
    id: "G15",
    severity: "partial",
    title: "연속 발동 위력",
    why: "'처치 시 N% 위력으로 최대 N회 연속 발동' — passive_trigger(연쇄 발동)는 있지만 위력 % 를 담는 칸이 없어 글로만 적힘",
    need: "passive_trigger payload: { powerPct, maxChain, skillRef }",
  },
  G16: {
    id: "G16",
    severity: "partial",
    title: "대상 우선순위·제외·역할 필터",
    why: "'(후열 우선)', '(중독 보유 우선)', '(자신 제외)', '아군(공격형, 마법형)' — targetFilter 글 칸에만 적히고 엔진이 읽지 않음",
    need: "targetSelector 에 priority / excludeSelf / roles 필드",
  },
  G17: {
    id: "G17",
    severity: "gap",
    title: "해제 제외 효과 지정",
    why: "'버프 해제 2개 (피해 면역·피해 무효화·권능 제외)' 처럼 해제에서 빼야 할 효과를 담을 칸이 없음. 그대로 두면 제외 대상까지 해제됨",
    need: "buff_dispel payload.excludeEffects: string[]",
  },
  G18: {
    id: "G18",
    severity: "gap",
    title: "변신(스킬 세트 교체)",
    why: "'변신 [상시]' 으로 기본 공격·스킬이 다른 스킬로 바뀌는 구조를 표현할 op 가 없음. 변신 중에만 쓰는 스킬과의 연결도 없음",
    need: "transform op: { formSkills: [skillId…], 지속 } + 스킬 단위 requiresForm",
  },
};

interface GapRule {
  kind: keyof typeof GAP_KINDS;
  re: RegExp;
  /** 대상 줄(머리줄)에도 적용 */
  header?: boolean;
}

const GAP_RULES: GapRule[] = [
  { kind: "G01", re: /(\[[^\]]+\]\s*(보유|상태)\s*(시|일 경우|인).*피해량\s*증가)|(\[[^\]]+\]\s*보유\s*시.*생명력에\s*비례)/ },
  { kind: "G02", re: /생명력에\s*비례해\s*최대\s*[\d.]+%\s*만큼\s*피해량\s*증가/ },
  { kind: "G03", re: /(\d+\s*개당|\d+\s*중첩당|개수만큼|숫자만큼)/ },
  { kind: "G04", re: /(대상의\s*현재\s*생명력이\s*\d+%\s*(이상|이하)|가장\s*높은\s*적군일\s*경우)/ },
  {
    kind: "G05",
    re: /(대상이\s*\[?[^\]\s]+[^\]]*\]?\s*(상태일|보유\s*시|상태인)(?!.*(피해량\s*증가|추가\s*(관통\s*)?(고정\s*)?피해|방어\s*무시\s*추가\s*피해)))|(보유하고\s*있지\s*않으면)/,
  },
  { kind: "G06", re: /\d+\s*중첩\s*(이상|보유)/ },
  {
    kind: "G07",
    header: true,
    re: /(아군(이|의)?\s*스킬\s*\d+회|자신\s*포함\s*아군이\s*스킬|(아군|적군|적)\s*(\d+명\s*)?사망\s*시|아군,\s*적군\s*사망|(자신\s*)?부활\s*(발동\s*)?시|(권능|불굴|반격|협공)\s*발동\s*시|행동\s*제어에\s*걸릴\s*시|디버프\s*해제\s*시|아군이\s*적의\s*공격)/,
  },
  { kind: "G08", header: true, re: /(사망한\s*대상을|대상을\s*제외한|동일\s*열|주\s*스킬\s*대상)/ },
  { kind: "G09", re: /각성\s*게이지\s*(증가|감소|강탈)/ },
  { kind: "G10", re: /(방어력|공격력|속공)\s*비례\s*\S+/ },
  { kind: "G11", re: /(효과\s*변경|피해로\s*전환|으로\s*변경$|으로\s*변경\b)/ },
  { kind: "G12", re: /(\d+턴\s*증가|미보유\s*시|\]\s*증가\s*\(최대|횟수\s*\d+회\s*증가|피격\s*횟수\s*\d+회)/ },
  { kind: "G13", re: /(\S+형),\s*(\S+형)\s*영웅이\s*각각/ },
  { kind: "G14", re: /있어야\s*사용\s*가능/ },
  { kind: "G15", re: /\d+%\s*위력으로/ },
  { kind: "G17", re: /해제\s*\d*\s*개?.*\((?!자신)[^)]*제외\)/ },
  { kind: "G18", re: /변신/ },
  {
    kind: "G16",
    header: true,
    re: /(\(.*우선.*\)|자신\s*제외|\((공격형|마법형|방어형|지원형|만능형)|아군\s*-\s*(공격형|마법형|방어형|지원형|만능형))/,
  },
];

// G07 중 이미 있는 트리거로 표현되는 문구는 제외
const G07_OK = /(해당\s*스킬로\s*적군\s*처치|자신\s*사망\s*시|직접\s*피해로\s*적군\s*처치)/;

export type SectionKey = "base" | "upgrade" | `t${number}`;

export interface TextLine {
  idx: number;
  section: SectionKey;
  header: string;
  text: string;
  isHeader?: boolean;
  isNote?: boolean;
  findings: Finding[];
}

export interface Finding {
  severity: Severity;
  gapId?: string;
  title: string;
  detail: string;
  opIdx?: number;
}

export interface OpLike {
  id?: string;
  queueType?: string;
  opKind: string;
  name: string;
  target?: string;
  chancePct?: number;
  condition?: string;
  coeffOrValue?: string;
  transcendenceTag?: string;
  triggerType?: string;
  triggerCount?: number;
  triggerParam?: string;
  targetFilter?: string;
  macroGroupId?: string;
  payload?: Record<string, any>;
  variants?: Array<Record<string, any>>;
}

export interface SkillAnalysis {
  meta: string[];
  lines: TextLine[];
  opFindings: Record<number, Finding[]>;
  counts: Record<Severity, number>;
  gapIds: string[];
}

const SECTION_LABEL: Record<string, string> = { base: "기본", upgrade: "스킬 강화" };
export function sectionLabel(s: SectionKey): string {
  return SECTION_LABEL[s] ?? `${s.slice(1)}초월`;
}

/** 원문을 줄 단위로 나눔 (부가효과 상세내용 이전까지) */
export function splitSkillText(raw: string): { meta: string[]; lines: TextLine[] } {
  const active = (raw || "").split(/부가효과\s*상세내용|추가효과\s*상세내용/)[0] || "";
  const rows = active.split("\n").map((s) => s.trim()).filter(Boolean);
  const meta: string[] = [];
  const lines: TextLine[] = [];
  let section: SectionKey = "base";
  let header = "";
  rows.forEach((ln, i) => {
    if (i === 0) return; // 스킬 이름
    if (/^\[(쿨타임|각성 게이지)\]/.test(ln)) {
      meta.push(ln);
      return;
    }
    if (/^스킬\s*강화\s*효과$/.test(ln)) {
      section = "upgrade";
      header = "";
      return;
    }
    const tm = ln.match(/^(\d+)\s*초월\s*효과$/);
    if (tm) {
      section = `t${Number(tm[1])}`;
      header = "";
      return;
    }
    if (ln.startsWith("-")) {
      lines.push({ idx: lines.length, section, header, text: ln.replace(/^-\s*/, ""), findings: [] });
      return;
    }
    if (ln.startsWith("*")) {
      lines.push({ idx: lines.length, section, header, text: ln, isNote: true, findings: [] });
      return;
    }
    header = ln;
    lines.push({ idx: lines.length, section, header: ln, text: ln, isHeader: true, findings: [] });
  });
  return { meta, lines };
}

/**
 * 원문(raw_excerpt)이 비어 있는 스킬은 스킬 구성(components_json)의 원문 줄로 같은 모양의 글을 만든다.
 * (구역: base / upgrade → "스킬 강화 효과" / transcendence N → "N초월 효과")
 */
export function textFromComponents(name: string, componentsJson: unknown): string {
  let comps: any[] = [];
  try {
    comps = typeof componentsJson === "string" ? JSON.parse(componentsJson || "[]") : (componentsJson as any[]) || [];
  } catch {
    comps = [];
  }
  if (!Array.isArray(comps) || !comps.length) return "";
  const out: string[] = [name || "스킬"];
  let lastSec = "base";
  let lastTgt = "";
  for (const c of comps) {
    const sec = c.section === "upgrade" ? "upgrade" : c.section === "transcendence" ? `t${c.section_level ?? ""}` : "base";
    if (sec !== lastSec) {
      out.push(sec === "upgrade" ? "스킬 강화 효과" : sec.startsWith("t") ? `${sec.slice(1)}초월 효과` : "");
      lastSec = sec;
      lastTgt = "";
    }
    const tg = String(c.target_selector_text || "").trim();
    if (tg && tg !== lastTgt) {
      out.push(tg);
      lastTgt = tg;
    }
    if (c.source_text) out.push(`- ${String(c.source_text).trim()}`);
  }
  return out.filter((x) => x !== "").join("\n");
}

const norm = (s: string) => (s || "").replace(/^-/, "").replace(/[\s\[\]():·]/g, "");

/** 줄에서 "주는 효과 이름" 후보를 뽑는다 (예: "화상 [50% 확률]" → 화상) */
function effectNameOf(text: string): string {
  let t = text.replace(/^(효과\s*추가|회복\s*추가|피해량\s*추가)\s*:\s*/, "");
  // "… 시," / "… 경우" 같은 조건 앞부분 제거
  t = t.replace(/^.*(시,|시\s|경우\s|이면\s|않으면\s)/, "");
  const m = t.match(/^\[?([^\[\]\d(]+?)\]?\s*(\[|\d|\(|$)/);
  return m ? m[1].trim() : "";
}

/** 조건부 추가 피해 줄 (스킬 강화의 '피해량 상승 :' 줄은 수치 변경이라 제외) */
const BONUS_DMG_RE = /^(?!피해량\s*상승).*(추가\s*(관통\s*|고정\s*|방어\s*무시\s*)*피해|방어\s*무시\s*추가\s*피해)/;

const isDamageLine = (t: string) =>
  /(공격력의|생명력의|방어력의|^\d[\d,]*만큼).*피해/.test(t) && !/생명력\s*회복|보호막/.test(t);

function opText(op: OpLike): string {
  const parts = [op.name, op.coeffOrValue, op.payload?.effectName, op.condition, op.triggerParam];
  for (const v of op.variants ?? []) parts.push(v.name, v.coeffOrValue);
  return norm(parts.filter(Boolean).join(" "));
}

/** 조건 안에서만 쓰인 상태 이름: "[물리 취약] 보유 시", "대상이 [화상] 상태일 경우" */
function conditionOnlyNames(lines: TextLine[]): Set<string> {
  const inCond = new Set<string>();
  const asEffect = new Set<string>();
  for (const l of lines) {
    if (l.isHeader || l.isNote) continue;
    const t = l.text;
    for (const m of t.matchAll(/\[([^\]]+)\]\s*(보유|상태)/g)) inCond.add(norm(m[1]));
    for (const m of t.matchAll(/대상이\s*([가-힣 ]+?)를\s*보유/g)) inCond.add(norm(m[1]));
    const e = effectNameOf(t);
    if (e) asEffect.add(norm(e));
    // 효과 상승 : 물리 취약 20% 처럼 원래 효과를 강화하는 줄도 '효과'로 침
    const up = t.match(/^(효과\s*상승|효과\s*추가|턴\s*상승|확률\s*상승)\s*:\s*([^\d\[]+)/);
    if (up) asEffect.add(norm(up[2].replace(/(확률|지속)$/, "")));
  }
  for (const n of asEffect) inCond.delete(n);
  return inCond;
}

export function analyzeSkill(raw: string, ops: OpLike[]): SkillAnalysis {
  const { meta, lines } = splitSkillText(raw);

  // 1) 패턴 규칙
  for (const l of lines) {
    if (l.isNote && !/(발동\s*시|해제\s*시).*아래\s*효과/.test(l.text)) continue;
    const seen = new Set<string>();
    for (const r of GAP_RULES) {
      if (l.isHeader && !r.header) continue;
      if (!r.re.test(l.text)) continue;
      if (r.kind === "G07" && G07_OK.test(l.text) && !/(아군|적군)\s*사망|부활\s*시|발동\s*시\s*\S/.test(l.text.replace(G07_OK, "")))
        continue;
      if (seen.has(r.kind)) continue;
      // G05 는 G01 과 겹치면 G01 만
      if (r.kind === "G05" && seen.has("G01")) continue;
      seen.add(r.kind);
      const g = GAP_KINDS[r.kind];
      l.findings.push({ severity: g.severity, gapId: g.id, title: g.title, detail: g.why });
    }
  }

  // 2) op 대조
  const opFindings: Record<number, Finding[]> = {};
  const condOnly = conditionOnlyNames(lines);
  ops.forEach((op, i) => {
    if (op.opKind === "damage" || op.opKind === "conditional_bonus_damage") return;
    const nm = norm(op.payload?.effectName || op.name);
    if (!nm) return;
    const shown = String(op.payload?.effectName || op.name).replace(/^-/, "").trim();
    for (const c of condOnly) {
      if (c && (nm === c || nm.endsWith(c))) {
        (opFindings[i] ||= []).push({
          severity: "wrong",
          title: "조건을 효과로 부여",
          detail: `원문에서 [${shown}] 는 '보유 시/상태일 경우' 조건으로만 나오는데, 이 op 는 [${shown}] 를 부여하는 것으로 만들어져 있음`,
          opIdx: i,
        });
      }
    }
  });
  // 2-a) 직접 작성한 op 에 적어 둔 '표현 못 하는 부분'
  ops.forEach((op, i) => {
    const anyOp = op as OpLike & { gapIds?: string[]; gapNote?: string };
    if (!anyOp.gapIds?.length && !anyOp.gapNote) return;
    const g = anyOp.gapIds?.[0] ? GAP_KINDS[anyOp.gapIds[0]] : undefined;
    (opFindings[i] ||= []).push({
      severity: g ? g.severity : "partial",
      gapId: g?.id,
      title: g ? g.title : "엔진 미실행",
      detail: anyOp.gapNote || g?.why || "",
      opIdx: i,
    });
  });

  // 2-b) 트리거·횟수 제한이 글로만 적힌 op
  ops.forEach((op, i) => {
    const txt = `${op.condition || ""} ${op.coeffOrValue || ""} ${op.triggerParam || ""}`;
    const push = (f: Omit<Finding, "opIdx">) => (opFindings[i] ||= []).push({ ...f, opIdx: i });
    if (op.triggerType === "on_death" && /(적군|아군|적)\s*(\d+명\s*)?사망/.test(txt) && !/자신\s*사망/.test(txt))
      push({
        severity: "wrong",
        title: "트리거가 '자신 사망 시'로 들어감",
        detail: `글에는 '${(txt.match(/(적군|아군|적)\s*(\d+명\s*)?사망[^,·)]*/) || [""])[0].trim()}' 인데 코드 칸(triggerType)은 on_death(자신 사망). 적군/아군 사망 누적 트리거는 종류에 없음(G07)`,
      });
    else if (op.triggerType === "condition" && op.condition && !/^(없음|일반 판정)$/.test(op.condition))
      push({ severity: "partial", title: "발동 조건이 글로만 있음", detail: `triggerType=condition(기타). '${op.condition}' 는 글이라 엔진이 읽지 않음` });
    const rm = txt.match(/라운드당\s*(?:발동\s*최대\s*횟수\s*)?(\d+)회/);
    if (rm && !(op as any).maxPerRound)
      push({ severity: "partial", title: "라운드당 횟수 제한이 글로만 있음", detail: `글에 '라운드당 ${rm[1]}회' 가 있지만 maxPerRound 칸이 비어 있음 (엔진은 maxPerRound 도 읽지 않음)` });
    const bm = txt.match(/전투당\s*(\d+)회/);
    if (bm && !(op as any).maxPerBattle)
      push({ severity: "partial", title: "전투당 횟수 제한이 글로만 있음", detail: `글에 '전투당 ${bm[1]}회' 가 있지만 maxPerBattle 칸이 비어 있음` });
    if (/^효과\s*상승|^턴\s*상승|^확률\s*상승|^횟수\s*상승/.test(String(op.coeffOrValue || "").trim()) && op.transcendenceTag && /_add$/.test(op.transcendenceTag))
      push({
        severity: "wrong",
        title: "수치 상승이 별도 op 로 추가됨",
        detail: "원래 효과의 값을 바꾸는 줄('효과 상승: …')인데 초월 '추가' op 로 들어가 있어, 원래 op 와 둘 다 실행될 수 있음. 원래 op 의 초월별 값(variant)으로 넣어야 맞음",
      });
  });

  // 원문 줄 쪽에도 표시
  for (const l of lines) {
    for (const [oi, fs] of Object.entries(opFindings)) {
      for (const f of fs) {
        if (f.title !== "조건을 효과로 부여") continue;
        const c = norm(f.detail.match(/\[([^\]]+)\]/)?.[1] ?? "");
        if (c && norm(l.text).includes(c) && /(보유|상태)/.test(l.text) && !l.findings.some((x) => x.severity === "wrong")) {
          l.findings.push({ ...f, detail: `op #${Number(oi) + 1}: ${f.detail}` });
        }
      }
    }
  }

  // 3) op 누락 의심 (기본·초월의 '효과 추가' 줄만; 스킬 강화·수치 상승 줄은 variant 로 표현되므로 제외)
  const allOpText = ops.map(opText).join("|");
  const hasDamageOp = ops.some((o) => o.opKind === "damage");
  const hasBonusOp = ops.some(
    (o) => o.opKind === "conditional_bonus_damage" || (o.opKind === "damage" && /추가|추격/.test(String(o.name || "")))
  );
  for (const l of lines) {
    if (l.isHeader || l.isNote) continue;
    if (l.section === "upgrade") continue;
    if (l.section !== "base" && !/^효과\s*추가|^회복\s*추가/.test(l.text)) continue;
    // 조건이 붙은 추가 피해 ("대상이 [화상] 상태일 경우 … 추가 피해", "치명타 발생 시 … 추가 피해")
    // → 별도 op(conditional_bonus_damage 등)가 있어야 함. 기본 피해 op 에 섞이면 안 됨
    if (BONUS_DMG_RE.test(l.text)) {
      if (!l.findings.length && !hasBonusOp)
        l.findings.push({
          severity: "missing",
          title: "추가 피해 op 없음",
          detail:
            "조건부 추가 피해 줄인데 이를 담은 op(조건부 추가 피해 등)가 목록에 없음. 참고: 조건부 추가 피해 op 종류는 있지만 지금 엔진은 이 종류를 실행하지 않음",
        });
      continue;
    }
    if (isDamageLine(l.text)) {
      if (!hasDamageOp && !/추가\s*(관통\s*)?(고정\s*)?피해|방어\s*무시\s*추가\s*피해/.test(l.text))
        l.findings.push({ severity: "missing", title: "피해 op 없음", detail: "피해 줄이 있는데 damage op 가 없음" });
      continue;
    }
    if (l.findings.length) continue; // 이미 '표현 불가/글로만' 으로 잡힌 줄은 누락 판정 생략
    // 피해 op 의 부가 옵션(약점·치명 추가 적용, 방어 무시, 관통)은 damage op 안에 들어감
    if (hasDamageOp && /(추가\s*적용|방어\s*무시|관통)\s*(\d+%)?$/.test(l.text.replace(/\s*\[[^\]]*\]\s*$/, ""))) continue;
    const e = norm(effectNameOf(l.text));
    if (!e || e.length < 2) continue;
    const key = e.length > 6 ? e.slice(0, 6) : e;
    const nameHit = ops.some((o) => {
      const n = norm(o.payload?.effectName || o.name);
      return n.length >= 2 && (e.includes(n) || n.includes(key));
    });
    if (!nameHit && !allOpText.includes(key)) {
      // 회복·보호막·부활·해제류는 op 종류로 대조
      const t = l.text;
      const kindHit =
        (/생명력\s*회복|지속\s*회복/.test(t) && ops.some((o) => o.opKind === "heal")) ||
        (/보호막/.test(t) && ops.some((o) => o.opKind === "shield")) ||
        (/부활/.test(t) && ops.some((o) => o.opKind === "revive")) ||
        (/버프\s*해제/.test(t) && ops.some((o) => o.opKind === "buff_dispel")) ||
        (/디버프\s*해제/.test(t) && ops.some((o) => o.opKind === "debuff_dispel")) ||
        (/쿨타임/.test(t) && ops.some((o) => o.opKind === "cd_shift")) ||
        (/처형/.test(t) && ops.some((o) => o.opKind === "execute" || o.payload?.execute)) ||
        (/생명력\s*전환/.test(t) && ops.some((o) => o.opKind === "hp_conversion"));
      if (!kindHit)
        l.findings.push({ severity: "missing", title: "대응 op 못 찾음", detail: `'${effectNameOf(l.text)}' 에 해당하는 op 가 목록에 없음` });
    }
  }

  const counts: Record<Severity, number> = { gap: 0, partial: 0, wrong: 0, missing: 0 };
  const gapIds = new Set<string>();
  for (const l of lines)
    for (const f of l.findings) {
      counts[f.severity]++;
      if (f.gapId) gapIds.add(f.gapId);
    }
  // op 쪽 판정도 합산 ('조건을 효과로 부여'는 원문 줄에 이미 같이 표시되므로 제외)
  for (const fs of Object.values(opFindings))
    for (const f of fs)
      if (f.title !== "조건을 효과로 부여") {
        counts[f.severity]++;
        if (f.gapId) gapIds.add(f.gapId);
      }
  return { meta, lines, opFindings, counts, gapIds: [...gapIds].sort() };
}

/* ---------------- 원문 줄 ↔ op 맞춤 (화면 정렬용) ----------------
 * 스킬 원문 한 줄은 보통 op 하나. op 에는 원문 줄 번호가 없으므로 이름·수치·구역(기본/강화/초월)으로 가장 비슷한 줄을 고른다.
 * 결과: lineOps[줄 idx] = op 번호 목록, unmatched = 어느 줄에도 못 붙인 op 번호
 */
const TAG_SECTION: Record<string, string> = { upgrade: "upgrade", t2_add: "t2", t4_add: "t4", t6_add: "t6", t12_add: "t12" };
export function alignOpsToLines(lines: TextLine[], ops: OpLike[]): { lineOps: Record<number, number[]>; unmatched: number[] } {
  const body = lines.filter((l) => !l.isHeader && !l.isNote);
  const lineOps: Record<number, number[]> = {};
  const unmatched: number[] = [];
  const used = new Map<number, number>();
  const kindRe: Record<string, RegExp> = {
    heal: /생명력\s*회복|지속\s*회복|회복/,
    shield: /보호막/,
    revive: /부활/,
    buff_dispel: /버프\s*해제/,
    debuff_dispel: /디버프\s*해제|해제/,
    cd_shift: /쿨타임/,
    turn_reduce: /턴제\s*버프\s*감소/,
    hp_conversion: /생명력\s*전환/,
    passive_trigger: /연속\s*발동|발동/,
  };
  const numsOf = (s: string) => new Set((s.match(/\d+(?:\.\d+)?/g) || []).filter((n) => n !== "1" && n !== "100"));
  ops.forEach((op, i) => {
    const wantSec = TAG_SECTION[op.transcendenceTag || ""] || "base";
    const en = norm(String(op.payload?.effectName || op.name || "").replace(/^-/, ""));
    const opNums = numsOf(`${op.coeffOrValue || ""} ${op.condition || ""} ${JSON.stringify(op.payload || {})}`);
    let best = -1;
    let bestScore = 0;
    for (const l of body) {
      const lt = norm(l.text);
      let sc = 0;
      if (op.opKind === "damage" || op.opKind === "conditional_bonus_damage") {
        if (isDamageLine(l.text)) sc += 5;
        if (op.opKind === "conditional_bonus_damage" && BONUS_DMG_RE.test(l.text)) sc += 4;
        if (op.opKind === "damage" && BONUS_DMG_RE.test(l.text)) sc -= 3;
        if (/연속\s*발동/.test(l.text)) sc -= 5;
      } else {
        if (en.length >= 2 && lt.includes(en)) sc += 6;
        else if (en.length >= 3 && lt.includes(en.slice(0, Math.min(4, en.length)))) sc += 3;
        const kr = kindRe[op.opKind];
        if (kr && kr.test(l.text)) sc += 2;
        if (op.opKind === "debuff_dispel" && /버프\s*해제/.test(l.text) && !/디버프/.test(l.text)) sc -= 3;
        if (op.opKind === "buff_dispel" && /디버프/.test(l.text)) sc -= 3;
      }
      if (sc <= 0) continue;
      for (const n of numsOf(l.text)) if (opNums.has(n)) sc += 1;
      if (l.section === wantSec) sc += 2;
      else if (wantSec === "base" && l.section === "upgrade") sc += 0.5;
      sc -= (used.get(l.idx) || 0) * 0.8; // 같은 줄에 몰리지 않게
      if (sc > bestScore) {
        bestScore = sc;
        best = l.idx;
      }
    }
    if (best < 0 || bestScore < 3) unmatched.push(i);
    else {
      (lineOps[best] ||= []).push(i);
      used.set(best, (used.get(best) || 0) + 1);
    }
  });
  return { lineOps, unmatched };
}
