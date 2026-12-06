-- Micro-Op 를 새 분해기 op 로 바꾸기 전 값을 남겨 두는 칸 (0040 에서 채움)
ALTER TABLE hero_skills ADD COLUMN micro_ops_prev_json TEXT;
