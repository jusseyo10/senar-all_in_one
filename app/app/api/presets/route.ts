import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import presetsSeed from "@/seed/presets.seed.json";

export const dynamic = "force-dynamic";

const META_KEY = "equipment_presets_state";

function validDatabase(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (obj.schemaVersion !== 2) return false;
  const equipment = obj.equipment as Record<string, unknown> | undefined;
  if (!equipment || typeof equipment !== "object") return false;

  for (const kind of ["weapon", "armor"] as const) {
    const entry = equipment[kind] as Record<string, unknown> | undefined;
    const sets = entry?.sets as Record<string, unknown> | undefined;
    if (!sets || typeof sets !== "object") return false;
    for (const group of Object.values(sets)) {
      if (!group || typeof group !== "object") return false;
      const g = group as Record<string, unknown>;
      const mains = g.mainOptions;
      const subs = g.subOptions;
      const cells = g.cells;
      if (!Array.isArray(mains) || !Array.isArray(subs) || !Array.isArray(cells)) {
        return false;
      }
      if (
        !mains.every((x) => typeof x === "string") ||
        !subs.every((x) => typeof x === "string")
      ) {
        return false;
      }
      if (cells.length !== subs.length) return false;
      for (const row of cells) {
        if (
          !Array.isArray(row) ||
          row.length !== mains.length ||
          !row.every((c) => typeof c === "boolean")
        ) {
          return false;
        }
      }
    }
  }
  return true;
}

export async function GET() {
  try {
    const db = getDb();
    const rows = await db
      .select()
      .from(portalMeta)
      .where(eq(portalMeta.key, META_KEY))
      .limit(1);
    const row = rows[0];
    if (!row) {
      const encoded = JSON.stringify(presetsSeed);
      await db
        .insert(portalMeta)
        .values({
          key: META_KEY,
          valueJson: encoded,
          updatedAt: new Date().toISOString(),
        })
        .onConflictDoNothing();
      return NextResponse.json(presetsSeed);
    }
    return NextResponse.json(JSON.parse(row.valueJson));
  } catch (error) {
    console.error("Presets read failed", error);
    return NextResponse.json({ error: "데이터를 불러오지 못했습니다." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  try {
    const payload: unknown = await request.json();
    const encoded = JSON.stringify(payload);
    if (encoded.length > 2_000_000 || !validDatabase(payload)) {
      return NextResponse.json({ error: "데이터 형식이 올바르지 않습니다." }, { status: 400 });
    }

    const db = getDb();
    const now = new Date().toISOString();
    await db
      .insert(portalMeta)
      .values({ key: META_KEY, valueJson: encoded, updatedAt: now })
      .onConflictDoUpdate({
        target: portalMeta.key,
        set: { valueJson: encoded, updatedAt: now },
      });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Presets save failed", error);
    return NextResponse.json({ error: "저장에 실패했습니다." }, { status: 503 });
  }
}
