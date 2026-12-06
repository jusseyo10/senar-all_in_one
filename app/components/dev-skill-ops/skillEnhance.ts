/**
 * 스킬 강화 줄을 원문 기본 줄에 반영해 보여 주기 (Dev-스킬 ops 원문 칸, 2026-12-06 사용자 요청)
 *
 * '피해량 상승 : 물리 공격력의 72%' · '확률 상승 : 빙결 확률 50%' · '턴 상승 : 피해량 감소 [4턴 지속]' 처럼
 * 값을 바꾸는 강화 줄의 숫자를, 그 강화 줄이 바꾼 op 를 만든 기본 줄의 같은 자리 숫자에 넣는다.
 * 바뀐 숫자는 ENH_OPEN/ENH_CLOSE 로 감싸 SkillText 가 초록으로 칠한다.
 * 화면 표시 전용 (op 수치·엔진은 그대로).
 */
import type { DecodeLine } from "@/lib/simulator/componentOpsDecoder";

export const ENH_OPEN = "\u0001";
export const ENH_CLOSE = "\u0002";

type Num = { v: string; unit: string; start: number; end: number; fullEnd: number; before: string; after: string };

const NUM_RE = /(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(\s*)(%|턴|회|중첩|명|개|초|배)?/g;
const squash = (t: string) => t.replace(/[\s[\]()·,:]/g, "");

function numsOf(text: string): Num[] {
  const out: Num[] = [];
  let m: RegExpExecArray | null;
  NUM_RE.lastIndex = 0;
  while ((m = NUM_RE.exec(text)) !== null) {
    const start = m.index;
    const end = start + m[1].length;
    out.push({
      v: m[1],
      unit: m[3] || "",
      start,
      end,
      fullEnd: start + m[0].length,
      before: squash(text.slice(Math.max(0, start - 14), start)).slice(-7),
      after: squash(text.slice(start + m[0].length, start + m[0].length + 14)).slice(0, 6),
    });
  }
  return out;
}

/** 두 짧은 글에서 겹치는 글자 수 (순서 무관, 대략적인 문맥 점수) */
function overlap(a: string, b: string): number {
  const pool = [...b];
  let n = 0;
  for (const ch of a) {
    const i = pool.indexOf(ch);
    if (i >= 0) {
      n++;
      pool.splice(i, 1);
    }
  }
  return n;
}

/** 강화 줄 '피해량 상승 : …' 에서 값 부분만 */
export function upgradeBody(text: string): string | null {
  const t = text.trim();
  if (/^(효과|회복|피해량)\s*추가/.test(t)) return null; // 새 효과를 더하는 줄 = op 가 따로 생김
  const m = t.match(/^(?:피해량|효과|확률|턴|회복량|횟수|반격\s*피해량|협공\s*피해량)\s*(?:상승|증가)\s*:?\s*(.+)$/);
  return m ? m[1] : t; // 머리 없이 바뀐 줄 전체를 적은 경우 ('위장 [3턴 지속]')
}

const isProb = (n: Num) => n.unit === "%" && (n.before.endsWith("확률") || n.after.startsWith("확률"));

/** 기본 줄 하나에 강화 줄 값들을 넣는다. 바뀐 숫자가 없으면 null */
export function enhanceText(base: string, upgrades: string[]): string | null {
  const bn = numsOf(base);
  const repl = new Map<number, string>(); // base num index → 새 값
  const ins: Array<{ at: number; v: string }> = []; // 원문에 수치가 없는 효과 ('물리 공격력 증가 [상시]') 뒤에 넣을 값
  for (const up of upgrades) {
    const body = upgradeBody(up);
    if (!body) continue;
    for (const u of numsOf(body)) {
      const cands = bn.map((b, i) => ({ b, i })).filter(({ b, i }) => b.unit === u.unit && isProb(b) === isProb(u) && !repl.has(i));
      if (cands.length) {
        const scored = cands.map((c) => ({ ...c, s: overlap(u.before, c.b.before) * 2 + overlap(u.after, c.b.after) }));
        scored.sort((a, b) => b.s - a.s);
        const best = scored[0];
        if (scored.length > 1 && (best.s === 0 || best.s === scored[1].s)) continue; // 어느 숫자인지 모름
        if (best.b.v.replace(/,/g, "") !== u.v.replace(/,/g, "")) repl.set(best.i, u.v);
        continue;
      }
      // 원문 줄에 그 효과 수치가 없음 → 효과 이름 바로 뒤에 강화 값 넣기
      const raw = body.slice(0, u.start);
      const capped = /최대\s*증가\s*수치\s*$/.test(raw); // '속공 비례 공격력 최대 증가 수치 1,320' → 원문 '속공 비례 공격력 증가'
      const name = raw
        .replace(/(\s*증가)?\s*최대\s*증가\s*수치\s*$/, " 증가")
        .replace(/\s*효과\s*$/, "")
        .replace(/[:\s]+$/, "")
        .trim();
      if (name.length < 2) continue;
      const at = base.indexOf(name);
      if (at < 0 || ins.some((x) => x.at === at + name.length)) continue;
      ins.push({ at: at + name.length, v: (capped ? "최대 " : "") + u.v + u.unit });
    }
  }
  if (!repl.size && !ins.length) return null;
  const edits = [
    ...[...repl].map(([i, v]) => ({ start: bn[i].start, end: bn[i].fullEnd, text: ENH_OPEN + v + bn[i].unit + ENH_CLOSE + (bn[i].unit && /\s$/.test(base.slice(bn[i].start, bn[i].fullEnd)) ? " " : "") })),
    ...ins.map((x) => ({ start: x.at, end: x.at, text: " " + ENH_OPEN + x.v + ENH_CLOSE })),
  ].sort((a, b) => a.start - b.start);
  let out = "";
  let last = 0;
  for (const e of edits) {
    if (e.start < last) continue;
    out += base.slice(last, e.start) + e.text;
    last = e.end;
  }
  return out + base.slice(last);
}

/** 원문 줄 번호 → 강화 반영 글 (강화 줄이 바꾼 op 를 만든 기본 줄만) */
export function enhancedLineTexts(lines: DecodeLine[]): Map<number, string> {
  const ups = lines.filter((l) => l.section === "upgrade" && l.mode === "change" && l.opIds.length);
  const out = new Map<number, string>();
  if (!ups.length) return out;
  lines.forEach((l, li) => {
    if (l.section !== "base" || !l.opIds.length) return;
    const mine = ups.filter((u) => u.opIds.some((id) => l.opIds.includes(id))).map((u) => u.text);
    if (!mine.length) return;
    const t = enhanceText(l.text, mine);
    if (t) out.set(li, t);
  });
  return out;
}

/** 이 스킬 원문에 스킬 강화 줄이 있는지 */
export function hasUpgradeLines(componentsJson: string | null | undefined): boolean {
  return /"section"\s*:\s*"upgrade"/.test(String(componentsJson || ""));
}
