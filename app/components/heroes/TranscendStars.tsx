"use client";

import React from "react";

const HI = "/sim-ui/hero-info/";

/**
 * 인게임 별 6개 (드라이브 Icon/Textures/Stars/Atl_Symbol_Star_M00~M05).
 * 초월 1~6 = 파란 테두리 별(M02) 개수, 7~12 = 앞에서부터 붉은 테두리 별(M03) 개수 + 6, 나머지는 테두리 없는 별(M01).
 * 각성 형태는 보라 별 — 드라이브엔 노란 별만 있어서 노란 칠만 보라로 바꾼 사본(Atl_Symbol_Star_awk_M01~03) 사용.
 * 인게임 캡처 실측: 별 간격 = 별 폭의 0.72 (서로 약간 겹침) — 사용자 2026-12-09 18:05Z
 */
export default function TranscendStars({
  transcendence,
  awakened,
  size = 22,
  className,
}: {
  transcendence: number;
  awakened: boolean;
  /** 별 한 개 그림 크기(px) */
  size?: number;
  className?: string;
}) {
  const t = Math.max(0, Math.min(12, transcendence || 0));
  const red = Math.max(0, t - 6);
  const blue = t > 6 ? 6 - red : t;
  const pre = awakened ? "Atl_Symbol_Star_awk_M0" : "Atl_Symbol_Star_M0";
  const overlap = Math.round(size * 0.32 * 10) / 10;
  return (
    <span className={`flex items-center ${className ?? "ml-0.5"}`} title={`${t}초월${awakened ? " · 각성" : ""}`}>
      {Array.from({ length: 6 }, (_, i) => {
        const kind = i < red ? 3 : i < red + blue ? 2 : 1;
        return (
          <img
            key={i}
            src={`${HI}${pre}${kind}.png`}
            alt=""
            draggable={false}
            className="shrink-0"
            style={{ width: size, height: size, marginLeft: i > 0 ? -overlap : 0 }}
          />
        );
      })}
    </span>
  );
}
