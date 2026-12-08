-- 0068: 아일린 각성 패시브 이름·원문 첫 줄 복구 (로컬 DB 에서 2026-12-04 편집 때 첫 줄 '불꽃의 화신' 이 빠져 이름이 '모든 아군' 이 됨)
-- 시드는 정상이라 깨진 DB 에만 적용됨 (조건: 이름이 '모든 아군' 일 때만)
UPDATE hero_skills
SET raw_excerpt = '불꽃의 화신' || char(10) || raw_excerpt,
    name = '불꽃의 화신'
WHERE id = '100596-awakened-passive' AND name = '모든 아군' AND substr(raw_excerpt, 1, 5) = '모든 아군';
