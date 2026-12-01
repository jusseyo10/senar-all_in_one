import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const d1 = getRawD1();
    const [heroRes, formRes, skillRes] = await Promise.all([
      d1.prepare("SELECT * FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name").all(),
      d1.prepare("SELECT id, hero_id, form, image_path FROM hero_forms ORDER BY hero_id, form").all(),
      d1.prepare(
        "SELECT id, form_id, hero_id, slot, kind, name, cooldown_seconds, awakening_gauge_cost, icon_path FROM hero_skills ORDER BY sort_order"
      ).all(),
    ]);

    const formsByHero = new Map<string, Array<Record<string, unknown>>>();
    for (const f of formRes.results ?? []) {
      const hid = String(f.hero_id);
      const list = formsByHero.get(hid) || [];
      list.push(f);
      formsByHero.set(hid, list);
    }

    const skillsByHero = new Map<string, Array<Record<string, unknown>>>();
    for (const s of skillRes.results ?? []) {
      const hid = String(s.hero_id);
      const list = skillsByHero.get(hid) || [];
      list.push(s);
      skillsByHero.set(hid, list);
    }

    const items = (heroRes.results ?? []).map((h) => ({
      ...h,
      forms: formsByHero.get(String(h.id)) || [],
      skills: skillsByHero.get(String(h.id)) || [],
    }));

    return NextResponse.json({ heroes: items });
  } catch (error) {
    console.error("Heroes GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
