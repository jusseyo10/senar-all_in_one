"""Step 1 of Effect Dictionary Completion:
1) Fix all 12 typo / unmatched-parenthesis candidates.
2) Classify & resolve all 78 unmapped_detail candidates:
   - Merge wording/(중첩) variants as aliases into existing canonical effects
   - Register newly added common effects (생명력 고정, 각성 게이지 강탈, 홍염, 극독, 혼란, 버프 차단, 반격 확률 증가, 폭탄, etc.)
   - Register stat-scaling buffs under '스탯 비례 버프'
   - Register hero-unique marks/stacks under '영웅 고유 효과'
Emits 0005_effects_step1.sql.
"""

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import urllib.request

WORKSPACE = Path(__file__).resolve().parents[2]
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0005_effects_step1.sql"

TYPO_MAP = {
    "디저프": "디버프",
    "공겨력": "공격력",
    "확장적으로": "확정적으로",
    "시전자자": "시전자",
    "횟수의 무효화": "횟수제 무효화",
}

ALIAS_TO_CANONICAL_NAME = {
    "모든 피해 무효화": "피해 무효화",
    "피해량 증가": "모든 피해량 증가",
    "피해량 감소": "모든 피해량 감소",
    "피해량 감소 효과": "모든 피해량 감소",
    "스킬 쿨타임 증가": "쿨타임 증가",
    "스킬 쿨타임 감소": "쿨타임 감소",
    "스킬 쿨타임 초기화": "쿨타임 초기화",
    "모든 공격력 감소 효과": "모든 공격력 감소",
    "마법 취약 (중첩)": "마법 취약",
    "물리 피해량 증가 (중첩)": "물리 피해량 증가",
    "물리 공격력 증가 (중첩)": "물리 공격력 증가",
    "방어력 감소 (중첩)": "방어력 감소",
    "받는 회복량 감소(중첩)": "받는 회복량 감소",
    "치명타 피해 증가 (중첩)": "치명타 피해 증가",
    "약점 공격 확률 증가": "약점공격 확률 증가",
}

NEW_COMMON_EFFECTS = {
    "생명력 고정": ("생존", 7),
    "각성 게이지 강탈": ("특수 버프", 11),
    "홍염": ("지속 피해", 5),
    "극독": ("지속 피해", 5),
    "폭탄": ("지속 피해", 5),
    "혼란": ("행동 제어", 4),
    "깊은 수면": ("행동 제어", 4),
    "버프 차단": ("특수 디버프", 12),
    "반격 확률 증가": ("능력치 증가", 2),
    "폭탄 폭파": ("특수 버프", 11),
    "출혈 폭발": ("특수 버프", 11),
    "생명력 교환": ("특수 디버프", 12),
    "턴제 디버프 증가": ("특수 디버프", 12),
}


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "1" if v else "0"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def fix_text(text: str) -> str:
    s = (text or "").strip()
    for bad, good in TYPO_MAP.items():
        s = s.replace(bad, good)
    # Fix leading stray '(' without closing ')'
    if s.startswith("(") and ")" not in s:
        s = s[1:].strip()
    # Close unclosed '(' at end if count differs by 1
    if s.count("(") == s.count(")") + 1:
        s = s + ")"
    # Close unclosed '[' at end if count differs by 1
    if s.count("[") == s.count("]") + 1:
        s = s + "]"
    return s


def stable_id(prefix: str, name: str) -> str:
    h = hashlib.sha1(name.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}_{h}"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with urllib.request.urlopen("http://127.0.0.1:5180/api/effects", timeout=10) as r:
        data = json.loads(r.read().decode("utf-8"))

    effs = data["effects"]
    cands = data["candidates"]

    eff_by_name = {e["name"]: e for e in effs}
    aliases_by_id = {e["id"]: json.loads(e["aliases_json"] or "[]") for e in effs}
    detail_by_id = {e["id"]: (e["detail_template"] or "").strip() for e in effs}

    lines = ["-- 0005_effects_step1: Typo fixes + 78 unmapped candidates classification & registration"]

    # 1. Fix all 12 typo candidates
    typo_fixed = 0
    for c in cands:
        if c["has_typo_hint"] == 1:
            fixed = fix_text(c["suggested_fix"] or c["template_text"])
            lines.append(
                f"UPDATE `effect_candidates` SET `edited_template`={sql_val(fixed)}, `has_typo_hint`=0, `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
            )
            typo_fixed += 1

    # 2. Ensure '각성 게이지 강탈' and '반격 확률 증가' exist even if they weren't in unmapped_detail
    registered_new: dict[str, str] = {}
    extra_defs = {
        "각성 게이지 강탈": "대상의 각성 게이지를 지정된 수치만큼 감소시키고 자신의 각성 게이지를 증가시킵니다.",
        "반격 확률 증가": "반격 확률이 지정된 수치만큼 증가합니다.",
    }
    for ename, desc in extra_defs.items():
        if ename not in eff_by_name:
            cat, c_ord = NEW_COMMON_EFFECTS[ename]
            eid = stable_id("eff_new", ename)
            registered_new[ename] = eid
            lines.append(
                "INSERT OR IGNORE INTO `effects` "
                "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
                f"({sql_val(eid)},{sql_val(ename)},{sql_val(cat)},{c_ord},900,{sql_val(desc)},'[]','[]',0,'in_review','신규/각성 영웅 공용 효과 등록',{sql_val(now)});"
            )

    # 3. Process all unmapped_detail candidates
    merged_cnt = 0
    new_common_cnt = 0
    stat_scale_cnt = 0
    unique_hero_cnt = 0

    for c in cands:
        if c["kind"] != "unmapped_detail" or c["decision"] != "pending":
            continue
        raw_name = c["name"].strip()
        clean_desc = fix_text(c["edited_template"] or c["template_text"])

        # Case A: Alias merge into existing canonical effect
        if raw_name in ALIAS_TO_CANONICAL_NAME:
            target_name = ALIAS_TO_CANONICAL_NAME[raw_name]
            target_eff = eff_by_name.get(target_name)
            if target_eff:
                tid = target_eff["id"]
                if raw_name not in aliases_by_id[tid] and raw_name != target_name:
                    aliases_by_id[tid].append(raw_name)
                if not detail_by_id[tid] and clean_desc:
                    detail_by_id[tid] = clean_desc
                lines.append(
                    f"UPDATE `effect_candidates` SET `effect_id`={sql_val(tid)}, `kind`='detail', `edited_template`={sql_val(clean_desc)}, `decision`='merged', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
                )
                merged_cnt += 1
                continue

        # Normalize display name (remove duplicate '(중첩)' spacing variations)
        base_name = re.sub(r"\s*\(중첩\)\s*$", "", raw_name).strip()
        is_stack = "(중첩)" in raw_name

        # Case B: New common effect
        if base_name in NEW_COMMON_EFFECTS:
            cat, c_ord = NEW_COMMON_EFFECTS[base_name]
            eid = registered_new.get(base_name) or (eff_by_name[base_name]["id"] if base_name in eff_by_name else None)
            if not eid:
                eid = stable_id("eff_new", base_name)
                registered_new[base_name] = eid
                lines.append(
                    "INSERT OR IGNORE INTO `effects` "
                    "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
                    f"({sql_val(eid)},{sql_val(base_name)},{sql_val(cat)},{c_ord},910,{sql_val(clean_desc)},'[]',{sql_val(json.dumps([raw_name] if raw_name != base_name else [], ensure_ascii=False))},0,'in_review','신규 공용 효과 등록',{sql_val(now)});"
                )
                new_common_cnt += 1
            lines.append(
                f"UPDATE `effect_candidates` SET `effect_id`={sql_val(eid)}, `kind`='detail', `edited_template`={sql_val(clean_desc)}, `decision`='approved', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
            )
            continue

        # Case C: Stat-scaling passive buff ('* 비례 * 증가')
        if "비례" in base_name and "증가" in base_name:
            eid = registered_new.get(base_name)
            if not eid:
                eid = stable_id("eff_scale", base_name)
                registered_new[base_name] = eid
                lines.append(
                    "INSERT OR IGNORE INTO `effects` "
                    "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
                    f"({sql_val(eid)},{sql_val(base_name)},'스탯 비례 버프',15,920,{sql_val(clean_desc)},'[]','[]',0,'in_review','스탯 비례 패시브 버프',{sql_val(now)});"
                )
                stat_scale_cnt += 1
            lines.append(
                f"UPDATE `effect_candidates` SET `effect_id`={sql_val(eid)}, `kind`='detail', `edited_template`={sql_val(clean_desc)}, `decision`='approved', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
            )
            continue

        # Case D: Hero-unique mark / stack effect
        eid = registered_new.get(base_name)
        if not eid:
            eid = stable_id("eff_uniq", base_name)
            registered_new[base_name] = eid
            aliases_list = [raw_name] if raw_name != base_name else []
            note_txt = "영웅 고유 중첩/표식 효과" if is_stack or "표식" in base_name else "영웅 고유 특수 효과"
            lines.append(
                "INSERT OR IGNORE INTO `effects` "
                "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
                f"({sql_val(eid)},{sql_val(base_name)},'영웅 고유 효과',16,950,{sql_val(clean_desc)},'[]',{sql_val(json.dumps(aliases_list, ensure_ascii=False))},0,'in_review',{sql_val(note_txt)},{sql_val(now)});"
            )
            unique_hero_cnt += 1
        lines.append(
            f"UPDATE `effect_candidates` SET `effect_id`={sql_val(eid)}, `kind`='detail', `edited_template`={sql_val(clean_desc)}, `decision`='approved', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
        )

    # Flush updated aliases & filled details for merged canonical effects
    for e in effs:
        tid = e["id"]
        orig_aliases = json.loads(e["aliases_json"] or "[]")
        orig_detail = (e["detail_template"] or "").strip()
        if aliases_by_id[tid] != orig_aliases or detail_by_id[tid] != orig_detail:
            lines.append(
                f"UPDATE `effects` SET `aliases_json`={sql_val(json.dumps(aliases_by_id[tid], ensure_ascii=False))}, "
                f"`detail_template`={sql_val(detail_by_id[tid])}, `is_missing_core`={0 if detail_by_id[tid] else 1}, "
                f"`updated_at`={sql_val(now)} WHERE `id`={sql_val(tid)};"
            )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Step 1 SQL written: {OUT_SQL}")
    print(f"  Typos fixed: {typo_fixed}")
    print(f"  Alias-merged: {merged_cnt} | New common: {new_common_cnt + len(extra_defs)} | Stat-scaling: {stat_scale_cnt} | Hero-unique: {unique_hero_cnt}")


if __name__ == "__main__":
    main()
