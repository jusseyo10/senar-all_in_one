-- 덱 프리셋 운영 기반 (사용자 2026-12-10):
--  · 기본 프리셋(base) = 개발자가 넣은 것, 시뮬레이터에서 수정·덮어쓰기·삭제 잠금. 이 SQL 전에 있던 덱은 전부 base
--  · 개인 프리셋(personal) = 사용자가 시뮬레이터에서 추가한 것, 편집 가능
--  · 커뮤니티 공유(community) = 나중에 공유용. 받아 갈 때는 원본 대신 속성만 복사해 personal 로 저장, source_deck_id 에 원본 id
--  · 원본에는 copy_count(복사 횟수)와 deck_ratings(별점·코멘트)가 쌓임 (지금은 칸만 준비)
-- 열 추가는 이미 있으면 실패하므로 start-local 에서 allowFail
ALTER TABLE decks ADD COLUMN preset_kind TEXT NOT NULL DEFAULT 'base';
ALTER TABLE decks ADD COLUMN source_deck_id TEXT NOT NULL DEFAULT '';
ALTER TABLE decks ADD COLUMN copy_count INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS deck_ratings (
  id TEXT PRIMARY KEY,
  deck_id TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  stars INTEGER NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_deck_ratings_deck ON deck_ratings(deck_id);
