/**
 * 영웅·펫 아이콘 공용 조각 (사용자 2026-12-10).
 * React(HeroIcon·TranscendStars)와 HTML 문자열로 그리는 화면(도감·스탯 DB encyclopediaEngine)이 같은 모양을 쓰도록
 * 그림 규칙을 여기 한 곳에 둠.
 *
 * 기본 = 크롭 사진 + 직접 그린 반짝이. 추가 옵션 = 직접 그린 등급 배경 · 별 줄 · 이름 띠.
 */

export type SparkTone = "purple" | "orange";

/** 등급 → 반짝이 색 (구세나 = 보라, 전설 스페셜 = 주황, 나머지 없음) */
export function sparkToneOf(rarityLabel: string | null | undefined): SparkTone | null {
  if (rarityLabel === "구세나") return "purple";
  if (rarityLabel === "전설 스페셜") return "orange";
  return null;
}

/** 반짝이 뒤 오른쪽 위 은은한 빛 색 */
export const SPARK_GLOW: Record<SparkTone, string> = {
  purple: "rgba(175,120,255,.62)",
  orange: "rgba(255,160,90,.55)",
};

/** 반짝이 마스크 (오른쪽 위에서 멀어질수록 사라짐) */
export const SPARK_MASK = "radial-gradient(circle at 80% 20%,#000 0%,#000 30%,transparent 62%)";

/** 직접 그린 반짝이 SVG (Hero_L2_SP1 주황 / SP2 보라 대체) — 모서리 빛 + 가는 테두리 빛 + 조각 + 4갈래 별 */
export function drawnSparkleSvg(tone: SparkTone): string {
  const P = tone === "purple";
  const id = `dhs-${tone}`;
  const main = P ? "#c77dff" : "#ff9a3c";
  const deep = P ? "#7b2fd0" : "#c2410c";
  const edge = P ? "#f5d0ff" : "#ffe0b0";
  const shards: [number, number, number, number, number, number][] = [
    [62, 18, 80, 12, 70, 30],
    [74, 30, 90, 26, 82, 44],
    [52, 8, 64, 4, 58, 20],
    [84, 50, 94, 46, 90, 60],
  ];
  return (
    `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style="display:block">` +
    `<defs>` +
    `<radialGradient id="${id}-g" cx="1" cy="0" r="1"><stop offset="0" stop-color="${main}" stop-opacity=".95"/><stop offset=".35" stop-color="${deep}" stop-opacity=".6"/><stop offset=".75" stop-color="${deep}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${id}-t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${edge}" stop-opacity="0"/><stop offset="1" stop-color="${edge}" stop-opacity="1"/></linearGradient>` +
    `<linearGradient id="${id}-r" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${edge}" stop-opacity="0"/><stop offset="1" stop-color="${edge}" stop-opacity="1"/></linearGradient>` +
    `</defs>` +
    `<rect x="0" y="0" width="100" height="100" fill="url(#${id}-g)"/>` +
    `<rect x="18" y="1" width="80" height="2.2" rx="1" fill="url(#${id}-t)"/>` +
    `<rect x="96.8" y="2" width="2.2" height="76" rx="1" fill="url(#${id}-r)"/>` +
    shards.map((t, i) => `<polygon points="${t[0]},${t[1]} ${t[2]},${t[3]} ${t[4]},${t[5]}" fill="#fff" opacity="${(0.28 - i * 0.04).toFixed(2)}"/>`).join("") +
    `<circle cx="86" cy="13" r="9.5" fill="none" stroke="${edge}" stroke-width="1.6" opacity=".9"/>` +
    `<path d="M86 2 L88.2 10.8 L97 13 L88.2 15.2 L86 24 L83.8 15.2 L75 13 L83.8 10.8 Z" fill="#fff"/>` +
    `<circle cx="86" cy="13" r="2.2" fill="${main}"/>` +
    `</svg>`
  );
}

/** 직접 그린 등급 배경 (장비 칸 주황 무늬와 같은 것). 희귀(rc<4) = 파랑 */
export function heroIngameBgSrc(rarityCode?: number): string {
  return rarityCode !== undefined && rarityCode < 4 ? "/sim-ui/drawn/herobg-blue.png" : "/sim-ui/drawn/herobg-orange.png";
}

const STAR_DIR = "/sim-ui/hero-info/";

/**
 * 별 6개 줄의 별 종류 (인게임 규칙).
 * 초월 1~6 = 파란 테두리 별(2) 개수, 7~12 = 앞에서부터 붉은 테두리 별(3) 개수 + 6, 나머지는 테두리 없는 별(1).
 */
export function starKinds(transcendence: number): Array<1 | 2 | 3> {
  const t = Math.max(0, Math.min(12, transcendence || 0));
  const red = Math.max(0, t - 6);
  const blue = t > 6 ? 6 - red : t;
  return Array.from({ length: 6 }, (_, i) => (i < red ? 3 : i < red + blue ? 2 : 1) as 1 | 2 | 3);
}

/** 별 그림 경로 (각성 = 보라 별 사본) */
export function starSrc(kind: 1 | 2 | 3, awakened: boolean): string {
  return `${STAR_DIR}${awakened ? "Atl_Symbol_Star_awk_M0" : "Atl_Symbol_Star_M0"}${kind}.png`;
}

/** 별끼리 겹치는 폭 (인게임 실측: 간격 = 별 폭의 0.72) */
export function starOverlap(size: number): number {
  return Math.round(size * 0.32 * 10) / 10;
}

/** 별 줄 띠 높이(px) — 별 크기 + 1 */
export function starBandHeight(starSize: number): number {
  return starSize + 1;
}

/** HTML 문자열용 별 줄 검은 띠 (도감·스탯 DB 같이 문자열로 그리는 화면) */
export function starBandHtml(transcendence: number, awakened: boolean, starSize = 13): string {
  const ov = starOverlap(starSize);
  const stars = starKinds(transcendence)
    .map(
      (k, i) =>
        `<img src="${starSrc(k, awakened)}" alt="" draggable="false" style="width:${starSize}px;height:${starSize}px;flex:none;margin-left:${i > 0 ? -ov : 0}px">`
    )
    .join("");
  return `<div class="hstars" title="${transcendence}초월${awakened ? " · 각성" : ""}" style="height:${starBandHeight(starSize)}px;background:rgba(0,0,0,.95);display:flex;align-items:center;justify-content:center;pointer-events:none">${stars}</div>`;
}
