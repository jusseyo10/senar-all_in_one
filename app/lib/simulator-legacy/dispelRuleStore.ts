import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import ruleSeed from "@/seed/dispel-rule.seed.json";
import { DISPEL_RULE_META_KEY, isDispelRule } from "./dispelRules";

type RuleMap = Record<string, string>;

/** 해제 가능 여부 편집 값 = seed 위에 DB(portal_meta dispel_rule_v1). "" = 기본 규칙. 서버 전용 */
export async function loadDispelRuleMap(): Promise<RuleMap> {
  let dbMap: RuleMap = {};
  try {
    const row = await getDb().select().from(portalMeta).where(eq(portalMeta.key, DISPEL_RULE_META_KEY)).get();
    if (row?.valueJson) {
      const v = JSON.parse(row.valueJson);
      if (v && typeof v === "object") dbMap = v as RuleMap;
    }
  } catch {
    dbMap = {};
  }
  return { ...(ruleSeed as RuleMap), ...dbMap };
}

/** 엔진용: 올바른 값만 */
export async function loadDispelRulesForEngine(): Promise<RuleMap> {
  return Object.fromEntries(Object.entries(await loadDispelRuleMap()).filter(([, v]) => isDispelRule(v)));
}
