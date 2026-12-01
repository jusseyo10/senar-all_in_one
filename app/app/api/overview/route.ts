import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const d1 = getRawD1();
    const [
      heroCnt,
      formCnt,
      awkCnt,
      revHeroCnt,
      effCnt,
      appEffCnt,
      missingCoreCnt,
      unmappedCnt,
      typoCnt,
      pendingAppCnt,
      deckCnt,
      gearSetCnt,
      accCnt,
      petCnt,
    ] = await Promise.all([
      d1.prepare("SELECT COUNT(*) as c FROM heroes").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM hero_forms").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM hero_forms WHERE form = '각성'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM heroes WHERE review_status = '검수 완료'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effects").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effects WHERE status = 'approved'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effects WHERE trim(detail_template) = ''").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effect_candidates WHERE kind = 'unmapped_detail' AND decision = 'pending'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effect_candidates WHERE has_typo_hint = 1 AND decision = 'pending'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM effect_candidates WHERE kind = 'application' AND decision = 'pending'").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM decks").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM gear_sets").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM accessories").first<{ c: number }>(),
      d1.prepare("SELECT COUNT(*) as c FROM pets").first<{ c: number }>(),
    ]);

    return NextResponse.json({
      heroes: heroCnt?.c ?? 0,
      forms: formCnt?.c ?? 0,
      awakenedForms: awkCnt?.c ?? 0,
      reviewedHeroes: revHeroCnt?.c ?? 0,
      effects: effCnt?.c ?? 0,
      approvedEffects: appEffCnt?.c ?? 0,
      missingDetailEffects: missingCoreCnt?.c ?? 0,
      unmappedCandidates: unmappedCnt?.c ?? 0,
      typoCandidates: typoCnt?.c ?? 0,
      pendingAppCandidates: pendingAppCnt?.c ?? 0,
      decks: deckCnt?.c ?? 0,
      gearSets: gearSetCnt?.c ?? 0,
      accessories: accCnt?.c ?? 0,
      pets: petCnt?.c ?? 0,
    });
  } catch (error) {
    console.error("Overview API failed:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
