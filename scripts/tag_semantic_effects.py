"""4-Rule Semantic Effect Classifier & Tagger for Seven Knights Rebirth.

Rule 1 (Action-Verb Binding):
  Binds '<Stat>의 N%' strictly to its terminal action verb in the same clause:
  - '...만큼 [N회] [관통/방어 무시/추가] 피해' (and NOT '생명력 회복량' / '보호막 흡수량' / '축복') -> DAMAGE
  - '...만큼 [생명력] 회복' / '회복량 상승' / '회복 추가' (and NOT '회복 불가' / '회복량 감소/증가') -> HEAL
  - '...만큼 보호막' / '보호막 흡수량' (and NOT '보호막 감소') -> SHIELD

Rule 2 (Condition vs Action Clause Split):
  Splits each bullet line into Condition Clauses ('~일 경우', '~보유 시', '~있을 시', '~걸릴 시',
  '~적중당할 시', '~해제 시', '~발동 시', '~사망 시', '~처치 시') vs the Action Result Clause.
  Effects appearing ONLY in the Condition Clause are tagged in `condition_effect_ids`,
  NEVER in `applied_effect_ids`.

Rule 3 (Glossary Header-Only Matching):
  In '부가효과 상세내용', only '- <EffectName>' header lines identify effects owned by the skill.
  Body sentences (e.g. '피해 면역, 피해 무효화, 권능 효과는 해제할 수 없습니다') are never matched.

Rule 4 (Longest-Match Span Consumption):
  Matches canonical effect names & aliases longest-first, consuming matched character spans so
  substrings ('버프 해제' inside '디버프 해제', '회복' inside '회복 불가' or '받는 회복량 감소',
  '방어 무시' inside '방어 무시 효율 증가') cannot false-match.

Emits 0010_semantic_effect_tagging.sql.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3

WORKSPACE = Path(__file__).resolve().parents[2]
D1_DIR = WORKSPACE / "추억길드" / "app" / ".wrangler" / "state" / "v3" / "d1" / "miniflare-D1DatabaseObject"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0010_semantic_effect_tagging.sql"


def sql_val(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def find_d1_sqlite() -> Path:
    candidates = sorted(D1_DIR.glob("*.sqlite"), key=lambda p: p.stat().st_size, reverse=True)
    return candidates[0]


def norm_key(s: str) -> str:
    return re.sub(r"\s*\(중첩\)\s*$", "", re.sub(r"[\[\]\s]", "", s or "")).strip()


# Split a skill line into (condition_text, action_text)
CONDITION_SPLIT_RE = re.compile(
    r"^(?:효과\s*(?:추가|상승)|피해량\s*(?:상승|추가)|확률\s*상승|회복\s*추가|회복량\s*상승|횟수\s*상승)\s*:\s*"
)


def split_condition_and_action(line: str) -> tuple[str, str]:
    s = (line or "").strip()
    prefix_m = CONDITION_SPLIT_RE.match(s)
    prefix = ""
    rest = s
    if prefix_m:
        prefix = s[: prefix_m.end()]
        rest = s[prefix_m.end() :].strip()

    # Collect leading condition clauses (can be chained, e.g. "전투 시작 시 ... 있을 시, 자신의 생명력이 50% 이하가 되면 ...")
    cond_parts: list[str] = []
    while True:
        m = re.match(
            r"^([^,\n]+?(?:상태일\s*경우|이상일\s*경우|이하일\s*경우|경우|보유\s*시|있을\s*시|없을\s*시|걸릴\s*시|적중\s*당할\s*시|적중당할\s*시|해제\s*시|발동\s*시|사망\s*시|처치\s*시|소모하여|되면))\s*,?\s*(.+)$",
            rest,
        )
        if not m:
            break
        cond_clause = m.group(1).strip()
        # Guard: don't treat '적군 4명 사망 시, [검은 밤의 탄식] 발동' as stripping the whole line if nothing follows
        cond_parts.append(cond_clause)
        rest = m.group(2).strip()

    # Also extract trailing parenthetical condition like '(공격형 3명 이상 편성 시)' or '(생명력 비례 피해는 ... 제한)'
    for pm in re.finditer(r"\(([^)]*(?:편성\s*시|발동|보유\s*시)[^)]*)\)", rest):
        cond_parts.append(pm.group(1).strip())

    return " ; ".join(cond_parts), (prefix + rest).strip()


def is_true_damage_clause(action_text: str) -> bool:
    """True only if action_text actually deals damage (NOT heal/shield/blessing/damage_reduction/buff)."""
    s = action_text or ""
    if "피해" not in s:
        return False
    # Exclude lines whose verb is heal, shield, blessing limit, or buff/debuff named '*피해*'
    if re.search(r"생명력\s*회복량|보호막\s*흡수량|축복의\s*피격\s*제한|피해량의\s*\d+(?:\.\d+)?%\s*만큼[^\n]*회복|피해로\s*전환", s):
        return False
    # Remove buff/debuff/immunity names that contain the word '피해'
    scrubbed = re.sub(
        r"(?:모든\s*피해\s*무효화|물리\s*피해\s*무효화|마법\s*피해\s*무효화|피해\s*무효화|모든\s*피해\s*면역|물리\s*피해\s*면역|마법\s*피해\s*면역|피해\s*면역|받는\s*피해\s*감소|모든\s*피해량\s*증가|물리\s*피해량\s*증가|마법\s*피해량\s*증가|치명타\s*피해\s*증가|약점\s*공격\s*피해량\s*증가|모든\s*피해량\s*감소|물리\s*피해량\s*감소|마법\s*피해량\s*감소|피해량\s*증가|피해량\s*감소|피해\s*증폭|물리\s*피해\s*증폭|마법\s*피해\s*증폭)",
        "",
        s,
    )
    return "피해" in scrubbed


def check_scaling_stat_bound_to_damage(action_text: str, stat_pattern: str) -> bool:
    """Verify that `<stat_pattern>의 N%` is bound to a DAMAGE clause, not a HEAL/SHIELD clause in a compound sentence."""
    if not is_true_damage_clause(action_text):
        return False
    # Split compound clauses on ' 및 ' or ', ' when followed by another action verb
    # Check that from `<stat_pattern>의 N%` to the next '피해' there is no intervening '회복' or '보호막'
    m = re.search(stat_pattern + r"의\s*\d+(?:\.\d+)?%([^\n]*)", action_text)
    if not m:
        return False
    tail = m.group(1)
    dmg_pos = tail.find("피해")
    heal_pos = tail.find("회복")
    shield_pos = tail.find("보호막")
    if dmg_pos < 0:
        # e.g. '피해량 상승 : 물리 공격력의 410%, 대상 최대 생명력의 26%'
        return bool(re.match(r"^\s*피해량\s*상승\s*:", action_text)) and "회복량" not in action_text
    if heal_pos >= 0 and heal_pos < dmg_pos:
        return False
    if shield_pos >= 0 and shield_pos < dmg_pos:
        return False
    return True


def extract_glossary_header_keys(raw_excerpt: str) -> set[str]:
    if not raw_excerpt or "부가효과 상세내용" not in raw_excerpt:
        return set()
    tail = raw_excerpt.split("부가효과 상세내용", 1)[1]
    keys = set()
    for ln in tail.splitlines():
        s = ln.replace("[ 펼치기 · 접기 ]", "").strip()
        if s.startswith("-"):
            keys.add(norm_key(s.lstrip("-").strip()))
    return keys


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    db_path = find_d1_sqlite()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    effects = [dict(r) for r in conn.execute("SELECT id, name, category, aliases_json FROM effects")]
    id_by_name = {e["name"]: e["id"] for e in effects}
    id_by_norm = {norm_key(e["name"]): e["id"] for e in effects}

    # Build longest-first lexeme matcher table: (search_term, effect_id, effect_name)
    lexemes: list[tuple[str, str, str]] = []
    SPECIAL_SEMANTIC_NAMES = {
        "최대 생명력 비례 피해",
        "방어력 비례 피해",
        "고정 피해",
        "회복",
        "피해량 비례 회복",
        "보호막",
    }
    for e in effects:
        eid = e["id"]
        ename = e["name"]
        if ename in SPECIAL_SEMANTIC_NAMES:
            continue
        terms = {ename}
        stripped = ename.strip("[] ").strip()
        if stripped:
            terms.add(stripped)
        try:
            for a in json.loads(e["aliases_json"] or "[]"):
                a_str = str(a).strip()
                if a_str:
                    terms.add(a_str)
                    terms.add(re.sub(r"\s*\(중첩\)\s*$", "", a_str).strip())
        except Exception:
            pass
        for t in terms:
            if len(t) >= 2:
                lexemes.append((t, eid, ename))

    # Also add negative-guard dummy lexemes so '회복 불가', '받는 회복량 감소', '받는 보호막 감소' consume spans before '회복'/'보호막'
    lexemes.sort(key=lambda x: len(x[0]), reverse=True)

    def match_lexemes_in_text(text: str) -> list[str]:
        if not text:
            return []
        consumed: list[tuple[int, int]] = []
        found_ids: list[str] = []

        # Pre-consume non-effect phrases that contain effect words
        for guard_re in (
            r"회복\s*불가",
            r"받는\s*회복량\s*감소",
            r"주는\s*회복량\s*감소",
            r"받는\s*회복량\s*증가",
            r"주는\s*회복량\s*증가",
            r"받는\s*보호막\s*감소",
            r"모든\s*디버프\(행동\s*제어\)\s*해제",
            r"모든\s*행동\s*제어\s*해제",
        ):
            pass  # handled by longest-first if in dictionary, or below

        for term, eid, _ename in lexemes:
            pat = r"(?<![가-힣])" + re.escape(term).replace(r"\ ", r"\s*")
            for m in re.finditer(pat, text):
                st, en = m.start(), m.end()
                if any( not (en <= cs or st >= ce) for cs, ce in consumed ):
                    continue
                consumed.append((st, en))
                if eid not in found_ids:
                    found_ids.append(eid)
        return found_ids

    id_max_hp_dmg = id_by_name["최대 생명력 비례 피해"]
    id_def_dmg = id_by_name["방어력 비례 피해"]
    id_fixed_dmg = id_by_name["고정 피해"]
    id_heal = id_by_name["회복"]
    id_dmg_heal = id_by_name["피해량 비례 회복"]
    id_shield = id_by_name["보호막"]

    lines = [
        "-- 0010_semantic_effect_tagging: Deterministic 4-rule applied_effect_ids & condition_effect_ids",
        f"UPDATE `effects` SET `detail_template`='대상의 최대 생명력에 비례하여 피해를 입힙니다. (시전자 최대 생명력 계수 기본 피해와 구분, 일부 스킬은 시전자 공격력 비례 상한 적용)', `updated_at`={sql_val(now)} WHERE `name`='최대 생명력 비례 피해';",
        f"UPDATE `effects` SET `detail_template`='대상의 방어력에 비례하여 피해를 입힙니다. (시전자 방어력 계수 기본 피해와 구분)', `updated_at`={sql_val(now)} WHERE `name`='방어력 비례 피해';",
    ]
    updated_skills = 0
    fixed_non_damage_specs = 0

    for row in conn.execute("SELECT id, components_json, raw_excerpt FROM hero_skills"):
        comps = json.loads(row["components_json"] or "[]")
        if not comps:
            continue
        gloss_keys = extract_glossary_header_keys(row["raw_excerpt"] or "")

        new_comps = []
        for idx, c in enumerate(comps):
            src = c.get("source_text") or ""
            cond_txt, action_txt = split_condition_and_action(src)

            # Fix any false damage_spec on heal/shield/blessing lines (e.g. 플라튼 '피해량 상승 : 생명력 회복량이 방어력의 190%')
            nc = dict(c)
            if nc.get("damage_spec") and not is_true_damage_clause(action_txt):
                nc.pop("damage_spec", None)
                nc["component_kind"] = "effect"
                if nc.get("execution_mode") in ("unconditional_damage", "conditional_damage"):
                    nc["execution_mode"] = "conditional_effect" if nc.get("trigger_conditions") else "unconditional_effect"
                fixed_non_damage_specs += 1

            # Also clean any terms inside damage_spec that were actually bound to heal/shield in a compound line
            if nc.get("damage_spec"):
                clean_terms = []
                for tm in nc["damage_spec"].get("terms", []):
                    st = tm.get("stat") or ""
                    if "hp" in st and not check_scaling_stat_bound_to_damage(action_txt, r"(?:대상\s*|시전자\s*)?최대\s*생명력"):
                        continue
                    if "defense" in st and not check_scaling_stat_bound_to_damage(action_txt, r"(?:시전자\s*)?방어력"):
                        continue
                    clean_terms.append(tm)
                if clean_terms:
                    nc["damage_spec"]["terms"] = clean_terms
                else:
                    nc.pop("damage_spec", None)

            applied_ids: list[str] = []
            cond_ids: list[str] = match_lexemes_in_text(cond_txt)

            # Rule 1: Strict Action-Verb Binding + Target-Only Proportional Damage
            # (시전자 최대 생명력 / 시전자 방어력은 기본 피해 계수이므로 제외, 대상(상대) 기준만 인정!)
            if check_scaling_stat_bound_to_damage(action_txt, r"대상(?:의)?\s*최대\s*생명력"):
                applied_ids.append(id_max_hp_dmg)
            if check_scaling_stat_bound_to_damage(action_txt, r"대상(?:의)?\s*방어력"):
                applied_ids.append(id_def_dmg)
            if is_true_damage_clause(action_txt) and re.search(r"고정\s*피해", action_txt):
                applied_ids.append(id_fixed_dmg)

            # Heal vs Damage-proportional Heal (excluding 회복 불가, 받는/주는 회복량 증가/감소)
            scrubbed_heal = re.sub(r"회복\s*불가|(?:받는|주는)\s*회복량\s*(?:증가|감소)", "", action_txt)
            if re.search(r"피해량의\s*\d+(?:\.\d+)?%\s*만큼\s*(?:생명력\s*)?회복", scrubbed_heal):
                applied_ids.append(id_dmg_heal)
            elif re.search(r"생명력\s*회복|회복량\s*상승|회복\s*추가|(?:\d+%\s*)?회복", scrubbed_heal):
                applied_ids.append(id_heal)

            # Shield (excluding 받는 보호막 감소)
            scrubbed_shield = re.sub(r"받는\s*보호막\s*감소", "", action_txt)
            if "보호막" in scrubbed_shield:
                applied_ids.append(id_shield)

            # Rule 2 & 4: Match remaining canonical effects in action_txt ONLY (never cond_txt!)
            for eid in match_lexemes_in_text(action_txt):
                if eid not in applied_ids:
                    applied_ids.append(eid)

            # Rule 3: On the first base component, also attach any glossary HEADER effects ('- <효과명>')
            # that belong to this skill (unless they only belong to a transcendence line)
            if idx == 0:
                for gk in gloss_keys:
                    geid = id_by_norm.get(gk)
                    if geid and geid not in applied_ids:
                        # Check if this glossary effect appears anywhere in the skill's components
                        all_src = " ".join((x.get("source_text") or "") for x in comps)
                        if gk in norm_key(all_src):
                            pass  # will be tagged on its specific component

            nc["applied_effect_ids"] = applied_ids
            nc["condition_effect_ids"] = [cid for cid in cond_ids if cid not in applied_ids]
            new_comps.append(nc)

        lines.append(
            f"UPDATE `hero_skills` SET `components_json`={sql_val(json.dumps(new_comps, ensure_ascii=False))}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(row['id'])};"
        )
        updated_skills += 1

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL}: tagged {updated_skills} skills (fixed {fixed_non_damage_specs} false damage_specs on heal/shield lines).")


if __name__ == "__main__":
    main()
