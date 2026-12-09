# 강림원정대 적군 씨앗 SQL(drizzle/0070_seed_pve_advent.sql) 만들기: python scripts/pve-advent/gen-advent-seed.py
# 원본: docs/PVE_ADVENT_SPEC.md. 수치를 고치면 이 파일을 고치고 다시 실행 (start-local 마커 번호도 올릴 것)
import json
NOW = "2026-12-09T00:00:00Z"
def q(s):
    if s is None: return "NULL"
    if isinstance(s, bool): return "1" if s else "0"
    if isinstance(s, (int, float)): return str(s)
    return "'" + str(s).replace("'", "''") + "'"
def J(o): return json.dumps(o, ensure_ascii=False)

SKILL_NOTES = {
  "철쇄폭압": "사용자 확정(2026-12-09): 해제한 디버프 1개당 공격력 증가 1중첩(3개 해제 = 3중첩). 이 버프는 해제불가, 최대 10중첩까지 계속 쌓임",
  "절망의 폭풍": "사용자 확정(2026-12-09): 모든 아군(적군 측)의 인고가 8중첩씩 다 쌓였을 때 그것을 소모(0중첩으로)하여 추가 피해. 추가 피해는 각 공격마다 = 3타 모두에 붙음",
  "과오의 화옥": "인고 중첩은 절망의 폭풍에서 8개 소모 시 0으로 돌아감 (사용자 확정 2026-12-09)",
}
PHYS = "받는 물리 피해량이 90% 감소합니다."
MAG = "받는 마법 피해량이 90% 감소합니다."
def red_text(kind, counts):
    a = {"physical": "받는 물리 피해량 90% 감소", "magic": "받는 마법 피해량 90% 감소"}[kind]
    b = "2~5인 공격기에 받는 피해량 90% 감소" if counts == [2,3,4,5] else "1~2인, 4~5인 공격기에 받는 피해량 90% 감소"
    return f"{a}, {b}"
def red_json(kind, counts):
    d = {"physicalPct": 90} if kind == "physical" else {"magicPct": 90}
    d["targetCountPct"] = 90; d["targetCounts"] = counts
    return d
def red_passive(kind, counts):
    return f"- 강림원정대 감쇄 [상시]", f"- 강림원정대 감쇄\n{red_text(kind, counts)}합니다."

modes = [("advent", "강림원정대", {
  "ignoreFormationBonus": True,
  "teams": 2, "teamByRound": {"1": 1, "2": 2},
  "noDuplicateHeroOrPetAcrossTeams": True, "gearDuplicateAllowed": True,
  "enemyFormationReadOnly": True,
  "turnLimit": 70, "turnLimitAcrossRounds": True,
  "endWhen": ["turnLimit", "currentTeamWiped", "lastRoundCleared"],
  "roundTransition": "carryTurnCountOnly",
  "roundTransitionNote": "누적 턴 수만 이어받고 쿨타임·버프/디버프·적군 상태·평타 큐는 전부 초기화. 2팀의 [상시]·전투 시작 시 효과 새로 발동",
  "berserk": False,
  "allEnemiesBoss": True, "enemyImmunities": ["cc", "execute"],
  "scoring": "damageDealt",
  "reductionStacking": "multiply",
  "enemyAi": "skillPriority",
}, """1. 진형·편성: 적군은 진형 버프를 받지 않음(슬롯 번호·전열/후열만 평타 순서·타겟팅에 사용). 2팀 고정 편성(1팀 → 1라운드, 2팀 → 2라운드), 1팀·2팀 사이 영웅·펫 중복 불가(장비는 중복 허용). 적군 편성은 읽기 전용.
2. 라운드·턴: 전체 라운드 통산 70턴, 현재 팀 전멸, 2라운드 적군 전멸 시 전투 종료. 1R 클리어 시 누적 턴 수만 이어받고 나머지(아군 쿨타임·버프/디버프·적군 상태·평타 큐)는 전부 초기화해 2팀 vs 2R 적군으로 새 전투. 2R 진입 시 2팀의 [상시]·전투 시작 시 효과가 새로 발동. 광폭화 없음.
3. 보스·면역·HP 하한·점수: 1·2R 메인 보스와 쫄(파괴석) 모두 보스 취급. 모든 적군 행동제어(CC) 면역·처형 면역. 구사황 4종 1·2R과 파괴신 1R은 HP 0이면 정상 사망, 가한 피해량이 점수. 파괴신 2R은 HP 10% 미만으로 내려가지 않고 들어간 피해량이 계속 누적되어 점수.
4. 적군 AI: 우선순위대로 사용 가능한 첫 스킬 사용(쫄은 평타만).
5. 감쇄 겹침(사용자 확정 2026-12-09): 피해 종류 감쇄(물리/마법)와 대상 수 감쇄가 둘 다 맞으면 곱한다 (예: 태오에게 물리 광역기 = 0.1 × 0.1 → 99% 감소).""")]

contents = []  # (id, name, boss, order, rounds)
def basic(target, line):
    return ("basic", "기본 공격", None, f"기본 공격\n{target}\n{line}")
def sk(slot, name, cd, body):
    return (slot, name, cd, f"{name}\n[쿨타임] : {cd}\n{body}")
def passive(name, body):
    return ("passive", name, None, f"{name}\n{body}")
def stats(atk_type, atk, d, hp, spd, extra=None):
    s = {"attackType": atk_type, "atk": atk, "def": d, "hp": hp, "speed": spd, "critRate": 0, "critDamage": 150, "effectHit": 100, "effectResist": 0}
    if extra: s.update(extra)
    return s

# ---------- 태오
def teo_skills(r):
    rl, rd = red_passive("physical", [2,3,4,5])
    if r == 1:
        p = passive("까마귀 눈동자", f"자신\n{rl}\n- 사망 시 불사 상태로 부활 [4턴 지속] (전투당 1회 발동)\n- 불사 발동 시 물리 공격력 증가 [4턴 지속]\n부가효과 상세내용\n{rd}\n- 물리 공격력 증가\n물리 공격력이 250% 증가합니다.")
    else:
        p = passive("까마귀 눈동자", f"자신\n{rl}\n- 치명타 확률 증가 [상시]\n부가효과 상세내용\n{rd}\n- 치명타 확률 증가\n치명타 확률이 25% 증가합니다.")
    return [basic("단일 적군", "- 물리 공격력의 100%만큼 1회 피해"),
            sk("skill1", "흑풍참", 15, "모든 적군\n- 물리 공격력의 130%만큼 1회 관통 피해"),
            sk("skill2", "흑익만월참", 40, "모든 적군\n- 물리 공격력의 65%만큼 2회 피해\n- 대상의 턴제 버프 감소 2턴 [100% 확률]"),
            p]
contents.append(("advent_teo", "파괴의 그림자 · 태오", "태오", 1, [
  dict(round=1, team_speed=29, priority=["흑익만월참", "흑풍참"], units=[
    dict(key="teo", name="태오", role="공격형", level=30, slot=1, row="front", main=True,
         stats=stats("physical", 4282, 962, 1000000, 29), red=red_json("physical", [2,3,4,5]), skills=teo_skills(1))]),
  dict(round=2, team_speed=29, priority=["흑익만월참", "흑풍참"], units=[
    dict(key="teo", name="태오", role="공격형", level=50, slot=1, row="front", main=True,
         stats=stats("physical", 4810, 1061, 5000000, 29), red=red_json("physical", [2,3,4,5]), skills=teo_skills(2))]),
]))

# ---------- 카일
def kyle_skills(r):
    pct = 10 if r == 1 else 20
    rl, rd = red_passive("magic", [2,3,4,5])
    return [basic("단일 적군", "- 물리 공격력의 100%만큼 1회 피해"),
            sk("skill1", "철쇄폭압", 20, f"적군 4명\n- 물리 공격력의 50%만큼 3회 피해\n자신\n- 모든 디버프 해제\n- 해제한 디버프 개수만큼 공격력 증가 1중첩 [최대 10중첩]\n부가효과 상세내용\n- 공격력 증가\n물리 공격력이 {pct}% 증가합니다."),
            sk("skill2", "사슬의 무덤", 20, "모든 적군\n- 물리 공격력의 40%만큼 3회 피해\n- 해당 스킬로 적군 처치 시 100% 위력으로 최대 1회 연속 발동"),
            passive("소검쌍무", f"자신\n{rl}\n부가효과 상세내용\n{rd}")]
contents.append(("advent_kyle", "파괴의 그림자 · 카일", "카일", 2, [
  dict(round=r, team_speed=29, priority=["철쇄폭압", "사슬의 무덤"], units=[
    dict(key="kyle", name="카일", role="공격형", level=lv, slot=1, row="front", main=True,
         stats=stats("physical", a, d, hp, 29), red=red_json("magic", [2,3,4,5]), skills=kyle_skills(r))])
  for r, lv, a, d, hp in [(1, 30, 3576, 1047, 1000000), (2, 50, 4203, 1202, 5000000)]
]))

# ---------- 연희
def yh_skills(r):
    rl, rd = red_passive("physical", [1,2,4,5])
    cd = 100 if r == 1 else 150
    return [basic("적군 2명", "- 마법 공격력의 100%만큼 1회 피해"),
            sk("skill1", "파괴의 손짓", 80, "적군 3명 (후열 우선)\n- 마법 공격력의 43%, 대상 최대 생명력의 6%만큼 3회 피해 (생명력 비례 피해는 시전자 공격력의 100% 제한)\n- 수면 [100% 확률] [2턴 지속]"),
            sk("skill2", "종말의 영면", 15, "모든 적군\n- 마법 공격력의 41%만큼 3회 방어 무시 피해\n부가효과 상세내용\n- 방어 무시\n대상 방어력의 40%를 무시합니다."),
            passive("혜안", f"자신\n{rl}\n- 치명타 피해 증가 [상시]\n부가효과 상세내용\n{rd}\n- 치명타 피해 증가\n치명타 피해가 {cd}% 증가합니다.")]
def stone_skills(kind):
    rl, rd = red_passive(kind, [1,2,4,5])
    return [basic("단일 적군", "- 마법 공격력의 100%만큼 1회 피해"),
            passive("파괴의 조각", f"자신\n{rl}\n부가효과 상세내용\n{rd}")]
def yh_round(r, lv, ya, yd, yhp, sa, shp):
    return dict(round=r, team_speed=87, priority=["파괴의 손짓", "종말의 영면"], units=[
      dict(key="yeonhee", name="연희", role="마법형", level=lv, slot=1, row="front", main=True,
           stats=stats("magic", ya, yd, yhp, 29), red=red_json("physical", [1,2,4,5]), skills=yh_skills(r)),
      dict(key="stone_a", name="연희의 파괴석", role="마법형", level=lv, slot=2, row="back", main=False,
           stats=stats("magic", sa, yd, shp, 29), red=red_json("physical", [1,2,4,5]), skills=stone_skills("physical")),
      dict(key="stone_b", name="연희의 파괴석", role="마법형", level=lv, slot=3, row="back", main=False,
           stats=stats("magic", sa, yd, shp, 29), red=red_json("physical", [1,2,4,5]), skills=stone_skills("physical")),
    ])
contents.append(("advent_yeonhee", "파괴의 그림자 · 연희", "연희", 3, [
  yh_round(1, 30, 3382, 1045, 400000, 3782, 300000),
  yh_round(2, 50, 3921, 1202, 2000000, 4591, 1500000),
]))

# ---------- 카르마
def karma_skills(r):
    pct = 8 if r == 1 else 13
    rl, rd = red_passive("magic", [1,2,4,5])
    ingo = f"- 인고\n방어력이 {pct}% 증가합니다."
    return [basic("단일 적군", "- 마법 공격력의 50%, 방어력의 60%만큼 1회 피해"),
            sk("skill1", "과오의 화옥", 20, f"모든 아군\n- 인고 1중첩 [최대 8중첩]\n적군 3명\n- 마법 공격력의 25%, 방어력의 28%만큼 3회 방어 무시 피해\n부가효과 상세내용\n{ingo}\n- 방어 무시\n대상 방어력의 40%를 무시합니다."),
            sk("skill2", "절망의 폭풍", 15, f"모든 아군\n- 인고 1중첩 [최대 8중첩]\n모든 적군\n- 마법 공격력의 20%, 방어력의 23%만큼 3회 관통 피해\n- 모든 아군의 [인고]를 8개 소모하여 각 공격마다 마법 공격력의 40%, 방어력의 46% 관통 추가 피해\n부가효과 상세내용\n{ingo}"),
            passive("타락한 신선", f"자신\n{rl}\n부가효과 상세내용\n{rd}")]
def karma_round(r, lv, ka, kd, khp, sa, shp):
    return dict(round=r, team_speed=57, priority=["절망의 폭풍", "과오의 화옥"], units=[
      dict(key="karma", name="카르마", role="만능형", level=lv, slot=1, row="front", main=True,
           stats=stats("magic", ka, kd, khp, 19), red=red_json("magic", [1,2,4,5]), skills=karma_skills(r)),
      dict(key="stone_a", name="카르마의 파괴석", role="만능형", level=lv, slot=2, row="back", main=False,
           stats=stats("magic", sa, kd, shp, 19), red=red_json("magic", [1,2,4,5]), skills=stone_skills("magic")),
      dict(key="stone_b", name="카르마의 파괴석", role="만능형", level=lv, slot=3, row="back", main=False,
           stats=stats("magic", sa, kd, shp, 19), red=red_json("magic", [1,2,4,5]), skills=stone_skills("magic")),
    ])
contents.append(("advent_karma", "파괴의 그림자 · 카르마", "카르마", 4, [
  karma_round(1, 30, 3085, 545, 400000, 3782, 300000),
  karma_round(2, 50, 3691, 767, 2000000, 4591, 1500000),
]))

# ---------- 파괴신
def god_skills(r):
    conv = 50 if r == 1 else 30
    kind, label = ("물리", PHYS) if r == 1 else ("마법", MAG)
    return [("basic", "기본 공격", None, "기본 공격\n모든 적군\n- 물리 공격력의 100%만큼 1회 피해\n자신\n- 물리 공격력 증가 1중첩 [최대 10중첩]\n부가효과 상세내용\n- 물리 공격력 증가\n물리 공격력이 10% 증가합니다."),
            sk("skill1", "파괴의 징벌", 35, "모든 적군\n- 물리 공격력의 57%만큼 3회 방어 무시 피해\n부가효과 상세내용\n- 방어 무시\n대상 방어력의 40%를 무시합니다."),
            sk("skill2", "파괴의 손길", 72, f"모든 적군\n- 물리 공격력의 50%만큼 1회 피해\n- 생명력 전환 {conv}%"),
            sk("skill3", "멸망의 빛", 60, "적군 3명\n- 물리 공격력의 300%만큼 1회 피해"),
            passive("파괴의 의지", f"자신\n- {kind} 감쇄 [상시]\n부가효과 상세내용\n- {kind} 감쇄\n{label}")]
contents.append(("advent_god", "멸망의 시작 · 파괴신", "파괴신", 5, [
  dict(round=1, team_speed=100, priority=["파괴의 징벌", "파괴의 손길", "멸망의 빛"], rules={"killable": True}, units=[
    dict(key="god", name="파괴신", role="만능형", level=30, slot=1, row="front", main=True,
         stats=stats("physical", 4066, 1510, 1000000, 100), red={"physicalPct": 90}, skills=god_skills(1))]),
  dict(round=2, team_speed=100, priority=["파괴의 징벌", "파괴의 손길", "멸망의 빛"], rules={"hpFloorRatio": 0.10, "killable": False}, units=[
    dict(key="god", name="파괴신", role="만능형", level=50, slot=1, row="front", main=True,
         stats=stats("physical", 4231, 1733, 5000000, 100), red={"magicPct": 90}, skills=god_skills(2))]),
]))

out = ["-- 0070_seed_pve_advent: 강림원정대(구사황 태오·카일·연희·카르마 + 파괴신) 1·2라운드 적군 스펙·스킬 원문 (docs/PVE_ADVENT_SPEC.md, 2026-12-09)",
       "-- 다시 실행해도 같은 결과가 되도록 advent 데이터만 지우고 다시 넣는다. micro_ops_json 은 엔진 구현 때 채움(지금은 '[]')",
       "DELETE FROM `pve_enemy_skills` WHERE `enemy_id` IN (SELECT e.`id` FROM `pve_enemies` e JOIN `pve_rounds` r ON e.`round_id` = r.`id` JOIN `pve_contents` c ON r.`content_id` = c.`id` WHERE c.`mode_id` = 'advent');",
       "DELETE FROM `pve_enemies` WHERE `round_id` IN (SELECT r.`id` FROM `pve_rounds` r JOIN `pve_contents` c ON r.`content_id` = c.`id` WHERE c.`mode_id` = 'advent');",
       "DELETE FROM `pve_rounds` WHERE `content_id` IN (SELECT `id` FROM `pve_contents` WHERE `mode_id` = 'advent');",
       "DELETE FROM `pve_contents` WHERE `mode_id` = 'advent';",
       "DELETE FROM `pve_modes` WHERE `id` = 'advent';"]
for mid, name, rules, text in modes:
    out.append(f"INSERT INTO `pve_modes` (`id`,`name`,`rules_json`,`rules_text`,`notes`,`updated_at`) VALUES ({q(mid)},{q(name)},{q(J(rules))},{q(text)},'',{q(NOW)});")
for cid, name, boss, order, rounds in contents:
    out.append(f"INSERT INTO `pve_contents` (`id`,`mode_id`,`name`,`boss_name`,`sort_order`,`notes`,`updated_at`) VALUES ({q(cid)},'advent',{q(name)},{q(boss)},{order},'',{q(NOW)});")
    for rd in rounds:
        rid = f"{cid}_r{rd['round']}"
        rules = {"hpFloorRatio": None, "killable": True}; rules.update(rd.get("rules", {}))
        out.append(f"INSERT INTO `pve_rounds` (`id`,`content_id`,`round_no`,`team_speed`,`skill_priority_json`,`rules_json`,`notes`,`updated_at`) VALUES ({q(rid)},{q(cid)},{rd['round']},{rd['team_speed']},{q(J(rd['priority']))},{q(J(rules))},'',{q(NOW)});")
        for i, u in enumerate(rd["units"]):
            eid = f"{rid}_{u['key']}"
            s = u["stats"]
            note = ""
            out.append("INSERT INTO `pve_enemies` (`id`,`round_id`,`unit_key`,`name`,`role`,`level`,`slot`,`row`,`is_main_boss`,`is_boss`,`attack_type`,`atk`,`def`,`hp`,`speed`,`crit_rate`,`crit_damage`,`effect_hit`,`effect_resist`,`extra_stats_json`,`reduction_json`,`immunities_json`,`hp_floor_ratio`,`image_path`,`sort_order`,`notes`,`updated_at`) VALUES (" +
                ",".join([q(eid), q(rid), q(u["key"]), q(u["name"]), q(u["role"]), str(u["level"]), str(u["slot"]), q(u["row"]), q(u["main"]), "1", q(s["attackType"]),
                          str(s["atk"]), str(s["def"]), str(s["hp"]), str(s["speed"]), str(s["critRate"]), str(s["critDamage"]), str(s["effectHit"]), str(s["effectResist"]),
                          "'{}'", q(J(u["red"])), q(J(["cc", "execute"])), q(rules["hpFloorRatio"]) if u["main"] else "NULL", "''", str(i + 1), q(note), q(NOW)]) + ");")
            for j, (slot, sname, cd, text) in enumerate(u["skills"]):
                pri = rd["priority"].index(sname) + 1 if sname in rd["priority"] else None
                out.append("INSERT INTO `pve_enemy_skills` (`id`,`enemy_id`,`slot`,`name`,`cooldown`,`priority`,`raw_text`,`micro_ops_json`,`ops_status`,`sort_order`,`notes`,`updated_at`) VALUES (" +
                    ",".join([q(f"{eid}_{slot}"), q(eid), q(slot), q(sname), q(cd), q(pri), q(text), "'[]'", "'pending'", str(j + 1), q(SKILL_NOTES.get(sname, "")), q(NOW)]) + ");")
import os
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "drizzle", "0070_seed_pve_advent.sql"), "w", encoding="utf-8").write("\n".join(out) + "\n")
print(len(out))
