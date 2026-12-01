import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";

export const dynamic = "force-dynamic";

function normKey(s: string): string {
  return (s || "")
    .replace(/\s*\(중첩\)\s*$/, "")
    .replace(/[\[\]\s]/g, "")
    .trim();
}

function extractGlossaryHeaderKeys(rawExcerpt: string): Set<string> {
  const keys = new Set<string>();
  if (!rawExcerpt || !rawExcerpt.includes("부가효과 상세내용")) return keys;
  const tail = rawExcerpt.split("부가효과 상세내용")[1] || "";
  for (const rawLine of tail.split(/\r?\n/)) {
    const ln = rawLine.replace("[ 펼치기 · 접기 ]", "").trim();
    if (ln.startsWith("-")) {
      keys.add(normKey(ln.replace(/^-+\s*/, "")));
    }
  }
  return keys;
}

interface MatchedSkillEntry {
  skillId: string;
  formId: string;
  form: string;
  skillName: string;
  kind: string;
  slot: string;
  iconPath: string | null;
  sectionTag: string;
  snippet: string;
}

interface MatchedHeroGroup {
  heroId: string;
  name: string;
  role: string;
  rarityLabel: string;
  rarityCode: number;
  legendaryTier: number | null;
  imagePath: string | null;
  hasAwakening: boolean;
  skills: MatchedSkillEntry[];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const effectId = searchParams.get("effectId");
    if (!effectId) {
      return NextResponse.json({ error: "missing_effect_id" }, { status: 400 });
    }

    const d1 = getRawD1();
    const eff = await d1
      .prepare("SELECT id, name, category, aliases_json FROM effects WHERE id = ?")
      .bind(effectId)
      .first<{ id: string; name: string; category: string; aliases_json: string }>();

    if (!eff) {
      return NextResponse.json({ error: "effect_not_found" }, { status: 404 });
    }

    const targetNormKeys = new Set<string>([normKey(eff.name)]);
    try {
      const aliases = JSON.parse(eff.aliases_json || "[]");
      if (Array.isArray(aliases)) {
        for (const a of aliases) {
          const nk = normKey(String(a || ""));
          if (nk) targetNormKeys.add(nk);
        }
      }
    } catch {
      // ignore invalid alias JSON
    }

    const rowsRes = await d1
      .prepare(
        `SELECT s.id AS skill_id, s.form_id, s.hero_id, s.slot, s.kind, s.name AS skill_name,
                s.icon_path, s.components_json, s.raw_excerpt,
                f.form, h.name AS hero_name, h.role, h.rarity_label, h.rarity_code,
                h.legendary_tier, h.image_path
         FROM hero_skills s
         JOIN hero_forms f ON f.id = s.form_id
         JOIN heroes h ON h.id = s.hero_id
         ORDER BY h.rarity_code DESC, COALESCE(h.legendary_tier, 1) DESC, h.name, (f.form = '각성') DESC, s.sort_order`
      )
      .all<Record<string, unknown>>();

    const heroMap = new Map<string, MatchedHeroGroup>();

    for (const r of rowsRes.results ?? []) {
      const compsRaw = String(r.components_json || "[]");
      const excerpt = String(r.raw_excerpt || "");
      let matchedSection = "";
      let snippet = "";

      try {
        const comps = JSON.parse(compsRaw) as Array<{
          section?: string;
          section_level?: number | null;
          source_text?: string;
          applied_effect_ids?: string[];
        }>;
        for (const c of comps) {
          const appliedIds = c.applied_effect_ids || [];
          if (appliedIds.includes(eff.id)) {
            if (c.section === "transcendence") {
              matchedSection = `${c.section_level || 2}초월`;
            } else if (c.section === "upgrade") {
              matchedSection = "스킬강화";
            } else {
              matchedSection = "기본";
            }
            snippet = c.source_text || "";
            break;
          }
        }
      } catch {
        // ignore
      }

      // Rule 3: In '부가효과 상세내용', match ONLY '- <표제어>' headers, never body text!
      if (!snippet) {
        const headerKeys = extractGlossaryHeaderKeys(excerpt);
        for (const tk of targetNormKeys) {
          if (headerKeys.has(tk)) {
            matchedSection = "상세효과";
            snippet = `${eff.name} 부가효과 보유`;
            break;
          }
        }
      }

      if (!snippet) continue;

        const hid = String(r.hero_id);
        let grp = heroMap.get(hid);
        if (!grp) {
          grp = {
            heroId: hid,
            name: String(r.hero_name),
            role: String(r.role),
            rarityLabel: String(r.rarity_label),
            rarityCode: Number(r.rarity_code),
            legendaryTier: r.legendary_tier === null ? null : Number(r.legendary_tier),
            imagePath: r.image_path ? String(r.image_path) : null,
            hasAwakening: false,
            skills: [],
          };
          heroMap.set(hid, grp);
        }

        const formName = String(r.form);
        if (formName === "각성") grp.hasAwakening = true;

      grp.skills.push({
        skillId: String(r.skill_id),
        formId: String(r.form_id),
        form: formName,
        skillName: String(r.skill_name),
        kind: String(r.kind),
        slot: String(r.slot),
        iconPath: r.icon_path ? String(r.icon_path) : null,
        sectionTag: matchedSection,
        snippet,
      });
    }

    const heroesList = Array.from(heroMap.values()).sort((a, b) => {
      if (a.hasAwakening !== b.hasAwakening) return a.hasAwakening ? -1 : 1;
      if (a.rarityCode !== b.rarityCode) return b.rarityCode - a.rarityCode;
      const tA = a.legendaryTier ?? 1;
      const tB = b.legendaryTier ?? 1;
      if (tA !== tB) return tB - tA;
      return a.name.localeCompare(b.name, "ko");
    });

    return NextResponse.json({
      effectId: eff.id,
      effectName: eff.name,
      totalHeroes: heroesList.length,
      heroes: heroesList,
    });
  } catch (error) {
    console.error("Effect usage API error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
