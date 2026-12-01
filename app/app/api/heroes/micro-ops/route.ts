import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";

export const dynamic = "force-dynamic";

const META_KEY = "hero_micro_ops_overrides_v1";

async function loadOverridesMap(): Promise<Record<string, HeroSkillMicroOpsOverride>> {
  const db = getDb();
  const row = await db.select().from(portalMeta).where(eq(portalMeta.key, META_KEY)).get();
  if (!row?.valueJson) return {};
  try {
    return JSON.parse(row.valueJson) as Record<string, HeroSkillMicroOpsOverride>;
  } catch {
    return {};
  }
}

async function saveOverridesMap(map: Record<string, HeroSkillMicroOpsOverride>): Promise<void> {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = await db.select().from(portalMeta).where(eq(portalMeta.key, META_KEY)).get();
  const valueJson = JSON.stringify(map);
  if (existing) {
    await db.update(portalMeta).set({ valueJson, updatedAt: now }).where(eq(portalMeta.key, META_KEY));
  } else {
    await db.insert(portalMeta).values({ key: META_KEY, valueJson, updatedAt: now });
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const heroId = url.searchParams.get("heroId");
    const dirtyOnly = url.searchParams.get("dirtyOnly") === "1";
    const map = await loadOverridesMap();
    const filtered: Record<string, HeroSkillMicroOpsOverride> = {};
    for (const [sid, entry] of Object.entries(map)) {
      if (heroId && entry.heroId !== heroId) continue;
      if (dirtyOnly && !entry.dirty) continue;
      filtered[sid] = entry;
    }
    return NextResponse.json({ overrides: filtered });
  } catch (error) {
    console.error("Micro-ops GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "save" | "reset";
      skillId: string;
      heroId?: string;
      heroName?: string;
      formId?: string;
      slot?: string;
      skillName?: string;
      ops?: HeroSkillMicroOpsOverride["ops"];
    };
    if (!body.skillId) {
      return NextResponse.json({ error: "missing_skill_id" }, { status: 400 });
    }
    const map = await loadOverridesMap();
    if (body.action === "reset") {
      delete map[body.skillId];
      await saveOverridesMap(map);
      return NextResponse.json({ ok: true, overrides: map });
    }
    map[body.skillId] = {
      skillId: body.skillId,
      heroId: body.heroId || "",
      heroName: body.heroName || "",
      formId: body.formId || "",
      slot: body.slot || "",
      skillName: body.skillName || "",
      dirty: true,
      updatedAt: new Date().toISOString(),
      ops: Array.isArray(body.ops) ? body.ops : [],
    };
    await saveOverridesMap(map);
    return NextResponse.json({ ok: true, entry: map[body.skillId], overrides: map });
  } catch (error) {
    console.error("Micro-ops PUT error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
