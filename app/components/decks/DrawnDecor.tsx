"use client";

import React, { useEffect, useState } from "react";

// 게임 클라이언트 그림 대신 직접 그린 장식 (사용자 2026-12-09 미리보기)
// 진형·예약 원 테두리, 판 위·아래 ◆, 배경 나침반 무늬, 배경 판을 SVG·CSS 로 재현

/** 원 버튼 바깥 점 달린 원호 2개 (Atl_TeamDeck_01_Sprite_13 대체) */
export function DrawnRing({ className = "" }: { className?: string }) {
  const c = "#a8917b";
  return (
    <svg viewBox="0 0 108 108" className={className} aria-hidden="true">
      {/* 오른쪽 위 원호: 12시 조금 오른쪽 → 3시 */}
      <path d="M 62 6.7 A 48 48 0 0 1 101.5 52" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
      {/* 왼쪽 아래 원호: 9시 → 6시 조금 왼쪽 */}
      <path d="M 6.5 56 A 48 48 0 0 0 46 101.3" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round" />
      {/* 원호 끝 점 두 개씩 */}
      <circle cx="52" cy="6.2" r="1.7" fill={c} />
      <circle cx="56.5" cy="6.1" r="1.7" fill={c} />
      <circle cx="51.5" cy="101.9" r="1.7" fill={c} />
      <circle cx="56" cy="101.8" r="1.7" fill={c} />
    </svg>
  );
}

/** 원 버튼 안 보랏빛 (Atl_TeamDeck_03_Sprite_13 대체) */
export const DRAWN_RING_GLOW =
  "radial-gradient(ellipse 70% 55% at 50% 50%, rgba(120,104,160,.55) 0%, rgba(80,72,120,.25) 45%, rgba(30,34,54,0) 75%)";

/** 판 위·아래 가운데 4갈래 별 ◆ (Atl_UI-PopUP_06_Sprite_3 대체) */
export function DrawnDiamond({ className = "" }: { className?: string }) {
  const star = (r: number, k: number) => {
    // 4갈래 별: 꼭짓점 r, 오목한 허리 k
    const p = [
      [0, -r],
      [k, -k],
      [r, 0],
      [k, k],
      [0, r],
      [-k, k],
      [-r, 0],
      [-k, -k],
    ];
    return p.map(([x, y], i) => `${i ? "L" : "M"} ${(28.5 + x).toFixed(2)} ${(28.5 + y).toFixed(2)}`).join(" ") + " Z";
  };
  return (
    <svg viewBox="0 0 57 57" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="dd-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3dfb8" />
          <stop offset="1" stopColor="#b8946a" />
        </linearGradient>
        <radialGradient id="dd-core" cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#f6e8cf" />
          <stop offset="1" stopColor="#a98a68" />
        </radialGradient>
      </defs>
      <path d={star(26, 7.5)} fill="url(#dd-gold)" />
      <path d={star(21, 6)} fill="#2a2633" />
      <path d={star(16, 4.2)} fill="url(#dd-core)" />
    </svg>
  );
}

/** 배경 나침반 무늬 (Tex_Circle_ArenaLoading01 대체) — 흰 선, 바깥에서 opacity 로 흐리게 */
export function DrawnCompass({ className = "" }: { className?: string }) {
  const C = 256;
  const pt = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
  };
  // 긴 갈래(4방향)·짧은 갈래(대각 4방향) 별
  const spike = (deg: number, len: number, w: number) => {
    const [tx, ty] = pt(len, deg);
    const [lx, ly] = pt(w, deg - 90);
    const [rx, ry] = pt(w, deg + 90);
    return `M ${lx} ${ly} L ${tx} ${ty} L ${rx} ${ry} Z`;
  };
  const twinkle = (x: number, y: number, s: number) =>
    `M ${x} ${y - s} L ${x + s * 0.28} ${y - s * 0.28} L ${x + s} ${y} L ${x + s * 0.28} ${y + s * 0.28} L ${x} ${y + s} L ${x - s * 0.28} ${y + s * 0.28} L ${x - s} ${y} L ${x - s * 0.28} ${y - s * 0.28} Z`;
  // 바깥 별자리 점선 (갈래 사이마다 작은 별 3개를 점선으로 잇기)
  const constel: string[] = [];
  const twinkles: string[] = [];
  for (let i = 0; i < 8; i++) {
    const base = i * 45 + 22.5;
    const pts = [pt(212, base - 12), pt(236, base), pt(214, base + 13)];
    constel.push(`M ${pts[0][0]} ${pts[0][1]} L ${pts[1][0]} ${pts[1][1]} L ${pts[2][0]} ${pts[2][1]}`);
    pts.forEach(([x, y], j) => twinkles.push(twinkle(x, y, j === 1 ? 7 : 4.5)));
  }
  return (
    <svg viewBox="0 0 512 512" className={className} aria-hidden="true" fill="none" stroke="#fff">
      {/* 고리 */}
      <circle cx={C} cy={C} r="150" strokeWidth="3" />
      <circle cx={C} cy={C} r="138" strokeWidth="9" />
      <circle cx={C} cy={C} r="122" strokeWidth="2" />
      <circle cx={C} cy={C} r="112" strokeWidth="2" strokeDasharray="1.5 6" strokeLinecap="round" />
      <circle cx={C} cy={C} r="92" strokeWidth="2.5" />
      <circle cx={C} cy={C} r="60" strokeWidth="1.6" strokeDasharray="1.5 5" strokeLinecap="round" />
      {/* 큰 갈래 8개 */}
      <g fill="#fff" stroke="none">
        {[0, 90, 180, 270].map((d) => (
          <path key={`L${d}`} d={spike(d, 200, 14)} />
        ))}
        {[45, 135, 225, 315].map((d) => (
          <path key={`S${d}`} d={spike(d, 165, 11)} />
        ))}
      </g>
      {/* 안쪽 원 속 별 무늬 (선으로 이은 다이아몬드) */}
      {[0, 30, 60].map((r) => {
        const p = [0, 90, 180, 270].map((d) => pt(92, d + r));
        return <path key={r} d={`M ${p.map(([x, y]) => `${x} ${y}`).join(" L ")} Z`} strokeWidth="1.4" />;
      })}
      <g fill="#fff" stroke="none">
        {[0, 90, 180, 270].map((d) => {
          const [x, y] = pt(76, d);
          return <path key={`m${d}`} d={twinkle(x, y, 13)} />;
        })}
        <path d={twinkle(C, C, 42)} />
        <path d={twinkle(C, C, 26)} transform={`rotate(45 ${C} ${C})`} />
      </g>
      {/* 바깥 별자리 */}
      <path d={constel.join(" ")} strokeWidth="2" strokeDasharray="1.5 5" strokeLinecap="round" />
      <g fill="#fff" stroke="none">
        {twinkles.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** 편성 화면 배경 판 (Tex_BGA01 대체): 위는 어둡고 아래로 갈수록 연보라 안개 */
export const DRAWN_STAGE_BG = [
  "radial-gradient(ellipse at 50% 45%, rgba(70,82,120,.55) 0%, rgba(20,24,40,0) 60%)",
  "radial-gradient(ellipse 60% 40% at 15% 90%, rgba(120,112,140,.35) 0%, rgba(0,0,0,0) 70%)",
  "radial-gradient(ellipse 55% 35% at 85% 95%, rgba(120,112,140,.3) 0%, rgba(0,0,0,0) 70%)",
  "radial-gradient(ellipse 70% 30% at 50% 10%, rgba(10,10,18,.55) 0%, rgba(0,0,0,0) 70%)",
  "linear-gradient(180deg,#24222f 0%,#2c2a3a 45%,#4a4858 100%)",
].join(", ");

/** 직접 그린 장식 사용 여부: 기본 = 직접 그림 (사용자 2026-12-09 19:04Z). 주소에 ?decor=client 면 예전 클라이언트 그림 */
export function useDrawnDecor(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    setOn(new URLSearchParams(window.location.search).get("decor") !== "client");
  }, []);
  return on;
}

/** 주소 ?name=value 미리보기 스위치 */
export function useUrlFlag(name: string, value: string): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(new URLSearchParams(window.location.search).get(name) === value);
  }, [name, value]);
  return on;
}

/** 영웅 반짝이 모드 */
export function useSparkMode(): "client" | "drawn" | "none" {
  // 기본 = 직접 그린 반짝이 (사용자 2026-12-09 19:09Z), ?spark=client 면 예전 그림, ?spark=none 이면 없음
  const [m, setM] = useState<"client" | "drawn" | "none">("drawn");
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("spark");
    setM(v === "client" ? "client" : v === "none" ? "none" : "drawn");
  }, []);
  return m;
}

/** 영웅 카드 오른쪽 위 반짝이 (Hero_L2_SP1 주황 / SP2 보라 대체) — 모서리 빛 + 가는 테두리 빛 + 조각 + 4갈래 별 */
export function DrawnHeroSparkle({ tone, className = "", style }: { tone: "purple" | "orange"; className?: string; style?: React.CSSProperties }) {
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
    <svg viewBox="0 0 100 100" className={className} style={style} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-g`} cx="1" cy="0" r="1">
          <stop offset="0" stopColor={main} stopOpacity=".95" />
          <stop offset=".35" stopColor={deep} stopOpacity=".6" />
          <stop offset=".75" stopColor={deep} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-t`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={edge} stopOpacity="0" />
          <stop offset="1" stopColor={edge} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${id}-r`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={edge} stopOpacity="0" />
          <stop offset="1" stopColor={edge} stopOpacity="1" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100" height="100" fill={`url(#${id}-g)`} />
      {/* 위·오른쪽 가는 빛 테두리 */}
      <rect x="18" y="1" width="80" height="2.2" rx="1" fill={`url(#${id}-t)`} />
      <rect x="96.8" y="2" width="2.2" height="76" rx="1" fill={`url(#${id}-r)`} />
      {/* 조각 */}
      {shards.map((t, i) => (
        <polygon key={i} points={`${t[0]},${t[1]} ${t[2]},${t[3]} ${t[4]},${t[5]}`} fill="#fff" opacity={0.28 - i * 0.04} />
      ))}
      {/* 모서리 4갈래 별 + 고리 */}
      <circle cx="86" cy="13" r="9.5" fill="none" stroke={edge} strokeWidth="1.6" opacity=".9" />
      <path d="M86 2 L88.2 10.8 L97 13 L88.2 15.2 L86 24 L83.8 15.2 L75 13 L83.8 10.8 Z" fill="#fff" />
      <circle cx="86" cy="13" r="2.2" fill={main} />
    </svg>
  );
}
/** 가운데 VS 글자 (Atl_Arena_Result_01_Sprite_4 대체): 각진 V·S 를 금색 그라데이션으로 */
export function DrawnVS({ className = "" }: { className?: string }) {
  const V = "M 0 0 L 32 0 L 30 6 L 40 54 L 50 6 L 48 0 L 80 0 L 74 8 L 50 90 L 30 90 L 6 8 Z";
  const S =
    "M 12 0 L 72 0 L 80 8 L 80 26 L 56 26 L 56 18 L 28 18 L 28 34 L 68 34 L 80 46 L 80 82 L 72 90 L 8 90 L 0 82 L 0 62 L 24 62 L 24 72 L 52 72 L 52 52 L 12 52 L 0 40 L 0 12 Z";
  return (
    <svg viewBox="-8 -8 180 140" className={className} aria-label="VS">
      <defs>
        <linearGradient id="dvs-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffbe0" />
          <stop offset="0.35" stopColor="#ffe08a" />
          <stop offset="0.7" stopColor="#f6bb45" />
          <stop offset="1" stopColor="#e8952a" />
        </linearGradient>
        <linearGradient id="dvs-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0a03a" />
          <stop offset="1" stopColor="#b8621c" />
        </linearGradient>
      </defs>
      {[
        { d: V, t: "translate(0 0) scale(1 1.2) skewX(-6)" },
        { d: S, t: "translate(82 16) scale(1 1.2) skewX(-6)" },
      ].map(({ d, t }, i) => (
        <g key={i} transform={t}>
          <path d={d} fill="url(#dvs-edge)" stroke="url(#dvs-edge)" strokeWidth="9" strokeLinejoin="round" />
          <path d={d} fill="url(#dvs-fill)" stroke="#fff6cf" strokeWidth="1.6" strokeLinejoin="round" />
        </g>
      ))}
    </svg>
  );
}

/** VS 뒤 빛줄기 (Atl_Arena_HUD_01_Sprite_3/4 대체): side=left 파랑(오른쪽으로 갈수록 밝음), right 빨강 */
export function DrawnVsBeam({ side, className = "" }: { side: "left" | "right"; className?: string }) {
  const blue = side === "left";
  const c = blue ? "88,140,255" : "236,72,72";
  const dir = blue ? "90deg" : "270deg";
  return (
    <div className={className} aria-hidden="true">
      <div
        className="absolute inset-y-[18%] inset-x-0"
        style={{
          transform: "skewX(-24deg)",
          background: `linear-gradient(${dir}, rgba(${c},0) 0%, rgba(${c},.8) 50%, rgba(${c},1) 100%)`,
          filter: "blur(3px)",
        }}
      />
      <div
        className="absolute top-1/2 -translate-y-1/2 h-[4px] inset-x-[18%]"
        style={{
          background: `linear-gradient(${dir}, rgba(255,255,255,0) 0%, rgba(255,255,255,.9) 70%, rgba(255,255,255,0) 100%)`,
          filter: "blur(1px)",
        }}
      />
    </div>
  );
}
