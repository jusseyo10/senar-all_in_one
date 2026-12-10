"use client";

import React from "react";
import { starKinds, starOverlap, starSrc } from "@/components/heroes/heroIconParts";

/**
 * 인게임 별 6개 (드라이브 Icon/Textures/Stars/Atl_Symbol_Star_M00~M05).
 * 별 종류 규칙은 heroIconParts.starKinds (초월 1~6 파랑, 7~12 앞에서부터 빨강, 나머지 무테).
 * 각성 형태는 보라 별 — 드라이브엔 노란 별만 있어서 노란 칠만 보라로 바꾼 사본(Atl_Symbol_Star_awk_M01~03) 사용.
 * 인게임 캡처 실측: 별 간격 = 별 폭의 0.72 (서로 약간 겹침) — 사용자 2026-12-09 18:05Z
 */
export default function TranscendStars({
  transcendence,
  awakened,
  size = 22,
  pitch,
  unit = "px",
  className,
}: {
  transcendence: number;
  awakened: boolean;
  /** 별 한 개 그림 크기(px) */
  size?: number;
  /** 별 간격(px). 없으면 별 크기의 0.72 (영웅 상세 실측) */
  pitch?: number;
  /** size·pitch 단위. cqw = 아이콘(컨테이너) 폭의 % — 아이콘 크기를 바꿔도 비율 유지 */
  unit?: "px" | "cqw";
  className?: string;
}) {
  const overlap = pitch !== undefined ? size - pitch : starOverlap(size);
  return (
    <span className={`flex items-center ${className ?? "ml-0.5"}`} title={`${transcendence}초월${awakened ? " · 각성" : ""}`}>
      {starKinds(transcendence).map((kind, i) => (
        <img
          key={i}
          src={starSrc(kind, awakened)}
          alt=""
          draggable={false}
          className="shrink-0"
          style={{ width: `${size}${unit}`, height: `${size}${unit}`, marginLeft: i > 0 ? `${-overlap}${unit}` : 0 }}
        />
      ))}
    </span>
  );
}
