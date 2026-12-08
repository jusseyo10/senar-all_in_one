/**
 * 스킬 '부가효과 상세내용' → 효과별 수치 칸 (C 5단계 마무리, 2026-12-06)
 *
 * 엔진은 op 값만 읽는다. 그래서 스킬 상세 글에서 읽던 효과 수치(중첩 1개의 스탯, 모아서 터지는 조건,
 * 지연 버프 후속 효과, 사전 문형 자리표시 값, 링크 감소율 등)를 이 파일이 한 번만 뽑아 op payload.detail 에 둔다
 * (SQL 로 DB 에 저장). 엔진·컴파일러는 EffectDetail 만 받는다. 글 해석은 이 파일 밖에 없다.
 *
 * 수치 우선순위: op 값 > 스킬 상세(EffectDetail) > 효과 사전 기본값.
 */
import { detailParagraph, getEffectEntry, readSlotValues } from "./effectSubOps";

export interface EffectDetail {
  /** 효과 사전 문형 자리표시 값 (percentage_1 …). 사전 문형과 상세 글이 안 맞으면 없음 + slotsMismatch */
  slots?: Record<string, number>;
  /** 상세 글이 있는데 사전 문형과 다르게 쓰임 (사전 기본값 대신 stats 를 씀) */
  slotsMismatch?: true;
  /** 상세 글에서 읽은 스탯 (중첩 1개 수치, 강화·초월 전) */
  stats?: Array<{ stat: string; value: number }>;
  /** '효과 상승 : X N%' (스킬 강화 = enh, N초월 = t): 같은 스탯이 있으면 값을 바꿈 */
  upgrades?: Array<{ enh?: true; t?: number; stat: string; value: number }>;
  /** 모아서 터지는 효과 ('운명의 실을 3개 보유할 시 … 모든 피해 무효화 [피격 2회]') */
  collect?: { need: number; nullify: number; cleanseCc: boolean };
  /** 지연 버프 ('N턴이 지나 버프가 만료되면, X를 획득') */
  delayed?: { nullify: number; mods: Array<{ label: string; stat: string; value: number; turns: number }> };
  /** '한 번의 스킬에 한 개만 획득' */
  onePerSkill?: true;
  /** 링크 감소율 % ('균등하게 분배하여 N%만큼 감소') */
  linkPct?: number;
}

/* ---------------- 상세 글 → 스탯 ---------------- */
export const DETAIL_STATS: Array<[RegExp, string, number]> = [
  [/주는\s*마법\s*피해량이\s*(\d+(?:\.\d+)?)%\s*증가/, "magic_dmg_up_pct", 1],
  [/주는\s*물리\s*피해량이\s*(\d+(?:\.\d+)?)%\s*증가/, "phys_dmg_up_pct", 1],
  [/주는\s*피해량이\s*(\d+(?:\.\d+)?)%\s*증가/, "dmg_up_pct", 1],
  [/받는\s*물리\s*피해(?:량)?가?이?\s*(\d+(?:\.\d+)?)%\s*감소/, "phys_vuln_pct", -1],
  [/받는\s*물리\s*피해(?:량)?가?이?\s*(\d+(?:\.\d+)?)%\s*증가/, "phys_vuln_pct", 1],
  [/받는\s*마법\s*피해(?:량)?가?이?\s*(\d+(?:\.\d+)?)%\s*증가/, "magic_vuln_pct", 1],
  [/받는\s*피해량이\s*(\d+(?:\.\d+)?)%\s*감소/, "dr_pct", 1],
  [/마법\s*공격력이\s*(\d+(?:\.\d+)?)%\s*증가/, "magic_atk_pct", 1],
  [/물리\s*공격력이\s*(\d+(?:\.\d+)?)%\s*증가/, "phys_atk_pct", 1],
  [/치명타\s*확률이\s*(\d+(?:\.\d+)?)%\s*증가/, "crit_rate_pct", 1],
  [/치명타\s*피해가\s*(\d+(?:\.\d+)?)%\s*증가/, "crit_dmg_pct", 1],
  [/(?<![가-힣])방어력이\s*(\d+(?:\.\d+)?)%\s*증가/, "def_pct", 1],
  [/효과\s*저항이\s*(\d+(?:\.\d+)?)%\s*증가/, "effect_resist_pct", 1],
  [/방어력을\s*(\d+(?:\.\d+)?)%\s*무시/, "def_ignore_pct", 1],
  [/약점\s*공격\s*확률이\s*(\d+(?:\.\d+)?)%\s*증가/, "weak_rate_pct", 1],
  // 용이무모 '단, 마법 공격력이 90% 감소합니다' (같은 스탯의 증가가 앞에 없을 때만)
  [/마법\s*공격력이\s*(\d+(?:\.\d+)?)%\s*감소/, "magic_atk_pct", -1],
  [/물리\s*공격력이\s*(\d+(?:\.\d+)?)%\s*감소/, "phys_atk_pct", -1],
  // 내비치는 세계 '자신의 모든 공격에 관통 효과가 적용' (수치 없음 = 1)
  [/모든\s*공격에\s*관통\s*효과가\s*적용/, "always_penetrate", 1],
];
/** '스킬 강화 효과 - 효과 상승 : 물리 피해량 증가 13%' 가 중첩 효과의 1중첩 수치를 올림 (스니퍼 사냥술 11 → 13) */
export const UPGRADE_WORDS: Array<[RegExp, string]> = [
  [/물리\s*피해량\s*증가/, "phys_dmg_up_pct"],
  [/마법\s*피해량\s*증가/, "magic_dmg_up_pct"],
  [/피해량\s*증가/, "dmg_up_pct"],
  [/치명타\s*확률\s*증가/, "crit_rate_pct"],
  [/효과\s*저항\s*증가/, "effect_resist_pct"],
  [/물리\s*공격력\s*증가/, "phys_atk_pct"],
  [/마법\s*공격력\s*증가/, "magic_atk_pct"],
  [/물리\s*취약/, "phys_vuln_pct"],
  [/마법\s*취약/, "magic_vuln_pct"],
];

/** 스탯 이름 → 엔진 칸 (지연 버프 후속 효과용, opWatch STAT_EFFECTS 와 같은 이름) */
type StatOf = (name: string) => { stat: string } | null;

function detailLines(raw: string): string[] {
  const at = raw.search(/(?:부가|추가)\s*효과\s*상세/);
  return at < 0 ? [] : raw.slice(at).split(/\r?\n/);
}

function statsFromLines(raw: string, effect: string): Array<{ stat: string; value: number }> {
  const lines = detailLines(raw);
  const i = lines.findIndex((l) => l.replace(/^-\s*/, "").replace(/\(중첩\)/, "").trim() === effect);
  if (i < 0) return [];
  const body: string[] = [];
  for (let k = i + 1; k < lines.length && !/^-\s*/.test(lines[k]); k++) body.push(lines[k]);
  // '주는 마법 피해량이 8% 치명타 확률이 10% 증가합니다' 처럼 한 문장에 둘 → 앞 수치에도 '증가/감소' 붙임
  const tail = body.join(" ").match(/(증가|감소)합니다/);
  const text = tail ? body.join(" ").replace(/(\d+(?:\.\d+)?)%\s*,?\s+(?!증가|감소)(?=[가-힣])/g, `$1% ${tail[1]}, `) : body.join(" ");
  const out: Array<{ stat: string; value: number }> = [];
  for (const [re, stat, sign] of DETAIL_STATS) {
    const m = text.match(re);
    if (m && !out.some((o) => o.stat === stat)) out.push({ stat, value: sign * Number(m[1] ?? 1) });
  }
  return out;
}

function upgradesOf(raw: string, effect: string): NonNullable<EffectDetail["upgrades"]> {
  const out: NonNullable<EffectDetail["upgrades"]> = [];
  let when: { enh?: true; t?: number } | null = null;
  for (const ln of raw.split(/\r?\n/)) {
    if (/^스킬\s*강화\s*효과/.test(ln)) { when = { enh: true }; continue; }
    const tm = ln.match(/^(\d+)초월\s*효과/);
    if (tm) { when = { t: Number(tm[1]) }; continue; }
    if (/^부가\s*효과\s*상세/.test(ln)) break;
    if (!when) continue;
    const m = ln.match(/효과\s*상승\s*:\s*(.+?)\s*(?:효과\s*)?(\d+(?:\.\d+)?)%/);
    if (!m) continue;
    const br = m[1].match(/\[([^\]]+)\]/);
    if (br && br[1].replace(/\s+/g, "") !== effect.replace(/\s+/g, "")) continue;
    const hit = UPGRADE_WORDS.find(([re]) => re.test(m[1]));
    if (hit) out.push({ ...when, stat: hit[1], value: Number(m[2]) });
  }
  return out;
}

function collectOf(raw: string, effect: string): EffectDetail["collect"] {
  const lines = detailLines(raw);
  const i = lines.findIndex((l) => l.replace(/^-\s*/, "").replace(/\(중첩\)/, "").trim() === effect);
  if (i < 0) return undefined;
  const body = lines.slice(i + 1, i + 4).join(" ");
  const m = body.match(/(\d+)\s*개\s*보유할\s*시/);
  const n = body.match(/무효화\s*\[?피격\s*(\d+)회/);
  if (!m) return undefined;
  return { need: Number(m[1]), nullify: n ? Number(n[1]) : 0, cleanseCc: /행동\s*제어\s*해제/.test(body) };
}

/** 지연 버프 글 ('N턴이 지나 버프가 만료되면, 모든 피해 무효화 [피격 3회]와 물리 공격력 증가 25% 2턴을 획득') → 후속 효과 */
export function parseDelayedBody(body: string, statOf: StatOf): EffectDetail["delayed"] {
  const m = body.match(/\d+턴이\s*지나\s*버프가\s*만료되면\s*,?\s*(.+?)을?를?\s*획득/);
  if (!m) return undefined;
  const nul = m[1].match(/무효화\s*\[?피격\s*(\d+)회/);
  const mods: Array<{ label: string; stat: string; value: number; turns: number }> = [];
  for (const part of m[1].split(/와|과|,/)) {
    const sm = part.match(/([가-힣 ]+?)\s*(\d+(?:\.\d+)?)%\s*(\d+)턴/);
    const st = sm && statOf(sm[1].trim());
    if (sm && st) mods.push({ label: sm[1].trim(), stat: st.stat, value: Number(sm[2]), turns: Number(sm[3]) });
  }
  return { nullify: nul ? Number(nul[1]) : 0, mods };
}

function delayedOf(raw: string, effect: string, statOf: StatOf): EffectDetail["delayed"] {
  const lines = detailLines(raw);
  const i = lines.findIndex((l) => l.replace(/^-\s*/, "").trim() === effect);
  if (i < 0) return undefined;
  const nextHead = lines.findIndex((l, k) => k > i && /^-\s*\S/.test(l.trim()));
  const body = lines.slice(i + 1, nextHead > i ? nextHead : undefined).join(" ");
  return parseDelayedBody(body, statOf);
}

/** 스킬 원문 → 효과별 상세 칸. 상세 단락이 있는 효과만 */
export function extractEffectDetails(raw: string | null | undefined, statOf: StatOf): Record<string, EffectDetail> {
  const txt = String(raw || "");
  const out: Record<string, EffectDetail> = {};
  const names = detailLines(txt)
    .map((l) => l.trim())
    .filter((l) => /^-\s*\S/.test(l))
    .map((l) => l.replace(/^-\s*/, "").replace(/\(중첩\)/, "").trim())
    .filter((n, i, a) => n && a.indexOf(n) === i);
  for (const name of names) {
    const d: EffectDetail = {};
    const para = detailParagraph(txt, name);
    const e = getEffectEntry(name);
    if (e && para) {
      const slots = readSlotValues(e.template, para);
      if (slots) d.slots = slots;
      else if (/\{\{\s*[a-z_]+\d*\s*\}\}/.test(e.template)) d.slotsMismatch = true;
    }
    const stats = statsFromLines(txt, name);
    if (stats.length) d.stats = stats;
    const ups = upgradesOf(txt, name);
    if (ups.length) d.upgrades = ups;
    const col = collectOf(txt, name);
    if (col) d.collect = col;
    const del = delayedOf(txt, name, statOf);
    if (del) d.delayed = del;
    if (para && /한\s*번의\s*스킬에\s*한\s*개만/.test(para)) d.onePerSkill = true;
    if (name === "링크") {
      const lv = txt.match(/링크[^\n]*\n[^\n]*?(\d+(?:\.\d+)?)%만큼\s*감소/);
      if (lv) d.linkPct = Number(lv[1]);
    }
    if (Object.keys(d).length) out[name] = d;
  }
  return out;
}

/** 스킬 op 들의 payload.detail(효과 이름 → 상세 칸)을 모음 */
export function effectDetailsOfOps(ops: Array<{ payload?: unknown }> | undefined | null): Record<string, EffectDetail> {
  const out: Record<string, EffectDetail> = {};
  for (const o of ops ?? []) {
    const d = (o.payload as { detail?: Record<string, EffectDetail> } | undefined)?.detail;
    if (d && typeof d === "object") for (const [k, v] of Object.entries(d)) if (!out[k]) out[k] = v;
  }
  return out;
}

/** 효과 이름으로 상세 찾기 (띄어쓰기 무시) */
export function detailFor(details: Record<string, EffectDetail> | undefined | null, effect: string): EffectDetail | undefined {
  if (!details) return undefined;
  if (details[effect]) return details[effect];
  const k = effect.replace(/\s+/g, "");
  for (const [n, d] of Object.entries(details)) if (n.replace(/\s+/g, "") === k) return d;
  return undefined;
}
