-- 세랩 길드전 덱(0020)에 채워 넣은 기본 장비 세트 번호가 이름과 한 칸씩 어긋나 있던 것을 바로잡는다.
-- 이름은 맞고 번호만 틀렸음: 추적자 4세트 = set_2 (set_3 성기사로 들어가 있었음), 수문장 4세트 = set_4 (set_5 수호자로 들어가 있었음).
-- 처음 들여온 그대로인 칸(이름·번호가 붙어 있는 원래 문자열)만 바꾸므로, 포털에서 다시 고른 세트는 건드리지 않는다.
UPDATE decks SET
  slots_json = REPLACE(REPLACE(slots_json,
    '"gearSet": "추적자 4세트", "set1Id": "set_3", "set2Id": "set_3"',
    '"gearSet": "추적자 4세트", "set1Id": "set_2", "set2Id": "set_2"'),
    '"gearSet": "수문장 4세트", "set1Id": "set_5", "set2Id": "set_5"',
    '"gearSet": "수문장 4세트", "set1Id": "set_4", "set2Id": "set_4"'),
  teams_json = REPLACE(REPLACE(teams_json,
    '"gearSet": "추적자 4세트", "set1Id": "set_3", "set2Id": "set_3"',
    '"gearSet": "추적자 4세트", "set1Id": "set_2", "set2Id": "set_2"'),
    '"gearSet": "수문장 4세트", "set1Id": "set_5", "set2Id": "set_5"',
    '"gearSet": "수문장 4세트", "set1Id": "set_4", "set2Id": "set_4"')
WHERE id LIKE 'serab_gw_%';
