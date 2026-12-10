-- 0075 가 기존 덱을 전부 base(기본, 잠금)로 둔 탓에, 그 전에 시뮬레이터 '프리셋 추가'로 직접 넣은 프리셋까지 잠김 (사용자 2026-12-10 16:25Z)
-- 시뮬레이터 추가 id = deck_<ms>_<n> (덱 편성 탭 = deck_<ms>, 시드 = serab_* 등) → 이 모양만 personal 로
UPDATE decks SET preset_kind = 'personal' WHERE preset_kind = 'base' AND id GLOB 'deck_[0-9]*_[0-9]*';
