import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { decks } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const d1 = getRawD1();
    const res = await d1.prepare("SELECT * FROM decks ORDER BY updated_at DESC").all();
    return NextResponse.json({ decks: res.results ?? [] });
  } catch (error) {
    console.error("Decks GET error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const db = getDb();
    const now = new Date().toISOString();
    const id = String(body.id || `deck_${Date.now()}`);
    const title = String(body.title || "새 공략 덱").trim();
    const contentType = String(body.contentType || "공성전");
    const mode = String(body.mode || (["결투장", "총력전", "길드전"].includes(contentType) ? "pvp" : "pve"));
    const subTarget = String(body.subTarget || "");
    const roleKind = String(body.roleKind || "standard");
    const parentDeckId = String(body.parentDeckId || "");
    const teamSize = Number(body.teamSize) === 3 ? 3 : 5;
    const formation = String(body.formation || "밸런스 진형");
    const petName = String(body.petName || "");
    const slotsJson = JSON.stringify(body.slots || []);
    const skillOrderJson = JSON.stringify(body.skillOrder || []);
    const teamsJson = JSON.stringify(body.teams || []);
    const notes = String(body.notes || "");
    const author = String(body.author || "추억 길드");
    // 0075 프리셋 구분: 보낸 경우에만 저장 (덱 편성 탭 등 예전 저장은 그대로 — 새 덱 기본값은 DB 의 'base')
    const presetKind =
      body.presetKind === "personal" || body.presetKind === "community" || body.presetKind === "base"
        ? (body.presetKind as string)
        : undefined;
    const sourceDeckId = body.sourceDeckId !== undefined ? String(body.sourceDeckId || "") : undefined;

    await db
      .insert(decks)
      .values({
        id,
        title,
        contentType,
        mode,
        subTarget,
        roleKind,
        parentDeckId,
        teamSize,
        formation,
        petName,
        slotsJson,
        skillOrderJson,
        teamsJson,
        notes,
        author,
        updatedAt: now,
        ...(presetKind ? { presetKind } : {}),
        ...(sourceDeckId !== undefined ? { sourceDeckId } : {}),
      })
      .onConflictDoUpdate({
        target: decks.id,
        set: {
          title,
          contentType,
          mode,
          subTarget,
          roleKind,
          parentDeckId,
          teamSize,
          formation,
          petName,
          slotsJson,
          skillOrderJson,
          teamsJson,
          notes,
          author,
          updatedAt: now,
          ...(presetKind ? { presetKind } : {}),
          ...(sourceDeckId !== undefined ? { sourceDeckId } : {}),
        },
      });

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("Decks POST error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "missing_id" }, { status: 400 });
    const db = getDb();
    await db.delete(decks).where(eq(decks.id, id));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Decks DELETE error:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
