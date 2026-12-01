"""Parse NamuWiki Equipment (sets, +15 base stats, 6-star accessories) and Pets (6-star +5 stats & cheer buffs).
Emits 0012_gear_and_pets.sql (including CREATE TABLE IF NOT EXISTS for gear_sets, accessories, pets).
"""

from datetime import datetime, timezone
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.request import Request, urlopen

WORKSPACE = Path(__file__).resolve().parents[2]
OUT_SQL = WORKSPACE / "추억길드" / "app" / "drizzle" / "0012_gear_and_pets.sql"
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}


def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


class HeadingTableParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = 0
        self.in_h = False
        self.h_buf = []
        self.heading = ""
        self.t_depth = 0
        self.tables = []
        self.rows = []
        self.cells = []
        self.txt = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
            return
        if self.skip:
            return
        if tag in ("h2", "h3", "h4", "h5"):
            self.in_h = True
            self.h_buf = []
        elif tag == "table":
            self.t_depth += 1
            if self.t_depth == 1:
                self.rows = []
        elif tag == "tr" and self.t_depth == 1:
            self.cells = []
        elif tag in ("td", "th") and self.t_depth == 1:
            self.txt = []
        elif tag in ("br", "p", "div", "li") and self.t_depth >= 1:
            self.txt.append("\n")

    def handle_data(self, data):
        if self.skip:
            return
        if self.in_h:
            self.h_buf.append(data)
        if self.t_depth >= 1:
            self.txt.append(data)

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.skip > 0:
            self.skip -= 1
            return
        if self.skip:
            return
        if tag in ("h2", "h3", "h4", "h5") and self.in_h:
            self.in_h = False
            h = re.sub(r"\s*\[편집\]\s*$", "", re.sub(r"\s+", " ", "".join(self.h_buf))).strip()
            if h:
                self.heading = h
        elif tag in ("td", "th") and self.t_depth == 1:
            lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in "".join(self.txt).splitlines()]
            c = "\n".join(ln for ln in lines if ln)
            if c:
                self.cells.append(c)
        elif tag == "tr" and self.t_depth == 1:
            if self.cells:
                self.rows.append(self.cells)
        elif tag == "table":
            if self.t_depth == 1 and self.rows:
                self.tables.append((self.heading, self.rows))
            self.t_depth = max(0, self.t_depth - 1)


def parse_stat_bonuses(text: str) -> tuple[dict[str, float], list[str]]:
    """Parse Korean stat bonus lines into structured numeric dict + special non-stat notes."""
    stats: dict[str, float] = {}
    specials: list[str] = []

    patterns = [
        (r"모든 공격력(?:\(%\))?\s*(?:이|가)?\s*(\d+(?:\.\d+)?)%", "attack_pct"),
        (r"물리 공격력(?:\(%\))?\s*(?:이|가)?\s*(\d+(?:\.\d+)?)%", "physical_attack_pct"),
        (r"마법 공격력(?:\(%\))?\s*(?:이|가)?\s*(\d+(?:\.\d+)?)%", "magic_attack_pct"),
        (r"방어력(?:\(%\))?\s*(?:이|가)?\s*(\d+(?:\.\d+)?)%", "defense_pct"),
        (r"(?:최대\s*)?생명력(?:\(%\))?\s*(?:이|가)?\s*(\d+(?:\.\d+)?)%", "hp_pct"),
        (r"치명타 확률(?:이|가)?\s*(\d+(?:\.\d+)?)%", "crit_rate"),
        (r"치명타 피해(?:량)?(?:이|가)?\s*(\d+(?:\.\d+)?)%", "crit_damage"),
        (r"약점 공격 확률(?:이|가)?\s*(\d+(?:\.\d+)?)%", "weak_attack_rate"),
        (r"약점 공격 피해량(?:이|가)?\s*(\d+(?:\.\d+)?)%", "weak_attack_damage"),
        (r"막기 확률(?:이|가)?\s*(\d+(?:\.\d+)?)%", "block_rate"),
        (r"막기 피해 감소율(?:이|가)?\s*(\d+(?:\.\d+)?)%", "block_damage_reduction"),
        (r"받는 피해(?:량)?\s*감소(?:가|이)?\s*(\d+(?:\.\d+)?)%", "damage_reduction"),
        (r"효과 적중(?:이|가)?\s*(\d+(?:\.\d+)?)%", "effect_hit"),
        (r"효과 저항(?:이|가)?\s*(\d+(?:\.\d+)?)%", "effect_resist"),
        (r"주는 피해량(?:이|가)?\s*(\d+(?:\.\d+)?)%", "damage_amplification"),
        (r"피해량\s*(\d+(?:\.\d+)?)%\s*(?:상승|증가)", "damage_amplification"),
        (r"받는 회복량(?:이|가)?\s*(\d+(?:\.\d+)?)%", "incoming_heal_pct"),
        (r"주는 회복량(?:이|가)?\s*(\d+(?:\.\d+)?)%", "outgoing_heal_pct"),
        (r"방어 무시\s*(\d+(?:\.\d+)?)%", "ignore_defense_pct"),
        (r"효과 적용 확률(?:이|가)?\s*(\d+(?:\.\d+)?)%", "effect_apply_rate"),
        (r"반격 확률(?:이|가)?\s*(\d+(?:\.\d+)?)%", "counter_rate"),
        (r"속공(?:이|가)?\s*(\d+)", "speed"),
    ]

    for ln in (text or "").splitlines():
        s = ln.strip()
        if not s:
            continue
        matched_any = False
        for pat, key in patterns:
            m = re.search(pat, s)
            if m:
                val = float(m.group(1))
                stats[key] = int(val) if val.is_integer() else val
                matched_any = True
        if not matched_any:
            specials.append(s)

    return stats, specials


def parse_equipment():
    url = "https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%EC%9E%A5%EB%B9%84"
    html = urlopen(Request(url, headers=HEADERS), timeout=20).read().decode("utf-8", "replace")
    p = HeadingTableParser()
    p.feed(html)

    sets = []
    rings = []

    for heading, rows in p.tables:
        if not rows:
            continue
        # Set effects table
        if rows[0][:3] == ["세트 효과", "2세트", "4세트"]:
            for r in rows[1:]:
                if len(r) < 3:
                    continue
                name, two_txt, four_txt = r[0].strip(), r[1].strip(), r[2].strip()
                two_stats, _ = parse_stat_bonuses(two_txt)
                four_stats, four_sp = parse_stat_bonuses(four_txt)
                sets.append({
                    "id": f"set_{len(sets) + 1}",
                    "name": name,
                    "two_set_text": two_txt,
                    "four_set_text": four_txt,
                    "two_set_stats": two_stats,
                    "four_set_stats": four_stats,
                    "four_set_special": " / ".join(four_sp),
                })
            continue

        # 4/5/6-star accessory ring tables: heading starts with '3.1.', '3.2.', '3.3.', '3.4.'
        if re.match(r"^3\.[1-4]\.\d+\.", heading) and rows[0][:3] == ["4성", "5성", "6성"]:
            cat_map = {
                "3.1.": "전설 생존 장신구",
                "3.2.": "특수 패시브 장신구",
                "3.3.": "기본 공격 효과 장신구",
                "3.4.": "능력치·유틸 장신구",
            }
            cat = next((v for k, v in cat_map.items() if heading.startswith(k)), "장신구")
            base_name = re.sub(r"^3\.\d+\.\d+\.\s*", "", heading).strip()
            family_idx = (len(rings) // 3) + 1

            # Max-enhanced (+5) ring base stats: 6★=10%, 5★=7%, 4★=5%
            grade_configs = [
                (6, 2, 10, f"고급 {base_name}"),
                (5, 1, 7, f"빛나는 {base_name}"),
                (4, 0, 5, base_name),
            ]

            for grade, col_idx, max_pct, default_name in grade_configs:
                ring_name = default_name
                ring_effect = ""
                for r in rows[1:]:
                    if len(r) <= col_idx:
                        continue
                    cell = r[col_idx].strip()
                    if not cell or cell.startswith("파일:"):
                        continue
                    is_name_cell = (
                        len(cell) <= 24
                        and (base_name in cell or cell.endswith("반지"))
                        and not any(
                            k in cell
                            for k in ("확률", "상승", "사망 시", "전투 시작", "기본 공격", "발동", "턴")
                        )
                    )
                    if is_name_cell:
                        ring_name = cell
                    elif "모든 공격력(%)" in cell:
                        continue
                    elif cell != "획득 경로" and not ring_effect:
                        ring_effect = cell

                base_stats = {
                    "attack_pct": max_pct,
                    "defense_pct": max_pct,
                    "hp_pct": max_pct,
                }
                if cat == "능력치·유틸 장신구":
                    parsed_eff_stats, _ = parse_stat_bonuses(ring_effect)
                else:
                    parsed_eff_stats = {}

                rings.append({
                    "id": f"ring_{family_idx}_{grade}s",
                    "name": ring_name,
                    "base_name": base_name,
                    "grade": grade,
                    "category": cat,
                    "effect_text": ring_effect,
                    "base_stats": base_stats,
                    "parsed_stats": parsed_eff_stats,
                })

    return sets, rings


def parse_pets():
    url = "https://namu.wiki/w/%EC%84%B8%EB%B8%90%EB%82%98%EC%9D%B4%EC%B8%A0%20%EB%A6%AC%EB%B2%84%EC%8A%A4/%ED%8E%AB"
    html = urlopen(Request(url, headers=HEADERS), timeout=20).read().decode("utf-8", "replace")
    p = HeadingTableParser()
    p.feed(html)

    pet_map: dict[str, dict] = {}
    order: list[str] = []

    for heading, rows in p.tables:
        if not rows or not re.match(r"^\d+\.\d+\.\d+\.", heading):
            continue
        pet_name = re.sub(r"^\d+\.\d+\.\d+\.\s*", "", heading).strip()
        if not pet_name:
            continue

        # Table 1: Stats ('등급' row)
        if rows[0][0] == "등급" and len(rows[0]) >= 2:
            rarity = rows[0][1].strip()
            atk = df = hp = 0
            for r in rows[1:]:
                if len(r) < 2:
                    continue
                val_str = r[-1].replace(",", "").strip()
                m = re.search(r"\d+", val_str)
                if not m:
                    continue
                val = int(m.group(0))
                if "공격력" in r[0]:
                    atk = val
                elif "방어력" in r[0]:
                    df = val
                elif "생명력" in r[0]:
                    hp = val
            if pet_name not in pet_map:
                order.append(pet_name)
                pet_map[pet_name] = {
                    "id": f"pet_{len(order)}",
                    "name": pet_name,
                    "rarity": rarity,
                    "attack_bonus": atk,
                    "defense_bonus": df,
                    "hp_bonus": hp,
                    "cheer_target": "모든 아군",
                    "cheer_text": "",
                    "cheer_stats": {},
                    "notes": "",
                }
            continue

        # Table 2: '펫의 응원'
        if rows[0][0] == "펫의 응원" and pet_name in pet_map:
            body_parts = []
            enh_cell = ""
            gloss_cell = ""
            for r in rows[1:]:
                c0 = r[0] if r else ""
                if not c0:
                    continue
                if c0.startswith("스킬 강화 효과"):
                    enh_cell = c0
                elif "부가효과 상세내용" in c0:
                    gloss_cell = c0
                else:
                    body_parts.append(c0)

            body_cell = "\n".join(body_parts)
            body_lines = [ln.strip() for ln in body_cell.splitlines() if ln.strip()]
            targets = [ln for ln in body_lines if not ln.startswith("-") and not ln.startswith("(")]
            target = " / ".join(dict.fromkeys(targets)) if targets else "모든 아군"
            cheer_lines = [ln for ln in body_lines if ln.startswith("-")]

            # Extract exact values from 부가효과 상세내용 (base 0-level)
            gloss_clean = gloss_cell.replace("부가효과 상세내용", "").replace("[ 펼치기 · 접기 ]", "").strip()
            cheer_stats, cheer_specials = parse_stat_bonuses(gloss_clean or body_cell)
            display_lines = []
            if gloss_clean:
                cur_n = ""
                for ln in gloss_clean.splitlines():
                    s = ln.strip()
                    if not s:
                        continue
                    if s.startswith("-"):
                        cur_n = s.lstrip("-").strip()
                    elif cur_n:
                        display_lines.append(f"{cur_n}: {s}")
                        cur_n = ""
            if not display_lines:
                display_lines = [ln.lstrip("- ").strip() for ln in cheer_lines]

            # Parse skill enhancement (1/2/3 level) if present
            enh_lines = [
                ln.strip()
                for ln in enh_cell.replace("스킬 강화 효과", "").splitlines()
                if ln.strip()
            ]
            skill_enh_text = "\n".join(enh_lines)
            # Build 0~3 skill_levels structure
            skill_levels: dict[str, dict] = {
                "0": {
                    "text": "\n".join(display_lines),
                    "stats": dict(cheer_stats),
                }
            }
            for lv in (1, 2, 3):
                lv_line = next((ln for ln in enh_lines if f"{lv}레벨" in ln), "")
                if not lv_line:
                    continue
                lv_stats = dict(skill_levels[str(lv - 1)]["stats"])
                parsed_lv, _ = parse_stat_bonuses(lv_line)
                m_dr = re.search(r"감쇄\s*(\d+(?:\.\d+)?)%", lv_line)
                if m_dr:
                    v_dr = float(m_dr.group(1))
                    parsed_lv["damage_reduction"] = int(v_dr) if v_dr.is_integer() else v_dr
                lv_stats.update(parsed_lv)
                skill_levels[str(lv)] = {
                    "text": re.sub(r"^-\s*\d+레벨\s*[:：]\s*", "", lv_line).strip(),
                    "stats": lv_stats,
                }

            skill_enh_status = "verified_max" if "3" in skill_levels else "base_only"
            best_lv = "3" if "3" in skill_levels else ("2" if "2" in skill_levels else ("1" if "1" in skill_levels else "0"))
            cheer_stats = dict(skill_levels[best_lv]["stats"])

            pet_map[pet_name]["cheer_target"] = target
            pet_map[pet_name]["cheer_text"] = "\n".join(display_lines)
            pet_map[pet_name]["cheer_stats"] = cheer_stats
            pet_map[pet_name]["skill_levels"] = skill_levels
            pet_map[pet_name]["skill_enh_text"] = skill_enh_text
            pet_map[pet_name]["skill_enh_status"] = skill_enh_status
            if cheer_specials and not cheer_stats:
                pet_map[pet_name]["notes"] = " / ".join(cheer_specials[:2])

    # Apply user-verified in-game 0~3 level skill enhancements (screenshot verified)
    def mk_pet_override(target: str, levels: dict[str, tuple[str, dict]], status: str = "verified_max"):
        lv_dict = {k: {"text": v[0], "stats": v[1]} for k, v in levels.items()}
        enh_lines = [f"- {lv}레벨: {levels[lv][0]}" for lv in ("1", "2", "3") if lv in levels]
        best = "3" if "3" in levels else ("2" if "2" in levels else "0")
        return {
            "cheer_target": target,
            "cheer_text": levels[best][0],
            "cheer_stats": levels[best][1],
            "skill_levels": lv_dict,
            "skill_enh_text": "\n".join(enh_lines),
            "skill_enh_status": status,
        }

    VERIFIED_PET_ENH = {
        "윈디": mk_pet_override("모든 적군 / 모든 아군", {
            "0": ("보스 취약 25%, 모든 공격력 증가 12%", {"attack_pct": 12, "boss_vulnerability_pct": 25}),
            "1": ("보스 취약 27%, 모든 공격력 증가 13%", {"attack_pct": 13, "boss_vulnerability_pct": 27}),
            "2": ("보스 취약 28%, 모든 공격력 증가 14%", {"attack_pct": 14, "boss_vulnerability_pct": 28}),
            "3": ("보스 취약 30%, 모든 공격력 증가 15%", {"attack_pct": 15, "boss_vulnerability_pct": 30}),
        }),
        "연지": mk_pet_override("모든 아군", {
            "0": ("마법 공격력 증가 21%", {"magic_attack_pct": 21}),
            "1": ("마법 공격력 증가 22%", {"magic_attack_pct": 22}),
            "2": ("마법 공격력 증가 24%", {"magic_attack_pct": 24}),
            "3": ("마법 공격력 증가 26%", {"magic_attack_pct": 26}),
        }),
        "유": mk_pet_override("모든 적군", {
            "0": ("방어력 감소 10%, 받는 회복량 감소 31%", {"enemy_defense_down_pct": 10, "enemy_heal_down_pct": 31}),
            "1": ("방어력 감소 10%, 받는 회복량 감소 34%", {"enemy_defense_down_pct": 10, "enemy_heal_down_pct": 34}),
            "2": ("방어력 감소 11%, 받는 회복량 감소 37%", {"enemy_defense_down_pct": 11, "enemy_heal_down_pct": 37}),
            "3": ("방어력 감소 12%, 받는 회복량 감소 40%", {"enemy_defense_down_pct": 12, "enemy_heal_down_pct": 40}),
        }),
        "이린": mk_pet_override("모든 아군", {
            "0": ("물리 공격력 증가 21%", {"physical_attack_pct": 21}),
            "1": ("물리 공격력 증가 22%", {"physical_attack_pct": 22}),
            "2": ("물리 공격력 증가 24%", {"physical_attack_pct": 24}),
            "3": ("물리 공격력 증가 26%", {"physical_attack_pct": 26}),
        }),
        "파이크": mk_pet_override("모든 아군", {
            "0": ("방어력 증가 13%, 효과 저항 증가 19%", {"defense_pct": 13, "effect_resist": 19}),
            "1": ("방어력 증가 14%, 효과 저항 증가 21%", {"defense_pct": 14, "effect_resist": 21}),
            "2": ("방어력 증가 15%, 효과 저항 증가 23%", {"defense_pct": 15, "effect_resist": 23}),
            "3": ("방어력 증가 16%, 효과 저항 증가 25%", {"defense_pct": 16, "effect_resist": 25}),
        }),
        "멜패로": mk_pet_override("모든 아군", {
            "0": ("효과 적용 확률 증가 10%, 효과 적중 증가 19%", {"effect_apply_rate": 10, "effect_hit": 19}),
            "1": ("효과 적용 확률 증가 10%, 효과 적중 증가 21%", {"effect_apply_rate": 10, "effect_hit": 21}),
            "2": ("효과 적용 확률 증가 11%, 효과 적중 증가 23%", {"effect_apply_rate": 11, "effect_hit": 23}),
            "3": ("효과 적용 확률 증가 12%, 효과 적중 증가 25%", {"effect_apply_rate": 12, "effect_hit": 25}),
        }),
        "루": mk_pet_override("모든 아군", {
            "0": ("방어력 증가 22%", {"defense_pct": 22}),
            "1": ("방어력 증가 24%", {"defense_pct": 24}),
            "2": ("방어력 증가 26%", {"defense_pct": 26}),
            "3": ("방어력 증가 28%", {"defense_pct": 28}),
        }),
        "더지": mk_pet_override("쫄작 및 모험", {
            "0": ("장비 및 장신구 획득 확률 30% 증가", {}),
            "1": ("장비 및 장신구 획득 확률 33% 증가", {}),
            "2": ("장비 및 장신구 획득 확률 36% 증가", {}),
            "3": ("장비 및 장신구 획득 확률 39% 증가", {}),
        }),
        "리첼": mk_pet_override("모든 아군", {
            "0": ("약점 공격 확률 증가 17%, 약점 공격 피해량 증가 10%", {"weak_attack_rate": 17, "weak_attack_damage": 10}),
            "1": ("약점 공격 확률 증가 18%, 약점 공격 피해량 증가 11%", {"weak_attack_rate": 18, "weak_attack_damage": 11}),
            "2": ("약점 공격 확률 증가 20%, 약점 공격 피해량 증가 12%", {"weak_attack_rate": 20, "weak_attack_damage": 12}),
            "3": ("약점 공격 확률 증가 22%, 약점 공격 피해량 증가 13%", {"weak_attack_rate": 22, "weak_attack_damage": 13}),
        }),
        "델로": mk_pet_override("모든 아군", {
            "0": ("치명타 확률 증가 21%, 치명타 피해 증가 15%", {"crit_rate": 21, "crit_damage": 15}),
            "1": ("치명타 확률 증가 22%, 치명타 피해 증가 16%", {"crit_rate": 22, "crit_damage": 16}),
            "2": ("치명타 확률 증가 23%, 치명타 피해 증가 18%", {"crit_rate": 23, "crit_damage": 18}),
            "3": ("치명타 확률 증가 25%, 치명타 피해 증가 20%", {"crit_rate": 25, "crit_damage": 20}),
        }),
        "믹": mk_pet_override("쫄작 및 모험", {
            "0": ("골드 20% 추가 획득", {}),
            "1": ("골드 22% 추가 획득", {}),
            "2": ("골드 24% 추가 획득", {}),
            "3": ("골드 26% 추가 획득", {}),
        }),
        "에리": mk_pet_override("쫄작 및 모험", {
            "0": ("영웅 획득 확률 10% 증가", {}),
            "1": ("영웅 획득 확률 11% 증가", {}),
            "2": ("영웅 획득 확률 12% 증가", {}),
            "3": ("영웅 획득 확률 13% 증가", {}),
        }),
        "카마도 네즈코": mk_pet_override("아군(귀멸의 칼날)", {
            "0": ("모든 공격력 증가 9%, 방어력 증가 13%, 최대 생명력 증가 13%", {"attack_pct": 9, "defense_pct": 13, "hp_pct": 13}),
            "1": ("모든 공격력 증가 10%, 방어력 증가 15%, 최대 생명력 증가 15%", {"attack_pct": 10, "defense_pct": 15, "hp_pct": 15}),
            "2": ("모든 공격력 증가 12%, 방어력 증가 18%, 최대 생명력 증가 17%", {"attack_pct": 12, "defense_pct": 18, "hp_pct": 17}),
            "3": ("모든 공격력 증가 13%, 방어력 증가 20%, 최대 생명력 증가 19%", {"attack_pct": 13, "defense_pct": 20, "hp_pct": 19}),
        }),
        "크리": mk_pet_override("모든 아군", {
            "0": ("모든 공격력 증가 12%, 효과 적중 증가 19%", {"attack_pct": 12, "effect_hit": 19}),
            "1": ("모든 공격력 증가 13%, 효과 적중 증가 21%", {"attack_pct": 13, "effect_hit": 21}),
            "2": ("모든 공격력 증가 14%, 효과 적중 증가 23%", {"attack_pct": 14, "effect_hit": 23}),
            "3": ("모든 공격력 증가 15%, 효과 적중 증가 25%", {"attack_pct": 15, "effect_hit": 25}),
        }),
        "카람": mk_pet_override("모든 아군", {
            "0": ("막기 확률 증가 15%, 감쇄 8%", {"block_rate": 15, "damage_reduction": 8}),
            "1": ("막기 확률 증가 16%, 감쇄 8%", {"block_rate": 16, "damage_reduction": 8}),
            "2": ("막기 확률 증가 18%, 감쇄 9%", {"block_rate": 18, "damage_reduction": 9}),
            "3": ("막기 확률 증가 20%, 감쇄 10%", {"block_rate": 20, "damage_reduction": 10}),
        }),
    }
    for pname, patch in VERIFIED_PET_ENH.items():
        if pname in pet_map:
            pet_map[pname].update(patch)
    # Also ensure every pet has skill_levels initialized
    for p in pet_map.values():
        if "skill_levels" not in p:
            p["skill_levels"] = {"0": {"text": p.get("cheer_text", ""), "stats": p.get("cheer_stats", {})}}

    return [pet_map[name] for name in order]


def parse_pet_potentials():
    """Parse official Netmarble guide (tskgb/14) pet potential tables for 별의 조각(희귀) and 별의 결정(전설)."""
    url = "https://guide.netmarble.com/tskgb/14"
    html = urlopen(Request(url, headers=HEADERS), timeout=15).read().decode("utf-8", "replace")

    class TableParser(HTMLParser):
        def __init__(self):
            super().__init__()
            self.in_t = False
            self.rows = []
            self.cells = []
            self.buf = []
            self.tables = []

        def handle_starttag(self, t, a):
            if t == "table":
                self.in_t = True
                self.rows = []
            elif t == "tr" and self.in_t:
                self.cells = []
            elif t in ("td", "th") and self.in_t:
                self.buf = []

        def handle_data(self, d):
            if self.in_t:
                self.buf.append(d)

        def handle_endtag(self, t):
            if t in ("td", "th") and self.in_t:
                self.cells.append(re.sub(r"\s+", " ", "".join(self.buf)).strip())
            elif t == "tr" and self.in_t:
                if self.cells:
                    self.rows.append(self.cells)
            elif t == "table" and self.in_t:
                self.in_t = False
                self.tables.append(self.rows)

    tp = TableParser()
    tp.feed(html)

    stat_key_map = {
        "모든 공격력(%)": "attack_pct",
        "방어력(%)": "defense_pct",
        "생명력(%)": "hp_pct",
    }
    # Table 0 = 별의 조각 (희귀), Table 1 = 별의 결정 (전설)
    meta = [
        ("별의 조각", "희귀"),
        ("별의 결정", "전설"),
    ]
    out = []
    for idx, tb in enumerate(tp.tables[:2]):
        material, rarity = meta[idx]
        for r in tb[1:]:
            if len(r) < 3:
                continue
            stat_name, val_str, prob = r[0].strip(), r[1].strip(), r[2].strip()
            m = re.search(r"\d+", val_str)
            if not m:
                continue
            val = int(m.group(0))
            skey = stat_key_map.get(stat_name, "attack_pct")
            out.append({
                "id": f"petpot_{'leg' if rarity == '전설' else 'rare'}_{skey}_{val}",
                "material": material,
                "pet_rarity": rarity,
                "stat_name": stat_name,
                "stat_key": skey,
                "value": val,
                "probability": prob,
            })
    return out


def main():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    sets, rings = parse_equipment()
    pets = parse_pets()
    pet_pots = parse_pet_potentials()

    lines = [
        "-- 0012_gear_and_pets: Master tables and max-level/max-enh data for Gear Sets, 4~6* Accessories, 6*+5 Pets, and Pet Potentials",
        """CREATE TABLE IF NOT EXISTS `gear_sets` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `two_set_text` text NOT NULL,
  `four_set_text` text NOT NULL,
  `two_set_stats_json` text DEFAULT '{}' NOT NULL,
  `four_set_stats_json` text DEFAULT '{}' NOT NULL,
  `four_set_special` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);""",
        """DROP TABLE IF EXISTS `accessories`;
CREATE TABLE `accessories` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `base_name` text NOT NULL,
  `grade` integer DEFAULT 6 NOT NULL,
  `category` text NOT NULL,
  `effect_text_6star` text NOT NULL,
  `base_stats_json` text DEFAULT '{}' NOT NULL,
  `parsed_stats_json` text DEFAULT '{}' NOT NULL,
  `updated_at` text NOT NULL
);""",
        """DROP TABLE IF EXISTS `pets`;
CREATE TABLE `pets` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `rarity` text NOT NULL,
  `image_path` text DEFAULT '' NOT NULL,
  `attack_bonus` integer DEFAULT 0 NOT NULL,
  `defense_bonus` integer DEFAULT 0 NOT NULL,
  `hp_bonus` integer DEFAULT 0 NOT NULL,
  `cheer_target` text DEFAULT '모든 아군' NOT NULL,
  `cheer_text` text DEFAULT '' NOT NULL,
  `cheer_stats_json` text DEFAULT '{}' NOT NULL,
  `skill_levels_json` text DEFAULT '{}' NOT NULL,
  `skill_enh_text` text DEFAULT '' NOT NULL,
  `skill_enh_status` text DEFAULT 'base_only' NOT NULL,
  `notes` text DEFAULT '' NOT NULL,
  `updated_at` text NOT NULL
);""",
        """DROP TABLE IF EXISTS `pet_potentials`;
CREATE TABLE `pet_potentials` (
  `id` text PRIMARY KEY NOT NULL,
  `material` text NOT NULL,
  `pet_rarity` text NOT NULL,
  `stat_name` text NOT NULL,
  `stat_key` text NOT NULL,
  `value` integer NOT NULL,
  `probability` text NOT NULL,
  `updated_at` text NOT NULL
);""",
    ]

    for s in sets:
        lines.append(
            "INSERT OR REPLACE INTO `gear_sets` "
            "(`id`,`name`,`two_set_text`,`four_set_text`,`two_set_stats_json`,`four_set_stats_json`,`four_set_special`,`updated_at`) VALUES "
            f"({sql_val(s['id'])},{sql_val(s['name'])},{sql_val(s['two_set_text'])},{sql_val(s['four_set_text'])},{sql_val(json.dumps(s['two_set_stats'], ensure_ascii=False))},{sql_val(json.dumps(s['four_set_stats'], ensure_ascii=False))},{sql_val(s['four_set_special'])},{sql_val(now)});"
        )

    for r in rings:
        lines.append(
            "INSERT OR REPLACE INTO `accessories` "
            "(`id`,`name`,`base_name`,`grade`,`category`,`effect_text_6star`,`base_stats_json`,`parsed_stats_json`,`updated_at`) VALUES "
            f"({sql_val(r['id'])},{sql_val(r['name'])},{sql_val(r['base_name'])},{r['grade']},{sql_val(r['category'])},{sql_val(r['effect_text'])},{sql_val(json.dumps(r['base_stats'], ensure_ascii=False))},{sql_val(json.dumps(r['parsed_stats'], ensure_ascii=False))},{sql_val(now)});"
        )

    pet_img_map_path = Path(__file__).parent / "pet_images_map.json"
    pet_img_map = json.loads(pet_img_map_path.read_text(encoding="utf-8")) if pet_img_map_path.exists() else {}

    for p in pets:
        img_path = pet_img_map.get(p["name"], "")
        lines.append(
            "INSERT OR REPLACE INTO `pets` "
            "(`id`,`name`,`rarity`,`image_path`,`attack_bonus`,`defense_bonus`,`hp_bonus`,`cheer_target`,`cheer_text`,`cheer_stats_json`,`skill_levels_json`,`skill_enh_text`,`skill_enh_status`,`notes`,`updated_at`) VALUES "
            f"({sql_val(p['id'])},{sql_val(p['name'])},{sql_val(p['rarity'])},{sql_val(img_path)},{p['attack_bonus']},{p['defense_bonus']},{p['hp_bonus']},{sql_val(p['cheer_target'])},{sql_val(p['cheer_text'])},{sql_val(json.dumps(p['cheer_stats'], ensure_ascii=False))},{sql_val(json.dumps(p.get('skill_levels', {}), ensure_ascii=False))},{sql_val(p.get('skill_enh_text', ''))},{sql_val(p.get('skill_enh_status', 'base_only'))},{sql_val(p['notes'])},{sql_val(now)});"
        )

    for pp in pet_pots:
        lines.append(
            "INSERT OR REPLACE INTO `pet_potentials` "
            "(`id`,`material`,`pet_rarity`,`stat_name`,`stat_key`,`value`,`probability`,`updated_at`) VALUES "
            f"({sql_val(pp['id'])},{sql_val(pp['material'])},{sql_val(pp['pet_rarity'])},{sql_val(pp['stat_name'])},{sql_val(pp['stat_key'])},{pp['value']},{sql_val(pp['probability'])},{sql_val(now)});"
        )

    OUT_SQL.write_text("\n".join(lines) + "\n", encoding="utf-8")
    verified_pets = [p["name"] for p in pets if p.get("skill_enh_status") == "verified_max"]
    missing_pets = [p["name"] for p in pets if p.get("skill_enh_status") != "verified_max"]
    print(f"Wrote {OUT_SQL}: {len(sets)} gear sets, {len(rings)} accessories, {len(pets)} pets, {len(pet_pots)} pet potentials!")
    print(f"Verified 3-lv skill enh ({len(verified_pets)}): {verified_pets}")
    print(f"Missing skill enh ({len(missing_pets)}): {missing_pets}")


if __name__ == "__main__":
    main()
