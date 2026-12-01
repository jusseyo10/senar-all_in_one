import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import guildSeed from "@/seed/guild-manager.seed.json";

export const dynamic = "force-dynamic";

const META_KEY = "guild_manager_state";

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
      const encoded = JSON.stringify(guildSeed);
      await db
        .insert(portalMeta)
        .values({
          key: META_KEY,
          valueJson: encoded,
          updatedAt: new Date().toISOString(),
        })
        .onConflictDoNothing();
      return NextResponse.json({ data: guildSeed });
    }
    return NextResponse.json({ data: JSON.parse(row.valueJson) });
  } catch (error) {
    console.error("Guild data read failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const payload: unknown = await request.json();
    const encoded = JSON.stringify(payload);
    if (encoded.length > 2_000_000 || !isGuildData(payload)) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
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

    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Guild data save failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

function isGuildData(value: unknown): value is {
  members: unknown[];
  records: unknown[];
  season: { id: string; number: number; start: string; end: string };
} {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  if (!Array.isArray(data.members) || !Array.isArray(data.records)) return false;
  if (!data.season || typeof data.season !== "object") return false;
  const season = data.season as Record<string, unknown>;
  return (
    typeof season.id === "string" &&
    typeof season.number === "number" &&
    typeof season.start === "string" &&
    typeof season.end === "string"
  );
}
