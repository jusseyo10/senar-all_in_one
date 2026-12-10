/**
 * 펫 사진 크롭(인게임 펫 도감 카드와 같은 범위) — 펫 사진이 나오는 모든 칸이 이 함수로 그림 경로를 고른다.
 * /image/pet_clean_pet_N.png → /image/pet_crop/pet_N.webp (있을 때만). 크롭이 없는 펫은 원본 경로 그대로.
 * 크롭 범위: 사용자 인게임 펫 도감 캡처(2026-12-09)의 카드 그림 위쪽 정사각형과 원본을 대조해 펫마다 맞춤.
 */
const PET_CROP_IDS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);

export function petCropSrc(imagePath: string | null | undefined): string {
  if (!imagePath) return "";
  const m = imagePath.match(/\/image\/pet_clean_pet_(\d+)\.png$/);
  if (m && PET_CROP_IDS.has(Number(m[1]))) return `/image/pet_crop/pet_${m[1]}.webp`;
  return imagePath;
}

export function hasPetCrop(imagePath: string | null | undefined): boolean {
  return !!imagePath && petCropSrc(imagePath) !== imagePath;
}
