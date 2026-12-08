/**
 * 발동 시점(타이밍) 검토 — 후속·조건 발동 효과가 "언제" 실행되는지를 사용자가 포털에서 직접 고르고,
 * 엔진이 그 값을 읽어 그 시점에 실행한다.
 *
 * 저장: portal_meta key = op_timing_v1 ({ 키: 시점 }) + seed/op-timing.seed.json (PR 기록). 값이 없으면 엔진 기본 동작.
 *
 * 항목 3종
 *  1) 생존 후속: 권능·부활·불사·불굴이 터진 뒤의 보호막·영웅 후속(예: 아일린 부활 시 청천벽력)  키 = 영웅id|형태|survival:종류
 *  2) 조건 발동 묶음(감시표): 권능 발동 시 아래 효과 부여, 아군 사망 시 등                     키 = 스킬id|triggerParam[|macroCondition]
 *  3) 횟수 발동: 자신이 적의 공격 N회 적중당할 시 등 (패시브 Enqueue 카운터 op)               키 = 스킬id|triggerType:N
 */
import type { EditableMicroOp, OpTiming, SurvivalKind } from "./simTypes";
import { isBelowEffectOp } from "./belowEffect";
import { SELF_TRIGGER_CODE, WATCH_LABEL, WATCH_TRIGGERS, parseWatchTrigger, watchSkipReason } from "./opWatch";
import { OP_CLASS_DEFAULT_TIMING } from "./opClass";
import { detailFor, effectDetailsOfOps } from "./effectDetail";

/**
 * 발동 시점 (2026-12-06 확정 구조, docs/SIMULATOR_ENGINE.md '행동 정산'):
 *  0 턴 시작 → [행동] 1 선언 → 2 macro 실행(macro 마다) → 3 macro 끝 → 4 행동 정산 ①②③④ → 5 IRQ 실행 → 6 EQ → 7 턴 종료
 * 고를 수 있는 값
 *  - instant     사건 순간 바로 (1 선언 때 생긴 사건이면 선언, macro 실행 중이면 그 macro 안)
 *  - after_macro 3 그 사건이 난 macro op 가 끝난 뒤 (권능 보호막 자리)
 *  - settle_1 / settle_react / settle_hp / settle_chain
 *                4 행동 정산 ① 생존 후속 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동·처치 시
 *                (행동 끝나자마자 IRQ 맨 위 한 묶음, 사용자 2026-12-08 순서. 예전 settle_2(연속) → settle_chain, settle_3(반응) → settle_react)
 *  - enqueue     6 EQ (차례 전체 IRQ 가 빈 뒤, 덱 맨 뒤)
 * 예전 값(interrupt·after_damage·after_skill·settle_2·settle_3)은 normalizeOpTiming 으로 새 값으로 읽는다.
 */
export type { OpTiming };
type LegacyOpTiming = "interrupt" | "after_damage" | "after_skill" | "settle_2" | "settle_3";

export const OP_TIMINGS: OpTiming[] = ["instant", "after_macro", "settle_1", "settle_react", "settle_hp", "settle_chain", "enqueue"];

/** 행동 정산 시점 → 정산 칸 번호 (①②③④ = 실행 순서) */
export const SETTLE_TIER = { settle_1: 1, settle_react: 2, settle_hp: 3, settle_chain: 4 } as const;

export const OP_TIMING_LABEL: Record<OpTiming, string> = {
  instant: "1·2 사건 순간 바로",
  after_macro: "3 macro 끝",
  settle_1: "4 행동 정산 ① 생존 후속",
  settle_react: "4 행동 정산 ② 사망·상태 반응",
  settle_hp: "4 행동 정산 ③ HP N% 이하·권능 후속 (뒤에 피해 묶음 남으면 macro 끝)",
  settle_chain: "4 행동 정산 ④ 연속 발동·처치 시",
  enqueue: "6 EQ (차례 끝 적재)",
};

/** 예전 저장값 → 새 값 (interrupt = 즉시 = 사건 순간, after_damage = 피해 직후 = 전부 부활·불사·불굴 후속 → ①, after_skill = enqueue,
 *  settle_2 = 예전 ② 연속 발동 → ④, settle_3 = 예전 ③ 사망·상태 반응 → ②, 2026-12-08 순서 변경) */
const LEGACY_TIMING: Record<LegacyOpTiming, OpTiming> = { interrupt: "instant", after_damage: "settle_1", after_skill: "enqueue", settle_2: "settle_chain", settle_3: "settle_react" };

export const OP_TIMING_META_KEY = "op_timing_v1";

/** 저장값 → 시점 (예전 값 변환, 모르는 값은 undefined) */
export function normalizeOpTiming(v: unknown): OpTiming | undefined {
  if (typeof v !== "string") return undefined;
  if ((OP_TIMINGS as string[]).includes(v)) return v as OpTiming;
  return LEGACY_TIMING[v as LegacyOpTiming];
}

export function isOpTiming(v: unknown): boolean {
  return normalizeOpTiming(v) !== undefined;
}

/** 화면용 0~7 단계 (발동 순서 편집기·15절 설명) */
export const ACTION_STAGES: Array<{ no: number; key: string; name: string; desc: string }> = [
  { no: 0, key: "turn_start", name: "턴 시작", desc: "자기 기본 공격 차례에만. 지속 피해 틱마다 타격 1번짜리 작은 행동 (발동·적중 X, 방호·링크 X)" },
  { no: 1, key: "declare", name: "선언", desc: "[행동] 기본 공격·스킬 선언. 자기 공격 '1회 발동 시'(중첩형 제외)는 여기서 피해 전에 바로, N회 도달은 EQ 에 적재" },
  { no: 2, key: "hit", name: "macro 실행", desc: "macro op 마다 원문 순서대로 피해·효과. 피해 때 생존 판정(권능이 남은 타 막기, 부활·불사·불굴은 사망 처리만)" },
  { no: 3, key: "macro_end", name: "macro 끝", desc: "그 macro op 가 끝난 직후, 원문 다음 줄 전. 권능 보호막·'권능 발동 시' 후속" },
  { no: 4, key: "settle", name: "행동 정산", desc: "행동이 끝나자마자 모아 둔 반응을 IRQ 맨 위에 한 묶음으로. ① 생존 후속(부활 실행·부활/불사/불굴 시·자신 사망 시·CC 걸릴 시) ② 사망·상태 반응 ③ HP N% 이하·권능 후속(생명력 교환 등, 같은 행동에 피해 macro 가 더 남았으면 그 macro 끝에 바로) ④ 연속 발동·처치 시. 같은 칸은 속공 → 진형" },
  { no: 5, key: "irq", name: "IRQ 실행", desc: "맨 위부터 꺼내 실행. 꺼낸 것도 각자 하나의 [행동]이라 다시 1~4 를 거침 (파생 IRQ 는 맨 위)" },
  { no: 6, key: "eq", name: "EQ", desc: "차례 전체 IRQ 가 빈 뒤. N회 발동 시·N회 적중당할 시·반격·엄호·협공·'~발동 시 아래 효과 부여'" },
  { no: 7, key: "turn_end", name: "턴 종료", desc: "턴제 효과 1턴 감소(기본 공격 차례만, 감소 먼저). 만료로 죽으면 다시 4 정산" },
];

/** 시점 → 단계 번호 (instant 는 사건이 선언이면 1, 아니면 2) */
export function stageOfTiming(t: OpTiming, declareEvent = false): number {
  if (t === "instant") return declareEvent ? 1 : 2;
  if (t === "after_macro") return 3;
  if (t === "enqueue") return 6;
  return 4;
}

export const SURVIVAL_KINDS = ["authority", "revive", "immortality", "indomitable"] as const satisfies readonly SurvivalKind[];
export type { SurvivalKind };
export const SURVIVAL_LABEL: Record<SurvivalKind, string> = {
  authority: "권능 발동 후속 (보호막·영웅 후속)",
  revive: "부활 후속",
  immortality: "불사 발동 후속",
  indomitable: "불굴 발동 후속",
};

export const survivalTimingKey = (heroId: string, form: string, kind: SurvivalKind) => `${heroId}|${form}|survival:${kind}`;
export const watchTimingKey = (skillId: string, triggerParam: string | undefined, macroCondition?: unknown) =>
  `${skillId}|${triggerParam ?? ""}${macroCondition ? `|${JSON.stringify(macroCondition)}` : ""}`;
export const countTimingKey = (skillId: string, op: Pick<EditableMicroOp, "triggerType" | "triggerCount">) =>
  `${skillId}|${op.triggerType}:${op.triggerCount ?? 1}`;

/** 엔진이 Enqueue 카운터로 실행하는 횟수 발동 중 시점을 고를 수 있는 것 */
export const COUNT_TIMING_TRIGGERS = ["on_hit_received_count"];

/** 감시 묶음의 시점 저장 키 (조건 발동 = watchTimingKey, 적중당할 시 = countTimingKey, 그 밖의 패시브 자기 사건 = 트리거 이름) */
export function opTimingKeyOf(skillId: string, op: EditableMicroOp, raw?: string | null): string {
  if (op.triggerType === "condition") {
    // 손으로 만든 op 는 triggerParam 이 비어 조건 글만 있음 → 조건 글에서 읽은 발동 코드로 묶음 (권능 발동 시·아군 사망 시가 한 묶음이 되던 것)
    let tp = op.triggerParam;
    if (!tp) {
      const t = parseWatchTrigger(op);
      if (t) tp = `${t.code}:${t.count}${t.selfStatus ? `@${t.selfStatus}` : ""}`;
    }
    return watchTimingKey(skillId, tp, op.macroCondition) + watchGroupSuffix(raw, op);
  }
  if (op.triggerType === "on_hit_received_count") return countTimingKey(skillId, op);
  return `${skillId}|${op.triggerType}:${op.triggerCount ?? op.triggerParam ?? ""}|${JSON.stringify(op.macroCondition ?? null)}`;
}

/** 권능 후속의 기본 시점 (사용자 규칙: 권능·라드그리드 후속은 앞선 macro op 가 끝난 뒤) */
export const SURVIVAL_DEFAULT_TIMING: Partial<Record<SurvivalKind, OpTiming>> = { authority: "after_macro" };

/**
 * 조건 발동 묶음(감시표)의 기본 발동 시점 — 한 곳에 (사용자 2026-12-08). 엔진(compiler 가 저장하는 시점, opWatch 가 시점이 비었을 때
 * 정하는 시점)과 Dev-스킬 ops 표가 모두 이 함수를 씀. 위에서부터 먼저 맞는 줄:
 *  1. '~시 아래 효과 부여' 묶음 → 6 EQ
 *  2. '권능 발동 시' · 'HP N% 이하' → 4 행동 정산 ③ (같은 행동에 피해 macro 가 더 남았으면 그 macro 끝)
 *  3. '부활·불사·불굴 시' 자기 효과(공격·스킬 호출 없음) → 살아나는 순간 같이
 *  4. 자기 공격 '1회 발동 시' (N중첩·N회 아님) → 1 선언 때 바로
 *  5. 모아서 터지는 효과(운명의 실·마력 고치) 획득 → 4 행동 정산 ①
 *  6. 끼어들기 묶음: 부활·불사·불굴·CC 걸릴 시·자신 사망 시 → ①, 카운터로 채워지는 스킬 호출(태오·바엘) → 6 EQ, 그 밖(사망·상태 반응) → ②
 *  7. 나머지 → 6 EQ
 */
export interface WatchTimingFacts {
  /** 조건 코드 (on_revive, on_authority, self_hp_below …) */
  code: string;
  /** DB 큐 칸이 Interrupt 이거나 조건 종류가 끼어들기 (compiler 가 정함) */
  interrupt: boolean;
  below: boolean;
  survivalSelf: boolean;
  declare: boolean;
  collect: boolean;
  /** N회·N명으로 채워지는(또는 '혹은 스킬 M회') 스킬 호출 묶음 */
  counterAction: boolean;
}
/** compiler 가 묶음에 저장해 두는 시점 (1·2번 줄). 나머지는 undefined → opWatch 가 defaultWatchTiming 으로 */
export function fixedWatchTiming(code: string, below: boolean): OpTiming | undefined {
  if (below) return "enqueue";
  if (code === "on_authority" || code === "self_hp_below") return "settle_hp";
  return undefined;
}
const SETTLE_1_CODES = /^(on_(revive|immortal|indomitable|self_cc)|self_death)$/;
export function defaultWatchTiming(f: WatchTimingFacts): { timing: OpTiming; label: string; checked: boolean } {
  const fixed = fixedWatchTiming(f.code, f.below);
  if (fixed === "enqueue") return { timing: "enqueue", label: "6 EQ (발동 시 아래 효과 부여)", checked: true };
  if (fixed === "settle_hp")
    return f.code === "on_authority"
      ? { timing: "settle_hp", label: "4 행동 정산 ③ 권능 후속 (부활·사망 반응 뒤, 연속 발동 앞; 뒤에 피해 묶음 남으면 macro 끝)", checked: true }
      : { timing: "settle_hp", label: "4 행동 정산 ③ HP N% 이하 (권능 후속보다 먼저; 뒤에 피해 묶음 남으면 macro 끝)", checked: true };
  if (f.survivalSelf) return { timing: "instant", label: "살아나는 순간 같이 (자기 효과)", checked: false };
  if (f.declare) return { timing: "instant", label: "1 선언 때 바로 (피해 전)", checked: false };
  if (f.collect) return { timing: "settle_1", label: "4 행동 정산 ① (모아서 터지는 효과 획득)", checked: true };
  if (f.interrupt) {
    if (SETTLE_1_CODES.test(f.code)) return { timing: "settle_1", label: "4 행동 정산 ① 생존 후속", checked: true };
    if (f.counterAction && OP_CLASS_DEFAULT_TIMING.action === "enqueue") return { timing: "enqueue", label: "6 EQ (카운터로 채워진 스킬 호출)", checked: true };
    return { timing: "settle_react", label: "4 행동 정산 ② 사망·상태 반응", checked: true };
  }
  return { timing: "enqueue", label: "6 EQ", checked: false };
}

/** 묶음 안에 '~시 아래 효과 부여' 머리줄 밑의 op 가 있는지 */
export function isBelowEffectGroup(raw: string | null | undefined, ops: Array<Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType" | "payload">>): boolean {
  void raw;
  return ops.some((o) => Boolean(o.payload?.belowEffect));
}

/** 감시 묶음 키: 같은 발동 조건이라도 '아래 효과 부여' 머리줄 밑 op 는 따로 묶는다 (시점이 다름) */
export const watchGroupSuffix = (raw: string | null | undefined, op: Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType" | "payload">) =>
  isBelowEffectOp(raw, op) ? "|아래 효과" : "";

/** 조건 글 'A · B' 의 마지막 칸 (괄호 안 '청천벽력·진' 의 · 은 나누지 않음) */
export const conditionTail = (c: string) => {
  const parts = c.split(/·(?![^[\]]*\])(?![^()]*\))/).map((x) => x.trim()).filter(Boolean);
  // '자신 부활 시 · 전투당 1회 발동' → 발동 조건이 든 칸
  return [...parts].reverse().find((x) => /시\b|시\s|시$|마다|되면|이하|이상/.test(x)) ?? "";
};

export interface OpTimingItem {
  key: string;
  heroId: string;
  heroName: string;
  form: string;
  skillName: string;
  slot: string;
  group: "survival" | "watch" | "count";
  /** 조건 글 (원문 머리줄) */
  trigger: string;
  /** 묶음에 든 효과 (원문 줄) */
  effects: string[];
  /** 설정이 없을 때 엔진 기본 동작 */
  defaultLabel: string;
  /** 설정이 없을 때 엔진 기본 시점 (opWatch.schedule·scheduleSurvival 과 같은 규칙) */
  defaultTiming: OpTiming;
  /** 사건이 자기 공격 선언(1)인지 — instant 를 1 선언 칸에 둘지 */
  declareEvent?: boolean;
  /** 이 항목에 든 op id (발동 순서 편집기가 op 와 잇는다) */
  opIds?: string[];
  /** 발동 코드 (parseWatchTrigger) */
  code?: string;
  /** 스킬 원문 줄 (부가효과 상세 전까지, 첫 줄 스킬 이름 뺌) — 같은 스킬 항목끼리 같은 배열 */
  raw?: string[];
  /** 이 항목이 가리키는 원문 줄 번호 (raw 기준) */
  lineIdx?: number[];
  /** 화면용 (API 가 채움) */
  heroImg?: string;
  skillIcon?: string;
}

interface SkillRowLike {
  id: string;
  hero_id: string;
  slot: string;
  name: string;
  raw_excerpt?: string | null;
  micro_ops_json?: string | null;
}

/** 원문 → 줄 (부가효과 상세내용 앞까지, 첫 줄 스킬 이름 제외) */
export function rawSkillLines(raw: string | null | undefined): string[] {
  const all = String(raw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const cut = all.findIndex((l) => /^부가\s*효과\s*상세/.test(l));
  return (cut >= 0 ? all.slice(0, cut) : all).slice(1);
}
const normLine = (t: string) => t.replace(/^-\s*/, "").replace(/^(효과|턴|확률|횟수)\s*(추가|상승)\s*:\s*/, "").replace(/\s+/g, "");
/** op 하나가 원문의 몇 번째 줄인지 (못 찾으면 -1). 아래 효과 묶음이면 머리줄도 */
function opLineIdx(lines: string[], op: EditableMicroOp): number[] {
  const v = normLine(String(op.coeffOrValue || ""));
  if (!v) return [];
  const n = lines.map(normLine);
  let i = n.findIndex((l) => l === v);
  if (i < 0) i = n.findIndex((l) => l.includes(v) && lines[i]?.startsWith("-") !== false);
  if (i < 0) i = n.findIndex((l) => l.length > 4 && v.includes(l));
  // 손으로 만든 op(coeffOrValue 가 요약 글 '권능 발동 시 +25'): 효과 이름 낱말·조건 글·수치가 가장 많이 겹치는 원문 줄
  if (i < 0) i = bestLineByWords(lines, op);
  if (i < 0) return [];
  const out = [i];
  // '~시 아래 효과 부여' 머리줄 밑이면 그 머리줄도
  for (let k = i - 1; k >= 0; k--) {
    if (lines[k].startsWith("-")) continue;
    if (/아래\s*효과/.test(lines[k])) out.unshift(k);
    break;
  }
  return out;
}
function bestLineByWords(lines: string[], op: EditableMicroOp): number {
  const name = String(op.payload?.effectName || op.name || "").replace(/^-/, "").replace(/\(중첩\)/, "").trim();
  const words = name.split(/\s+/).filter((w) => w.length > 0);
  const cond = String(op.condition || "")
    .replace(/\([^)]*\)/g, "")
    .replace(/^자신(의)?\s*/, "")
    .replace(/\s+/g, "")
    .replace(/(시|마다)$/, "");
  const nums = [...String(op.coeffOrValue || "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]);
  let best = -1;
  let bestScore = 0;
  lines.forEach((ln, k) => {
    if (!ln.startsWith("-") && !/^[ㄴ\[]/.test(ln) && !/시\s*,?/.test(ln)) return;
    const l = ln.replace(/\s+/g, "");
    const wHit = words.filter((w) => l.includes(w)).length;
    if (words.length && wHit < Math.ceil(words.length / 2)) return;
    const cHit = cond && l.includes(cond.slice(0, Math.min(cond.length, 8))) ? 3 : 0;
    const nHit = nums.filter((x) => new RegExp(`(^|[^\\d.])${x.replace(".", "\\.")}(?![\\d.])`).test(ln)).length;
    const score = wHit * 2 + cHit + nHit;
    if (score > bestScore) {
      bestScore = score;
      best = k;
    }
  });
  return bestScore >= 3 ? best : -1;
}

const SURVIVAL_LINE_RE: Record<SurvivalKind, RegExp> = {
  authority: /권능/,
  revive: /부활/,
  immortality: /불사/,
  indomitable: /불굴/,
};

const t0code = (ops: EditableMicroOp[]) => (ops[0] ? parseWatchTrigger(ops[0])?.code ?? SELF_TRIGGER_CODE[String(ops[0].triggerType)] : undefined);

/** 포털 표에 보여 줄 항목 목록 (DB 스킬 행에서 만든다) */
export function listOpTimingItems(
  heroes: Array<{ id: string; name: string }>,
  forms: Array<{ id: string; hero_id: string; form: string }>,
  skills: Array<SkillRowLike & { form_id: string }>
): OpTimingItem[] {
  const heroById = new Map(heroes.map((h) => [h.id, h]));
  const formById = new Map(forms.map((f) => [f.id, f]));
  const out: OpTimingItem[] = [];
  const seenSurvival = new Set<string>();
  for (const sk of skills) {
    const hero = heroById.get(sk.hero_id);
    const form = formById.get(sk.form_id);
    if (!hero || !form) continue;
    let ops: EditableMicroOp[] = [];
    try {
      ops = JSON.parse(sk.micro_ops_json || "[]");
    } catch {
      ops = [];
    }
    if (!Array.isArray(ops)) ops = [];
    const raw = rawSkillLines(sk.raw_excerpt);
    const base = { heroId: hero.id, heroName: hero.name, form: form.form, skillName: sk.name, slot: sk.slot, raw };
    const linesOfOps = (os: EditableMicroOp[]) => [...new Set(os.flatMap((o) => opLineIdx(raw, o)))].sort((a, b) => a - b);

    // 1) 생존 후속 (패시브 원문에 권능·부활·불사·불굴이 있을 때)
    if (sk.slot === "passive") {
      const raw = sk.raw_excerpt || "";
      const has: Record<SurvivalKind, boolean> = {
        authority: /권능\s*\(/.test(raw) || /-\s*권능\b/.test(raw),
        revive: /부활\s*\(|생명력\s*\d+%\s*로\s*부활/.test(raw) && !/불굴\s*상태로\s*부활|불사\s*상태로\s*부활/.test(raw),
        immortality: /불사\s*\[|불사\s*상태로\s*부활|-\s*불사\b/.test(raw),
        indomitable: /불굴\s*\[|불굴\s*상태로\s*부활|-\s*불굴\b/.test(raw),
      };
      for (const kind of SURVIVAL_KINDS) {
        if (!has[kind]) continue;
        const key = survivalTimingKey(hero.id, form.form, kind);
        if (seenSurvival.has(key)) continue;
        seenSurvival.add(key);
        const lineIdx = base.raw.map((l, k) => (l.startsWith("-") && SURVIVAL_LINE_RE[kind].test(l) && !/시,/.test(l) ? k : -1)).filter((k) => k >= 0);
        const dt: OpTiming = SURVIVAL_DEFAULT_TIMING[kind] ?? "settle_1";
        out.push({ ...base, key, lineIdx, group: "survival", trigger: SURVIVAL_LABEL[kind], effects: [], defaultTiming: dt, defaultLabel: dt === "after_macro" ? `${OP_TIMING_LABEL.after_macro} (권능 보호막)` : "4 행동 정산 ① (그 행동 끝날 때까지 사망 상태)" });
      }
    }

    // 2) 조건 발동 묶음 (감시표)
    const groups = new Map<string, { trigger: string; ops: EditableMicroOp[] }>();
    for (const op of ops) {
      // 조건 발동(감시표) + 패시브 '생명력 N% 이하가 되면'·'자신 사망 시' (스킬 호출 포함)
      let t: { code: string; callSkill?: string } | null = parseWatchTrigger(op);
      if (!t && /^passive/.test(sk.slot) && /^on_(hp_below|death|attack_count|basic_count|skill_count)$/.test(String(op.triggerType))) {
        t = { code: SELF_TRIGGER_CODE[String(op.triggerType)] };
      }
      if (!t) continue;
      if (watchSkipReason(hero.name, t.code, op)) continue;
      if (!(WATCH_TRIGGERS as string[]).includes(t.code) && !/^self_(hp_below|death|attack_count|basic_count|skill_count)$/.test(t.code)) continue;
      const key = opTimingKeyOf(sk.id, op, sk.raw_excerpt);
      const g = groups.get(key) ?? { trigger: WATCH_LABEL[t.code] || t.code, ops: [] };
      g.ops.push(op);
      groups.set(key, g);
    }
    for (const [key, g] of groups) {
      const cond = g.ops
        .map((o) => (o.condition && o.condition !== "즉시" ? conditionTail(o.condition) : ""))
        .filter(Boolean)
        .sort((a, b) => b.length - a.length)[0];
      const code = t0code(g.ops) ?? "";
      // 기본 시점은 엔진과 같은 함수 (defaultWatchTiming)
      const isInt = g.ops.some((o) => o.queueType === "Interrupt") || /^(on_(revive|immortal|indomitable|self_cc|ally_death|enemy_death|any_death|dispel)|self_death|self_hp_below)$/.test(code);
      const below = isBelowEffectGroup(sk.raw_excerpt, g.ops);
      const need = g.ops[0] ? parseWatchTrigger(g.ops[0])?.count ?? g.ops[0].triggerCount ?? 1 : 1;
      const stackType = g.ops.some((o) => /\d+\s*(?:중첩|레벨\s*증가)/.test(String(o.coeffOrValue || "")));
      const declare = /^self_(attack|basic|skill)_count$/.test(code) && Number(need) === 1 && !stackType;
      const callSkill = g.ops.some((o) => /callSkill:/.test(o.triggerParam || "") || o.payload?.effectName === "callSkill" || Boolean(parseWatchTrigger(o)?.callSkill));
      const altSkill = g.ops.some((o) => /or_skill:\d+/.test(o.triggerParam || ""));
      const survivalSelf =
        /^on_(revive|immortal|indomitable)$/.test(code) &&
        g.ops.every((o) => (o.targetSide ?? "self") === "self" && !/callSkill:/.test(o.triggerParam || "") && o.payload?.effectName !== "callSkill");
      // 묶음 자기 op 가 부여하는 효과만 (엔진 opWatch.isCollectGroup 과 같음)
      const skDetails = effectDetailsOfOps(ops);
      const collect = g.ops.some((o) =>
        [o.payload?.effectName, String(o.name || "").replace(/^-/, ""), ...[...String(o.coeffOrValue ?? "").matchAll(/\[([^\]]+)\]/g)].map((m) => m[1])]
          .filter((n): n is string => Boolean(n))
          .some((n) => Boolean(detailFor(skDetails, n.replace(/\s*\d+\s*(?:중첩|레벨).*$/, "").trim())?.collect)),
      );
      const { timing: dt, label: dl } = defaultWatchTiming({ code, interrupt: isInt, below, survivalSelf, declare, collect, counterAction: callSkill && (Number(need) > 1 || altSkill) });
      out.push({
        ...base,
        key,
        group: "watch",
        lineIdx: linesOfOps(g.ops),
        trigger: cond || g.trigger,
        effects: g.ops.map((o) => `${String(o.name || "").replace(/^-/, "")}: ${o.coeffOrValue}`),
        defaultLabel: dl,
        defaultTiming: dt,
        declareEvent: declare,
        opIds: g.ops.map((o) => o.id),
        code,
      });
    }

    // 3) 횟수 발동 (자신이 N회 적중당할 시)
    const counts = new Map<string, EditableMicroOp[]>();
    for (const op of ops) {
      if (op.queueType !== "Enqueue" || !COUNT_TIMING_TRIGGERS.includes(String(op.triggerType))) continue;
      if (op.transcendenceTag && op.transcendenceTag !== "base") continue;
      const key = countTimingKey(sk.id, op);
      counts.set(key, [...(counts.get(key) ?? []), op]);
    }
    for (const [key, cOps] of counts) {
      out.push({
        ...base,
        key,
        group: "count",
        lineIdx: linesOfOps(cOps),
        trigger: cOps[0].condition || "자신이 적의 공격 N회 적중당할 시",
        effects: cOps.map((o) => `${String(o.name || "").replace(/^-/, "")}: ${o.coeffOrValue}`),
        defaultLabel: "6 EQ (DB Enqueue)",
        defaultTiming: "enqueue",
        opIds: cOps.map((o) => o.id),
        code: String(cOps[0].triggerType),
      });
    }
  }
  return out;
}
