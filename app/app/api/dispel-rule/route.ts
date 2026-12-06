import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, getRawD1 } from "@/db";
import { portalMeta } from "@/db/schema";
import { DISPEL_RULE_META_KEY, isDispelRule } from "@/lib/simulator/dispelRules";
import { loadDispelRuleMap } from "@/lib/simulator/dispelRuleStore";

/**
 * 해제 가능 여부 (Dev-engine architecture 16절).
 * - DB: portal_meta 한 줄(key = dispel_rule_v1)에 { "효과 이름": "dispellable" | "undispellable" }. "" = 기본 규칙
 * - 저장소: seed/dispel-rule.seed.json (scripts/export-skill-review.mjs 가 같이 꺼냄)
 * - 엔진: /api/simulator/catalog 가 dispelRules 로 내려 주고 battleEngine 이 해제·턴 감소 때 읽는다
 */
export const dynamic = "force-dynamic";

type RuleMap = Record<string, string>;

export async function GET() {
  try {
    const d1 = getRawD1();
    const eff = await d1.prepare("SELECT name, category, detail_template FROM effects ORDER BY category_order, effect_order").all();
    const values = Object.fromEntries(Object.entries(await loadDispelRuleMap()).filter(([, v]) => isDispelRule(v)));
    return NextResponse.json({ data: { effects: eff.results ?? [], values } });
  } catch (error) {
    console.error("Dispel rule read failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}

/** body: { set: { [효과 이름]: 값 | "" } } */
export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { set?: Record<string, unknown> };
    const set = body?.set;
    if (!set || typeof set !== "object") return NextResponse.json({ error: "invalid_payload" }, { status: 400 });
    const db = getDb();
    const row = await db.select().from(portalMeta).where(eq(portalMeta.key, DISPEL_RULE_META_KEY)).get();
    let dbMap: RuleMap = {};
    try {
      dbMap = row?.valueJson ? (JSON.parse(row.valueJson) as RuleMap) : {};
    } catch {
      dbMap = {};
    }
    for (const [k, v] of Object.entries(set)) {
      if (typeof k === "string" && k.length < 100 && (v === "" || isDispelRule(v))) dbMap[k] = v as string;
    }
    const valueJson = JSON.stringify(dbMap);
    const now = new Date().toISOString();
    await db
      .insert(portalMeta)
      .values({ key: DISPEL_RULE_META_KEY, valueJson, updatedAt: now })
      .onConflictDoUpdate({ target: portalMeta.key, set: { valueJson, updatedAt: now } });
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Dispel rule save failed", error);
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503 });
  }
}
