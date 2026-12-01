import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const d1 = getRawD1();
    const [effectsRes, candidatesRes, heroesRes, formsRes, skillsRes, decksRes] = await Promise.all([
      d1.prepare("SELECT * FROM effects ORDER BY category_order, effect_order").all(),
      d1.prepare("SELECT * FROM effect_candidates ORDER BY id").all(),
      d1.prepare("SELECT * FROM heroes ORDER BY id").all(),
      d1.prepare("SELECT * FROM hero_forms ORDER BY id").all(),
      d1.prepare("SELECT * FROM hero_skills ORDER BY id").all(),
      d1.prepare("SELECT * FROM decks ORDER BY updated_at DESC").all(),
    ]);

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      portal: "추억 길드 통합 포털 백업",
      effects: effectsRes.results ?? [],
      effectCandidates: candidatesRes.results ?? [],
      heroes: heroesRes.results ?? [],
      heroForms: formsRes.results ?? [],
      heroSkills: skillsRes.results ?? [],
      decks: decksRes.results ?? [],
    });
  } catch (error) {
    console.error("Backup export error:", error);
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
