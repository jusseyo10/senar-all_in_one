"""Export clean master seed SQL from 세나리스탯계산기/data/catalog.sqlite3 into 추억길드/app/drizzle/0001_seed.sql."""

from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
import sys

WORKSPACE = Path(__file__).resolve().parents[2]
CALC_DIR = WORKSPACE / "세나리스탯계산기"
DB_PATH = CALC_DIR / "data" / "catalog.sqlite3"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0001_seed.sql"

sys.path.insert(0, str(CALC_DIR))
import render_effect_template_approval as approval_mod  # noqa: E402

TYPO_FIXES = {
    "디저프": "디버프",
    "공겨력": "공격력",
    "확장적으로": "확정적으로",
    "시전자자": "시전자",
    "횟수의 무효화": "횟수제 무효화",
}


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    s = str(v).replace("'", "''")
    return f"'{s}'"


def norm_img(p):
    if not p:
        return None
    p = str(p).replace("\\", "/").lstrip("/")
    return "/" + p


def rarity_label_for(rarity_code, legendary_tier, faction):
    if rarity_code == 3:
        return "희귀"
    if legendary_tier == 2 or faction == "(구)세븐나이츠":
        return "구세나"
    if legendary_tier == 1 or legendary_tier is None:
        return "전설 스페셜"
    return "전설"


def check_typo(text: str):
    fixed = text
    found = False
    for bad, good in TYPO_FIXES.items():
        if bad in fixed:
            fixed = fixed.replace(bad, good)
            found = True
    if text.count("(") != text.count(")"):
        found = True
    return (1 if found else 0), (fixed if found and fixed != text else "")


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    lines = [
        "-- Auto-generated clean master seed for Chueok Guild Portal",
    ]

    # 1. Load helper maps
    factions = {
        r["hero_id"]: (r["faction"], r["source_url"])
        for r in conn.execute("SELECT hero_id, faction, source_url FROM hero_factions")
    }
    stage_rules = [
        dict(r)
        for r in conn.execute("SELECT stage, unlock_transcendence, max_level FROM potential_stage_rules ORDER BY stage")
    ]

    # Map Lee (100646) skill icons by slot so kr-lee-각성 inherits matching icons
    lee_icons = {}
    for r in conn.execute("SELECT slot, icon_path FROM skills WHERE form_id = '100646-6'"):
        if r["icon_path"]:
            lee_icons[r["slot"]] = norm_img(r["icon_path"])

    # Namu article URLs per hero
    namu_urls = {}
    for r in conn.execute(
        "SELECT f.hero_id, a.article_url FROM namu_skill_audit a JOIN forms f ON f.id = a.form_id WHERE a.article_url IS NOT NULL"
    ):
        namu_urls.setdefault(r["hero_id"], r["article_url"])

    # 2. Heroes (merge kr-lee into 100646)
    hero_rows = conn.execute("SELECT * FROM heroes ORDER BY rarity_code DESC, COALESCE(legendary_tier, 1) DESC, name").fetchall()
    hero_count = 0
    for h in hero_rows:
        hid = h["id"]
        if hid == "kr-lee":
            continue
        faction, faction_url = factions.get(hid, ("", None))
        if hid == "100646" and (not faction or faction == "침묵의 광산" or faction == "신비의 숲"):
            kr_fac = factions.get("kr-lee", ("", None))[0]
            if kr_fac:
                faction = kr_fac
        r_label = rarity_label_for(h["rarity_code"], h["legendary_tier"], faction)
        atk_type = "마법" if h["weapon_type"] == 102 else "물리"
        img = norm_img(h["image_path"])
        namu = namu_urls.get(hid) or faction_url
        review_status = h["review_status"] or "미검수"
        lines.append(
            "INSERT OR IGNORE INTO `heroes` "
            "(`id`,`name`,`role`,`rarity_code`,`rarity_label`,`legendary_tier`,`faction`,`weapon_type`,`attack_type`,`image_path`,`namu_url`,`review_status`,`notes`,`updated_at`) VALUES "
            f"({sql_val(hid)},{sql_val(h['name'])},{sql_val(h['role'])},{sql_val(h['rarity_code'])},{sql_val(r_label)},{sql_val(h['legendary_tier'])},{sql_val(faction or '')},{sql_val(h['weapon_type'])},{sql_val(atk_type)},{sql_val(img)},{sql_val(namu)},{sql_val(review_status)},'',{sql_val(now)});"
        )
        hero_count += 1

    # 3. Forms
    form_rows = conn.execute("SELECT * FROM forms ORDER BY hero_id, form").fetchall()
    form_count = 0
    for f in form_rows:
        fid = f["id"]
        if fid == "kr-lee-6성":
            continue
        hid = "100646" if f["hero_id"] == "kr-lee" else f["hero_id"]
        new_fid = "100646-각성" if fid == "kr-lee-각성" else fid
        f_img = norm_img(f["image_path"]) or ("/image/100646.png" if hid == "100646" else None)

        # Base stats (prefer level 30 enhancement 5, fallback any)
        stat_row = conn.execute(
            "SELECT * FROM stats WHERE form_id = ? ORDER BY (level=30 AND enhancement=5) DESC, level DESC, enhancement DESC LIMIT 1",
            (fid,),
        ).fetchone()
        base_stats = dict(stat_row) if stat_row else {}
        base_stats.pop("form_id", None)

        # Transcendence stats (use own or 6성 form of same hero)
        six_fid = f"{hid}-6" if conn.execute("SELECT 1 FROM forms WHERE id = ?", (f"{hid}-6",)).fetchone() else fid
        trans_rows = conn.execute(
            "SELECT step, stat_name, value, description FROM transcendence_stats WHERE form_id = ? ORDER BY step, id",
            (fid,),
        ).fetchall()
        if not trans_rows and six_fid != fid:
            trans_rows = conn.execute(
                "SELECT step, stat_name, value, description FROM transcendence_stats WHERE form_id = ? ORDER BY step, id",
                (six_fid,),
            ).fetchall()
        trans_list = [dict(r) for r in trans_rows]

        # Potentials
        pot_rows = conn.execute(
            "SELECT stat_key, level, stage, bonus_value FROM potential_levels WHERE hero_id = ? ORDER BY stat_key, level",
            (hid,),
        ).fetchall()
        pot_obj = {
            "stage_rules": stage_rules,
            "levels": [dict(r) for r in pot_rows],
        }

        lines.append(
            "INSERT OR IGNORE INTO `hero_forms` "
            "(`id`,`hero_id`,`form`,`image_path`,`base_stats_json`,`transcendence_json`,`potentials_json`,`review_status`,`updated_at`) VALUES "
            f"({sql_val(new_fid)},{sql_val(hid)},{sql_val(f['form'])},{sql_val(f_img)},{sql_val(json.dumps(base_stats, ensure_ascii=False))},{sql_val(json.dumps(trans_list, ensure_ascii=False))},{sql_val(json.dumps(pot_obj, ensure_ascii=False))},{sql_val(f['review_status'] or '')},{sql_val(now)});"
        )
        form_count += 1

        # 4. Skills for this form
        skill_rows = conn.execute("SELECT * FROM skills WHERE form_id = ? ORDER BY sort_order, id", (fid,)).fetchall()
        for s in skill_rows:
            sid = s["id"]
            new_sid = sid.replace("kr-lee-각성", "100646-각성")
            icon = norm_img(s["icon_path"]) or (lee_icons.get(s["slot"]) if hid == "100646" else None)

            comp_rows = conn.execute(
                """SELECT id, section, section_level, section_order, component_order,
                          target_side, target_count, target_priority, target_selector_text,
                          component_kind, attack_type, damage_components_json, attack_forms_json,
                          status_effects_json, conditions_json, parameters_json, source_text, review_status
                   FROM skill_components WHERE skill_id = ?
                   ORDER BY section_order, component_order, id""",
                (sid,),
            ).fetchall()
            components = []
            for c in comp_rows:
                cd = dict(c)
                for jcol in ("damage_components_json", "attack_forms_json", "status_effects_json", "conditions_json", "parameters_json"):
                    key = jcol.replace("_json", "")
                    try:
                        cd[key] = json.loads(cd.pop(jcol) or "[]")
                    except Exception:
                        cd[key] = []
                components.append(cd)

            # Fallback fragments if components empty
            if not components:
                frag_rows = conn.execute(
                    "SELECT origin, transcendence_level, target_label, body FROM skill_fragments WHERE skill_id = ? ORDER BY id",
                    (sid,),
                ).fetchall()
                for idx, fr in enumerate(frag_rows):
                    components.append({
                        "section": fr["origin"] or "base",
                        "section_level": fr["transcendence_level"],
                        "section_order": idx,
                        "component_order": 0,
                        "target_selector_text": fr["target_label"] or "",
                        "component_kind": "effect",
                        "source_text": fr["body"] or "",
                        "damage_components": [],
                        "attack_forms": [],
                        "status_effects": [],
                        "conditions": [],
                        "parameters": [],
                        "review_status": "fragment-fallback",
                    })

            audit_row = conn.execute("SELECT excerpt, status FROM namu_skill_audit WHERE skill_id = ?", (sid,)).fetchone()
            excerpt = audit_row["excerpt"] if audit_row and audit_row["excerpt"] else ""
            s_status = (audit_row["status"] if audit_row and audit_row["status"] else s["review_status"]) or ""

            lines.append(
                "INSERT OR IGNORE INTO `hero_skills` "
                "(`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES "
                f"({sql_val(new_sid)},{sql_val(new_fid)},{sql_val(hid)},{sql_val(s['sort_order'])},{sql_val(s['slot'] or 'skill')},{sql_val(s['kind'] or '')},{sql_val(s['name'] or '이름 없음')},{sql_val(s['cooldown_seconds'])},{sql_val(s['awakening_gauge_cost'])},{sql_val(icon)},{sql_val(json.dumps(components, ensure_ascii=False))},{sql_val(excerpt)},{sql_val(s_status)},{sql_val(now)});"
            )

    # 5. Effects & Effect Candidates via approval_mod.build_payload
    payload = approval_mod.build_payload(DB_PATH)
    aliases_by_effect = {}
    for r in conn.execute("SELECT effect_type_id, alias FROM effect_aliases ORDER BY alias"):
        aliases_by_effect.setdefault(r["effect_type_id"], []).append(r["alias"])

    eff_count = 0
    cand_count = 0
    for eff in payload["effects"]:
        eid = eff["id"]
        ename = eff["name"]
        aliases = [a for a in aliases_by_effect.get(eid, []) if a != ename]
        detail_cands = eff.get("detail_candidates", [])
        app_cands = eff.get("application_candidates", [])
        is_missing_core = 1 if len(detail_cands) == 0 else 0
        initial_detail = detail_cands[0]["detail_template"] if len(detail_cands) == 1 else ""

        lines.append(
            "INSERT OR IGNORE INTO `effects` "
            "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
            f"({sql_val(eid)},{sql_val(ename)},{sql_val(eff['category'])},{sql_val(eff['category_order'] or 99)},{sql_val(eff['effect_order'] or 999)},{sql_val(initial_detail)},'[]',{sql_val(json.dumps(aliases, ensure_ascii=False))},{sql_val(is_missing_core)},'pending','',{sql_val(now)});"
        )
        eff_count += 1

        for dc in detail_cands:
            has_typo, fix = check_typo(dc["detail_template"])
            obs = dc.get("observations", [])
            lines.append(
                "INSERT OR IGNORE INTO `effect_candidates` "
                "(`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES "
                f"({sql_val(dc['candidate_id'])},'detail',{sql_val(eid)},{sql_val(dc['name'])},{sql_val(dc['detail_template'])},'',{sql_val(json.dumps(dc.get('parameters', []), ensure_ascii=False))},{sql_val(json.dumps(obs[:5], ensure_ascii=False))},{sql_val(len(obs))},{sql_val(has_typo)},{sql_val(fix)},'pending','',{sql_val(now)});"
            )
            cand_count += 1

        for ac in app_cands:
            has_typo, fix = check_typo(ac["template"])
            lines.append(
                "INSERT OR IGNORE INTO `effect_candidates` "
                "(`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES "
                f"({sql_val(ac['candidate_id'])},'application',{sql_val(eid)},{sql_val(ename)},{sql_val(ac['template'])},'',{sql_val(json.dumps(ac.get('parameters', []), ensure_ascii=False))},{sql_val(json.dumps(ac.get('examples', [])[:5], ensure_ascii=False))},{sql_val(ac.get('observation_count', 0))},{sql_val(has_typo)},{sql_val(fix)},'pending','',{sql_val(now)});"
            )
            cand_count += 1

    for uc in payload.get("unmapped_detail_candidates", []):
        has_typo, fix = check_typo(uc["detail_template"])
        obs = uc.get("observations", [])
        lines.append(
            "INSERT OR IGNORE INTO `effect_candidates` "
            "(`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES "
            f"({sql_val(uc['candidate_id'])},'unmapped_detail',NULL,{sql_val(uc['name'])},{sql_val(uc['detail_template'])},'',{sql_val(json.dumps(uc.get('parameters', []), ensure_ascii=False))},{sql_val(json.dumps(obs[:5], ensure_ascii=False))},{sql_val(len(obs))},{sql_val(has_typo)},{sql_val(fix)},'pending','',{sql_val(now)});"
        )
        cand_count += 1

    for cc in payload.get("condition_candidates", []):
        has_typo, fix = check_typo(cc["condition_template"])
        lines.append(
            "INSERT OR IGNORE INTO `effect_candidates` "
            "(`id`,`kind`,`effect_id`,`name`,`template_text`,`edited_template`,`parameters_json`,`examples_json`,`observation_count`,`has_typo_hint`,`suggested_fix`,`decision`,`notes`,`updated_at`) VALUES "
            f"({sql_val(cc['candidate_id'])},'condition',NULL,{sql_val(cc['source_text'])},{sql_val(cc['condition_template'])},'',{sql_val(json.dumps(cc.get('parameters', []), ensure_ascii=False))},{sql_val(json.dumps([{'source_text': cc['source_text'], 'observed': cc.get('observed_parameters', [])}], ensure_ascii=False))},1,{sql_val(has_typo)},{sql_val(fix)},'pending','',{sql_val(now)});"
        )
        cand_count += 1

    # 6. Starter sample decks so Deck Builder has concrete examples
    sample_decks = [
        {
            "id": "sample-gw-physical",
            "title": "[예시] 길드전 선란 속공 공덱 (3인)",
            "content_type": "길드전",
            "team_size": 3,
            "formation": "공격 진형 (후열 2 / 전열 1)",
            "pet_name": "전설 공격형 펫",
            "slots": [
                {"slot": 1, "position": "전열", "heroId": "100566", "form": "각성", "transcendence": 6, "gearSet": "수문장 4세트", "note": "아군 보호 및 디버프 면역"},
                {"slot": 2, "position": "후열", "heroId": "101876", "form": "각성", "transcendence": 12, "gearSet": "암살자 4세트", "note": "주력 딜러 (속공 최우선)"},
                {"slot": 3, "position": "후열", "heroId": "100516", "form": "6성", "transcendence": 6, "gearSet": "선봉장 4세트", "note": "방어력 감소 디버프"},
            ],
            "skill_order": [
                {"step": 1, "heroId": "100516", "skillName": "일도천화엽", "note": "선진입 방깎"},
                {"step": 2, "heroId": "101876", "skillName": "무영비검", "note": "적 후열 주력기"},
                {"step": 3, "heroId": "100566", "skillName": "방어 준비", "note": "생존 보강"},
            ],
            "notes": "덱 빌더 예시 데이터입니다. 자유롭게 수정하거나 삭제하세요.",
        },
    ]
    for d in sample_decks:
        lines.append(
            "INSERT OR IGNORE INTO `decks` "
            "(`id`,`title`,`content_type`,`team_size`,`formation`,`pet_name`,`slots_json`,`skill_order_json`,`notes`,`author`,`updated_at`) VALUES "
            f"({sql_val(d['id'])},{sql_val(d['title'])},{sql_val(d['content_type'])},{sql_val(d['team_size'])},{sql_val(d['formation'])},{sql_val(d['pet_name'])},{sql_val(json.dumps(d['slots'], ensure_ascii=False))},{sql_val(json.dumps(d['skill_order'], ensure_ascii=False))},{sql_val(d['notes'])},'추억 길드',{sql_val(now)});"
        )

    lines.append(
        f"INSERT OR IGNORE INTO `portal_meta` (`key`,`value_json`,`updated_at`) VALUES ('seed_version', {sql_val(json.dumps({'version': 1, 'heroes': hero_count, 'forms': form_count, 'effects': eff_count, 'candidates': cand_count}))}, {sql_val(now)});"
    )

    OUT_SQL.parent.mkdir(parents=True, exist_ok=True)
    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL} ({OUT_SQL.stat().st_size / 1024 / 1024:.2f} MB)")
    print(f"Heroes: {hero_count}, Forms: {form_count}, Effects: {eff_count}, Candidates: {cand_count}")


if __name__ == "__main__":
    main()
