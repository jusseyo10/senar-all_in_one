"""Step 3 of Effect Dictionary Completion:
Normalize and deduplicate 812 raw application pattern candidates into crisp, reusable
canonical application patterns per effect, leaving effects.status='in_review' for final
human sign-off in Step 4. Emits 0007_effects_step3.sql.
"""

from collections import defaultdict
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import urllib.request

WORKSPACE = Path(__file__).resolve().parents[2]
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0007_effects_step3.sql"


def sql_val(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"


def clean_app_pattern(raw: str) -> str:
    s = (raw or "").strip()
    # Strip upgrade/transcendence boilerplate prefixes
    s = re.sub(r"^(?:효과 추가|효과 상승|확률 상승|지속 턴 증가|턴 수 증가)\s*:\s*", "", s)
    s = re.sub(r"^각 공격마다\s+", "", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s


def default_pattern_for(name: str, category: str) -> str:
    if category in ("행동 제어", "지속 피해"):
        return f"{name} [{{{{probability_percent_1}}}}% 확률] [{{{{duration_turns_1}}}}턴 지속]"
    if category in ("능력치 증가", "능력치 감소"):
        return f"{name} [{{{{duration_turns_1}}}}턴 지속]"
    if category == "스탯 비례 버프":
        return f"{name} [상시]"
    if category == "생존":
        return f"{name} [{{{{duration_turns_1}}}}턴 지속]"
    if category == "피해량 종류":
        return f"{name} {{{{percentage_1}}}}%"
    if category == "영웅 고유 효과":
        return f"{name} [상시]"
    return f"{name}"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with urllib.request.urlopen("http://127.0.0.1:5180/api/effects", timeout=10) as r:
        data = json.loads(r.read().decode("utf-8"))

    effs = data["effects"]
    cands = data["candidates"]

    apps_by_eff = defaultdict(list)
    for c in cands:
        if c["kind"] == "application" and c["effect_id"]:
            apps_by_eff[c["effect_id"]].append(c)

    lines = ["-- 0007_effects_step3: Normalize 812 application pattern candidates into clean canonical templates"]
    approved_cands = 0
    merged_cands = 0
    effects_populated = 0

    for e in effs:
        eid = e["id"]
        ename = e["name"]
        ecat = e["category"]
        ecands = sorted(apps_by_eff.get(eid, []), key=lambda x: (-int(x["observation_count"] or 0), len(x["template_text"] or "")))

        chosen_patterns: list[str] = []
        seen_norm: set[str] = set()

        # Pass 1: Prefer concise, clean single-effect patterns (<= 68 chars)
        for c in ecands:
            raw_t = (c["edited_template"] or c["template_text"] or "").strip()
            cleaned = clean_app_pattern(raw_t)
            norm_key = re.sub(r"\s+", "", cleaned)
            is_clean_short = len(cleaned) <= 68 and "시," not in cleaned and "경우" not in cleaned
            if is_clean_short and norm_key and norm_key not in seen_norm and len(chosen_patterns) < 3:
                seen_norm.add(norm_key)
                chosen_patterns.append(cleaned)
                lines.append(
                    f"UPDATE `effect_candidates` SET `edited_template`={sql_val(cleaned)}, `decision`='approved', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
                )
                approved_cands += 1
            else:
                lines.append(
                    f"UPDATE `effect_candidates` SET `decision`='merged', `updated_at`={sql_val(now)} WHERE `id`={sql_val(c['id'])};"
                )
                merged_cands += 1

        # Fallback: If all observed candidates were long composite lines or 0 observed, use clean default pattern
        if not chosen_patterns:
            chosen_patterns.append(default_pattern_for(ename, ecat))

        lines.append(
            f"UPDATE `effects` SET `application_templates_json`={sql_val(json.dumps(chosen_patterns, ensure_ascii=False))}, "
            f"`status`=CASE WHEN `status`='approved' THEN 'approved' ELSE 'in_review' END, "
            f"`updated_at`={sql_val(now)} WHERE `id`={sql_val(eid)};"
        )
        effects_populated += 1

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Step 3 SQL written: {OUT_SQL}")
    print(f"  Effects populated with clean application templates: {effects_populated}")
    print(f"  Candidates approved as representative: {approved_cands} | Redundant/composite merged: {merged_cands}")


if __name__ == "__main__":
    main()
