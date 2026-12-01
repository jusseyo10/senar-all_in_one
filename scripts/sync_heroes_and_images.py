"""Re-parse Judas, Lee (6*+Awk), Demon Slayer 4 (Tanjiro, Zenitsu, Shinobu, Giyu),
and download hero portraits + skill icons for all 9 heroes (including Eve, Bael, Awakened Fai).
Generates 0003_heroes_and_images_update.sql.
"""

from datetime import datetime, timezone
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import sqlite3
import sys
import urllib.parse
from urllib.request import Request, urlopen

SCRIPT_DIR = Path(__file__).resolve().parent
WORKSPACE = SCRIPT_DIR.parents[1]
CALC_DB = WORKSPACE / "세나리스탯계산기" / "data" / "catalog.sqlite3"
IMG_DIR = WORKSPACE / "세나리스탯계산기" / "image"
RUNTIME_IMG_DIR = Path(os.environ.get("LOCALAPPDATA", "")) / "SenariGuild" / "chueok-portal" / "app" / "public" / "image"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0003_heroes_and_images_update.sql"

sys.path.insert(0, str(SCRIPT_DIR))
from namu_skill_parser import fetch_and_parse_namu_hero  # noqa: E402

IMG_HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Referer": "https://namu.wiki/"}


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


class RosterImgParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.href = None
        self.found: dict[str, str] = {}

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "a" and d.get("href", "").startswith("/w/"):
            self.href = urllib.parse.unquote(d["href"][3:])
        elif tag == "img" and self.href:
            src = d.get("data-src") or d.get("src") or ""
            if "i.namu.wiki" in src and not src.startswith("data:"):
                self.found.setdefault(self.href, "https:" + src if src.startswith("//") else src)

    def handle_endtag(self, tag):
        if tag == "a":
            self.href = None


def download_image(url: str | None, rel_path_no_ext: str) -> str | None:
    if not url:
        return None
    try:
        req = Request(url, headers=IMG_HEADERS)
        with urlopen(req, timeout=20) as resp:
            data = resp.read()
            ctype = (resp.headers.get("Content-Type") or "").lower()
            ext = ".webp" if "webp" in ctype else (".jpg" if "jpeg" in ctype or "jpg" in ctype else ".png")
            rel = rel_path_no_ext + ext
            for base_dir in (IMG_DIR, RUNTIME_IMG_DIR):
                if base_dir.parent.exists():
                    dest = base_dir / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(data)
            return "/image/" + rel.replace("\\", "/")
    except Exception as exc:
        print(f"  [WARN] image download failed for {rel_path_no_ext}: {exc}")
        return None


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn = sqlite3.connect(CALC_DB)
    conn.row_factory = sqlite3.Row

    # 1. Fetch portrait URLs from NamuWiki roster page
    roster_url = "https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%EB%93%B1%EC%9E%A5%EC%9D%B8%EB%AC%BC"
    roster_html = urlopen(Request(roster_url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read().decode("utf-8", "replace")
    rp = RosterImgParser()
    rp.feed(roster_html)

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

    curves = {
        "atk": get_ref_curves("101876", "101876-6"),
        "mag": get_ref_curves("100536", "100536-6"),
        "uni": get_ref_curves("100516", "100516-6"),
        "lee": get_ref_curves("100646", "100646-6"),
    }

    lines = ["-- 0003_heroes_and_images_update: Re-parse Judas, Lee, Demon Slayer 4 + download portraits & skill icons"]
    collected_glossary: dict[str, str] = {}
    img_ok = 0

    def process_full_form(
        hero_id: str,
        form_id: str,
        form_name: str,
        article_title: str,
        weapon_type: int,
        curve_key: str | None = None,
        update_hero_portrait: bool = True,
        review_status: str = "나무위키 표 파싱·이미지 완료",
        notes: str | None = None,
    ):
        nonlocal img_ok
        print(f"Parsing {article_title} -> {hero_id} ({form_id})...")
        parsed = fetch_and_parse_namu_hero(article_title, fallback_weapon_type=weapon_type)
        portrait_url = rp.found.get(article_title)
        portrait_path = download_image(portrait_url, f"namu_{form_id}") if portrait_url else None
        if portrait_path:
            img_ok += 1

        if update_hero_portrait and portrait_path:
            lines.append(
                f"UPDATE `heroes` SET `image_path`={sql_val(portrait_path)}, `namu_url`={sql_val(parsed['url'])}, "
                f"`review_status`={sql_val(review_status)}"
                + (f", `notes`={sql_val(notes)}" if notes is not None else "")
                + f", `updated_at`={sql_val(now)} WHERE `id`={sql_val(hero_id)};"
            )
        else:
            lines.append(
                f"UPDATE `heroes` SET `namu_url`={sql_val(parsed['url'])}, `review_status`={sql_val(review_status)}"
                + (f", `notes`={sql_val(notes)}" if notes is not None else "")
                + f", `updated_at`={sql_val(now)} WHERE `id`={sql_val(hero_id)};"
            )

        if curve_key:
            trans_list, pot_obj = curves[curve_key]
            lines.append(
                "INSERT INTO `hero_forms` "
                "(`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES "
                f"({sql_val(form_id)},{sql_val(hero_id)},{sql_val(form_name)},{sql_val(portrait_path)},{sql_val(json.dumps(parsed['stats'], ensure_ascii=False))},{sql_val(json.dumps(trans_list, ensure_ascii=False))},{sql_val(json.dumps(pot_obj, ensure_ascii=False))},{sql_val(review_status)},{sql_val(now)}) "
                "ON CONFLICT(`id`) DO UPDATE SET "
                f"`image_path`=COALESCE({sql_val(portrait_path)}, `image_path`), `base_stats_json`={sql_val(json.dumps(parsed['stats'], ensure_ascii=False))}, `review_status`={sql_val(review_status)}, `updated_at`={sql_val(now)};"
            )
        else:
            lines.append(
                f"UPDATE `hero_forms` SET `image_path`=COALESCE({sql_val(portrait_path)}, `image_path`), "
                f"`base_stats_json`={sql_val(json.dumps(parsed['stats'], ensure_ascii=False))}, "
                f"`review_status`={sql_val(review_status)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(form_id)};"
            )

        lines.append(f"DELETE FROM `hero_skills` WHERE `form_id` = {sql_val(form_id)};")
        for sk in parsed["skills"]:
            sid = f"{form_id}-{sk['slot']}"
            sk_icon = download_image(sk.get("icon_url"), f"skills/namu_{sid}")
            if sk_icon:
                img_ok += 1
            for g in sk.get("glossary", []):
                if g["name"] and g["description"]:
                    collected_glossary[g["name"]] = g["description"]
            lines.append(
                "INSERT INTO `hero_skills` "
                "(`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES "
                f"({sql_val(sid)},{sql_val(form_id)},{sql_val(hero_id)},{sql_val(sk['sort_order'])},{sql_val(sk['slot'])},{sql_val(sk['kind'])},{sql_val(sk['name'])},{sql_val(sk['cooldown_seconds'])},{sql_val(sk['awakening_gauge_cost'])},{sql_val(sk_icon)},{sql_val(json.dumps(sk['components'], ensure_ascii=False))},{sql_val(sk['clean_excerpt'])},{sql_val(review_status)},{sql_val(now)});"
            )

        return portrait_path, parsed

    # A. Re-parse Judas, Lee (6* & Awk), and Demon Slayer 4 (Tanjiro, Zenitsu, Shinobu, Giyu)
    judas_img, _ = process_full_form(
        "kr-judas", "kr-judas-각성", "각성", "쥬다스(세븐나이츠 리버스)/각성", 101, "uni", True,
        notes="심연의 사도 만능형 — 나무위키 표 파싱 및 초상화/스킬 아이콘 보완 완료",
    )
    if judas_img:
        lines.append(f"UPDATE `hero_forms` SET `image_path`={sql_val(judas_img)} WHERE `id`='kr-judas-6성';")

    process_full_form(
        "100646", "100646-6", "6성", "리(세븐나이츠 리버스)", 101, "lee", False,
        notes="리 6성·각성 모두 나무위키 표 파싱 및 각성 스탯·스킬·아이콘 보완 완료",
    )
    process_full_form(
        "100646", "100646-각성", "각성", "리(세븐나이츠 리버스)/각성", 101, "lee", True,
        notes="리 6성·각성 모두 나무위키 표 파싱 및 각성 스탯·스킬·아이콘 보완 완료",
    )

    for hid, form_awk, form_6, title, wtype, ckey in [
        ("kr-tanjiro", "kr-tanjiro-각성", "kr-tanjiro-6성", "카마도 탄지로(세븐나이츠 리버스)/각성", 101, "atk"),
        ("kr-zenitsu", "kr-zenitsu-각성", "kr-zenitsu-6성", "아가츠마 젠이츠(세븐나이츠 리버스)/각성", 101, "atk"),
        ("kr-shinobu", "kr-shinobu-각성", "kr-shinobu-6성", "코쵸우 시노부(세븐나이츠 리버스)/각성", 102, "mag"),
        ("kr-giyu", "kr-giyu-각성", "kr-giyu-6성", "토미오카 기유(세븐나이츠 리버스)/각성", 101, "uni"),
    ]:
        p_img, _ = process_full_form(
            hid, form_awk, "각성", title, wtype, ckey, True,
            notes="귀멸의 칼날 콜라보 — 나무위키 표 파싱 및 초상화/스킬 아이콘 보완 완료",
        )
        if p_img:
            lines.append(f"UPDATE `hero_forms` SET `image_path`={sql_val(p_img)} WHERE `id`={sql_val(form_6)};")

    # B. Also download portraits & skill icons for Eve, Bael, and Awakened Fai!
    for hid, form_awk, form_6, title, wtype, update_hero in [
        ("kr-eve", "kr-eve-각성", "kr-eve-6", "이브(세븐나이츠 리버스)/각성", 101, True),
        ("kr-bael", "kr-bael-각성", "kr-bael-6", "바엘(세븐나이츠 리버스)/각성", 102, True),
        ("101216", "101216-각성", None, "파이(세븐나이츠 리버스)/각성", 101, False),
    ]:
        print(f"Downloading portrait & skill icons for {title}...")
        parsed = fetch_and_parse_namu_hero(title, fallback_weapon_type=wtype)
        p_url = rp.found.get(title)
        p_img = download_image(p_url, f"namu_{form_awk}") if p_url else None
        if p_img:
            img_ok += 1
            if update_hero:
                lines.append(f"UPDATE `heroes` SET `image_path`={sql_val(p_img)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(hid)};")
            lines.append(f"UPDATE `hero_forms` SET `image_path`={sql_val(p_img)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(form_awk)};")
            if form_6:
                lines.append(f"UPDATE `hero_forms` SET `image_path`={sql_val(p_img)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(form_6)};")
        for sk in parsed["skills"]:
            sid = f"{form_awk}-{sk['slot']}"
            sk_icon = download_image(sk.get("icon_url"), f"skills/namu_{sid}")
            if sk_icon:
                img_ok += 1
                lines.append(f"UPDATE `hero_skills` SET `icon_path`={sql_val(sk_icon)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(sid)};")
                if form_6 and sk["slot"] != "awakening":
                    lines.append(f"UPDATE `hero_skills` SET `icon_path`={sql_val(sk_icon)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(form_6 + '-' + sk['slot'])};")

    # C. Fill any newly discovered glossary definitions into empty canonical effects
    existing_eff_names = {r[0] for r in conn.execute("SELECT name FROM effect_types")}
    for g_name, g_desc in sorted(collected_glossary.items()):
        clean_name = g_name.replace("(중첩)", "").strip()
        if clean_name in existing_eff_names:
            lines.append(
                f"UPDATE `effects` SET `detail_template`={sql_val(g_desc)}, `is_missing_core`=0, `updated_at`={sql_val(now)} "
                f"WHERE `name`={sql_val(clean_name)} AND trim(`detail_template`)='';"
            )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Done! Downloaded {img_ok} images and wrote {OUT_SQL} ({len(lines)} SQL statements).")


if __name__ == "__main__":
    main()
