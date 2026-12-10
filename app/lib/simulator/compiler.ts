import {
  ARMOR_MAIN_OPTIONS,
  calculateHeroStats,
  createDefaultExclusiveOptions,
  EMPTY_SUB_OPTIONS,
  EXCLUSIVE_EQUIP_OPTION_SPECS,
  GEAR_MAX_FIXED,
  GEAR_SUB_OPTION_SPECS,
  maxPotentialLevel,
  PotentialsData,
  SubOptionTotals,
  TranscendenceEntry,
  WEAPON_MAIN_OPTIONS,
} from "../growth";
import { formationCounts } from "../guideCatalog";
import { FORMATION_TABLE } from "./types";
import { assignDefaultMacroGroups, fillMissingMacroGroups, hydrateMicroOpV2, v2TargetToSelectorKind } from "./microOpsV2";
import { dictMechanicParams, registerEffectDictionary } from "./effectSubOps";
import { detailFor, effectDetailsOfOps } from "./effectDetail";
import { SELF_TRIGGER_CODE, WATCH_LABEL, WATCH_TRIGGERS, customEffectStats, parseWatchTrigger, watchSkipReason } from "./opWatch";
import { parseTargetStatusReq } from "./targetStatus";
import { conditionTail, COUNT_TIMING_TRIGGERS, SURVIVAL_KINDS, opTimingKeyOf, countTimingKey, fixedWatchTiming, isBelowEffectGroup, normalizeOpTiming, watchGroupSuffix, survivalTimingKey, watchTimingKey } from "./opTiming";
import type { OpTiming, SurvivalKind } from "./opTiming";

/** 포털에서 고른 생존 후속·횟수 발동 시점을 유닛 스펙에 붙인다 (없으면 엔진 기본) */
function readUnitTimings(
  heroId: string,
  form: string,
  passiveSkill: CompiledSkillSpec | null | undefined,
  opTiming: Record<string, string>
): { survivalTiming?: Partial<Record<SurvivalKind, OpTiming>>; countTiming?: Record<string, OpTiming> } {
  const survivalTiming: Partial<Record<SurvivalKind, OpTiming>> = {};
  for (const k of SURVIVAL_KINDS) {
    const v = normalizeOpTiming(opTiming[survivalTimingKey(heroId, form, k)]);
    if (v) survivalTiming[k] = v;
  }
  const countTiming: Record<string, OpTiming> = {};
  for (const op of passiveSkill?.microOps ?? []) {
    if (!COUNT_TIMING_TRIGGERS.includes(String(op.triggerType))) continue;
    const key = countTimingKey(passiveSkill!.skillId, op);
    const v = normalizeOpTiming(opTiming[key]);
    if (v) countTiming[key] = v;
  }
  return {
    ...(Object.keys(survivalTiming).length ? { survivalTiming } : {}),
    ...(Object.keys(countTiming).length ? { countTiming } : {}),
  };
}
import type {
  CastPrecondition,
  CompiledModifierTemplate,
  CompiledSkillSpec,
  CompiledSurvivalSpec,
  CompiledTeamSpec,
  CompiledUnitSpec,
  SimAttackType,
  SimCatalog,
  SimFormationKey,
  SimHeroData,
  SimHeroSkillData,
  TargetSelectorKind,
  TeamSetup,
} from "./simTypes";

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function parseFormationKey(label: string): SimFormationKey {
  if (label.includes("보호")) return "protection";
  if (label.includes("기본")) return "basic";
  if (label.includes("공격")) return "attack";
  return "balance";
}

/** 지금 컴파일 중인 영웅의 6성 스킬 강화 적용 여부 (compileTeamSetup 이 영웅마다 정함) */
let compilingSkillEnhanced = true;

function getEffectiveSkillLines(
  rawExcerpt: string,
  transcendence: number,
  includeResetMarkers = false
): string[] {
  if (!rawExcerpt) return [];
  const allLines = rawExcerpt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: string[] = [];
  let skipUntilNextSection = false;

  for (const ln0 of allLines) {
    // '[스킬 강화 효과]'·'[6초월 효과]' 처럼 대괄호로 싼 머리줄도 같은 단락 (쥬다스 6성 원문)
    const ln = /^\[(?:스킬 강화 효과|\d+초월 효과)\]$/.test(ln0) ? ln0.slice(1, -1) : ln0;
    if (ln.startsWith("부가효과 상세내용")) {
      break;
    }
    const trMatch = ln.match(/^(\d+)초월 효과/);
    if (trMatch) {
      const req = Number(trMatch[1]);
      skipUntilNextSection = transcendence < req;
      if (!skipUntilNextSection && includeResetMarkers) out.push("__RESET_SELF__");
      continue;
    }
    if (ln.startsWith("스킬 강화 효과")) {
      // 6성 스킬 강화를 끈 영웅은 이 단락을 건너뜀 (선란 우위 2턴 등 강화 전 값)
      skipUntilNextSection = !compilingSkillEnhanced;
      if (skipUntilNextSection) continue;
      if (includeResetMarkers) out.push("__RESET_SELF__");
      continue;
    }
    if (!skipUntilNextSection) {
      out.push(ln);
    }
  }
  return out;
}

/** 초월 '쿨타임 감소 : 스킬 쿨타임 55초' = 그 단계부터 스킬 쿨타임이 55초 (비담·파스칼·리·스니퍼·이주희·카론·카린) */
function transcendedCooldownSec(raw: string, base: number, transcendence: number): number {
  let lvl = -1;
  let cd = base;
  for (const ln of (raw || "").split(/\r?\n/).map((l) => l.trim())) {
    if (/^부가효과\s*상세/.test(ln)) break;
    const tm = ln.match(/^(\d+)초월\s*효과/);
    if (tm) { lvl = Number(tm[1]); continue; }
    if (/^스킬\s*강화\s*효과/.test(ln)) { lvl = compilingSkillEnhanced ? 0 : 99; continue; }
    if (lvl < 0 || lvl > transcendence) continue;
    const m = ln.match(/^-?\s*쿨타임\s*감소\s*[:：]\s*(?:스킬\s*)?쿨타임\s*(\d+)\s*초/);
    if (m) cd = Number(m[1]);
  }
  return cd;
}

function extractGlossaryValues(rawExcerpt: string): Map<string, number> {
  const map = new Map<string, number>();
  if (!rawExcerpt) return map;
  const idx = rawExcerpt.indexOf("부가효과 상세내용");
  if (idx < 0) return map;
  const tail = rawExcerpt.slice(idx);
  let curName = "";
  for (const rawLine of tail.split(/\r?\n/)) {
    const ln = rawLine.trim();
    if (!ln) continue;
    if (ln.startsWith("- ")) {
      curName = ln.slice(2).trim();
    } else if (curName) {
      const pm = ln.match(/(\d+(?:\.\d+)?)%/);
      if (pm && !map.has(curName)) {
        map.set(curName, Number(pm[1]));
      }
    }
  }
  return map;
}

function resolveSkillRawText(sk: SimHeroSkillData): string {
  if (sk.raw_excerpt && sk.raw_excerpt.trim().length > 0) {
    return sk.raw_excerpt;
  }
  const comps = safeJson<
    Array<{
      section?: string;
      section_level?: number | null;
      target_selector_text?: string | null;
      source_text?: string | null;
    }>
  >(sk.components_json, []);
  if (!Array.isArray(comps) || comps.length === 0) return "";
  const out: string[] = [sk.name || ""];
  let curSecKey = "base";
  let curTarget = "";
  for (const c of comps) {
    const sec = c.section || "base";
    const secKey = sec === "transcendence" ? `tr_${c.section_level ?? 2}` : sec;
    if (secKey !== curSecKey) {
      curSecKey = secKey;
      curTarget = "";
      if (sec === "upgrade") out.push("스킬 강화 효과");
      else if (sec === "transcendence") out.push(`${c.section_level ?? 2}초월 효과`);
    }
    const tgt = (c.target_selector_text || "").trim();
    if (tgt && tgt !== curTarget) {
      curTarget = tgt;
      out.push(tgt);
    }
    const txt = (c.source_text || "").trim();
    if (txt) {
      out.push(txt.startsWith("-") ? txt : `- ${txt}`);
    }
  }
  return out.join("\n");
}

/** 행동 제어 효과 이름 → 엔진 칸 (원문 해석·op 효과 만들기 공용) */
const CC_PAIRS: Array<[RegExp, string, string]> = [
  [/기절/, "stun", "기절"],
  [/감전/, "shock", "감전"],
  [/빙극/, "glacial_freeze", "빙극"],
  [/빙결/, "freeze", "빙결"],
  [/깊은\s*수면/, "deep_sleep", "깊은 수면"],
  [/수면/, "sleep", "수면"],
  [/공포/, "fear", "공포"],
  [/마비/, "paralysis", "마비"],
  [/석화/, "petrify", "석화"],
  [/침묵/, "silence", "침묵"],
  [/실명/, "blind", "실명"],
  [/오라/, "aura", "오라"],
];

/** 지속 피해 효과 이름 → 엔진 칸, 기본 계수 */
const DOT_PAIRS: Array<[RegExp, string, string, number]> = [
  [/홍염/, "flame", "홍염", 1.2],
  // 용염 (제이브 6초월): 화상으로 간주, 계수만 120%
  [/용염/, "burn", "용염", 1.2],
  [/화상/, "burn", "화상", 0.8],
  [/극독/, "poison", "극독", 0.3],
  [/출혈/, "bleed", "출혈", 0.55],
  [/즉사/, "instant_death", "즉사", 0.2],
];

/** 능력치 버프·디버프 이름 → 엔진 칸, 기본값(음수 = 감소) */
const STAT_BUFF_PAIRS: Array<[string, string, number]> = [
  ["협공 확률 증가", "coop_rate_pct", 15],
  ["모든 공격력 증가", "all_atk_pct", 20],
  ["물리 공격력 증가", "phys_atk_pct", 25],
  ["마법 공격력 증가", "magic_atk_pct", 25],
  ["방어력 증가", "def_pct", 22],
  ["보스 대상 피해량 증가", "boss_dmg_up_pct", 33],
  ["피해량 증가", "dmg_up_pct", 20],
  ["치명타 확률 증가", "crit_rate_pct", 20],
  ["치명타 피해 증가", "crit_dmg_pct", 35],
  ["약점 공격 확률 증가", "weak_rate_pct", 25],
  ["막기 확률 증가", "block_rate_pct", 20],
  ["효과 적중 증가", "effect_hit_pct", 25],
  ["효과 저항 증가", "effect_resist_pct", 25],
  ["받는 피해 감소", "dr_pct", 18],
  // 마법 감쇄 N턴 (헬레니아 2스 아군 3명, 2026-12-06): 받는 마법 피해 감소 = 버프
  ["마법 감쇄", "magic_vuln_pct", -24],
  ["피해량 감소", "dmg_up_pct", -17],
  ["모든 공격력 감소", "all_atk_pct", -22],
  ["물리 공격력 감소", "phys_atk_pct", -25],
  ["마법 공격력 감소", "magic_atk_pct", -25],
  ["방어력 감소", "def_pct", -29],
  ["막기 확률 감소", "block_rate_pct", -27],
  ["치명타 확률 감소", "crit_rate_pct", -25],
  ["약점 공격 확률 감소", "weak_rate_pct", -25],
  ["효과 저항 감소", "effect_resist_pct", -30],
  ["물리 취약", "phys_vuln_pct", 20],
  ["마법 취약", "magic_vuln_pct", 20],
  ["받는 회복량 감소", "heal_down_pct", -40],
  ["받는 보호막 감소", "shield_down_pct", -52],
  ["받는 회복량 증가", "incoming_heal_pct", 30],
  ["반격 확률 증가", "counter_rate_pct", 34],
];

function parseDamageAndEffectsFromText(
  hero: SimHeroData,
  sk: SimHeroSkillData,
  transcendence: number,
  attackType: SimAttackType
): CompiledSkillSpec {
  const raw = resolveSkillRawText(sk);
  // 첫 줄 스킬 이름은 효과 줄이 아님 (파이 '홍염의 대지' 이름에서 홍염이 한 번 더 걸리던 것). 줄 번호는 유지
  const activeLines = getEffectiveSkillLines(raw, transcendence).map((l, i) => (i === 0 && l === sk.name.trim() ? "" : l));
  const glossaryMap = extractGlossaryValues(raw);

  // Extract glossary tail text separately so upgrades in raw text override base glossary values
  const activeText = activeLines.join("\n");

  const slotKey: CompiledSkillSpec["slot"] =
    sk.slot === "basic" || sk.kind.includes("기본")
      ? "basic"
      : sk.slot === "awakening" || sk.kind.includes("각성")
      ? "awakening"
      : sk.slot === "passive" || sk.kind.includes("패시브")
      ? "passive"
      : sk.slot === "skill2" || sk.slot.endsWith("2")
      ? "skill2"
      : "skill1";

  // Target selector helper
  const parseTargetHeaderLine = (
    ln: string
  ): { kind: TargetSelectorKind; count: number; side: "self" | "ally" | "enemy" } | null => {
    if (/^모든\s*적군|^적군\s*전체/.test(ln)) {
      return { kind: "all_enemies", count: 5, side: "enemy" };
    }
    if (/^단일\s*적군|^적군\s*1명/.test(ln)) {
      let kind: TargetSelectorKind = "single_enemy";
      if (/강자\s*주시|전뢰의\s*표식/.test(ln)) kind = "single_enemy_marked";
      else if (ln.includes("후열")) kind = "single_enemy_back_priority";
      else if (ln.includes("전열")) kind = "single_enemy_front_priority";
      else if (ln.includes("공격력") && ln.includes("높")) kind = "single_enemy_highest_atk";
      else if (ln.includes("방어력") && ln.includes("높")) kind = "single_enemy_highest_def";
      else if (ln.includes("최대") && ln.includes("생명력") && ln.includes("높"))
        kind = "single_enemy_highest_max_hp";
      else if (ln.includes("생명력") && ln.includes("낮")) kind = "single_enemy_lowest_hp";
      return { kind, count: 1, side: "enemy" };
    }
    const em = ln.match(/^적군\s*(\d+)명(.*)$/);
    if (em) {
      const cnt = Number(em[1]);
      const extra = em[2] || "";
      const kind: TargetSelectorKind = extra.includes("후열")
        ? "enemies_n_back_priority"
        : extra.includes("전열")
        ? "enemies_n_front_priority"
        : extra.includes("버프")
        ? "enemies_n_most_buffs"
        : extra.includes("방어력") && extra.includes("높")
        ? cnt <= 1
          ? "single_enemy_highest_def"
          : "enemies_n_highest_def"
        : "enemies_n";
      return { kind, count: cnt, side: "enemy" };
    }
    if (/^최대\s*생명력이\s*가장\s*높은\s*적군/.test(ln)) {
      const dm = ln.match(/(\d+)명/);
      return { kind: "single_enemy_highest_max_hp", count: dm ? Number(dm[1]) : 1, side: "enemy" };
    }
    if (/^방어력이\s*가장\s*높은\s*적군/.test(ln)) {
      const dm = ln.match(/(\d+)명/);
      const cnt = dm ? Number(dm[1]) : 1;
      return {
        kind: cnt >= 2 ? "enemies_n_highest_def" : "single_enemy_highest_def",
        count: cnt,
        side: "enemy",
      };
    }
    if (/^공격력이\s*가장\s*높은\s*적군/.test(ln)) {
      return { kind: "single_enemy_highest_atk", count: 1, side: "enemy" };
    }
    if (/^적군\s*전열/.test(ln)) {
      return { kind: "enemies_front_row", count: 5, side: "enemy" };
    }
    if (/^적군\s*후열/.test(ln)) {
      return { kind: "enemies_back_row", count: 5, side: "enemy" };
    }
    if (/^모든\s*아군|^아군\s*전체|^아군\s*\(/.test(ln)) {
      return { kind: "all_allies", count: 5, side: "ally" };
    }
    if (/^(?:공격력이|방어력이|(?:현재\s*|최대\s*)?생명력이)\s*가장\s*(?:높은|낮은)\s*아군(?:\s*\d+명)?/.test(ln)) {
      const am = ln.match(/(\d+)명/);
      const cnt = am ? Number(am[1]) : 1;
      return { kind: ln.includes("낮은") ? "ally_lowest_hp" : "all_allies", count: cnt, side: "ally" };
    }
    if (/^아군\s*(\d+)명/.test(ln)) {
      const am = ln.match(/(\d+)명/);
      const cnt = am ? Number(am[1]) : 1;
      return { kind: cnt === 1 ? "ally_lowest_hp" : "all_allies", count: cnt, side: "ally" };
    }
    if (/^사망한.*아군/.test(ln)) {
      const dm = ln.match(/(\d+)명/);
      return { kind: "dead_allies", count: dm ? Number(dm[1]) : 1, side: "ally" };
    }
    if (/^단일\s*아군|^아군\s*1명/.test(ln)) {
      return { kind: "ally_lowest_hp", count: 1, side: "ally" };
    }
    if (/^자신$/.test(ln)) {
      return { kind: "self", count: 1, side: "self" };
    }
    return null;
  };

  let firstHeader: { kind: TargetSelectorKind; count: number } | null = null;
  let damageHeader: { kind: TargetSelectorKind; count: number } | null = null;
  let scanHeader: { kind: TargetSelectorKind; count: number } | null = null;
  const lineStatusReq = new Map<number, { name: string; minStacks?: number }>();
  for (let li = 0; li < activeLines.length; li++) {
    let ln = activeLines[li];
    const hdr = parseTargetHeaderLine(ln);
    if (hdr) {
      scanHeader = { kind: hdr.kind, count: hdr.count };
      if (!firstHeader) firstHeader = scanHeader;
      continue;
    }
    const targetOverrideLine = ln.match(/대상\s*수\s*변경\s*:\s*(.+)/);
    if (targetOverrideLine) {
      const ovText = targetOverrideLine[1].trim();
      const tailM = ovText.match(/(?:효과\s*)?대상\s+(.+)$/);
      const tgtText = tailM ? tailM[1].trim() : ovText;
      const upd = parseTargetHeaderLine(tgtText);
      if (upd && !tailM) {
        if (firstHeader) firstHeader = { kind: upd.kind, count: upd.count };
        if (damageHeader) damageHeader = { kind: upd.kind, count: upd.count };
        if (scanHeader) scanHeader = { kind: upd.kind, count: upd.count };
      }
      continue;
    }
    if (
      scanHeader &&
      /공격력의\s*\d+(?:\.\d+)?%.*피해|방어력의\s*\d+(?:\.\d+)?%.*피해|최대\s*생명력의\s*\d+(?:\.\d+)?%.*피해|\d+회\s*(?:관통\s*|방어\s*무시\s*)?피해/.test(
        ln
      ) &&
      !/추가\s*피해/.test(ln)
    ) {
      damageHeader = scanHeader;
    }
  }
  let targetKind: TargetSelectorKind = (damageHeader ?? firstHeader)?.kind ?? "single_enemy";
  let targetCount = (damageHeader ?? firstHeader)?.count ?? 1;

  // Extract latest damage multiplier line (prefer "피해량 상승" or transcendence override over base)
  let atkCoeff = 0;
  let defCoeff = 0;
  let casterMaxHpCoeff = 0;
  let targetMaxHpCoeff = 0;
  let targetMaxHpAtkCap = 1.0;
  let fixedDamagePerHit = 0;
  let hits = 1;
  let ignoreDefensePct = 0;
  let hpRatioDmgUpMaxPct: number | undefined;
  const isPenetrate = /관통/.test(activeText);
  const isExecution = /즉시\s*처형/.test(activeText);
  let executionSpec: CompiledSkillSpec["executionSpec"];
  let execHpPct: number | undefined;
  let execExpandRow = false;
  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    const exM = ln.match(/생명력\s*(\d+)%\s*이하의\s*적을\s*즉시\s*처형/);
    if (exM) execHpPct = Number(exM[1]);
    const exUp = ln.match(/처형\s*조건\s*생명력\s*(\d+)%/);
    if (exUp) execHpPct = Number(exUp[1]);
    if (/처형\s*대상\s*동일\s*열\s*전체로\s*확장/.test(ln)) execExpandRow = true;
  }
  if (isExecution || execHpPct !== undefined) {
    const capM = raw.match(/현재\s*생명력이\s*시전자\s*공격력의\s*(\d+)%를\s*초과/);
    executionSpec = {
      hpPct: execHpPct ?? 24,
      atkCapPct: capM ? Number(capM[1]) : 120,
      expandToTargetRow: execExpandRow || undefined,
    };
  }
  let chainOnKill: CompiledSkillSpec["chainOnKill"];
  let resetCdOnKill = false;
  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    const chM = ln.match(
      /해당\s*스킬(?:의\s*(?:직접|적접)\s*피해)?로\s*적군\s*처치\s*시\s*(\d+)%\s*위력으로(?:\s*\[([^\]]+)\])?\s*(?:최대\s*(\d+)회\s*)?연속\s*발동/
    );
    if (chM) {
      chainOnKill = {
        powerScale: Number(chM[1]) / 100,
        targetSkillName: chM[2] ? chM[2].trim() : undefined,
        maxChains: chM[3] ? Number(chM[3]) : 1,
      };
    }
    if (/(?:적군\s*(?:사망|처치)|처치)\s*시.*쿨타임\s*초기화/.test(ln)) {
      resetCdOnKill = true;
    }
  }
  const isGuaranteedCrit = /치명타\s*확률\s*100%\s*추가/.test(activeText);
  const isGuaranteedWeak = /약점\s*공격\s*확률\s*100%\s*추가/.test(activeText);

  const isDamageLine = (ln: string) =>
    (/공격력의\s*\d+(?:\.\d+)?%.*피해|방어력의\s*\d+(?:\.\d+)?%.*피해|최대\s*생명력의\s*\d+(?:\.\d+)?%.*피해|\d[\d,]*만큼\s*\d+회\s*(?:관통\s*)?고정\s*피해|\d+회\s*(?:관통\s*|방어\s*무시\s*)?피해|피해량\s*상승/.test(
      ln
    ) &&
      !(
        /추가\s*(?:관통\s*|방어\s*무시\s*)?피해|피해량\s*(?:상승|증가)/.test(ln) &&
        /경우|상태일|중첩|스택|마다|당/.test(ln)
      ));

  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    if (!isDamageLine(ln)) {
      continue;
    }
    const fixedM = ln.match(/(\d[\d,]*)만큼\s*(\d+)회\s*(?:관통\s*)?고정\s*피해/);
    if (fixedM) {
      fixedDamagePerHit = Number(fixedM[1].replace(/,/g, ""));
      hits = Number(fixedM[2]);
      continue;
    }
    const hm = ln.match(/(\d+)회\s*(?:관통\s*|방어\s*무시\s*)?피해/);
    if (hm) hits = Number(hm[1]);

    const hpScaleM = ln.match(/현재\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/);
    if (hpScaleM) hpRatioDmgUpMaxPct = Number(hpScaleM[1]);

    const pmAtk = ln.match(/(?:물리|마법|모든)?\s*공격력의\s*(\d+(?:\.\d+)?)%/);
    if (pmAtk) atkCoeff = Number(pmAtk[1]) / 100;

    const pmDef = ln.match(/(?:대상\s*)?방어력의\s*(\d+(?:\.\d+)?)%/);
    if (pmDef) defCoeff = Number(pmDef[1]) / 100;

    const pmCastHp = ln.match(/시전자\s*최대\s*생명력의\s*(\d+(?:\.\d+)?)%/);
    if (pmCastHp) casterMaxHpCoeff = Number(pmCastHp[1]) / 100;

    const pmTgtHp = ln.match(/대상\s*최대\s*생명력의\s*(\d+(?:\.\d+)?)%/);
    if (pmTgtHp) targetMaxHpCoeff = Number(pmTgtHp[1]) / 100;

    if (/방어\s*무시/.test(ln)) {
      const defIgMatch = raw.match(/대상의\s*방어력을\s*(\d+)%\s*무시/);
      ignoreDefensePct = defIgMatch ? Number(defIgMatch[1]) : 100;
    }
  }

  // Fallback for missing attack ratio on basic attacks
  if (slotKey === "basic" && atkCoeff === 0 && defCoeff === 0 && casterMaxHpCoeff === 0) {
    atkCoeff = 1.0;
  }
  // If raw text gives per-hit multiplier ("61%만큼 3회 피해"), total coeff = perHit * hits
  // Note: Seven Knights Rebirth skill text says "X%만큼 N회 피해" meaning EACH hit deals X%!
  // Wait: verify against Match 1/2/3 in verify-replays.mjs!
  // Let's check: 동영 심연의 손길 155% -> 1 hit 155%; 윤건 신속연사 3타 -> X% per hit!
  // Yes! "A%만큼 N회 피해" means A% PER HIT for N hits!

  // Immediate heal check (exclude 지속 회복)
  let isImmediateHeal = false;
  let healBasis: CompiledSkillSpec["healBasis"] = "caster_atk";
  let healCoeff = 0;
  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    if (/지속\s*회복/.test(ln) || /회복량\s*(?:감소|증가)/.test(ln)) continue;
    // '피해량의 N% 만큼 생명력 회복' 은 준 피해 비례 회복 (damageHealAllies) — 공격력 계수가 아님
    if (/피해량의\s*\d+(?:\.\d+)?%\s*만큼\s*생명력\s*회복/.test(ln)) continue;
    if (/생명력\s*회복|생명력을\s*회복|체력을\s*회복|회복량\s*상승/.test(ln)) {
      isImmediateHeal = true;
      const mMax = ln.match(/최대\s*생명력의\s*(\d+(?:\.\d+)?)%/);
      const mDef = ln.match(/방어력의\s*(\d+(?:\.\d+)?)%/);
      const mAtk = ln.match(/(?:물리|마법|시전자)?\s*공격력의\s*(\d+(?:\.\d+)?)%/);
      if (mMax) {
        healBasis = "caster_max_hp";
        healCoeff = Number(mMax[1]) / 100;
      } else if (mDef) {
        healBasis = "caster_def";
        healCoeff = Number(mDef[1]) / 100;
      } else if (mAtk) {
        healBasis = "caster_atk";
        healCoeff = Number(mAtk[1]) / 100;
      } else {
        const mDmgHeal = ln.match(/피해량의\s*(\d+(?:\.\d+)?)%/);
        if (mDmgHeal) {
          healBasis = "caster_atk";
          healCoeff = Number(mDmgHeal[1]) / 100;
        }
      }
    }
  }

  // Shield check
  let shieldBasis: CompiledSkillSpec["shieldBasis"];
  let shieldCoeff = 0;
  let shieldTurns = 2;
  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    if (!/보호막/.test(ln)) continue;
    const mMax = ln.match(/최대\s*생명력의\s*(\d+(?:\.\d+)?)%/);
    const mDef = ln.match(/방어력의\s*(\d+(?:\.\d+)?)%/);
    const mAtk = ln.match(/(?:물리|마법|시전자)?\s*공격력의\s*(\d+(?:\.\d+)?)%/);
    const tm = ln.match(/(\d+)턴/);
    if (tm) shieldTurns = Number(tm[1]);
    if (mMax) {
      shieldBasis = "caster_max_hp";
      shieldCoeff = Number(mMax[1]) / 100;
    } else if (mDef) {
      shieldBasis = "caster_def";
      shieldCoeff = Number(mDef[1]) / 100;
    } else if (mAtk) {
      shieldBasis = "caster_atk";
      shieldCoeff = Number(mAtk[1]) / 100;
    }
  }

  // Revive check (primary active revive like 로지 성령의 기도, 유이 전장의 선율, 카린 소생, 클레미스 구원의 힘)
  let reviveHpRatio: number | undefined;
  let reviveMaxCount = 1;
  let reviveWithAuthority = false;
  let reviveWithImmortalityTurns = 0;
  let reviveOnKill: CompiledSkillSpec["reviveOnKill"];
  const isActiveRevive =
    slotKey !== "passive" && /사망\s*한\s*(?:대상|단일\s*아군|아군)/.test(activeText) && !/처치\s*시/.test(activeText);
  if (isActiveRevive) {
    const rm = activeText.match(/생명력\s*(\d+(?:\.\d+)?)%로?\s*부활/);
    const rmUp = activeText.match(/부활\s*시\s*생명력\s*(\d+(?:\.\d+)?)%/);
    reviveHpRatio = rmUp ? Number(rmUp[1]) / 100 : rm ? Number(rm[1]) / 100 : 0.55;
    const cm = activeText.match(/아군\s*(\d+)명/);
    if (cm) reviveMaxCount = Number(cm[1]);
    if (/권능/.test(activeText)) reviveWithAuthority = true;
    const im = activeText.match(/불사.*?(\d+)턴/);
    if (im) reviveWithImmortalityTurns = Number(im[1]);
  } else if (slotKey !== "passive" && /처치\s*시[\s\S]*부활/.test(activeText)) {
    const rm = activeText.match(/생명력\s*(\d+(?:\.\d+)?)%로?\s*부활/);
    const cm = activeText.match(/사망한\s*아군\s*(\d+)명/);
    const im = activeText.match(/불사\s*상태로\s*부활\s*\[?(\d+)턴/);
    const nm = activeText.match(/부활\s*시\s*모든\s*피해\s*무효화\s*\[?피격\s*(\d+)회/);
    const roleM = activeText.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상\s*(?:편성\s*시|있을\s*(?:시|경우))/);
    reviveOnKill = {
      hpRatio: rm ? Number(rm[1]) / 100 : im ? 0.01 : 0.4,
      count: cm ? Number(cm[1]) : 1,
      immortalityTurns: im ? Number(im[1]) : undefined,
      nullifyHits: nm ? Number(nm[1]) : undefined,
      requireAllyRoleAtStart: roleM ? { role: roleM[1], minCount: Number(roleM[2]) } : undefined,
    };
  }

  // Dispel counts / turn reductions / cooldown shifts
  let dispelEnemyBuffCount = 0;
  let dispelAllyDebuffCount = 0;
  let reduceEnemyBuffTurns = 0;
  let extendEnemyDebuffTurns = 0;
  let reduceAllyCdSec = 0;
  let increaseEnemyCdSec = 0;
  let increaseEnemyCdReq: CompiledSkillSpec["increaseEnemyCdReq"];
  let firstDamageLineIdx = -1;
  let firstEnemyDispelLineIdx = -1;
  const opLineIndexMap: Record<string, number> = {};
  const markOpLine = (key: string, idx: number) => {
    if (opLineIndexMap[key] === undefined) opLineIndexMap[key] = idx;
  };
  for (let li = 0; li < activeLines.length; li++) {
    const ln = activeLines[li];
    if (isDamageLine(ln)) {
      if (firstDamageLineIdx === -1) firstDamageLineIdx = li;
      markOpLine("damage", li);
    }
    if (/사망한.*아군.*부활|생명력.*부활/.test(ln) && !/처치\s*시/.test(ln)) markOpLine("revive", li);
    if (/생명력\s*회복/.test(ln)) markOpLine("heal", li);
    if (/보호막/.test(ln) && !/보호막\s*(?:해제|감소)/.test(ln)) markOpLine("shield", li);
    if (/생명력\s*전환/.test(ln)) markOpLine("hp_conversion", li);
    if (/처형/.test(ln)) markOpLine("exec", li);

    // '디버프 해제 2개' 안의 '버프 해제 2개' 는 적 버프 해제 아님 (하연 봉월문)
    const bm = ln.match(/(?<!디)버프\s*해제\s*(\d+)개/);
    if (bm) {
      dispelEnemyBuffCount = Math.max(dispelEnemyBuffCount, Number(bm[1]));
      if (firstEnemyDispelLineIdx === -1) firstEnemyDispelLineIdx = li;
      markOpLine("buff_dispel", li);
    }
    if (/모든\s*버프\s*해제/.test(ln)) {
      dispelEnemyBuffCount = 99;
      if (firstEnemyDispelLineIdx === -1) firstEnemyDispelLineIdx = li;
      markOpLine("buff_dispel", li);
    }
    if (/보호막\s*해제/.test(ln)) {
      if (firstEnemyDispelLineIdx === -1) firstEnemyDispelLineIdx = li;
      markOpLine("buff_dispel", li);
    }

    const dm = ln.match(/디버프\s*해제\s*(\d+)개/);
    if (dm) {
      dispelAllyDebuffCount = Math.max(dispelAllyDebuffCount, Number(dm[1]));
      markOpLine("debuff_dispel", li);
    }
    if (/모든\s*디버프\s*해제/.test(ln)) {
      dispelAllyDebuffCount = 99;
      markOpLine("debuff_dispel", li);
    }

    const rbm = ln.match(/턴제\s*버프\s*감소\s*(\d+)턴/);
    if (rbm) {
      reduceEnemyBuffTurns = Math.max(reduceEnemyBuffTurns, Number(rbm[1]));
      if (firstEnemyDispelLineIdx === -1) firstEnemyDispelLineIdx = li;
      markOpLine("turn_reduce", li);
    }

    const debExtM = ln.match(/턴제\s*디버프\s*증가\s*(\d+)턴/);
    if (debExtM) {
      extendEnemyDebuffTurns = Math.max(extendEnemyDebuffTurns, Number(debExtM[1]));
      markOpLine("debuff_extend", li);
    }

    const cdDown = ln.match(/쿨타임\s*(?:감소(?:\s*효과)?\s*(\d+)초|(\d+)초\s*감소)/);
    if (cdDown && !/처치\s*시/.test(ln)) {
      reduceAllyCdSec = Math.max(reduceAllyCdSec, Number(cdDown[1] || cdDown[2]));
      markOpLine("cd_down", li);
    }
    if (/쿨타임\s*초기화/.test(ln) && !/처치\s*시/.test(ln)) {
      reduceAllyCdSec = Math.max(reduceAllyCdSec, 999);
      markOpLine("cd_down", li);
    }

    const cdUp = ln.match(/쿨타임\s*(?:증가\s*(\d+)초|(\d+)초\s*증가)/);
    if (cdUp) {
      increaseEnemyCdSec = Math.max(increaseEnemyCdSec, Number(cdUp[1] || cdUp[2]));
      markOpLine("cd_up", li);
      const req = parseTargetStatusReq(ln);
      const chM = ln.match(/\[(\d+)%\s*확률\]/);
      if (req || chM) {
        increaseEnemyCdReq = {
          ...(increaseEnemyCdReq ?? {}),
          ...(req ? { name: req.name, minStacks: req.minStacks } : {}),
          chance: chM ? Number(chM[1]) : increaseEnemyCdReq?.chance ?? 100,
        };
      }
    }
  }
  const dispelBeforeDamage =
    firstEnemyDispelLineIdx !== -1 && firstDamageLineIdx !== -1
      ? firstEnemyDispelLineIdx < firstDamageLineIdx
      : true;

  // Parse modifiers applied (status CCs, DoTs, buffs, debuffs, immunity, nullify, etc.)
  // Also parse 생명력 전환 (HP conversion) along with section target overrides
  const appliedModifiers: CompiledSkillSpec["appliedModifiers"] = [];
  let hpConversion: CompiledSkillSpec["hpConversion"];
  let curSectionRoles: { targetRoles?: string[]; excludeSelf?: boolean } = {};
  let curSectionHeader: { kind: TargetSelectorKind; count: number; rowOfMain?: boolean } | undefined =
    firstHeader ?? undefined;
  let curTargetSide: "self" | "ally" | "enemy" =
    targetKind === "all_allies" || targetKind === "ally_lowest_hp" || targetKind === "dead_allies"
      ? "ally"
      : targetKind === "self"
      ? "self"
      : "enemy";

  const parseStatusChance = (ln: string, defChance = 100) => {
    const m = ln.match(/\[(\d+)%\s*확률\]/);
    return m ? Number(m[1]) : defChance;
  };
  const parseTurns = (ln: string, defTurns = 2) => {
    const m = ln.match(/\[(\d+)턴\s*지속\]|(\d+)턴/);
    return m ? Number(m[1] || m[2]) : defTurns;
  };

  const hasDamageLines =
    atkCoeff > 0 ||
    defCoeff > 0 ||
    casterMaxHpCoeff > 0 ||
    targetMaxHpCoeff > 0 ||
    fixedDamagePerHit > 0;
  let seenDamageLine = false;

  for (let li = 0; li < activeLines.length; li++) {
    let ln = activeLines[li];
    const hdr = parseTargetHeaderLine(ln);
    if (hdr) {
      curTargetSide = hdr.side;
      curSectionHeader = { kind: hdr.kind, count: hdr.count, rowOfMain: /주\s*(?:스킬\s*)?대상과\s*(?:동일|같은)\s*열/.test(ln) || undefined };
      // '아군(마법형)'·'아군(공격형)(자신 제외)': 그 형 아군만 (2026-12-06, 전엔 형을 무시하고 아군 전체)
      const roles = hdr.side === "ally" ? [...ln.matchAll(/(공격|마법|방어|지원|만능)형/g)].map((m) => m[1]) : [];
      curSectionRoles = roles.length ? { targetRoles: roles, ...(/자신\s*제외/.test(ln) ? { excludeSelf: true } : {}) } : {};
      continue;
    }
    const targetOverrideLine = ln.match(/대상\s*수\s*변경\s*:\s*(.+)/);
    if (targetOverrideLine) {
      const ovText = targetOverrideLine[1].trim();
      const tailM = ovText.match(/(?:효과\s*)?대상\s+(.+)$/);
      const tgtText = tailM ? tailM[1].trim() : ovText;
      const effectHint = tailM ? ovText.slice(0, tailM.index).replace(/효과$/, "").trim() : "";
      const upd = parseTargetHeaderLine(tgtText);
      if (upd) {
        let matchedExisting = false;
        if (effectHint) {
          for (const am of appliedModifiers) {
            if (am.mod.label === effectHint || am.mod.label.includes(effectHint)) {
              am.targetOverride = upd.kind;
              am.targetCount = upd.count;
              matchedExisting = true;
            }
          }
        }
        if (!matchedExisting && upd.side === "ally" && reviveHpRatio) {
          reviveMaxCount = upd.count;
        }
        curTargetSide = upd.side;
        curSectionHeader = { kind: upd.kind, count: upd.count };
      }
      continue;
    }
    const probUpLine = ln.match(/확률\s*상승\s*:\s*(.+?)\s*(?:확률\s*)?(\d+(?:\.\d+)?)%/);
    if (probUpLine) {
      const effHint = probUpLine[1].trim();
      const newProb = Number(probUpLine[2]);
      if (/쿨타임\s*증가/.test(effHint)) increaseEnemyCdReq = { ...(increaseEnemyCdReq ?? {}), chance: newProb };
      for (const am of appliedModifiers) {
        if (am.mod.label === effHint || am.mod.label.includes(effHint)) {
          am.mod.baseChance = newProb;
        }
      }
      continue;
    }
    // '턴 상승 : X [N턴 지속]' / '턴 상승 : X 지속 N턴' = 앞에서 건 같은 효과 X 의 턴만 바꿈 (새 효과 아님).
    // 다시 읽으면 강화 전 수치의 같은 효과가 하나 더 붙음 (라드그리드 2초월 치명타 확률 감소 등). 같은 효과가 없으면 아래 기존 처리.
    const turnUpLine = ln.match(/^-?\s*턴\s*상승\s*[:：]\s*(.+?)\s*(?:\[\s*(\d+)\s*턴\s*지속\s*\]|지속\s*(\d+)\s*턴)/);
    if (turnUpLine) {
      const effHint = turnUpLine[1].replace(/\s*지속$/, "").replace(/\s+/g, "");
      const n = Number(turnUpLine[2] ?? turnUpLine[3]);
      const sq = (x: string) => x.replace(/\s+/g, "");
      let hits = appliedModifiers.filter((am) => sq(am.mod.label) === effHint);
      // '피해량 감소' → 원문 파싱 이름 '모든 피해량 감소'
      if (!hits.length) hits = appliedModifiers.filter((am) => sq(am.mod.label).endsWith(effHint));
      if (hits.length) {
        for (const am of hits) am.mod.turns = n;
        continue;
      }
    }
    if (isDamageLine(ln) && !/피해량\s*상승/.test(ln)) {
      seenDamageLine = true;
    }

    const hpConvM = ln.match(/생명력\s*전환\s*(\d+(?:\.\d+)?)%/);
    if (hpConvM) {
      const pctVal = Number(hpConvM[1]);
      const prev = hpConversion;
      const requireTargetStat =
        /\[마법\s*취약\]\s*상태/.test(ln) ? "magic_vuln_pct" : prev?.requireTargetStat;
      const roleReqM = ln.match(/전투\s*시작\s*시\s*아군에\s*(공격|마법|방어|지원|만능)형\s*영웅이?\s*(\d+)명\s*이상/);
      const requireAllyRoleAtStart = roleReqM
        ? { role: roleReqM[1], minCount: Number(roleReqM[2]) }
        : prev?.requireAllyRoleAtStart;
      // '[신성]을 N개 우선 소모' (프레이야): 고유 효과 중첩은 감시표 칸(custom_이름)에 쌓이고, 1중첩 스탯은 부가효과 상세
      const divConsumeM = ln.match(/\[([^\]]+)\]을\s*(\d+)개\s*우선\s*소모/);
      const consumeStat = divConsumeM
        ? customEffectStats(detailFor(effectDetailsOfOps(safeJson(sk.micro_ops_json, [])), divConsumeM[1]), divConsumeM[1], compilingSkillEnhanced, transcendence)[0] ??
          (hero.skills || [])
            .filter((o) => o.form_id === sk.form_id && o !== sk)
            .map((o) => customEffectStats(detailFor(effectDetailsOfOps(safeJson(o.micro_ops_json, [])), divConsumeM[1]), divConsumeM[1], compilingSkillEnhanced, transcendence)[0])
            .find(Boolean)
        : undefined;
      const consumeCounter = divConsumeM
        ? {
            key: `custom_${divConsumeM[1]}`,
            count: Number(divConsumeM[2]),
            groupKey: `custom_${divConsumeM[1]}`,
            stat: consumeStat?.stat ?? "magic_atk_pct",
            unitValue: consumeStat?.value ?? 5,
            labelPrefix: divConsumeM[1],
          }
        : prev?.consumeCounter;
      const secOverride =
        curSectionHeader &&
        (curSectionHeader.kind !== targetKind || curSectionHeader.count !== targetCount)
          ? { targetOverride: curSectionHeader.kind, targetCount: curSectionHeader.count }
          : prev?.targetOverride
          ? { targetOverride: prev.targetOverride, targetCount: prev.targetCount }
          : {};
      hpConversion = {
        targetPct: pctVal,
        ...secOverride,
        requireTargetStat,
        requireAllyRoleAtStart,
        consumeCounter,
      };
    }

    // '대상이 [X] 상태일 경우 / 보유 시 / N중첩 이상일 경우' 는 조건이지 효과가 아니다 → 효과 이름 찾기 전에 떼어 둔다
    // (예전엔 스쿨드 2스가 적에게 마법 취약을, 이브 각성기가 아군에게 물리 취약을 걸었음). 판정은 줄 끝에서 mod 에 붙임
    {
      const req = parseTargetStatusReq(ln);
      if (req) {
        lineStatusReq.set(li, { name: req.name, minStacks: req.minStacks });
        ln = ln.replace(req.text, " ").trim();
      }
    }
    const chance = parseStatusChance(ln, 100);
    const turns = parseTurns(ln, 2);
    const minHpM = ln.match(/현재\s*생명력이\s*(\d+)%\s*이상일\s*경우/);
    const minTargetHpPct = minHpM ? Number(minHpM[1]) : undefined;
    const isPerDispelledBuff = /해제한\s*버프\s*개수만큼/.test(ln);
    // 실제 데미지 전 선적용 효과는 오라 / 현재 생명력 % 이상 조건 등 명시적 선행 효과만 해당; 일반 CC/도트/디버프는 데미지 후 부가효과로 처리
    const isExplicitPreDamage = /오라/.test(ln) || minTargetHpPct !== undefined;
    const modTiming: CompiledModifierTemplate["timing"] = /각\s*공격마다/.test(ln)
      ? "per_hit"
      : !seenDamageLine && hasDamageLines && isExplicitPreDamage
      ? "before_damage"
      : "after_damage";
    const roleCondM = ln.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상\s*(?:편성\s*시|있을\s*(?:시|경우))/);
    const requireAllyRole = roleCondM
      ? { role: roleCondM[1], minCount: Number(roleCondM[2]) }
      : undefined;
    const modTargetOverride =
      curSectionHeader &&
      (curSectionHeader.kind !== targetKind || curSectionHeader.count !== targetCount || curSectionHeader.rowOfMain)
        ? { targetOverride: curSectionHeader.kind, targetCount: curSectionHeader.count, ...(curSectionHeader.rowOfMain ? { rowOfMain: true } : {}), ...curSectionRoles }
        : { ...curSectionRoles };

    // 깊은 수면 업그레이드 ("수면이 최대 생명력의 30% 이상 피해를 받을 시 해제되는 [깊은 수면] 으로 변경")
    if (/깊은\s*수면/.test(ln) && /변경/.test(ln)) {
      const dsM = ln.match(/최대\s*생명력의\s*(\d+)%/);
      const dsPct = dsM ? Number(dsM[1]) : 30;
      for (const am of appliedModifiers) {
        if (am.mod.stat === "sleep") {
          am.mod.key = "deep_sleep";
          am.mod.stat = "deep_sleep";
          am.mod.label = "깊은 수면";
          am.mod.value = dsPct;
        }
      }
      continue;
    }

    // Crowd control (separate 감전 shock, 빙극 glacial_freeze, 오라 aura, 깊은 수면 deep_sleep)
    // 괄호 안 조건 글의 효과 이름은 거는 효과가 아님 (미스트 '즉사 … (대상이 공포 상태일 경우 해제 불가 즉사로 적용)')
    const lnCore = ln.replace(/\([^)]*\)/g, "");
    for (const [re, stat, label] of CC_PAIRS) {
      if (re.test(lnCore) && !/면역|저항|상승\s*:/.test(ln)) {
        if (stat === "freeze" && /빙극/.test(ln)) continue;
        if (stat === "sleep" && /깊은\s*수면/.test(ln)) continue;
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: {
            key: stat,
            label,
            kind: "cc",
            stat,
            value: stat === "deep_sleep" ? 30 : stat === "sleep" ? 7 : 1,
            turns,
            baseChance: chance,
            timing: modTiming,
            lineIndex: li,
            minTargetHpPct,
            requireAllyRole,
            auraFixedAtkPct: stat === "aura" ? (glossaryMap.get("오라") ?? 15) : undefined,
          },
        });
      }
    }

    // 표식 (예: [표식 : ...]) & 폭탄
    const markM = ln.match(/\[?표식\s*:\s*([^\]\n]+)\]?/);
    if (markM && !/면역|상태일/.test(ln)) {
      const mName = markM[1].trim();
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: `mark_${mName}`,
          label: `표식: ${mName}`,
          kind: "debuff",
          stat: "mark",
          value: 1,
          turns,
          baseChance: chance,
          timing: modTiming,
          lineIndex: li,
          requireAllyRole,
        },
      });
    }
    if (/출혈\s*폭발/.test(ln)) {
      markOpLine("bleed_detonate", li);
    }
    // 수호령 (오목): 턴이 지나 만료되면 후속 부여(모든 피해 면역·행동 제어 면역) = heroHooks.onFifoModifierExpired + 효과 사전 하위 부여.
    // 전엔 resource_stack op 만 있고 실제로 걸리지 않았음 (2026-12-06)
    if (/수호령/.test(ln) && !/면역/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "guardian_spirit",
          label: "수호령",
          kind: "buff",
          stat: "guardian_spirit",
          value: 1,
          turns,
          baseChance: chance,
          timing: modTiming,
          lineIndex: li,
          requireAllyRole,
        },
      });
    }
    if (/폭탄/.test(ln) && !/면역|폭파/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "bomb",
          label: "폭탄",
          kind: "debuff",
          stat: "bomb",
          value: 1,
          turns,
          baseChance: chance,
          timing: modTiming,
          lineIndex: li,
          requireAllyRole,
        },
      });
    }

    // 마력 역류 (멜키르): 하나하나 자기 지속 턴, 최대 7개, 만료·사망 시 전이 (battleEngine transferBackflow, 2026-12-06)
    if (/마력\s*역류\s*\[/.test(ln) && /확률/.test(ln) && !/면역|변경/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: { key: "mana_backflow", label: "마력 역류", kind: "debuff", stat: "mana_backflow", value: 1, turns, baseChance: chance, timing: modTiming, lineIndex: li, requireAllyRole },
      });
    }
    // 악성 채무 (오르카): 수정 결정과 같은 구조 — 피격 N회 디버프(해제 가능), 채우면 사라지고 하위 부여 (2026-12-06)
    if (/악성\s*채무/.test(ln) && !/면역/.test(ln)) {
      const hitM = ln.match(/\[피격\s*(\d+)회\]/);
      if (hitM)
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: { key: "debt", label: "악성 채무", kind: "debuff", stat: "debt", value: Number(hitM[1]), turns: 99, baseChance: chance, timing: modTiming, lineIndex: li, requireAllyRole },
        });
    }
    // 수정 결정 / 수정 공명 (밀리아)
    if (/수정\s*결정/.test(ln) && !/면역/.test(ln)) {
      const upgHitM = ln.match(/수정\s*결정의\s*피격\s*횟수\s*(\d+)회로\s*감소/);
      if (upgHitM) {
        const newHits = Number(upgHitM[1]);
        for (const am of appliedModifiers) {
          if (am.mod.stat === "crystal") {
            am.mod.crystalHits = newHits;
            am.mod.value = newHits;
          }
        }
      } else {
        const hitM = ln.match(/\[피격\s*(\d+)회\]/);
        const cHits = hitM ? Number(hitM[1]) : 6;
        const upgChanceM = ln.match(/확률\s*상승\s*:\s*수정\s*결정\s*확률\s*(\d+)%/);
        if (upgChanceM) {
          for (const am of appliedModifiers) {
            if (am.mod.stat === "crystal") am.mod.baseChance = Number(upgChanceM[1]);
          }
        } else {
          appliedModifiers.push({
            side: curTargetSide,
            ...modTargetOverride,
            mod: {
              key: "crystal",
              label: "수정 결정",
              kind: "debuff",
              stat: "crystal",
              value: cHits,
              turns: 99,
              baseChance: chance,
              timing: modTiming,
              requireAllyRole,
              crystalHits: cHits,
              crystalFixedDmg: 2435,
              crystalCdIncSec: 14,
            },
          });
        }
      }
    }
    if (/수정\s*공명/.test(ln)) {
      const upgResM = ln.match(/감소시키는\s*피격\s*횟수\s*(\d+)회로\s*증가/);
      if (upgResM) {
        for (const am of appliedModifiers) {
          if (am.mod.stat === "crystal_resonance") am.mod.value = Number(upgResM[1]);
        }
      } else {
        const redM = ln.match(/피격\s*(\d+)회\s*감소/);
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: {
            key: "crystal_resonance",
            label: "수정 공명",
            kind: "debuff",
            stat: "crystal_resonance",
            value: redM ? Number(redM[1]) : 4,
            turns: 1,
            baseChance: chance,
            timing: modTiming,
          },
        });
      }
    }

    // DoTs
    for (const [re, stat, label, fallbackCoeff] of DOT_PAIRS) {
      const lnDot = ln.replace(/\([^)]*\)/g, "");
      if (re.test(lnDot) && !/면역|폭발|턴\s*감소|상승\s*:|적용\s*확률|확률\s*증가|상태일\s*경우|상태인\s*대상|보유\s*시|보유한\s*적/.test(lnDot)) {
        const gPct = glossaryMap.get(label);
        const pctVal = gPct ? gPct : fallbackCoeff * 100;
        // 원문 줄의 [해제 불가] 만 (시노부 사망 시 극독). 이름 분기 삭제 2026-12-05
        const isUndispellable = /해제\s*불가|해제할\s*수\s*없/.test(lnDot);
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: {
            key: stat,
            label,
            kind: "dot",
            stat,
            value: pctVal,
            turns,
            baseChance: chance,
            timing: modTiming,
            lineIndex: li,
            ...(isPerDispelledBuff ? { perDispelledBuff: true } : {}),
            undispellable: isUndispellable,
            // 즉사: 매 턴 대상 현재 생명력의 N% 피해 (사용자 확인 2026-12-05)
            dotBasis: stat === "instant_death" ? "target_current_hp_pct" : "atk_pct",
            dotAttackType: attackType,
          },
        });
        // '[N회 부여]': 같은 지속 피해를 N개 따로 건다 (시노부 사망 시 극독 2회)
        const timesM = ln.match(/\[?\s*(\d+)\s*회\s*부여\s*\]?/);
        const last = appliedModifiers[appliedModifiers.length - 1];
        for (let k = 1; timesM && k < Math.min(5, Number(timesM[1])); k++) appliedModifiers.push({ ...last, mod: { ...last.mod, key: `${last.mod.key}_x${k + 1}` } });
      }
    }

    // Continuous heal (지속 회복). '턴 상승 : 지속 회복 지속 N턴' 은 새 효과가 아니라 앞 지속 회복의 턴 변경
    const hotTurnUp = ln.match(/턴\s*상승\s*:\s*지속\s*회복.*?(\d+)\s*턴/);
    if (hotTurnUp) {
      for (const am of appliedModifiers) if (am.mod.stat === "continuous_heal") am.mod.turns = Number(hotTurnUp[1]);
    } else if (/지속\s*회복/.test(ln) && !/상승\s*:/.test(ln)) {
      const gPct = glossaryMap.get("지속 회복");
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "continuous_heal",
          label: "지속 회복",
          kind: "hot",
          stat: "continuous_heal",
          value: gPct ? gPct : 15,
          turns,
          baseChance: 100,
          ...(/해제한\s*디버프\s*1개당/.test(ln) ? { perDispelledDebuff: true } : {}),
        },
      });
    }

    // Special Debuffs / Buffs
    if (/행동\s*제어\s*면역/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "cc_immunity",
          label: "행동 제어 면역",
          kind: "buff",
          stat: "cc_immunity",
          value: 1,
          turns,
          baseChance: 100,
          timing: modTiming,
          lineIndex: li,
        },
      });
    }
    // 링크 (루디 2스·각성기): 감소율 = 부가효과 상세 %, 6성 스킬 강화 '링크 시 피해 감소율 N%' 가 있으면 그 값 (사용자 확인 2026-12-05)
    {
      const linkM = ln.match(/^-?\s*(?:턴\s*상승\s*:\s*)?링크\s*(?:지속\s*)?\[?(\d+)\s*턴/);
      const prevLink = appliedModifiers.find((x) => x.mod.stat === "link");
      if (linkM && /턴\s*상승/.test(ln) && prevLink) prevLink.mod.turns = Number(linkM[1]);
      else if (linkM)
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: {
            key: "link",
            label: "링크",
            kind: "buff",
            stat: "link",
            value: glossaryMap.get("링크") ?? 20,
            turns: Number(linkM[1]),
            baseChance: 100,
            timing: modTiming,
            lineIndex: li,
          },
        });
      const linkUpM = ln.match(/링크\s*시\s*피해\s*감소율\s*(\d+(?:\.\d+)?)%/);
      if (linkUpM && prevLink) {
        prevLink.mod.value = Number(linkUpM[1]);
        continue;
      }
    }
    // 'N중첩 이상 보유 중이면' 은 대상 조건 (시노부 각성기, 전엔 독 축적을 4·5·6중첩 걸었음)
    const stackPairM = ln.match(/(방어자세|독\s*축적)\s*(\d+)중첩(?!\s*이상)/);
    if (stackPairM) {
      const maxM = ln.match(/최대\s*(\d+)중첩/);
      const sLabel = stackPairM[1].replace(/\s+/g, " ").trim();
      const sStat = sLabel.includes("방어자세") ? "defense_stance" : "poison_stack";
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: sStat,
          label: sLabel,
          kind: sStat === "defense_stance" ? "buff" : "debuff",
          stat: sStat,
          value: Number(stackPairM[2]),
          turns: 99,
          baseChance: chance,
          maxStacks: maxM ? Number(maxM[1]) : 6,
          timing: modTiming,
          lineIndex: li,
        },
      });
    }
    if (/영멸/.test(ln) && !/면역/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "eternal_death",
          label: "영멸",
          kind: "debuff",
          stat: "eternal_death",
          value: -1,
          turns,
          baseChance: chance,
          timing: modTiming,
        },
      });
    }
    if (/회복\s*불가/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: { key: "heal_block", label: "회복 불가", kind: "debuff", stat: "heal_block", value: -1, turns, baseChance: chance, lineIndex: li },
      });
    }
    if (/버프\s*차단/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: { key: "buff_block", label: "버프 차단", kind: "debuff", stat: "buff_block", value: -1, turns, baseChance: chance, lineIndex: li },
      });
    }
    if (/위장/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: { key: "camouflage", label: "위장", kind: "buff", stat: "camouflage", value: 1, turns, baseChance: 100 },
      });
    }
    if (/모든\s*피해\s*면역/.test(ln) && !/무시/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "all_immunity",
          label: "모든 피해 면역",
          kind: "buff",
          stat: "all_immunity",
          value: 1,
          turns,
          baseChance: 100,
          undispellable: /해제\s*불가|해제할\s*수\s*없/.test(ln),
        },
      });
    } else if (/물리\s*피해\s*면역/.test(ln) && !/무시/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "phys_immunity",
          label: "물리 피해 면역",
          kind: "buff",
          stat: "phys_immunity",
          value: 1,
          turns,
          baseChance: 100,
          undispellable: /해제\s*불가|해제할\s*수\s*없/.test(ln),
        },
      });
    } else if (/마법\s*피해\s*면역/.test(ln) && !/무시/.test(ln)) {
      appliedModifiers.push({
        side: curTargetSide,
        ...modTargetOverride,
        mod: {
          key: "magic_immunity",
          label: "마법 피해 면역",
          kind: "buff",
          stat: "magic_immunity",
          value: 1,
          turns,
          baseChance: 100,
          undispellable: /해제\s*불가|해제할\s*수\s*없/.test(ln),
        },
      });
    }
    const nullM =
      ln.match(/모든\s*피해\s*무효화\s*\[?피격\s*(\d+)회\]?/) ||
      ln.match(/횟수\s*상승\s*:\s*모든\s*피해\s*무효화\s*횟수\s*(\d+)회/);
    // '부활 시 모든 피해 무효화 [피격 2회]' 는 부활 칸(reviveOnKill.nullifyHits)이 처리: 시전마다 거는 효과 아님 (브란즈&브란셀 6초월)
    if (nullM && !/부활\s*시/.test(ln)) {
      const nHits = Number(nullM[1]);
      const prevNull = appliedModifiers.find(
        (x) => x.side === curTargetSide && x.mod.stat === "nullify"
      );
      if (prevNull) {
        prevNull.mod.value = Math.max(prevNull.mod.value, nHits);
      } else {
        appliedModifiers.push({
          side: curTargetSide,
          ...modTargetOverride,
          mod: {
            key: "nullify",
            label: "피해 무효화",
            kind: "buff",
            stat: "nullify",
            value: nHits,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          },
        });
      }
    }

    // Standard % Buffs & Debuffs via Glossary Lookup
    for (const [kName, stat, fallbackVal] of STAT_BUFF_PAIRS) {
      if (ln.includes(kName)) {
        // '피해량 감소' = 주는 피해량 감소 디버프 (레이첼 염화 17%). 받는 피해 감소·감소할 때마다 같은 글은 제외
        if (kName === "피해량 감소" && (/받는\s*피해|감소할\s*때마다|모든\s*피해량\s*감소\s*효과/.test(ln) || !/\[\d+%\s*확률\]|\d+\s*턴/.test(ln))) continue;
        if (
          kName === "피해량 증가" &&
          (ln.includes("보스 대상 피해량 증가") ||
            curTargetSide === "enemy" ||
            /비례해|일\s*경우|추가\s*피해|감소할\s*때마다|감소하는\s*만큼/.test(ln))
        ) {
          continue;
        }
        const inlinePctM = ln.match(new RegExp(`${kName}\\s*(\\d+(?:\\.\\d+)?)%`));
        const gVal = inlinePctM ? Number(inlinePctM[1]) : glossaryMap.get(kName);
        const signed =
          fallbackVal < 0
            ? -(gVal ?? Math.abs(fallbackVal))
            : gVal ?? fallbackVal;
        const maxStkM = ln.match(/최대\s*(\d+)중첩/);
        const stkM = ln.match(/(\d+)중첩/);
        const isUpLine = /상승\s*:/.test(ln);
        const existingStatMod =
          !/\d+\s*턴/.test(ln) && inlinePctM
            ? appliedModifiers.find((a) => a.mod.label === kName && a.side === curTargetSide) ??
              // '스킬 강화 효과 - 효과 상승 : X N%' 는 위 머리줄 편과 상관없이 앞의 같은 효과 수치만 바꿈
              (isUpLine ? appliedModifiers.find((a) => a.mod.label === kName) : undefined)
            : undefined;
        if (existingStatMod) {
          existingStatMod.mod.value = signed;
        } else if (isUpLine && /효과\s*상승/.test(ln)) {
          // 앞에 같은 효과가 없는 '효과 상승' 줄은 새 효과가 아님 (데이지 불나비: 적에게 마법 공격력 증가 33% 가 걸리던 것)
          continue;
        } else {
          appliedModifiers.push({
            side: curTargetSide,
            ...modTargetOverride,
            mod: {
              key: stat,
              // 효과 사전 이름은 '모든 피해량 감소' (DB op 와 짝짓기)
              label: kName === "피해량 감소" ? "모든 피해량 감소" : kName,
              kind: stat.includes("vuln") ? (signed > 0 ? "debuff" : "buff") : signed < 0 ? "debuff" : "buff",
              stat,
              value: signed,
              turns,
              baseChance: chance,
              timing: modTiming,
              lineIndex: li,
              ...(maxStkM ? { maxStacks: Number(maxStkM[1]) } : stkM ? { maxStacks: Number(stkM[1]) } : {}),
              ...(isPerDispelledBuff ? { perDispelledBuff: true } : {}),
            },
          });
        }
      }
    }
  }

  // Exact Cast Precondition per confirmed rules:
  // 1) Awakening -> needs full awakening gauge
  // 2) Active Revive (로지/유이/카린/클레미스) -> needs dead ally
  // 3) Dispel-conditional ally skill ONLY if explicitly specified ("해제 가능한 디버프가 있어야 사용 가능" on 관우 진두지휘, 또는 op payload.castPrecondition = 루시 신내림) — NEVER enemy buff dispel (블랙로즈), NEVER 하연 봉월문!
  // 4) Pure immediate heal skill (no damage) -> needs alive ally HP <= 75% (and cannot cast if none!)
  let castPrecondition: CastPrecondition = "none";
  if (isActiveRevive) {
    castPrecondition = "ally_revivable";
  } else if (slotKey === "awakening") {
    castPrecondition = "awakening_gauge_full";
  } else if (raw.includes("아군에게 해제 가능한 디버프가 있어야 사용 가능")) {
    // 원문에 문구가 없는 스킬(루시 신내림)은 op payload.castPrecondition 으로 (아래 op 경로)
    castPrecondition = "ally_has_removable_debuff";
  } else if (
    isImmediateHeal &&
    atkCoeff === 0 &&
    defCoeff === 0 &&
    casterMaxHpCoeff === 0 &&
    targetMaxHpCoeff === 0 &&
    fixedDamagePerHit === 0
  ) {
    castPrecondition = "ally_hp_lte_75";
  }

  const isAwakeningPassive =
    slotKey === "awakening" &&
    /\[상시\]/.test(activeText) &&
    !/변신\s*\[상시\]/.test(activeText) &&
    !activeLines.some((ln) => isDamageLine(ln) && !/막기\s*성공|적중당할\s*시|피격\s*시/.test(ln));

  // 대상 상태 조건이 붙은 스킬 단위 효과 (원문 줄 그대로 읽음)
  const condScan: {
    dmgUpPerTargetStatus?: CompiledSkillSpec["dmgUpPerTargetStatus"];
    dmgUpPerFewerTargetPct?: number;
    killCdReduceSec?: number;
    ignoreDefOverride?: number;
    hpRatioDmgUpMaxPct?: number;
    missingHpDmgUpMaxPct?: number;
    hpRatioReqStatus?: { name: string; minStacks?: number };
    condIgnoreDef?: { name: string; minStacks?: number; pct: number };
    damageHealAllies?: { pct: number; req?: { name: string; minStacks?: number } };
  } = {};
  for (const ln of activeLines) {
    const perSt = ln.match(/보유하고\s*있는\s*(디버프|버프)\s*1개당\s*(\d+(?:\.\d+)?)%만큼\s*피해량(?:이)?\s*증가/);
    if (perSt) {
      const cap = ln.match(/\[최대\s*(\d+)개\]/);
      condScan.dmgUpPerTargetStatus = { kind: perSt[1] === "버프" ? "buff" : "debuff", pct: Number(perSt[2]), cap: cap ? Number(cap[1]) : 99 };
    }
    const fewer = ln.match(/피해\s*대상이\s*1명\s*줄어들\s*때마다.*?(\d+(?:\.\d+)?)%만큼\s*피해량(?:이)?\s*증가|피해\s*대상이\s*1명\s*줄어들\s*때마다.*?피해량이\s*(\d+(?:\.\d+)?)%\s*증가/);
    if (fewer) condScan.dmgUpPerFewerTargetPct = Number(fewer[1] || fewer[2]);
    const ignEff = ln.match(/방어\s*무시\s*효율\s*증가\s*(\d+(?:\.\d+)?)%/);
    if (ignEff) condScan.ignoreDefOverride = Number(ignEff[1]);
    const killCd = ln.match(/처치\s*시.*?쿨타임\s*감소\s*(\d+)초/);
    if (killCd) condScan.killCdReduceSec = Number(killCd[1]);
    const req = parseTargetStatusReq(ln);
    const hpM = ln.match(/현재\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/);
    if (hpM && !/자신이|\[귀면\]/.test(ln)) {
      condScan.hpRatioDmgUpMaxPct = Number(hpM[1]);
      if (req) condScan.hpRatioReqStatus = { name: req.name, minStacks: req.minStacks };
    }
    const missHpM = ln.match(/대상이\s*잃은\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/);
    if (missHpM) {
      condScan.missingHpDmgUpMaxPct = Number(missHpM[1]);
    }
    if (req && /방어\s*무시\s*피해로\s*전환/.test(ln)) {
      const pctM = raw.match(/대상의\s*방어력을\s*(\d+)%\s*무시/);
      condScan.condIgnoreDef = { name: req.name, minStacks: req.minStacks, pct: pctM ? Number(pctM[1]) : 100 };
    }
    const dh = ln.match(/피해량의\s*(\d+(?:\.\d+)?)%\s*만큼\s*생명력\s*회복/);
    if (dh) {
      condScan.damageHealAllies = { pct: Number(dh[1]), ...(req ? { req: { name: req.name, minStacks: req.minStacks } } : {}) };
    }
  }
  for (const am of appliedModifiers) {
    const li = am.mod.lineIndex;
    if (li === undefined) continue;
    const r = lineStatusReq.get(li);
    if (r) am.mod.requireTargetStatus = r;
    const multi = (activeLines[li] || "").match(/아군에\s*((?:(?:공격|마법|방어|지원|만능)[형헝]\s*,?\s*)+)영웅이\s*각각\s*(\d+)명\s*이상/);
    if (multi) {
      const roles = [...multi[1].matchAll(/(공격|마법|방어|지원|만능)[형헝]/g)].map((x) => x[1]);
      am.mod.requireAllyRoles = roles.map((role) => ({ role, minCount: Number(multi[2]) }));
    }
  }

  const compiledSpec: CompiledSkillSpec = {
    skillId: sk.id,
    heroId: hero.id,
    slot: slotKey,
    kind: sk.kind,
    name: sk.name,
    iconPath: sk.icon_path,
    cooldownSec: transcendedCooldownSec(raw, sk.cooldown_seconds ?? 80, transcendence),
    awakeningCost: sk.awakening_gauge_cost ?? 100,
    targetKind,
    targetCount,
    attackType,
    hits,
    atkCoeffPerHit: atkCoeff,
    defCoeffPerHit: defCoeff,
    casterMaxHpCoeffPerHit: casterMaxHpCoeff,
    targetMaxHpCoeffPerHit: targetMaxHpCoeff,
    targetMaxHpAtkCap: 1.0,
    ignoreDefensePct: condScan.ignoreDefOverride ?? ignoreDefensePct,
    isPenetrate,
    isGuaranteedCrit,
    isGuaranteedWeak,
    isExecution,
    isAwakeningPassive: isAwakeningPassive || undefined,
    executionSpec,
    chainOnKill,
    resetCdOnKill: resetCdOnKill || undefined,
    fixedDamagePerHit: fixedDamagePerHit > 0 ? fixedDamagePerHit : undefined,
    hpRatioDmgUpMaxPct: condScan.hpRatioDmgUpMaxPct ?? hpRatioDmgUpMaxPct,
    missingHpDmgUpMaxPct: condScan.missingHpDmgUpMaxPct,
    dmgUpPerTargetStatus: condScan.dmgUpPerTargetStatus,
    dmgUpPerFewerTargetPct: condScan.dmgUpPerFewerTargetPct,
    killCdReduceSec: condScan.killCdReduceSec,
    hpRatioReqStatus: condScan.hpRatioReqStatus,
    condIgnoreDef: condScan.condIgnoreDef,
    damageHealAllies: condScan.damageHealAllies,
    increaseEnemyCdReq,
    hpConversion,
    isImmediateHeal,
    healBasis,
    healCoeff,
    reviveHpRatio,
    reviveMaxCount,
    reviveWithAuthority,
    reviveWithImmortalityTurns,
    reviveOnKill,
    shieldBasis,
    shieldCoeff,
    shieldTurns,
    dispelEnemyBuffCount,
    dispelAllyDebuffCount,
    reduceEnemyBuffTurns,
    dispelBeforeDamage,
    extendEnemyDebuffTurns: extendEnemyDebuffTurns > 0 ? extendEnemyDebuffTurns : undefined,
    reduceAllyCdSec,
    increaseEnemyCdSec,
    opLineIndexMap,
    castPrecondition,
    appliedModifiers,
    rawExcerpt: raw,
  };

  // DB op 수치는 스킬 강화 후 값이라, 6성 스킬 강화를 끈 영웅은 원문 파싱 값(강화 전)을 그대로 쓴다
  // 스킬 강화 OFF 도 op 로 계산 (C 1.5단계, 2026-12-06): 강화로 더한 op 는 빼고, 강화가 바꾼 칸은 upgradeBase(강화 전 값)로 되돌린다.
  // 강화 줄이 쿨타임만 바꾸는 스킬(빅토리아·스니퍼 등)은 op 에 바뀔 칸이 없어 그대로 쓰면 됨.
  // 예전처럼 원문으로 돌아가면 발동형 op(전투 시작 시·사망 시 등)가 통째로 사라졌음
  const opsUsable = true;
  if (sk.micro_ops_json && opsUsable) {
    try {
      // 손으로 만든 op 는 macro 칸이 비어 있을 수 있음 → 대상 규칙으로 채움 (스킬 1개 = macro 1개, 같은 편 대상이 다를 때만 나눔)
      const rawOps = fillMissingMacroGroups(JSON.parse(sk.micro_ops_json) as import("./simTypes").EditableMicroOp[], /^passive/.test(sk.slot));
      if (Array.isArray(rawOps) && rawOps.length > 0) {
        const activeOps: import("./simTypes").EditableMicroOp[] = [];
        let seenDamage = false;
        const opMatchedMods = new Set<object>();
        // op 로 새로 만든 효과 (같은 이름 다른 op 가 이미 짝지은 효과로 덮어쓰지 않게)
        const opCreatedMods = new Set<object>();
        // 주 피해 op(스킬 시전에 바로 실행되는 첫 적군 피해 op). 같은 대상의 피해 op 는 수치를 합친다 (예: 공격력 % + 고정 피해가 두 op 로 나뉜 경우)
        let mainDamageOp: import("./simTypes").EditableMicroOp | null = null;
        // 피해 op 가 없는 스킬(버프·회복 스킬)의 대상 칸 = 첫 시전 op 의 대상 (C 2단계)
        let firstCastTarget: { kind: string; count: number } | null = null;
        let anyDamageOp = false;
        const castSides = new Set<string>();
        for (const rawOp0 of rawOps) {
          // 스킬 강화 OFF: 강화로 더한 op 는 빼고, 강화가 바꾼 칸은 강화 전 값으로
          if (!compilingSkillEnhanced && rawOp0.transcendenceTag === "upgrade") continue;
          // 무한의 탑·시련의 탑 한정 (벨리카): 시뮬레이터(PVP)는 빼기
          if (rawOp0.payload?.pveOnly) continue;
          const ub = !compilingSkillEnhanced ? rawOp0.upgradeBase : undefined;
          const rawOp = ub ? { ...rawOp0, ...ub, payload: ub.payload ?? rawOp0.payload } : rawOp0;
          if (rawOp.transcendenceTag === "t2_add" && transcendence < 2) continue;
          if (rawOp.transcendenceTag === "t6_add" && transcendence < 6) continue;
          if (rawOp.transcendenceTag === "t12_add" && transcendence < 12) continue;
          let activeOp = hydrateMicroOpV2(rawOp);
          if (activeOp.variants && activeOp.variants.length > 0) {
            const matchedVar = [...activeOp.variants]
              .filter((v) => transcendence >= v.minTranscendence)
              .sort((a, b) => b.minTranscendence - a.minTranscendence)[0];
            if (matchedVar) {
              // 조건부 추가 피해는 조건 글(대상이 [X] 상태일 경우, 각 공격마다 …)을 원래 줄에서 읽으므로 글은 원래 것을 유지
              const keepText = activeOp.opKind === "conditional_bonus_damage" ? { coeffOrValue: activeOp.coeffOrValue } : {};
              const baseText = activeOp.coeffOrValue;
              // 강화 OFF: 초월 변형은 강화 값 위에 적혀 있으므로, 변형이 강화 값을 그대로 둔 칸은 강화 전 값(upgradeBase)으로 (멜키르 6초월 마력 역류 확률 50 → 45)
              let varFix: Partial<typeof matchedVar> = {};
              if (ub) {
                const p0 = (rawOp0.payload ?? {}) as Record<string, unknown>;
                const pb = (ub.payload ?? {}) as Record<string, unknown>;
                const pv = { ...((matchedVar.payload ?? {}) as Record<string, unknown>) };
                for (const k of Object.keys(pb)) if (pv[k] !== undefined && pv[k] === p0[k] && pb[k] !== p0[k]) pv[k] = pb[k];
                varFix = { payload: pv as typeof matchedVar.payload };
                if (matchedVar.chancePct !== undefined && matchedVar.chancePct === rawOp0.chancePct && ub.chancePct !== undefined) varFix.chancePct = ub.chancePct;
              }
              activeOp = hydrateMicroOpV2({ ...activeOp, ...matchedVar, ...varFix, ...keepText });
              OP_BASE_TEXT.set(activeOp, baseText);
            }
          }
          activeOps.push(activeOp);
          // 옛 컴파일 칸(피해 계수·대상·회복 계수·효과 수치)은 '스킬 시전 시 바로 실행되는 op' 로만 덮는다.
          // 트리거 op(권능 발동 시, 반격 시 등)·조건부 추가 피해·대상 상태 조건 op 는 감시표/추가 피해 실행기가 따로 처리한다.
          // 대상 상태 조건 효과 op (칼 헤론 '전뢰의 표식 상태일 경우 감전' 등): 원문에 같은 효과가 없을 때만 op 로 만든다 (C 5단계)
          if (
            OP_TEMPLATE_ON &&
            activeOp.payload?.requireTargetStatus &&
            ["immediate", "on_hit"].includes(activeOp.triggerType ?? "immediate") &&
            !["damage", "conditional_bonus_damage", "passive_trigger"].includes(activeOp.opKind)
          ) {
            const nk2 = (x: string) => x.replace(/^-/, "").replace(/[\[\]\s]/g, "").replace(/^모든/, "");
            const tmpl = effectTemplateFromName(activeOp.name, activeOp.coeffOrValue || "");
            // 같은 효과·같은 대상 상태 조건인 원문 효과가 이미 있으면 그대로 (조건 없는 같은 이름 효과는 별개: 칼 헤론 감전 + 전뢰의 표식 대상 감전)
            const reqName = String(activeOp.payload.requireTargetStatus).replace(/[\[\]]/g, "").replace(/\s*\d+\s*중첩\s*이상$/, "").trim();
            if (tmpl && !compiledSpec.appliedModifiers.some((m) => nk2(m.mod.label) === nk2(tmpl.label) && m.mod.requireTargetStatus?.name === reqName)) {
              const mt = v2TargetToSelectorKind(activeOp.targetSide, activeOp.targetSelector, activeOp.targetCount);
              // 대상 상태 조건 효과는 피해(적중) 뒤 판정 (원문 경로와 같음)
              const fb = withOpRoles(activeOp, opTemplateModifier(activeOp, activeOp.name, mt, seenDamage || rawOps.some((o) => o.opKind === "damage"), /_watch\d+$/.test(sk.id), compiledSpec.attackType));
              if (fb) {
                compiledSpec.appliedModifiers.push(fb);
                opMatchedMods.add(fb);
                opCreatedMods.add(fb);
              }
            }
          }
          if (!isCastTimeOp(activeOp)) continue;

          const mappedTarget = v2TargetToSelectorKind(
            activeOp.targetSide,
            activeOp.targetSelector,
            activeOp.targetCount
          );
          // '단일 적군(전뢰의 표식 우선)'·'단일 적군 (강자 주시)': 표식 대상 우선
          if (mappedTarget.kind === "single_enemy" && /강자\s*주시|전뢰의\s*표식/.test(`${activeOp.target || ""} ${activeOp.targetFilter || ""}`)) {
            mappedTarget.kind = "single_enemy_marked";
          }

          // '단일 아군' 은 대상 변환표에 칸이 없어 모든 아군으로 바뀌므로 원문 값(생명력 낮은 아군 등)을 둔다
          // '단일 아군' = 생명력 낮은 아군 1명 (원문 경로와 같음)
          if (!firstCastTarget) firstCastTarget = activeOp.targetSide === "ally" && (activeOp.targetSelector ?? "single") === "single" ? { kind: "ally_lowest_hp", count: 1 } : activeOp.opKind === "revive" && activeOp.targetSide === "ally" ? { kind: "dead_allies", count: mappedTarget.count } : mappedTarget;
          castSides.add(activeOp.targetSide === "self" ? "ally" : String(activeOp.targetSide));
          if (activeOp.opKind === "damage") anyDamageOp = true;
          if (activeOp.opKind === "damage") {
            seenDamage = true;
            if (activeOp.targetSide !== "enemy") continue;
            // 대상 현재/잃은 생명력 비례 피해량 증가: 피해 op 의 HP 비례 칸 (원문 글 읽기보다 우선, 사용자 2026-12-06)
            if (!mainDamageOp && activeOp.payload?.hpRatioUpMaxPct) {
              compiledSpec.hpRatioDmgUpMaxPct = activeOp.payload.hpRatioUpMaxPct;
              compiledSpec.hpRatioReqStatus = activeOp.payload.hpRatioUpReq ? { name: activeOp.payload.hpRatioUpReq, minStacks: 1 } : undefined;
            }
            if (!mainDamageOp) {
              const missPct =
                activeOp.payload?.missingHpUpMaxPct ??
                (() => {
                  const mm = `${activeOp.condition || ""} ${activeOp.triggerParam || ""} ${activeOp.coeffOrValue || ""}`.match(
                    /대상이\s*잃은\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가/
                  );
                  return mm ? Number(mm[1]) : undefined;
                })();
              if (missPct && missPct > 0) compiledSpec.missingHpDmgUpMaxPct = missPct;
            }
            if (mainDamageOp) {
              const sameTarget =
                mainDamageOp.targetSelector === activeOp.targetSelector &&
                mainDamageOp.targetCount === activeOp.targetCount;
              if (!sameTarget) {
                // 주 대상이 아닌 피해(동일열 등)는 주 피해 칸을 덮지 않는다. 주 대상과 같은 열 피해는 rowSplash 로 따로 실행
                const isRow = /같은\s*열|동일\s*열/.test(`${activeOp.targetFilter || ""} ${activeOp.target || ""}`);
                if (isRow && !compiledSpec.rowSplash) {
                  const sp = { macroGroupId: activeOp.macroGroupId || "macro_2", hits: activeOp.payload?.hits || 1, atkCoeff: 0, casterMaxHpCoeff: 0, targetMaxHpCoeff: 0, targetMaxHpAtkCap: 1, piercing: Boolean(activeOp.payload?.piercing) };
                  for (const sc of activeOp.payload?.scalings ?? []) {
                    if (sc.basis === "atk" || sc.basis === "phys_atk" || sc.basis === "magic_atk") sp.atkCoeff = sc.coeffPct / 100;
                    else if (sc.basis === "caster_max_hp") sp.casterMaxHpCoeff = sc.coeffPct / 100;
                    else if (sc.basis === "target_max_hp") {
                      sp.targetMaxHpCoeff = sc.coeffPct / 100;
                      if (sc.atkCapPct) sp.targetMaxHpAtkCap = sc.atkCapPct / 100;
                    }
                  }
                  compiledSpec.rowSplash = sp;
                  compiledSpec.mainMacroId = mainDamageOp.macroGroupId || "macro_1";
                }
                continue;
              }
            } else {
              mainDamageOp = activeOp;
              compiledSpec.targetKind = mappedTarget.kind;
              compiledSpec.targetCount = mappedTarget.count;
              // 주 피해 계수는 op 가 전부 (C 4단계): 원문 해석이 '대상 방어력의 N%' 를 시전자 방어력으로도 읽어 두 번 더하던 것(아리스 기본 공격 등) 방지
              if (activeOp.payload?.scalings?.length) {
                if (compiledSpec.atkCoeffPerHit) compiledSpec.atkCoeffPerHit = 0;
                if (compiledSpec.defCoeffPerHit) compiledSpec.defCoeffPerHit = 0;
                if (compiledSpec.targetDefCoeffPerHit) compiledSpec.targetDefCoeffPerHit = 0;
                if (compiledSpec.casterMaxHpCoeffPerHit) compiledSpec.casterMaxHpCoeffPerHit = 0;
                if (compiledSpec.targetMaxHpCoeffPerHit) compiledSpec.targetMaxHpCoeffPerHit = 0;
                if (compiledSpec.fixedDamagePerHit) compiledSpec.fixedDamagePerHit = 0;
              }
            }
            const pay = activeOp.payload;
            if (pay?.hits && pay.hits > 0) compiledSpec.hits = pay.hits;
            if (pay?.ignoreDefensePct !== undefined) compiledSpec.ignoreDefensePct = pay.ignoreDefensePct;
            if (pay?.piercing !== undefined) compiledSpec.isPenetrate = pay.piercing;
            if (pay?.scalings && pay.scalings.length > 0) {
              for (const sc of pay.scalings) {
                if (sc.basis === "atk" || sc.basis === "phys_atk" || sc.basis === "magic_atk") {
                  compiledSpec.atkCoeffPerHit = sc.coeffPct / 100;
                } else if (sc.basis === "def") {
                  compiledSpec.defCoeffPerHit = sc.coeffPct / 100;
                } else if (sc.basis === "target_def") {
                  compiledSpec.targetDefCoeffPerHit = sc.coeffPct / 100;
                } else if (sc.basis === "caster_max_hp") {
                  compiledSpec.casterMaxHpCoeffPerHit = sc.coeffPct / 100;
                } else if (sc.basis === "target_max_hp") {
                  compiledSpec.targetMaxHpCoeffPerHit = sc.coeffPct / 100;
                  // '생명력 비례 피해는 시전자 공격력의 N% 제한' (전엔 항상 100% 로 잘림)
                  if (sc.atkCapPct) compiledSpec.targetMaxHpAtkCap = sc.atkCapPct / 100;
                } else if (sc.basis === "fixed") {
                  compiledSpec.fixedDamagePerHit = sc.coeffPct;
                }
              }
            } else {
              const atkM = activeOp.coeffOrValue.match(/공\s*(\d+(?:\.\d+)?)%/);
              const defM = activeOp.coeffOrValue.match(/방\s*(\d+(?:\.\d+)?)%/);
              const hitM = activeOp.coeffOrValue.match(/(\d+)\s*타/);
              if (atkM) compiledSpec.atkCoeffPerHit = Number(atkM[1]) / 100;
              if (defM) compiledSpec.defCoeffPerHit = Number(defM[1]) / 100;
              if (hitM) compiledSpec.hits = Number(hitM[1]);
            }
          } else if (activeOp.opKind === "revive") {
            const hpM = activeOp.coeffOrValue.match(/HP\s*(\d+(?:\.\d+)?)%/);
            if (hpM) compiledSpec.reviveHpRatio = Number(hpM[1]) / 100;
            else if (activeOp.payload?.value) compiledSpec.reviveHpRatio = activeOp.payload.value / 100;
            compiledSpec.reviveMaxCount = mappedTarget.count;
          } else if (activeOp.opKind === "heal") {
            // '지속 회복' op 는 즉시 회복이 아니다 (원문 줄의 지속 회복 효과가 처리)
            const isHot = /지속\s*회복/.test(`${activeOp.name} ${activeOp.coeffOrValue}`);
            // 원문에 지속 회복이 없으면 op 로 만든다 (C 5단계)
            // 원문에 있으면 수치·턴은 op 값 (녹스 6성 강화 '지속 회복량 20%' 를 원문 해석이 놓쳐 15 로 남던 것)
            const textHot = isHot && /^-?지속\s*회복$/.test(activeOp.name.trim()) ? compiledSpec.appliedModifiers.find((m) => m.mod.stat === "continuous_heal" && !opMatchedMods.has(m)) : undefined;
            if (textHot) {
              opMatchedMods.add(textHot);
              if (typeof activeOp.payload?.value === "number" && activeOp.payload.value > 0) textHot.mod.value = activeOp.payload.value;
              if (activeOp.payload?.durationValue && (activeOp.payload.durationType ?? "turn") === "turn") textHot.mod.turns = Number(activeOp.payload.durationValue);
            } else if (OP_TEMPLATE_ON && isHot && /^-?지속\s*회복$/.test(activeOp.name.trim()) && !compiledSpec.appliedModifiers.some((m) => m.mod.stat === "continuous_heal")) {
              const fb = withOpRoles(activeOp, opTemplateModifier(activeOp, "지속 회복", mappedTarget, seenDamage, /_watch\d+$/.test(sk.id), compiledSpec.attackType));
              if (fb) {
                fb.mod.baseChance = 100;
                compiledSpec.appliedModifiers.push(fb);
                opMatchedMods.add(fb);
              }
            }
            if (activeOp.payload?.value && !isHot) {
              compiledSpec.healCoeff = activeOp.payload.value / 100;
              // 회복 기준 칸도 op 가 기준 (C 2단계): 원문 해석 대신 op payload.basis
              const hb = opBasisToSpec(activeOp.payload.basis, true);
              if (hb) compiledSpec.healBasis = hb as CompiledSkillSpec["healBasis"];
            }
          } else if (activeOp.opKind === "shield") {
            if (activeOp.payload?.value) {
              compiledSpec.shieldCoeff = activeOp.payload.value / 100;
              const sb = opBasisToSpec(activeOp.payload.basis, false);
              if (sb) compiledSpec.shieldBasis = sb as CompiledSkillSpec["shieldBasis"];
            }
            if (activeOp.payload?.durationValue) compiledSpec.shieldTurns = activeOp.payload.durationValue;
          } else if (activeOp.opKind === "buff_dispel") {
            if (activeOp.payload?.amount !== undefined) compiledSpec.dispelEnemyBuffCount = activeOp.payload.amount;
          } else if (activeOp.opKind === "debuff_dispel") {
            if (activeOp.payload?.amount !== undefined) compiledSpec.dispelAllyDebuffCount = activeOp.payload.amount;
          } else if (activeOp.opKind === "turn_reduce") {
            if (activeOp.payload?.amount !== undefined) compiledSpec.reduceEnemyBuffTurns = activeOp.payload.amount;
          } else if (activeOp.opKind === "turn_extend") {
            // 적 디버프 턴 증가만 이 칸 (하연 '모든 아군 턴제 버프 증가 2턴' 은 아군 버프 연장 = 엔진 칸 없음)
            if (activeOp.payload?.amount !== undefined && activeOp.targetSide === "enemy") compiledSpec.extendEnemyDebuffTurns = activeOp.payload.amount;
            // 아군 턴제 버프 증가 (하연 봉월문, 2026-12-06): 본래 턴 초과 불가
            else if (activeOp.payload?.amount !== undefined && (activeOp.targetSide === "ally" || activeOp.targetSide === "self"))
              compiledSpec.extendAllyBuffTurns = activeOp.payload.amount;
          } else if (activeOp.opKind === "awakening_gauge" && activeOp.targetSide === "enemy" && /각성\s*게이지\s*(감소|강탈)/.test(activeOp.name)) {
            // 적 각성 게이지 감소·강탈 (이브·루디, 2026-12-06). 수치 = op payload(효과 상승 반영) > 원문
            const amt = activeOp.payload?.amount ?? Number((activeOp.coeffOrValue.match(/(\d+)/) || [])[1] ?? 0);
            if (amt > 0) compiledSpec.awakeningDrain = { amount: amt, steal: /강탈/.test(activeOp.name) };
          } else if (activeOp.opKind === "cd_shift") {
            if (activeOp.payload?.amount !== undefined) {
              const isAllyOrSelf = activeOp.targetSide === "self" || activeOp.targetSide === "ally";
              const isResetOrReduce =
                activeOp.payload.amount < 0 ||
                activeOp.name.includes("초기화") ||
                activeOp.name.includes("감소");
              if (isAllyOrSelf || isResetOrReduce) {
                if (activeOp.triggerType === "on_kill") {
                  // 처치 시 쿨 초기화(탄지로 2스·차해인 6초월) vs 처치 시 N초 감소(차해인 검무 60초). 전엔 감소도 초기화로 처리했음
                  if (activeOp.payload.amount <= -999 || activeOp.name.includes("초기화")) compiledSpec.resetCdOnKill = true;
                  else compiledSpec.killCdReduceSec = Math.abs(activeOp.payload.amount);
                } else {
                  compiledSpec.reduceAllyCdSec = Math.abs(activeOp.payload.amount);
                  compiledSpec.reduceCdSelfOnly = activeOp.targetSide === "self" || activeOp.targetSelector === "self";
                }
              } else {
                compiledSpec.increaseEnemyCdSec = activeOp.payload.amount;
              }
            }
          } else {
            // '방어자세 1중첩' 처럼 중첩 수가 붙은 op 이름은 효과 이름만
            const cleanName = activeOp.name.replace(/^-/, "").replace(/\s*\d+\s*중첩$/, "").trim();
            // 같은 이름 효과가 여러 줄이면(예: 크리스 즉사 + 6초월 효과 추가 즉사) op 순서대로 하나씩 짝짓는다
            // 이름은 띄어쓰기·'모든' 접두 차이를 무시 (op '약점공격 확률 증가' ↔ 원문 '약점 공격 확률 증가', '모든 피해량 증가' ↔ '피해량 증가')
            const nk = (x: string) => x.replace(/[\s\[\]]+/g, "").replace(/^모든/, "");
            const sameName = (m: { mod: { label: string } }) => m.mod.label === cleanName || nk(m.mod.label) === nk(cleanName);
            // '대상이 [X] N중첩 이상일 경우 …' 처럼 효과 이름이 조건에만 나오는 op 는 효과를 거는 op 가 아님 (팔라누스 포화 회복·방어 무시 전환)
            const opCore = (activeOp.coeffOrValue || "").replace(/\([^)]*\)/g, "");
            const condOnlyOp =
              /(?:이상|상태)일\s*경우/.test(opCore) &&
              !nk(opCore.replace(/^.*?일\s*경우/, "")).includes(nk(cleanName).replace(/^표식:/, ""));
            if (condOnlyOp) continue;
            const matchedMod =
              compiledSpec.appliedModifiers.find((m) => m.mod.label === cleanName && !opMatchedMods.has(m)) ??
              compiledSpec.appliedModifiers.find((m) => sameName(m) && !opMatchedMods.has(m)) ??
              // 이미 짝지은 효과에 또 덮기는 같은 편 op 일 때만 (헤브니아 치명타 피해 증가: 자신 op·아군 op 는 각각)
              compiledSpec.appliedModifiers.find((m) => sameName(m) && !opCreatedMods.has(m) && (!activeOp.targetSide || m.side === activeOp.targetSide)) ??
              // op '피해 면역' ↔ 원문 '물리 피해 면역'·'마법 피해 면역' (호킨·리·헬레니아 강화 지속 3턴)
              (/면역$/.test(cleanName) ? compiledSpec.appliedModifiers.find((m) => nk(m.mod.label).endsWith(nk(cleanName)) && !opMatchedMods.has(m)) : undefined);
            // 원문 해석에 없는 효과라도 엔진 칸이 있으면 op 로 효과를 만든다 (전엔 짝 없는 op 를 버림: 중독·도발·빗나감 확률 증가·혼란 등)
            const fb = !matchedMod ? withOpRoles(activeOp, opOnlyModifier(activeOp, cleanName, mappedTarget, seenDamage, /_watch\d+$/.test(sk.id), compiledSpec.attackType)) : undefined;
            if (fb) {
              compiledSpec.appliedModifiers.push(fb);
              opMatchedMods.add(fb);
              opCreatedMods.add(fb);
            }
            if (matchedMod) {
              opMatchedMods.add(matchedMod);
              matchedMod.mod.baseChance = activeOp.chancePct;
              // 링크 감소율은 원문 파싱(스킬 강화 '링크 시 피해 감소율' 반영)을 그대로 둔다
              // op 수치는 크기만(부호 없음). 원문 파싱이 감소(음수)로 본 효과는 부호를 유지
              if (activeOp.payload?.value !== undefined && matchedMod.mod.stat !== "link" && matchedMod.mod.stat !== "debt" && matchedMod.mod.stat !== "mana_backflow" && matchedMod.mod.stat !== "mark" && matchedMod.mod.stat !== "poison_stack" && matchedMod.mod.stat !== "defense_stance") {
                const ov = activeOp.payload.value;
                matchedMod.mod.value = matchedMod.mod.value < 0 && ov > 0 ? -ov : ov;
              }
              // 횟수형(피격 N회 등)은 턴이 아님 (델론즈 '모든 피해 무효화 [피격 3회]' 가 4턴으로 바뀌던 것)
              if (activeOp.payload?.durationValue !== undefined && (activeOp.payload.durationType ?? "turn") === "turn") matchedMod.mod.turns = activeOp.payload.durationValue;
              if (activeOp.targetSide) matchedMod.side = activeOp.targetSide;
              // 편성 조건(마법형 5명 이상 편성 시 등)은 op 의 macroCondition 을 따른다 (원문 파싱이 놓친 경우 보충)
              const mc = activeOp.macroCondition as { type?: string; role?: string; roles?: string[]; minCount?: number } | undefined;
              if (mc?.type === "ally_role_min" && mc.roles?.length) {
                matchedMod.mod.requireAllyRoles = mc.roles.map((r) => ({ role: r.replace(/형$/, ""), minCount: mc.minCount ?? 1 }));
              } else if (mc?.type === "ally_role_min" && mc.role) {
                matchedMod.mod.requireAllyRole = { role: mc.role.replace(/형$/, ""), minCount: mc.minCount ?? 3 };
              }
              // 편집기 [해제 불가] 체크: 값이 있으면 원문 [해제 불가] 판정을 덮는다 (16절 편집값은 엔진에서 더 우선)
              if (typeof activeOp.payload?.unremovable === "boolean") matchedMod.mod.undispellable = activeOp.payload.unremovable;
              matchedMod.targetOverride = mappedTarget.kind;
              matchedMod.targetCount = mappedTarget.count;
              // '주 스킬 대상과 동일 열 적군' op = 주 대상과 같은 열 (op 대상 칸은 '모든 적군 + 같은 열 거르기')
              if (activeOp.targetSide === "enemy" && /같은\s*열|동일\s*열/.test(`${activeOp.targetFilter || ""} ${activeOp.target || ""}`) && /주\s*(?:스킬\s*)?대상/.test(`${activeOp.targetFilter || ""} ${activeOp.target || ""}`)) {
                matchedMod.rowOfMain = true;
              }
              if (matchedMod.mod.timing !== "per_hit") {
                matchedMod.mod.timing = seenDamage ? "after_damage" : "before_damage";
              }
              // 편집기 [N회 부여]: 원문 정규식으로 만든 복제(_xN)를 지우고 op 값만큼 다시 건다
              const times = Number(activeOp.payload?.applyTimes);
              if (Number.isFinite(times) && times >= 1) {
                const baseKey = matchedMod.mod.key.replace(/_x\d+$/, "");
                const list = compiledSpec.appliedModifiers;
                for (let i = list.length - 1; i >= 0; i--) {
                  const k = list[i].mod.key;
                  if (list[i] !== matchedMod && k.startsWith(`${baseKey}_x`) && /^\d+$/.test(k.slice(baseKey.length + 2))) list.splice(i, 1);
                }
                const at = list.indexOf(matchedMod);
                for (let k = 1; k < Math.min(5, Math.floor(times)); k++) {
                  const dup = { ...matchedMod, mod: { ...matchedMod.mod, key: `${baseKey}_x${k + 1}` } };
                  list.splice(at + k, 0, dup);
                  opMatchedMods.add(dup);
                }
              }
            }
          }
        }
        // 피해 op 가 하나도 없고, 시전 op 가 한쪽 편(아군 또는 적군)만 볼 때만 (리나: 아군 버프 + 적 디버프 → 원문 값 유지)
        // 즉시 회복·해제 순서·시전 조건도 op 에서 (C 2단계). 패시브는 시전하지 않으므로 제외
        if ((compiledSpec.slot as string) !== "passive") {
          const castOps = activeOps.filter((o) => isCastTimeOp(o));
          const healOp = castOps.find((o) => o.opKind === "heal" && !/지속\s*회복|흡혈/.test(`${o.name} ${o.coeffOrValue}`) && !/피해량의/.test(o.coeffOrValue || "") && o.payload?.basis !== "damage_ratio");
          // op 에 회복이 없는데 원문에 있으면 op 데이터 빈칸(리나 기본 공격 강화 회복 등) → 5단계에서 채울 때까지 원문 값 유지
          if (healOp) compiledSpec.isImmediateHeal = true;
          // 적 버프 해제·턴제 버프 감소가 피해 op 보다 앞이면 피해 전에 해제
          const iDisp = castOps.findIndex((o) => (o.opKind === "buff_dispel" || o.opKind === "turn_reduce") && o.targetSide === "enemy");
          const iDmg = castOps.findIndex((o) => o.opKind === "damage");
          if (iDisp !== -1 && iDmg !== -1) compiledSpec.dispelBeforeDamage = iDisp < iDmg;
          if (compiledSpec.castPrecondition === "none" || compiledSpec.castPrecondition === "ally_hp_lte_75") {
            compiledSpec.castPrecondition = healOp && iDmg === -1 ? "ally_hp_lte_75" : "none";
          }
        }
        // 확정 치명·약점 (패시브 자리 스킬 '기본 공격(분신)' 도)
        {
          const mainPay = mainDamageOp?.payload;
          if (Number(mainPay?.weakRateBonusPct) >= 100) compiledSpec.isGuaranteedWeak = true;
          if (Number(mainPay?.critRateBonusPct) >= 100) compiledSpec.isGuaranteedCrit = true;
        }
        // 처치 시 연속 발동·쿨타임 초기화, 확정 치명·약점, 생명력 전환도 op 에서 (C 4단계)
        if ((compiledSpec.slot as string) !== "passive") {
          const chainOp = activeOps.find((o) => o.triggerType === "on_kill" && /^callSkill/.test(String(o.payload?.effectName ?? "")));
          if (chainOp) {
            const nameM = (chainOp.coeffOrValue || "").match(/위력으로\s*\[([^\]]+)\]/);
            compiledSpec.chainOnKill = {
              ...compiledSpec.chainOnKill,
              powerScale: (Number(chainOp.payload?.value) || 100) / 100,
              maxChains: Number(chainOp.payload?.amount) || 1,
              ...(nameM ? { targetSkillName: nameM[1].trim() } : {}),
            };
          }
          if (activeOps.some((o) => o.opKind === "cd_shift" && o.triggerType === "on_kill" && Number(o.payload?.amount) <= -999)) compiledSpec.resetCdOnKill = true;
          // 처형: '생명력 N% 이하의 적을 즉시 처형' (상한 공격력 N%, 동일 열 확장은 op 대상이 같은 열)
          const exOp = activeOps.find((o) => o.opKind === "execute" && Number(o.payload?.value) > 0);
          if (exOp) {
            compiledSpec.isExecution = true;
            compiledSpec.executionSpec = {
              ...compiledSpec.executionSpec,
              hpPct: Number(exOp.payload!.value),
              atkCapPct: Number(exOp.payload?.executeAtkCapPct) || 120,
              ...(/같은\s*열|동일\s*열/.test(`${exOp.target ?? ""} ${exOp.coeffOrValue ?? ""}`) ? { expandToTargetRow: true } : {}),
            };
          }
          // 처치 시 아군 부활 (브란즈&브란셀): on_kill 부활 op + 같은 때 무효화 op
          const rkOp = activeOps.find((o) => o.opKind === "revive" && o.triggerType === "on_kill" && (Number(o.payload?.value) > 0 || o.payload?.reviveState === "불사"));
          if (rkOp) {
            const rkImm = rkOp.payload?.reviveState === "불사" ? Number(rkOp.payload?.durationValue) || 2 : undefined;
            const nuOp = activeOps.find((o) => o.triggerType === "on_kill" && /피해\s*무효화/.test(String(o.payload?.effectName ?? "")));
            const roleM = (rkOp.coeffOrValue || "").match(/(공격|마법|방어|지원|만능)형\s*(\d+)명\s*이상/);
            compiledSpec.reviveOnKill = {
              ...compiledSpec.reviveOnKill,
              hpRatio: rkImm ? compiledSpec.reviveOnKill?.hpRatio ?? 0.01 : Number(rkOp.payload!.value) / 100,
              count: rkOp.targetCount ?? compiledSpec.reviveOnKill?.count ?? 1,
              ...(rkImm ? { immortalityTurns: rkImm } : {}),
              ...(nuOp && Number(nuOp.payload?.value) > 0 ? { nullifyHits: Number(nuOp.payload!.value) } : {}),
              ...(roleM ? { requireAllyRoleAtStart: { role: roleM[1], minCount: Number(roleM[2]) } } : {}),
            };
          }
          // 처치 시 부활한 아군에게 거는 효과 (이브 '사망한 단일 아군 - 효과 저항 증가·물리 공격력 증가'): 대상 칸 dead_allies
          if (rkOp) {
            for (const bo of activeOps.filter((o) => o.triggerType === "on_kill" && o.targetSelector === "dead_ally" && o.opKind === "stat_mod")) {
              const lbl = String(bo.payload?.effectName ?? bo.name).replace(/^-/, "").trim();
              const ex = compiledSpec.appliedModifiers.find((m) => m.mod.label.replace(/\s+/g, "") === lbl.replace(/\s+/g, "") && m.side === "ally");
              if (ex) { ex.targetOverride = "dead_allies"; ex.targetCount = bo.targetCount ?? 1; continue; }
              const fb = opTemplateModifier(bo, bo.name, { kind: "dead_allies", count: bo.targetCount ?? 1 }, true, true, compiledSpec.attackType);
              if (fb) { fb.targetOverride = "dead_allies"; fb.targetCount = bo.targetCount ?? 1; compiledSpec.appliedModifiers.push(fb); opMatchedMods.add(fb); }
            }
          }
          // 사망 아군 부활 스킬 (로지·유이·카린·클레미스 각성): 시전 부활 op. 대상 = 사망 아군 N명, 사망 아군이 있어야 시전
          const revOps = activeOps.filter((o) => o.opKind === "revive" && isCastTimeOp(o) && o.targetSide === "ally");
          if (revOps.length) {
            const plainRev = revOps.filter((o) => !o.payload?.reviveState && Number(o.payload?.value) > 0);
            if (plainRev.length) compiledSpec.reviveHpRatio = Math.max(...plainRev.map((o) => Number(o.payload!.value))) / 100;
            compiledSpec.reviveMaxCount = Math.max(...revOps.map((o) => o.targetCount ?? 1));
            const allyCast = activeOps.filter((o) => isCastTimeOp(o) && o.targetSide === "ally" && o.opKind === "survival");
            if (allyCast.some((o) => String(o.payload?.effectName ?? "") === "권능")) compiledSpec.reviveWithAuthority = true;
            const imRev = revOps.find((o) => o.payload?.reviveState === "불사");
            if (imRev) {
              const imS = allyCast.find((o) => String(o.payload?.effectName ?? "") === "불사");
              compiledSpec.reviveWithImmortalityTurns = Number(imS?.payload?.durationValue) || Number(imRev.payload?.durationValue) || 2;
            }
            // 불사 부활 op 의 대상 형(클레미스 '사망 한 대상이 공격형, 마법형일 경우 불사 상태로 부활')
            if (imRev && plainRev.length) {
              const roles = [...String(imRev.targetFilter ?? "").matchAll(/(공격|마법|방어|지원|만능)형/g)].map((m) => m[1]);
              if (roles.length) compiledSpec.reviveImmortalRoles = roles;
            }
            // '부활 시 / 불사 발동 시 행동 제어 면역' = 살아난 아군에게만 (산 아군에게 걸던 것 수정, 사용자 2026-12-06)
            const ccOp = allyCast.find((o) => String(o.payload?.effectName ?? "").replace(/\s+/g, "") === "행동제어면역");
            if (ccOp) {
              compiledSpec.reviveCcImmuneTurns = Number(ccOp.payload?.durationValue) || 2;
              compiledSpec.appliedModifiers = compiledSpec.appliedModifiers.filter((m) => !(m.side === "ally" && m.mod.label.replace(/\s+/g, "") === "행동제어면역"));
            }
            if (!mainDamageOp) {
              compiledSpec.targetKind = "dead_allies";
              compiledSpec.targetCount = compiledSpec.reviveMaxCount;
            }
            compiledSpec.castPrecondition = "ally_revivable";
          }
          // 적 쿨타임 증가의 확률·대상 상태 조건 (값 칸 increaseEnemyCdSec 와 같은 op)
          const cdUpOp = activeOps.find((o) => o.opKind === "cd_shift" && o.targetSide === "enemy" && Number(o.payload?.amount) > 0 && Number(o.payload?.amount) === compiledSpec.increaseEnemyCdSec);
          if (cdUpOp && ((cdUpOp.chancePct ?? 100) < 100 || cdUpOp.payload?.requireTargetStatus)) {
            compiledSpec.increaseEnemyCdReq = {
              ...compiledSpec.increaseEnemyCdReq,
              ...(cdUpOp.payload?.requireTargetStatus ? { name: String(cdUpOp.payload.requireTargetStatus) } : {}),
              chance: cdUpOp.chancePct ?? 100,
            };
          }
          // '피해량의 N% 만큼 생명력 회복' (카르마): 회복 op basis damage_ratio
          const dhOp = activeOps.find((o) => o.opKind === "heal" && o.payload?.basis === "damage_ratio" && Number(o.payload?.value) > 0);
          if (dhOp) compiledSpec.damageHealAllies = { ...compiledSpec.damageHealAllies, pct: Number(dhOp.payload!.value) };
          // '피해 대상이 1명 줄어들 때마다 N% 피해량 증가' (여포)
          const fewOp = activeOps.find((o) => Number(o.payload?.perFewerTargetPct) > 0 || /대상이\s*1명\s*줄어들\s*때마다/.test(o.coeffOrValue || ""));
          if (fewOp) compiledSpec.dmgUpPerFewerTargetPct = Number(fewOp.payload?.perFewerTargetPct ?? fewOp.payload?.value) || compiledSpec.dmgUpPerFewerTargetPct;
          const hcOps = activeOps.filter((o) => o.opKind === "hp_conversion" && Number(o.payload?.value) > 0);
          const hcVals = [...new Set(hcOps.map((o) => Number(o.payload!.value)))];
          if (hcVals.length === 1) {
            const hc = hcOps[0];
            const roleM = (hc.coeffOrValue || "").match(/(공격|마법|방어|지원|만능)형\s*영웅이?\s*(\d+)명\s*이상/);
            compiledSpec.hpConversion = {
              ...compiledSpec.hpConversion,
              targetPct: hcVals[0],
              ...(hc.payload?.requireTargetStatus === "마법 취약" ? { requireTargetStat: "magic_vuln_pct" } : {}),
              ...(roleM ? { requireAllyRoleAtStart: { role: roleM[1], minCount: Number(roleM[2]) } } : {}),
            } as CompiledSkillSpec["hpConversion"];
          }
        }
        // 피해 op 가 없는 스킬의 대상 칸 = 첫 시전 op 의 대상 (편이 섞여도 첫 op 기준, 원문 첫 머리줄과 같은 순서)
        if (!mainDamageOp && !anyDamageOp && firstCastTarget?.kind) {
          compiledSpec.targetKind = firstCastTarget.kind as CompiledSkillSpec["targetKind"];
          compiledSpec.targetCount = firstCastTarget.count;
        }
        // op 가 기준 (C 1단계, 2026-12-06): 원문 해석이 만든 효과 중 같은 이름 op 가 하나도 없는 것은 버린다
        // (예: '약점 공격 피해량 증가' 줄에서 생기던 가짜 '피해량 증가 20'). 이름이 같은 op 가 있으면 다른 실행기 몫이라 그대로 둔다
        {
          const nk2 = (x: string) => x.replace(/\s+/g, "").replace(/^-/, "").replace(/[\[\]]/g, "").replace(/^표식:/, "").replace(/^모든/, "").replace(/\d+중첩$/, "");
          const opNames = new Set<string>();
          for (const o of rawOps) {
            const h = hydrateMicroOpV2(o);
            opNames.add(nk2(h.name || ""));
            if (h.payload?.effectName) opNames.add(nk2(String(h.payload.effectName)));
            for (const v of h.variants ?? []) opNames.add(nk2(v.name || ""));
          }
          compiledSpec.appliedModifiers = compiledSpec.appliedModifiers.filter(
            (m) => opMatchedMods.has(m) || opNames.has(nk2(m.mod.label)) || [...opNames].some((n) => n.endsWith(nk2(m.mod.label)) && /면역$/.test(n))
          );
        }
        // op 로 만든 효과의 대상이 주 피해 대상과 같으면 대상 칸을 비움 = 스킬이 고른 그 대상에게 (원문 경로와 같음).
        // 전엔 'single_enemy' 를 따로 다시 골라 표식 우선 대상(칼 헤론 전뢰의 표식) 대신 다른 적에게 감전이 걸렸음
        {
          const md = activeOps.find((o) => o.opKind === "damage" && isCastTimeOp(o));
          if (md) {
            const mt = v2TargetToSelectorKind(md.targetSide, md.targetSelector, md.targetCount);
            for (const m of compiledSpec.appliedModifiers)
              if (opCreatedMods.has(m) && m.side === md.targetSide && m.targetOverride === mt.kind && m.targetCount === mt.count && !m.rowOfMain) {
                delete m.targetOverride;
                delete m.targetCount;
              }
          }
        }
        compiledSpec.microOps = activeOps;
        compiledSpec.effectDetails = effectDetailsOfOps(rawOps);
        // DB 스킬 효과 제목 추출 (중복 제거, 순서 유지, 영웅 이름 하드코딩 없음, 내부 엔진 op 제외)
        {
          const titles: string[] = [];
          const seen = new Set<string>();
          const pushTitle = (rawTitle?: string | null) => {
            if (!rawTitle) return;
            const cleaned = rawTitle
              .replace(/^[-•·↳\s]+/, "")
              .replace(/^\[(.*)\]$/, "$1")
              .trim();
            if (!cleaned) return;
            // 내부 엔진 op 이름(영문/snake_case/camelCase) 및 시전 전제조건 문구 제외
            if (/[a-zA-Z_]/.test(cleaned)) return;
            if (/(?:있어야\s*사용|사용\s*가능)/.test(cleaned)) return;
            if (/^(?:피해|데미지|물리\s*피해|마법\s*피해|추가\s*피해|효과)$/.test(cleaned)) return;
            if (!seen.has(cleaned)) {
              seen.add(cleaned);
              titles.push(cleaned);
            }
          };
          for (const op of activeOps) {
            // 내부 엔진 흐름 op (예: passive_trigger: callSkill) 제외
            if (op.opKind === "passive_trigger") continue;
            if (op.opKind === "damage" || op.opKind === "conditional_bonus_damage") {
              if (op.payload?.piercing) pushTitle("관통");
              if (op.payload?.ignoreDefensePct && op.payload.ignoreDefensePct > 0) pushTitle("방어 무시");
              continue;
            }
            pushTitle(typeof op.payload?.effectName === "string" ? op.payload.effectName : op.name);
          }
          if (titles.length > 0) {
            compiledSpec.effectTitles = titles;
          }
        }
        // '방어 무시 효율 증가 N%' (백룡 6초월) = 방어 무시 % 가 N 으로 바뀜. DB op 값보다 우선
        if (condScan.ignoreDefOverride !== undefined) compiledSpec.ignoreDefensePct = condScan.ignoreDefOverride;
      }
    } catch {
      // fallback to text-parsed spec
    }
  }

  if (!compiledSpec.effectTitles || compiledSpec.effectTitles.length === 0) {
    const titles: string[] = [];
    const seen = new Set<string>();
    const pushTitle = (t?: string) => {
      if (!t) return;
      const cleaned = t
        .replace(/^[-•·↳\s]+/, "")
        .replace(/^\[(.*)\]$/, "$1")
        .trim();
      if (!cleaned || /[a-zA-Z_]/.test(cleaned) || /(?:있어야\s*사용|사용\s*가능)/.test(cleaned)) return;
      if (!seen.has(cleaned)) {
        seen.add(cleaned);
        titles.push(cleaned);
      }
    };
    if (compiledSpec.isPenetrate) pushTitle("관통");
    if (compiledSpec.ignoreDefensePct > 0) pushTitle("방어 무시");
    if (compiledSpec.reviveHpRatio && compiledSpec.reviveHpRatio > 0) pushTitle("부활");
    if (compiledSpec.isImmediateHeal || (compiledSpec.healCoeff ?? 0) > 0) pushTitle("생명력 회복");
    if (compiledSpec.shieldCoeff && compiledSpec.shieldCoeff > 0) pushTitle("보호막");
    if (compiledSpec.dispelEnemyBuffCount > 0) pushTitle("버프 해제");
    if (compiledSpec.dispelAllyDebuffCount > 0) pushTitle("디버프 해제");
    if (compiledSpec.reduceEnemyBuffTurns > 0) pushTitle("턴제 버프 감소");
    for (const am of compiledSpec.appliedModifiers) {
      pushTitle(am.mod.label);
    }
    if (titles.length > 0) {
      compiledSpec.effectTitles = titles;
    }
  }

  // 중첩 소모 추가 피해 (스니퍼 사냥술·에스파다 마력 정화, 사용자 2026-12-05): N개 모였을 때만 소모하고 대상 최대 생명력 % 추가 피해
  {
    const cm = activeText.match(/\[?([가-힣][가-힣\s]*?)\]?\s*(?:을|를)\s*(\d+)개\s*(?:우선\s*)?소모하여\s*대상\s*최대\s*생명력(?:의)?\s*(\d+(?:\.\d+)?)%(?:의)?\s*추가\s*피해\s*\(([^)]*)\)/);
    const km = !cm
      ? activeText.match(/\[?([가-힣][가-힣\s]*?)\]?\s*(?:을|를)\s*(\d+)개\s*(?:우선\s*)?소모하여\s*(각\s*공격마다\s*)?([^\n]*?)추가\s*피해/)
      : null;
    if (km) {
      const a = km[4].match(/공격력의\s*(\d+(?:\.\d+)?)%/);
      const d = km[4].match(/방어력의\s*(\d+(?:\.\d+)?)%/);
      if (a || d)
        compiledSpec.stackConsumeBonus = {
          effect: km[1].trim(),
          need: Number(km[2]),
          targetMaxHpPct: 0,
          capAtkPct: 100,
          atkPct: a ? Number(a[1]) : 0,
          defPct: d ? Number(d[1]) : 0,
          everyHit: Boolean(km[3]),
        };
    }
    if (cm) {
      const capM = cm[4].match(/([\d,]+)%\s*제한/);
      let pct = Number(cm[3]);
      for (const ln of activeLines) {
        const um = ln.match(/피해량\s*상승\s*:\s*대상\s*최대\s*생명력(?:의)?\s*(\d+(?:\.\d+)?)%/);
        if (um) pct = Number(um[1]);
      }
      compiledSpec.stackConsumeBonus = { effect: cm[1].trim(), need: Number(cm[2]), targetMaxHpPct: pct, capAtkPct: capM ? Number(capM[1].replace(/,/g, "")) : 100 };
      // 주 피해 줄에 최대 생명력 계수가 없으면, 초월 '피해량 상승 : 대상 최대 생명력' 이 주 피해에 잘못 붙은 것 → 뺌
      const mainHasHp = activeLines.some((ln) => /^-\s*/.test(ln) && !/소모하여|피해량\s*상승/.test(ln) && /최대\s*생명력/.test(ln) && /피해/.test(ln));
      if (!mainHasHp) compiledSpec.targetMaxHpCoeffPerHit = 0;
      compiledSpec.targetMaxHpAtkCap = compiledSpec.stackConsumeBonus.capAtkPct / 100;
    }
    const bm = activeText.match(/출혈\s*폭발\s*(\d+(?:\.\d+)?)%\s*피해\s*\[최대\s*(\d+)개\]/);
    if (bm) {
      let pct = Number(bm[1]);
      for (const ln of activeLines) {
        const um = ln.match(/출혈\s*폭발\s*위력\s*(\d+(?:\.\d+)?)%/);
        if (um) pct = Number(um[1]);
      }
      compiledSpec.bleedExplode = { pct, max: Number(bm[2]) };
    }
  }

  // 아군 쿨타임 감소 대상: 원문 머리줄로 정함 ('자신' / '자신, 공격력이 가장 높은 아군' / '자신, 아군 후열 2명'),
  // 무한의 탑·시련의 탑 한정 줄(벨리카)은 PVP 에서 빼기
  if (compiledSpec.reduceAllyCdSec > 0 && compiledSpec.reduceAllyCdSec < 999) {
    let head = "";
    let pveOnly = false;
    let pvp = false;
    let pveHead = false;
    for (const ln of activeLines) {
      if (/^(스킬\s*강화|\d+초월)\s*효과/.test(ln)) continue;
      if (/^부가효과/.test(ln)) break;
      if (!ln.startsWith("-") && !ln.startsWith("*")) { head = ln; pveHead = false; continue; }
      if (ln.startsWith("*")) { if (/무한의\s*탑|시련의\s*탑/.test(ln)) pveHead = true; continue; }
      if (!/쿨타임\s*감소/.test(ln) || /처치\s*시|효과\s*(상승|추가)\s*:\s*스킬\s*쿨타임\s*감소\s*효과/.test(ln) && !/\d+초/.test(ln)) continue;
      if (pveHead || /무한의\s*탑|시련의\s*탑/.test(ln)) { pveOnly = true; continue; }
      if (/효과\s*상승/.test(ln)) continue;
      pvp = true;
      if (/^자신$/.test(head.trim())) compiledSpec.reduceCdSelfOnly = true;
      else if (/자신\s*,/.test(head)) {
        compiledSpec.reduceCdSelfOnly = false;
        const bm = head.match(/후열\s*(\d+)명/);
        if (/공격력이\s*가장\s*높은\s*아군/.test(head)) compiledSpec.reduceCdExtra = { kind: "highest_atk", count: 1 };
        else if (bm) compiledSpec.reduceCdExtra = { kind: "back_row", count: Number(bm[1]) };
      }
    }
    if (pveOnly && !pvp) compiledSpec.reduceAllyCdSec = 0;
  }

  if (compiledSpec.microOps?.length) applyOpSkillFields(compiledSpec, compiledSpec.microOps);
  return compiledSpec;
}

/** op payload.basis → 엔진 회복·보호막 기준 칸 (C 2단계, 2026-12-06). 모르는 값이면 undefined (원문 해석 값 유지) */
function opBasisToSpec(basis: unknown, heal: boolean): string | undefined {
  switch (basis) {
    case "atk":
    case "phys_atk":
    case "magic_atk":
      return "caster_atk";
    case "def":
      return "caster_def";
    case "caster_max_hp":
      return "caster_max_hp";
    case "target_max_hp":
      return heal ? "target_max_hp" : undefined;
    default:
      return undefined;
  }
}

/**
 * 원문 해석(appliedModifiers)에 짝이 없는 시전 op → 엔진 효과. 엔진에 칸(stat)이 있는 일반 효과만.
 * 조건이 붙은 글(…마다·비례·경우·보유 시)은 다른 실행기가 맡으므로 제외.
 */
const OP_ONLY_EFFECTS: Record<string, { stat: string; kind: "buff" | "debuff" | "dot"; sign: 1 | -1; flag?: boolean }> = {
  중독: { stat: "venom", kind: "dot", sign: 1 },
  도발: { stat: "taunt", kind: "buff", sign: 1, flag: true },
  집중공격: { stat: "focus_target", kind: "debuff", sign: 1, flag: true },
  빗나감확률증가: { stat: "miss_rate_pct", kind: "debuff", sign: 1 },
  혼란: { stat: "confusion", kind: "debuff", sign: 1 },
  약점공격피해량증가: { stat: "weak_dmg_up_pct", kind: "buff", sign: 1 },
  감쇄: { stat: "dr_pct", kind: "buff", sign: 1 },
  효과적용확률감소: { stat: "effect_apply_pct", kind: "debuff", sign: -1 },
  효과적용확률증가: { stat: "effect_apply_pct", kind: "buff", sign: 1 },
  방어무시효율증가: { stat: "def_ignore_pct", kind: "buff", sign: 1 },
  물리피해량증가: { stat: "phys_dmg_up_pct", kind: "buff", sign: 1 },
  마법피해량증가: { stat: "magic_dmg_up_pct", kind: "buff", sign: 1 },
  흡혈: { stat: "lifesteal_pct", kind: "buff", sign: 1 },
  치명타피해감소: { stat: "crit_dmg_pct", kind: "debuff", sign: -1 },
};
const OP_TEMPLATE_ON = true;
/** 초월 variant 로 글이 바뀐 op 의 원래 글 (효과 이름 확인용) */
const OP_BASE_TEXT = new WeakMap<object, string>();
/**
 * 효과 이름 → 엔진 효과 틀 (원문 해석과 같은 표: CC_PAIRS·DOT_PAIRS·STAT_BUFF_PAIRS + 단순 효과).
 * op 에서 효과를 만들 때 쓴다 (C 5단계). 수치는 op 값, 없으면 표 기본값.
 */
type EffectTemplate = { stat: string; kind: "buff" | "debuff" | "dot" | "cc" | "hot"; label: string; value: number; signed?: boolean; extra?: Record<string, unknown>; turns99?: boolean };
const SIMPLE_EFFECTS: Record<string, Omit<EffectTemplate, "label">> = {
  영멸: { stat: "eternal_death", kind: "debuff", value: -1 },
  회복불가: { stat: "heal_block", kind: "debuff", value: -1 },
  버프차단: { stat: "buff_block", kind: "debuff", value: -1 },
  위장: { stat: "camouflage", kind: "buff", value: 1 },
  모든피해면역: { stat: "all_immunity", kind: "buff", value: 1 },
  물리피해면역: { stat: "phys_immunity", kind: "buff", value: 1 },
  마법피해면역: { stat: "magic_immunity", kind: "buff", value: 1 },
  행동제어면역: { stat: "cc_immunity", kind: "buff", value: 1 },
  폭탄: { stat: "bomb", kind: "debuff", value: 1, signed: true },
  수호령: { stat: "guardian_spirit", kind: "buff", value: 1 },
  마력역류: { stat: "mana_backflow", kind: "debuff", value: 1 },
};
function effectTemplateFromName(name0: string, txt = ""): EffectTemplate | undefined {
  const name = name0.replace(/^-/, "").replace(/^\[|\]$/g, "").replace(/\s*\d+\s*중첩$/, "").trim();
  let n = name.replace(/\s+/g, "");
  // op 이름 '피해 면역' 은 글이 종류를 말함 (모든·물리·마법 피해 면역)
  if (n === "피해면역") n = /물리\s*피해\s*면역/.test(txt) ? "물리피해면역" : /마법\s*피해\s*면역/.test(txt) ? "마법피해면역" : "모든피해면역";
  // 오라는 원문 경로처럼 op 수치(고정 공격력 %)를 값으로도 둔다
  for (const [re, stat, label] of CC_PAIRS) if (label.replace(/\s+/g, "") === n) return { stat, kind: "cc", label, value: stat === "deep_sleep" ? 30 : stat === "sleep" ? 7 : 1, ...(stat === "aura" ? { signed: true } : {}) };
  for (const [, stat, label, coeff] of DOT_PAIRS) if (label === n) return { stat, kind: "dot", label, value: coeff * 100, signed: true };
  for (const [kName, stat, fb] of STAT_BUFF_PAIRS) {
    const lbl = kName === "피해량 감소" ? "모든 피해량 감소" : kName;
    if (lbl.replace(/\s+/g, "") === n || (kName !== "피해량 감소" && kName.replace(/\s+/g, "") === n.replace(/^모든/, "") && kName !== "피해량 증가"))
      return { stat, kind: stat.includes("vuln") ? (fb > 0 ? "debuff" : "buff") : fb < 0 ? "debuff" : "buff", label: lbl, value: fb, signed: true };
  }
  if (n === "피해량증가" || n === "모든피해량증가") return { stat: "dmg_up_pct", kind: "buff", label: "피해량 증가", value: 20, signed: true };
  const simple = SIMPLE_EFFECTS[n];
  if (simple) return { ...simple, label: { 모든피해면역: "모든 피해 면역", 물리피해면역: "물리 피해 면역", 마법피해면역: "마법 피해 면역" }[n] ?? name };
  const mk = name.match(/^표식\s*:\s*(.+)$/);
  if (mk) return { stat: "mark", kind: "debuff", label: `표식: ${mk[1].trim()}`, value: 1, extra: { key: `mark_${mk[1].trim()}` } };
  if (n === "지속회복") return { stat: "continuous_heal", kind: "hot", label: "지속 회복", value: 15, signed: true };
  if (n === "링크") return { stat: "link", kind: "buff", label: "링크", value: 20, signed: true };
  if (n === "피해무효화" || n === "모든피해무효화") return { stat: "nullify", kind: "buff", label: "피해 무효화", value: 1, turns99: true };
  // 중첩·횟수형 고유 효과 (원문 경로와 같은 칸): 수치는 opTemplateModifier 가 op 에서 채움
  if (n === "방어자세") return { stat: "defense_stance", kind: "buff", label: "방어자세", value: 1, turns99: true };
  if (n === "독축적") return { stat: "poison_stack", kind: "debuff", label: "독 축적", value: 1, turns99: true };
  if (n === "악성채무") return { stat: "debt", kind: "debuff", label: "악성 채무", value: 4, turns99: true };
  if (n === "수정결정") return { stat: "crystal", kind: "debuff", label: "수정 결정", value: 6, turns99: true, extra: { crystalFixedDmg: 2435, crystalCdIncSec: 14 } };
  if (n === "수정공명") return { stat: "crystal_resonance", kind: "debuff", label: "수정 공명", value: 4, extra: { turns: 1 } };
  return undefined;
}

/** 효과 틀이 있는 op → 엔진 효과 (조건 글이 붙은 op 는 다른 실행기 몫이라 제외) */
/** op 대상 칸 '아군(공격형, 마법형)'·'(자신 제외)' → 그 형 아군만 (원문 머리줄 해석과 같은 칸) */
function withOpRoles<T extends CompiledSkillSpec["appliedModifiers"][number] | undefined>(op: import("./simTypes").EditableMicroOp, m: T): T {
  if (!m) return m;
  const pd = (op.payload as { perDispelled?: string } | undefined)?.perDispelled;
  if (pd === "buff") m.mod.perDispelledBuff = true;
  if (pd === "debuff") m.mod.perDispelledDebuff = true;
  const f = `${op.targetFilter || ""} ${op.target || ""}`;
  // '주 스킬 대상과 동일 열 적군' (파이·스파이크)
  if (op.targetSide === "enemy" && /같은\s*열|동일\s*열/.test(f) && /주\s*(?:스킬\s*)?대상/.test(f)) m.rowOfMain = true;
  if (op.targetSide !== "ally") return m;
  const roles = [...new Set([...f.matchAll(/(공격|마법|방어|지원|만능)형/g)].map((x) => x[1]))];
  if (roles.length) Object.assign(m, { targetRoles: roles, ...(/자신\s*제외/.test(f) ? { excludeSelf: true } : {}) });
  return m;
}
/** 지속이 '[피격 N회]' 인 효과의 N (op 칸 durationType count 우선, 없으면 op 글) */
function countHitsOf(pay: { durationType?: string; durationValue?: number | string }, hitsM: RegExpMatchArray | null): number | undefined {
  if (pay.durationType === "count" && Number(pay.durationValue) > 0) return Number(pay.durationValue);
  if (pay.durationType === "always" || (pay.durationType === "turn" && pay.durationValue)) return undefined;
  return hitsM ? Number(hitsM[1]) : undefined;
}

function opTemplateModifier(
  op: import("./simTypes").EditableMicroOp,
  name: string,
  mapped: { kind: string; count: number },
  seenDamage: boolean,
  inWatch: boolean,
  attackType: SimAttackType
): CompiledSkillSpec["appliedModifiers"][number] | undefined {
  const txt = op.coeffOrValue || "";
  const t = effectTemplateFromName(name, txt);
  if (!t) return undefined;
  // 글에 효과 이름이 없는 op 는 분해 실수 (미스트 '즉사 … (공포 상태일 경우 …)' 줄에서 나온 '공포' op)
  const nTxt = txt.replace(/\([^)]*\)/g, "").replace(/[\s\[\]]+/g, "");
  const nLbl = t.label.replace(/^표식:\s*/, "").replace(/[\s\[\]]+/g, "").replace(/^모든/, "");
  const baseTxt = (OP_BASE_TEXT.get(op) ?? txt).replace(/\([^)]*\)/g, "").replace(/[\s\[\]]+/g, "");
  if (nTxt && !nTxt.includes(nLbl) && !baseTxt.includes(nLbl) && !(t.stat === "nullify" && /무효화/.test(nTxt)) && !(t.stat === "dmg_up_pct" && /피해량/.test(nTxt))) return undefined;
  const perHit = Boolean(op.payload?.perHit) || /^각\s*공격\s*마다/.test(txt);
  // 괄호 안 글은 조건이 아님 (편성 조건은 macroCondition, '(대상이 공포 상태일 경우 해제 불가 …)' 는 부가 설명)
  const core = txt.replace(/\([^)]*\)/g, "").replace(/^각\s*공격\s*마다/, "");
  const pay = op.payload || {};
  // 대상 상태 조건은 효과에 requireTargetStatus 로 (괄호 밖 조건 글일 때만)
  const baseCore = (OP_BASE_TEXT.get(op) ?? txt).replace(/\([^)]*\)/g, "");
  // 조건 글이 괄호 안에만 있으면(미스트 '(대상이 공포 상태일 경우 해제 불가 …)') 조건 아님. 그 밖에는 op 칸을 따름
  const parenOnlyReq = /\([^)]*(?:상태일|이상일)\s*경우[^)]*\)/.test(OP_BASE_TEXT.get(op) ?? txt) && !/상태일\s*경우|중첩\s*이상|대상에게/.test(`${core} ${baseCore}`);
  const reqRaw = typeof pay.requireTargetStatus === "string" && !parenOnlyReq ? pay.requireTargetStatus : undefined;
  const reqM = reqRaw?.match(/^(.+?)\s*(\d+)\s*중첩\s*이상$/);
  const req = reqRaw ? (reqM ? { name: reqM[1].replace(/[\[\]]/g, "").trim(), minStacks: Number(reqM[2]) } : { name: reqRaw.replace(/[\[\]]/g, "").trim(), minStacks: 1 }) : undefined;
  // '대상의 현재 생명력이 N% 이상일 경우' 는 엔진 칸(minTargetHpPct)이 있음 (윤건 오라)
  const minHpM = core.match(/현재\s*생명력이\s*(\d+)%\s*이상일\s*경우\s*,?/);
  const coreNoReq0 = req ? core.replace(/^.*?(?:상태일\s*경우|보유\s*중이면|대상에게)\s*,?/, "") : core;
  const coreNoReq = minHpM ? coreNoReq0.replace(/^.*?현재\s*생명력이\s*\d+%\s*이상일\s*경우\s*,?/, "") : coreNoReq0;
  // 부활 스킬의 '불사 발동 시 / 부활 시 X' 는 부활시킨 대상에게 거는 효과 (클레미스 각성 구원의 힘)
  const coreNoRev = coreNoReq.replace(/^(?:불사\s*발동|부활)\s*시\s*/, "");
  const CONDW = /마다|비례|경우|보유\s*시|발동\s*시|상태일|상태인/;
  // 초월·강화 줄('효과 변경 : 화상이 턴마다 … [용염]으로 변경')은 바뀐 내용 설명: 본래 줄에도 조건 글이 있을 때만 조건으로 봄
  const isChangeLine = OP_BASE_TEXT.has(op) && /^[^:\[]{2,10}:/.test(txt);
  if (!inWatch && !pay.atkBelowCaster && CONDW.test(coreNoRev) && !(isChangeLine && !CONDW.test((OP_BASE_TEXT.get(op) ?? "").replace(/\([^)]*\)/g, "").replace(/^각\s*공격\s*마다/, "")))) return undefined;
  const mc = op.macroCondition as { type?: string; role?: string; roles?: string[]; minCount?: number } | undefined;
  let value = t.value;
  const hitsM = (OP_BASE_TEXT.get(op) ?? txt).match(/피격\s*(\d+)회/);
  if (t.stat === "nullify") value = Number(pay.value ?? pay.durationValue ?? (hitsM?.[1] ?? 1));
  else if (t.stat === "defense_stance" || t.stat === "poison_stack")
    value = Number(pay.stacksPerApply ?? (name.match(/(\d+)\s*중첩/) ?? txt.match(/(\d+)\s*중첩(?!\s*\])/))?.[1] ?? 1);
  else if (t.stat === "debt" || t.stat === "crystal") value = Number((pay.durationType === "count" ? pay.durationValue : undefined) ?? hitsM?.[1] ?? t.value);
  else if (t.stat === "crystal_resonance") value = Number(pay.amount ?? t.value);
  else if (t.signed && pay.value !== undefined && Number(pay.value)) value = (t.value < 0 ? -1 : 1) * Math.abs(Number(pay.value));
  // op 에 지속 턴이 비어 있으면 op 글의 '[N턴 지속]' (녹스 각성 즉사)
  const txtTurns = (OP_BASE_TEXT.get(op) ?? txt).match(/\[(\d+)턴\s*지속\]/);
  // 지속 턴이 없는 '[최대 N중첩]' 효과(아일린 방어력 감소·받는 회복량 감소 등) = 턴으로 안 사라짐(상시, 사용자 2026-12-08). 예전 기본 2턴
  const stackNoTurn = /최대\s*\d+\s*중첩/.test(OP_BASE_TEXT.get(op) ?? txt) && !/\d+\s*턴/.test(OP_BASE_TEXT.get(op) ?? txt);
  const turns = t.turns99 ? 99 : (pay.durationType ?? "turn") === "turn" && pay.durationValue ? Number(pay.durationValue) : pay.durationType === "always" ? 99 : txtTurns ? Number(txtTurns[1]) : stackNoTurn ? 99 : 2;
  const stacksM = txt.match(/최대\s*(\d+)중첩/);
  return {
    side: (op.targetSide ?? "enemy") as CompiledSkillSpec["appliedModifiers"][number]["side"],
    targetOverride: mapped.kind as CompiledSkillSpec["appliedModifiers"][number]["targetOverride"],
    targetCount: mapped.count,
    mod: {
      key: `${t.stat}_op_${op.id}`,
      label: t.label,
      kind: t.kind,
      stat: t.stat,
      value,
      turns,
      baseChance: op.chancePct ?? 100,
      // 지속 회복은 시점 없음 (원문 경로와 같음)
      timing: t.kind === "hot" ? undefined : perHit ? "per_hit" : seenDamage && !minHpM && t.stat !== "aura" ? "after_damage" : "before_damage",
      ...(t.kind === "dot" ? { dotBasis: t.stat === "instant_death" ? ("target_current_hp_pct" as const) : ("atk_pct" as const), dotAttackType: attackType } : {}),
      ...(t.stat === "aura" ? { auraFixedAtkPct: Number(pay.value ?? 15) } : {}),
      ...(pay.maxStacks || stacksM ? { maxStacks: Number(pay.maxStacks ?? stacksM![1]) } : {}),
      ...(typeof pay.unremovable === "boolean" ? { undispellable: pay.unremovable } : t.stat === "nullify" ? { undispellable: true } : {}),
      ...(req ? { requireTargetStatus: req } : {}),
      ...(minHpM ? { minTargetHpPct: Number(minHpM[1]) } : {}),
      ...(mc?.type === "ally_role_min" && mc.roles?.length
        ? { requireAllyRoles: mc.roles.map((r) => ({ role: r.replace(/형$/, ""), minCount: mc.minCount ?? 1 })) }
        : mc?.type === "ally_role_min" && mc.role ? { requireAllyRole: { role: mc.role.replace(/형$/, ""), minCount: mc.minCount ?? 3 } } : {}),
      ...(t.stat === "crystal" ? { crystalHits: value } : {}),
      ...(t.extra ?? {}),
      // '[피격 N회]' 지속 (감쇄 등, 사용자 2026-12-08): 턴 대신 피격 횟수로 사라짐. 수정 결정·악성 채무·무효화는 value 가 횟수라 따로
      ...(countHitsOf(pay, hitsM) && !["nullify", "debt", "crystal"].includes(t.stat) ? { turns: 99, countHits: countHitsOf(pay, hitsM) } : {}),
    } as CompiledSkillSpec["appliedModifiers"][number]["mod"],
  };
}

function opOnlyModifier(
  op: import("./simTypes").EditableMicroOp,
  name: string,
  mapped: { kind: string; count: number },
  seenDamage: boolean,
  inWatch = false,
  attackType: SimAttackType = "physical"
): CompiledSkillSpec["appliedModifiers"][number] | undefined {
  const def = OP_ONLY_EFFECTS[name.replace(/\s+/g, "")];
  if (!def) return OP_TEMPLATE_ON ? opTemplateModifier(op, name, mapped, seenDamage, inWatch, attackType) : undefined;
  const txt = op.coeffOrValue || "";
  const perHit = Boolean(op.payload?.perHit) || /^각\s*공격\s*마다/.test(txt);
  // 감시표 합성 스킬(발동 조건은 감시표가 이미 확인)은 조건 글이 있어도 됨
  if (!inWatch && /마다|비례|경우|보유\s*시|발동\s*시/.test(txt.replace(/^각\s*공격\s*마다/, ""))) return undefined;
  const pay = op.payload || {};
  let value: number;
  if (def.flag) value = 1;
  else if (def.stat === "confusion") {
    const tm = (op.coeffOrValue || "").match(/타격\s*(\d+)\s*회/);
    value = Number(pay.stacksPerApply ?? pay.amount ?? (tm ? tm[1] : 1));
  } else value = def.sign * Math.abs(Number(pay.value ?? 0));
  if (!value) return undefined;
  const stackNoTurn = /최대\s*\d+\s*중첩/.test(txt) && !/\d+\s*턴/.test(txt);
  const turns = (pay.durationType ?? "turn") === "turn" && pay.durationValue ? pay.durationValue : def.stat === "confusion" || stackNoTurn ? 99 : 2;
  return {
    side: (op.targetSide ?? "enemy") as CompiledSkillSpec["appliedModifiers"][number]["side"],
    targetOverride: mapped.kind as CompiledSkillSpec["appliedModifiers"][number]["targetOverride"],
    targetCount: mapped.count,
    mod: {
      key: `${def.stat}_op_${op.id}`,
      label: name,
      kind: def.kind,
      stat: def.stat,
      value,
      turns,
      baseChance: op.chancePct ?? 100,
      timing: perHit ? "per_hit" : seenDamage ? "after_damage" : "before_damage",
      ...(def.kind === "dot" ? { dotBasis: "target_max_hp_pct" as const } : {}),
      ...(typeof pay.unremovable === "boolean" ? { undispellable: pay.unremovable } : {}),
    },
  };
}

/** 패시브 머리줄 '아군(자신, 방어형, 지원형)' / '아군 (자신, 마법형)' → 형 제한 (없으면 undefined) */
function allyHeaderRoles(ln: string): { allyRoles: string[]; includeSelf: boolean } | undefined {
  const m = ln.match(/^(?:모든\s*)?아군\s*\(([^)]*)\)\s*$/);
  if (!m) return undefined;
  const roles = [...m[1].matchAll(/(공격|마법|방어|지원|만능)형/g)].map((x) => x[1]);
  if (!roles.length) return undefined;
  return { allyRoles: roles, includeSelf: /자신(?!\s*제외)/.test(m[1]) };
}

/**
 * op 로 정하는 스킬 칸 (C 5단계 마무리, 2026-12-06): 쿨타임·아군 쿨 감소 대상·처치 시 쿨 감소·중첩 소모 추가 피해·출혈 폭발·
 * 디버프 수 비례 피해·조건 방어 무시·생명력 전환 대상·시전 조건. 원문 해석 값이 있어도 op 값으로 덮는다.
 */
function applyOpSkillFields(spec: CompiledSkillSpec, ops: import("./simTypes").EditableMicroOp[]): void {
  const P = (o: import("./simTypes").EditableMicroOp) => (o.payload ?? {}) as import("./simTypes").MicroOpPayload;
  const passive = (spec.slot as string) === "passive";
  // 각성 패시브 (아리스 위태로운 공존): 각성기 op 에 [상시] 효과가 있고 시전 피해 op·변신 op 가 없음
  if (spec.slot === "awakening") {
    spec.isAwakeningPassive =
      ops.some((o) => P(o).durationType === "always") &&
      !ops.some((o) => o.opKind === "damage" && isCastTimeOp(o)) &&
      !ops.some((o) => o.opKind === "skill_transform" || String(P(o).effectName ?? "") === "변신") || undefined;
    const dec = ops.find((o) => Number(P(o).awakeningPassiveDecay) > 0);
    spec.awakeningPassiveDecay = dec ? Number(P(dec).awakeningPassiveDecay) : undefined;
  }
  // 초월 '쿨타임 감소 : 스킬 쿨타임 N초'
  const cdSet = ops.filter((o) => Number(P(o).setCooldownSec) > 0).pop();
  if (cdSet) spec.cooldownSec = Number(P(cdSet).setCooldownSec);
  if (passive) return;
  // 아군·자신 쿨타임 감소(시전 시). 처치 시·적중 당할 시 등은 따로
  const cdOps = ops.filter((o) => o.opKind === "cd_shift" && isCastTimeOp(o) && (o.targetSide === "ally" || o.targetSide === "self") && Number(P(o).amount) < 0);
  if (cdOps.length) {
    const o = cdOps[0];
    spec.reduceAllyCdSec = Math.min(999, Math.abs(Number(P(o).amount)));
    spec.reduceCdSelfOnly = o.targetSide === "self" || o.targetSelector === "self";
    spec.reduceCdExtra = undefined;
    if (o.targetSide === "ally" && P(o).includeSelf) {
      spec.reduceCdSelfOnly = false;
      if (o.targetSelector === "highest_atk") spec.reduceCdExtra = { kind: "highest_atk", count: o.targetCount ?? 1 };
      else if (o.targetSelector === "back_row") spec.reduceCdExtra = { kind: "back_row", count: o.targetCount ?? 2 };
    }
  } else {
    spec.reduceAllyCdSec = 0;
    spec.reduceCdExtra = undefined;
  }
  // 폭탄 폭파(콜트)·즉사 턴 감소(아킬라): 적중 대상에게 거는 즉시 처리
  spec.detonateBombs = ops.some((o) => String(P(o).effectName ?? "") === "폭탄 폭파") || undefined;
  spec.reduceInstantDeathTurns = ops.some((o) => String(P(o).effectName ?? "") === "즉사 턴 감소") || undefined;
  // 처치 시 이 스킬 쿨타임 감소 N초 (차해인 검무)
  const kcd = ops.find((o) => o.opKind === "cd_shift" && o.triggerType === "on_kill" && Number(P(o).amount) < 0 && Number(P(o).amount) > -999);
  spec.killCdReduceSec = kcd ? Math.abs(Number(P(kcd).amount)) : undefined;
  // 중첩 소모 추가 피해
  const cons = ops.find((o) => P(o).consumeEffect && Number(P(o).consumeCount) > 0 && o.opKind === "conditional_bonus_damage");
  if (cons) {
    const sc = P(cons).scalings ?? [];
    const hp = sc.find((x) => x.basis === "target_max_hp");
    const atk = sc.find((x) => x.basis === "phys_atk" || x.basis === "magic_atk");
    const def = sc.find((x) => x.basis === "def");
    spec.stackConsumeBonus = hp
      ? { effect: String(P(cons).consumeEffect), need: Number(P(cons).consumeCount), targetMaxHpPct: hp.coeffPct, capAtkPct: Number((hp as { atkCapPct?: number }).atkCapPct) || 100 }
      : { effect: String(P(cons).consumeEffect), need: Number(P(cons).consumeCount), targetMaxHpPct: 0, capAtkPct: 100, atkPct: atk?.coeffPct ?? 0, defPct: def?.coeffPct ?? 0, everyHit: Boolean(P(cons).everyHit) };
    if (hp) spec.targetMaxHpAtkCap = spec.stackConsumeBonus.capAtkPct / 100;
  } else spec.stackConsumeBonus = undefined;
  // 출혈 폭발
  const be = ops.find((o) => String(P(o).effectName ?? "") === "출혈 폭발" && Number(P(o).value) > 0);
  spec.bleedExplode = be ? { pct: Number(P(be).value), max: Number(P(be).maxCount) || 3 } : undefined;
  // 대상 디버프(버프) 수 비례 피해량 증가
  const pts = ops.find((o) => Number(P(o).perTargetStatusPct) > 0);
  spec.dmgUpPerTargetStatus = pts ? { kind: P(pts).perTargetStatusKind ?? "debuff", pct: Number(P(pts).perTargetStatusPct), cap: Number(P(pts).perTargetStatusCap) || 99 } : undefined;
  // 대상 상태 조건 방어 무시 전환 (팔라누스)
  const cid = ops.find((o) => String(P(o).effectName ?? "") === "방어 무시" && P(o).requireTargetStatus);
  spec.condIgnoreDef = cid ? { name: String(P(cid).requireTargetStatus), minStacks: P(cid).requireTargetMinStacks, pct: Number(P(cid).value) || 100 } : undefined;
  // 피해량 비례 회복의 대상 조건
  const dh = ops.find((o) => o.opKind === "heal" && P(o).basis === "damage_ratio" && Number(P(o).value) > 0);
  if (dh) {
    const req = P(dh).requireTargetStatus ? { name: String(P(dh).requireTargetStatus), minStacks: P(dh).requireTargetMinStacks } : undefined;
    spec.damageHealAllies = { pct: Number(P(dh).value), ...(req ? { req } : {}) };
  }
  // 생명력 전환 대상 칸
  const hc = ops.find((o) => o.opKind === "hp_conversion" && Number(P(o).value) > 0);
  // '[신성]을 4개 우선 소모하여 생명력 전환' (프레이야): 소모 칸 = op consumeEffect·consumeCount, 1중첩 스탯 = 효과 사전
  if (hc && spec.hpConversion && P(hc).consumeEffect && Number(P(hc).consumeCount) > 0) {
    const nm = String(P(hc).consumeEffect);
    const st = customEffectStats(detailFor(spec.effectDetails, nm), nm)[0];
    spec.hpConversion.consumeCounter = { key: `custom_${nm}`, count: Number(P(hc).consumeCount), groupKey: `custom_${nm}`, stat: st?.stat ?? "magic_atk_pct", unitValue: st?.value ?? 5, labelPrefix: nm };
  }
  const mainDmg = ops.find((o) => o.opKind === "damage" && isCastTimeOp(o));
  // 주 피해와 같은 대상 고르기(아멜리아 6초월: 2초월 대상 수 변경을 따름)면 그대로 둠
  if (hc && spec.hpConversion && !(mainDmg && mainDmg.targetSide === hc.targetSide && mainDmg.targetSelector === hc.targetSelector)) {
    const mt = v2TargetToSelectorKind(hc.targetSide, hc.targetSelector, hc.targetCount);
    if (mt.kind !== spec.targetKind || (hc.targetCount ?? 1) !== spec.targetCount) {
      spec.hpConversion.targetOverride = mt.kind as TargetSelectorKind;
      spec.hpConversion.targetCount = mt.count;
    }
  }
  // 시전 조건
  if (ops.some((o) => P(o).castPrecondition === "ally_has_removable_debuff")) spec.castPrecondition = "ally_has_removable_debuff";
  // 적 스킬 쿨타임 증가 (확률·대상 상태 조건)
  const cdUp = ops.find((o) => o.opKind === "cd_shift" && o.targetSide === "enemy" && Number(P(o).amount) > 0 && ["immediate", "on_hit"].includes(o.triggerType ?? "immediate"));
  if (cdUp) {
    spec.increaseEnemyCdSec = Number(P(cdUp).amount);
    spec.increaseEnemyCdReq = { ...(P(cdUp).requireTargetStatus ? { name: String(P(cdUp).requireTargetStatus), minStacks: P(cdUp).requireTargetMinStacks ?? 1 } : {}), chance: cdUp.chancePct ?? 100 };
  } else {
    spec.increaseEnemyCdSec = 0;
    spec.increaseEnemyCdReq = undefined;
  }
  // 적 턴제 버프 감소
  const tr = ops.filter((o) => o.opKind === "turn_reduce" && o.targetSide === "enemy" && isCastTimeOp(o));
  spec.reduceEnemyBuffTurns = tr.length ? Math.max(...tr.map((o) => Number(P(o).amount) || Number(P(o).durationValue) || 0)) : 0;
  // 피해량 비례 회복도 시전 시 회복
  if (dh) spec.isImmediateHeal = true;
  // 보호막: 시전 시 보호막 op 가 없으면 보호막 칸 없음. 처치 시 보호막은 따로 (크리스)
  const basisOf = (b: unknown) => (b === "caster_max_hp" || b === "max_hp" ? "caster_max_hp" : b === "def" || b === "caster_def" ? "caster_def" : "caster_atk") as "caster_atk" | "caster_max_hp" | "caster_def";
  if (!ops.some((o) => o.opKind === "shield" && isCastTimeOp(o))) {
    spec.shieldCoeff = 0;
    spec.shieldBasis = undefined;
    spec.shieldTurns = 2;
  }
  const sk = ops.find((o) => o.opKind === "shield" && o.triggerType === "on_kill" && (o.targetSide ?? "self") === "self" && Number(P(o).value) > 0);
  spec.shieldOnKill = sk ? { basis: basisOf(P(sk).basis), coeff: Number(P(sk).value) / 100, turns: Number(P(sk).durationValue) || 2 } : undefined;
}

/** 스킬 시전 시 바로 실행되는 op 인가 (트리거·조건부·호출 op 가 아님) */
function isCastTimeOp(op: import("./simTypes").EditableMicroOp): boolean {
  const t = op.triggerType ?? "immediate";
  if (t !== "immediate" && t !== "on_hit") return false;
  if (op.opKind === "conditional_bonus_damage" || op.opKind === "passive_trigger") return false;
  if (op.payload?.requireTargetStatus) return false;
  return true;
}

/**
 * 감시표 항목 만들기: 스킬 op 중 엔진의 스킬 시전 흐름 밖에서 발동하는 트리거 op(권능 발동 시, 적군 사망 시 …)를
 * 같은 스킬·같은 조건끼리 묶는다. 적에게 거는 피해·효과는 합성 스킬로 컴파일해 두고(기존 스킬 파이프라인 재사용),
 * 자신·아군 효과는 directOps 로 둔다.
 */
/** 패시브 원문의 '- 방호 [상시]' 와 그 위 대상 머리줄 → 방호 대상 배정 규칙 */
/**
 * 스킬 교체 (사용자 규칙 2026-12-05): 버프 동안 기본 공격·스킬이 바뀌어 유지, 공용 로직(델론즈·쥬피·오공).
 * 1) 각성기 '변신 [상시]' + 같은 형태의 '변신 중 기본 공격/액티브' 스킬(순서대로 1·2스 자리), 상세 '행동 제어에 대해 면역'
 * 2) 상세 '[X]에서 [Y]로 스킬이 변환' (쥬피 저격 자세 → 연사): X 버프를 거는 스킬 자리가 Y 로 바뀜.
 *    X 스킬의 '스킬 강화 효과 - 피해량 상승' 은 Y 의 계수(쥬피 연사 370% → 440%)
 */
/** 스킬 변환 op(skill_transform)의 지속 턴 (상시·없으면 undefined) */
function transformOpTurns(spec: CompiledSkillSpec): number | undefined {
  const op = (spec.microOps ?? []).find((o) => o.opKind === "skill_transform");
  return op?.payload?.durationType === "turn" && op.payload.durationValue ? Number(op.payload.durationValue) : undefined;
}

function buildSkillTransforms(
  formSkills: SimHeroSkillData[],
  compiled: CompiledSkillSpec[],
  transcendence: number
): import("./simTypes").SkillTransformSpec[] {
  const out: import("./simTypes").SkillTransformSpec[] = [];
  // 스킬 교체 op (C 4단계): transformMode 변신·변환·분신, transformTo = 바뀌는 스킬 이름. op 가 없으면 원문 글로 판정
  const tfOp = (i: number) => compiled[i]?.microOps?.find((o) => o.opKind === "skill_transform");
  // 1) 변신
  const tfIdx = formSkills.map((sk, i) => (/^변신\s*중/.test(sk.kind || "") ? i : -1)).filter((i) => i >= 0);
  const awIdx = compiled.findIndex((s) => s.slot === "awakening");
  if (tfIdx.length && awIdx >= 0 && (tfOp(awIdx)?.payload?.transformMode === "변신" || /변신\s*\[상시\]/.test(formSkills[awIdx].raw_excerpt || ""))) {
    const raw = formSkills[awIdx].raw_excerpt || "";
    const basicI = tfIdx.find((i) => /기본\s*공격/.test(formSkills[i].kind || ""));
    const actI = tfIdx.filter((i) => i !== basicI);
    const replace: import("./simTypes").SkillTransformSpec["replace"] = {};
    actI.slice(0, 2).forEach((i, k) => {
      const sp = compiled[i];
      sp.slot = k === 0 ? "skill1" : "skill2";
      replace[sp.slot] = sp;
    });
    const basic = basicI !== undefined ? compiled[basicI] : undefined;
    if (basic) basic.slot = "basic";
    out.push({
      buffName: "변신",
      sourceSkillId: compiled[awIdx].skillId,
      turns: null,
      basic,
      replace,
      ccImmune: typeof tfOp(awIdx)?.payload?.ccImmune === "boolean" ? Boolean(tfOp(awIdx)!.payload!.ccImmune) : /행동\s*제어에\s*대해\s*면역/.test(raw),
    });
  }
  // 2) '[X]에서 [Y]로 스킬이 변환'
  formSkills.forEach((sk, i) => {
    const raw = sk.raw_excerpt || "";
    const op = tfOp(i);
    const opTo = op?.payload?.transformMode === "변환" && Array.isArray(op.payload.transformTo) ? op.payload.transformTo : null;
    const m = opTo?.length ? (["", String(op!.payload!.effectName ?? ""), String(opTo[0])] as unknown as RegExpMatchArray) : raw.match(/\[([^\]]+)\]에서\s*\[([^\]]+)\]로\s*스킬이\s*변환/);
    if (!m || !m[1]) return;
    const buffName = m[1].trim();
    const sq = (x: string) => x.replace(/\s+/g, "");
    const yi = compiled.findIndex((c, j) => j !== i && sq(c.name) === sq(m[2]));
    if (yi < 0) return;
    const src = compiled[i];
    const y = compiled[yi];
    if (src.slot !== "skill1" && src.slot !== "skill2") return;
    // 지속 턴: 기본 '[X] [N턴 지속]', 초월 '턴 상승 : X 지속 N턴'
    let turns: number | null = null;
    let lvl = 0;
    for (const ln of raw.split(/\r?\n/)) {
      const hm = ln.match(/^(\d+)초월\s*효과/);
      if (hm) { lvl = Number(hm[1]); continue; }
      if (/^부가효과\s*상세/.test(ln)) break;
      const bm = ln.match(new RegExp(`${buffName.replace(/\s+/g, "\\s*")}\\s*\\[(\\d+)턴\\s*지속\\]`));
      if (bm && lvl === 0 && turns === null) turns = Number(bm[1]);
      const um = ln.match(new RegExp(`턴\\s*상승\\s*:\\s*${buffName.replace(/\s+/g, "\\s*")}\\s*지속\\s*(\\d+)턴`));
      if (um && lvl <= transcendence) turns = Number(um[1]);
    }
    if (src.targetKind === "self" && src.atkCoeffPerHit > 0) {
      y.atkCoeffPerHit = src.atkCoeffPerHit;
      src.atkCoeffPerHit = 0;
    }
    y.slot = src.slot;
    // 지속 턴: 스킬 변환 op 칸(초월 variant 반영, 포털 수정값) > 원문
    const opTurns = transformOpTurns(src);
    out.push({ buffName, sourceSkillId: src.skillId, turns: opTurns ?? turns ?? 2, replace: { [src.slot]: y }, ccImmune: false });
  });
  // 3) 분신 (손오공): 상세 '[X] 버프 유지시간 동안 … 일반공격, 스킬이 변경되어 유지' → '기본 공격(X)' 가 기본 공격을, '환.Y' 가 Y 를 대신
  formSkills.forEach((sk, i) => {
    const raw = sk.raw_excerpt || "";
    const op = tfOp(i);
    const dm = op?.payload?.transformMode === "분신" ? null : raw.match(/-\s*([^\n\[]+?)\s*\n[^\n]*\n?[^\n]*일반\s*공격\s*,\s*스킬이\s*변경/);
    if (!dm && op?.payload?.transformMode !== "분신") return;
    const buffName = dm ? dm[1].trim() : String(op!.payload!.effectName ?? "");
    if (!buffName) return;
    const tm = raw.match(new RegExp(`-\\s*${buffName}\\s*\\[(\\d+)턴\\s*지속\\]`));
    const sq = (x: string) => x.replace(/\s+/g, "");
    const isAlt = (c: CompiledSkillSpec) => /^환\./.test(sq(c.name));
    const basic = compiled.find((c) => sq(c.name) === sq(`기본 공격(${buffName})`));
    const bases = compiled.filter((c) => (c.slot === "skill1" || c.slot === "skill2") && !isAlt(c));
    const replace: import("./simTypes").SkillTransformSpec["replace"] = {};
    bases.slice(0, 2).forEach((b, k) => {
      b.slot = k === 0 ? "skill1" : "skill2";
      const alt = compiled.find((c) => isAlt(c) && sq(c.name).replace(/^환\./, "") === sq(b.name));
      if (alt) {
        alt.slot = b.slot;
        replace[b.slot] = alt;
      }
    });
    if (basic) basic.slot = "basic";
    out.push({ buffName, sourceSkillId: compiled[i].skillId, turns: transformOpTurns(compiled[i]) ?? (tm ? Number(tm[1]) : 5), basic, replace, ccImmune: false });
  });
  return out;
}

/**
 * 패시브 '공격력이 가장 높은 적군' 머리줄 아래 '- [조건,] X [상시]' (카일 강자 주시, 칼 헤론 전뢰의 표식).
 * 사용자 규칙: 개전 버프가 모두 끝난 뒤 개전 디버프 때 공격력이 가장 높은 적 1명에게 걸고, 그 전투 동안 고정(사망해도 안 옮김).
 * 표식 효과 수치는 부가효과 상세에서 읽는다('치명타 확률과 약점 공격 확률이 50% 감소').
 */
function parseFocusMarkSpec(raw: string): import("./simTypes").FocusMarkSpec | undefined {
  if (!raw) return undefined;
  const lines = raw.split(/\r?\n/).map((l) => l.trim());
  let name: string | null = null;
  let condLine = "";
  for (let i = 0; i < lines.length; i++) {
    if (!/^공격력이\s*가장\s*높은\s*적군/.test(lines[i])) continue;
    for (let j = i + 1; j < lines.length && lines[j].startsWith("-"); j++) {
      const m = lines[j].match(/(?:^-\s*|,\s*)([^,\[\]]+?)\s*\[상시\]\s*$/);
      if (m && /주시|표식/.test(m[1])) {
        name = m[1].trim();
        condLine = lines[j];
        break;
      }
    }
    if (name) break;
  }
  if (!name) return undefined;
  const roleM = condLine.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상/);
  // 부가효과 상세: '- 이름' 다음 줄들
  const di = lines.findIndex((l, idx) => idx > 0 && l.replace(/^-\s*/, "") === name && lines.slice(0, idx).some((x) => /부가효과\s*상세/.test(x)));
  const detail: string[] = [];
  if (di >= 0) for (let j = di + 1; j < lines.length && !lines[j].startsWith("-"); j++) detail.push(lines[j]);
  const dt = detail.join(" ");
  const stats: Array<{ stat: string; value: number; label: string }> = [];
  const dm = dt.match(/([가-힣\s과와]+?)(?:이|가)\s*(\d+(?:\.\d+)?)%\s*감소/);
  if (dm) {
    const v = -Number(dm[2]);
    if (/치명타\s*확률/.test(dm[1])) stats.push({ stat: "crit_rate_pct", value: v, label: "치명타 확률 감소" });
    if (/약점\s*공격\s*확률/.test(dm[1])) stats.push({ stat: "weak_rate_pct", value: v, label: "약점 공격 확률 감소" });
  }
  return {
    name,
    stats,
    requireAllyRole: roleM ? { role: roleM[1], minCount: Number(roleM[2]) } : undefined,
    preferAll: /우선하여\s*공격/.test(dt),
  };
}

function parseGuardSpec(raw: string): import("./simTypes").GuardSpec | undefined {
  const lines = raw.split(/(?=부가\s*효과\s*상세)/)[0].split(/\r?\n/).map((l) => l.trim());
  const i = lines.findIndex((l) => /^-\s*방호\s*\[상시\]/.test(l));
  if (i < 0) return undefined;
  let condRole: string | undefined;
  for (let k = i - 1; k >= 0; k--) {
    const l = lines[k];
    if (l.startsWith("-")) continue;
    const cr = l.match(/대상이\s*(공격|마법|방어|지원|만능)형일\s*경우/);
    if (cr) {
      condRole = cr[1];
      continue;
    }
    const row = /후열/.test(l) ? "back" : /전열/.test(l) ? "front" : "any";
    const role = l.match(/\((공격|마법|방어|지원|만능)형\)/)?.[1];
    const n = l.match(/(\d+)\s*명/);
    return { row, role, condRole, count: n ? Number(n[1]) : 2, random: Boolean(n) };
  }
  return undefined;
}

/** op → 감시 코드 (조건 발동 condition + 패시브 자기 사건 on_*_count·on_hp_below·on_death) */
function selfOrWatchTrigger(
  op: import("./simTypes").EditableMicroOp,
  slot: string
): { code: string; count: number; callSkill?: string; hpPct?: number; stackName?: string; selfStatus?: string } | null {
  const t = parseWatchTrigger(op);
  if (t) return (WATCH_TRIGGERS as string[]).includes(t.code) ? t : null;
  if (!/^passive/.test(slot)) return null;
  const code = SELF_TRIGGER_CODE[String(op.triggerType)];
  if (!code) return null;
  // 전투 시작 시 op: 고유 효과 + 턴제 효과(우위·링크·상태 면역·피해량 증가 등)를 감시표가 실행.
  // 개전 무효화·권능·모든 피해 면역·위장·보호막·축복·부활 표시는 survival 경로가 이미 처리
  if (code === "self_battle_start" && op.opKind !== "custom" && op.opKind !== "resource_stack") {
    const p = op.payload ?? {};
    const nm = String(p.effectName || op.name || "");
    if (p.durationType !== "turn") return null;
    // 자신 외 대상의 전투 시작 피해 면역(동영 2초월 '동일 열 마법형 아군')은 survival 칸이 없어 감시표가 실행
    const selfOnly = op.targetSide === "self" || op.targetSelector === "self";
    if (op.opKind === "shield" || op.opKind === "revive" || /위장|무효화|권능|축복/.test(nm) || (/피해\s*면역/.test(nm) && selfOnly)) return null;
  }
  if (code === "self_hp_below") {
    const m = (op.triggerParam || op.condition || op.coeffOrValue || "").match(/(\d+)\s*%/);
    return { code, count: 1, hpPct: m ? Number(m[1]) : 50 };
  }
  // triggerCount 가 비어 있으면 조건 글의 'N회' (쥬다스 6성 손으로 만든 op '자신의 공격 2회 발동 시')
  const nTxt = String(op.condition || op.triggerParam || "").match(/(\d+)\s*회\s*(?:발동|적중)/);
  return { code, count: Math.max(1, Number(op.triggerCount ?? nTxt?.[1] ?? 1)) };
}

function buildWatchGroups(
  hero: SimHeroData,
  formSkills: SimHeroSkillData[],
  compiledSkills: CompiledSkillSpec[],
  transcendence: number,
  attackType: SimAttackType,
  opTiming: Record<string, string> = {},
  ringOverride?: CompiledSurvivalSpec["ringOverride"]
): import("./simTypes").CompiledWatchGroup[] {
  type Op = import("./simTypes").EditableMicroOp;
  const out: import("./simTypes").CompiledWatchGroup[] = [];
  const PIPE_KINDS = new Set(["damage", "status_dot", "status_cc", "stat_mod", "buff_dispel", "turn_reduce"]);
  compiledSkills.forEach((spec, idx) => {
    const sk = formSkills[idx];
    // 교체 전용 기본 공격(손오공 '기본 공격(분신)' 이 패시브 칸에 있음)은 감시 묶음이 아님
    if (spec.slot === "basic" && sk.slot !== "basic") return;
    const ops = spec.microOps ?? [];
    const groups = new Map<string, { code: string; count: number; ops: Op[]; callSkill?: string; hpPct?: number; stackName?: string; selfStatus?: string; timingKey: string }>();
    for (const op0 of ops) {
      const t = selfOrWatchTrigger(op0, sk.slot);
      if (!t) continue;
      if (watchSkipReason(hero.name, t.code, op0)) continue;
      // 강화·초월 '턴 상승' 은 op 변형·upgradeBase 에 들어 있음 (원문 다시 읽기 없음, 0062)
      const op = op0;
      const key = `${t.code}:${t.count}${t.selfStatus ? `@${t.selfStatus}` : ""}|${op.triggerParam ?? ""}|${JSON.stringify(op.macroCondition ?? null)}${watchGroupSuffix(sk.raw_excerpt, op)}`;
      const g = groups.get(key) ?? {
        code: t.code,
        count: t.count,
        ops: [],
        callSkill: t.callSkill,
        hpPct: t.hpPct,
        stackName: t.stackName,
        selfStatus: t.selfStatus,
        timingKey: opTimingKeyOf(sk.id, op, sk.raw_excerpt),
      };
      g.ops.push(op);
      groups.set(key, g);
    }
    // '자신 부활 시, [스킬] 발동' (아일린 청천벽력): 스킬 호출 op(on_revive · callSkill) 묶음이 처리 (원문 다시 읽기 없음, 6성은 0062 op)
    let n = 0;
    for (const g of groups.values()) {
      n++;
      // 반지가 패시브를 덮어쓰면 그 생존 효과에 묶인 '자신 부활 시'·'부활/불사 발동 시'·'권능 발동 시' 묶음은 발동 X (사용자 2026-12-08).
      // 그냥 '부활 시'(선란 각성 우위)는 '자신' 조건이 아니라 유지
      if (ringOverride) {
        const plainRevive = g.ops.length > 0 && g.ops.every((o) => /(?:^|·\s*)부활\s*시/.test(String(o.condition ?? "")) && !/자신\s*부활\s*시/.test(String(o.condition ?? "")));
        const survOver = ringOverride.revive || ringOverride.immortality;
        if (survOver && ((g.code === "on_revive" && !plainRevive) || g.code === "on_immortal")) continue;
        if (ringOverride.authority && g.code === "on_authority") continue;
      }
      // 스킬 호출 뒤에 나열된 그 스킬의 설명 줄(적에게 거는 피해·감전·방깎 등)은 따로 실행하지 않음:
      // 호출된 스킬이 이미 그대로 쏨 (14절 규칙, 아일린 각성 청천벽력·진 두 번 나가던 것 2026-12-06)
      const hasSwap = g.ops.some((o) => o.opKind === "hp_swap");
      // 적에게 거는 피해·상태이상·디버프·[표식] 은 합성 스킬(스킬 파이프라인)로
      const pipeOps = hasSwap
        ? []
        : g.ops.filter((o) => o.targetSide === "enemy" && (PIPE_KINDS.has(o.opKind) || /표식/.test(o.coeffOrValue || "")));
      const directOps = g.ops.filter((o) => !pipeOps.includes(o) && o.opKind !== "passive_trigger");
      // 스킬 호출 대상: 같은 형태의 스킬 이름 (원 스킬의 강화·초월 값)
      const callIdx = g.callSkill ? formSkills.findIndex((f) => f.name.replace(/\s+/g, "") === g.callSkill!.replace(/\s+/g, "")) : -1;
      const callSpec = callIdx >= 0 ? compiledSkills[callIdx] : undefined;
      // '6초월부터 라운드당 2회' 같은 초월 단계 횟수
      const t6Round = g.ops.map((o) => (o.triggerParam || "").match(/(\d+)초월부터\s*라운드당\s*(\d+)회/)).find(Boolean);
      const condTexts = g.ops
        .map((o) => (o.condition && o.condition !== "즉시" ? conditionTail(o.condition) : ""))
        .filter(Boolean);
      // 기본 이름표의 'N회'·'N명' 은 실제 횟수로 (로그에 '자신의 기본 공격 N회 발동 시' 가 그대로 뜨던 것, 2026-12-08)
      const condLabel = (condTexts.sort((a, b) => b.length - a.length)[0] || WATCH_LABEL[g.code] || g.code).replace(/N(회|명)/, (m, u) => (g.count ? `${g.count}${u}` : m));
      let skill: CompiledSkillSpec | undefined;
      if (pipeOps.length > 0) {
        const strip = (txt: string, cond: string) => {
          let r = txt || "";
          for (const c of (cond || "").split("·").map((x) => x.trim()).filter(Boolean)) r = r.replace(c, "");
          return r.replace(/^[\s,·]+/, "").trim();
        };
        const lines: string[] = [];
        let lastHeader = "";
        for (const o of pipeOps) {
          const header = strip(o.target, o.condition) || "적군";
          if (header !== lastHeader) {
            lines.push(header);
            lastHeader = header;
          }
          lines.push(`- ${strip(o.coeffOrValue, o.condition)}`);
        }
        const rawTail = (sk.raw_excerpt || "").split(/(?=부가효과\s*상세내용|추가효과\s*상세내용)/).slice(1).join("");
        const synthOps = pipeOps.map((o) => ({
          ...o,
          triggerType: "immediate" as const,
          triggerParam: undefined,
          triggerCount: undefined,
          condition: "즉시",
          queueType: "Pre" as const,
          transcendenceTag: "base" as const,
          variants: undefined,
          macroCondition: undefined,
        }));
        const synth: SimHeroSkillData = {
          id: `${sk.id}_watch${n}`,
          hero_id: hero.id,
          form_id: sk.form_id,
          slot: "passive",
          name: `${sk.name}(${condLabel})`,
          kind: "패시브",
          cooldown_seconds: 0,
          awakening_gauge_cost: 0,
          icon_path: null,
          raw_excerpt: `${sk.name}(${condLabel})`,
          components_json: "[]",
          micro_ops_json: JSON.stringify(synthOps),
        };
        skill = parseDamageAndEffectsFromText(hero, synth, transcendence, attackType);
        // '~경우 아래 효과 부여' 로 거는 피해(라드그리드 준비된 병략 고정 피해): 피해를 실제로 받은(보호막 포함) 적에게
        // 적중 판정을 준다. 다른 패시브 추가 피해엔 없는 유형 (사용자 2026-12-06). 발동 판정은 없음
        if (skill && skill.hits > 0 && isBelowEffectGroup(sk.raw_excerpt, g.ops)) skill = { ...skill, hitOnDamage: true };
      }
      out.push({
        details: effectDetailsOfOps(safeJson(sk.micro_ops_json, [])),
        id: `${sk.id}_w${n}`,
        heroName: hero.name,
        skillName: sk.name,
        label: condLabel,
        trigger: g.code as import("./simTypes").WatchTriggerCode,
        need: g.count,
        maxPerBattle: g.ops.find((o) => o.maxPerBattle)?.maxPerBattle,
        maxPerRound:
          t6Round && transcendence >= Number(t6Round[1]) ? Number(t6Round[2]) : g.ops.find((o) => o.maxPerRound)?.maxPerRound,
        // '턴당 N회 발동' (op 칸). '막기 성공 시' 는 적지 않아도 턴당 1회 (조건 종류 규칙, 사용자 2026-12-07)
        maxPerTurn: g.ops.find((o) => o.maxPerTurn)?.maxPerTurn ?? (g.code === "on_block_count" ? 1 : undefined),
        // '자신이 행동 제어에 걸릴 시' 는 무조건 끼어들기: 줄 선 연속 발동보다 먼저 해제 (사용자 2026-12-05)
        // 부활·불사·불굴 시도 생존 후속 = 행동 정산 ① (DB Enqueue 여도, 확정 규칙 2026-12-06: 아일린·칼 헤론·카구라)
        // 사망 시·HP N% 이하·디버프 해제 시 = 행동 정산 ②(HP N% 이하는 아래 timing 으로 ③) (DB Enqueue 여도, 사용자 결정 2026-12-06·12-08). '아래 효과 부여' 묶음은 timing 이 enqueue 로 먼저 잡음
        queueType: /^(on_(self_cc|revive|immortal|indomitable|ally_death|enemy_death|any_death|dispel)|self_death|self_hp_below)$/.test(g.code) || g.ops.some((o) => o.queueType === "Interrupt") ? "Interrupt" : "Enqueue",
        hpPct: g.hpPct,
        // 원문이 '자신 부활 시' 가 아니라 그냥 '부활 시 X' 인 줄(선란 각성 우위·파이 6성 보호막)은 진짜 부활 때만:
        // 불사·불굴로 살아날 땐 안 생김 (사용자 2026-12-06 인게임 관찰, 가설 b '부활만 뜻함')
        reviveOnly:
          g.code === "on_revive" &&
          g.ops.length > 0 &&
          // op 의 조건 글이 '부활 시' (자신 없음). '자신 부활 시'·'부활 발동 시' 는 아님 (엔진은 원문 대신 op 칸만 읽음)
          g.ops.every((o) => /(?:^|·\s*)부활\s*시/.test(String(o.condition ?? "")) && !/자신\s*부활\s*시/.test(String(o.condition ?? ""))),
        requireAwakeningPassive: sk.slot === "awakening" && Boolean(spec.isAwakeningPassive),
        raw: sk.raw_excerpt ?? undefined,
        altSkillNeed: (() => {
          const m = g.ops.map((o) => (o.triggerParam || "").match(/or_skill:(\d+)/)).find(Boolean);
          return m ? Number(m[1]) : undefined;
        })(),
        callSkill: callSpec,
        callSkillName: g.callSkill,
        stackName: g.stackName,
        selfStatus: g.selfStatus,
        stackType: g.ops.some((o) => /\d+\s*(?:중첩|레벨\s*증가)/.test(String(o.coeffOrValue || ""))), // 성진우 레벨도 스택형 (사용자 2026-12-05)
        timing: (() => {
          const v = normalizeOpTiming(opTiming[g.timingKey]);
          if (v) return v;
          // 기본 시점 규칙은 opTiming.defaultWatchTiming 한 곳 (여기선 저장해 둘 1·2번 줄만: 아래 효과 부여 = EQ, 권능 후속·HP N% 이하 = 정산 ③)
          return fixedWatchTiming(g.code, isBelowEffectGroup(sk.raw_excerpt, g.ops));
        })(),
        macroCondition: g.ops.find((o) => o.macroCondition)?.macroCondition,
        skill,
        directOps,
      });
    }
  });
  return out;
}

/**
 * 패시브 op 로 만든 생존 칸 (C 4단계, 2026-12-06). 자신 대상 op 만 본다.
 * 원문 해석(compileHeroSurvivalAndPassives)과 같은 칸 이름을 쓰고, 원문에 없는 칸은 만들지 않는다(부활 시 각성 게이지 등은 원문 몫).
 */
export function survivalFromOps(pOps: import("./simTypes").EditableMicroOp[]): CompiledSurvivalSpec {
  const out: CompiledSurvivalSpec = {};
  const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) && x > 0 ? x : undefined);
  const eff = (o: import("./simTypes").EditableMicroOp) => String(o.payload?.effectName ?? o.name ?? "").replace(/^-/, "").trim();
  const selfOps = pOps.filter((o) => !o.targetSide || o.targetSide === "self");
  // 조건이 붙은 것(생명력 N% 이하·부활 시·발동 시 등)은 개전 효과가 아님
  const startOps = selfOps.filter((o) => o.triggerType === "on_battle_start" || o.triggerType === "always");
  const roleOf = (o: import("./simTypes").EditableMicroOp) => {
    const m = `${o.condition ?? ""} ${o.coeffOrValue ?? ""}`.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상/);
    return m ? { role: m[1], minCount: Number(m[2]) } : undefined;
  };
  // 권능 + '권능 발동 시 … 보호막'
  if (selfOps.some((o) => eff(o) === "권능" && o.opKind === "survival")) {
    const sh = pOps.find((o) => o.opKind === "shield" && /권능\s*발동/.test(`${o.condition ?? ""} ${o.coeffOrValue ?? ""}`));
    out.authority = { shieldAtkRatio: sh ? (num(sh.payload?.value) ?? 0) / 100 : 0, shieldTurns: sh ? num(sh.payload?.durationValue) ?? 0 : 0 };
  }
  const reviveOps = selfOps.filter((o) => o.opKind === "revive" && o.triggerType === "on_death");
  const plain = reviveOps.find((o) => !o.payload?.reviveState);
  if (plain && num(plain.payload?.value)) {
    out.revive = { hpRatio: Number(plain.payload!.value) / 100 };
    // '부활 시' 붙은 무효화·위장·각성 게이지
    for (const o of selfOps.filter((x) => x.triggerParam === "on_revive")) {
      const e = eff(o);
      if (/피해\s*무효화$/.test(e) && num(o.payload?.value)) out.revive.nullifyHits = Math.max(out.revive.nullifyHits ?? 0, Number(o.payload!.value));
      else if (e === "위장") out.revive.camouflageTurns = num(o.payload?.durationValue) ?? 2;
      else if (o.opKind === "awakening_gauge" && num(o.payload?.amount)) out.revive.awGaugeGain = Number(o.payload!.amount);
    }
  }
  // 불사: 생존 op(강화 '턴 상승' 반영) > 부활 op 의 턴
  const imSurv = selfOps.find((o) => o.opKind === "survival" && eff(o) === "불사" && o.triggerType === "on_death");
  const imRev = reviveOps.find((o) => o.payload?.reviveState === "불사");
  if (imSurv || imRev) out.immortality = { turns: num(imSurv?.payload?.durationValue) ?? num(imRev?.payload?.durationValue) ?? 2 };
  const inSurv = selfOps.find((o) => o.opKind === "survival" && eff(o) === "불굴" && o.triggerType === "on_death");
  const inRev = reviveOps.find((o) => o.payload?.reviveState === "불굴");
  if (inSurv || inRev) {
    out.indomitable = {
      hits: num(inRev?.payload?.durationValue) ?? num(inSurv?.payload?.hits) ?? 8,
      gainOnEnemyDeath: num(inSurv?.payload?.gainOnEnemyDeath) ?? 1,
    };
    const h = pOps.find((o) => o.opKind === "heal" && o.triggerParam === "on_indomitable" && num(o.payload?.value));
    if (h) out.indomitable.healAtkCoeff = Number(h.payload!.value) / 100;
  }
  // 고통 감내 [상시]: 문턱(최대 생명력 N%)은 op 값, 나눠 받는 75%·5턴은 효과 상세 공통값
  const pain = selfOps.find((o) => eff(o) === "고통 감내" && o.triggerType === "always");
  if (pain) out.painEndurance = { thresholdPct: num(pain.payload?.value) ?? 10, spreadPct: 75, turns: 5 };
  for (const o of startOps) {
    const e = eff(o);
    const role = roleOf(o);
    if (o.opKind !== "survival" && o.opKind !== "shield") continue;
    if (e === "축복" && num(o.payload?.value)) {
      const r = Number(o.payload!.value) / 100;
      if (role) out.blessingConditional = { ratio: r, requireAllyRole: role };
      else out.blessingRatio = Math.min(out.blessingRatio ?? 1, r);
    } else if (/^(?:모든\s*)?피해\s*무효화$/.test(e) && num(o.payload?.value)) {
      out.nullifyHits = Math.max(out.nullifyHits ?? 0, Number(o.payload!.value));
      if (role) out.nullifyRequireAllyRole = role;
    } else if (/^(?:모든\s*)?피해\s*면역$/.test(e) && num(o.payload?.durationValue)) {
      out.startingAllImmunityTurns = Math.max(out.startingAllImmunityTurns ?? 0, Number(o.payload!.durationValue));
    } else if (e === "위장") {
      out.startingCamouflageTurns = Math.max(out.startingCamouflageTurns ?? 0, num(o.payload?.durationValue) ?? 2);
    } else if (o.opKind === "shield" && o.triggerType === "on_battle_start" && num(o.payload?.value)) {
      const b = String(o.payload?.basis ?? "");
      out.startingShieldRatio = {
        basis: /max_hp/.test(b) ? "max_hp" : /def/.test(b) ? "def" : "atk",
        coeff: Number(o.payload!.value) / 100,
        turns: num(o.payload?.durationValue) ?? 3,
      };
    }
  }
  return out;
}

/** 권능 반지를 덮어쓰지 못하게 막는 '권능 발동 시' 효과가 있는가 (보호막 말고). 미호는 회복이 있어도 덮어써짐 = 사용자가 준 유일한 예외 */
const AUTHORITY_RING_OVERWRITE_EXCEPT = new Set(["미호"]);
function heroAuthorityBlocksRing(passiveOps: import("./simTypes").EditableMicroOp[] | undefined, passiveText: string): boolean {
  const after = (t: string) => /권능\s*발동\s*시/.test(t);
  return passiveOps?.length
    ? passiveOps.some((o) => after(`${o.condition ?? ""} ${o.coeffOrValue ?? ""}`) && !(o.opKind === "shield" && (!o.targetSide || o.targetSide === "self")))
    : passiveText.split(/\n/).some((l) => after(l) && !/보호막/.test(l));
}

/**
 * 장신구 반지 덮어쓰기 (사용자 2026-12-08). 반지는 영웅 패시브와 중복 적용 불가 → 덮어쓰거나 무시.
 * - 권능: 패시브 권능에 묶인 효과가 권능·권능 보호막뿐이고 반지 보호막 수치가 더 높으면 덮어씀(수치·턴·해제 불가). 생명력 교환·면역·회복 등이 있으면 안 덮어씀 (미호만 예외)
 * - 부활: 반지 생명력 % ≥ 패시브 부활 % → 덮어씀. 불사: 반지 턴 ≥ 패시브 불사 턴 → 덮어씀. 패시브가 없으면 반지 그대로
 * - 덮어쓰면 '자신 부활 시'·'부활/불사 발동 시' 효과 전부 발동 X (ringOverride → buildWatchGroups 가 묶음 제외). '부활 시'(선란 우위)는 유지
 */
function applyRingOverrides(
  survival: CompiledSurvivalSpec,
  passiveOps: import("./simTypes").EditableMicroOp[] | undefined,
  passiveText: string,
  ringAuthority: CompiledSurvivalSpec["authority"] | undefined,
  ringReviveRatio: number,
  ringImmTurns: number,
  heroName = ""
): void {
  const over: NonNullable<CompiledSurvivalSpec["ringOverride"]> = {};
  if (ringAuthority) {
    if (!survival.authority) survival.authority = ringAuthority;
    else if (
      (AUTHORITY_RING_OVERWRITE_EXCEPT.has(heroName) || !heroAuthorityBlocksRing(passiveOps, passiveText)) &&
      ringAuthority.shieldAtkRatio > survival.authority.shieldAtkRatio
    ) {
      survival.authority = ringAuthority;
      over.authority = true;
    }
  }
  if (ringReviveRatio > 0) {
    if (!survival.revive) survival.revive = { hpRatio: ringReviveRatio };
    else if (ringReviveRatio >= survival.revive.hpRatio) {
      survival.revive = { hpRatio: ringReviveRatio };
      over.revive = true;
    }
  }
  if (ringImmTurns > 0) {
    if (!survival.immortality) survival.immortality = { turns: ringImmTurns };
    else if (ringImmTurns >= survival.immortality.turns) {
      survival.immortality = { turns: ringImmTurns };
      over.immortality = true;
    }
  }
  if (over.authority || over.revive || over.immortality) survival.ringOverride = over;
}

function compileHeroSurvivalAndPassives(params: {
  hero: SimHeroData;
  passiveText: string;
  transcendence: number;
  /** 메인·정제 장신구 설명 (effect_text_6star): 반지 생존 효과 종류·수치를 여기서 읽음 */
  mainAccText: string;
  refAccText: string;
  /** 패시브 op(초월 variant 반영된 것): 축복 상한 등 op 칸이 원문보다 우선 */
  passiveOps?: import("./simTypes").EditableMicroOp[];
}): {
  survival: CompiledSurvivalSpec;
  permanentMods: CompiledModifierTemplate[];
  teamAuras: CompiledUnitSpec["passiveTeamAuras"];
  hasRoleSupportBonus: boolean;
  nullifyOnDeclare?: CompiledUnitSpec["nullifyOnDeclare"];
} {
  const {
    hero,
    passiveText,
    transcendence,
  } = params;

  // 패시브 op 의 효과 상세 칸 (원문 '부가효과 상세' 대신)
  const passiveDetails = effectDetailsOfOps(params.passiveOps);
  const lines = getEffectiveSkillLines(passiveText, transcendence, true);
  const activeText = lines.filter((l) => l !== "__RESET_SELF__").join("\n");
  const glossaryMap = extractGlossaryValues(passiveText);
  const survival: CompiledSurvivalSpec = {};
  const permanentMods: CompiledModifierTemplate[] = [];
  const teamAuras: CompiledUnitSpec["passiveTeamAuras"] = [];

  // 1) Survival from Passive
  // 권능 보유 = '- 권능 (전투당 1회 발동)' 줄 (해제 설명·스킬 이름의 '권능' 은 아님).
  // 보호막은 '권능 발동 시 … 공격력의 N% 만큼 보호막 [N턴' 줄이 있을 때만 (사용자 2026-12-05: 쥬다스·델론즈 등은 보호막 없음)
  if (/(?:^|[-:]\s*)권능\s*\(/m.test(activeText)) {
    const sm = activeText.match(/권능\s*발동\s*시.*?공격력의\s*(\d+)%\s*만큼\s*보호막\s*\[?(\d+)턴/);
    // 스킬 강화 '효과 상승 : 보호막 흡수량이 마법 공격력의 155%' (손오공 미후분신술, 2026-12-06): 권능 보호막 수치를 바꿈
    const upM = sm ? activeText.match(/효과\s*상승\s*:?\s*보호막\s*흡수량이?\s*.*?공격력의\s*(\d+)%/) : null;
    survival.authority = {
      shieldAtkRatio: upM ? Number(upM[1]) / 100 : sm ? Number(sm[1]) / 100 : 0,
      shieldTurns: sm ? Number(sm[2]) : 0,
    };
  }
  if (/사망\s*시\s*생명력\s*(\d+)%로\s*부활/.test(activeText) || /부활\s*효과\s*상승.*생명력\s*(\d+)%/.test(activeText)) {
    let ratio = 0.8;
    for (const ln of lines) {
      const m = ln.match(/(?:사망\s*시|부활\s*시)\s*생명력\s*(\d+)%/);
      if (m) ratio = Math.max(ratio, Number(m[1]) / 100);
    }
    const awM = activeText.match(/각성\s*게이지\s*증가\s*(\d+)/);
    const nullM = activeText.match(/부활\s*시.*무효화\s*\[?피격\s*(\d+)회/);
    const camM = activeText.match(/부활\s*시\s*위장\s*\[?(\d+)턴/);
    survival.revive = {
      hpRatio: ratio,
      awGaugeGain: awM ? Number(awM[1]) : undefined,
      nullifyHits: nullM ? Number(nullM[1]) : undefined,
      camouflageTurns: camM ? Number(camM[1]) : undefined,
    };
  }
  if (/불사\s*상태로\s*부활/.test(activeText)) {
    const im = activeText.match(/불사.*?(\d+)턴/);
    survival.immortality = { turns: im ? Number(im[1]) : 2 };
  }
  if (/불굴\s*상태로\s*부활/.test(activeText)) {
    const hm = activeText.match(/불굴.*?(\d+)회/);
    const healM = activeText.match(/불굴\s*발동\s*시.*공격력의\s*(\d+)%/);
    // '적군 사망 시, 불굴 효과의 피격 횟수가 N회만큼 증가' (상세) / 초월 '효과 상승 : … N회 증가'
    const gainDet = passiveText.match(/적군\s*사망\s*시\s*,?\s*불굴\s*효과의\s*피격\s*횟수가?\s*(\d+)회/);
    const gainUp = activeText.match(/효과\s*상승\s*:\s*적군\s*사망\s*시\s*,?\s*불굴\s*효과의\s*피격\s*횟수\s*(\d+)회/);
    survival.indomitable = {
      hits: hm ? Number(hm[1]) : 8,
      healAtkCoeff: healM ? Number(healM[1]) / 100 : undefined,
      // 불굴 효과 상세(공통): 적군 사망 시 피격 횟수 1회 증가, 8회 상한 (사용자 2026-12-06). 탄지로 2초월은 상세가 2회로 바뀜
      gainOnEnemyDeath: gainUp
        ? Number(gainUp[1])
        : /효과\s*상승\s*:\s*적군\s*사망\s*시\s*,?\s*불굴/.test(passiveText)
          ? 1 // 초월 전: 상세는 이미 초월 수치로 적혀 있음(탄지로 2) → 기본 1
          : gainDet
            ? Number(gainDet[1])
            : 1,
    };
  }

  // op 가 기준 (C 3·4단계, 2026-12-06): 영웅 패시브 생존 칸은 op(survivalFromOps) 값. 원문에만 있는 부가값(부활 시 각성 게이지 등)은 그대로 둠.
  // 원문에만 있고 op 가 없는 것(쥬다스 6성 권능)은 op 빈칸이라 원문 값 유지 → 5단계에서 채움. 장신구 반지는 아래에서 따로 합침
  // (원문 해석 오류 예: 아멜리아 6성 부활 55% → 80%, 오르카 6성 강화 '턴 상승: 불사 [3턴 지속]' 미적용, 스쿨드 강화 OFF 에도 무효화 4회)
  const opSurv: CompiledSurvivalSpec = params.passiveOps?.length ? survivalFromOps(params.passiveOps) : {};
  if (opSurv.authority) survival.authority = { ...survival.authority, ...opSurv.authority };
  if (opSurv.revive) survival.revive = { ...survival.revive, ...opSurv.revive };
  if (opSurv.immortality) survival.immortality = { ...survival.immortality, ...opSurv.immortality };
  if (opSurv.indomitable) survival.indomitable = { ...survival.indomitable, ...opSurv.indomitable };
  if (opSurv.painEndurance) survival.painEndurance = { ...survival.painEndurance, ...opSurv.painEndurance };

  // Merge Main & Refined Ring Survival (never duplicate, highest grade wins!)
  // 반지 종류·수치는 DB 반지 설명(effect_text_6star)에서 읽음 (장신구 이름·성급 표 안 씀, 2026-12-07).
  // 사용자 2026-12-06: 권능 반지 보호막 = 발동 시점 공격력 N% [해제불가]. 설명 문형이 다르면 생존 효과 없음
  // 장신구 반지 덮어쓰기 (사용자 2026-12-08, 반지 원문 '영웅의 패시브와 중복 적용 불가') → 아래 루프 끝에서 결정
  let ringAuthority: CompiledSurvivalSpec["authority"] | undefined;
  let ringReviveRatio = 0;
  let ringImmTurns = 0;
  for (const rg of [params.mainAccText, params.refAccText]) {
    const txt = String(rg || "");
    if (!txt) continue;
    const auth = txt.match(/권능[^\n]*?공격력\s*(\d+(?:\.\d+)?)%\s*보호막\s*\[?(\d+)\s*턴/);
    const rev = txt.match(/생명력\s*(\d+(?:\.\d+)?)%로[^\n]*부활/);
    const imm = txt.match(/사망\s*시\s*불사\s*\[?(\d+)\s*턴/);
    if (auth) {
      const ratio = Number(auth[1]) / 100;
      const turns = Number(auth[2]);
      const undisp = /\[\s*해제\s*불가\s*\]/.test(txt);
      if (!ringAuthority || ratio > ringAuthority.shieldAtkRatio) {
        ringAuthority = { shieldAtkRatio: ratio, shieldTurns: turns, ...(undisp ? { shieldUndispellable: true } : {}) };
      }
    } else if (rev) {
      ringReviveRatio = Math.max(ringReviveRatio, Number(rev[1]) / 100);
    } else if (imm) {
      ringImmTurns = Math.max(ringImmTurns, Number(imm[1]));
    }
  }

  // 고통 감내 [상시]: 수치는 부가효과 상세 '최대 생명력 10% 이상의 피해를 받을 경우 75%의 피해량을 5턴간 나누어'
  if (lines.some((l) => /^-\s*고통\s*감내\s*\[상시\]/.test(l))) {
    const det = (passiveText.split(/부가\s*효과\s*상세내용/)[1] || "").match(/최대\s*생명력\s*(\d+)%\s*이상의?\s*피해를\s*받을\s*경우\s*(\d+)%의\s*피해량을\s*(\d+)턴/);
    survival.painEndurance = det
      ? { thresholdPct: Number(det[1]), spreadPct: Number(det[2]), turns: Number(det[3]) }
      : { thresholdPct: 10, spreadPct: 75, turns: 5 };
  }
  // 축복 [상시] (원문): 상한 = 강화·초월 '축복의 피격 제한 수치가 최대 생명력의 N%' > 상세 '최대 생명력의 N%를 넘을 수 없습니다'
  {
    const blLine = lines.find((l) => /^-\s*(?:.*,\s*)?축복\s*\[상시\]/.test(l) && !/효과\s*상승/.test(l));
    if (blLine) {
      // 수치 우선순위 = op 칸(스킬 강화·초월 variant 반영, 포털에서 고친 값) > 원문 강화 줄 > 상세 > 효과 사전 (사용자 2026-12-06)
      const blOp = params.passiveOps?.find((o) => o.payload?.effectName === "축복" && typeof o.payload?.value === "number");
      let pct = blOp ? Number(blOp.payload!.value) : 0;
      if (!pct)
        for (const l of lines) {
          const m = l.match(/축복의\s*피격\s*제한\s*수치가\s*최대\s*생명력의\s*(\d+)%/);
          if (m) pct = Number(m[1]);
        }
      if (!pct) {
        pct = dictMechanicParams("축복", detailFor(passiveDetails, "축복")).percentage_1 ?? 40; // 스킬 상세 칸 > 효과 사전 값
      }
      const roleM = blLine.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상/);
      if (roleM) survival.blessingConditional = { ratio: pct / 100, requireAllyRole: { role: roleM[1], minCount: Number(roleM[2]) } };
      else survival.blessingRatio = Math.min(survival.blessingRatio ?? 1, pct / 100);
    }
  }

  // Starting nullify / blessing / camouflage / shield from passive
  let survHdr = "";
  for (const ln of lines) {
    if (ln === "__RESET_SELF__") survHdr = "";
    else if (!/^[-*]/.test(ln)) survHdr = ln.trim();
    // 강화·초월 줄이 생존 칸 수치를 바꿈 (머리줄 없음 또는 '자신' 아래만: 초선 '아군 2명' 보호막 22% 는 감시표 op)
    const selfHdr = survHdr === "" || survHdr === "자신";
    // '효과 상승: 보호막 흡수량이 최대 생명력의 45%' / '마법 공격력의 185%' = 개전 보호막 (초선·오를리·윤건·니아)
    const shUp = ln.match(/효과\s*상승\s*[:：]\s*보호막\s*흡수량이\s*(?:시전자\s*)?(최대\s*생명력|방어력|(?:물리\s*|마법\s*)?공격력)의\s*(\d+(?:\.\d+)?)%/);
    if (shUp && survival.startingShieldRatio && selfHdr) survival.startingShieldRatio.coeff = Number(shUp[2]) / 100;
    // '턴 상승 : 불사 지속 3턴' (베인·실비아), '턴 상승 : 위장 지속 3턴' (제인)
    const tuImm = ln.match(/턴\s*상승\s*[:：]\s*불사\s*지속\s*(\d+)\s*턴/);
    if (tuImm && survival.immortality && selfHdr && !opSurv.immortality) survival.immortality = { ...survival.immortality, turns: Number(tuImm[1]) };
    const tuCam = ln.match(/턴\s*상승\s*[:：]\s*위장\s*지속\s*(\d+)\s*턴/);
    if (tuCam && survival.startingCamouflageTurns && selfHdr) survival.startingCamouflageTurns = Number(tuCam[1]);
    // '횟수 상승 : 모든 피해 무효화 횟수 4회' (스쿨드·카일 개전 무효화)
    const nuUp = ln.match(/횟수\s*상승\s*[:：]\s*모든\s*피해\s*무효화\s*횟수\s*(\d+)\s*회/);
    if (nuUp && survival.nullifyHits && selfHdr) survival.nullifyHits = Number(nuUp[1]);
    // '생명력이 N% 이하가 되면 무효화' 는 개전 무효화가 아님 (카일 70%)
    if (!/부활\s*시|지연\s*버프|발동\s*시|생명력이\s*\d+%\s*이하/.test(ln)) {
      const nm = ln.match(/모든\s*피해\s*무효화\s*\[?피격\s*(\d+)회/);
      if (nm) {
        survival.nullifyHits = Math.max(survival.nullifyHits || 0, Number(nm[1]));
        // '전투 시작 시 아군에 공격형 영웅이 3명 이상 있을 시' (카일) → 개전 시 형 수로 판정
        const nRole = ln.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상\s*(?:편성\s*시|있을\s*(?:시|경우))/);
        if (nRole) survival.nullifyRequireAllyRole = { role: nRole[1], minCount: Number(nRole[2]) };
      }
    }
    const bl = ln.match(/최대\s*생명력의\s*(\d+)%\s*이상\s*피해를\s*받지/);
    if (bl) survival.blessingRatio = Math.min(survival.blessingRatio ?? 1, Number(bl[1]) / 100);

    if (/전투\s*시작\s*시.*위장/.test(ln) || (/자신/.test(activeText) && /^-\s*위장\s*\[?(\d+)턴/.test(ln))) {
      const tm = ln.match(/(\d+)턴/);
      survival.startingCamouflageTurns = Math.max(survival.startingCamouflageTurns || 0, tm ? Number(tm[1]) : 2);
    }
    if (
      /전투\s*시작\s*시.*모든\s*피해\s*면역/.test(ln) ||
      /^-\s*(?:턴\s*상승\s*:\s*)?모든\s*피해\s*면역/.test(ln) ||
      // 조건 없는 초월 '효과 추가 : 모든 피해 면역 [2턴 지속]' (자신) = 전투 시작 시 (사용자 확인 2026-12-05, 헤브니아 6초월)
      (/^-\s*효과\s*추가\s*[:：]\s*모든\s*피해\s*면역/.test(ln) && (survHdr === "" || survHdr === "자신"))
    ) {
      // '턴 상승 : 모든 피해 면역 지속 3턴' 은 앞 면역의 턴만: 개전 면역이 없으면(로지·바네사·백각·유신 = 생명력 50% 이하 면역) 개전 면역을 새로 만들지 않음
      const turnUpOnly = /턴\s*상승/.test(ln) && !survival.startingAllImmunityTurns;
      if (!turnUpOnly && !/생명력이\s*\d+%\s*이하|부활\s*시|발동\s*시/.test(ln)) {
        const tm = ln.match(/(\d+)턴/);
        if (tm) {
          survival.startingAllImmunityTurns = Math.max(
            survival.startingAllImmunityTurns || 0,
            Number(tm[1])
          );
        }
        if (/해제\s*불가/.test(ln)) {
          survival.startingAllImmunityUndispellable = true;
        }
      }
    }
    if (/모든\s*피해\s*면역\s*\[?해제\s*불가\]?/.test(ln)) {
      survival.startingAllImmunityUndispellable = true;
    }
    // 발동 조건이 붙은 보호막(스킬 N회 발동 시·생명력 N% 이하·적중당할 시·사망 시·권능 등)은 개전 보호막이 아님 → 감시표 op
    if (
      (/전투\s*시작\s*시.*보호막/.test(ln) || /^-\s*(?:시전자|자신).*보호막/.test(ln)) &&
      !/발동\s*(?:시|마다)|이하가\s*되면|이하\s*시|적중\s*당할|사망\s*(?:시|후)|부활|권능|처치/.test(ln.replace(/전투당\s*\d+회\s*발동|라운드당\s*\d+회\s*발동/g, ""))
    ) {
      const mMax = ln.match(/최대\s*생명력의\s*(\d+)%/);
      const mAtk = ln.match(/공격력의\s*(\d+)%/);
      const mDef = ln.match(/방어력의\s*(\d+)%/);
      const tm = ln.match(/(\d+)턴/);
      if (mMax || mAtk || mDef) {
        survival.startingShieldRatio = {
          basis: mMax ? "max_hp" : mDef ? "def" : "atk",
          coeff: Number((mMax || mDef || mAtk)![1]) / 100,
          turns: tm ? Number(tm[1]) : 3,
        };
      }
    }
  }

  // 개전 무효화·면역·위장·보호막도 op 값 (C 4단계)
  if (opSurv.blessingConditional && !survival.blessingConditional) survival.blessingConditional = opSurv.blessingConditional;
  if (opSurv.blessingRatio && !survival.blessingConditional) survival.blessingRatio = Math.min(survival.blessingRatio ?? 1, opSurv.blessingRatio);
  if (opSurv.nullifyHits) survival.nullifyHits = opSurv.nullifyHits;
  if (opSurv.nullifyRequireAllyRole) survival.nullifyRequireAllyRole = opSurv.nullifyRequireAllyRole;
  if (opSurv.startingAllImmunityTurns) survival.startingAllImmunityTurns = opSurv.startingAllImmunityTurns;
  if (opSurv.startingCamouflageTurns) survival.startingCamouflageTurns = opSurv.startingCamouflageTurns;
  if (opSurv.startingShieldRatio) survival.startingShieldRatio = opSurv.startingShieldRatio;

  // Parse permanent self & team buffs/debuffs in passive
  let curSide:
    | "self"
    | "all_allies"
    | "all_enemies"
    | "enemies_atk_mag"
    | "enemies_def_sup_uni"
    | "skip" = "self";
  const permMap: Array<[string, string, number]> = [
    ["모든 공격력 증가", "all_atk_pct", 20],
    ["물리 공격력 증가", "phys_atk_pct", 22],
    ["마법 공격력 증가", "magic_atk_pct", 22],
    ["방어력 증가", "def_pct", 20],
    ["최대 생명력 증가", "hp_pct", 20],
    ["피해량 증가", "dmg_up_pct", 20],
    ["치명타 확률 증가", "crit_rate_pct", 20],
    ["치명타 피해 증가", "crit_dmg_pct", 30],
    ["약점 공격 확률 증가", "weak_rate_pct", 25],
    ["막기 확률 증가", "block_rate_pct", 20],
    ["효과 적중 증가", "effect_hit_pct", 37],
    ["효과 저항 증가", "effect_resist_pct", 25],
    ["효과 적용 확률 증가", "effect_apply_pct", 15],
    ["받는 피해 감소", "dr_pct", 18],
    ["모든 공격력 감소", "all_atk_pct", -22],
    ["물리 공격력 감소", "phys_atk_pct", -22],
    ["마법 공격력 감소", "magic_atk_pct", -22],
    ["방어력 감소", "def_pct", -24],
    ["받는 회복량 감소", "heal_down_pct", -44],
    ["받는 보호막 감소", "shield_down_pct", -52],
    ["물리 취약", "phys_vuln_pct", 20],
    ["마법 취약", "magic_vuln_pct", 20],
    // 2026-12-05 강화·초월 점검: 원문 [상시] 인데 칸이 없어 빠지던 효과 (상세내용 수치 우선)
    ["막기 확률 감소", "block_rate_pct", -27],
    ["치명타 확률 감소", "crit_rate_pct", -25],
    ["약점 공격 확률 감소", "weak_rate_pct", -25],
    ["효과 저항 감소", "effect_resist_pct", -30],
    ["효과 적용 확률 감소", "effect_apply_pct", -15],
    ["물리 피해량 증가", "phys_dmg_up_pct", 10],
    ["마법 피해량 증가", "magic_dmg_up_pct", 10],
    ["방어 무시 효율 증가", "def_ignore_pct", 10],
    ["감쇄", "dr_pct", 16],
    // 마법 감쇄 [상시] = 받는 마법 피해 감소 (효과 사전 sub-op magic_vuln_pct -24, 세인·에스파다·헬레니아, 2026-12-06)
    ["마법 감쇄", "magic_vuln_pct", -24],
    ["피해량 감소", "dmg_up_pct", -13],
    // '약점 공격 피해량 증가 [상시]' (린·미호) 가 '피해량 증가' 로 잘못 읽히던 것 (C 5단계에서 op 와 대조하다 발견)
    ["약점 공격 피해량 증가", "weak_dmg_up_pct", 23],
  ];

  let curAllyRoles: ReturnType<typeof allyHeaderRoles>;
  // 원문 해석이 대상 칸을 몰라 건너뛴 상시 효과 (op 경로가 만듦) → 그 '효과 상승' 줄도 새 효과로 만들지 않음
  const skippedStats = new Set<string>();
  for (const ln of lines) {
    if (ln === "__RESET_SELF__") {
      curSide = "self";
      continue;
    }
    if (/^모든\s*아군|^아군/.test(ln)) {
      curSide = "all_allies";
      curAllyRoles = allyHeaderRoles(ln);
      continue;
    }
    // '공격력이 가장 높은 아군 2명(자신 제외)' 머리줄: 원문 해석으로는 대상 칸이 없음 → 아래 op 경로가 만듦 (전엔 자신에게 한 번 더 걸림)
    if (/^[^-].*가장\s*높은\s*아군/.test(ln) && !/^자신/.test(ln)) {
      curSide = "skip";
      continue;
    }
    if (/^적군\s*\(\s*공격형/.test(ln)) {
      curSide = "enemies_atk_mag";
      continue;
    }
    if (/^적군\s*\(\s*방어형/.test(ln)) {
      curSide = "enemies_def_sup_uni";
      continue;
    }
    if (/^모든\s*적군|^적군/.test(ln)) {
      curSide = "all_enemies";
      continue;
    }
    if (/^자신/.test(ln)) {
      curSide = "self";
      continue;
    }
    if (!/상시/.test(ln) && !/효과\s*상승/.test(ln)) continue;
    if (curSide === "skip") {
      for (const [k, st] of permMap) if (ln.includes(k)) skippedStats.add(st);
      continue;
    }
    // 긴 이름 안에 든 짧은 이름은 빼기 ('물리 피해량 증가' 줄에 '피해량 증가' 가 또 걸리지 않게, '마법 감쇄' 는 감쇄 아님)
    const permHits = permMap.filter(([k]) => ln.includes(k));
    for (const [kName, stat, fb] of permHits) {
      if (permHits.some(([k2]) => k2 !== kName && k2.includes(kName))) continue;
      if (kName === "감쇄" && /마법\s*감쇄|물리\s*감쇄/.test(ln)) continue;
      // '즉사 효과 적용 확률 증가' 는 아래(compileTeamSetup)에서 자기 즉사 확률에 더함. 모든 효과 적용 확률이 아님 (아킬라·녹스)
      if (kName === "효과 적용 확률 증가" && /즉사\s*효과\s*적용\s*확률/.test(ln)) continue;
      // '피해량 감소' = 주는 피해량 감소 디버프 (챈슬러). 받는 피해 감소 글은 아님
      if (kName === "피해량 감소" && /받는\s*피해/.test(ln)) continue;
      {
        const inlineM = ln.match(/(\d+(?:\.\d+)?)%/);
        const valNum = inlineM ? Number(inlineM[1]) : glossaryMap.get(kName) ?? Math.abs(fb);
        const signed = fb < 0 ? -valNum : valNum;
        const tpl: CompiledModifierTemplate = {
          key: `${hero.id}_${stat}`,
          label: kName,
          kind: stat.includes("vuln") ? (signed > 0 ? "debuff" : "buff") : signed < 0 ? "debuff" : "buff",
          stat,
          value: signed,
          turns: 99,
          baseChance: 100,
          undispellable: true,
        };
        // '공격형 3명 이상 편성 시' 같은 편성 조건 (이브 6초월 등) → 엔진이 개전 시 아군 형 수로 확인
        const roleM = ln.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상\s*(?:편성\s*시|있을\s*(?:시|경우))/);
        if (roleM) tpl.requireAllyRole = { role: roleM[1], minCount: Number(roleM[2]) };
        // '효과 상승 : 마법 취약 20%' 는 앞에서 이미 건 같은 효과의 수치만 바꿈 (밀리아: 적군 마법 취약이 자신에게도 붙던 문제)
        if (/효과\s*상승/.test(ln) && !/상시/.test(ln)) {
          if (skippedStats.has(stat) && !permanentMods.some((m) => m.stat === stat) && !teamAuras.some((a) => a.mod.stat === stat)) continue;
          const prevPerm = permanentMods.find((m) => m.stat === stat);
          const prevAura = teamAuras.find((a) => a.mod.stat === stat);
          if (prevPerm || prevAura) {
            if (prevPerm) prevPerm.value = signed;
            if (prevAura) prevAura.mod.value = signed;
            continue;
          }
          // 앞에 같은 상시 효과가 없으면 중첩 효과(사냥술·마력 정화 등)의 수치 상승 → 감시표 중첩 실행기가 반영, 새 상시 효과로 만들지 않음
          if (/\(중첩\)/.test(passiveText)) continue;
          // 원문에 'X [상시]' 가 없으면 턴제·발동형 효과의 수치 상승 (지크 '효과 상승 : 물리 공격력 증가 27%') → 새 상시 효과 아님
          if (!new RegExp(`${kName.replace(/\s+/g, "\\s*")}\\s*\\[상시\\]`).test(passiveText)) continue;
        }
        if (curSide === "self") {
          permanentMods.push(tpl);
        } else {
          teamAuras.push({ target: curSide, mod: tpl, ...(curSide === "all_allies" && curAllyRoles ? curAllyRoles : {}) });
        }
      }
    }
  }

  // 영웅 고유 효과 [상시] (용이무모·6초월 '전투 시작 시 내비치는 세계 [상시]' 등): 스탯은 부가효과 상세에서 읽음
  {
    let side: typeof curSide = "self";
    let uRoles: ReturnType<typeof allyHeaderRoles>;
    const TRIGGER_RE = /발동\s*(?:시|마다)|사망\s*시|이하가\s*되면|당할\s*시|부활\s*시|처치\s*시|피격\s*시|보유\s*시|\d+회\s*발동/;
    for (const ln of lines) {
      if (ln === "__RESET_SELF__" || /^자신/.test(ln)) { side = "self"; continue; }
      if (/^모든\s*아군|^아군/.test(ln)) { side = "all_allies"; uRoles = allyHeaderRoles(ln); continue; }
      if (/^적군\s*\(\s*공격형/.test(ln)) { side = "enemies_atk_mag"; continue; }
      if (/^적군\s*\(\s*방어형/.test(ln)) { side = "enemies_def_sup_uni"; continue; }
      if (/^모든\s*적군|^적군/.test(ln)) { side = "all_enemies"; continue; }
      if (!/\[상시\]/.test(ln) || TRIGGER_RE.test(ln)) continue;
      const nm = ln
        .replace(/^-\s*/, "")
        .replace(/^효과\s*(?:추가|변경)\s*:\s*/, "")
        .replace(/^.*(?:편성\s*시|있을\s*(?:시|경우))\s*,?\s*/, "")
        .replace(/^전투\s*시작\s*시\s*/, "")
        .replace(/\s*\[상시\].*$/, "")
        .trim();
      if (!nm || /\d|%/.test(nm) || permMap.some(([k]) => nm.includes(k))) continue;
      const stats = customEffectStats(detailFor(passiveDetails, nm), nm, compilingSkillEnhanced, transcendence);
      if (!stats.length) continue;
      const roleM = ln.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이?\s*)?(\d+)명\s*이상/);
      for (const st of stats) {
        const tpl: CompiledModifierTemplate = {
          key: `custom_${nm}_${st.stat}`,
          label: nm,
          kind: st.value < 0 && !st.stat.includes("vuln") ? "debuff" : "buff",
          stat: st.stat,
          value: st.value,
          turns: 99,
          baseChance: 100,
          undispellable: true,
          ...(roleM ? { requireAllyRole: { role: roleM[1], minCount: Number(roleM[2]) } } : {}),
        };
        if (side === "self") { if (!permanentMods.some((m) => m.key === tpl.key)) permanentMods.push(tpl); }
        else teamAuras.push({ target: side, mod: tpl, ...(side === "all_allies" && uRoles ? uRoles : {}) });
      }
    }
  }

  // Passive counterattack rate (반격 [N% 확률] [상시] / 확률 상승 : 반격 확률 N%) — all other heroes default to 0%
  let passiveCounterRate = 0;
  for (const ln of lines) {
    if (/반격\s*발동\s*시/.test(ln)) continue;
    const cm = ln.match(/반격\s*\[?(\d+(?:\.\d+)?)%\s*확률\]?/);
    if (cm) passiveCounterRate = Math.max(passiveCounterRate, Number(cm[1]));
    const cu = ln.match(/확률\s*상승\s*:\s*반격\s*확률\s*(\d+(?:\.\d+)?)%/);
    if (cu) passiveCounterRate = Math.max(passiveCounterRate, Number(cu[1]));
  }
  // 엄호 [N% 확률] [상시] / 확률 상승 : 엄호 확률 N% (하연)
  let coverRate = 0;
  for (const ln of lines) {
    const m = ln.match(/엄호\s*\[(\d+(?:\.\d+)?)%\s*확률\]/);
    if (m) coverRate = Math.max(coverRate, Number(m[1]));
    const u = ln.match(/확률\s*상승\s*:\s*엄호\s*확률\s*(\d+(?:\.\d+)?)%/);
    if (u) coverRate = Math.max(coverRate, Number(u[1]));
  }
  // 반격·엄호 확률은 op 칸(확률, 강화·초월 반영)이 기준 (C 4단계)
  {
    const rateOf = (name: string) => {
      const o = (params.passiveOps ?? []).find((x) => String(x.payload?.effectName ?? "") === name && x.triggerType === "always" && (x.chancePct ?? 0) > 0);
      return o ? Number(o.chancePct) : 0;
    };
    const cr = rateOf("반격");
    if (cr) passiveCounterRate = cr;
    const cv = rateOf("엄호");
    if (cv) coverRate = cv;
  }
  if (coverRate > 0) {
    permanentMods.push({ key: `${hero.id}_cover_rate`, label: "엄호 확률", kind: "buff", stat: "cover_rate_pct", value: coverRate, turns: 99, baseChance: 100, undispellable: true });
  }
  if (passiveCounterRate > 0) {
    permanentMods.push({
      key: `${hero.id}_counter_rate`,
      label: "반격 확률",
      kind: "buff",
      stat: "counter_rate_pct",
      value: passiveCounterRate,
      turns: 99,
      baseChance: 100,
      undispellable: true,
    });
  }

  // '자신의 기본 공격 1회 / 스킬 1회 발동 시 모든 피해 무효화 [피격 N회] 증가 (최대 M회)' (윤건): 선언 순간 더함
  let nullifyOnDeclare: CompiledUnitSpec["nullifyOnDeclare"];
  {
    const bm = activeText.match(/기본\s*공격\s*1회\s*발동\s*시\s*모든\s*피해\s*무효화\s*\[피격\s*(\d+)회\]\s*증가\s*\(최대\s*(\d+)회\)/);
    const sm = activeText.match(/스킬\s*1회\s*발동\s*시\s*모든\s*피해\s*무효화\s*\[피격\s*(\d+)회\]\s*증가\s*\(최대\s*(\d+)회\)/);
    if (bm || sm) {
      const at = activeText.search(/모든\s*피해\s*무효화\s*\[피격\s*\d+회\]\s*증가/);
      const head = activeText.slice(0, at);
      const rm = [...head.matchAll(/(공격|마법|방어|지원|만능)형\s*영웅이?\s*(\d+)명\s*이상\s*편성\s*시\s*아래\s*효과/g)].pop();
      nullifyOnDeclare = {
        basic: bm ? Number(bm[1]) : 0,
        skill: sm ? Number(sm[1]) : 0,
        max: Math.max(Number(bm?.[2] ?? 0), Number(sm?.[2] ?? 0)) || 6,
        ...(rm ? { requireAllyRole: { role: rm[1], minCount: Number(rm[2]) } } : {}),
      };
    }
  }

  // op 가 기준 (C 1단계, 2026-12-06): 패시브 [상시] 효과는 같은 이름 op 가 있을 때만 걸고, 수치는 op 값(강화·초월 반영)을 쓴다.
  // 원문 표(permMap)·고유 효과 상세에서 만든 것만 대상 (반격·엄호 확률은 아래 칸이 따로 만듦)
  const pOps = params.passiveOps ?? [];
  // 선언 시 무효화 증가 (린·윤건): '기본 공격/스킬 1회 발동 시 모든 피해 무효화 [피격 N회] 증가 (최대 M회)' op (maxStacks 있는 것)
  if (pOps.length) {
    const nOps = pOps.filter((o) => o.opKind === "survival" && /피해\s*무효화/.test(String(o.payload?.effectName ?? "")) && (o.triggerType === "on_basic_count" || o.triggerType === "on_skill_count") && Number(o.payload?.maxStacks) > 0);
    if (nOps.length) {
      const b = nOps.find((o) => o.triggerType === "on_basic_count");
      const sOp = nOps.find((o) => o.triggerType === "on_skill_count");
      const mc = nOps[0].macroCondition;
      nullifyOnDeclare = {
        basic: Number(b?.payload?.value) || 0,
        skill: Number(sOp?.payload?.value) || 0,
        max: Math.max(...nOps.map((o) => Number(o.payload?.maxStacks) || 0)) || 6,
        ...(mc?.type === "ally_role_min" && mc.role ? { requireAllyRole: { role: mc.role.replace(/형$/, ""), minCount: mc.minCount ?? 3 } } : {}),
      };
    } else nullifyOnDeclare = undefined;
  }
  if (pOps.length) {
    // 'N인 공격기 X' 는 X 로 (아래 op 로 만드는 칸과 같은 근사, 대상 수 조건 칸은 아직 없음)
    const nk = (x: string) => x.replace(/\s+/g, "").replace(/^-/, "").replace(/[\[\]]/g, "").replace(/^표식:/, "").replace(/^\d인공격기/, "").replace(/^모든/, "").replace(/\d+중첩$/, "");
    const byName = new Map<string, import("./simTypes").EditableMicroOp[]>();
    for (const o of pOps) {
      for (const n of new Set([nk(o.name || ""), nk(String(o.payload?.effectName ?? ""))])) {
        if (!n) continue;
        byName.set(n, [...(byName.get(n) ?? []), o]);
      }
    }
    const fromText = (m: CompiledModifierTemplate) => m.key === `${hero.id}_${m.stat}` || m.key.startsWith("custom_");
    // 같은 이름 op 가 없으면 버림. '공격력 비례 X' 처럼 이름 끝이 같은 op 는 다른 실행기 몫이라 그대로 둠
    const keep = (m: CompiledModifierTemplate) =>
      !fromText(m) || byName.has(nk(m.label)) || [...byName.keys()].some((n) => n.endsWith(nk(m.label)));
    // 수치: 이름이 정확히 같은 op 하나의 % 값 (여러 스탯을 가진 고유 효과(custom_)는 상세 값 유지)
    const opValue = (m: CompiledModifierTemplate, side?: "self" | "ally" | "enemy") => {
      if (!m.key.startsWith(`${hero.id}_`)) return undefined;
      const all = byName.get(nk(m.label)) ?? [];
      // 같은 편 op 만 (헤브니아: 자신 31·아군 25 → 자신 상시는 31). 편이 맞는 op 가 없으면 전체
      const sideOps = side ? all.filter((o) => (o.targetSide ?? "self") === side && o.triggerType === "always") : [];
      const os = sideOps.length ? sideOps : all;
      const vs = [...new Set(os.map((o) => o.payload?.value).filter((x): x is number => typeof x === "number" && x > 0))];
      // 같은 이름 op 가 서로 다른 값이면(헤브니아: 자신 25·아군 19) 어느 쪽 값인지 몰라 원문 값 유지
      return vs.length === 1 ? vs[0] : undefined;
    };
    for (let i = permanentMods.length - 1; i >= 0; i--) {
      const m = permanentMods[i];
      if (!keep(m)) { permanentMods.splice(i, 1); continue; }
      const v = opValue(m, "self");
      if (v !== undefined) m.value = m.value < 0 ? -v : v;
    }
    for (let i = teamAuras.length - 1; i >= 0; i--) {
      const m = teamAuras[i].mod;
      if (!keep(m)) { teamAuras.splice(i, 1); continue; }
      const auraSide = teamAuras[i].target === "all_allies" ? "ally" : "enemy";
      const v = opValue(m, auraSide);
      // 형 거르기도 op 가 기준: 원문 머리줄 '아군 - 만능형' 을 못 읽어 모든 아군에 걸던 것 (카르마)
      if (auraSide === "ally" && !teamAuras[i].allyRoles) {
        const ro = (byName.get(nk(m.label)) ?? []).find((o) => o.targetSide === "ally" && o.triggerType === "always" && (o.targetSelector ?? "all") === "all");
        const roles = ro ? [...new Set([...`${ro.targetFilter || ""} ${ro.target || ""}`.matchAll(/(공격|마법|방어|지원|만능)형/g)].map((x) => x[1]))] : [];
        if (roles.length) Object.assign(teamAuras[i], { allyRoles: roles, includeSelf: /자신(?!\s*제외)/.test(`${ro!.targetFilter || ""} ${ro!.target || ""}`) });
      }
      if (v !== undefined) m.value = m.value < 0 ? -v : v;
    }
  }

  // 원문 해석에 없는 [상시] 능력치 op 는 op 로 만든다 (C 5단계): 대상 편(자신·아군·적군)과 형 거르기·편성 조건·수치 모두 op 에서
  if (pOps.length) {
    // 지금 원문 해석과 같은 근사: 'N인 공격기 X' 는 X 로 (대상 수 조건 칸은 아직 엔진에 없음)
    const nkP = (x: string) => x.replace(/^-/, "").replace(/[\s\[\]]+/g, "").replace(/^\d인공격기/, "").replace(/^모든(?!공격력)/, "");
    const permMapX: Array<[string, string, number]> = [
      ...permMap,
      ["받는 회복량 증가", "incoming_heal_pct", 30],
      ["받는 보호막량 증가", "shield_in_pct", 20],
      ["치명타 피해 감소", "crit_dmg_pct", -30],
    ];
    const TRIG = /발동\s*(?:시|마다)|사망\s*시|이하가\s*되면|이상일\s*(?:시|경우)|당할\s*시|부활\s*시|처치\s*시|피격\s*시|보유\s*시|마다|비례/;
    for (const o of pOps) {
      if (o.triggerType !== "always" || !["stat_mod", "resource_stack", "custom"].includes(o.opKind)) continue;
      // 초월 variant 는 글이 '효과 상승 : …' 으로 바뀌므로 원래 글로 확인
      // 단, 변형이 발동을 '전투 시작 시 … [상시]' 로 바꾼 경우(탄지로 6초월 내비치는 세계)는 변형 글
      const varTxt = OP_BASE_TEXT.has(o) && /\[상시\]/.test(o.coeffOrValue ?? "") ? o.coeffOrValue : undefined;
      const txt = (varTxt ?? OP_BASE_TEXT.get(o) ?? o.coeffOrValue ?? "").replace(/\([^)]*\)/g, "");
      if (!/\[상시\]/.test(txt) || TRIG.test(txt)) continue;
      const effName = String(o.payload?.effectName ?? o.name ?? "").replace(/^-/, "").trim();
      const aoeDmgUpM = o.opKind === "stat_mod" ? effName.replace(/[\s\[\]]+/g, "").match(/^([1-5])인공격기피해량증가$/) : null;
      const n = nkP(effName);
      const hit = aoeDmgUpM
        ? ([`${aoeDmgUpM[1]}인 공격기 피해량 증가`, `aoe_dmg_up_${aoeDmgUpM[1]}`, 25] as [string, string, number])
        : o.opKind === "stat_mod"
          ? permMapX.find(([k]) => k.replace(/\s+/g, "") === n)
          : undefined;
      // 고유 효과(용이무모·내비치는 세계·무도의 경지 등): 효과 사전 sub-op 의 스탯들 (값: 사전, 스탯 하나면 op 값)
      const customStats = !hit && !permMapX.some(([k]) => k.replace(/\s+/g, "") === n) ? customEffectStats(detailFor(passiveDetails, effName), effName, compilingSkillEnhanced, transcendence) : [];
      if (!hit && !customStats.length) continue;
      const opV = typeof o.payload?.value === "number" && o.payload.value !== 0 ? Math.abs(o.payload.value) : undefined;
      const entries: Array<{ kName: string; stat: string; signed: number; key: string }> = hit
        ? [{ kName: hit[0], stat: hit[1], signed: (hit[2] < 0 ? -1 : 1) * (opV ?? Math.abs(hit[2])), key: permMap.includes(hit) ? `${hero.id}_${hit[1]}` : `custom_${hit[0]}_${hit[1]}` }]
        : customStats.map((st) => ({
            kName: effName,
            stat: st.stat,
            signed: customStats.length === 1 && opV !== undefined ? Math.sign(st.value || 1) * opV : st.value,
            key: `custom_${effName}_${st.stat}`,
          }));
      const filter = `${o.targetFilter || ""} ${o.target || ""}`;
      const roles = [...new Set([...filter.matchAll(/(공격|마법|방어|지원|만능)형/g)].map((x) => x[1]))];
      let target: "self" | "all_allies" | "all_enemies" | "enemies_atk_mag" | "enemies_def_sup_uni" | "allies_highest_atk";
      if (o.targetSide === "self" || o.targetSelector === "self") target = "self";
      // '공격력이 가장 높은 아군 N명' (데이지·헤브니아): 전투 시작 시 공격력 순 N명 (allies_highest_atk)
      else if (o.targetSide === "ally" && o.targetSelector === "highest_atk") target = "allies_highest_atk";
      else if (o.targetSelector && o.targetSelector !== "all") continue;
      else if (o.targetSide === "ally") target = "all_allies";
      // 적에게 거는 버프(파이 6초월 '약점 공격 확률 증가 100%' = 확정 약점, 다른 칸)는 제외
      else if (o.targetSide === "enemy" && hit && !hit[1].includes("vuln") && hit[2] > 0) continue;
      else if (o.targetSide === "enemy") target = roles.length ? (roles.includes("공격") || roles.includes("마법") ? "enemies_atk_mag" : "enemies_def_sup_uni") : "all_enemies";
      else continue;
      const mc = o.macroCondition as { type?: string; role?: string; roles?: string[]; minCount?: number } | undefined;
      for (const { kName, stat, signed, key } of entries) {
        const same = (m: CompiledModifierTemplate) => (hit ? m.stat === stat : m.key === key);
        const exists = target === "self" ? permanentMods.some(same) : teamAuras.some((a) => a.target === target && same(a.mod));
        if (exists) continue;
        const tpl: CompiledModifierTemplate = {
          key,
          label: kName,
          // 고유 효과는 원문 경로와 같이 '감소(음수, 취약 제외)만 디버프' (자신에게 거는 효과 묶음)
          kind: hit ? (stat.includes("vuln") ? (signed > 0 ? "debuff" : "buff") : signed < 0 ? "debuff" : "buff") : signed < 0 && !stat.includes("vuln") ? "debuff" : "buff",
          stat,
          value: signed,
          turns: 99,
          baseChance: 100,
          undispellable: true,
          ...(mc?.type === "ally_role_min" && mc.roles?.length
        ? { requireAllyRoles: mc.roles.map((r) => ({ role: r.replace(/형$/, ""), minCount: mc.minCount ?? 1 })) }
        : mc?.type === "ally_role_min" && mc.role ? { requireAllyRole: { role: mc.role.replace(/형$/, ""), minCount: mc.minCount ?? 3 } } : {}),
        };
        if (target === "self") permanentMods.push(tpl);
        else
          teamAuras.push({
            target,
            mod: tpl,
            ...(target === "all_allies" && roles.length ? { allyRoles: roles, includeSelf: /자신(?!\s*제외)/.test(filter) } : {}),
            ...(target === "allies_highest_atk"
              ? { topCount: Number(o.targetCount) || Number(filter.match(/(\d+)\s*명/)?.[1]) || 1, includeSelf: !/자신\s*제외/.test(filter) }
              : {}),
          });
      }
    }
  }

  applyRingOverrides(survival, params.passiveOps, passiveText, ringAuthority, ringReviveRatio, ringImmTurns, hero.name);
  return {
    survival,
    permanentMods,
    teamAuras,
    // '아군 역할 지원 [상시]' (클레미스·하연): op 가 있으면 op 로
    hasRoleSupportBonus: pOps.length ? pOps.some((o) => String(o.payload?.effectName ?? "") === "아군 역할 지원") : /아군\s*역할\s*지원/.test(activeText),
    nullifyOnDeclare,
  };
}

function compilePetStats(
  petName: string,
  petSkillLevel: 0 | 1 | 2 | 3,
  catalog: SimCatalog
): {
  petFixedAtk: number;
  petFixedDef: number;
  petFixedHp: number;
  cheerMods: CompiledModifierTemplate[];
  enemyMods: CompiledModifierTemplate[];
} {
  const pet = catalog.pets.find((p) => p.name === petName);
  if (!pet) {
    return { petFixedAtk: 0, petFixedDef: 0, petFixedHp: 0, cheerMods: [], enemyMods: [] };
  }
  const lvMap = pet.skill_levels || {};
  const lvEntry = lvMap[String(petSkillLevel)] || lvMap["3"] || null;
  const stats = lvEntry?.stats || pet.cheer_stats || {};
  const cheerMods: CompiledModifierTemplate[] = [];
  const enemyMods: CompiledModifierTemplate[] = [];

  for (const [k, v] of Object.entries(stats)) {
    if (!v) continue;
    // 응원 대상이 적군뿐인 펫은 모든 키가 적군 대상, 아군·적군 둘 다인 펫(요랑·윈디)은 enemy_ 키 또는 보스 취약만 적군
    const isEnemyTarget =
      k.startsWith("enemy_") ||
      k === "boss_vulnerability_pct" ||
      (pet.cheer_target.includes("적") && !pet.cheer_target.includes("아군"));
    if (isEnemyTarget) {
      const cleanStat = k.replace(/^enemy_/, "");
      const signedVal = cleanStat.includes("vuln") ? Math.abs(v) : -Math.abs(v);
      enemyMods.push({
        key: `pet_${pet.name}_${k}`,
        label: `${pet.name} 응원`,
        kind: "debuff",
        stat: cleanStat,
        value: signedVal,
        turns: 99,
        baseChance: 100,
        undispellable: true,
      });
    } else {
      const mappedStat = k === "attack_pct" ? "all_atk_pct" : k === "defense_pct" ? "def_pct" : k;
      // 전투 시작 시 턴제 버프로 거는 응원(제오 '모든 공격력 증가')은 펫 데이터 레벨 칸 turns 로 (없으면 상시)
      const turnBuff = Number(lvEntry?.turns?.[k]) || 0;
      cheerMods.push({
        key: `pet_${pet.name}_${k}`,
        label: `${pet.name} 응원`,
        kind: "buff",
        stat: mappedStat,
        value: v,
        turns: turnBuff > 0 ? turnBuff : 99,
        baseChance: 100,
        undispellable: !(turnBuff > 0),
      });
    }
  }

  return {
    petFixedAtk: pet.attack_bonus || 0,
    petFixedDef: pet.defense_bonus || 0,
    petFixedHp: pet.hp_bonus || 0,
    cheerMods,
    enemyMods,
  };
}

export function decodeSkillToMicroOps(params: {
  heroId: string;
  heroName: string;
  attackType: SimAttackType;
  skill: {
    id: string;
    slot: string;
    kind: string;
    name: string;
    cooldown_seconds: number | null;
    awakening_gauge_cost: number | null;
    icon_path?: string | null;
    raw_excerpt: string | null;
    components_json?: string | null;
  };
  transcendence: number;
  glossary?: Map<string, number>;
}): import("./simTypes").EditableMicroOp[] {
  const { heroId, heroName, attackType, skill } = params;
  const raw = skill.raw_excerpt || "";
  const activeText = raw.split(/부가효과\s*상세내용|추가효과\s*상세내용/)[0] || raw;
  const detailText = raw.split(/부가효과\s*상세내용|추가효과\s*상세내용/)[1] || "";

  type EditableOp = import("./simTypes").EditableMicroOp;
  type OpVariant = import("./simTypes").MicroOpVariant;

  const targetLabelMap: Partial<Record<TargetSelectorKind, string>> = {
    single_enemy: "단일 적군",
    single_enemy_lowest_hp: "생명력 최저 적군",
    single_enemy_highest_atk: "공격력 최고 적군",
    single_enemy_highest_def: "방어력 최고 적군",
    single_enemy_highest_max_hp: "최대 생명력 최고 적군",
    enemies_n: "적군 N명",
    enemies_n_most_buffs: "버프 많은 적군 N명",
    enemies_front_row: "적군 전열",
    enemies_back_row: "적군 후열",
    all_enemies: "모든 적군",
    ally_lowest_hp: "생명력 최저 아군",
    all_allies: "모든 아군",
    dead_allies: "사망 아군",
    self: "자신",
  };

  const formatTargetLabel = (kind: TargetSelectorKind, count?: number): string => {
    if (kind === "enemies_n" && count) return `적군 ${count}명`;
    if (kind === "enemies_n_most_buffs" && count) return `버프 많은 적군 ${count}명`;
    if (kind === "dead_allies" && count) return count >= 5 ? "사망한 아군 전체" : `사망 아군 최대 ${count}명`;
    if (kind === "ally_lowest_hp" && count && count > 1 && count < 5) return `생명력 낮은 아군 ${count}명`;
    if (kind === "all_allies" && count && count < 5) return `아군 ${count}명`;
    return targetLabelMap[kind] || "적군";
  };

  const fakeHero = {
    id: heroId,
    name: heroName,
    rarity_code: "L",
    role: "공격형",
    forms: [],
    skills: [],
  } as unknown as Parameters<typeof parseDamageAndEffectsFromText>[0];

  const decodeAtTranscendence = (tLevel: number): EditableOp[] => {
    const ops: EditableOp[] = [];
    let seq = 1;
    const mkId = () => `${skill.id}_t${tLevel}_op_${seq++}`;

    if (skill.slot === "passive" || skill.slot === "passive_2") {
      const pSurv = compileHeroSurvivalAndPassives({
        hero: fakeHero,
        passiveText: raw,
        transcendence: tLevel,
        mainAccText: "",
        refAccText: "",
      });
      if (pSurv.survival.authority) {
        ops.push({
          id: mkId(),
          queueType: "Interrupt",
          opKind: "survival",
          name: "권능 (생존 + 보호막)",
          target: "자신",
          chancePct: 100,
          condition: "HP 1 미만 피해 시 (전투/라운드당 1회)",
          coeffOrValue: pSurv.survival.authority.shieldAtkRatio > 0 ? `보호막 공 ${Math.round(pSurv.survival.authority.shieldAtkRatio * 100)}% (${pSurv.survival.authority.shieldTurns}턴)` : "보호막 없음",
        });
      }
      if (pSurv.survival.revive) {
        ops.push({
          id: mkId(),
          queueType: "Interrupt",
          opKind: "revive",
          name: "패시브 부활",
          target: "자신",
          chancePct: 100,
          condition: "사망 시 (전투당 1회)",
          coeffOrValue: `HP ${Math.round(pSurv.survival.revive.hpRatio * 100)}%`,
        });
      }
      if (pSurv.survival.immortality) {
        ops.push({
          id: mkId(),
          queueType: "Interrupt",
          opKind: "survival",
          name: "불사",
          target: "자신",
          chancePct: 100,
          condition: "사망 시",
          coeffOrValue: `${pSurv.survival.immortality.turns}턴`,
        });
      }
      if (pSurv.survival.indomitable) {
        ops.push({
          id: mkId(),
          queueType: "Interrupt",
          opKind: "survival",
          name: "불굴",
          target: "자신",
          chancePct: 100,
          condition: "사망 시",
          coeffOrValue: `피격 ${pSurv.survival.indomitable.hits}회 버팀`,
        });
      }
      if (pSurv.survival.blessingRatio) {
        ops.push({
          id: mkId(),
          queueType: "Pre",
          opKind: "survival",
          name: "축복 [상시]",
          target: "자신",
          chancePct: 100,
          condition: "상시 / 전투 시작 조건",
          coeffOrValue: `최대 HP ${Math.round(pSurv.survival.blessingRatio * 100)}% 상한`,
        });
      }
      const deferredPermMods = [...pSurv.permanentMods];
      const pushMatchingPermMod = (ln: string) => {
        for (let pi = deferredPermMods.length - 1; pi >= 0; pi--) {
          const pm = deferredPermMods[pi];
          const labelCore = pm.label.replace(/\s*증가|\s*감소/g, "").trim();
          if (labelCore && ln.includes(labelCore)) {
            ops.push({
              id: mkId(),
              queueType: "Pre",
              opKind: "stat_mod",
              name: pm.label,
              target: curTarget,
              chancePct: 100,
              condition: /비례/.test(ln) ? "상시 (인게임 전 덱 편성 스탯 기준)" : "상시",
              coeffOrValue: `${pm.stat} ${pm.value > 0 ? `+${pm.value}` : pm.value}`,
            });
            deferredPermMods.splice(pi, 1);
          }
        }
      };
      for (const au of pSurv.teamAuras) {
        if (au.mod.stat === "effect_apply_pct" && /효과\s*적용\s*확률\s*(?:증가|감소)\s*\[상시\]/.test(activeText)) {
          continue;
        }
        ops.push({
          id: mkId(),
          queueType: "Pre",
          opKind: "stat_mod",
          name: au.mod.label,
          target: au.target.startsWith("enemies")
            ? "모든 적군"
            : au.target === "allies_front"
            ? "아군 전열"
            : au.target === "allies_back"
            ? "아군 후열"
            : "모든 아군",
          chancePct: 100,
          condition: "전투 시작 [상시/오라]",
          coeffOrValue: `${au.mod.stat} ${au.mod.value > 0 ? `+${au.mod.value}` : au.mod.value}`,
        });
      }

      const lines = activeText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      let sectionUnlocked = true;
      let curTarget = "자신";
      let inAuthorityBlock = false;
      for (const ln of lines) {
        if (/^스킬\s*강화\s*효과/.test(ln)) {
          sectionUnlocked = true;
          inAuthorityBlock = false;
          continue;
        }
        const tSec = ln.match(/^(\d+)초월\s*효과/);
        if (tSec) {
          sectionUnlocked = tLevel >= Number(tSec[1]);
          inAuthorityBlock = false;
          continue;
        }
        if (!sectionUnlocked) continue;
        if (/^(자신|모든\s*아군|모든\s*적군|적군\s*\d+명(?:\([^)]+\))?|아군\s*\([^)]+\)|아군\s*전열|아군\s*후열)$/.test(ln)) {
          curTarget = ln;
          inAuthorityBlock = false;
          continue;
        }
        if (/권능\s*발동\s*시\s*아래\s*효과\s*부여/.test(ln)) {
          inAuthorityBlock = true;
          continue;
        }
        pushMatchingPermMod(ln);
        if (/권능\s*발동\s*시/.test(ln) && !/아래\s*효과/.test(ln)) {
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: /해제/.test(ln) ? "debuff_dispel" : /회복/.test(ln) ? "heal" : /쿨타임/.test(ln) ? "cd_shift" : "stat_mod",
            name: `-${ln.replace(/^-\s*/, "").replace(/권능\s*발동\s*시\s*,?\s*/, "").split(/\[|\(/)[0].trim() || "권능 연계 효과"}`,
            target: curTarget,
            chancePct: 100,
            condition: "권능 발동 시",
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
          continue;
        }
        if (inAuthorityBlock && ln.startsWith("-")) {
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: /해제/.test(ln) ? "debuff_dispel" : /회복/.test(ln) ? "heal" : "stat_mod",
            name: ln.replace(/^-\s*/, "").split(/\[/)[0].trim(),
            target: curTarget,
            chancePct: 100,
            condition: "권능 발동 시",
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
          continue;
        }
        if (/행동\s*제어에\s*걸릴\s*시.*해제/.test(ln)) {
          ops.push({
            id: mkId(),
            queueType: "Interrupt",
            opKind: "debuff_dispel",
            name: "-행동 제어 피격 시 디버프 해제",
            target: curTarget,
            chancePct: 100,
            condition: "행동 제어 피격 시 (전투당 1회)",
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
        }
        if (/전투\s*시작\s*시.*보호막/.test(ln) && !ops.some((o) => o.opKind === "shield")) {
          const pm = ln.match(/(\d+(?:\.\d+)?)%/);
          const tm = ln.match(/(\d+)턴/);
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: "shield",
            name: "-전투 시작 보호막",
            target: curTarget,
            chancePct: 100,
            condition: "전투 시작 시",
            coeffOrValue: `${pm ? `${pm[1]}%` : "보호막"}${tm ? ` (${tm[1]}턴)` : ""}`,
          });
        }
        if (/생명력이\s*\d+%?\s*이하(?:가\s*되면|일\s*시)/.test(ln)) {
          const hpM = ln.match(/생명력이\s*(\d+)%?\s*이하/);
          const cntM = ln.match(/전투당\s*(\d+)회/);
          const roleM = ln.match(/(공격|마법|방어|지원|만능)형\s*(?:영웅이\s*)?(\d+)명\s*이상/);
          const rolePrefix = roleM ? `아군 ${roleM[1]}형 ${roleM[2]}명+ · ` : "";
          const condStr = `${rolePrefix}생명력 ${hpM ? hpM[1] : "N"}% 이하 시${cntM ? ` (전투당 ${cntM[1]}회)` : ""}`;
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: /해제/.test(ln) ? "debuff_dispel" : /회복/.test(ln) ? "heal" : /면역/.test(ln) ? "survival" : /보호막/.test(ln) ? "shield" : "passive_trigger",
            name: /해제/.test(ln) ? (/버프\s*해제/.test(ln) && !/디버프/.test(ln) ? "-버프 해제" : "-디버프 해제") : /회복/.test(ln) ? "-생명력 회복" : /면역/.test(ln) ? "-피해 면역" : /보호막/.test(ln) ? "-보호막" : "-HP 조건 발동",
            target: curTarget,
            chancePct: 100,
            condition: condStr,
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
        }
        if (/^-\s*감쇄\s*\[상시\]/.test(ln) && !ops.some((o) => o.name.includes("감쇄"))) {
          const dm = detailText.match(/받는\s*피해량이\s*(\d+(?:\.\d+)?)%\s*감소/);
          ops.push({
            id: mkId(),
            queueType: "Pre",
            opKind: "custom",
            name: "-감쇄",
            target: curTarget,
            chancePct: 100,
            condition: "상시",
            coeffOrValue: dm ? `${dm[1]}%` : "받는 피해 감소",
          });
        }
        if (/^-\s*효과\s*적용\s*확률\s*(증가|감소)\s*\[상시\]/.test(ln)) {
          const isDown = /감소/.test(ln);
          const dm = detailText.match(/효과\s*적용\s*확률이\s*(\d+(?:\.\d+)?)%/);
          ops.push({
            id: mkId(),
            queueType: "Pre",
            opKind: isDown ? "custom" : "stat_mod",
            name: isDown ? "-효과 적용 확률 감소" : "효과 적용 확률 증가",
            target: curTarget,
            chancePct: 100,
            condition: "상시",
            coeffOrValue: dm ? `${dm[1]}%` : "상시",
          });
        }
        const effUpM = ln.match(/^-\s*효과\s*상승\s*:\s*(효과\s*적용\s*확률\s*(?:증가|감소))\s*(\d+(?:\.\d+)?)%/);
        if (effUpM) {
          const targetOp = ops.find((o) => o.name.includes(effUpM[1]));
          if (targetOp) targetOp.coeffOrValue = `${effUpM[2]}%`;
        }
        const passTgtOvM = ln.match(/^-\s*대상\s*수\s*변경\s*:\s*(.+)/);
        if (passTgtOvM) {
          const newTgt = passTgtOvM[1].trim();
          for (let oi = ops.length - 1; oi >= 0; oi--) {
            if (["buff_dispel", "damage", "heal", "status_cc", "stat_mod"].includes(ops[oi].opKind)) {
              ops[oi].target = newTgt;
              break;
            }
          }
        }
        const turnUpImmM = ln.match(/^-\s*턴\s*상승\s*:\s*모든\s*피해\s*면역\s*지속\s*(\d+)턴/);
        if (turnUpImmM) {
          const immOp = ops.find((o) => o.name === "-피해 면역");
          if (immOp) {
            immOp.coeffOrValue = immOp.coeffOrValue.replace(/\[\d+턴\s*지속\]/, `[${turnUpImmM[1]}턴 지속]`);
          }
        }
        if (/^-\s*즉사\s*효과\s*적용\s*확률\s*증가\s*\[상시\]/.test(ln)) {
          const dm = detailText.match(/즉사\s*효과\s*적용\s*확률이\s*(\d+(?:\.\d+)?)%/);
          ops.push({
            id: mkId(),
            queueType: "Pre",
            opKind: "stat_mod",
            name: "즉사 효과 적용 확률 증가",
            target: curTarget,
            chancePct: 100,
            condition: "상시",
            coeffOrValue: dm ? `${dm[1]}%` : "상시",
          });
        }
        if (/전뢰의\s*표식/.test(ln) && !/상태일/.test(ln)) {
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: "stat_mod",
            name: "-표식: 전뢰의 표식",
            target: curTarget,
            chancePct: 100,
            condition: "패시브 발동 시 (카운터 누적)",
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
        }
        if (/적군\s*\d+명\s*사망\s*시/.test(ln)) {
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: "passive_trigger",
            name: ln.replace(/^-\s*/, "").match(/\[([^\]]+)\]/)?.[1] ? `-추격 [${ln.match(/\[([^\]]+)\]/)![1]}]` : "-사망 카운트 추격",
            target: curTarget,
            chancePct: 100,
            condition: `${ln.match(/적군\s*\d+명\s*사망\s*시/)![0]} (카운터 누적)`,
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
        }
        if (/(?:기본\s*공격|스킬|모든\s*공격).*?\d+회.*?(?:발동\s*시|발동마다)/.test(ln)) {
          const trigM = ln.match(/자신의\s*([^]*?(?:발동\s*시|발동마다))/);
          const trigCond = trigM ? `${trigM[1].trim()} (카운터 누적)` : "N회 발동 시 (카운터 누적)";
          const cleanBody = ln.replace(/^-\s*/, "").replace(/자신의\s*[^]*?(?:발동\s*시|발동마다)\s*/, "").trim();
          const markMatch = cleanBody.match(/\[?(표식\s*:\s*[^\]\n]+)\]?/);
          if (/피해/.test(ln)) {
            ops.push({
              id: mkId(),
              queueType: "Enqueue",
              opKind: "damage",
              name: "-추격 데미지",
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: cleanBody,
            });
          } else {
            const probM = ln.match(/\[(\d+)%\s*확률\]/);
            ops.push({
              id: mkId(),
              queueType: "Enqueue",
              opKind: markMatch ? "stat_mod" : /무효화|면역/.test(ln) ? "survival" : /감전|마비|기절|빙결|빙극|석화|수면|침묵|공포|실명/.test(ln) ? "status_cc" : /화상|출혈|중독|즉사/.test(ln) ? "status_dot" : "passive_trigger",
              name: markMatch ? `-${markMatch[1].trim()}` : `-${cleanBody.split(/\[/)[0].trim() || "추격 효과"}`,
              target: curTarget,
              chancePct: probM ? Number(probM[1]) : 100,
              condition: `${trigCond}${/피해/.test(activeText) ? " · 적중 시" : ""}`,
              coeffOrValue: cleanBody,
            });
          }
        }
        if (/(?:부활|불굴|불사)\s*발동\s*시/.test(ln)) {
          const trigNm = ln.match(/(부활|불굴|불사)\s*발동\s*시/)![1];
          ops.push({
            id: mkId(),
            queueType: "Enqueue",
            opKind: /쿨타임/.test(ln) ? "cd_shift" : /디버프\s*해제/.test(ln) ? "debuff_dispel" : /회복/.test(ln) ? "heal" : "stat_mod",
            name: /쿨타임/.test(ln) ? "-스킬 쿨타임 초기화" : /디버프\s*해제/.test(ln) ? "-디버프 해제" : /회복/.test(ln) ? "-생명력 회복" : `-${trigNm} 시 효과`,
            target: curTarget,
            chancePct: 100,
            condition: `${trigNm} 발동 시`,
            coeffOrValue: ln.replace(/^-\s*/, ""),
          });
        }
        // Step 2: General passive line fallback matchers (shield, dispel, cooldown, CC/DoT, mark) in raw text order
        const cleanLn = ln.replace(/^-\s*/, "");
        if (
          ln.startsWith("-") &&
          !/행동\s*제어에\s*걸릴\s*시|생명력이\s*\d+%?\s*이하|전투\s*시작\s*시.*보호막|발동\s*시|발동마다|상승\s*:|감쇄|효과\s*적용\s*확률/.test(ln)
        ) {
          const trigCond = /사망\s*시/.test(ln)
            ? "사망 시"
            : /피격\s*시|적중\s*당할\s*시/.test(ln)
            ? "피격 시"
            : /해제\s*시/.test(ln)
            ? "해제 시"
            : /전투\s*시작\s*시/.test(ln)
            ? "전투 시작 시"
            : "패시브 발동 시";
          const qType: EditableOp["queueType"] =
            trigCond === "사망 시" ? "Interrupt" : "Enqueue";
          if (/보호막/.test(ln) && !/보호막\s*(?:해제|감소)/.test(ln)) {
            const pm = ln.match(/(\d+(?:\.\d+)?)%/);
            const tm = ln.match(/(\d+)턴/);
            ops.push({
              id: mkId(),
              queueType: qType,
              opKind: "shield",
              name: "-보호막",
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: `${pm ? `${pm[1]}%` : "보호막"}${tm ? ` (${tm[1]}턴)` : ""}`,
            });
          }
          if (/버프\s*해제|모든\s*버프\s*해제/.test(ln)) {
            ops.push({
              id: mkId(),
              queueType: qType,
              opKind: "buff_dispel",
              name: "-버프 해제",
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: cleanLn,
            });
          }
          if (/디버프\s*해제|모든\s*디버프\s*해제/.test(ln)) {
            ops.push({
              id: mkId(),
              queueType: qType,
              opKind: "debuff_dispel",
              name: "-디버프 해제",
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: cleanLn,
            });
          }
          if (/쿨타임\s*(?:감소|증가|초기화)/.test(ln)) {
            ops.push({
              id: mkId(),
              queueType: qType,
              opKind: "cd_shift",
              name: /초기화/.test(ln) ? "-쿨타임 초기화" : /증가/.test(ln) ? "-쿨타임 증가" : "-쿨타임 감소",
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: cleanLn,
            });
          }
          const markP = ln.match(/\[?표식\s*:\s*([^\]\n]+)\]?/);
          if (markP && !/상태일/.test(ln)) {
            ops.push({
              id: mkId(),
              queueType: qType,
              opKind: "stat_mod",
              name: `-표식: ${markP[1].trim()}`,
              target: curTarget,
              chancePct: 100,
              condition: trigCond,
              coeffOrValue: cleanLn,
            });
          }
          for (const kw of ["기절", "감전", "마비", "빙결", "빙극", "석화", "수면", "침묵", "공포", "실명", "화상", "극독", "출혈", "즉사"]) {
            if (ln.includes(kw) && !ln.includes(`${kw} 면역`) && !ln.includes(`${kw} 저항`)) {
              const probM = ln.match(/\[(\d+)%\s*확률\]/);
              ops.push({
                id: mkId(),
                queueType: qType,
                opKind: ["화상", "극독", "출혈", "즉사"].includes(kw) ? "status_dot" : "status_cc",
                name: `-${kw}`,
                target: curTarget,
                chancePct: probM ? Number(probM[1]) : 100,
                condition: trigCond,
                coeffOrValue: cleanLn,
              });
            }
          }
          // Pre / Enqueue(전투 시작 시) 패시브 면역 · 무효화 · 위장 · 중첩 추출
          const immM = ln.match(/((?:행동\s*제어|지속\s*피해|모든\s*피해|물리\s*피해|마법\s*피해|감전|화상|빙결|기절|마비|석화|수면|침묵|출혈|즉사|중독|실명|공포)\s*면역)/);
          if (immM && !ops.some((o) => o.name.includes(immM[1]))) {
            const isStart = /전투\s*시작\s*시/.test(ln);
            const isConst = /상시/.test(ln);
            ops.push({
              id: mkId(),
              queueType: isStart ? "Enqueue" : isConst ? "Pre" : qType,
              opKind: "survival",
              name: `-${immM[1]}`,
              target: curTarget,
              chancePct: 100,
              condition: isStart ? "전투 시작 시" : isConst ? "상시" : trigCond,
              coeffOrValue: cleanLn,
            });
          }
          if (/모든\s*피해\s*무효화/.test(ln) && !ops.some((o) => o.name.includes("무효화"))) {
            const isStart = /전투\s*시작\s*시/.test(ln) || !/사망|부활|보유/.test(ln);
            ops.push({
              id: mkId(),
              queueType: /전투\s*시작\s*시/.test(ln) ? "Enqueue" : "Pre",
              opKind: "survival",
              name: "-모든 피해 무효화",
              target: curTarget,
              chancePct: 100,
              condition: /전투\s*시작\s*시/.test(ln) ? "전투 시작 시" : isStart ? "상시 / 개시" : trigCond,
              coeffOrValue: cleanLn,
            });
          }
          if (/^-\s*위장\s*\[|전투\s*시작\s*시.*위장/.test(ln) && !ops.some((o) => o.name.includes("위장"))) {
            ops.push({
              id: mkId(),
              queueType: "Enqueue",
              opKind: "survival",
              name: "-위장",
              target: curTarget,
              chancePct: 100,
              condition: "전투 시작 시",
              coeffOrValue: cleanLn,
            });
          }
          if (/\d+중첩/.test(ln) && !/상태일|초과/.test(ln) && !ops.some((o) => o.coeffOrValue.includes("중첩") && o.name.includes(cleanLn.slice(0, 6)))) {
            const isStart = /전투\s*시작\s*시/.test(ln);
            ops.push({
              id: mkId(),
              queueType: isStart ? "Enqueue" : "Pre",
              opKind: "stat_mod",
              name: `-${cleanLn.split(/\[/)[0].trim()}`,
              target: curTarget,
              chancePct: 100,
              condition: isStart ? "전투 시작 시" : trigCond,
              coeffOrValue: cleanLn,
            });
          }
        }
      }
      for (const pm of deferredPermMods) {
        ops.push({
          id: mkId(),
          queueType: "Pre",
          opKind: "stat_mod",
          name: pm.label,
          target: "자신",
          chancePct: 100,
          condition: /비례/.test(pm.label) ? "상시 (인게임 전 덱 편성 스탯 기준)" : "상시",
          coeffOrValue: `${pm.stat} ${pm.value > 0 ? `+${pm.value}` : pm.value}`,
        });
      }
      if (/우위/.test(activeText)) {
        ops.push({
          id: mkId(),
          queueType: "Enqueue",
          opKind: "passive_trigger",
          name: "우위 디버프 부여",
          target: "공격자",
          chancePct: 100,
          condition: "피격 시 지정 능력치 우위",
          coeffOrValue: "빗나감 확정 · 피감 20% · 방깎/빗나감 2턴",
        });
      }
      if (/반격\s*발동\s*시/.test(activeText) || /반격\s*\[/.test(activeText)) {
        ops.push({
          id: mkId(),
          queueType: "Enqueue",
          opKind: "passive_trigger",
          name: "반격 패시브",
          target: "공격자 / 적군",
          chancePct: 38,
          condition: "피격 시 (턴당 팀 1회)",
          coeffOrValue: "전용 반격 / 기본 공격",
        });
      }
      if (ops.length === 0 && detailText.trim().length >= 0) {
        ops.push({
          id: mkId(),
          queueType: "Pre",
          opKind: "passive_trigger",
          name: skill.name,
          target: "자신 / 아군",
          chancePct: 100,
          condition: "패시브 원문 참조",
          coeffOrValue: "고유 효과",
        });
      }
      return ops;
    }

    const fakeSk = {
      id: skill.id,
      form_id: "",
      hero_id: heroId,
      slot: skill.slot,
      kind: skill.kind,
      name: skill.name,
      cooldown_seconds: skill.cooldown_seconds,
      awakening_gauge_cost: skill.awakening_gauge_cost,
      icon_path: skill.icon_path || null,
      raw_excerpt: raw,
      components: [],
    } as unknown as Parameters<typeof parseDamageAndEffectsFromText>[1];

    const compiled = parseDamageAndEffectsFromText(
      fakeHero,
      fakeSk,
      tLevel,
      attackType
    );
    const defaultTgt = formatTargetLabel(compiled.targetKind, compiled.targetCount);
    const hasAttack =
      compiled.atkCoeffPerHit > 0 ||
      compiled.defCoeffPerHit > 0 ||
      compiled.casterMaxHpCoeffPerHit > 0 ||
      compiled.targetMaxHpCoeffPerHit > 0 ||
      (compiled.fixedDamagePerHit ?? 0) > 0;

    const lineMap = compiled.opLineIndexMap || {};
    const orderedPreAndInt: Array<{ lineIdx: number; op: EditableOp }> = [];
    const pushOrdered = (lineIdx: number | undefined, op: EditableOp) => {
      orderedPreAndInt.push({ lineIdx: lineIdx ?? 999, op });
    };

    if (compiled.reviveHpRatio && compiled.reviveHpRatio > 0) {
      pushOrdered(lineMap["revive"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "revive",
        name: "-부활",
        target: formatTargetLabel("dead_allies", compiled.reviveMaxCount ?? 1),
        chancePct: 100,
        condition: "사망 아군 존재 시",
        coeffOrValue: `HP ${Math.round(compiled.reviveHpRatio * 100)}%${compiled.reviveWithImmortalityTurns ? ` + 불사 ${compiled.reviveWithImmortalityTurns}턴` : ""}`,
      });
      if (compiled.reviveWithAuthority) {
        const authTurnM = activeText.match(/권능\s*\[?(\d+)턴/);
        pushOrdered((lineMap["revive"] ?? 0) + 0.1, {
          id: mkId(),
          queueType: "Pre",
          opKind: "stat_mod",
          name: "-권능 부여",
          target: "부활 시킨 아군들",
          chancePct: 100,
          condition: "없음",
          coeffOrValue: `권능 [${authTurnM ? authTurnM[1] : 2}턴 지속]`,
        });
      }
    }
    if (compiled.healCoeff && compiled.healCoeff > 0) {
      pushOrdered(lineMap["heal"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "heal",
        name: "-회복",
        target: defaultTgt,
        chancePct: 100,
        condition: "즉시 회복",
        coeffOrValue: `${compiled.healBasis ?? "atk"} ${Math.round(compiled.healCoeff * 100)}%`,
      });
    }
    if (compiled.shieldCoeff && compiled.shieldCoeff > 0) {
      pushOrdered(lineMap["shield"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "shield",
        name: "-보호막",
        target: defaultTgt,
        chancePct: 100,
        condition: "없음",
        coeffOrValue: `${compiled.shieldBasis ?? "atk"} ${Math.round(compiled.shieldCoeff * 100)}% (${compiled.shieldTurns ?? 2}턴)`,
      });
    }
    if (compiled.dispelAllyDebuffCount > 0) {
      pushOrdered(lineMap["debuff_dispel"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "debuff_dispel",
        name: "-디버프 해제",
        target: "아군",
        chancePct: 100,
        condition: "FIFO",
        coeffOrValue: `${compiled.dispelAllyDebuffCount >= 99 ? "모든" : compiled.dispelAllyDebuffCount}개`,
      });
    }
    if (compiled.reduceAllyCdSec > 0) {
      pushOrdered(lineMap["cd_down"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "cd_shift",
        name: compiled.reduceAllyCdSec >= 999 ? "-쿨타임 초기화" : "-쿨타임 감소",
        target: "아군 / 자신",
        chancePct: 100,
        condition: "없음",
        coeffOrValue: compiled.reduceAllyCdSec >= 999 ? "스킬 쿨타임 초기화" : `-${compiled.reduceAllyCdSec}초`,
      });
    }
    for (const bm of compiled.appliedModifiers.filter((a) => a.mod.timing === "before_damage")) {
      const bmTgt = bm.targetOverride
        ? formatTargetLabel(bm.targetOverride, bm.targetCount)
        : bm.side === "self"
        ? "자신"
        : bm.side === "ally"
        ? "아군"
        : defaultTgt;
      pushOrdered(bm.mod.lineIndex, {
        id: mkId(),
        queueType: "Pre",
        opKind: bm.mod.kind === "cc" ? "status_cc" : "stat_mod",
        name: `-${bm.mod.label}`,
        target: bmTgt,
        chancePct: bm.mod.baseChance,
        condition: bm.mod.minTargetHpPct ? `현재 HP ${bm.mod.minTargetHpPct}% 이상` : "피격 전",
        coeffOrValue: `${bm.mod.value}% (${bm.mod.turns}턴)`,
      });
    }
    if (compiled.hpConversion) {
      pushOrdered(lineMap["hp_conversion"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "hp_conversion",
        name: "-생명력 전환",
        target: defaultTgt,
        chancePct: 100,
        condition: "면역·무효화 무시",
        coeffOrValue: `HP ${compiled.hpConversion.targetPct}%로 전환`,
      });
    }
    if (compiled.dispelEnemyBuffCount > 0 || compiled.reduceEnemyBuffTurns > 0) {
      const isBuffDispel = compiled.dispelEnemyBuffCount > 0;
      pushOrdered(isBuffDispel ? lineMap["buff_dispel"] : lineMap["turn_reduce"], {
        id: mkId(),
        queueType: "Pre",
        opKind: isBuffDispel ? "buff_dispel" : "turn_reduce",
        name: isBuffDispel ? "-버프 해제" : "-턴제 버프 감소",
        target: defaultTgt,
        chancePct: 100,
        condition: hasAttack ? "적중 시" : "적중 시 (비공격: 자체 빗나감·약공만 판정)",
        coeffOrValue: isBuffDispel
          ? `${compiled.dispelEnemyBuffCount >= 99 ? "모든" : compiled.dispelEnemyBuffCount}개`
          : `-${compiled.reduceEnemyBuffTurns}턴`,
      });
    }
    if (compiled.extendEnemyDebuffTurns && compiled.extendEnemyDebuffTurns > 0) {
      pushOrdered(lineMap["debuff_extend"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "turn_extend",
        name: "-턴제 디버프 증가",
        target: defaultTgt,
        chancePct: 100,
        condition: hasAttack ? "적중 시" : "적중 시",
        coeffOrValue: `+${compiled.extendEnemyDebuffTurns}턴`,
      });
    }
    if (hasAttack) {
      const parts: string[] = [];
      if (compiled.atkCoeffPerHit > 0) parts.push(`공 ${Math.round(compiled.atkCoeffPerHit * 100)}%`);
      if (compiled.defCoeffPerHit > 0) parts.push(`방 ${Math.round(compiled.defCoeffPerHit * 100)}%`);
      if (compiled.casterMaxHpCoeffPerHit > 0) parts.push(`자신HP ${Math.round(compiled.casterMaxHpCoeffPerHit * 100)}%`);
      if (compiled.targetMaxHpCoeffPerHit > 0) parts.push(`대상HP ${Math.round(compiled.targetMaxHpCoeffPerHit * 100)}%`);
      if (compiled.fixedDamagePerHit) parts.push(`고정 ${compiled.fixedDamagePerHit}`);
      if (compiled.ignoreDefensePct > 0) parts.push(`방무 ${compiled.ignoreDefensePct}%`);
      if (compiled.isPenetrate) parts.push("관통");
      pushOrdered(lineMap["damage"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "damage",
        name: "-데미지",
        target: defaultTgt,
        chancePct: 100,
        condition: compiled.isGuaranteedCrit ? "치명 확정" : compiled.isGuaranteedWeak ? "약공 확정" : "일반 판정",
        coeffOrValue: `${parts.join(" + ")} × ${compiled.hits}타`,
      });
    }
    if (lineMap["bleed_detonate"] !== undefined) {
      pushOrdered(lineMap["bleed_detonate"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "damage",
        name: "-출혈 폭발",
        target: defaultTgt,
        chancePct: 100,
        condition: "출혈 보유 대상 적중 시",
        coeffOrValue: "출혈 즉시 정산 피해",
      });
    }
    if (compiled.isExecution || compiled.executionSpec) {
      pushOrdered(lineMap["exec"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "survival",
        name: "-처형",
        target: defaultTgt,
        chancePct: 100,
        condition: "생명력 조건 이하 시",
        coeffOrValue: compiled.executionSpec ? `HP ${compiled.executionSpec.hpPct}% 이하` : "즉시 처형",
      });
    }
    if (compiled.increaseEnemyCdSec > 0) {
      pushOrdered(lineMap["cd_up"], {
        id: mkId(),
        queueType: "Pre",
        opKind: "cd_shift",
        name: "-쿨타임 증가",
        target: defaultTgt,
        chancePct: 100,
        condition: hasAttack ? "적중 시" : "적중 시 (비공격: 자체 빗나감·약공만 판정)",
        coeffOrValue: `+${compiled.increaseEnemyCdSec}초`,
      });
    }
    for (const am of compiled.appliedModifiers.filter((a) => a.mod.timing !== "before_damage")) {
      const conds: string[] = [];
      if (am.mod.perDispelledBuff) conds.push("해제한 버프 개수만큼");
      if (am.mod.minTargetHpPct) conds.push(`HP ${am.mod.minTargetHpPct}% 이상`);
      if (am.mod.requireAllyRole) conds.push(`${am.mod.requireAllyRole.role}형 ${am.mod.requireAllyRole.minCount}명+`);
      const amTgt = am.targetOverride
        ? formatTargetLabel(am.targetOverride, am.targetCount)
        : am.side === "self"
        ? "자신"
        : am.side === "ally"
        ? (defaultTgt.includes("아군") ? defaultTgt : "아군")
        : defaultTgt;
      const diffScope = am.side === "enemy" && hasAttack && am.targetOverride && amTgt !== defaultTgt;
      if (am.side === "enemy" && conds.length === 0) {
        conds.push(diffScope ? "데미지 대상 적중 시 (위장 제외)" : "적중 시");
      }
      pushOrdered(am.mod.lineIndex, {
        id: mkId(),
        queueType: am.mod.perDispelledBuff ? "Interrupt" : "Pre",
        opKind:
          am.mod.kind === "cc"
            ? "status_cc"
            : am.mod.kind === "dot"
            ? "status_dot"
            : am.mod.kind === "hot"
            ? "heal"
            : "stat_mod",
        name: `-${am.mod.label}`,
        target: amTgt,
        chancePct: am.mod.baseChance,
        condition: conds.length > 0 ? conds.join(", ") : "없음",
        coeffOrValue: am.mod.maxStacks
          ? `${am.mod.value !== 1 ? `${am.mod.value}% ` : ""}중첩 [최대 ${am.mod.maxStacks}중첩]`
          : `${am.mod.value !== 1 ? `${am.mod.value}% ` : ""}(${am.mod.turns}턴)`,
      });
    }
    orderedPreAndInt.sort((a, b) => a.lineIdx - b.lineIdx);
    for (const item of orderedPreAndInt) {
      ops.push(item.op);
    }
    if (compiled.chainOnKill) {
      ops.push({
        id: mkId(),
        queueType: "Enqueue",
        opKind: "passive_trigger",
        name: `-연속 발동 [${compiled.chainOnKill.targetSkillName ?? skill.name}]`,
        target: defaultTgt,
        chancePct: 100,
        condition: "적군 처치 시",
        coeffOrValue: `위력 ${Math.round(compiled.chainOnKill.powerScale * 100)}% (최대 ${compiled.chainOnKill.maxChains}회)`,
      });
    }
    if (/막기\s*성공\s*(\d+)회\s*시.*턴제\s*버프\s*감소\s*(\d+)턴/.test(activeText)) {
      const mBlk = activeText.match(/막기\s*성공\s*(\d+)회\s*시.*턴제\s*버프\s*감소\s*(\d+)턴/);
      ops.push({
        id: mkId(),
        queueType: "Enqueue",
        opKind: "turn_reduce",
        name: "-턴제 버프 감소",
        target: "공격자",
        chancePct: 100,
        condition: `막기 성공 ${mBlk?.[1] ?? "1"}회 시 (카운터 누적)`,
        coeffOrValue: `-${mBlk?.[2] ?? "2"}턴`,
      });
    }
    if (compiled.resetCdOnKill) {
      ops.push({
        id: mkId(),
        queueType: "Enqueue",
        opKind: "cd_shift",
        name: "-처치 시 쿨타임 초기화",
        target: "자신",
        chancePct: 100,
        condition: "적군 처치 시",
        coeffOrValue: "스킬 쿨타임 초기화",
      });
    }
    if (compiled.reviveOnKill) {
      ops.push({
        id: mkId(),
        queueType: "Enqueue",
        opKind: "revive",
        name: "-처치 시 아군 부활",
        target: `사망 아군 ${compiled.reviveOnKill.count}명`,
        chancePct: 100,
        condition: "적군 처치 시",
        coeffOrValue: compiled.reviveOnKill.immortalityTurns
          ? `불사 ${compiled.reviveOnKill.immortalityTurns}턴`
          : `HP ${Math.round(compiled.reviveOnKill.hpRatio * 100)}%`,
      });
    }
    return ops;
  };

  const hasT2 = /2초월\s*효과/.test(activeText);
  const hasT6 = /6초월\s*효과/.test(activeText);
  if (!hasT2 && !hasT6) {
    return assignDefaultMacroGroups(
      decodeAtTranscendence(6).map((op) => hydrateMicroOpV2({ ...op, transcendenceTag: "base" }))
    );
  }

  const t0Ops = decodeAtTranscendence(0);
  const t2Ops = hasT2 ? decodeAtTranscendence(2) : t0Ops;
  const t6Ops = hasT6 ? decodeAtTranscendence(6) : t2Ops;

  const sameFields = (a: EditableOp, b: EditableOp) =>
    a.target === b.target &&
    a.chancePct === b.chancePct &&
    a.condition === b.condition &&
    a.coeffOrValue === b.coeffOrValue;

  const toVariant = (minT: 0 | 2 | 6, op: EditableOp): OpVariant => ({
    minTranscendence: minT,
    name: op.name,
    target: op.target,
    chancePct: op.chancePct,
    condition: op.condition,
    coeffOrValue: op.coeffOrValue,
  });

  const merged: EditableOp[] = [];
  const usedT2 = new Set<number>();
  const usedT6 = new Set<number>();
  const findMatch = (list: EditableOp[], used: Set<number>, ref: EditableOp) => {
    for (let i = 0; i < list.length; i++) {
      if (!used.has(i) && list[i].opKind === ref.opKind && list[i].name === ref.name && list[i].queueType === ref.queueType) {
        used.add(i);
        return list[i];
      }
    }
    return null;
  };

  for (const op0 of t0Ops) {
    const op2 = findMatch(t2Ops, usedT2, op0);
    const op6 = findMatch(t6Ops, usedT6, op0);
    const variants: OpVariant[] = [toVariant(0, op0)];
    if (op2 && !sameFields(op0, op2)) variants.push(toVariant(2, op2));
    if (op6 && !sameFields(op2 ?? op0, op6)) variants.push(toVariant(6, op6));
    if (variants.length > 1) {
      merged.push({
        ...op0,
        transcendenceTag: "t_variant",
        variants,
      });
    } else {
      merged.push({ ...op0, transcendenceTag: "base" });
    }
  }

  if (hasT2) {
    for (let i = 0; i < t2Ops.length; i++) {
      if (usedT2.has(i)) continue;
      const op2 = t2Ops[i];
      const op6 = findMatch(t6Ops, usedT6, op2);
      const variants: OpVariant[] | undefined =
        op6 && !sameFields(op2, op6) ? [toVariant(2, op2), toVariant(6, op6)] : undefined;
      merged.push({
        ...op2,
        transcendenceTag: "t2_add",
        variants,
      });
    }
  }

  if (hasT6) {
    for (let i = 0; i < t6Ops.length; i++) {
      if (usedT6.has(i)) continue;
      merged.push({
        ...t6Ops[i],
        transcendenceTag: "t6_add",
      });
    }
  }

  return assignDefaultMacroGroups(merged.map(hydrateMicroOpV2));
}

const OP_ONLY_CACHE = new WeakMap<SimHeroData, SimHeroData>();
function opOnlyHero(h: SimHeroData): SimHeroData {
  const hit = OP_ONLY_CACHE.get(h);
  if (hit) return hit;
  const hasOps = (sk: SimHeroSkillData) => safeJson<unknown[]>(sk.micro_ops_json, []).length > 0;
  const out: SimHeroData = { ...h, skills: (h.skills || []).map((sk) => (hasOps(sk) ? { ...sk, raw_excerpt: sk.name, components_json: "[]" } : sk)) };
  OP_ONLY_CACHE.set(h, out);
  return out;
}

export function compileTeamSetup(setup: TeamSetup, catalog: SimCatalog): CompiledTeamSpec {
  // 효과 사전 sub-op 등록 (고유 효과 스탯·엔진 규칙 수치를 사전에서 읽음)
  registerEffectDictionary(catalog.effects);
  const { side, teamConfig } = setup;
  // 엔진은 op 만 읽는다 (C 5단계 마무리, 2026-12-06 사용자 규칙): op 가 있는 스킬은 원문 글·분해 칸을 비우고 컴파일.
  // 원문 해석 코드는 op 가 없는 스킬(손으로 넣은 새 영웅 등)에만 남는다
  const heroMap = new Map(catalog.heroes.map((h) => [h.id, opOnlyHero(h)]));
  const formationKey = parseFormationKey(teamConfig.formation);
  const formBonus = FORMATION_TABLE[formationKey];
  const { front } = formationCounts(teamConfig.formation);

  const petCompiled = compilePetStats(
    teamConfig.petName,
    teamConfig.petSkillLevel ?? 3,
    catalog
  );

  // Sum pet potential % (applies to every hero on the team)
  let petPotAtkPct = 0;
  let petPotDefPct = 0;
  let petPotHpPct = 0;
  for (const pp of teamConfig.petPotentials || []) {
    if (pp.statKey === "attack_pct") petPotAtkPct += pp.value || 0;
    if (pp.statKey === "defense_pct") petPotDefPct += pp.value || 0;
    if (pp.statKey === "hp_pct") petPotHpPct += pp.value || 0;
  }

  const filledSlots = teamConfig.slots
    .filter((s) => Boolean(s.heroId) && heroMap.has(s.heroId))
    .slice(0, setup.maxTeamSize);

  const units: CompiledUnitSpec[] = [];
  const roleCounts: Record<string, number> = {};

  for (const sl of filledSlots) {
    const hero = heroMap.get(sl.heroId)!;
    roleCounts[hero.role] = (roleCounts[hero.role] || 0) + 1;
    // 6성 스킬 강화 끄기 (각성은 항상 강화 상태)
    compilingSkillEnhanced = sl.form === "각성" || sl.skillEnhanced !== false;

    const formDetail =
      hero.forms.find((f) => f.form === sl.form) || hero.forms[0] || null;
    const baseStats = safeJson<Record<string, number | null>>(
      formDetail?.base_stats_json,
      {}
    );
    const trEntries = safeJson<TranscendenceEntry[]>(
      formDetail?.transcendence_json,
      []
    );
    const potentials = safeJson<PotentialsData>(formDetail?.potentials_json, {
      stage_rules: [],
      levels: [],
    });
    const maxPotLv = maxPotentialLevel(potentials, sl.transcendence);
    const potSel = sl.potentials
      ? {
          attack: Math.min(Math.max(0, sl.potentials.attack || 0), maxPotLv),
          defense: Math.min(Math.max(0, sl.potentials.defense || 0), maxPotLv),
          hp: Math.min(Math.max(0, sl.potentials.hp || 0), maxPotLv),
        }
      : { attack: maxPotLv, defense: maxPotLv, hp: maxPotLv };

    const growth = calculateHeroStats({
      weaponType: hero.weapon_type,
      baseStats,
      transcendenceStats: trEntries,
      potentials,
      transcendence: sl.transcendence,
      potentialSelections: potSel,
    });

    const attackField = growth.attackField;
    const attackType: SimAttackType = attackField === "magic_attack" ? "magic" : "physical";
    const isMagic = attackType === "magic";
    const row: "front" | "back" = sl.slot <= front || sl.position === "전열" ? "front" : "back";

    const rawBaseAtk = Number(baseStats?.[attackField] ?? 0);
    const rawBaseDef = Number(baseStats?.defense ?? 0);
    const rawBaseHp = Number(baseStats?.hp ?? 0);

    const pct = {
      attack: growth.percentages.attack + petPotAtkPct + (row === "back" ? formBonus.backAtkPct : 0),
      defense: growth.percentages.defense + petPotDefPct + (row === "front" ? formBonus.frontDefPct : 0),
      hp: growth.percentages.hp + petPotHpPct,
    };

    const noGear = sl.gearSet === "노템" || sl.set1Id === "none";
    const isSupportOrTank = hero.role === "방어형" || hero.role === "지원형";
    const exEquipped = !noGear && sl.exclusiveEquipped !== false;
    const exOptions =
      sl.exclusiveOptions && sl.exclusiveOptions.length === 4
        ? sl.exclusiveOptions
        : createDefaultExclusiveOptions(hero.role);

    const flat = {
      attack:
        growth.selectedBonuses.attack +
        (noGear ? 0 : GEAR_MAX_FIXED.weaponAtk * 2) +
        (exEquipped && !isSupportOrTank ? GEAR_MAX_FIXED.exclusiveAtk : 0) +
        petCompiled.petFixedAtk,
      defense:
        growth.selectedBonuses.defense +
        (noGear ? 0 : GEAR_MAX_FIXED.armorDef * 2) +
        (exEquipped && isSupportOrTank ? GEAR_MAX_FIXED.exclusiveDef : 0) +
        petCompiled.petFixedDef,
      hp:
        growth.selectedBonuses.hp +
        (noGear ? 0 : GEAR_MAX_FIXED.armorHp * 2) +
        (exEquipped && isSupportOrTank ? GEAR_MAX_FIXED.exclusiveHp : 0) +
        petCompiled.petFixedHp,
    };

    const sec: Record<string, number> = {
      speed: Number(growth.stats.speed ?? 0),
      crit_rate: Number(growth.stats.crit_rate ?? 0),
      crit_damage: Number(growth.stats.crit_damage ?? 150),
      weak_attack_rate: Number(growth.stats.weak_attack_rate ?? 0),
      weak_attack_damage: 0,
      block_rate: Number(growth.stats.block_rate ?? 0),
      effect_hit: Number(growth.stats.effect_hit ?? 0),
      effect_resist: Number(growth.stats.effect_resist ?? 0),
      effect_apply_rate: 0,
      damage_reduction: Number(growth.stats.damage_reduction ?? 0),
      damage_amplification: Number(growth.stats.damage_amplification ?? 0),
      shred: Number(growth.stats.penetration ?? growth.stats.shred ?? 0),
      resilience: Number(growth.stats.resilience ?? 0),
      regeneration: Number(growth.stats.regeneration ?? 0),
      ignore_defense_pct: 0,
      incoming_heal_pct: 0,
    };

    const applyMap = (m: Record<string, number>) => {
      for (const [k, v] of Object.entries(m || {})) {
        if (!v) continue;
        if (k === "attack_pct" || (k === "physical_attack_pct" && !isMagic) || (k === "magic_attack_pct" && isMagic)) {
          pct.attack += v;
        } else if (k === "defense_pct") pct.defense += v;
        else if (k === "hp_pct") pct.hp += v;
        else if (k === "attack_flat") flat.attack += v;
        else if (k === "defense_flat") flat.defense += v;
        else if (k === "hp_flat") flat.hp += v;
        else if (k in sec) sec[k] += v;
      }
    };

    if (!noGear) {
      // Gear Mains (search both weapon & armor option tables so support/tank weapons like defense_pct match accurately)
      const ALL_MAIN_OPTIONS = [...WEAPON_MAIN_OPTIONS, ...ARMOR_MAIN_OPTIONS];
      const w1 = ALL_MAIN_OPTIONS.find((o) => o.key === sl.weaponMain1) || WEAPON_MAIN_OPTIONS[0];
      const w2 = ALL_MAIN_OPTIONS.find((o) => o.key === sl.weaponMain2) || WEAPON_MAIN_OPTIONS[0];
      const a1 = ALL_MAIN_OPTIONS.find((o) => o.key === sl.armorMain1) || ARMOR_MAIN_OPTIONS[0];
      const a2 = ALL_MAIN_OPTIONS.find((o) => o.key === sl.armorMain2) || ARMOR_MAIN_OPTIONS[1];
      applyMap({ [w1.key]: w1.defaultValue });
      applyMap({ [w2.key]: w2.defaultValue });
      applyMap({ [a1.key]: a1.defaultValue });
      applyMap({ [a2.key]: a2.defaultValue });

      // Gear Sub-Options (from compactSubOptions)
      const subTotals: SubOptionTotals = { ...EMPTY_SUB_OPTIONS };
      for (const o of sl.compactSubOptions || []) {
        const sp = GEAR_SUB_OPTION_SPECS.find((x) => x.key === o.key);
        if (sp) subTotals[o.key] += sp.perRoll * (o.count || 0);
      }
      applyMap(subTotals as unknown as Record<string, number>);

      // Gear Sets (주는 피해량 텍스트가 피해 증폭으로 잘못 들어가 있는 구 DB 방어: 주는 피해량은 전투 중 dmg_up/boss_dmg_up으로 처리)
      const sanitizeGearStats = (stats: Record<string, number> | undefined, text: string | undefined) => {
        if (!stats) return {};
        if (stats.damage_amplification && text && /주는\s*피해량/.test(text) && !/피해\s*증폭/.test(text)) {
          const copy = { ...stats };
          delete copy.damage_amplification;
          return copy;
        }
        return stats;
      };
      const s1 = sl.set1Id || "set_2";
      const s2 = sl.set2Id || s1;
      const g1 = catalog.gearSets.find((g) => g.id === s1);
      const g2 = catalog.gearSets.find((g) => g.id === s2);
      if (s1 === s2 && g1) applyMap(sanitizeGearStats(g1.four_set_stats, g1.four_set_text));
      else {
        if (g1) applyMap(sanitizeGearStats(g1.two_set_stats, g1.two_set_text));
        if (g2) applyMap(sanitizeGearStats(g2.two_set_stats, g2.two_set_text));
      }
    }

    // Exclusive tuning options
    if (exEquipped) {
      for (const eo of exOptions) {
        const sp = EXCLUSIVE_EQUIP_OPTION_SPECS.find((x) => x.key === eo.key);
        if (sp) applyMap({ [sp.key]: sp.values[eo.tier || "전설"] || 0 });
      }
    }

    // Main Ring Stage-1 Base Stats (+10% / +7% / +5%)
    const mainAcc = catalog.accessories.find(
      (a) => a.base_name === sl.mainAccId && a.grade === (sl.mainAccGrade || 6)
    );
    const refAcc = catalog.accessories.find(
      (a) => a.base_name === sl.refAccId && a.grade === (sl.refAccGrade || 6)
    );
    if (mainAcc) applyMap(mainAcc.base_stats);

    // Stage 1 unfloored!
    const s1Atk = rawBaseAtk * (1 + pct.attack / 100) + flat.attack;
    const s1Def = rawBaseDef * (1 + pct.defense / 100) + flat.defense;
    const s1Hp = rawBaseHp * (1 + pct.hp / 100) + flat.hp;

    // Compile hero skills
    const formId = formDetail?.id;
    const formSkills = (hero.skills || []).filter((sk) => !formId || sk.form_id === formId);
    const compiledSkills = formSkills.map((sk) =>
      parseDamageAndEffectsFromText(hero, sk, sl.transcendence, attackType)
    );

    const basicSkill =
      compiledSkills.find((s) => s.slot === "basic") ||
      ({
        skillId: `${hero.id}_basic_fb`,
        heroId: hero.id,
        slot: "basic",
        kind: "기본 공격",
        name: "기본 공격",
        iconPath: null,
        cooldownSec: 0,
        awakeningCost: 0,
        targetKind: "single_enemy",
        targetCount: 1,
        attackType,
        hits: 1,
        atkCoeffPerHit: 1.0,
        defCoeffPerHit: 0,
        casterMaxHpCoeffPerHit: 0,
        targetMaxHpCoeffPerHit: 0,
        targetMaxHpAtkCap: 1.0,
        ignoreDefensePct: 0,
        isPenetrate: false,
        isGuaranteedCrit: false,
        isGuaranteedWeak: false,
        isExecution: false,
        isImmediateHeal: false,
        dispelEnemyBuffCount: 0,
        dispelAllyDebuffCount: 0,
        reduceEnemyBuffTurns: 0,
        reduceAllyCdSec: 0,
        increaseEnemyCdSec: 0,
        castPrecondition: "none",
        appliedModifiers: [],
        rawExcerpt: "",
      } satisfies CompiledSkillSpec);

    const transforms = buildSkillTransforms(formSkills, compiledSkills, sl.transcendence);
    const transformOnly = new Set(transforms.flatMap((t) => [t.basic, ...Object.values(t.replace)]).filter(Boolean));
    const activeSkills = compiledSkills.filter((s) => (s.slot === "skill1" || s.slot === "skill2") && !transformOnly.has(s));
    // 교체 전용 스킬을 빼고 남은 액티브가 같은 칸이면 순서대로 1·2 (쥬피: 저격자세·저격)
    if (activeSkills.length === 2 && activeSkills[0].slot === activeSkills[1].slot) {
      activeSkills[0].slot = "skill1";
      activeSkills[1].slot = "skill2";
    }
    const awakeningSkill = compiledSkills.find((s) => s.slot === "awakening") || null;
    // 패시브 칸이 둘(손오공: '기본 공격(분신)' + 미후분신술)이면 교체 전용 기본 공격이 아닌 쪽
    const passiveSkill = compiledSkills.find((s) => s.slot === "passive" && !transformOnly.has(s)) || null;
    const passiveRawText = passiveSkill?.rawExcerpt || "";
    // 방호 대상 (C 4단계): 방호 op 의 대상 칸. 형 필터 머리줄(아군 후열(만능형)) = 진형 순·최대 2명(사용자 규칙),
    // 'N명' 머리줄 = 무작위 N명, 그 아래 '대상이 X형일 경우' = 고른 뒤 그 형만. op 가 없으면 원문
    const guard = ((): import("./simTypes").GuardSpec | undefined => {
      const gOp = compiledSkills
        .filter((x) => /^passive/.test(x.slot))
        .flatMap((x) => x.microOps ?? [])
        .find((o) => String(o.payload?.effectName ?? "") === "방호" && o.targetSide === "ally");
      if (!gOp) return parseGuardSpec(passiveRawText);
      const tgt = `${gOp.target ?? ""}`;
      const row: "front" | "back" | "any" = gOp.targetSelector === "back_row" || /후열/.test(tgt) ? "back" : gOp.targetSelector === "front_row" || /전열/.test(tgt) ? "front" : "any";
      const filt = String(gOp.targetFilter ?? "").match(/(공격|마법|방어|지원|만능)형/)?.[1];
      const random = gOp.targetSelector === "n_random";
      return {
        row,
        ...(filt ? (random ? { condRole: filt } : { role: filt }) : {}),
        count: random ? gOp.targetCount ?? 2 : 2,
        random,
      };
    })();
    // 표식 대상 고정: op(payload.focusMark) 기준. 패시브 op 가 하나도 없을 때만 원문
    const passiveOpsAll = formSkills.filter((x) => /^passive/.test(x.slot)).flatMap((x) => safeJson<import("./simTypes").EditableMicroOp[]>(x.micro_ops_json, []));
    const fmOp = passiveOpsAll.find((o) => o.payload?.focusMark);
    const fmMc = fmOp?.macroCondition;
    const focusMark: import("./simTypes").FocusMarkSpec | undefined = fmOp
      ? {
          name: String(fmOp.payload?.effectName ?? fmOp.name).replace(/^-/, "").trim(),
          stats: fmOp.payload?.focusStats ?? [],
          requireAllyRole: fmMc?.type === "ally_role_min" && fmMc.role ? { role: fmMc.role.replace(/형$/, ""), minCount: fmMc.minCount ?? 3 } : undefined,
          preferAll: Boolean(fmOp.payload?.preferAll),
        }
      : passiveOpsAll.length
      ? undefined
      : parseFocusMarkSpec(passiveRawText);

    // Build passive counterattack skill if passive contains "반격 발동 시" (리, 루디, 제이브, 밀리아)
    // 반격·협공 피해는 패시브 op 중 발동 조건이 on_counter / on_coop 인 것 (C 4단계): 합성 스킬에서 시전 op 로 바꿔 덮어씀
    const specialAttackOps = (param: string): string => {
      const raw = formSkills.filter((x) => /^passive/.test(x.slot)).flatMap((x) => safeJson<import("./simTypes").EditableMicroOp[]>(x.micro_ops_json, []));
      // 변형(초월) 칸에도 발동 조건이 들어 있어 같이 바꿈 (제이브 6초월 용염)
      const imm = { triggerType: "immediate", triggerParam: undefined, condition: "즉시" };
      const ops = raw.filter((o) => o.triggerParam === param).map((o) => ({ ...o, ...imm, variants: o.variants?.map((v) => ({ ...v, ...imm })) }));
      return JSON.stringify(ops);
    };
    let counterSkill: CompiledSkillSpec | undefined;
    const counterOpsJson = specialAttackOps("on_counter");
    if (/반격\s*발동\s*시/.test(passiveRawText) || counterOpsJson !== "[]") {
      const pLines = getEffectiveSkillLines(passiveRawText, sl.transcendence, false);
      const cLines: string[] = [];
      let inCounter = false;
      for (const rawLn of pLines) {
        const ln = rawLn.trim();
        if (!ln) continue;
        if (/^반격\s*발동\s*시\s*/.test(ln)) {
          inCounter = true;
          const rest = ln.replace(/^반격\s*발동\s*시\s*/, "").trim();
          if (rest) cLines.push(rest);
          continue;
        }
        if (inCounter) {
          if (
            /^(?:모든\s*아군|아군|자신|효과\s*상승|반격\s*피해량\s*상승|확률\s*상승|효과\s*추가|효과\s*변경|회복\s*추가|2초월|6초월)/.test(
              ln
            ) &&
            !/^반격/.test(ln)
          ) {
            inCounter = false;
          } else {
            cLines.push(ln);
            continue;
          }
        }
        // Include counter-specific upgrade/transcendence lines
        if (/^-\s*반격\s*피해량\s*상승/.test(ln)) {
          cLines.push(ln.replace(/반격\s*피해량\s*상승/, "피해량 상승"));
        } else if (
          /^-\s*(?:확률\s*상승\s*:.*(?:화상|기절|감전)|효과\s*추가\s*:.*(?:물리\s*공격력\s*감소|혼란)|효과\s*변경\s*:.*(?:용염|화상))/.test(
            ln
          )
        ) {
          cLines.push(ln);
        }
      }
      if (cLines.length > 0 || counterOpsJson !== "[]") {
        const syntheticSk: SimHeroSkillData = {
          id: `${hero.id}_passive_counter`,
          hero_id: hero.id,
          form_id: formId || `${hero.id}_6`,
          slot: "basic",
          name: "반격",
          kind: "반격",
          cooldown_seconds: 0,
          awakening_gauge_cost: 0,
          icon_path: null,
          raw_excerpt: ["반격", ...cLines].join("\n"),
          components_json: "[]",
          micro_ops_json: counterOpsJson,
        };
        counterSkill = parseDamageAndEffectsFromText(hero, syntheticSk, sl.transcendence, attackType);
      }
    }

    // 협공 (쥬리·발리스타): '협공 [N% 확률] [상시]' + '협공 발동 시 적군 N명' 아래 줄 = 협공 스킬. 아군 기본 공격 시 확률로 같은 대상 공격
    let coopSkill: CompiledSkillSpec | undefined;
    let coopRate = 0;
    const coopOpsJson = specialAttackOps("on_coop");
    if (/협공\s*발동\s*시/.test(passiveRawText) || coopOpsJson !== "[]") {
      const pLines = getEffectiveSkillLines(passiveRawText, sl.transcendence, false);
      const cLines: string[] = [];
      let inCoop = false;
      for (const rawLn of pLines) {
        const ln = rawLn.trim();
        if (!ln) continue;
        const rm = ln.match(/협공\s*\[?(\d+(?:\.\d+)?)%\s*확률/) || ln.match(/확률\s*상승\s*:\s*협공\s*확률\s*(\d+(?:\.\d+)?)%/);
        if (rm && !/발동\s*시/.test(ln)) coopRate = Math.max(coopRate, Number(rm[1]));
        if (/^협공\s*발동\s*시\s*/.test(ln)) {
          inCoop = true;
          const rest = ln.replace(/^협공\s*발동\s*시\s*/, "").trim();
          if (rest) cLines.push(rest);
          continue;
        }
        if (inCoop) {
          if (/^-/.test(ln)) {
            cLines.push(ln);
            continue;
          }
          inCoop = false;
        }
        if (/^-\s*협공\s*피해량\s*상승/.test(ln)) cLines.push(ln.replace(/협공\s*피해량\s*상승/, "피해량 상승"));
      }
      {
        const coopOp = compiledSkills.filter((x) => /^passive/.test(x.slot)).flatMap((x) => x.microOps ?? []).find((o) => String(o.payload?.effectName ?? "") === "협공" && (o.chancePct ?? 0) > 0);
        if (coopOp) coopRate = Number(coopOp.chancePct);
      }
      if (cLines.length > 0 || coopOpsJson !== "[]") {
        coopSkill = parseDamageAndEffectsFromText(
          hero,
          {
            id: `${hero.id}_passive_coop`,
            hero_id: hero.id,
            form_id: formId || `${hero.id}_6`,
            slot: "basic",
            name: "협공",
            kind: "협공",
            cooldown_seconds: 0,
            awakening_gauge_cost: 0,
            icon_path: null,
            raw_excerpt: ["협공", ...cLines].join("\n"),
            components_json: "[]",
            micro_ops_json: coopOpsJson,
          },
          sl.transcendence,
          attackType
        );
      }
    }

    const passiveInfo = compileHeroSurvivalAndPassives({
      hero,
      passiveText: passiveRawText,
      transcendence: sl.transcendence,
      mainAccText: mainAcc?.effect_text_6star || "",
      refAccText: refAcc?.effect_text_6star || "",
      passiveOps: compiledSkills.filter((s) => /^passive/.test(s.slot)).flatMap((s) => s.microOps ?? []),
    });

    // 세트 특수 효과 (복수자 2세트 '주는 피해량 15%', 4세트 '주는 피해량 30% / 보스 대상으로 피해량 40%' 등)
    // 4세트에 일반 주는 피해량과 보스 대상 피해량이 함께 있으면 보스 대상 시 보스 수치(40%)가 일반 수치(30%)를 대체한다.
    if (!noGear) {
      const s1 = sl.set1Id || "set_2";
      const s2 = sl.set2Id || s1;
      const g1 = catalog.gearSets.find((g) => g.id === s1);
      const g2 = catalog.gearSets.find((g) => g.id === s2);
      if (s1 === s2 && g1) {
        const text4 = String(g1.four_set_text || "");
        const spec4 = String(g1.four_set_special || "");
        const dmg4 = text4.match(/주는\s*피해량\s*(\d+(?:\.\d+)?)%/);
        const boss4 = (spec4 || text4).match(/보스\s*대상[^\n]*피해량\s*(\d+(?:\.\d+)?)%/);
        const dmgVal = dmg4 ? Number(dmg4[1]) : 0;
        const bossVal = boss4 ? Number(boss4[1]) : 0;
        if (dmgVal > 0 && bossVal > 0) {
          passiveInfo.permanentMods.push({
            key: `gear_${g1.id}_nonboss_dmg_up`,
            label: `${g1.name} 4세트 (주는 피해 +${dmgVal}%)`,
            kind: "buff",
            stat: "nonboss_dmg_up_pct",
            value: dmgVal,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          });
          passiveInfo.permanentMods.push({
            key: `gear_${g1.id}_boss_dmg_up`,
            label: `${g1.name} 4세트 (보스 피해 +${bossVal}%)`,
            kind: "buff",
            stat: "boss_dmg_up_pct",
            value: bossVal,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          });
        } else if (bossVal > 0) {
          passiveInfo.permanentMods.push({
            key: `gear_${g1.id}_boss_dmg_up`,
            label: `${g1.name} 4세트 (보스 피해 +${bossVal}%)`,
            kind: "buff",
            stat: "boss_dmg_up_pct",
            value: bossVal,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          });
        } else if (dmgVal > 0) {
          passiveInfo.permanentMods.push({
            key: `gear_${g1.id}_dmg_up`,
            label: `${g1.name} 4세트 (주는 피해 +${dmgVal}%)`,
            kind: "buff",
            stat: "dmg_up_pct",
            value: dmgVal,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          });
        }
      } else {
        for (const g of [g1, g2]) {
          if (!g) continue;
          const dmg2 = String(g.two_set_text || "").match(/주는\s*피해량\s*(\d+(?:\.\d+)?)%/);
          const dmgVal = dmg2 ? Number(dmg2[1]) : 0;
          if (dmgVal > 0) {
            passiveInfo.permanentMods.push({
              key: `gear_${g.id}_2set_dmg_up`,
              label: `${g.name} 2세트 (주는 피해 +${dmgVal}%)`,
              kind: "buff",
              stat: "dmg_up_pct",
              value: dmgVal,
              turns: 99,
              baseChance: 100,
              undispellable: true,
            });
          }
        }
      }
    }

    // 메인·세공 장신구 전투 시작 시 부가 능력치·특수 패시브 반영 (동일 계열 중복 제외)
    {
      const RING_STAT_MAP: Record<string, string> = {
        attack_pct: "all_atk_pct",
        defense_pct: "def_pct",
        hp_pct: "hp_pct",
        crit_rate: "crit_rate_pct",
        crit_damage: "crit_dmg_pct",
        weak_attack_rate: "weak_rate_pct",
        weak_attack_damage: "weak_dmg_up_pct",
        block_rate: "block_rate_pct",
        effect_hit: "effect_hit_pct",
        effect_resist: "effect_resist_pct",
        effect_apply_rate: "effect_apply_pct",
        damage_reduction: "dr_pct",
        damage_amplification: "damage_amp_pct",
      };
      const ringEntries: Array<{ tag: "main" | "ref"; acc: NonNullable<typeof mainAcc> }> = [];
      if (mainAcc) ringEntries.push({ tag: "main", acc: mainAcc });
      if (refAcc && refAcc.base_name !== mainAcc?.base_name) ringEntries.push({ tag: "ref", acc: refAcc });
      for (const { tag, acc } of ringEntries) {
        for (const [rk, rv] of Object.entries(acc.parsed_stats || {})) {
          const val = Number(rv);
          const mapped = RING_STAT_MAP[rk];
          if (!mapped || !val) continue;
          passiveInfo.permanentMods.push({
            key: `ring_${tag}_${mapped}`,
            label: `${acc.name}`,
            kind: "buff",
            stat: mapped,
            value: val,
            turns: 99,
            baseChance: 100,
            undispellable: true,
          });
        }
        const effTxt = String(acc.effect_text_6star || "");
        const bossRing = effTxt.match(/전투\s*시작\s*시\s*보스\s*대상[^\n]*피해량\s*(\d+(?:\.\d+)?)%\s*상승/);
        if (bossRing) {
          const val = Number(bossRing[1]);
          if (val > 0) {
            passiveInfo.permanentMods.push({
              key: `ring_${tag}_boss_dmg_up`,
              label: `${acc.name} (보스 피해 +${val}%)`,
              kind: "buff",
              stat: "boss_dmg_up_pct",
              value: val,
              turns: 99,
              baseChance: 100,
              undispellable: true,
            });
          }
        }
        const siegeRing = effTxt.match(/전투\s*시작\s*시\s*1~3인\s*공격기\s*피해량\s*(\d+(?:\.\d+)?)%\s*상승/);
        if (siegeRing) {
          const val = Number(siegeRing[1]);
          if (val > 0) {
            for (const n of [1, 2, 3]) {
              passiveInfo.permanentMods.push({
                key: `ring_${tag}_aoe_dmg_up_${n}`,
                label: `${acc.name} (1~3인 피해 +${val}%)`,
                kind: "buff",
                stat: `aoe_dmg_up_${n}`,
                value: val,
                turns: 99,
                baseChance: 100,
                undispellable: true,
              });
            }
          }
        }
        const annihRing = effTxt.match(/전투\s*시작\s*시\s*4~5인\s*공격기\s*피해량\s*(\d+(?:\.\d+)?)%\s*상승/);
        if (annihRing) {
          const val = Number(annihRing[1]);
          if (val > 0) {
            for (const n of [4, 5]) {
              passiveInfo.permanentMods.push({
                key: `ring_${tag}_aoe_dmg_up_${n}`,
                label: `${acc.name} (4~5인 피해 +${val}%)`,
                kind: "buff",
                stat: `aoe_dmg_up_${n}`,
                value: val,
                turns: 99,
                baseChance: 100,
                undispellable: true,
              });
            }
          }
        }
        // 기본 공격 시 상태이상/지속피해(DoT) 부여 반지 (가시·독사·샐러맨더·기회·설원·공포·꿈·매두사·번뜩이는 반지 등)
        const basicProcRing = effTxt.match(/기본\s*공격\s*시\s*(\d+(?:\.\d+)?)%\s*확률로\s*(?:(\d+)턴간\s*)?([가-힣]+)\s*효과를\s*부여/);
        if (basicProcRing) {
          const chance = Number(basicProcRing[1]);
          const turns = basicProcRing[2] ? Number(basicProcRing[2]) : 2;
          const statusName = basicProcRing[3];
          const RING_STATUS_MAP: Record<string, { kind: "dot" | "cc"; stat: string; value: number; dotBasis?: "atk_pct" | "target_max_hp_pct" }> = {
            출혈: { kind: "dot", stat: "bleed", value: 55, dotBasis: "atk_pct" },
            화상: { kind: "dot", stat: "burn", value: 80, dotBasis: "atk_pct" },
            중독: { kind: "dot", stat: "venom", value: 5, dotBasis: "target_max_hp_pct" },
            즉사: { kind: "dot", stat: "instant_death", value: 1 },
            기절: { kind: "cc", stat: "stun", value: 1 },
            감전: { kind: "cc", stat: "shock", value: 1 },
            마비: { kind: "cc", stat: "paralysis", value: 1 },
            빙결: { kind: "cc", stat: "freeze", value: 1 },
            석화: { kind: "cc", stat: "petrify", value: 1 },
            수면: { kind: "cc", stat: "sleep", value: 1 },
            실명: { kind: "cc", stat: "blind", value: 1 },
            침묵: { kind: "cc", stat: "silence", value: 1 },
            공포: { kind: "cc", stat: "fear", value: 1 },
            혼란: { kind: "cc", stat: "confusion", value: 1 },
          };
          const spec = RING_STATUS_MAP[statusName];
          if (spec && chance > 0) {
            basicSkill.appliedModifiers.push({
              side: "enemy",
              mod: {
                key: `ring_${tag}_basic_${spec.stat}`,
                label: statusName,
                kind: spec.kind,
                stat: spec.stat,
                value: spec.value,
                turns,
                baseChance: chance,
                ...(spec.dotBasis ? { dotBasis: spec.dotBasis } : {}),
              },
            });
          }
        }
      }
    }

    // 스탯 비례 [상시] (C 4단계, 사용자 2026-12-06 '실제 스탯으로 계산'): '자신의 X 수치 N마다 Y 가 M 만큼 증가, 최대 C'.
    // X 는 덱 편성 스탯(1단계: 장비·세트·반지 포함). 단위 N 은 효과 사전(영웅 상세 값 우선), M·C 는 op 값(강화·초월 반영) > 사전.
    // 원문 해석의 기본값 표가 같은 줄에서 만들던 고정 효과(겔리두스 '막기 확률 증가 20' 등)는 지움
    let s1AtkF = s1Atk;
    let s1DefF = s1Def;
    {
      const pOps = compiledSkills.filter((s) => /^passive/.test(s.slot)).flatMap((s) => s.microOps ?? []);
      const SRC: Record<string, number> = { 공격력: s1Atk, 방어력: s1Def, "최대 생명력": s1Hp, 속공: Number(sec.speed ?? 0) };
      const DST: Record<string, string> = { "막기 확률": "block_rate_pct", "효과 적중": "effect_hit_pct", "약점 공격 확률": "weak_rate_pct", "받는 피해량 감소": "dr_pct" };
      const sq = (x: string) => x.replace(/\s+/g, "");
      for (const o of pOps) {
        if (o.opKind !== "stat_mod" || (o.targetSide && o.targetSide !== "self")) continue;
        const nm = String(o.payload?.effectName ?? o.name ?? "").replace(/^-/, "").trim();
        const m = nm.match(/^(공격력|방어력|최대\s*생명력|속공)\s*비례\s*(.+?)\s*증가$/);
        if (!m) continue;
        const srcKey = m[1].replace(/\s+/g, " ");
        const dst = m[2].trim();
        const prm = dictMechanicParams(nm, detailFor(passiveSkill?.effectDetails, nm));
        const per = prm.value_1;
        const flatDst = dst === "공격력" || dst === "방어력";
        const step = flatDst ? prm.value_2 : Number(o.payload?.value) || prm.percentage_1;
        const cap = Number(o.payload?.amount) || (flatDst ? prm.value_3 : prm.percentage_2);
        const src = SRC[srcKey];
        if (!per || !step || !src) continue;
        let v = Math.floor(src / per) * step;
        if (cap) v = Math.min(v, cap);
        // 같은 줄에서 원문 기본값 표가 만든 고정 효과 지우기 (이름이 정확히 같은 다른 op 가 없을 때만)
        const bare = `${dst} 증가`;
        const realOp = pOps.some((x) => sq(String(x.payload?.effectName ?? x.name ?? "").replace(/^-/, "")) === sq(bare));
        if (!realOp) {
          for (let i = passiveInfo.permanentMods.length - 1; i >= 0; i--) {
            if (sq(passiveInfo.permanentMods[i].label) === sq(bare)) passiveInfo.permanentMods.splice(i, 1);
          }
        }
        if (dst === "공격력") s1AtkF += v;
        else if (dst === "방어력") s1DefF += v;
        else if (DST[dst]) {
          passiveInfo.permanentMods.push({
            key: `${hero.id}_scale_${DST[dst]}`,
            label: `${nm} (${Math.round(v * 10) / 10}%)`,
            kind: "buff",
            stat: DST[dst],
            value: v,
          } as CompiledModifierTemplate);
        }
      }
    }

    // 패시브 '즉사 효과 적용 확률 증가 [상시]' (아킬라·녹스): 자기 스킬의 즉사 확률에 더한다 (35% + 25% = 60%)
    // 수치는 패시브 op 값 (C 5단계), op 가 없으면 원문 상세
    const idUpOp = compiledSkills
      .filter((s) => /^passive/.test(s.slot))
      .flatMap((s) => s.microOps ?? [])
      .find((o) => String(o.payload?.effectName ?? o.name ?? "").replace(/^-/, "").replace(/\s+/g, "") === "즉사효과적용확률증가" && typeof o.payload?.value === "number");
    const idUpM = idUpOp ? null : passiveRawText.match(/즉사\s*효과\s*적용\s*확률이\s*(\d+(?:\.\d+)?)%\s*증가/);
    if (idUpOp || idUpM) {
      const up = idUpOp ? Math.abs(Number(idUpOp.payload!.value)) : Number(idUpM![1]);
      for (const sk of [basicSkill, ...activeSkills, awakeningSkill]) {
        for (const am of sk?.appliedModifiers ?? []) {
          if (am.mod.stat === "instant_death") am.mod.baseChance = Math.min(100, am.mod.baseChance + up);
        }
      }
    }

    units.push({
      unitId: `${side}_${sl.slot}`,
      side,
      heroId: hero.id,
      name: hero.name,
      imagePath: hero.image_path,
      role: hero.role,
      form: sl.form,
      transcendence: sl.transcendence,
      skillEnhanced: compilingSkillEnhanced,
      slot: Math.min(5, Math.max(1, sl.slot)) as 1 | 2 | 3 | 4 | 5,
      row,
      attackType,
      s1Atk: s1AtkF,
      s1Def: s1DefF,
      s1Hp,
      baseSpeed: sec.speed,
      critRate: sec.crit_rate,
      critDamage: sec.crit_damage,
      weakRate: sec.weak_attack_rate,
      weakDmgUp: sec.weak_attack_damage,
      blockRate: sec.block_rate,
      effectHit: sec.effect_hit,
      effectResist: sec.effect_resist,
      effectApplyUp: sec.effect_apply_rate,
      damageReduction: sec.damage_reduction,
      damageAmp: sec.damage_amplification,
      shred: sec.shred,
      resilience: sec.resilience,
      regeneration: sec.regeneration,
      defIgnorePct: sec.ignore_defense_pct,
      incomingHealPct: sec.incoming_heal_pct,
      survival: passiveInfo.survival,
      basicSkill,
      counterSkill,
      hasCounter:
        Boolean(counterSkill) ||
        formSkills.some((fs) => /반격\s*\[\s*\d+(?:\.\d+)?%\s*확률\]/.test(String(fs.raw_excerpt || "").split(/부가\s*효과\s*상세/)[0])),
      activeSkills,
      awakeningSkill,
      passiveSkill,
      passiveRawText,
      passivePermanentMods: passiveInfo.permanentMods,
      watchGroups: buildWatchGroups(hero, formSkills, compiledSkills, sl.transcendence, attackType, catalog.opTiming ?? {}, passiveInfo.survival.ringOverride),
      ...readUnitTimings(hero.id, sl.form, passiveSkill, catalog.opTiming ?? {}),
      passiveTeamAuras: passiveInfo.teamAuras,
      hasRoleSupportBonus: passiveInfo.hasRoleSupportBonus,
      nullifyOnDeclare: passiveInfo.nullifyOnDeclare,
      guard,
      focusMark,
      transforms: transforms.length ? transforms : undefined,
      coopSkill,
      coopRate,
      ringEffects: {
        mainBaseName: sl.mainAccId || "",
        mainGrade: sl.mainAccGrade || 6,
        refBaseName: sl.refAccId || "",
        refGrade: sl.refAccGrade || 6,
      },
    });
  }

  const effectOpsByName: Record<string, import("./simTypes").EffectMicroOp[]> = {};
  if (Array.isArray(catalog.effects)) {
    for (const ef of catalog.effects) {
      if (!ef.ops_json || ef.ops_json === "[]") continue;
      try {
        const parsed = JSON.parse(ef.ops_json) as import("./simTypes").EffectMicroOp[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          effectOpsByName[ef.name] = parsed;
        }
      } catch {
        // ignore invalid ops_json
      }
    }
  }

  const rawReserved = (teamConfig.reservedSkills || []) as Array<{ skillId?: string; teamIndex?: number }>;
  const hasRoundIdx = rawReserved.some((r) => typeof r.teamIndex === "number");
  let reservedSkillIdsByRound: Record<number, string[]> | undefined;
  if (hasRoundIdx) {
    reservedSkillIdsByRound = {};
    for (const r of rawReserved) {
      if (!r.skillId) continue;
      const roundNum = (typeof r.teamIndex === "number" ? r.teamIndex : 0) + 1;
      if (!reservedSkillIdsByRound[roundNum]) reservedSkillIdsByRound[roundNum] = [];
      reservedSkillIdsByRound[roundNum].push(r.skillId);
    }
  }

  return {
    side,
    formation: formationKey,
    formationLabel: teamConfig.formation,
    petName: teamConfig.petName,
    petSkillLevel: teamConfig.petSkillLevel ?? 3,
    petCheerMods: petCompiled.cheerMods,
    petEnemyMods: petCompiled.enemyMods,
    reservedSkillIds: rawReserved
      .map((r) => r.skillId)
      .filter((id): id is string => Boolean(id)),
    ...(reservedSkillIdsByRound ? { reservedSkillIdsByRound } : {}),
    controlMode: setup.controlMode,
    units,
    totalSpeed: units.reduce((acc, u) => acc + u.baseSpeed, 0),
    roleCounts,
    effectOpsByName: Object.keys(effectOpsByName).length > 0 ? effectOpsByName : undefined,
    dispelRules: catalog.dispelRules,
    // 효과 사전(sub-op 있는 것만): 전투 엔진이 다른 번들·워커에서 돌아도 같은 사전을 쓰게 팀 스펙에 실어 보냄
    effectDict: (catalog.effects || [])
      .filter((e) => e.sub_ops_json)
      .map((e) => ({ name: e.name, detail_template: e.detail_template, sub_ops_json: e.sub_ops_json })),
  };
}
