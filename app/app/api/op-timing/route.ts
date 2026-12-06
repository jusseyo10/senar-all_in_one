import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { portalMeta } from "@/db/schema";
import { OP_TIMING_META_KEY, isOpTiming, listOpTimingItems, normalizeOpTiming } from "@/lib/simulator/opTiming";
import { loadOpTimingMap } from "@/lib/simulator/opTimingStore";

/**
 * 발동 시점 검토 (Dev-engine architecture 15절).
 * - DB: portal_meta 한 줄(key = op_timing_v1)에 { "키": "시점" } 저장. "" = 기본값으로 되돌림(seed 값도 덮음)
 * - 저장소: seed/op-timing.seed.json (PR 기록, scripts/export-skill-review.mjs 가 같이 꺼냄)
 * - 엔진: /api/simulator/catalog 가 같은 값을 opTiming 으로 내려 주고 compiler 가 읽는다
 */
export const dynamic = "force-dynamic";

type TimingMap = Record<string, string>;

export async function GET(request: Request) {
  try {
    // ?only=values : 저장값만 (Dev-스킬 ops 탭은 항목을 스킬마다 화면에서 만든다)
    if (new URL(request.url).searchParams.get("only") === "values") {
      const values = Object.fromEntries(
        Object.entries(await loadOpTimingMap()).flatMap(([k, v]) => {
          const t = normalizeOpTiming(v);
          return t ? [[k, t]] : [];
        })
      );
      return NextResponse.json({ data: { values } });
    }
    const d1 = getRawD1();
    const [heroRes, formRes, skillRes] = await Promise.all([
      d1.prepare("SELECT id, name, image_path FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name").all(),
      d1.prepare("SELECT id, hero_id, form, image_path FROM hero_forms ORDER BY hero_id, form").all(),
      d1.prepare("SELECT id, form_id, hero_id, slot, name, icon_path, raw_excerpt, micro_ops_json FROM hero_skills ORDER BY sort_order").all(),
    ]);
    const items = listOpTimingItems(
      (heroRes.results ?? []) as Array<{ id: string; name: string }>,
      (formRes.results ?? []) as Array<{ id: string; hero_id: string; form: string }>,
      (skillRes.results ?? []) as Array<{ id: string; form_id: string; hero_id: string; slot: string; name: string; raw_excerpt: string | null; micro_ops_json: string | null }>
    );
    // 15절 화면용 영웅 사진·스킬 아이콘
    type R = Record<string, string | null>;
    const heroImg = new Map(((heroRes.results ?? []) as R[]).map((h) => [h.id, h.image_path]));
    const formImg = new Map(((formRes.results ?? []) as R[]).map((f) => [`${f.hero_id}|${f.form}`, f.image_path]));
    const formOf = new Map(((formRes.results ?? []) as R[]).map((f) => [f.id, f.form]));
    const iconOf = new Map(
      ((skillRes.results ?? []) as R[]).map((k) => [`${k.hero_id}|${formOf.get(String(k.form_id))}|${k.slot}`, k.icon_path])
    );
    for (const it of items) {
      it.heroImg = formImg.get(`${it.heroId}|${it.form}`) || heroImg.get(it.heroId) || undefined;
      it.skillIcon = iconOf.get(`${it.heroId}|${it.form}|${it.slot}`) || undefined;
    }
    // 예전 값(interrupt·after_damage·after_skill)은 새 시점 이름으로 바꿔 내려 줌 (저장은 다음에 고를 때 새 이름으로)
    const values = Object.fromEntries(
      Object.entries(await loadOpTimingMap()).flatMap(([k, v]) => {
        const t = normalizeOpTiming(v);
        return t ? [[k, t]] : [];
      })
    );
    return NextResponse.json({ data: { items, values } });
  } catch (error) {
    console.error("Op timing read failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** body: { set: { [key]: 시점 | "" } } — 받은 항목만 바꿔 저장 */
export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { set?: Record<string, unknown> };
    const set = body?.set;
    if (!set || typeof set !== "object") return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    const db = getDb();
    const row = await db.select().from(portalMeta).where(eq(portalMeta.key, OP_TIMING_META_KEY)).get();
    let dbMap: TimingMap = {};
    try {
      dbMap = row?.valueJson ? (JSON.parse(row.valueJson) as TimingMap) : {};
    } catch {
      dbMap = {};
    }
    for (const [k, v] of Object.entries(set)) {
      if (typeof k === "string" && k.length < 400 && (v === "" || isOpTiming(v))) dbMap[k] = v === "" ? "" : normalizeOpTiming(v)!;
    }
    const valueJson = JSON.stringify(dbMap);
    const now = new Date().toISOString();
    await db
      .insert(portalMeta)
      .values({ key: OP_TIMING_META_KEY, valueJson, updatedAt: now })
      .onConflictDoUpdate({ target: portalMeta.key, set: { valueJson, updatedAt: now } });
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Op timing save failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
