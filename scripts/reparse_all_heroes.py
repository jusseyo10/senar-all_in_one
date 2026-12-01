"""Batch re-parse all existing heroes/forms from NamuWiki using our clean 2-layer table parser.
Preserves existing local skill icon_paths and skips forms already freshly parsed in 0002/0003
or where NamuWiki returns 404 / empty skills. Emits 0004_full_reparse.sql.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import sys
import urllib.parse

SCRIPT_DIR = Path(__file__).resolve().parent
WORKSPACE = SCRIPT_DIR.parents[1]
CALC_DB = WORKSPACE / "세나리스탯계산기" / "data" / "catalog.sqlite3"
ASSETS_JSON = WORKSPACE / "세나리스탯계산기" / "data" / "namu-assets.json"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0004_full_reparse.sql"

sys.path.insert(0, str(SCRIPT_DIR))
from namu_skill_parser import fetch_and_parse_namu_hero  # noqa: E402


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def normalize_article_title(url: str) -> str:
    path = url.split("/w/", 1)[-1]
    return urllib.parse.unquote(path)


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn = sqlite3.connect(CALC_DB)
    conn.row_factory = sqlite3.Row
    manifest = json.loads(ASSETS_JSON.read_text(encoding="utf-8"))

    # Map hero_id + form -> existing skill icons by slot
    existing_icons: dict[tuple[str, str], dict[str, str]] = {}
    existing_form_ids: dict[tuple[str, str], str] = {}
    for f in conn.execute("SELECT id, hero_id, form FROM forms"):
        key = (f["hero_id"], f["form"])
        existing_form_ids[key] = f["id"]
        slot_icons = {}
        for s in conn.execute("SELECT slot, icon_path FROM skills WHERE form_id = ?", (f["id"],)):
            if s["icon_path"]:
                slot_icons[s["slot"]] = "/" + str(s["icon_path"]).lstrip("/")
        existing_icons[key] = slot_icons

    # Forms already freshly parsed in 0002 / 0003
    skip_heroes = {"kr-eve", "kr-bael", "kr-judas", "kr-tanjiro", "kr-zenitsu", "kr-shinobu", "kr-giyu", "100646", "101216", "101206"}

    # Build unique (hero_id, form_name, article_title, weapon_type) list
    weapon_map = {r["id"]: (r["weapon_type"] or 101) for r in conn.execute("SELECT id, weapon_type FROM heroes")}
    tasks = []
    for _fid, meta in manifest["forms"].items():
        hid = meta["hero_id"]
        if hid in skip_heroes:
            continue
        form_name = meta["form"]
        if (hid, form_name) not in existing_form_ids:
            continue
        title = normalize_article_title(meta["article_url"])
        tasks.append((hid, form_name, existing_form_ids[(hid, form_name)], title, weapon_map.get(hid, 101), meta.get("hero_name", hid)))

    print(f"Batch re-parsing {len(tasks)} hero forms from NamuWiki...")

    # Fetch unique article titles in parallel
    unique_titles = {t[3]: t[4] for t in tasks}
    parsed_cache: dict[str, dict | None] = {}

    def worker(title, wtype):
        try:
            res = fetch_and_parse_namu_hero(title, fallback_weapon_type=wtype)
            return title, res
        except Exception as exc:
            return title, {"error": str(exc)}

    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = [pool.submit(worker, title, wtype) for title, wtype in unique_titles.items()]
        for idx, fut in enumerate(as_completed(futures), 1):
            title, res = fut.result()
            parsed_cache[title] = res
            if idx % 25 == 0 or idx == len(futures):
                print(f"  Progress: {idx}/{len(futures)} pages fetched")

    lines = ["-- 0004_full_reparse: Cleanly re-parsed all remaining heroes from NamuWiki tables"]
    ok_forms = 0
    skipped_forms = 0
    total_skills = 0
    collected_glossary: dict[str, str] = {}

    for hid, form_name, real_fid, title, _wtype, hname in tasks:
        parsed = parsed_cache.get(title)
        if not parsed or "error" in parsed or len(parsed.get("skills", [])) < 3:
            skipped_forms += 1
            continue

        # Guard: if a 6성 form points to an /각성 page, drop the awakening skill so 6성 stays 4 skills
        skills = parsed["skills"]
        if form_name == "6성" and "/각성" in title:
            skills = [s for s in skills if s["slot"] != "awakening"]

        icons = existing_icons.get((hid, form_name), {})
        if not icons and form_name == "각성":
            icons = existing_icons.get((hid, "6성"), {})

        lines.append(
            f"UPDATE `heroes` SET `namu_url`={sql_val(parsed['url'])}, `review_status`='나무위키 일괄 재파싱 완료', `updated_at`={sql_val(now)} WHERE `id`={sql_val(hid)};"
        )
        lines.append(f"DELETE FROM `hero_skills` WHERE `form_id` = {sql_val(real_fid)};")

        seen_slots: dict[str, int] = {}
        for sk in skills:
            base_slot = sk["slot"]
            cnt = seen_slots.get(base_slot, 0) + 1
            seen_slots[base_slot] = cnt
            unique_slot = base_slot if cnt == 1 else f"{base_slot}_{cnt}"
            sid = f"{real_fid}-{unique_slot}"
            icon = icons.get(base_slot)
            for g in sk.get("glossary", []):
                if g["name"] and g["description"]:
                    collected_glossary[g["name"]] = g["description"]
            lines.append(
                "INSERT OR REPLACE INTO `hero_skills` "
                "(`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES "
                f"({sql_val(sid)},{sql_val(real_fid)},{sql_val(hid)},{sql_val(sk['sort_order'])},{sql_val(unique_slot)},{sql_val(sk['kind'])},{sql_val(sk['name'])},{sql_val(sk['cooldown_seconds'])},{sql_val(sk['awakening_gauge_cost'])},{sql_val(icon)},{sql_val(json.dumps(sk['components'], ensure_ascii=False))},{sql_val(sk['clean_excerpt'])},'나무위키 일괄 재파싱 완료',{sql_val(now)});"
            )
            total_skills += 1
        ok_forms += 1

    # Also enrich canonical effects missing detail_template
    existing_eff_names = {r[0] for r in conn.execute("SELECT name FROM effect_types")}
    for g_name, g_desc in sorted(collected_glossary.items()):
        clean_name = g_name.replace("(중첩)", "").strip()
        if clean_name in existing_eff_names:
            lines.append(
                f"UPDATE `effects` SET `detail_template`={sql_val(g_desc)}, `is_missing_core`=0, `updated_at`={sql_val(now)} "
                f"WHERE `name`={sql_val(clean_name)} AND trim(`detail_template`)='';"
            )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Done! Re-parsed {ok_forms} forms ({total_skills} skills), skipped {skipped_forms} forms.")
    print(f"Wrote {OUT_SQL} ({OUT_SQL.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
