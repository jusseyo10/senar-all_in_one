export interface ParsedDamageTerm {
  scaling_stat: string;
  scaling_label: string;
  coefficient_percent?: number;
  flat_damage?: number;
  cap_attack_percent?: number;
  hit_count: number;
  attack_forms: string[];
}

export interface ParsedSkillComponent {
  section: "base" | "upgrade" | "transcendence";
  section_level: number | null;
  section_order: number;
  component_order: number;
  target_side: "ally" | "enemy" | "unknown";
  target_selector_text: string;
  component_kind: "damage" | "effect";
  damage_components: ParsedDamageTerm[];
  attack_forms: string[];
  status_effects: string[];
  conditions: string[];
  parameters: Array<{ type: string; value: number | string; unit: string }>;
  source_text: string;
  review_status: string;
}

export interface ParsedSkillResult {
  sort_order: number;
  slot: string;
  kind: string;
  name: string;
  cooldown_seconds: number | null;
  awakening_gauge_cost: number | null;
  components: ParsedSkillComponent[];
  glossary: Array<{ name: string; description: string }>;
  clean_excerpt: string;
}

const TARGET_KEYWORDS = [
  "단일 적군",
  "적군 ",
  "모든 적군",
  "자신",
  "단일 아군",
  "아군 ",
  "모든 아군",
  "모든 마법형 아군",
  "모든 공격형 아군",
  "모든 방어형 아군",
  "모든 지원형 아군",
  "모든 만능형 아군",
  "사망한 단일 아군",
  "사망한 아군",
  "주 스킬 대상과 동일",
  "최대 생명력이 가장 높은 적군",
  "공격력이 가장 높은",
  "전열 ",
  "후열 ",
];

const FORMAL_ENDINGS = [
  "합니다.",
  "됩니다.",
  "있습니다.",
  "없습니다.",
  "입습니다.",
  "않습니다.",
  "줍니다.",
  "높습니다.",
  "낮습니다.",
  "시킵니다.",
  "바뀝니다.",
];

const COMMENTARY_CUES = [
  "기댓값이",
  "이론상",
  "유도할 수 있",
  "장신구",
  "평타",
  "길드전에서",
  "결투장에서",
  "공성전에서",
  "총력전",
  "실전픽",
  "스킬이다",
  "영웅이다",
  "취급받는다",
  "채용된다",
  "선호된다",
  "무난하다",
  "유리하다",
  "아쉽다",
  "주의해야",
  "이유이기도",
  "변수를 주",
  "변수를 창",
  "상위호환",
  "하위호환",
  "트롤스킬",
  "고기방패",
  "시너지가 좋",
];

export function isTargetLine(line: string): boolean {
  const s = line.trim();
  if (!s || s.startsWith("-") || s.length > 48) return false;
  if (s.startsWith("[") && s.endsWith("]")) {
    const inner = s.slice(1, -1).trim();
    return TARGET_KEYWORDS.some((k) => inner.startsWith(k.trim()) || inner === k.trim());
  }
  if (/[%:!?]/.test(s)) return false;
  if (/(피해|회복|감소|증가|면역|부여|발동 시 아래|합니다|됩니다|확률|지속)/.test(s)) return false;
  return TARGET_KEYWORDS.some((k) => s.startsWith(k.trim()) || s.includes(k.trim()));
}

export function isCommentaryLine(line: string, inGlossary = false): boolean {
  const s = line.trim();
  if (!s) return true;
  if (
    s === "<nopad>" ||
    s === "[ 펼치기 · 접기 ]" ||
    s === "[편집]" ||
    s.startsWith("짧은 연출") ||
    s.startsWith("파일:")
  ) {
    return true;
  }
  if (/^\d+(?:\.\d+)+\.?$/.test(s)) return true;
  if ((s.startsWith("「") && s.endsWith("」")) || (s.startsWith("『") && s.endsWith("』"))) {
    return true;
  }
  if (COMMENTARY_CUES.some((cue) => s.includes(cue))) return true;

  if (inGlossary) {
    if (s.startsWith("-")) return false;
    if (/^(대상:|자신:|아군:|적군:|\*)/.test(s)) return false;
    if (FORMAL_ENDINGS.some((e) => s.endsWith(e))) return false;
    if (/(다\.|음\.|함\.|임\.)$/.test(s) && !FORMAL_ENDINGS.some((e) => s.endsWith(e))) {
      return true;
    }
    return false;
  }

  if (s.startsWith("-") || s.startsWith("*")) return false;
  if (isTargetLine(s)) return false;
  if (/^(기본 공격|스킬 강화 효과|\d+초월 효과|부가효과 상세내용|\[쿨타임\]|\[각성 게이지\])/.test(s)) {
    return false;
  }
  if (s.endsWith("아래 효과 부여")) return false;
  if (s.length >= 18 || /(다\.|며,|있어 |때문에|경우 이론상)/.test(s)) return true;
  return false;
}

export function normalizeRawSkillLines(rawText: string): string[] {
  const out: string[] = [];
  for (const rawLn of rawText.split(/\r?\n/)) {
    const ln = rawLn.replace(/[ \t]+/g, " ").replace("[ 펼치기 · 접기 ]", "").trim();
    if (!ln) continue;

    if (ln.includes("아래 효과 부여-")) {
      const idx = ln.indexOf("아래 효과 부여-");
      out.push(ln.slice(0, idx).trim() + "아래 효과 부여");
      out.push("- " + ln.slice(idx + "아래 효과 부여-".length).trim());
      continue;
    }

    const m = ln.match(
      /^((?:스킬 강화 효과|\d+초월 효과|단일 적군|적군 \d+명(?:\([^)]+\))?|모든 적군|자신|단일 아군|아군 \d+명|모든 (?:마법형 |공격형 |방어형 |지원형 |만능형 )?아군|사망한 (?:단일 아군|아군 \d+명)|주 스킬 대상과 동일\s*열 적군))\s*-\s*(.+)$/
    );
    if (m) {
      out.push(m[1].trim());
      out.push("- " + m[2].trim());
      continue;
    }
    out.push(ln);
  }
  return out;
}

export function parseEffectBullet(
  bulletText: string,
  target: string,
  section: "base" | "upgrade" | "transcendence",
  sectionLevel: number | null,
  subCondition = ""
): Omit<ParsedSkillComponent, "section_order" | "component_order"> {
  const body = bulletText.replace(/^[-*]\s*/, "").trim();
  const damage_components: ParsedDamageTerm[] = [];
  const attack_forms: string[] = [];

  if (body.includes("관통") && body.includes("피해")) attack_forms.push("pierce");
  if (body.includes("방어 무시") && body.includes("피해")) attack_forms.push("ignore_defense");
  if (body.includes("고정 피해")) attack_forms.push("fixed_damage");
  if (body.includes("추가 피해") || body.includes("추가 관통 피해") || body.includes("방어 무시 추가 피해")) {
    attack_forms.push("additional_damage");
  }

  const hitMatch = body.match(/(\d+)\s*회\s*(?:관통\s*|방어 무시\s*|추가\s*)*피해/);
  const hits = hitMatch ? Number(hitMatch[1]) : 1;

  if (
    body.includes("피해") &&
    !/^(모든 피해 무효화|물리 피해 무효화|마법 피해 무효화|피해 면역|받는 피해)/.test(body)
  ) {
    const bodyNoParen = body.replace(/\([^)]*\)/g, "");
    const capMatch = body.match(/생명력 비례 피해는\s*시전자 공격력의\s*(\d+(?:\.\d+)?)%\s*제한/);
    const capPct = capMatch ? Number(capMatch[1]) : undefined;

    const statRe =
      /(물리 공격력|마법 공격력|시전자 공격력|공격력|방어력|시전자 방어력|대상 최대 생명력|시전자 최대 생명력|최대 생명력)의\s*(\d+(?:\.\d+)?)%/g;
    let sm: RegExpExecArray | null;
    while ((sm = statRe.exec(bodyNoParen)) !== null) {
      const statKor = sm[1];
      const pct = Number(sm[2]);
      const statCodeMap: Record<string, string> = {
        "물리 공격력": "physical_attack",
        "마법 공격력": "magic_attack",
        "시전자 공격력": "attack",
        "공격력": "attack",
        "방어력": "defense",
        "시전자 방어력": "defense",
        "대상 최대 생명력": "target_max_hp",
        "시전자 최대 생명력": "caster_max_hp",
        "최대 생명력": "max_hp",
      };
      const stat_code = statCodeMap[statKor] || "attack";
      damage_components.push({
        scaling_stat: stat_code,
        scaling_label: statKor,
        coefficient_percent: pct,
        ...(capPct !== undefined && stat_code.includes("hp") ? { cap_attack_percent: capPct } : {}),
        hit_count: hits,
        attack_forms,
      });
    }
  }

  const parameters: Array<{ type: string; value: number | string; unit: string }> = [];
  const probM = body.match(/\[(\d+(?:\.\d+)?)%\s*확률\]/);
  if (probM) parameters.push({ type: "probability", value: Number(probM[1]), unit: "%" });
  const turnM = body.match(/\[(\d+)\s*턴\s*지속\]|(\d+)턴(?:\s*감소)?/);
  if (turnM) parameters.push({ type: "turns", value: Number(turnM[1] || turnM[2]), unit: "턴" });
  const shieldM = body.match(/\[피격\s*(\d+)회(?:\s*감소)?\]/);
  if (shieldM) parameters.push({ type: "hits", value: Number(shieldM[1]), unit: "회" });
  if (body.includes("[상시]")) parameters.push({ type: "duration", value: "상시", unit: "" });

  const conditions: string[] = [];
  if (subCondition) conditions.push(subCondition);

  const side: "ally" | "enemy" | "unknown" =
    target.includes("자신") || target.includes("아군")
      ? "ally"
      : target.includes("적군")
      ? "enemy"
      : "unknown";

  return {
    section,
    section_level: sectionLevel,
    target_side: side,
    target_selector_text: target,
    component_kind: damage_components.length > 0 ? "damage" : "effect",
    damage_components,
    attack_forms,
    status_effects: [],
    conditions,
    parameters,
    source_text: body,
    review_status: "parsed",
  };
}

export function parseSkillBlock(rawText: string, headingHint = "", sortOrder = 1): ParsedSkillResult {
  const lines = normalizeRawSkillLines(rawText);
  let name = "";
  let cooldown: number | null = null;
  let gauge: number | null = null;
  let section: "base" | "upgrade" | "transcendence" | "glossary" = "base";
  let sectionLevel: number | null = null;
  let currentTarget = "자신";
  let explicitSectionTarget = false;
  let subCondition = "";

  const components: ParsedSkillComponent[] = [];
  const glossary: Array<{ name: string; description: string }> = [];
  const cleanLines: string[] = [];
  let curGlossName: string | null = null;
  let curGlossDesc: string[] = [];

  function flushGlossary() {
    if (curGlossName) {
      glossary.push({ name: curGlossName, description: curGlossDesc.join(" ").trim() });
    }
    curGlossName = null;
    curGlossDesc = [];
  }

  let idx = 0;
  while (idx < lines.length) {
    const first = lines[idx++];
    if (first === "<nopad>" || first === "[편집]" || /^\d+(?:\.\d+)+\.?$/.test(first)) continue;
    name = first.replace(/^고유 지속 효과\s*-\s*/, "").trim();
    cleanLines.push(name);
    break;
  }

  for (; idx < lines.length; idx++) {
    const ln = lines[idx];
    const cdM = ln.match(/^\[쿨타임\]\s*:\s*(\d+(?:\.\d+)?)/);
    if (cdM) {
      cooldown = Number(cdM[1]);
      cleanLines.push(ln);
      continue;
    }
    const ggM = ln.match(/^\[각성 게이지\]\s*:\s*(\d+)/);
    if (ggM) {
      gauge = Number(ggM[1]);
      cleanLines.push(ln);
      continue;
    }

    if (ln === "스킬 강화 효과") {
      flushGlossary();
      section = "upgrade";
      sectionLevel = null;
      explicitSectionTarget = false;
      subCondition = "";
      cleanLines.push(ln);
      continue;
    }
    const trM = ln.match(/^(\d+)초월 효과$/);
    if (trM) {
      flushGlossary();
      section = "transcendence";
      sectionLevel = Number(trM[1]);
      explicitSectionTarget = false;
      subCondition = "";
      cleanLines.push(ln);
      continue;
    }
    if (ln.startsWith("부가효과 상세내용")) {
      section = "glossary";
      const rest = ln.slice("부가효과 상세내용".length).trim();
      cleanLines.push("부가효과 상세내용");
      if (rest.startsWith("-")) {
        curGlossName = rest.replace(/^-+/, "").trim();
        cleanLines.push(`- ${curGlossName}`);
      }
      continue;
    }

    if (isCommentaryLine(ln, section === "glossary")) {
      if (section === "glossary" && curGlossName && curGlossDesc.length > 0) {
        flushGlossary();
        break;
      }
      continue;
    }

    if (section === "glossary") {
      if (ln.startsWith("-")) {
        flushGlossary();
        curGlossName = ln.replace(/^-+/, "").trim();
        cleanLines.push(`- ${curGlossName}`);
      } else if (curGlossName) {
        curGlossDesc.push(ln);
        cleanLines.push(ln);
      }
      continue;
    }

    if (isTargetLine(ln)) {
      currentTarget = ln.replace(/^\[|\]$/g, "").trim();
      explicitSectionTarget = true;
      subCondition = "";
      cleanLines.push(currentTarget);
      continue;
    }

    if (ln.endsWith("아래 효과 부여")) {
      subCondition = ln.replace("아래 효과 부여", "").trim();
      cleanLines.push(ln);
      continue;
    }

    if (ln === name && components.length === 0) continue;

    if (ln.startsWith("-") || ln.startsWith("*")) {
      let resolvedTarget = currentTarget;
      if ((section === "upgrade" || section === "transcendence") && !explicitSectionTarget && components.length > 0) {
        const baseComps = components.filter((c) => c.section === "base");
        if (ln.includes("피해량 상승")) {
          const dmgBase = baseComps.find((c) => c.component_kind === "damage");
          if (dmgBase) resolvedTarget = dmgBase.target_selector_text;
        } else if (baseComps[0]) {
          resolvedTarget = baseComps[0].target_selector_text;
        }
      }
      const parsed = parseEffectBullet(ln, resolvedTarget, section, sectionLevel, subCondition);
      components.push({
        ...parsed,
        section_order: section === "base" ? 0 : section === "upgrade" ? 1 : 2,
        component_order: components.length,
      });
      cleanLines.push(ln);
    }
  }

  flushGlossary();

  let slot = "skill1";
  let kind = "액티브";
  if (name === "기본 공격") {
    slot = "basic";
    kind = "기본 공격";
  } else if (gauge !== null || headingHint.includes("각성 -")) {
    slot = "awakening";
    kind = "각성 스킬";
  } else if (cooldown !== null) {
    slot = sortOrder <= 2 ? "skill1" : "skill2";
    kind = "액티브";
  } else {
    slot = "passive";
    kind = "패시브";
  }

  return {
    sort_order: sortOrder,
    slot,
    kind,
    name,
    cooldown_seconds: cooldown,
    awakening_gauge_cost: gauge,
    components,
    glossary,
    clean_excerpt: cleanLines.join("\n"),
  };
}

/** Extract HTML tables from NamuWiki page HTML without external dependencies. */
export function parseNamuHeroHtml(html: string): {
  role: string;
  rarity: string;
  weapon_type: number;
  attack_type: string;
  stats: Record<string, number>;
  skills: ParsedSkillResult[];
} {
  // Strip script and style blocks
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "");

  // Walk headings and top-level tables sequentially
  const tokenRe = /<(h[2-5])[^>]*>([\s\S]*?)<\/\1>|<table[^>]*>([\s\S]*?)<\/table>/gi;
  let currentHeading = "";
  let role = "공격형";
  let rarity = "전설";
  let weaponType: number | null = null;
  const stats: Record<string, number> = {
    level: 30,
    enhancement: 5,
    physical_attack: 0,
    magic_attack: 0,
    defense: 0,
    hp: 0,
    speed: 29,
    crit_rate: 5,
    crit_damage: 150,
    weak_attack_rate: 0,
    block_rate: 0,
    damage_reduction: 0,
    effect_hit: 0,
    effect_resist: 0,
    damage_amplification: 0,
    penetration: 0,
    resilience: 0,
    regeneration: 0,
  };
  const skills: ParsedSkillResult[] = [];
  let activeIdx = 0;

  function htmlToCellText(fragment: string): string {
    return fragment
      .replace(/<(?:br|\/p|\/div|\/li)\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&#x27;/g, "'")
      .replace(/&quot;/g, '"')
      .split(/\r?\n/)
      .map((l) => l.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
  }

  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(cleaned)) !== null) {
    if (m[1]) {
      currentHeading = htmlToCellText(m[2]).replace(/\s*\[편집\]\s*$/, "").trim();
      continue;
    }
    const tableBody = m[3] || "";
    if (tableBody.includes("<table")) continue; // skip outer layout wrapper tables

    const rows: string[][] = [];
    const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trM: RegExpExecArray | null;
    while ((trM = trRe.exec(tableBody)) !== null) {
      const cells: string[] = [];
      const tdRe = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let tdM: RegExpExecArray | null;
      while ((tdM = tdRe.exec(trM[1])) !== null) {
        const txt = htmlToCellText(tdM[1]);
        if (txt) cells.push(txt);
      }
      if (cells.length > 0) rows.push(cells);
    }
    if (rows.length === 0) continue;

    if (
      currentHeading.includes("게임 내 성능") &&
      rows.some((r) => ["등급", "능력치", "물리 공격력", "마법 공격력", "공격력"].includes(r[0]))
    ) {
      const statKeyMap: Record<string, string> = {
        "물리 공격력": "physical_attack",
        "마법 공격력": "magic_attack",
        "공격력": "attack",
        "방어력": "defense",
        "생명력": "hp",
        "속공": "speed",
        "치명타 확률": "crit_rate",
        "치명타 피해": "crit_damage",
        "약점 공격 확률": "weak_attack_rate",
        "막기 확률": "block_rate",
        "받는 피해 감소": "damage_reduction",
        "효과 적중": "effect_hit",
        "효과 저항": "effect_resist",
      };
      for (const r of rows) {
        if (r[0] === "등급" && r[1]) rarity = r[1];
        else if (r[0] === "유형" && r[1]) {
          role = r[1];
          if (weaponType === null) weaponType = role === "마법형" || role === "지원형" ? 102 : 101;
        } else if (statKeyMap[r[0]] && r.length >= 2) {
          const sk = statKeyMap[r[0]];
          if (r[0] === "물리 공격력") weaponType = 101;
          if (r[0] === "마법 공격력") weaponType = 102;
          const rawCell = ["physical_attack", "magic_attack", "attack", "defense", "hp"].includes(sk)
            ? r[r.length - 1]
            : r[1];
          const nums = rawCell.match(/-?\d[\d,]*(?:\.\d+)?/g);
          if (nums?.length) {
            const val = Number(nums[nums.length - 1].replace(/,/g, ""));
            if (sk === "attack") {
              stats[weaponType === 102 ? "magic_attack" : "physical_attack"] = val;
            } else {
              stats[sk] = val;
            }
          }
        }
      }
      continue;
    }

    if (
      ["콘텐츠별 평가", "추천 장비", "진화", "패치 이력", "대사", "코스튬", "기타"].some((st) =>
        currentHeading.includes(st)
      )
    ) {
      continue;
    }

    const firstCell = rows[0]?.[0] || "";
    const isSkill =
      firstCell === "기본 공격" ||
      firstCell.includes("[쿨타임]") ||
      firstCell.includes("[각성 게이지]") ||
      (currentHeading.includes("4.1.") && rows.length >= 2 && rows[0].length === 1);
    if (!isSkill) continue;

    const joined = rows.flat().join("\n");
    if (joined.includes("파일:") && !/(피해|자신|적군|아군|\[상시\])/.test(joined)) continue;

    const parsed = parseSkillBlock(joined, currentHeading, skills.length + 1);
    if (!parsed.components.length || parsed.name.startsWith("「") || parsed.name.startsWith("『")) {
      continue;
    }
    if (parsed.kind === "액티브") {
      activeIdx += 1;
      parsed.slot = `skill${activeIdx}`;
    }
    skills.push(parsed);
  }

  const finalWeapon = weaponType ?? 101;
  return {
    role,
    rarity,
    weapon_type: finalWeapon,
    attack_type: finalWeapon === 102 ? "마법" : "물리",
    stats,
    skills,
  };
}
