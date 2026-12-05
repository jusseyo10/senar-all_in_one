import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";
import { loadOpTimingForEngine } from "@/lib/simulator/opTimingStore";
import { loadDispelRulesForEngine } from "@/lib/simulator/dispelRuleStore";

export const dynamic = "force-dynamic";

function parseJsonCol<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  try {
    const d1 = getRawD1();
    const [heroRes, formRes, skillRes, gearRes, accRes, petRes, effRes, deckRes] =
      await Promise.all([
        d1
          .prepare(
            "SELECT * FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name"
          )
          .all(),
        d1
          .prepare(
            "SELECT id, hero_id, form, image_path, base_stats_json, transcendence_json, potentials_json FROM hero_forms ORDER BY hero_id, form"
          )
          .all(),
        d1
          .prepare(
            "SELECT id, form_id, hero_id, sort_order, slot, kind, name, cooldown_seconds, awakening_gauge_cost, icon_path, components_json, raw_excerpt, micro_ops_json, micro_ops_dirty, micro_ops_comment FROM hero_skills ORDER BY sort_order"
          )
          .all(),
        d1.prepare("SELECT * FROM gear_sets ORDER BY id").all(),
        d1.prepare("SELECT * FROM accessories ORDER BY category, base_name, grade DESC").all(),
        d1.prepare("SELECT * FROM pets ORDER BY rarity, name").all(),
        d1.prepare("SELECT name, category, detail_template, aliases_json, ops_json, ops_dirty, sub_ops_json FROM effects").all(),
        d1.prepare("SELECT * FROM decks ORDER BY updated_at DESC").all(),
      ]);

    const formsByHero = new Map<string, Array<Record<string, unknown>>>();
    for (const f of formRes.results ?? []) {
      const hid = String(f.hero_id);
      const arr = formsByHero.get(hid) || [];
      arr.push(f);
      formsByHero.set(hid, arr);
    }

    const skillsByHero = new Map<string, Array<Record<string, unknown>>>();
    for (const s of skillRes.results ?? []) {
      const hid = String(s.hero_id);
      const arr = skillsByHero.get(hid) || [];
      arr.push(s);
      skillsByHero.set(hid, arr);
    }

    const heroes = (heroRes.results ?? []).map((h) => ({
      ...h,
      forms: formsByHero.get(String(h.id)) || [],
      skills: skillsByHero.get(String(h.id)) || [],
    }));

    const gearSets = (gearRes.results ?? []).map((g) => ({
      ...g,
      two_set_stats: parseJsonCol<Record<string, number>>(g.two_set_stats_json, {}),
      four_set_stats: parseJsonCol<Record<string, number>>(g.four_set_stats_json, {}),
    }));

    const accessories = (accRes.results ?? []).map((a) => ({
      ...a,
      base_stats: parseJsonCol<Record<string, number>>(a.base_stats_json, {}),
      parsed_stats: parseJsonCol<Record<string, number>>(a.parsed_stats_json, {}),
    }));

    const pets = (petRes.results ?? []).map((p) => ({
      ...p,
      cheer_stats: parseJsonCol<Record<string, number>>(p.cheer_stats_json, {}),
      skill_levels: parseJsonCol<Record<string, { text?: string; stats?: Record<string, number> }>>(
        p.skill_levels_json,
        {}
      ),
    }));

    return NextResponse.json({
      heroes,
      gearSets,
      accessories,
      pets,
      effects: effRes.results ?? [],
      decks: deckRes.results ?? [],
      // 발동 시점 검토(Dev-engine architecture 15절) 값 → compiler 가 읽음
      opTiming: await loadOpTimingForEngine(),
      // 해제 가능 여부 편집(16절) → battleEngine
      dispelRules: await loadDispelRulesForEngine(),
    });
  } catch (error) {
    console.error("Simulator catalog GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
