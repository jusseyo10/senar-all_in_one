"""Parameterize hardcoded hero-specific numbers in `effects.detail_template`
into {{ }} placeholders (e.g. 감쇄 '8%' -> '{{percentage_1}}%'),
while preserving immutable semantic constants (e.g. 불사 '생명력이 1로 고정',
마비 '막기 확률이 0%로 고정', 위장 '1인 공격의 대상이 되지 않습니다').
Emits 0008_effects_parameterize_details.sql.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import urllib.request

WORKSPACE = Path(__file__).resolve().parents[2]
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0008_effects_parameterize_details.sql"


def sql_val(v):
    return "'" + str(v).replace("'", "''") + "'"


# Semantic constants that are part of the rule itself, NOT per-hero skill parameters
PROTECTED_PHRASES = [
    ("생명력이 1로 고정", "__CONST_HP_1__"),
    ("막기 확률이 0%로 고정", "__CONST_BLOCK_0__"),
    ("1인 공격의 대상", "__CONST_1_TARGET__"),
    ("1인 공격기", "__CONST_1_SKILL__"),
    ("1회 피해", "__CONST_1_HIT_RULE__"),
    ("진영 내 한명만", "__CONST_ONE_ONLY__"),
]


def parameterize_detail(text: str) -> str:
    if not text or not text.strip():
        return text
    s = text.strip()

    # Protect immutable rule constants
    for phrase, token in PROTECTED_PHRASES:
        s = s.replace(phrase, token)

    counters = {"percentage": 0, "duration_turns": 0, "seconds": 0, "hit_count": 0, "stack_count": 0, "value": 0}

    def next_ph(kind: str) -> str:
        counters[kind] += 1
        return f"{{{{{kind}_{counters[kind]}}}}}"

    # Skip already-templated tokens by splitting around {{...}}
    parts = re.split(r"(\{\{[^}]+\}\})", s)
    out_parts = []
    for part in parts:
        if part.startswith("{{") and part.endswith("}}"):
            # Track existing placeholder indices so we don't collide
            m = re.match(r"\{\{([a-z_]+)_(\d+)\}\}", part)
            if m and m.group(1) in counters:
                counters[m.group(1)] = max(counters[m.group(1)], int(m.group(2)))
            out_parts.append(part)
            continue

        p = part
        # 1. Percentages: e.g. 8%, 34%, 120% -> {{percentage_N}}%
        p = re.sub(r"(?<!\w)\d[\d,]*(?:\.\d+)?(?=%)", lambda _: next_ph("percentage"), p)
        # 2. Turns: e.g. 2턴 -> {{duration_turns_N}}턴
        p = re.sub(r"(?<!\w)\d+(?=\s*턴)", lambda _: next_ph("duration_turns"), p)
        # 3. Seconds: e.g. 14초 -> {{seconds_N}}초
        p = re.sub(r"(?<!\w)\d+(?=\s*초)", lambda _: next_ph("seconds"), p)
        # 4. Stacks: e.g. 2중첩, 8중첩, 3개 보유 -> {{stack_count_N}}
        p = re.sub(r"(?<!\w)\d+(?=\s*중첩)", lambda _: next_ph("stack_count"), p)
        # 5. Hit counts: e.g. 피격 4회 -> 피격 {{hit_count_N}}회
        p = re.sub(r"(?<=피격\s)\d+(?=회)", lambda _: next_ph("hit_count"), p)
        # 6. Flat numeric values (e.g. 2,435 고정 피해, 150마다)
        p = re.sub(r"(?<!\w)\d{1,3}(?:,\d{3})+(?=\s*고정|\s*피해|\s*회복)", lambda _: next_ph("value"), p)
        p = re.sub(r"(?<!\w)\d+(?=마다)", lambda _: next_ph("value"), p)
        out_parts.append(p)

    result = "".join(out_parts)
    for phrase, token in PROTECTED_PHRASES:
        result = result.replace(token, phrase)
    return result


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with urllib.request.urlopen("http://127.0.0.1:5180/api/effects", timeout=10) as r:
        data = json.loads(r.read().decode("utf-8"))

    lines = ["-- 0008_effects_parameterize_details: Replace hardcoded hero numbers in effects.detail_template with {{ }} placeholders"]
    changed = 0
    samples = []

    for e in data["effects"]:
        orig = (e["detail_template"] or "").strip()
        if not orig:
            continue
        new_t = parameterize_detail(orig)
        if new_t != orig:
            lines.append(
                f"UPDATE `effects` SET `detail_template`={sql_val(new_t)}, `updated_at`={sql_val(now)} WHERE `id`={sql_val(e['id'])};"
            )
            changed += 1
            if len(samples) < 12 or e["name"] in ("감쇄", "홍염", "극독", "방어 무시", "효과 저항 감소"):
                samples.append((e["name"], orig, new_t))

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL}: parameterized {changed} effect detail templates.")
    for name, o, n in samples[:15]:
        print(f"  [{name}] {o}  ==>  {n}")


if __name__ == "__main__":
    main()
