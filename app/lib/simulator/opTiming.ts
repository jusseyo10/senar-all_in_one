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
import type { EditableMicroOp } from "./simTypes";
import { belowEffectLines, isBelowEffectOp } from "./belowEffect";
import { SELF_TRIGGER_CODE, WATCH_LABEL, WATCH_TRIGGERS, parseWatchTrigger, watchSkipReason } from "./opWatch";

export type OpTiming = "interrupt" | "after_damage" | "after_macro" | "after_skill" | "enqueue";

/** after_skill(상대 스킬 전체 끝난 뒤)은 enqueue 와 합침 (사용자 2026-12-05). 예전 저장값은 enqueue 로 읽음 */
export const OP_TIMINGS: OpTiming[] = ["interrupt", "after_damage", "after_macro", "enqueue"];

export const OP_TIMING_LABEL: Record<OpTiming, string> = {
  interrupt: "즉시 (타격 중 바로)",
  after_damage: "피해 직후",
  after_macro: "그 macro op 끝난 뒤",
  after_skill: "별개 enqueue (행동 뒤 적재)",
  enqueue: "별개 enqueue (행동 뒤 적재)",
};

export const OP_TIMING_META_KEY = "op_timing_v1";

export function isOpTiming(v: unknown): v is OpTiming {
  return typeof v === "string" && ([...OP_TIMINGS, "after_skill"] as string[]).includes(v);
}

export const SURVIVAL_KINDS = ["authority", "revive", "immortality", "indomitable"] as const;
export type SurvivalKind = (typeof SURVIVAL_KINDS)[number];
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

/** 묶음 안에 '~시 아래 효과 부여' 머리줄 밑의 op 가 있는지 */
export function isBelowEffectGroup(raw: string | null | undefined, ops: Array<Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType">>): boolean {
  const lines = belowEffectLines(raw);
  return lines.length > 0 && ops.some((o) => isBelowEffectOp(lines, o));
}

/** 감시 묶음 키: 같은 발동 조건이라도 '아래 효과 부여' 머리줄 밑 op 는 따로 묶는다 (시점이 다름) */
export const watchGroupSuffix = (raw: string | null | undefined, op: Pick<EditableMicroOp, "condition" | "coeffOrValue" | "triggerType">) =>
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

const t0code = (ops: EditableMicroOp[]) => (ops[0] ? parseWatchTrigger(ops[0])?.code : undefined);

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
        out.push({ ...base, key, lineIdx, group: "survival", trigger: SURVIVAL_LABEL[kind], effects: [], defaultLabel: SURVIVAL_DEFAULT_TIMING[kind] ? OP_TIMING_LABEL[SURVIVAL_DEFAULT_TIMING[kind]!] : "행동 정산 ① (그 행동 끝난 직후, 그때까지 사망 상태)" });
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
      const isInt = g.ops.some((o) => o.queueType === "Interrupt") || t0code(g.ops) === "on_self_cc";
      const below = isBelowEffectGroup(sk.raw_excerpt, g.ops);
      out.push({
        ...base,
        key,
        group: "watch",
        lineIdx: linesOfOps(g.ops),
        trigger: cond || g.trigger,
        effects: g.ops.map((o) => `${String(o.name || "").replace(/^-/, "")}: ${o.coeffOrValue}`),
        defaultLabel: below
          ? "별개 enqueue (아래 효과 부여)"
          : t0code(g.ops) === "on_authority"
            ? `${OP_TIMING_LABEL.after_macro} (권능 후속)`
            : isInt
            ? ["on_revive", "on_immortal", "on_indomitable", "on_self_cc"].includes(t0code(g.ops) ?? "")
              ? "행동 정산 ① 생존 후속 (그 행동 끝난 직후)"
              : "행동 정산 ③ 상태 변화 반응 (그 행동 끝난 직후)"
            : "별개 enqueue (DB Enqueue)",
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
        defaultLabel: "별개 enqueue (DB Enqueue)",
      });
    }
  }
  return out;
}
