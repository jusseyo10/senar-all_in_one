import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import reviewSeed from "@/seed/skill-review.seed.json";

/**
 * Dev-engine architecture 13절 스킬별 "검토 완료" 체크 기록.
 * - DB: portal_meta 의 한 줄(key = skill_review_v1)에 { "영웅id|형태|slot|스킬이름": true/false } 저장
 * - 저장소: seed/skill-review.seed.json (PR 에 들어가는 기록). 화면 값 = seed 위에 DB 값을 덮은 것
 *   (DB 에서 체크를 풀면 false 로 남겨서 seed 의 true 도 덮음)
 */
export const dynamic = "force-dynamic";

const META_KEY = "skill_review_v1";
type ReviewMap = Record<string, boolean>;

async function loadDbMap(): Promise<ReviewMap> {
  const db = getDb();
  const row = await db.select().from(portalMeta).where(eq(portalMeta.key, META_KEY)).get();
  if (!row?.valueJson) return {};
  try {
    const v = JSON.parse(row.valueJson);
    return v && typeof v === "object" ? (v as ReviewMap) : {};
  } catch {
    return {};
  }
}

export async function GET() {
  try {
    const dbMap = await loadDbMap();
    return NextResponse.json({ data: { ...(reviewSeed as ReviewMap), ...dbMap }, db: dbMap });
  } catch (error) {
    console.error("Skill review read failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** body: { set: { [key]: boolean } } — 받은 항목만 바꿔 저장 */
export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { set?: Record<string, unknown> };
    const set = body?.set;
    if (!set || typeof set !== "object") return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    const dbMap = await loadDbMap();
    for (const [k, v] of Object.entries(set)) {
      if (typeof k === "string" && k.length < 300 && typeof v === "boolean") dbMap[k] = v;
    }
    const valueJson = JSON.stringify(dbMap);
    const now = new Date().toISOString();
    await getDb()
      .insert(portalMeta)
      .values({ key: META_KEY, valueJson, updatedAt: now })
      .onConflictDoUpdate({ target: portalMeta.key, set: { valueJson, updatedAt: now } });
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Skill review save failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
