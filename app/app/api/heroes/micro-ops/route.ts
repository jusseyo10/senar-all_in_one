import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, getRawD1 } from "@/db";
import { heroSkills, portalMeta } from "@/db/schema";
import { hydrateMicroOpV2 } from "@/lib/simulator/microOpsV2";
import type { EditableMicroOp, HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";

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
    const d1 = getRawD1();

    const whereClauses: string[] = [];
    const binds: string[] = [];
    if (heroId) {
      whereClauses.push("s.hero_id = ?");
      binds.push(heroId);
    }
    if (dirtyOnly) {
      whereClauses.push("s.micro_ops_dirty = 1");
    }
    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const rows = await d1
      .prepare(
        `SELECT s.id, s.hero_id, h.name AS hero_name, s.form_id, s.slot, s.name, s.micro_ops_json, s.micro_ops_dirty, s.micro_ops_comment, s.updated_at
         FROM hero_skills s
         LEFT JOIN heroes h ON h.id = s.hero_id
         ${whereSql}`
      )
      .bind(...binds)
      .all();

    const filtered: Record<string, HeroSkillMicroOpsOverride> = {};
    for (const r of (rows.results ?? []) as Array<Record<string, unknown>>) {
      const sid = String(r.id);
      let ops: EditableMicroOp[] = [];
      try {
        const parsed = JSON.parse(String(r.micro_ops_json || "[]")) as EditableMicroOp[];
        ops = Array.isArray(parsed) ? parsed.map(hydrateMicroOpV2) : [];
      } catch {
        ops = [];
      }
      filtered[sid] = {
        skillId: sid,
        heroId: String(r.hero_id || ""),
        heroName: String(r.hero_name || map[sid]?.heroName || ""),
        formId: String(r.form_id || ""),
        slot: String(r.slot || ""),
        skillName: String(r.name || ""),
        dirty: Number(r.micro_ops_dirty ?? 0) === 1,
        comment: String(r.micro_ops_comment || ""),
        updatedAt: String(r.updated_at || ""),
        ops,
      };
    }
    for (const [sid, entry] of Object.entries(map)) {
      if (heroId && entry.heroId !== heroId) continue;
      if (dirtyOnly && !entry.dirty) continue;
      if (!filtered[sid]) filtered[sid] = entry;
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
      action?: "save" | "reset" | "clear_dirty";
      skillId: string;
      heroId?: string;
      heroName?: string;
      formId?: string;
      slot?: string;
      skillName?: string;
      comment?: string;
      ops?: HeroSkillMicroOpsOverride["ops"];
    };
    if (!body.skillId) {
      return NextResponse.json({ error: "missing_skill_id" }, { status: 400 });
    }
    const db = getDb();
    const now = new Date().toISOString();
    const map = await loadOverridesMap();

    if (body.action === "reset") {
      delete map[body.skillId];
      await saveOverridesMap(map);
      await db
        .update(heroSkills)
        .set({ microOpsDirty: 0, microOpsComment: "", updatedAt: now })
        .where(eq(heroSkills.id, body.skillId));
      return NextResponse.json({ ok: true, overrides: map });
    }

    if (body.action === "clear_dirty") {
      if (map[body.skillId]) {
        map[body.skillId] = {
          ...map[body.skillId],
          dirty: false,
          comment: body.comment ?? "",
          ...(Array.isArray(body.ops) ? { ops: body.ops } : {}),
          updatedAt: now,
        };
        await saveOverridesMap(map);
      }
      await db
        .update(heroSkills)
        .set({
          microOpsDirty: 0,
          microOpsComment: body.comment ?? "",
          ...(Array.isArray(body.ops) ? { microOpsJson: JSON.stringify(body.ops) } : {}),
          updatedAt: now,
        })
        .where(eq(heroSkills.id, body.skillId));
      return NextResponse.json({ ok: true, overrides: map });
    }

    const opsArr = Array.isArray(body.ops) ? body.ops.map(hydrateMicroOpV2) : [];
    const commentText = typeof body.comment === "string" ? body.comment.trim() : "";
    await db
      .update(heroSkills)
      .set({
        microOpsJson: JSON.stringify(opsArr),
        microOpsDirty: 1,
        microOpsComment: commentText,
        updatedAt: now,
      })
      .where(eq(heroSkills.id, body.skillId));

    map[body.skillId] = {
      skillId: body.skillId,
      heroId: body.heroId || "",
      heroName: body.heroName || "",
      formId: body.formId || "",
      slot: body.slot || "",
      skillName: body.skillName || "",
      dirty: true,
      comment: commentText,
      updatedAt: now,
      ops: opsArr,
    };
    await saveOverridesMap(map);
    return NextResponse.json({ ok: true, entry: map[body.skillId], overrides: map });
  } catch (error) {
    console.error("Micro-ops PUT error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
