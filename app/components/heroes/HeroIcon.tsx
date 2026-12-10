"use client";

import React, { useEffect, useState } from "react";
import { DrawnHeroSparkle, useSparkMode } from "@/components/decks/DrawnDecor";
import TranscendStars from "@/components/heroes/TranscendStars";
import { heroIngameBgSrc, SPARK_GLOW, SPARK_MASK, sparkToneOf, starBandHeight } from "@/components/heroes/heroIconParts";

/**
 * 영웅·펫 아이콘 공용 부품 모음 (사용자 2026-12-10).
 * 기본 = 크롭 초상화 + 직접 그린 반짝이. 옵션 = 속성 아이콘 · 직접 그린 등급 배경 · 별 줄 · 레벨 · 이름 띠.
 * 그림 규칙(반짝이 SVG·별 종류·배경)은 heroIconParts.ts 한 곳 — 도감 문자열 화면(encyclopediaEngine cardHTML)도 같은 것을 씀.
 */

const A = "/encyclopedia/assets/";
export const HERO_ROLE_ICONS: Record<string, string> = {
  공격형: A + "role-attack.webp",
  만능형: A + "role-universal.webp",
  마법형: A + "role-magic.webp",
  지원형: A + "role-support.webp",
  방어형: A + "role-defense.webp",
};

interface PortraitMap {
  hero: Record<string, string>;
  form: Record<string, string>;
}

let portraitCache: PortraitMap | null = null;
let portraitPromise: Promise<PortraitMap> | null = null;

function loadPortraits(): Promise<PortraitMap> {
  if (portraitCache) return Promise.resolve(portraitCache);
  if (!portraitPromise) {
    portraitPromise = fetch("/encyclopedia/portraits.json")
      .then((r): Promise<Partial<PortraitMap>> | Partial<PortraitMap> => (r.ok ? r.json() : { hero: {}, form: {} }))
      .catch((): Partial<PortraitMap> => ({ hero: {}, form: {} }))
      .then((d: Partial<PortraitMap>) => {
        portraitCache = { hero: d.hero || {}, form: d.form || {} };
        return portraitCache;
      });
  }
  return portraitPromise;
}

/** 크롭 초상화 표 (/encyclopedia/portraits.json → 그림은 /image/hero_crop/). 처음엔 null. */
export function useHeroPortraits(): PortraitMap | null {
  const [p, setP] = useState<PortraitMap | null>(portraitCache);
  useEffect(() => {
    if (portraitCache) return;
    let alive = true;
    loadPortraits().then((d) => alive && setP(d));
    return () => {
      alive = false;
    };
  }, []);
  return p;
}

/**
 * 영웅 id(·형태 id)로 도감 크롭 초상화 경로를 고름. 크롭이 없으면 fallback(원본 그림).
 * 원본 512px 그림은 전신이라 작은 칸에 그대로 넣으면 이브·바엘처럼 얼굴 위주 그림과 크기가 안 맞음 → 항상 이걸 거쳐서 씀.
 */
export function heroPortraitSrc(
  portraits: PortraitMap | null,
  heroId: string | null | undefined,
  fallback?: string | null,
  formId?: string | null
): string {
  if (portraits && formId && portraits.form[formId]) return portraits.form[formId];
  if (portraits && heroId && portraits.hero[heroId]) return portraits.hero[heroId];
  // 표를 아직 못 받았으면 원본 대신 잠깐 비워 둠(원본 → 크롭으로 튀는 것 방지)
  if (!portraits) return "";
  return fallback || "";
}

/** 도감과 같은 크롭 초상화 <img>. 덱 편성·효과 사전 등 작은 영웅 칸용 */
export function HeroPortraitImg({
  heroId,
  formId,
  fallback,
  alt,
  className,
  draggable,
}: {
  heroId: string | null | undefined;
  formId?: string | null;
  fallback?: string | null;
  alt?: string;
  className?: string;
  draggable?: boolean;
}) {
  const portraits = useHeroPortraits();
  const src = heroPortraitSrc(portraits, heroId, fallback, formId);
  if (!src) return <span className={className} />;
  return <img src={src} alt={alt ?? ""} className={className} draggable={draggable} />;
}

/**
 * 영웅 id 를 모르고 원본 그림 경로만 있을 때(전투 엔진 유닛 등) 같은 크롭 초상화를 찾음.
 * /image/101906.png → hero 101906, /image/namu_kr-eve-awk.webp → hero kr-eve
 */
export function heroPortraitSrcByImage(portraits: PortraitMap | null, imagePath: string | null | undefined): string {
  if (!imagePath) return "";
  if (!portraits) return "";
  const m = imagePath.match(/\/image\/(?:namu_)?([0-9]{6}|kr-[a-z]+)(?:-awk)?\.(?:png|webp|jpg)$/);
  if (m && portraits.hero[m[1]]) return portraits.hero[m[1]];
  return imagePath;
}

/** 원본 그림 경로만 아는 곳(시뮬레이터 유닛·타임라인)용 크롭 초상화 <img> */
export function UnitPortraitImg({
  imagePath,
  alt,
  className,
  draggable,
}: {
  imagePath: string | null | undefined;
  alt?: string;
  className?: string;
  draggable?: boolean;
}) {
  const portraits = useHeroPortraits();
  const src = heroPortraitSrcByImage(portraits, imagePath);
  if (!src) return <span className={className} />;
  return <img src={src} alt={alt ?? ""} className={className} draggable={draggable} />;
}

export interface HeroIconProps {
  name: string;
  role: string;
  rarityLabel: string;
  /** 크롭 초상화(없으면 원본 그림) */
  img: string;
  className?: string;
  /** false 면 사진 칸이 정사각형 고정 대신 남은 높이를 채움 (사진은 가운데 기준으로 잘림) */
  square?: boolean;
  /** 작은 칸(편성 슬롯 등)용 역할형 아이콘 크기 */
  /** @deprecated 크기는 폭 비율로 자동 */
  small?: boolean;
  /** 옵션: 직접 그린 등급 배경(주황 / 희귀 파랑). 없으면 밝은 회색 (도감·Dev 화면) */
  bg?: boolean;
  /** @deprecated bg 와 같음 */
  ingameBg?: boolean;
  /** 등급 코드 (4 미만 = 희귀 → 파랑 배경) */
  rarityCode?: number;
  /** 옵션: 사진 아래 별 6개 줄 (초월 수). undefined 면 별 줄 없음 */
  stars?: number;
  /** 각성 형태면 보라 별 */
  awakened?: boolean;
  /** 별 한 개 크기(px), 기본 13 */
  /** @deprecated 별 크기는 폭 비율로 자동 */
  starSize?: number;
  /** 옵션: 맨 아래 이름 띠 (true = name, 문자열 = 그 글자) */
  nameBand?: boolean | string;
  /** 옵션: 속성(역할형) 아이콘 — 사진 왼쪽 아래 */
  roleIcon?: boolean;
  /** 옵션: 레벨 (인게임 목록처럼 사진 오른쪽 아래, 별 줄 바로 위) */
  level?: number;
  /** 사진 칸 위에 덧붙일 것 (편성 표시 등) */
  children?: React.ReactNode;
}

export { heroIngameBgSrc };

/**
 * 영웅·펫 아이콘 공용 부품 (사용자 2026-12-10).
 * 기본 = 크롭 사진 + 직접 그린 반짝이. 옵션 = 속성 아이콘(roleIcon) · 등급 배경(bg) · 별 줄(stars) · 레벨(level) · 이름 띠(nameBand).
 * 초월 pill(6초) 은 없앰 → 초월은 별 줄로만 보여 줌.
 */
export default function HeroIcon({
  name,
  role,
  rarityLabel,
  img,
  className,
  square = true,
  bg,
  ingameBg,
  rarityCode,
  stars,
  awakened = false,
  nameBand,
  roleIcon: showRole = false,
  level,
  children,
}: HeroIconProps) {
  const useBg = bg ?? ingameBg ?? false;
  const roleIcon = showRole ? HERO_ROLE_ICONS[role] : undefined;
  const hasStars = stars !== undefined;
  const hasName = Boolean(nameBand);
  const overlap = hasStars && hasName;
  // 아래쪽 띠 위로 속성 아이콘·레벨을 올릴 높이 (카드 폭 비율)
  const lift = overlap ? CARD.roleLift : 0;
  // 속성 아이콘 = 인게임 목록 실측(사용자 09:03Z): 카드 왼쪽 끝에 거의 붙고, 아래 끝이 별 가운데에서 0.094W 위 (별 바로 위)
  const roleBottom = overlap ? CARD.roleBottomOverStars : hasStars ? 0.015 : 0.02;
  const photo = (
    <HeroPhoto
      name={name}
      rarityLabel={rarityLabel}
      img={img}
      bg={useBg}
      rarityCode={rarityCode}
      className={!hasStars && !hasName ? `${square ? "aspect-square" : ""} ${className ?? ""}` : square ? "w-full shrink-0" : "w-full flex-1 min-h-0"}
      style={
        !hasStars && !hasName
          ? { containerType: "inline-size" }
          : square
          ? { height: cq(overlap || hasName ? CARD.photoH : 1) }
          : undefined
      }
    >
      {roleIcon && (
        <img
          src={roleIcon}
          alt={role}
          title={role}
          draggable={false}
          className="absolute pointer-events-none"
          style={{ left: cq(CARD.roleLeft), bottom: cq(roleBottom), width: cq(CARD.roleW) }}
        />
      )}
      {level !== undefined && (
        <span
          className="absolute pointer-events-none font-black leading-none text-white"
          style={{
            right: cq(0.05),
            bottom: cq(0.04 + lift),
            fontSize: cq(CARD.levelFont),
            textShadow: "0 0 2px #000,0 0 2px #000,0 1px 2px #000",
          }}
        >
          <span style={{ fontSize: "0.75em", marginRight: "0.08em" }}>Lv.</span>
          {level}
        </span>
      )}
      {children}
    </HeroPhoto>
  );
  if (!hasStars && !hasName) return photo;
  return (
    <div className={`relative flex flex-col overflow-hidden ${className ?? ""}`} style={{ containerType: "inline-size" }}>
      {photo}
      {hasStars && !overlap && <StarBand transcendence={stars!} awakened={awakened} />}
      {hasName && <NameBand text={typeof nameBand === "string" ? nameBand : name} />}
      {overlap && <OverlapStars transcendence={stars!} awakened={awakened} />}
    </div>
  );
}

/**
 * 모든 요소 크기 = 아이콘 폭(W)에 대한 비율 (사용자 2026-12-10 08:53Z).
 * 사진+반짝이 기본에 속성·레벨·별·이름 띠를 붙인 뒤, 아이콘 전체 크기만 바꾸면 비율이 그대로 유지되도록
 * 아이콘 바깥 칸을 CSS 컨테이너(container-type: inline-size)로 두고 cqw(컨테이너 폭 1%) 단위로 그림.
 */
export function cq(fractionOfWidth: number): string {
  return `${Math.round(fractionOfWidth * 100 * 1000) / 1000}cqw`;
}

/**
 * 아이콘 바깥에 붙는 버튼·배지(돋보기·펫 설정·보스/쫄·3강·속공 등)도 아이콘 폭 비율로 (사용자 2026-12-10 09:06Z).
 * 바깥 칸(아이콘과 같은 폭)을 컨테이너로 두고 cq() 로 그림. 기준 = 편성 판 66px 칸의 24px 돋보기.
 */
export const ICON_ATTACH = {
  /** 모서리 원형 버튼(돋보기·설정) 지름 */
  btn: 24 / 66,
  /** 버튼 안 그림 */
  btnGlyph: 15 / 66,
  /** 버튼이 모서리 밖으로 나가는 정도 (음수 = 바깥) */
  btnOffset: -4 / 66,
  /** 사진 위 작은 배지 글씨(3강·보스·쫄·속공·각) */
  badgeFont: 0.125,
  /** 배지 모서리 여백 */
  badgeInset: 0.03,
} as const;

/** 아이콘 바깥 칸: 폭 고정 + 컨테이너 (안의 cq() 가 이 폭 기준) */
export const iconContainerStyle = { containerType: "inline-size" } as const;

/** 오른쪽 위 모서리 원형 버튼 위치·크기 */
export function cornerButtonStyle(): React.CSSProperties {
  return {
    top: cq(ICON_ATTACH.btnOffset),
    right: cq(ICON_ATTACH.btnOffset),
    width: cq(ICON_ATTACH.btn),
    height: cq(ICON_ATTACH.btn),
  };
}

/** 왼쪽/오른쪽 위 작은 배지 위치·글씨 */
export function cornerBadgeStyle(side: "left" | "right" = "left"): React.CSSProperties {
  return { top: cq(ICON_ATTACH.badgeInset), [side]: cq(ICON_ATTACH.badgeInset), fontSize: cq(ICON_ATTACH.badgeFont) };
}

/**
 * 인게임 영웅·펫 목록 카드 비율 (2026-12-10 인게임 129% 확대 캡처 재실측, 쥬리 카드 폭 W = 132px 기준).
 * - 별 간격은 예전 목업 그대로 = 별 크기의 0.72 (서로 살짝 겹침, 사용자 08:32Z). 간격을 벌려 폭을 채우지 않음
 * - 별 줄 폭 = 0.92W (인게임 별 줄 = 카드 폭의 약 0.89~0.93) → 별 크기 = 0.92W / (1 + 5×0.72)
 * - 이름 띠 위 끝 = 별 가운데 (사용자 08:43Z). 카드 위 ~ 별 가운데 = 0.97W(사진), 별 가운데 ~ 카드 아래 = 0.29W(띠)
 *   → 카드 세로 1.26W
 * - 이름 글씨 가운데 = 띠 위 끝에서 0.165W 아래, 글씨 크기 ≈ 0.155W
 * - 별만 쓰는 칸(편성 칸 등)의 별 띠 = 별 크기 + 약간 (검은 띠)
 */
const STAR = 0.92 / 4.6;
export const CARD = {
  photoH: 0.97,
  bandH: 0.29,
  starSize: STAR,
  starPitch: STAR * 0.72,
  // 별 그림의 보이는 부분 = 위 6/46 ~ 아래 42/46 → 보이는 가운데는 그림 위에서 24/46
  starBottom: 0.29 - STAR * (22 / 46),
  nameFont: 0.155,
  nameLine: 0.155 * 1.35,
  namePadTop: 0.165 - (0.155 * 1.35) / 2,
  starBandH: STAR * 1.06,
  levelFont: 0.15,
  radius: 0.1,
  /** 레벨을 별 위로 올릴 높이 (사진 아래 기준, 별이 띠 위로 나온 만큼) */
  roleLift: STAR * (18 / 46) + 0.01,
  /** 속성 아이콘 (인게임 실측: 왼쪽 0.01W, 폭 0.22W, 아래 끝 = 별 가운데 위 0.094W) */
  roleLeft: 0.01,
  roleW: 0.22,
  roleBottomOverStars: 0.094,
};

/** 예전 px 기준 호출용 (카드 폭 w px) */
export function listCardMetrics(w: number) {
  return {
    photoH: Math.round(w * CARD.photoH),
    bandH: Math.round(w * CARD.bandH),
    starSize: w * CARD.starSize,
    starPitch: w * CARD.starPitch,
    starBottom: w * CARD.starBottom,
    fontSize: Math.round(w * CARD.nameFont * 10) / 10,
    radius: Math.round(w * CARD.radius),
    roleLift: Math.round(w * CARD.roleLift),
  };
}

/**
 * 이름 띠 위에 얹히는 별 줄 (부모가 container + relative, 맨 아래가 NameBand 일 때).
 * 인게임 영웅·펫 목록 모양. 별 뒤에 띠 없음.
 */
export function OverlapStars({ transcendence, awakened = false }: { transcendence: number; awakened?: boolean }) {
  return (
    <span
      className="absolute inset-x-0 flex justify-center pointer-events-none z-[1]"
      style={{ bottom: cq(CARD.starBottom), filter: "drop-shadow(0 1px 1px rgba(0,0,0,.6))" }}
    >
      <TranscendStars transcendence={transcendence} awakened={awakened} size={CARD.starSize * 100} pitch={CARD.starPitch * 100} unit="cqw" className="" />
    </span>
  );
}

/** 사진 칸: 크롭 사진 + 직접 그린 반짝이 (+ 옵션 배경). 펫 칸도 이걸 씀 */
export function HeroPhoto({
  name,
  rarityLabel,
  img,
  bg = false,
  rarityCode,
  className,
  imgStyle,
  style,
  children,
}: {
  name: string;
  rarityLabel?: string | null;
  img: string;
  bg?: boolean;
  rarityCode?: number;
  className?: string;
  /** 사진 위치를 바꿀 때 (펫 크롭 등) */
  imgStyle?: React.CSSProperties;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}) {
  const sparkMode = useSparkMode();
  const tone = sparkMode === "none" ? null : sparkToneOf(rarityLabel);
  const clientSpark = tone === "purple" ? A + "sparkle-legend.png" : A + "sparkle-special.webp";
  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{ background: bg ? `url("${heroIngameBgSrc(rarityCode)}") center/cover` : "linear-gradient(160deg,#eef2f7,#dfe6ee)", ...style }}
    >
      {img ? (
        <img src={img} alt={name} draggable={false} className="absolute inset-0 w-full h-full object-cover" style={imgStyle} />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-500">{name.slice(0, 3)}</div>
      )}
      {tone && (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: `radial-gradient(circle at 92% 7%,${SPARK_GLOW[tone]} 0%,transparent 29%)`, mixBlendMode: "screen", opacity: 0.7 }}
          />
          {sparkMode === "drawn" ? (
            <DrawnHeroSparkle
              tone={tone}
              className="absolute pointer-events-none"
              style={{ right: -1, top: -1, width: "70%", height: "70%", WebkitMaskImage: SPARK_MASK, maskImage: SPARK_MASK }}
            />
          ) : (
            <img
              src={clientSpark}
              alt=""
              draggable={false}
              className="absolute pointer-events-none"
              style={{ right: -1, top: -1, width: "70%", WebkitMaskImage: SPARK_MASK, maskImage: SPARK_MASK }}
            />
          )}
        </>
      )}
      {children}
    </div>
  );
}

/** 옵션: 별 6개 줄 검은 띠 — 별만 쓰는 칸(편성 칸 등). 부모가 container (펫은 transcendence 0 = 테두리 없는 별 6개) */
export function StarBand({ transcendence, awakened = false, className }: { transcendence: number; awakened?: boolean; className?: string }) {
  return (
    <span
      className={`w-full shrink-0 bg-black/95 flex items-center justify-center pointer-events-none ${className ?? ""}`}
      style={{ height: cq(CARD.starBandH) }}
    >
      <TranscendStars transcendence={transcendence} awakened={awakened} size={CARD.starSize * 100} pitch={CARD.starPitch * 100} unit="cqw" className="" />
    </span>
  );
}

/** 옵션: 이름 띠 (인게임 목록 비율: 띠 높이 0.29W·글씨 0.155W). 부모가 container */
export function NameBand({ text, className }: { text: string; className?: string }) {
  return (
    <div
      className={`w-full shrink-0 bg-black/95 text-center font-black text-white truncate px-0.5 ${className ?? ""}`}
      style={{ height: cq(CARD.bandH), paddingTop: cq(CARD.namePadTop), lineHeight: cq(CARD.nameLine), fontSize: cq(CARD.nameFont) }}
    >
      {text}
    </div>
  );
}

/** 펫 별 줄 = 초월 정보가 없어 테두리 없는 별 6개 (사용자 2026-12-10). 펫 초월 데이터가 생기면 여기서 바꿈 */
export const PET_STAR_TRANSCENDENCE = 0;
