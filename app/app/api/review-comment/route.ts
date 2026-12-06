import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import commentSeed from "@/seed/review-comment.seed.json";

/**
 * Dev-engine architecture 탭의 사용자 검토 코멘트(12절 질문, 13절 하드코딩, 14절 스킬).
 * - DB: portal_meta 한 줄(key = review_comment_v1)에 { "키": "코멘트 글" } 저장
 * - 저장소: seed/review-comment.seed.json (PR 에 들어가는 기록). 화면 값 = seed 위에 DB 값을 덮은 것
 *   (지운 코멘트는 "" 로 남겨서 seed 값도 덮음)
 */
export const dynamic = "force-dynamic";

const META_KEY = "review_comment_v1";
type CommentMap = Record<string, string>;

async function loadDbMap(): Promise<CommentMap> {
  const db = getDb();
  const row = await db.select().from(portalMeta).where(eq(portalMeta.key, META_KEY)).get();
  if (!row?.valueJson) return {};
  try {
    const v = JSON.parse(row.valueJson);
    return v && typeof v === "object" ? (v as CommentMap) : {};
  } catch {
    return {};
  }
}

export async function GET() {
  try {
    const dbMap = await loadDbMap();
    return NextResponse.json({ data: { ...(commentSeed as CommentMap), ...dbMap } });
  } catch (error) {
    console.error("Review comment read failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** body: { set: { [key]: string } } — 받은 항목만 바꿔 저장 */
export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { set?: Record<string, unknown> };
    const set = body?.set;
    if (!set || typeof set !== "object") return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    const dbMap = await loadDbMap();
    for (const [k, v] of Object.entries(set)) {
      if (typeof k === "string" && k.length < 400 && typeof v === "string" && v.length < 20000) dbMap[k] = v;
    }
    const valueJson = JSON.stringify(dbMap);
    const now = new Date().toISOString();
    await getDb()
      .insert(portalMeta)
      .values({ key: META_KEY, valueJson, updatedAt: now })
      .onConflictDoUpdate({ target: portalMeta.key, set: { valueJson, updatedAt: now } });
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Review comment save failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
