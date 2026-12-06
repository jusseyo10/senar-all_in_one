-- 효과 사전 sub-op (사용자 결정 2026-12-05): 효과가 실제로 하는 일(스탯·엔진 규칙)과 사전 기본값
-- sub_ops_json = { subOps: EffectSubOp[], samples, variants, auto } (lib/simulator/effectSubOps.ts)
-- sub_ops_dirty = 1 이면 포털에서 고친 값 → 자동 채움(0047 재생성)이 건드리지 않음
ALTER TABLE effects ADD COLUMN sub_ops_json TEXT;
ALTER TABLE effects ADD COLUMN sub_ops_dirty INTEGER NOT NULL DEFAULT 0;
