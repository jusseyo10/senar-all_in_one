"""Step 2: Enrich every skill component across all heroes in D1 with simulator-ready:
- execution_mode: unconditional_damage | conditional_damage | conditional_modifier | conditional_effect | unconditional_effect
- trigger_conditions: typed condition objects (target_has_status, target_mark_stacks_gte, ally_role_composition, on_kill, on_revive, etc.)
- damage_spec: multi-factor damage terms, hit count, caps, attack traits (pierce, ignore_def, fixed), and HP-ratio scaling modifiers.
Also restores '공포' immutable constant '0%로 고정'.
Emits 0009_skill_conditions_damage_spec.sql.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import sqlite3

WORKSPACE = Path(__file__).resolve().parents[2]
D1_DIR = WORKSPACE / "추억길드" / "app" / ".wrangler" / "state" / "v3" / "d1" / "miniflare-D1DatabaseObject"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0009_skill_conditions_damage_spec.sql"


def sql_val(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def find_d1_sqlite() -> Path:
    candidates = sorted(D1_DIR.glob("*.sqlite"), key=lambda p: p.stat().st_size, reverse=True)
    if not candidates:
        raise FileNotFoundError(f"No D1 sqlite file found under {D1_DIR}")
    return candidates[0]


def extract_trigger_conditions(text: str) -> list[dict]:
    conds: list[dict] = []
    s = text or ""

    # 1. Target mark/stack threshold: e.g. 대상이 [표식: 에네르게이아의 포화] 2중첩 이상일 경우
    for m in re.finditer(r"대상이\s*\[([^\]]+)\]\s*(\d+)\s*중첩\s*이상일\s*경우", s):
        mark = m.group(1).strip()
        n = int(m.group(2))
        conds.append({
            "type": "target_mark_stacks_gte",
            "mark": mark,
            "min_stacks": n,
            "label": f"[{mark}] {n}중첩+",
        })

    # 2. Target status condition: e.g. 대상이 [화상] 상태일 경우 / 대상이 [물리 취약] 보유 시
    for m in re.finditer(r"대상이\s*\[([^\]]+)\]\s*(?:상태일\s*경우|보유\s*시)", s):
        st = m.group(1).strip()
        conds.append({
            "type": "target_has_status",
            "status": st,
            "label": f"대상 [{st}] 보유 시",
        })

    # 3. Caster stack scaling per N stacks: e.g. [귀면] 3중첩당
    for m in re.finditer(r"\[([^\]]+)\]\s*(\d+)\s*중첩당", s):
        st = m.group(1).strip()
        n = int(m.group(2))
        conds.append({
            "type": "caster_stacks_per",
            "mark": st,
            "per_stacks": n,
            "label": f"[{st}] {n}중첩당",
        })

    # 4. Ally role composition (each): e.g. 아군에 방어형, 지원형 영웅이 각각 1명 이상 있을 시
    m_each = re.search(r"아군에\s*([가-힣,\s]+?)\s*영웅이\s*각각\s*(\d+)명\s*이상", s)
    if m_each:
        roles = [r.strip() for r in re.split(r"[,·\s]+", m_each.group(1)) if r.strip()]
        n = int(m_each.group(2))
        conds.append({
            "type": "ally_role_each_gte",
            "roles": roles,
            "min_each": n,
            "label": f"편성: {'·'.join(roles)} 각 {n}명+",
        })

    # 5. Ally role composition (single role count): e.g. 공격형 3명 이상 편성 시 / 마법형 영웅이 3명 이상
    m_role = re.search(r"(공격형|마법형|방어형|지원형|만능형)(?:\s*영웅이?)?\s*(\d+)명\s*이상", s)
    if m_role:
        role = m_role.group(1)
        n = int(m_role.group(2))
        conds.append({
            "type": "ally_role_count_gte",
            "role": role,
            "min_count": n,
            "label": f"편성: {role} {n}명+",
        })

    # 6. [마력 결속 - N명]
    m_bond = re.search(r"\[마력 결속\s*-\s*(\d+)명\]", s)
    if m_bond:
        n = int(m_bond.group(1))
        conds.append({
            "type": "ally_same_role_gte",
            "min_count": n,
            "label": f"마력 결속 {n}명",
        })

    # 7. Event triggers: 처치 시, 부활 시, 사망 시, 아군 스킬 N회 발동 시, 적군 N명 사망 시
    if re.search(r"적군\s*처치\s*시|처치\s*시", s):
        conds.append({"type": "on_kill", "label": "적 처치 시"})
    if re.search(r"부활\s*(?:발동\s*)?시", s):
        conds.append({"type": "on_revive", "label": "부활 시"})
    if re.search(r"적군\s*(\d+)명\s*사망\s*시", s):
        n = int(re.search(r"적군\s*(\d+)명\s*사망\s*시", s).group(1))
        conds.append({"type": "on_enemy_death_count", "count": n, "label": f"적 {n}명 사망 시"})
    elif re.search(r"아군,\s*적군\s*사망\s*시", s):
        conds.append({"type": "on_any_death", "label": "아군/적군 사망 시"})
    elif re.search(r"사망\s*시", s):
        conds.append({"type": "on_self_death", "label": "자신 사망 시"})

    m_skill_cnt = re.search(r"아군이\s*스킬\s*(\d+)회\s*발동\s*시", s)
    if m_skill_cnt:
        n = int(m_skill_cnt.group(1))
        conds.append({"type": "on_ally_skill_count", "count": n, "label": f"아군 스킬 {n}회 발동 시"})

    m_atk_cnt = re.search(r"자신의\s*모든\s*공격\s*(\d+)회\s*발동\s*시", s)
    if m_atk_cnt:
        n = int(m_atk_cnt.group(1))
        conds.append({"type": "on_self_attack_count", "count": n, "label": f"자신 공격 {n}회 발동 시"})

    if re.search(r"권능\s*발동\s*시", s):
        conds.append({"type": "on_guts_trigger", "label": "권능 발동 시"})
    if re.search(r"행동\s*제어에\s*걸릴\s*시", s):
        conds.append({"type": "on_self_cc", "label": "행동 제어 피격 시"})
    if re.search(r"적의\s*공격에\s*적중당할\s*시", s):
        conds.append({"type": "on_self_hit", "label": "피격 시"})

    # 8. Target HP threshold (처형 등): 생명력 24% 이하
    m_hp = re.search(r"생명력\s*(\d+)%\s*이하", s)
    if m_hp:
        pct = int(m_hp.group(1))
        conds.append({"type": "target_hp_lte", "percent": pct, "label": f"대상 HP {pct}% 이하"})

    return conds


def extract_damage_spec(text: str) -> dict | None:
    s = text or ""
    if "피해" not in s:
        return None
    if re.match(r"^(?:모든 피해 무효화|물리 피해 무효화|마법 피해 무효화|피해 면역|받는 피해|피해량\s*증가|피해량\s*감소|피해량의\s*\d+%)", s):
        return None
    # Special case: '방어 무시 피해로 전환' is a modifier, not standalone damage terms
    if "피해로 전환" in s:
        return None

    traits: list[str] = []
    if "관통" in s:
        traits.append("관통")
    m_ig = re.search(r"방어 무시\s*(\d+)%", s)
    if m_ig:
        traits.append(f"방어 무시 {m_ig.group(1)}%")
    elif "방어 무시" in s:
        traits.append("방어 무시")
    if "고정 피해" in s:
        traits.append("고정 피해")
    is_additional = "추가 피해" in s or "추가 관통 피해" in s or "방어 무시 추가 피해" in s or "추가 고정 피해" in s

    hit_m = re.search(r"(\d+)\s*회\s*(?:관통\s*|방어 무시\s*|추가\s*|고정\s*)*피해", s)
    hits = int(hit_m.group(1)) if hit_m else 1

    # Cap on HP-ratio damage
    cap_m = re.search(r"생명력 비례 피해는\s*시전자 공격력의\s*(\d+(?:\.\d+)?)%\s*제한", s)
    cap_pct = float(cap_m.group(1)) if cap_m else None

    # Dynamic scaling modifiers (e.g. 대상의 현재 생명력에 비례해 최대 50%만큼 피해량 증가)
    scaling_mods: list[dict] = []
    m_cur_hp = re.search(r"대상의\s*현재\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가", s)
    if m_cur_hp:
        val = float(m_cur_hp.group(1))
        scaling_mods.append({
            "type": "target_current_hp_ratio",
            "max_bonus_percent": int(val) if val.is_integer() else val,
            "label": f"대상 현재 HP 비례 최대 +{int(val) if val.is_integer() else val}%",
        })
    m_lost_hp = re.search(r"대상의\s*잃은\s*생명력에\s*비례해\s*최대\s*(\d+(?:\.\d+)?)%만큼\s*피해량\s*증가", s)
    if m_lost_hp:
        val = float(m_lost_hp.group(1))
        scaling_mods.append({
            "type": "target_lost_hp_ratio",
            "max_bonus_percent": int(val) if val.is_integer() else val,
            "label": f"대상 잃은 HP 비례 최대 +{int(val) if val.is_integer() else val}%",
        })

    # Extract primary damage terms (ignoring parenthetical cap/modifier text)
    body_no_paren = re.sub(r"\([^)]*\)", "", s)
    terms: list[dict] = []
    stat_map = {
        "물리 공격력": "physical_attack",
        "마법 공격력": "magic_attack",
        "시전자 공격력": "caster_attack",
        "공격력": "attack",
        "방어력": "defense",
        "시전자 방어력": "caster_defense",
        "대상 최대 생명력": "target_max_hp",
        "시전자 최대 생명력": "caster_max_hp",
        "최대 생명력": "max_hp",
    }
    for sm in re.finditer(
        r"(물리 공격력|마법 공격력|시전자 공격력|공격력|방어력|시전자 방어력|대상 최대 생명력|시전자 최대 생명력|최대 생명력)의\s*(\d+(?:\.\d+)?)%",
        body_no_paren,
    ):
        label = sm.group(1)
        val = float(sm.group(2))
        st_code = stat_map.get(label, "attack")
        term = {
            "stat": st_code,
            "label": label,
            "percent": int(val) if val.is_integer() else val,
        }
        if cap_pct is not None and "hp" in st_code:
            term["cap_attack_percent"] = int(cap_pct) if cap_pct.is_integer() else cap_pct
        terms.append(term)

    flat_m = re.search(r"([\d,]+)\s*(?:만큼\s*)?(?:\d+회\s*)?(?:관통\s*)?고정 피해", body_no_paren)
    if flat_m:
        terms.append({
            "stat": "fixed",
            "label": "고정 피해",
            "flat": int(flat_m.group(1).replace(",", "")),
        })

    if not terms and not scaling_mods:
        return None

    return {
        "terms": terms,
        "hits": hits,
        "traits": traits,
        "scaling_modifiers": scaling_mods,
        "is_additional": is_additional,
    }


def classify_execution_mode(text: str, conds: list[dict], dmg_spec: dict | None) -> str:
    s = text or ""
    if "피해로 전환" in s or re.search(r"피해량\s*증가|방어 무시\s*\d+%", s) and not (dmg_spec and dmg_spec["terms"]):
        return "conditional_modifier"
    if dmg_spec and dmg_spec["terms"]:
        if conds or dmg_spec["is_additional"]:
            return "conditional_damage"
        return "unconditional_damage"
    if conds:
        return "conditional_effect"
    return "unconditional_effect"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    db_path = find_d1_sqlite()
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    lines = [
        "-- 0009_skill_conditions_damage_spec: Add execution_mode, trigger_conditions, damage_spec to all hero skills",
        f"UPDATE `effects` SET `detail_template`='지속 시간 동안 행동할 수 없으며, 효과 저항이 0%로 고정됩니다.', `updated_at`={sql_val(now)} WHERE `name`='공포';",
    ]

    skills_updated = 0
    mode_counts = {}

    for row in conn.execute("SELECT id, components_json FROM hero_skills"):
        try:
            comps = json.loads(row["components_json"] or "[]")
        except Exception:
            continue
        if not comps:
            continue

        new_comps = []
        for c in comps:
            src = c.get("source_text") or ""
            conds = extract_trigger_conditions(src)
            dmg_spec = extract_damage_spec(src)
            mode = classify_execution_mode(src, conds, dmg_spec)
            mode_counts[mode] = mode_counts.get(mode, 0) + 1

            nc = dict(c)
            nc["execution_mode"] = mode
            nc["trigger_conditions"] = conds
            if dmg_spec:
                nc["damage_spec"] = dmg_spec
            else:
                nc.pop("damage_spec", None)
            new_comps.append(nc)

        lines.append(
            f"UPDATE `hero_skills` SET `components_json`={sql_val(json.dumps(new_comps, ensure_ascii=False))}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(row['id'])};"
        )
        skills_updated += 1

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL}: updated {skills_updated} skills.")
    print("Execution mode breakdown:", json.dumps(mode_counts, ensure_ascii=False))


if __name__ == "__main__":
    main()
