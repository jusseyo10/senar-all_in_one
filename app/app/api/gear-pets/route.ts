import { NextResponse } from "next/server";
import { getRawD1 } from "@/db";

export const dynamic = "force-dynamic";

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET() {
  try {
    const d1 = getRawD1();
    const [setsRes, accRes, petsRes, petPotRes] = await Promise.all([
      d1.prepare("SELECT * FROM gear_sets ORDER BY id ASC").all(),
      d1.prepare("SELECT * FROM accessories ORDER BY grade DESC, id ASC").all(),
      d1.prepare("SELECT * FROM pets ORDER BY CASE rarity WHEN '전설' THEN 0 ELSE 1 END, id ASC").all(),
      d1.prepare("SELECT * FROM pet_potentials ORDER BY CASE pet_rarity WHEN '전설' THEN 0 ELSE 1 END, stat_key ASC, value ASC").all(),
    ]);

    const gearSets = (setsRes.results || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      two_set_text: String(row.two_set_text || ""),
      four_set_text: String(row.four_set_text || ""),
      two_set_stats: safeParseJson<Record<string, number>>(String(row.two_set_stats_json || "{}"), {}),
      four_set_stats: safeParseJson<Record<string, number>>(String(row.four_set_stats_json || "{}"), {}),
      four_set_special: String(row.four_set_special || ""),
    }));

    const accessories = (accRes.results || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      base_name: String(row.base_name || ""),
      grade: Number(row.grade || 6),
      category: String(row.category || ""),
      image_path: String(row.image_path || ""),
      effect_text_6star: String(row.effect_text_6star || ""),
      base_stats: safeParseJson<Record<string, number>>(String(row.base_stats_json || "{}"), {}),
      parsed_stats: safeParseJson<Record<string, number>>(String(row.parsed_stats_json || "{}"), {}),
    }));

    const pets = (petsRes.results || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      name: String(row.name),
      rarity: String(row.rarity || "전설"),
      image_path: String(row.image_path || ""),
      attack_bonus: Number(row.attack_bonus || 0),
      defense_bonus: Number(row.defense_bonus || 0),
      hp_bonus: Number(row.hp_bonus || 0),
      cheer_target: String(row.cheer_target || "모든 아군"),
      cheer_text: String(row.cheer_text || ""),
      cheer_stats: safeParseJson<Record<string, number>>(String(row.cheer_stats_json || "{}"), {}),
      skill_levels: safeParseJson<Record<string, { text: string; stats: Record<string, number> }>>(
        String(row.skill_levels_json || "{}"),
        {}
      ),
      skill_enh_text: String(row.skill_enh_text || ""),
      skill_enh_status: String(row.skill_enh_status || "base_only"),
      notes: String(row.notes || ""),
    }));

    const petPotentials = (petPotRes.results || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      material: String(row.material),
      pet_rarity: String(row.pet_rarity),
      stat_name: String(row.stat_name),
      stat_key: String(row.stat_key),
      value: Number(row.value || 0),
      probability: String(row.probability || ""),
    }));

    return NextResponse.json({
      gearSets,
      accessories,
      pets,
      petPotentials,
      constants: {
        weaponMaxFixedAttack: 304,
        armorMaxFixedDefense: 189,
        armorMaxFixedHp: 1079,
        accessoryBasePctByGrade: { 6: 10, 5: 7, 4: 5 },
      },
    });
  } catch (error) {
    console.error("Gear-Pets API failed:", error);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }
}
