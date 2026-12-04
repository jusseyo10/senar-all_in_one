import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";

export const dynamic = "force-dynamic";

const META_KEY = "hero_gear_presets_v1";

export interface HeroGearPresetSlot {
  slot: 1 | 2 | 3;
  label: string;
  slotSets: [string, string, string, string];
  exclusiveEquipped: boolean;
  exclusiveOptions?: Array<{ tier: string; key: string }>;
  gear: Array<{
    main: string;
    subs: Array<{ key: string; rolls: number }>;
  }>;
  compactSubOptions?: Array<{ key: string; count: number }>;
  acc: {
    main: string;
    mainG: number;
    ref: string;
    refG: number;
  };
  updatedAt: string;
}

export type HeroGearPresetsByHero = Record<string, Partial<Record<1 | 2 | 3, HeroGearPresetSlot>>>;

async function loadPresetsMap(): Promise<HeroGearPresetsByHero> {
  const db = getDb();
  const row = await db.select().from(portalMeta).where(eq(portalMeta.key, META_KEY)).get();
  if (!row?.valueJson) return {};
  try {
    return JSON.parse(row.valueJson) as HeroGearPresetsByHero;
  } catch {
    return {};
  }
}

async function savePresetsMap(map: HeroGearPresetsByHero): Promise<void> {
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
    const map = await loadPresetsMap();
    if (heroId) {
      return NextResponse.json({ presets: map[heroId] ?? {} });
    }
    return NextResponse.json({ presetsByHero: map });
  } catch (error) {
    console.error("Hero gear presets GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "save" | "delete";
      heroId: string;
      slot: 1 | 2 | 3;
      preset?: Omit<HeroGearPresetSlot, "slot" | "updatedAt">;
    };
    if (!body.heroId || ![1, 2, 3].includes(Number(body.slot))) {
      return NextResponse.json({ error: "invalid_params" }, { status: 400 });
    }
    const slot = Number(body.slot) as 1 | 2 | 3;
    const map = await loadPresetsMap();
    const heroEntry = { ...(map[body.heroId] ?? {}) };
    const now = new Date().toISOString();

    if (body.action === "delete" || !body.preset) {
      delete heroEntry[slot];
    } else {
      heroEntry[slot] = {
        ...body.preset,
        slot,
        updatedAt: now,
      };
    }

    map[body.heroId] = heroEntry;
    await savePresetsMap(map);
    return NextResponse.json({ ok: true, presets: heroEntry, presetsByHero: map });
  } catch (error) {
    console.error("Hero gear presets PUT error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
