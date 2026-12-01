"""Step 2 of Effect Dictionary Completion:
Fill clean, standard Korean in-game detail definitions for every remaining effect
with an empty detail_template. Emits 0006_effects_step2.sql.
"""

from datetime import datetime, timezone
import json
from pathlib import Path
import urllib.request

WORKSPACE = Path(__file__).resolve().parents[2]
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0006_effects_step2.sql"

STANDARD_DETAILS = {
    "방어력 비례 피해": "시전자의 방어력에 비례하여 피해를 입힙니다.",
    "최대 생명력 비례 피해": "대상(또는 시전자)의 최대 생명력에 비례하여 피해를 입힙니다. (일부 스킬은 시전자 공격력 비례 상한 적용)",
    "고정 피해": "대상의 방어력 및 피해 감소 효과를 무시하고 고정된 수치만큼 피해를 입힙니다.",
    "모든 피해량 증가": "대상이 가하는 모든 피해량이 {{percentage_1}}% 증가합니다.",
    "약점공격 확률 증가": "약점 공격 확률이 {{percentage_1}}% 증가합니다.",
    "1인 공격기 감쇄": "단일(1인) 공격기로 받는 피해량이 {{percentage_1}}% 감소합니다.",
    "주는 회복량 증가": "대상이 부여하는 생명력 회복량이 {{percentage_1}}% 증가합니다.",
    "감전 적용 확률 증가": "감전 효과의 적용 확률이 {{percentage_1}}% 증가합니다.",
    "모든 피해량 감소": "대상이 가하는 모든 피해량이 {{percentage_1}}% 감소합니다.",
    "효과 적중 감소": "효과 적중이 {{percentage_1}}% 감소합니다.",
    "물리 피해량 감소": "대상이 가하는 물리 피해량이 {{percentage_1}}% 감소합니다.",
    "마법 피해량 감소": "대상이 가하는 마법 피해량이 {{percentage_1}}% 감소합니다.",
    "주는 회복량 감소": "대상이 부여하는 생명력 회복량이 {{percentage_1}}% 감소합니다.",
    "디버프 면역": "지속시간 동안 모든 디버프 효과에 면역 상태가 됩니다.",
    "피해 면역": "지속시간 동안 받는 모든 피해(관통 피해 제외)에 면역 상태가 됩니다.",
    "피해 무효화": "지정된 피격 횟수만큼 받는 피해를 무효화합니다.",
    "회복": "지정된 계수 또는 최대 생명력 비율만큼 대상의 생명력을 회복시킵니다.",
    "피해량 비례 회복": "입힌 피해량의 {{percentage_1}}%만큼 생명력을 회복합니다.",
    "폭발": "대상에게 적용 중인 지정 지속 피해(화상·중독·출혈 등)를 즉시 폭발시켜 남은 턴에 비례한 피해를 입히고 해제합니다.",
    "스킬 변환": "특정 조건 만족 시 영웅의 스킬이 강화된 변형 스킬로 교체됩니다.",
    "각성 게이지 증가": "대상의 각성 게이지를 지정된 수치만큼 증가시킵니다.",
    "쿨타임 증가": "대상의 스킬 쿨타임을 지정된 시간(초)만큼 증가시킵니다.",
    "각성 게이지 감소": "대상의 각성 게이지를 지정된 수치만큼 감소시킵니다.",
}


def sql_val(v):
    return "'" + str(v).replace("'", "''") + "'"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with urllib.request.urlopen("http://127.0.0.1:5180/api/effects", timeout=10) as r:
        data = json.loads(r.read().decode("utf-8"))

    lines = ["-- 0006_effects_step2: Fill standard detail definitions for all remaining missing core effects"]
    filled = 0
    still_missing = []

    for e in data["effects"]:
        if (e["detail_template"] or "").strip():
            continue
        desc = STANDARD_DETAILS.get(e["name"])
        if desc:
            lines.append(
                f"UPDATE `effects` SET `detail_template`={sql_val(desc)}, `is_missing_core`=0, "
                f"`status`=CASE WHEN `status`='pending' THEN 'in_review' ELSE `status` END, "
                f"`updated_at`={sql_val(now)} WHERE `id`={sql_val(e['id'])};"
            )
            filled += 1
        else:
            still_missing.append(e["name"])

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Step 2 SQL written: {OUT_SQL} (filled={filled}, still_missing={still_missing})")


if __name__ == "__main__":
    main()
