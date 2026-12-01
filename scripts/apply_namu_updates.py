"""Fetch & parse Eve, Bael, Awakened Fai (+6* Fai), and Milia from NamuWiki,
strip commentary (사족) across all existing skill excerpts, and emit 0002_namu_updates.sql.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import sys

SCRIPT_DIR = Path(__file__).resolve().parent
WORKSPACE = SCRIPT_DIR.parents[1]
CALC_DB = WORKSPACE / "세나리스탯계산기" / "data" / "catalog.sqlite3"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0002_namu_updates.sql"

sys.path.insert(0, str(SCRIPT_DIR))
from namu_skill_parser import fetch_and_parse_namu_hero, parse_skill_block  # noqa: E402


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    s = str(v).replace("'", "''")
    return f"'{s}'"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn = sqlite3.connect(CALC_DB)
    conn.row_factory = sqlite3.Row

    # Reference transcendence & potentials from legendary attacker (101876 선란) & mage (100536 연희) & Fai (101216)
    stage_rules = [
        dict(r)
        for r in conn.execute("SELECT stage, unlock_transcendence, max_level FROM potential_stage_rules ORDER BY stage")
    ]

    def get_ref_curves(ref_hero_id: str, ref_form_id: str):
        trans = [
            dict(r)
            for r in conn.execute(
                "SELECT step, stat_name, value, description FROM transcendence_stats WHERE form_id = ? ORDER BY step, id",
                (ref_form_id,),
            )
        ]
        pots = {
            "stage_rules": stage_rules,
            "levels": [
                dict(r)
                for r in conn.execute(
                    "SELECT stat_key, level, stage, bonus_value FROM potential_levels WHERE hero_id = ? ORDER BY stat_key, level",
                    (ref_hero_id,),
                )
            ],
        }
        return trans, pots

    atk_trans, atk_pots = get_ref_curves("101876", "101876-6")
    mag_trans, mag_pots = get_ref_curves("100536", "100536-6")
    fai_trans, fai_pots = get_ref_curves("101216", "101216-6")

    fai_icons = {}
    for r in conn.execute("SELECT slot, icon_path FROM skills WHERE form_id = '101216-6'"):
        if r["icon_path"]:
            fai_icons[r["slot"]] = "/" + str(r["icon_path"]).lstrip("/")

    print("Fetching & parsing NamuWiki pages...")
    eve = fetch_and_parse_namu_hero("이브(세븐나이츠 리버스)/각성", fallback_weapon_type=101)
    bael = fetch_and_parse_namu_hero("바엘(세븐나이츠 리버스)/각성", fallback_weapon_type=102)
    fai_6 = fetch_and_parse_namu_hero("파이(세븐나이츠 리버스)", fallback_weapon_type=101)
    fai_awk = fetch_and_parse_namu_hero("파이(세븐나이츠 리버스)/각성", fallback_weapon_type=101)
    milia_6 = fetch_and_parse_namu_hero("밀리아(세븐나이츠 리버스)", fallback_weapon_type=102)

    lines = ["-- 0002_namu_updates: Eve, Bael, Awakened Fai, Milia parse fix, and global commentary strip"]
    collected_glossary: dict[str, str] = {}

    def emit_hero_and_form(
        hero_id: str,
        name: str,
        faction: str,
        rarity_label: str,
        legendary_tier: int | None,
        form_id: str,
        form_name: str,
        parsed: dict,
        trans_list: list,
        pot_obj: dict,
        hero_img: str | None = None,
        icon_map: dict[str, str] | None = None,
        review_status: str = "나무위키 표 파싱 완료",
        notes: str = "",
        upsert_hero: bool = True,
    ):
        if upsert_hero:
            lines.append(
                "INSERT INTO `heroes` "
                "(`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES "
                f"({sql_val(hero_id)},{sql_val(name)},{sql_val(parsed['role'])},4,{sql_val(rarity_label)},{sql_val(legendary_tier)},{sql_val(faction)},{sql_val(parsed['weapon_type'])},{sql_val(parsed['attack_type'])},{sql_val(hero_img)},{sql_val(parsed['url'])},{sql_val(review_status)},{sql_val(notes)},{sql_val(now)}) "
                "ON CONFLICT(`id`) DO UPDATE SET "
                f"`namu_url`={sql_val(parsed['url'])},`review_status`={sql_val(review_status)},`notes`={sql_val(notes)},`updated_at`={sql_val(now)};"
            )

        lines.append(
            "INSERT INTO `hero_forms` "
            "(`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES "
            f"({sql_val(form_id)},{sql_val(hero_id)},{sql_val(form_name)},{sql_val(hero_img)},{sql_val(json.dumps(parsed['stats'], ensure_ascii=False))},{sql_val(json.dumps(trans_list, ensure_ascii=False))},{sql_val(json.dumps(pot_obj, ensure_ascii=False))},{sql_val(review_status)},{sql_val(now)}) "
            "ON CONFLICT(`id`) DO UPDATE SET "
            f"`base_stats_json`={sql_val(json.dumps(parsed['stats'], ensure_ascii=False))},`review_status`={sql_val(review_status)},`updated_at`={sql_val(now)};"
        )

        lines.append(f"DELETE FROM `hero_skills` WHERE `form_id` = {sql_val(form_id)};")

        for sk in parsed["skills"]:
            sid = f"{form_id}-{sk['slot']}"
            icon = (icon_map or {}).get(sk["slot"])
            for g in sk.get("glossary", []):
                if g["name"] and g["description"]:
                    collected_glossary[g["name"]] = g["description"]
            # Append clean glossary into raw_excerpt for reference without any 사족
            lines.append(
                "INSERT INTO `hero_skills` "
                "(`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES "
                f"({sql_val(sid)},{sql_val(form_id)},{sql_val(hero_id)},{sql_val(sk['sort_order'])},{sql_val(sk['slot'])},{sql_val(sk['kind'])},{sql_val(sk['name'])},{sql_val(sk['cooldown_seconds'])},{sql_val(sk['awakening_gauge_cost'])},{sql_val(icon)},{sql_val(json.dumps(sk['components'], ensure_ascii=False))},{sql_val(sk['clean_excerpt'])},{sql_val(review_status)},{sql_val(now)});"
            )

    # 1. 이브 (신규 - 심연의 사도, 공격형, 각성, 6성 기본 형태도 스탯 계산기 호환용으로 함께 생성)
    eve_6_stats = {
        **eve["stats"],
        "physical_attack": 1500,
        "defense": 571,
        "hp": 3326,
    }
    eve_6_parsed = {
        **eve,
        "stats": eve_6_stats,
        "skills": [sk for sk in eve["skills"] if sk["slot"] != "awakening"],
    }
    emit_hero_and_form(
        hero_id="kr-eve",
        name="이브",
        faction="심연의 사도",
        rarity_label="전설 스페셜",
        legendary_tier=1,
        form_id="kr-eve-6",
        form_name="6성",
        parsed=eve_6_parsed,
        trans_list=atk_trans,
        pot_obj=atk_pots,
        review_status="나무위키 각성 문서 기반 (6성 기본 프로필 연결)",
        notes="심연의 사도 신규 공격형 영웅",
        upsert_hero=True,
    )
    emit_hero_and_form(
        hero_id="kr-eve",
        name="이브",
        faction="심연의 사도",
        rarity_label="전설 스페셜",
        legendary_tier=1,
        form_id="kr-eve-각성",
        form_name="각성",
        parsed=eve,
        trans_list=atk_trans,
        pot_obj=atk_pots,
        review_status="나무위키 표 파싱 완료",
        notes="심연의 사도 신규 공격형 영웅 (사족 제거 완료)",
        upsert_hero=True,
    )

    # 2. 바엘 (신규 - 심연의 사도, 마법형, 각성 + 6성 기본 프로필)
    bael_6_stats = {
        **bael["stats"],
        "magic_attack": 1500,
        "defense": 593,
        "hp": 3437,
    }
    bael_6_parsed = {
        **bael,
        "stats": bael_6_stats,
        "skills": [sk for sk in bael["skills"] if sk["slot"] != "awakening"],
    }
    emit_hero_and_form(
        hero_id="kr-bael",
        name="바엘",
        faction="심연의 사도",
        rarity_label="전설 스페셜",
        legendary_tier=1,
        form_id="kr-bael-6",
        form_name="6성",
        parsed=bael_6_parsed,
        trans_list=mag_trans,
        pot_obj=mag_pots,
        review_status="나무위키 각성 문서 기반 (6성 기본 프로필 연결)",
        notes="1.5주년(11/26) 심연의 사도 신규 마법형 영웅",
        upsert_hero=True,
    )
    emit_hero_and_form(
        hero_id="kr-bael",
        name="바엘",
        faction="심연의 사도",
        rarity_label="전설 스페셜",
        legendary_tier=1,
        form_id="kr-bael-각성",
        form_name="각성",
        parsed=bael,
        trans_list=mag_trans,
        pot_obj=mag_pots,
        review_status="나무위키 표 파싱 완료",
        notes="1.5주년(11/26) 심연의 사도 신규 마법형 영웅 (사족 제거 완료)",
        upsert_hero=True,
    )

    # 3. 파이 (기존 101216 6성 정밀 보정 + 신규 101216-각성 추가!)
    emit_hero_and_form(
        hero_id="101216",
        name="파이",
        faction="(구)세븐나이츠",
        rarity_label="구세나",
        legendary_tier=2,
        form_id="101216-6",
        form_name="6성",
        parsed=fai_6,
        trans_list=fai_trans,
        pot_obj=fai_pots,
        hero_img="/image/101216.png",
        icon_map=fai_icons,
        review_status="나무위키 표 파싱 완료",
        notes="1.5주년(11/26) 각성 추가 완료 (6성/각성 모두 반영)",
        upsert_hero=True,
    )
    emit_hero_and_form(
        hero_id="101216",
        name="파이",
        faction="(구)세븐나이츠",
        rarity_label="구세나",
        legendary_tier=2,
        form_id="101216-각성",
        form_name="각성",
        parsed=fai_awk,
        trans_list=fai_trans,
        pot_obj=fai_pots,
        hero_img="/image/101216.png",
        icon_map=fai_icons,
        review_status="나무위키 표 파싱 완료",
        notes="1.5주년(11/26) 각성 파이 반영 완료 (홍염의 대지 포함)",
        upsert_hero=True,
    )

    # 4. 밀리아 (기존 101206-6 깨진 '[ 마력 결속' 파싱 완벽 복구 + 11/26 상향 나무위키 미반영 상태 명시)
    milia_icons = {
        r["slot"]: "/" + str(r["icon_path"]).lstrip("/")
        for r in conn.execute("SELECT slot, icon_path FROM skills WHERE form_id = '101206-6'")
        if r["icon_path"]
    }
    milia_trans, milia_pots = get_ref_curves("101206", "101206-6")
    emit_hero_and_form(
        hero_id="101206",
        name="밀리아",
        faction="(구)세븐나이츠",
        rarity_label="구세나",
        legendary_tier=2,
        form_id="101206-6",
        form_name="6성",
        parsed=milia_6,
        trans_list=milia_trans,
        pot_obj=milia_pots,
        hero_img="/image/101206.png",
        icon_map=milia_icons,
        review_status="계수 확인 필요",
        notes="11/26 밸런스 상향(마력 결속 편성 조건 완화 등) 나무위키 미반영 상태 — 문서 갱신 후 '나무위키 파싱' 버튼으로 즉시 업데이트 가능",
        upsert_hero=True,
    )

    # 5. Strip commentary (사족) from ALL existing hero_skills.raw_excerpt in DB!
    cleaned_excerpt_count = 0
    for r in conn.execute("SELECT skill_id, excerpt FROM namu_skill_audit WHERE excerpt IS NOT NULL AND excerpt != ''"):
        sid = r["skill_id"].replace("kr-lee-각성", "100646-각성")
        if sid.startswith(("101216-", "101206-")):
            continue
        raw_ex = r["excerpt"]
        try:
            parsed_sk = parse_skill_block(raw_ex)
            clean_ex = parsed_sk["clean_excerpt"]
            if clean_ex and clean_ex != raw_ex.strip():
                lines.append(
                    f"UPDATE `hero_skills` SET `raw_excerpt` = {sql_val(clean_ex)}, `updated_at` = {sql_val(now)} WHERE `id` = {sql_val(sid)};"
                )
                cleaned_excerpt_count += 1
        except Exception:
            pass

    # 6. Register new unique glossary definitions (홍염, [표식 : 실타래], 마력 고치, 생명력 고정, 방어 무시 효율 증가, 수정 결정 등)
    existing_eff_names = {r[0] for r in conn.execute("SELECT name FROM effect_types")}
    existing_cand_names = {r[0] for r in conn.execute("SELECT name FROM effect_template_candidates")}
    new_gloss_count = 0
    for g_name, g_desc in sorted(collected_glossary.items()):
        clean_name = g_name.replace("(중첩)", "").strip()
        if clean_name in existing_eff_names:
            # Fill detail_template if empty in effects!
            lines.append(
                f"UPDATE `effects` SET `detail_template` = {sql_val(g_desc)}, `is_missing_core` = 0, `updated_at` = {sql_val(now)} "
                f"WHERE `name` = {sql_val(clean_name)} AND trim(`detail_template`) = '';"
            )
        elif clean_name not in existing_cand_names:
            cid = f"namu_20261129_{abs(hash(clean_name)) % 1000000}"
            lines.append(
                "INSERT OR IGNORE INTO `effect_candidates` "
                "(`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES "
                f"({sql_val(cid)},'unmapped_detail',NULL,{sql_val(clean_name)},{sql_val(g_desc)},'','[]','[]',1,0,'','pending','신규 영웅(이브/바엘/각성 파이) 부가효과 상세내용에서 자동 추출',{sql_val(now)});"
            )
            new_gloss_count += 1

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL} ({len(lines)} SQL statements)")
    print(f"Cleaned commentary from {cleaned_excerpt_count} existing skill excerpts; added {new_gloss_count} new glossary candidates.")


if __name__ == "__main__":
    main()
