"use client";

import React, { useEffect, useState } from "react";
import { DrawnHeroSparkle, useSparkMode } from "@/components/decks/DrawnDecor";

/**
 * 도감(백과사전)과 같은 영웅 아이콘: 크롭 초상화 + 등급 반짝이 + 역할형 아이콘 + 초월 pill.
 * 모양은 components/encyclopedia/encyclopediaEngine.ts 의 cardHTML · encyclopedia.css(.ph/.spk/.glow/.role/.tr) 와 같게 맞춤.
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
  /** 초월 수 (undefined 면 pill 숨김) */
  transcendence?: number;
  /** 각성 형태면 보라 pill, 아니면 노랑 pill */
  awakened?: boolean;
  className?: string;
  /** false 면 정사각형 고정 대신 className 의 높이를 따름 (사진은 가운데 기준으로 잘림) */
  square?: boolean;
  /** 초월 pill 크기 (sm = 편성 슬롯 같은 작은 카드용) */
  pillSize?: "md" | "sm";
  /** 인게임 등급 배경(드라이브 Hero_L2_Grade04 주황 / 희귀 Grade03 파랑)을 뒤에 깔기. 시뮬레이터 편성용 (사용자 2026-12-09) */
  ingameBg?: boolean;
  /** 등급 코드 (4 미만 = 희귀 → 파랑 배경) */
  rarityCode?: number;
  /** 아래에 별 줄 등을 겹칠 때 역할형 아이콘을 이만큼(px) 위로 올림 */
  roleLift?: number;
}

/** 영웅 아이콘 뒤 인게임형 등급 배경 — 직접 그린 무늬(장비 칸 주황 무늬와 같은 것). 희귀(rc<4) = 파랑 (사용자 2026-12-10) */
export function heroIngameBgSrc(rarityCode?: number): string {
  return rarityCode !== undefined && rarityCode < 4 ? "/sim-ui/drawn/herobg-blue.png" : "/sim-ui/drawn/herobg-orange.png";
}

export default function HeroIcon({
  name,
  role,
  rarityLabel,
  img,
  transcendence,
  awakened,
  className,
  square = true,
  pillSize = "md",
  ingameBg = false,
  rarityCode,
  roleLift = 0,
}: HeroIconProps) {
  const bgImg = ingameBg
    ? heroIngameBgSrc(rarityCode)
    : null;
  const sm = pillSize === "sm";
  const sparkMode = useSparkMode();
  const sp =
    sparkMode !== "none" && rarityLabel === "구세나"
      ? { img: A + "sparkle-legend.png", g: "rgba(175,120,255,.62)" }
      : rarityLabel === "전설 스페셜"
        ? { img: A + "sparkle-special.webp", g: "rgba(255,160,90,.55)" }
        : null;
  const roleIcon = HERO_ROLE_ICONS[role];
  const spkMask = "radial-gradient(circle at 80% 20%,#000 0%,#000 30%,transparent 62%)";
  return (
    <div
      className={`relative overflow-hidden ${square ? "aspect-square" : ""} ${className ?? ""}`}
      style={{
        background: bgImg ? `url("${bgImg}") center/cover` : "linear-gradient(160deg,#eef2f7,#dfe6ee)",
      }}
    >
      {img ? (
        <img src={img} alt={name} draggable={false} className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-500">
          {name.slice(0, 3)}
        </div>
      )}
      {sp && (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at 92% 7%,${sp.g} 0%,transparent 24%)`,
              mixBlendMode: "screen",
              opacity: 0.7,
            }}
          />
          {sparkMode === "drawn" ? (
            <DrawnHeroSparkle
              tone={rarityLabel === "구세나" ? "purple" : "orange"}
              className="absolute pointer-events-none"
              style={{ right: -1, top: -1, width: "58%", height: "58%", WebkitMaskImage: spkMask, maskImage: spkMask }}
            />
          ) : (
            <img
              src={sp.img}
              alt=""
              draggable={false}
              className="absolute pointer-events-none"
              style={{ right: -1, top: -1, width: "58%", WebkitMaskImage: spkMask, maskImage: spkMask }}
            />
          )}
        </>
      )}
      {roleIcon && (
        <img
          src={roleIcon}
          alt={role}
          title={role}
          draggable={false}
          className="absolute pointer-events-none"
          style={{ left: sm ? 2 : "4%", bottom: roleLift ? roleLift : sm ? 2 : "4%", width: sm ? "26%" : "24%" }}
        />
      )}
      {transcendence !== undefined && (
        <div
          className="absolute font-black"
          style={{
            right: sm ? 2 : "5%",
            bottom: sm ? 2 : "5%",
            height: sm ? 13 : 20,
            padding: sm ? "0 3px" : "0 7px",
            borderRadius: sm ? 7 : 10,
            fontSize: sm ? 9 : 12,
            lineHeight: sm ? "13px" : "20px",
            letterSpacing: sm ? 0 : 0.3,
            boxShadow: "0 0 0 1px rgba(0,0,0,.5),0 1px 3px rgba(0,0,0,.45)",
            ...(awakened
              ? {
                  background: "linear-gradient(#d4b0ff,#a674f6 55%,#8550e0)",
                  color: "#fff",
                  textShadow: "0 1px 2px rgba(60,10,120,.8)",
                }
              : {
                  background: "linear-gradient(#ffe27a,#fbcd20 55%,#e9a800)",
                  color: "#4a2c00",
                  textShadow: "0 1px 0 rgba(255,255,255,.45)",
                }),
          }}
        >
          {transcendence}초
        </div>
      )}
    </div>
  );
}
