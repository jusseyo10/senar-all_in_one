import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { heroes, heroForms, heroSkills } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const d1 = getRawD1();
    const hero = await d1.prepare("SELECT * FROM heroes WHERE id = ?").bind(id).first();
    if (!hero) return NextResponse.json({ error: "not_found" }, { status: 404 });

    const [formsRes, skillsRes, effectsRes] = await Promise.all([
      d1.prepare("SELECT * FROM hero_forms WHERE hero_id = ? ORDER BY form").bind(id).all(),
      d1.prepare("SELECT * FROM hero_skills WHERE hero_id = ? ORDER BY sort_order, id").bind(id).all(),
      d1.prepare("SELECT name, detail_template, aliases_json FROM effects").all(),
    ]);

    return NextResponse.json({
      hero,
      forms: formsRes.results ?? [],
      skills: skillsRes.results ?? [],
      effectGlossary: effectsRes.results ?? [],
    });
  } catch (error) {
    console.error("Hero detail GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    const target = String(body.target || "hero");
    const db = getDb();
    const now = new Date().toISOString();

    if (target === "hero") {
      await db
        .update(heroes)
        .set({
          faction: typeof body.faction === "string" ? body.faction : undefined,
          rarityLabel: typeof body.rarityLabel === "string" ? body.rarityLabel : undefined,
          role: typeof body.role === "string" ? body.role : undefined,
          namuUrl: typeof body.namuUrl === "string" ? body.namuUrl : undefined,
          reviewStatus: typeof body.reviewStatus === "string" ? body.reviewStatus : undefined,
          notes: typeof body.notes === "string" ? body.notes : undefined,
          updatedAt: now,
        })
        .where(eq(heroes.id, id));
      return NextResponse.json({ ok: true });
    }

    if (target === "form") {
      const formId = String(body.formId || "");
      if (!formId) return NextResponse.json({ error: "missing_form_id" }, { status: 400 });
      await db
        .update(heroForms)
        .set({
          baseStatsJson: body.baseStats ? JSON.stringify(body.baseStats) : undefined,
          reviewStatus: typeof body.reviewStatus === "string" ? body.reviewStatus : undefined,
          updatedAt: now,
        })
        .where(eq(heroForms.id, formId));
      return NextResponse.json({ ok: true });
    }

    if (target === "skill") {
      const skillId = String(body.skillId || "");
      if (!skillId) return NextResponse.json({ error: "missing_skill_id" }, { status: 400 });
      await db
        .update(heroSkills)
        .set({
          name: typeof body.name === "string" ? body.name : undefined,
          cooldownSeconds:
            body.cooldownSeconds === null || body.cooldownSeconds === ""
              ? null
              : typeof body.cooldownSeconds === "number"
              ? body.cooldownSeconds
              : undefined,
          awakeningGaugeCost:
            body.awakeningGaugeCost === null || body.awakeningGaugeCost === ""
              ? null
              : typeof body.awakeningGaugeCost === "number"
              ? body.awakeningGaugeCost
              : undefined,
          rawExcerpt: typeof body.rawExcerpt === "string" ? body.rawExcerpt : undefined,
          componentsJson: body.components ? JSON.stringify(body.components) : undefined,
          reviewStatus: typeof body.reviewStatus === "string" ? body.reviewStatus : undefined,
          updatedAt: now,
        })
        .where(eq(heroSkills.id, skillId));
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "unknown_target" }, { status: 400 });
  } catch (error) {
    console.error("Hero PATCH error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
