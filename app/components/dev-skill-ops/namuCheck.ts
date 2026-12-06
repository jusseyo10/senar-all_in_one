/**
 * 나무위키 원문 대조 상태 (형태 id 단위)
 * - 2026-12-05 전체 151형태(스킬 626개)를 나무위키 스킬 표(부가효과 상세 펼침)와 대조: 같음 578 · 나무위키에 더 있음 28 → 0042, 13절 23명 다른 곳 → 0041
 * - 각성 6영웅(실베스타·델론즈·아일린·헤브니아·헬레니아·클레미스)은 2026-12-05 나무위키 '/각성' 문서로 다시 받음(0031), 2026-12-06 초월 합쳐진 값 분리(0049)
 * 여기 적힌 형태만 대조를 못 했거나 DB 를 그대로 둔 것. 나머지는 대조 완료.
 */
export type NamuState = { ok: false; short: string; why: string } | { ok: "kept"; short: string; why: string };

export const NAMU_UNCHECKED: Record<string, NamuState> = {
  "kr-bael-6": { ok: false, short: "나무위키 대조 X", why: "나무위키에 6성 문서가 없음 (404)" },
  "kr-eve-6": { ok: false, short: "나무위키 대조 X", why: "나무위키에 6성 문서가 없음 (404)" },
  "kr-judas-6성": { ok: false, short: "나무위키 대조 X", why: "나무위키에 6성 문서가 없음 (404), DB 원문도 비어 있음" },
  "101206-6": { ok: "kept", short: "나무위키 다름·DB 유지", why: "나무위키가 옛 표기('마력 결속') → DB 최신 표기 유지" },
  "kr-giyu-6성": { ok: "kept", short: "나무위키 다름·DB 유지", why: "DB 에 방호 설명이 더 있어 DB 유지" },
  "kr-giyu-각성": { ok: "kept", short: "나무위키 다름·DB 유지", why: "DB 에 방호 설명이 더 있어 DB 유지" },
};

export const namuStateOf = (formId: string): NamuState | undefined => NAMU_UNCHECKED[formId];
