import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { heroes, heroForms, heroSkills } from "@/db/schema";
import { parseNamuHeroHtml, parseSkillBlock } from "@/lib/skillParser";

export const dynamic = "force-dynamic";

function normalizeNamuUrl(input: string): { url: string; displayUrl: string } {
  const trimmed = input.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return { url: trimmed, displayUrl: decodeURIComponent(trimmed) };
  }
  const title = trimmed.replace(/^\/w\//, "");
  const encoded = title
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return {
    url: `https://namu.wiki/w/${encoded}`,
    displayUrl: `https://namu.wiki/w/${title}`,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const mode = String(body.mode || "parse_text");

    if (mode === "parse_text") {
      const rawText = String(body.rawText || "");
      if (!rawText.trim()) return NextResponse.json({ error: "empty_text" }, { status: 400 });
      const parsed = parseSkillBlock(rawText);
      return NextResponse.json({ parsed });
    }

    if (mode === "fetch_namu") {
      const rawUrl = String(body.namuUrlOrTitle || "");
      if (!rawUrl.trim()) return NextResponse.json({ error: "missing_url" }, { status: 400 });
      const { url, displayUrl } = normalizeNamuUrl(rawUrl);

      const resp = await fetch(url, {
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
      });
      if (!resp.ok) {
        return NextResponse.json({ error: `namu_http_${resp.status}` }, { status: 400 });
      }
      const html = await resp.text();
      const parsedHero = parseNamuHeroHtml(html);

      if (!body.save) {
        return NextResponse.json({ preview: { ...parsedHero, url: displayUrl } });
      }

      // Persist directly to D1 SQLite!
      const db = getDb();
      const d1 = getRawD1();
      const now = new Date().toISOString();
      const heroId = String(body.heroId || `kr-${Date.now()}`).trim();
      const heroName = String(body.heroName || "").trim();
      const faction = String(body.faction || "").trim();
      const rarityLabel = String(body.rarityLabel || "전설 스페셜");
      const formName = String(body.formName || (displayUrl.includes("/각성") ? "각성" : "6성"));
      const formId = `${heroId}-${formName === "6성" ? "6" : "각성"}`;

      if (!heroName) return NextResponse.json({ error: "missing_hero_name" }, { status: 400 });

      // Borrow standard transcendence & potential curves if new form
      const refHeroId = parsedHero.weapon_type === 102 ? "100536" : "101876";
      const existingForm = await d1
        .prepare("SELECT transcendence_json, potentials_json, image_path FROM hero_forms WHERE hero_id = ? LIMIT 1")
        .bind(heroId)
        .first<{ transcendence_json: string; potentials_json: string; image_path: string | null }>();
      const refForm =
        existingForm ||
        (await d1
          .prepare("SELECT transcendence_json, potentials_json, image_path FROM hero_forms WHERE hero_id = ? LIMIT 1")
          .bind(refHeroId)
          .first<{ transcendence_json: string; potentials_json: string; image_path: string | null }>());

      await db
        .insert(heroes)
        .values({
          id: heroId,
          name: heroName,
          role: parsedHero.role,
          rarityCode: rarityLabel === "희귀" ? 3 : 4,
          rarityLabel,
          legendaryTier: rarityLabel === "구세나" ? 2 : rarityLabel === "전설 스페셜" ? 1 : 0,
          faction,
          weaponType: parsedHero.weapon_type,
          attackType: parsedHero.attack_type,
          imagePath: existingForm?.image_path ?? null,
          namuUrl: displayUrl,
          reviewStatus: "나무위키 표 파싱 완료",
          notes: "웹 포털 나무위키 자동 파서로 저장됨",
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: heroes.id,
          set: {
            namuUrl: displayUrl,
            reviewStatus: "나무위키 표 파싱 완료",
            updatedAt: now,
          },
        });

      await db
        .insert(heroForms)
        .values({
          id: formId,
          heroId,
          form: formName,
          imagePath: existingForm?.image_path ?? null,
          baseStatsJson: JSON.stringify(parsedHero.stats),
          transcendenceJson: refForm?.transcendence_json || "[]",
          potentialsJson: refForm?.potentials_json || '{"stage_rules":[],"levels":[]}',
          reviewStatus: "나무위키 표 파싱 완료",
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: heroForms.id,
          set: {
            baseStatsJson: JSON.stringify(parsedHero.stats),
            reviewStatus: "나무위키 표 파싱 완료",
            updatedAt: now,
          },
        });

      await db.delete(heroSkills).where(eq(heroSkills.formId, formId));
      for (const sk of parsedHero.skills) {
        await db.insert(heroSkills).values({
          id: `${formId}-${sk.slot}`,
          formId,
          heroId,
          sortOrder: sk.sort_order,
          slot: sk.slot,
          kind: sk.kind,
          name: sk.name,
          cooldownSeconds: sk.cooldown_seconds,
          awakeningGaugeCost: sk.awakening_gauge_cost,
          iconPath: null,
          componentsJson: JSON.stringify(sk.components),
          rawExcerpt: sk.clean_excerpt,
          reviewStatus: "나무위키 표 파싱 완료",
          updatedAt: now,
        });
      }

      return NextResponse.json({ ok: true, heroId, formId, skillCount: parsedHero.skills.length });
    }

    return NextResponse.json({ error: "unknown_mode" }, { status: 400 });
  } catch (error) {
    console.error("Namu import API error:", error);
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  }
}
