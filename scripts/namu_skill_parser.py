"""Two-layer NamuWiki hero & skill parser for Seven Knights Rebirth.

Layer 1 (HTML DOM): Extracts only official stat & skill <table> blocks inside
'게임 내 성능' -> '스킬', excluding all user commentary paragraphs/lists outside tables,
voice lines, animation toggles, and costume notes.

Layer 2 (Text Grammar): Parses pasted raw skill text or table rows into structured
skill metadata (slot, kind, name, cooldown, awakening gauge), target-grouped
components (damage scaling, hits, pierce/ignore-def, status effects, probability,
duration, stacks, conditions), and glossary definitions ('부가효과 상세내용'),
while rejecting any trailing narrative/evaluative commentary (사족).
"""

from __future__ import annotations

from html.parser import HTMLParser
import re
from typing import Any
from urllib.parse import quote
from urllib.request import Request, urlopen

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

STAT_MAP = {
    "물리 공격력": "physical_attack",
    "마법 공격력": "magic_attack",
    "공격력": "attack",
    "방어력": "defense",
    "생명력": "hp",
    "속공": "speed",
    "치명타 확률": "crit_rate",
    "치명타 피해": "crit_damage",
    "약점 공격 확률": "weak_attack_rate",
    "막기 확률": "block_rate",
    "받는 피해 감소": "damage_reduction",
    "효과 적중": "effect_hit",
    "효과 저항": "effect_resist",
    "피해 증폭": "damage_amplification",
    "관통": "penetration",
    "탄성": "resilience",
    "재생": "regeneration",
}

TARGET_KEYWORDS = (
    "단일 적군",
    "적군 ",
    "모든 적군",
    "자신",
    "단일 아군",
    "아군 ",
    "모든 아군",
    "모든 마법형 아군",
    "모든 공격형 아군",
    "모든 방어형 아군",
    "모든 지원형 아군",
    "모든 만능형 아군",
    "사망한 단일 아군",
    "사망한 아군",
    "주 스킬 대상과 동일",
    "최대 생명력이 가장 높은 적군",
    "공격력이 가장 높은",
    "전열 ",
    "후열 ",
)

FORMAL_GLOSSARY_ENDINGS = (
    "합니다.",
    "됩니다.",
    "있습니다.",
    "없습니다.",
    "입습니다.",
    "않습니다.",
    "줍니다.",
    "높습니다.",
    "낮습니다.",
    "시킵니다.",
    "바뀝니다.",
)

COMMENTARY_CUES = (
    "기댓값이",
    "이론상",
    "유도할 수 있",
    "장신구",
    "평타",
    "길드전에서",
    "결투장에서",
    "공성전에서",
    "총력전",
    "실전픽",
    "스킬이다",
    "영웅이다",
    "취급받는다",
    "채용된다",
    "선호된다",
    "무난하다",
    "유리하다",
    "아쉽다",
    "주의해야",
    "이유이기도",
    "변수를 주",
    "변수를 창",
    "상위호환",
    "하위호환",
    "트롤스킬",
    "고기방패",
    "시너지가 좋",
)


class _NamuTableExtractor(HTMLParser):
    """Extract top-level tables along with the nearest preceding heading text."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip_depth = 0
        self.in_heading = False
        self.heading_buf: list[str] = []
        self.current_heading = ""
        self.table_depth = 0
        self.tables: list[dict[str, Any]] = []
        self.cur_rows: list[list[str]] = []
        self.cur_cells: list[str] = []
        self.cur_text: list[str] = []
        self.cur_imgs: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]):
        if tag in ("script", "style"):
            self.skip_depth += 1
            return
        if self.skip_depth:
            return
        if tag in ("h2", "h3", "h4", "h5"):
            self.in_heading = True
            self.heading_buf = []
        elif tag == "table":
            self.table_depth += 1
            if self.table_depth == 1:
                self.cur_rows = []
                self.cur_imgs = []
        elif tag == "tr" and self.table_depth == 1:
            self.cur_cells = []
        elif tag in ("td", "th") and self.table_depth == 1:
            self.cur_text = []
        elif tag == "img" and self.table_depth >= 1:
            d = dict(attrs)
            src = d.get("data-src") or d.get("src") or ""
            if "i.namu.wiki" in src and not src.startswith("data:"):
                full_src = "https:" + src if src.startswith("//") else src
                if full_src not in self.cur_imgs:
                    self.cur_imgs.append(full_src)
        elif tag in ("br", "p", "div", "li") and self.table_depth >= 1:
            self.cur_text.append("\n")

    def handle_data(self, data: str):
        if self.skip_depth:
            return
        if self.in_heading:
            self.heading_buf.append(data)
        if self.table_depth >= 1:
            self.cur_text.append(data)

    def handle_endtag(self, tag: str):
        if tag in ("script", "style") and self.skip_depth > 0:
            self.skip_depth -= 1
            return
        if self.skip_depth:
            return
        if tag in ("h2", "h3", "h4", "h5") and self.in_heading:
            self.in_heading = False
            h = re.sub(r"\s*\[편집\]\s*$", "", re.sub(r"\s+", " ", "".join(self.heading_buf))).strip()
            if h:
                self.current_heading = h
        elif tag in ("td", "th") and self.table_depth == 1:
            lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in "".join(self.cur_text).splitlines()]
            cell = "\n".join(ln for ln in lines if ln)
            if cell:
                self.cur_cells.append(cell)
        elif tag == "tr" and self.table_depth == 1:
            if self.cur_cells:
                self.cur_rows.append(self.cur_cells)
        elif tag == "table":
            if self.table_depth == 1 and self.cur_rows:
                self.tables.append({"heading": self.current_heading, "rows": self.cur_rows, "imgs": self.cur_imgs})
            self.table_depth = max(0, self.table_depth - 1)


def is_target_line(line: str) -> bool:
    s = line.strip()
    if not s or s.startswith("-") or len(s) > 48:
        return False
    if s.startswith("[") and s.endswith("]"):
        inner = s[1:-1].strip()
        return any(inner.startswith(k.strip()) or inner == k.strip() for k in TARGET_KEYWORDS)
    if any(ch in s for ch in ("%", ":", "!", "?")):
        return False
    if re.search(r"(피해|회복|감소|증가|면역|부여|발동 시 아래|합니다|됩니다|확률|지속)", s):
        return False
    return any(s.startswith(k.strip()) or k.strip() in s for k in TARGET_KEYWORDS)


def is_commentary_line(line: str, in_glossary: bool = False) -> bool:
    """Detect user commentary / evaluation prose (사족) and section numbers."""
    s = line.strip()
    if not s:
        return True
    if s in ("<nopad>", "[ 펼치기 · 접기 ]", "[편집]") or s.startswith("짧은 연출") or s.startswith("파일:"):
        return True
    if re.match(r"^\d+(?:\.\d+)+\.?$", s):
        return True
    if (s.startswith("「") and s.endswith("」")) or (s.startswith("『") and s.endswith("』")):
        return True
    if any(cue in s for cue in COMMENTARY_CUES):
        return True

    if in_glossary:
        if s.startswith("-"):
            return False
        if s.startswith(("대상:", "자신:", "아군:", "적군:", "*")):
            return False
        if any(s.endswith(end) for end in FORMAL_GLOSSARY_ENDINGS):
            return False
        # Plain narrative sentence in glossary tail (e.g. '~다.', '~있다.', '~편이다.') -> commentary!
        if re.search(r"(다\.|음\.|함\.|임\.)$", s) and not any(s.endswith(end) for end in FORMAL_GLOSSARY_ENDINGS):
            return True
        return False

    # Outside glossary: valid lines are headers, targets, '-' bullets, '*' game notes, or sub-triggers
    if s.startswith(("-", "*")):
        return False
    if is_target_line(s):
        return False
    if re.match(r"^(기본 공격|스킬 강화 효과|\d+초월 효과|부가효과 상세내용|\[쿨타임\]|\[각성 게이지\])", s):
        return False
    if s.endswith("아래 효과 부여"):
        return False
    # Otherwise, long prose sentence without '-' bullet is commentary (사족)!
    if len(s) >= 18 or re.search(r"(다\.|며,|있어 |때문에|경우 이론상)", s):
        return True
    return False


def normalize_raw_skill_lines(raw_text: str) -> list[str]:
    """Normalize pasted or table-extracted skill lines, splitting inline '대상- 효과' safely."""
    out: list[str] = []
    for raw_ln in raw_text.splitlines():
        ln = re.sub(r"[ \t]+", " ", raw_ln).strip()
        if not ln:
            continue
        ln = ln.replace("[ 펼치기 · 접기 ]", "").strip()
        if not ln:
            continue

        # Handle '권능 발동 시 아래 효과 부여- 모든 디버프 해제'
        if "아래 효과 부여-" in ln:
            a, b = ln.split("아래 효과 부여-", 1)
            out.append(a.strip() + "아래 효과 부여")
            out.append("- " + b.strip())
            continue

        # Handle inline '적군 2명- 마법 공격력의 30%...' or '스킬 강화 효과- 효과 추가 : ...'
        # Do NOT split inside '[마력 결속 - 3명]' or '고유 지속 효과 - 이름'
        m = re.match(
            r"^((?:스킬 강화 효과|\d+초월 효과|단일 적군|적군 \d+명(?:\([^)]+\))?|모든 적군|자신|단일 아군|아군 \d+명|모든 (?:마법형 |공격형 |방어형 |지원형 |만능형 )?아군|사망한 (?:단일 아군|아군 \d+명)|주 스킬 대상과 동일\s*열 적군))\s*-\s*(.+)$",
            ln,
        )
        if m:
            out.append(m.group(1).strip())
            out.append("- " + m.group(2).strip())
            continue

        out.append(ln)
    return out


def parse_effect_bullet(bullet_text: str, target: str, section: str, section_level: int | None, sub_condition: str = "") -> dict[str, Any]:
    """Parse a single '- ...' skill mechanic line into rich structured fields."""
    body = re.sub(r"^[-*]\s*", "", bullet_text).strip()

    # Extract damage components (e.g. 물리 공격력의 92%, 대상 최대 생명력의 9%만큼 2회 관통 피해)
    damage_components: list[dict[str, Any]] = []
    attack_forms: list[str] = []
    if "관통" in body and "피해" in body:
        attack_forms.append("pierce")
    if "방어 무시" in body and "피해" in body:
        attack_forms.append("ignore_defense")
    if "고정 피해" in body:
        attack_forms.append("fixed_damage")
    if "추가 피해" in body or "추가 관통 피해" in body or "방어 무시 추가 피해" in body:
        attack_forms.append("additional_damage")

    hit_match = re.search(r"(\d+)\s*회\s*(?:관통\s*|방어 무시\s*|추가\s*)*피해", body)
    hits = int(hit_match.group(1)) if hit_match else (1 if "피해" in body else None)

    if "피해" in body and not body.startswith(("모든 피해 무효화", "물리 피해 무효화", "마법 피해 무효화", "피해 면역", "받는 피해")):
        # Strip parenthetical cap/condition notes before matching primary damage terms
        body_no_paren = re.sub(r"\([^)]*\)", "", body)
        cap_match = re.search(r"생명력 비례 피해는\s*시전자 공격력의\s*(\d+(?:\.\d+)?)%\s*제한", body)
        cap_pct = float(cap_match.group(1)) if cap_match else None

        for sm in re.finditer(
            r"(물리 공격력|마법 공격력|시전자 공격력|공격력|방어력|시전자 방어력|대상 최대 생명력|시전자 최대 생명력|최대 생명력)의\s*(\d+(?:\.\d+)?)%",
            body_no_paren,
        ):
            stat_kor = sm.group(1)
            pct = float(sm.group(2))
            stat_code = {
                "물리 공격력": "physical_attack",
                "마법 공격력": "magic_attack",
                "시전자 공격력": "attack",
                "공격력": "attack",
                "방어력": "defense",
                "시전자 방어력": "defense",
                "대상 최대 생명력": "target_max_hp",
                "시전자 최대 생명력": "caster_max_hp",
                "최대 생명력": "max_hp",
            }.get(stat_kor, "attack")
            dmg_entry: dict[str, Any] = {
                "scaling_stat": stat_code,
                "scaling_label": stat_kor,
                "coefficient_percent": pct,
                "hit_count": hits or 1,
                "attack_forms": attack_forms,
            }
            if cap_pct is not None and "hp" in stat_code:
                dmg_entry["cap_attack_percent"] = cap_pct
            damage_components.append(dmg_entry)
        flat_dmg = re.search(r"([\d,]+)\s*고정 피해", body)
        if flat_dmg:
            damage_components.append({
                "scaling_stat": "fixed",
                "scaling_label": "고정 피해",
                "flat_damage": int(flat_dmg.group(1).replace(",", "")),
                "hit_count": hits or 1,
                "attack_forms": ["fixed_damage"],
            })

    # Extract bracketed & numeric parameters
    prob_match = re.search(r"\[(\d+(?:\.\d+)?)%\s*확률\]", body)
    turn_match = re.search(r"\[(\d+)\s*턴\s*지속\]|(\d+)턴(?:\s*감소)?", body)
    hit_shield_match = re.search(r"\[피격\s*(\d+)회(?:\s*감소)?\]", body)
    always_flag = "[상시]" in body

    conditions: list[str] = []
    if sub_condition:
        conditions.append(sub_condition)
    for cm in re.finditer(r"\[([^\]]*결속[^\]]*)\]|\(([^)]*(?:편성|발동|제한|비례|초과|보유)[^)]*)\)", body):
        cond_txt = (cm.group(1) or cm.group(2) or "").strip()
        if cond_txt:
            conditions.append(cond_txt)
    prefix_cond = re.match(r"^([^:]+?시,?\s*)", body)
    if prefix_cond and any(w in prefix_cond.group(1) for w in ("사망 시", "처치 시", "부활 시", "걸릴 시", "적중당할 시", "발동 시", "상태일 경우")):
        conditions.append(prefix_cond.group(1).strip().rstrip(","))

    parameters: list[dict[str, Any]] = []
    if prob_match:
        parameters.append({"type": "probability", "value": float(prob_match.group(1)), "unit": "%"})
    if turn_match:
        tval = turn_match.group(1) or turn_match.group(2)
        parameters.append({"type": "turns", "value": int(tval), "unit": "턴"})
    if hit_shield_match:
        parameters.append({"type": "hits", "value": int(hit_shield_match.group(1)), "unit": "회"})
    if always_flag:
        parameters.append({"type": "duration", "value": "상시", "unit": ""})

    side = "ally" if any(k in target for k in ("자신", "아군")) else ("enemy" if "적군" in target else "unknown")

    return {
        "section": section,
        "section_level": section_level,
        "target_side": side,
        "target_selector_text": target,
        "component_kind": "damage" if damage_components else "effect",
        "damage_components": damage_components,
        "attack_forms": attack_forms,
        "status_effects": [],
        "conditions": conditions,
        "parameters": parameters,
        "source_text": body,
        "review_status": "namu-table-parsed",
    }


def parse_skill_block(raw_text: str, heading_hint: str = "", sort_order: int = 1) -> dict[str, Any]:
    """Parse one skill table or pasted skill text into clean structured skill + glossary, stripping 사족."""
    lines = normalize_raw_skill_lines(raw_text)
    if not lines:
        raise ValueError("Empty skill text")

    name = ""
    cooldown: float | None = None
    gauge: int | None = None
    section = "base"
    section_level: int | None = None
    current_target = "자신"
    explicit_section_target = False
    sub_condition = ""

    components: list[dict[str, Any]] = []
    glossary: list[dict[str, str]] = []
    clean_excerpt_lines: list[str] = []
    cur_gloss_name: str | None = None
    cur_gloss_desc: list[str] = []

    def flush_glossary():
        nonlocal cur_gloss_name, cur_gloss_desc
        if cur_gloss_name:
            desc = " ".join(cur_gloss_desc).strip()
            glossary.append({"name": cur_gloss_name, "description": desc})
        cur_gloss_name = None
        cur_gloss_desc = []

    idx = 0
    # First non-commentary line is skill title
    while idx < len(lines):
        first = lines[idx]
        idx += 1
        if first in ("<nopad>", "[편집]") or re.match(r"^\d+(?:\.\d+)+\.?$", first):
            continue
        name = re.sub(r"^고유 지속 효과\s*-\s*", "", first).strip()
        clean_excerpt_lines.append(name)
        break

    # Infer default target if passive
    is_passive_hint = "고유 지속 효과" in heading_hint

    for ln in lines[idx:]:
        # Check cooldown / gauge metadata right below title
        cd_m = re.match(r"^\[쿨타임\]\s*:\s*(\d+(?:\.\d+)?)", ln)
        if cd_m:
            cooldown = float(cd_m.group(1))
            clean_excerpt_lines.append(ln)
            continue
        gg_m = re.match(r"^\[각성 게이지\]\s*:\s*(\d+)", ln)
        if gg_m:
            gauge = int(gg_m.group(1))
            clean_excerpt_lines.append(ln)
            continue

        # Check section transitions
        if ln == "스킬 강화 효과":
            flush_glossary()
            section = "upgrade"
            section_level = None
            sub_condition = ""
            explicit_section_target = False
            clean_excerpt_lines.append(ln)
            continue
        tr_m = re.match(r"^(\d+)초월 효과$", ln)
        if tr_m:
            flush_glossary()
            section = "transcendence"
            section_level = int(tr_m.group(1))
            sub_condition = ""
            explicit_section_target = False
            clean_excerpt_lines.append(ln)
            continue
        if ln.startswith("부가효과 상세내용"):
            section = "glossary"
            rest = ln[len("부가효과 상세내용"):].strip()
            clean_excerpt_lines.append("부가효과 상세내용")
            if rest.startswith("-"):
                cur_gloss_name = rest.lstrip("-").strip()
                clean_excerpt_lines.append(f"- {cur_gloss_name}")
            continue

        # Filter commentary (사족)
        if is_commentary_line(ln, in_glossary=(section == "glossary")):
            # If we hit narrative commentary after glossary started, stop reading trailing prose
            if section == "glossary" and cur_gloss_name and cur_gloss_desc:
                flush_glossary()
                break
            continue

        if section == "glossary":
            if ln.startswith("-"):
                flush_glossary()
                cur_gloss_name = ln.lstrip("-").strip()
                clean_excerpt_lines.append(f"- {cur_gloss_name}")
            elif cur_gloss_name:
                # Sentence-level guard inside a glossary line (in case commentary was concatenated)
                cleaned_sentences: list[str] = []
                for part in re.split(r"(?<=[.!?])\s+", ln):
                    p = part.strip()
                    if not p:
                        continue
                    if is_commentary_line(p, in_glossary=True):
                        break
                    cleaned_sentences.append(p)
                if cleaned_sentences:
                    joined = " ".join(cleaned_sentences)
                    cur_gloss_desc.append(joined)
                    clean_excerpt_lines.append(joined)
            continue

        # Target heading
        if is_target_line(ln):
            current_target = ln.strip().strip("[]").strip()
            explicit_section_target = True
            sub_condition = ""
            clean_excerpt_lines.append(current_target)
            continue

        if ln.endswith("아래 효과 부여"):
            sub_condition = ln.replace("아래 효과 부여", "").strip()
            clean_excerpt_lines.append(ln)
            continue

        # Repeat title guard (e.g. `<nopad>` followed by repeated `기본 공격`)
        if ln == name and not components:
            continue

        if ln.startswith(("-", "*")):
            resolved_target = current_target
            if section in ("upgrade", "transcendence") and not explicit_section_target and components:
                base_comps = [c for c in components if c["section"] == "base"]
                if "피해량 상승" in ln:
                    dmg_base = next((c for c in base_comps if c["component_kind"] == "damage"), None)
                    if dmg_base:
                        resolved_target = dmg_base["target_selector_text"]
                elif base_comps:
                    resolved_target = base_comps[0]["target_selector_text"]
            comp = parse_effect_bullet(ln, resolved_target, section, section_level, sub_condition)
            comp["section_order"] = 0 if section == "base" else (1 if section == "upgrade" else 2)
            comp["component_order"] = len(components)
            components.append(comp)
            clean_excerpt_lines.append(ln)

    flush_glossary()

    # Determine slot & kind
    if name == "기본 공격":
        slot, kind = "basic", "기본 공격"
    elif gauge is not None or "각성 -" in heading_hint:
        slot, kind = "awakening", "각성 스킬"
    elif cooldown is not None:
        slot = "skill1" if sort_order <= 2 else "skill2"
        kind = "액티브"
    elif is_passive_hint or (cooldown is None and gauge is None):
        slot, kind = "passive", "패시브"
    else:
        slot, kind = f"skill{sort_order}", "액티브"

    return {
        "sort_order": sort_order,
        "slot": slot,
        "kind": kind,
        "name": name,
        "cooldown_seconds": cooldown,
        "awakening_gauge_cost": gauge,
        "components": components,
        "glossary": glossary,
        "clean_excerpt": "\n".join(clean_excerpt_lines),
    }


def parse_stats_table(rows: list[list[str]], fallback_weapon_type: int | None = None) -> tuple[dict[str, Any], int]:
    """Parse NamuWiki hero stat table into Lv.30 +5 stats and weapon_type (101 physical / 102 magic)."""
    role = "공격형"
    rarity_str = "전설"
    stats: dict[str, Any] = {
        "level": 30,
        "enhancement": 5,
        "physical_attack": 0,
        "magic_attack": 0,
        "defense": 0,
        "hp": 0,
        "speed": 0,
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
    }
    weapon_type = fallback_weapon_type

    for r in rows:
        if len(r) >= 2 and r[0] == "등급":
            rarity_str = r[1].strip()
        elif len(r) >= 2 and r[0] == "유형":
            role = r[1].strip()
            if weapon_type is None:
                weapon_type = 102 if role in ("마법형", "지원형") else 101
        elif r[0] in STAT_MAP and len(r) >= 2:
            key = STAT_MAP[r[0]]
            if r[0] == "물리 공격력":
                weapon_type = 101
            elif r[0] == "마법 공격력":
                weapon_type = 102
            # Take Lv.30 +5 column for attack/defense/hp, or (0~3초월) base value for base stat row!
            raw_cell = r[-1] if key in ("physical_attack", "magic_attack", "attack", "defense", "hp") else r[1]
            nums = re.findall(r"-?\d[\d,]*(?:\.\d+)?", raw_cell)
            if nums:
                val = float(nums[-1].replace(",", ""))
                val_num: int | float = int(val) if val.is_integer() else val
                if key == "attack":
                    target_k = "magic_attack" if weapon_type == 102 else "physical_attack"
                    stats[target_k] = val_num
                else:
                    stats[key] = val_num

    return {"role": role, "rarity": rarity_str, "stats": stats}, (weapon_type or 101)


def fetch_and_parse_namu_hero(article_title: str, fallback_weapon_type: int | None = None) -> dict[str, Any]:
    """Fetch a NamuWiki hero page by title (e.g. '이브(세븐나이츠 리버스)/각성') and parse stats + all skills cleanly."""
    url = "https://namu.wiki/w/" + quote(article_title, safe="/")
    req = Request(url, headers=HEADERS)
    with urlopen(req, timeout=25) as resp:
        html = resp.read().decode("utf-8", "replace")

    ext = _NamuTableExtractor()
    ext.feed(html)

    parsed_meta: dict[str, Any] = {}
    weapon_type = fallback_weapon_type
    skills: list[dict[str, Any]] = []
    active_idx = 0

    for tbl in ext.tables:
        heading = tbl["heading"]
        rows = tbl["rows"]
        flat_first = rows[0][0] if rows and rows[0] else ""

        # Stat table inside '게임 내 성능'
        if "게임 내 성능" in heading and any(r[0] in ("등급", "능력치", "물리 공격력", "마법 공격력", "공격력") for r in rows):
            parsed_meta, weapon_type = parse_stats_table(rows, weapon_type)
            continue

        # Skill tables sit under '4.1.' headings (before 콘텐츠별 평가 / 추천 장비 / 대사)
        if any(stop in heading for stop in ("콘텐츠별 평가", "추천 장비", "진화", "패치 이력", "대사", "코스튬", "기타")):
            continue

        is_skill_table = (
            flat_first == "기본 공격"
            or "[쿨타임]" in flat_first
            or "[각성 게이지]" in flat_first
            or ("4.1." in heading and len(rows) >= 2 and len(rows[0]) == 1)
        )
        if not is_skill_table:
            continue

        # Skip pure animation/quote tables (1-row or file-only tables)
        joined_cells = "\n".join(cell for r in rows for cell in r)
        if "파일:" in joined_cells and not any(w in joined_cells for w in ("피해", "자신", "적군", "아군", "[상시]")):
            continue

        sort_order = len(skills) + 1
        sk = parse_skill_block(joined_cells, heading_hint=heading, sort_order=sort_order)
        if not sk["components"] or sk["name"].startswith(("「", "『")):
            continue
        if sk["kind"] == "액티브":
            active_idx += 1
            sk["slot"] = f"skill{active_idx}"
        tbl_imgs = tbl.get("imgs") or []
        sk["icon_url"] = tbl_imgs[0] if tbl_imgs else None
        skills.append(sk)

    return {
        "article_title": article_title,
        "url": f"https://namu.wiki/w/{article_title}",
        "role": parsed_meta.get("role", "공격형"),
        "rarity": parsed_meta.get("rarity", "전설"),
        "weapon_type": weapon_type or 101,
        "attack_type": "마법" if weapon_type == 102 else "물리",
        "stats": parsed_meta.get("stats", {}),
        "skills": skills,
    }
