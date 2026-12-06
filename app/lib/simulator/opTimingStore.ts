import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { portalMeta } from "@/db/schema";
import timingSeed from "@/seed/op-timing.seed.json";
import { OP_TIMING_META_KEY, isOpTiming } from "./opTiming";

type TimingMap = Record<string, string>;

/** 발동 시점 검토 값 = seed 위에 DB(portal_meta op_timing_v1) 를 덮은 것. 서버 전용 */
export async function loadOpTimingMap(): Promise<TimingMap> {
  let dbMap: TimingMap = {};
  try {
    const row = await getDb().select().from(portalMeta).where(eq(portalMeta.key, OP_TIMING_META_KEY)).get();
    if (row?.valueJson) {
      const v = JSON.parse(row.valueJson);
      if (v && typeof v === "object") dbMap = v as TimingMap;
    }
  } catch {
    dbMap = {};
  }
  return { ...(timingSeed as TimingMap), ...dbMap };
}


/** 엔진용: 올바른 시점 값만 ("" = 기본값은 뺌) */
export async function loadOpTimingForEngine(): Promise<TimingMap> {
  return Object.fromEntries(Object.entries(await loadOpTimingMap()).filter(([, v]) => isOpTiming(v)));
}
