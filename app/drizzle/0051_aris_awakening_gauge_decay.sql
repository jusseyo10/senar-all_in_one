-- 아리스 각성 패시브 '위태로운 공존': 인게임 정보 화면의 각성 게이지 감소 25 (사용자 스크린샷 2026-12-06)
-- 엔진은 이 줄을 읽어 켜진 동안 자기 기본 공격 차례마다 게이지를 25 깎는다 (없으면 각성 게이지의 33%)
UPDATE hero_skills SET raw_excerpt = REPLACE(raw_excerpt, '[각성 게이지] : 75', '[각성 게이지] : 75' || char(10) || '[각성 게이지 감소] : 25') WHERE id = '101826-awakened-awakening' AND raw_excerpt NOT LIKE '%게이지 감소]%';
