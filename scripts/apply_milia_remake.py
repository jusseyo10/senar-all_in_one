"""Apply verified 2026-11-26 in-game Milia remake (skills + 신체 강화 base stats)
and register new canonical effect '받는 보호막량 증가'.
Emits 0011_milia_remake_20261126.sql.
"""

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import sqlite3
import sys

SCRIPT_DIR = Path(__file__).resolve().parent
WORKSPACE = SCRIPT_DIR.parents[1]
D1_DIR = WORKSPACE / "추억길드" / "app" / ".wrangler" / "state" / "v3" / "d1" / "miniflare-D1DatabaseObject"
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0011_milia_remake_20261126.sql"

sys.path.insert(0, str(SCRIPT_DIR))
from namu_skill_parser import parse_skill_block  # noqa: E402
from enrich_skill_conditions_and_damage import (  # noqa: E402
    classify_execution_mode,
    extract_damage_spec,
    extract_trigger_conditions,
)


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    db_path = sorted(D1_DIR.glob("*.sqlite"), key=lambda p: p.stat().st_size, reverse=True)[0]
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row

    # Preserve existing Milia skill icons
    icon_by_slot = {
        r["slot"]: r["icon_path"]
        for r in conn.execute("SELECT slot, icon_path FROM hero_skills WHERE form_id = '101206-6'")
        if r["icon_path"]
    }

    shield_up_id = "eff_new_" + hashlib.sha1("받는 보호막량 증가".encode("utf-8")).hexdigest()[:12]

    lines = [
        "-- 0011_milia_remake_20261126: Verified in-game Milia 11/26 remake + 받는 보호막량 증가 effect",
        "INSERT OR IGNORE INTO `effects` "
        "(`id`,`name`,`category`,`category_order`,`effect_order`,`detail_template`,`application_templates_json`,`aliases_json`,`is_missing_core`,`status`,`notes`,`updated_at`) VALUES "
        f"({sql_val(shield_up_id)},'받는 보호막량 증가','능력치 증가',2,915,'받는 보호막량이 {{{{percentage_1}}}}% 증가합니다.','[\"받는 보호막량 증가 [상시]\", \"받는 보호막량 증가 [{{{{duration_turns_1}}}}턴 지속]\"]','[]',0,'in_review','밀리아 11/26 리메이크 인게임 확인 신규 효과',{sql_val(now)});",
    ]

    # Milia Lv.30 +5 verified stats (with 신체 강화 - 수정룡 baked into base stats)
    milia_stats = {
        "level": 30,
        "enhancement": 5,
        "physical_attack": 0,
        "magic_attack": 1500,
        "defense": 1580,
        "hp": 7255,
        "speed": 29,
        "crit_rate": 5,
        "crit_damage": 150,
        "weak_attack_rate": 0,
        "block_rate": 0,
        "damage_reduction": 0,
        "effect_hit": 0,
        "effect_resist": 0,
        "damage_amplification": 0,
        "penetration": 0,
        "resilience": 0,
        "regeneration": 0,
        "growth_formula": {
            "magic_attack": {"lv1_p0": 239, "per_level": 29, "per_enh": 84},
            "defense": {"lv1_p0": 237, "per_level": 32, "per_enh": 83},
            "hp": {"lv1_p0": 1160, "per_level": 140, "per_enh": 407},
        },
    }

    lines.append(
        f"UPDATE `heroes` SET `review_status`='11/26 리메이크 인게임 검증 완료', "
        f"`notes`='신체 강화 - 수정룡 기본 스탯 공식 검증 완료 (방 237+32*(Lv-1)+83*강화, 생 1160+140*(Lv-1)+407*강화) · 11/26 리메이크 스킬 반영 완료', "
        f"`updated_at`={sql_val(now)} WHERE `id`='101206';"
    )
    lines.append(
        f"UPDATE `hero_forms` SET `base_stats_json`={sql_val(json.dumps(milia_stats, ensure_ascii=False))}, "
        f"`review_status`='11/26 리메이크 인게임 검증 완료', `updated_at`={sql_val(now)} WHERE `id`='101206-6';"
    )

    # Exact transcribed in-game skill blocks (upgraded baseline + transcendence tiers)
    skill_specs = [
        (
            1,
            "basic",
            "기본 공격",
            """기본 공격
적군 2명
- 마법 공격력의 30%, 방어력의 35%만큼 1회 피해
- 수정 결정 [35% 확률] [피격 6회] (마법형 3명 이상 편성 시)
스킬 강화 효과
- 확률 상승 : 수정 결정 확률 35%
6초월 효과
- 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
부가효과 상세내용
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.""",
        ),
        (
            2,
            "skill1",
            "액티브",
            """수정룡의 거울
[쿨타임] : 100
모든 적군
- 마법 공격력의 30%, 방어력의 32%만큼 2회 피해
- 수정 결정 [65% 확률] [피격 6회] (마법형 3명 이상 편성 시)
- 수정 공명 [100% 확률] [피격 4회 감소]
스킬 강화 효과
- 확률 상승 : 수정 결정 확률 65%
2초월 효과
- 효과 상승 : 수정 공명이 감소시키는 피격 횟수 5회로 증가
6초월 효과
- 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
부가효과 상세내용
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.
- 수정 공명
대상에게 적용된 수정 결정의 피격 횟수를 지정된 횟수만큼 감소시킵니다.""",
        ),
        (
            3,
            "skill2",
            "액티브",
            """수정의 숨결
[쿨타임] : 104
모든 적군
- 마법 공격력의 30%, 방어력의 32%만큼 3회 피해
- 빗나감 확률 증가 [100% 확률] [3턴 지속]
- 각 공격마다 수정 결정 [45% 확률] [피격 4회] (마법형 3명 이상 편성 시)
스킬 강화 효과
- 효과 상승 : 빗나감 확률 증가 48%
- 확률 상승 : 수정 결정 확률 45%
2초월 효과
[자신]
- 효과 추가 : 도발 [2턴 지속]
부가효과 상세내용
- 빗나감 확률 증가
공격이 빗나갈 확률이 48% 증가합니다.
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.
- 도발
적을 도발해 대부분 적대적 공격에 대한 타겟이 됩니다. 진영 내 한명만 도발 혹은 집중 공격을 보유할 수 있습니다.""",
        ),
        (
            4,
            "passive",
            "패시브",
            """광채의 수정비늘
자신
- 신체 강화 - 수정룡 [상시]
- 사망 시 생명력 100%로 부활 (전투당 1회 발동)
- 행동 제어 면역 [3턴 지속] (마법형 3명 이상 편성 시)
- 생명력 고정 [2턴 지속] (마법형 3명 이상 편성 시)
- 반격 [38% 확률] [상시]
모든 아군
- 받는 보호막량 증가 [상시]
모든 마법형 아군
- 자신의 모든 공격 1회 발동 시 시전자 방어력의 45%만큼 보호막 [2턴 지속] (마법형 3명 이상 편성 시)
모든 적군
- 마법 취약 [상시]
반격 발동 시 적군 2명
- 마법 공격력의 30%, 방어력의 35%만큼 1회 피해
- 수정 결정 [35% 확률] [피격 6회] (마법형 3명 이상 편성 시)
스킬 강화 효과
- 효과 상승 : 부활 시 생명력 100%
- 효과 상승 : 마법 취약 20%
- 확률 상승 : 수정 결정 확률 35%
6초월 효과
- 효과 상승 : 수정 결정의 피격 횟수 5회로 감소
부가효과 상세내용
- 신체 강화 - 수정룡
밀리아의 기본 방어력과 생명력이 상승합니다.
- 부활
사망한 대상이 부활합니다.
- 행동 제어 면역
행동 제어에 대해 면역 상태가 됩니다.
- 생명력 고정
생명력이 현재 수치에서 고정됩니다. 피해와 회복 효과를 받지 않습니다.
- 반격
적의 공격에 피격 시 일정 확률로 반격합니다.
- 받는 보호막량 증가
받는 보호막량이 22% 증가합니다.
- 보호막
보호막 수치만큼 피해를 흡수합니다.
- 마법 취약
받는 마법 피해가 20% 증가합니다.
- 수정 결정
지정된 횟수만큼 피격 시 수정 결정이 터지며 2,435 고정 피해와 100% 확률로 쿨타임 증가 14초를 부여합니다.""",
        ),
    ]

    lines.append("DELETE FROM `hero_skills` WHERE `form_id` = '101206-6';")
    for sort_order, slot, kind, raw_text in skill_specs:
        parsed = parse_skill_block(raw_text, sort_order=sort_order)
        for c in parsed["components"]:
            src = c.get("source_text") or ""
            conds = extract_trigger_conditions(src)
            dmg = extract_damage_spec(src)
            c["execution_mode"] = classify_execution_mode(src, conds, dmg)
            c["trigger_conditions"] = conds
            if dmg:
                c["damage_spec"] = dmg
        sid = f"101206-6-{slot}"
        lines.append(
            "INSERT INTO `hero_skills` "
            "(`id`,`form_id`,`hero_id`,`sort_order`,`slot`,`kind`,`name`,`cooldown_seconds`,`awakening_gauge_cost`,`icon_path`,`components_json`,`raw_excerpt`,`review_status`,`updated_at`) VALUES "
            f"({sql_val(sid)},'101206-6','101206',{sort_order},{sql_val(slot)},{sql_val(kind)},{sql_val(parsed['name'])},{sql_val(parsed['cooldown_seconds'])},NULL,{sql_val(icon_by_slot.get(slot))},{sql_val(json.dumps(parsed['components'], ensure_ascii=False))},{sql_val(parsed['clean_excerpt'])},'11/26 리메이크 인게임 검증 완료',{sql_val(now)});"
        )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_SQL} cleanly!")


if __name__ == "__main__":
    main()
