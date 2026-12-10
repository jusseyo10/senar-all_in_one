"use client";

// 영웅 상세 창의 클라이언트 그림 장식을 직접 그린 버전 (사용자 2026-12-09 19:18Z 미리보기)
// 스킬 아이콘·영웅·장비 그림 자체는 그대로 두고, 판·알약·띠·칸 배경·별·작은 표시만 SVG/CSS 로

import React from "react";

/** 등급 칸 배경 (Item_GradeBG04/03/02 대체) — 직접 만든 무늬 그림 */
export const DRAWN_GRADE_BG: Record<string, string> = {
  "Item_GradeBG04.png": "/sim-ui/drawn/grade-orange.png",
  "Item_GradeBG03.png": "/sim-ui/drawn/grade-purple.png",
  "Item_GradeBG02.png": "/sim-ui/drawn/grade-green.png",
};

/** 팝업 판 (UI-PopUP_06_Sprite_86 대체): 왼쪽 위·오른쪽 아래가 크게 둥근 검정 판 + 연갈색 테두리 */
export const DRAWN_PANEL_STYLE: React.CSSProperties = {
  background: "linear-gradient(180deg,#232324 0%,#1b1b1c 100%)",
  border: "1.5px solid #b9a78b",
  borderRadius: "46px 10px 46px 10px",
  boxShadow: "inset 0 0 0 1px rgba(0,0,0,.6), 0 24px 64px rgba(0,0,0,.9)",
};

/** LV 알약 (UI-Kit_01_Sprite_164 대체) */
export const DRAWN_PILL_STYLE: React.CSSProperties = {
  background: "#0e0909",
  border: "1px solid #5b4a3b",
  borderRadius: 999,
};

/** 스킬 머리 띠 (UI-Kit_01_Sprite_236 대체): 회색 둥근 띠 + 흐린 4갈래 별 무늬 */
export function drawnBandStyle(): React.CSSProperties {
  const star =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'><path d='M17 3 L20 14 L31 17 L20 20 L17 31 L14 20 L3 17 L14 14 Z' fill='rgba(255,255,255,0.07)'/></svg>`
    );
  return {
    background: `url("${star}") center / 34px 34px repeat-x, linear-gradient(180deg,#5a5c66 0%,#474952 100%)`,
    border: "1px solid #757884",
    borderRadius: 999,
  };
}

/** 닫기 버튼 판 (HeroInfoMain_01_Sprite_27 대체): 어두운 원 + 금빛 테두리 + 위아래·좌우 작은 뾰족 */
export function DrawnCloseRing({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 76 76" className={className} aria-hidden="true">
      <circle cx="38" cy="38" r="30" fill="#2e2e33" stroke="#e3d3a6" strokeWidth="2.2" />
      <circle cx="38" cy="38" r="27" fill="none" stroke="rgba(0,0,0,.55)" strokeWidth="2" />
      {[0, 90, 180, 270].map((d) => (
        <path key={d} d="M38 2 L41 8 L38 10 L35 8 Z" fill="#e3d3a6" transform={`rotate(${d} 38 38)`} />
      ))}
    </svg>
  );
}

/** 스킬 강화 표시 (Tex_Icon_Enchance_On 대체): 초록 원 + 흰 4갈래 별 */
export function DrawnEnhance({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="den-g" cx=".45" cy=".35" r=".7">
          <stop offset="0" stopColor="#5ee08f" />
          <stop offset="1" stopColor="#178a4a" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="27" fill="url(#den-g)" stroke="#0d3d22" strokeWidth="3" />
      <circle cx="32" cy="32" r="24" fill="none" stroke="#a6f5c4" strokeWidth="1.5" opacity=".7" />
      <path d="M32 12 L36 28 L52 32 L36 36 L32 52 L28 36 L12 32 L28 28 Z" fill="#fff" />
    </svg>
  );
}

/** 길드전 붉은 칸 (GuildWar_Sprite_19 대체) */
export const DRAWN_GUILDWAR_STYLE: React.CSSProperties = {
  background: "linear-gradient(90deg,#8f1717 0%,#5a0c0c 60%,#2a0404 100%)",
  borderRight: "1px solid #c0302a",
  borderRadius: "0 12px 0 0",
};

/** 성 아이콘 (Guild_03_Sprite_11 대체) */
export function DrawnCastle({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 65" className={className} aria-hidden="true" fill="#fff">
      <path d="M30 2 L30 18" stroke="#fff" strokeWidth="2.5" />
      <path d="M31 3 L46 8 L31 13 Z" />
      <path d="M4 34 h6 v-5 h5 v5 h5 v-5 h5 v5 h10 v-5 h5 v5 h5 v-5 h5 v5 h6 v29 H4 Z" />
      <path d="M18 34 V20 h4 v4 h5 v-4 h6 v4 h5 v-4 h4 v14 Z" />
      <path d="M24 63 V50 a6 6 0 0 1 12 0 V63 Z" fill="#7a1010" />
    </svg>
  );
}

/** 장비 쪽 작은 원 칸 (HeroInfoMain_01_Sprite_15 대체) */
export const DRAWN_ROUND_SLOT_STYLE: React.CSSProperties = {
  background: "radial-gradient(circle at 50% 40%, #4a4d58 0%, #34363f 70%)",
  borderRadius: 999,
};

/** 영웅 실루엣 (TeamDeck_03_Sprite_26 대체) */
export function DrawnHeroSilhouette({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="#fff">
      <circle cx="32" cy="20" r="11" />
      <path d="M12 58 C12 42 21 34 32 34 C43 34 52 42 52 58 Z" />
    </svg>
  );
}

/** 장비 톱니 (HeroInfoMain_01_Icon4 대체) */
export function DrawnGearCog({ className = "" }: { className?: string }) {
  const teeth = Array.from({ length: 8 }, (_, i) => i * 45);
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden="true">
      <g fill="#fff">
        {teeth.map((d) => (
          <rect key={d} x="27" y="5" width="6" height="10" rx="1.5" transform={`rotate(${d} 30 30)`} />
        ))}
        <circle cx="30" cy="30" r="17" />
      </g>
      <circle cx="30" cy="30" r="7" fill="#3a3d47" />
    </svg>
  );
}

/**
 * 초월 별 (Atl_Symbol_Star_M01~03 / awk 대체): 노란(각성은 보라) 별 + 테두리 색
 * kind 1 = 테두리 없음, 2 = 파란 테두리, 3 = 붉은 테두리
 */
export function DrawnStar({ kind, awakened, size, style }: { kind: 1 | 2 | 3; awakened: boolean; size: number; style?: React.CSSProperties }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? 15 : 6.8;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(17 + r * Math.cos(a)).toFixed(2)},${(18 + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  const fillTop = awakened ? "#d9a6ff" : "#fff2a0";
  const fillBot = awakened ? "#8a3ff0" : "#f3b51c";
  const rim = kind === 3 ? "#ff4d5e" : kind === 2 ? "#5ad2ff" : null;
  const id = `dst-${awakened ? "a" : "n"}`;
  return (
    <svg viewBox="0 0 34 34" width={size} height={size} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={fillTop} />
          <stop offset="1" stopColor={fillBot} />
        </linearGradient>
      </defs>
      {rim && <polygon points={pts} fill="none" stroke={rim} strokeWidth="5" strokeLinejoin="round" />}
      {rim && <polygon points={pts} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" opacity=".85" />}
      <polygon points={pts} fill={`url(#${id})`} stroke={awakened ? "#4a1690" : "#9a5a00"} strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
