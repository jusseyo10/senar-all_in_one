"use client";

import React from "react";
import type { DamageBreakdown } from "../../lib/simulator/simTypes";

export type DamageHitTag = DamageBreakdown["hitTag"];

export interface FloatingDamageHit {
  id: string;
  amount: number;
  hitTag: DamageHitTag;
  hitIndex: number;
  totalHits: number;
  ageSec: number;
  lifetimeSec: number;
}

export interface FloatingPopupItem {
  id: string;
  kind: "dot" | "hot" | "heal";
  amount: number;
  ageSec: number;
  lifetimeSec: number;
}

interface DamageNumberOverlayProps {
  hits: FloatingDamageHit[];
  popups?: FloatingPopupItem[];
}

function clamp01(v: number): number {
  if (v <= 0) return 0;
  if (v >= 1) return 1;
  return v;
}

/**
 * 피해 특성 아이콘 (게임 클라이언트 원본: Atlas/Icon/Textures/BattleIcon/Battle_*).
 * natW/natH = 그림 크기, visTop/visBottom = 보이는 부분 위·아래 끝(px), padRight = 오른쪽 투명 여백(px).
 * 아이콘의 보이는 높이를 숫자 높이에 맞추고, 투명 여백만큼 당겨 숫자에 붙인다.
 */
interface BattleIconSpec {
  src: string;
  natW: number;
  natH: number;
  visTop: number;
  visBottom: number;
  padRight: number;
  /** 보이는 높이 / 숫자 높이 */
  heightRatio: number;
  /** 숫자와의 추가 간격(em) */
  gapEm?: number;
  /** 세로 위치 보정(em, +면 아래로) */
  shiftEm?: number;
}

const ICON_BASE = "/image/battle-icons";
/** font-black 숫자의 보이는 높이(em) */
const DIGIT_HEIGHT_EM = 0.74;

const BATTLE_ICONS = {
  block: { src: `${ICON_BASE}/battle-block.webp`, natW: 68, natH: 68, visTop: 6, visBottom: 64, padRight: 8, heightRatio: 1.1 },
  weak: { src: `${ICON_BASE}/battle-weak.webp`, natW: 68, natH: 68, visTop: 6, visBottom: 63, padRight: 6, heightRatio: 1 },
  weakBlock: { src: `${ICON_BASE}/battle-weakblock.webp`, natW: 68, natH: 68, visTop: 1, visBottom: 68, padRight: 0, heightRatio: 1.15 },
  crit: { src: `${ICON_BASE}/battle-crit.webp`, natW: 80, natH: 70, visTop: 0, visBottom: 70, padRight: 0, heightRatio: 1.22 },
  weakCrit: { src: `${ICON_BASE}/battle-weakcrit.webp`, natW: 108, natH: 74, visTop: 0, visBottom: 73, padRight: 0, heightRatio: 1.22 },
  // 회복: 초록 십자 꼭대기가 숫자 꼭대기보다 살짝 아래, 숫자와 2px 정도 띄움
  heal: { src: `${ICON_BASE}/battle-heal.webp`, natW: 68, natH: 68, visTop: 9, visBottom: 60, padRight: 10, heightRatio: 0.92, gapEm: 0.05, shiftEm: 0.02 },
} satisfies Record<string, BattleIconSpec>;

function BattleIcon({ spec }: { spec: BattleIconSpec }) {
  const visH = spec.visBottom - spec.visTop;
  const heightEm = (DIGIT_HEIGHT_EM * spec.heightRatio * spec.natH) / visH;
  const pxToEm = heightEm / spec.natH;
  const widthEm = spec.natW * pxToEm;
  // 보이는 부분의 세로 중심을 박스 중심에 맞춤
  const visCenterOffset = ((spec.visTop + spec.visBottom) / 2 - spec.natH / 2) * pxToEm;
  return (
    <img
      src={spec.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      style={{
        height: `${heightEm.toFixed(3)}em`,
        width: `${widthEm.toFixed(3)}em`,
        flexShrink: 0,
        position: "relative",
        top: `${(-visCenterOffset + (spec.shiftEm ?? 0)).toFixed(3)}em`,
        marginRight: `${(-spec.padRight * pxToEm + (spec.gapEm ?? 0)).toFixed(3)}em`,
        filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.45))",
      }}
      className="select-none pointer-events-none"
    />
  );
}

/** 약점+치명타 전용: 숫자 1·2번째 자리 사이에 겹치는 가는 4갈래 흰 반짝이(금색 빛) */
function WeakCritSparkle() {
  return (
    <svg
      viewBox="0 0 40 80"
      aria-hidden="true"
      className="pointer-events-none select-none"
      style={{
        position: "absolute",
        // 왼쪽 여백(0.06em) + 첫 자리 너비 쯤
        left: "0.645em",
        top: "50%",
        width: "0.37em",
        height: "0.67em",
        transform: "translate(-50%, -50%) rotate(12deg)",
        opacity: 1,
        zIndex: 0,
        overflow: "visible",
        filter: "drop-shadow(0 0 2px #ffcf66) drop-shadow(0 0 4px rgba(255,190,80,0.8))",
      }}
    >
      <defs>
        <radialGradient id="dmg-sparkle-core" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#fff6d8" />
          <stop offset="100%" stopColor="#ffd77a" />
        </radialGradient>
      </defs>
      <path
        d="M20 0 C20.9 28 21.6 38.6 40 40 C21.6 41.4 20.9 52 20 80 C19.1 52 18.4 41.4 0 40 C18.4 38.6 19.1 28 20 0 Z"
        fill="url(#dmg-sparkle-core)"
      />
      <circle cx="20" cy="40" r="1.6" fill="#ffffff" />
    </svg>
  );
}

/**
 * 인게임 숫자: 얇은 검은 테두리(아이콘 선 굵기 정도) + 세로 그라데이션.
 * italic 에 skewX(6deg) 를 더해 기울기를 1/3 정도 줄임. 바깥 span 은 변형하지 않음(반짝이가 사라지지 않게).
 */
function OutlinedGameNumber({
  text,
  gradientCss,
  sizeClass,
  sparkle = false,
}: {
  text: string;
  gradientCss: string;
  sizeClass: string;
  sparkle?: boolean;
}) {
  const digitStyle: React.CSSProperties = {
    display: "inline-block",
    padding: "0.06em 0.3em 0.06em 0.06em",
    transform: "skewX(6deg)",
    // 얇은 테두리끼리 붙지 않게 자간을 조금 띄움
    letterSpacing: "0.04em",
  };
  return (
    <span className={`relative inline-block font-black italic tabular-nums leading-none ${sizeClass}`}>
      {/* 맨 아래층: 약점+치명타 반짝이 (테두리 포함 숫자 전체 뒤 → 숫자 틈과 위아래로만 보임) */}
      {sparkle && <WeakCritSparkle />}
      {/* 아래층: 얇은 검은 테두리 + 옅은 그림자 */}
      <span
        aria-hidden="true"
        className="select-none"
        style={{
          ...digitStyle,
          position: "relative",
          zIndex: 1,
          color: "#0b0d14",
          WebkitTextStroke: "2.5px #0b0d14",
          textShadow: "0 1px 1px rgba(0,0,0,0.45)",
        }}
      >
        {text}
      </span>
      {/* 위층: 그라데이션 숫자 (같은 여백이라 italic 오른쪽이 잘리지 않음) */}
      <span
        className="absolute inset-0 select-none bg-clip-text text-transparent"
        style={{
          ...digitStyle,
          backgroundImage: gradientCss,
          WebkitBackgroundClip: "text",
          zIndex: 2,
        }}
      >
        {text}
      </span>
    </span>
  );
}

/** 모든 피해·회복 숫자 같은 크기 */
const NUMBER_SIZE_CLASS = "text-[35px] lg:text-[42px]";

const GRADIENTS = {
  normal: "linear-gradient(180deg, #ffffff 0%, #eef0f3 55%, #c9ced6 100%)",
  block: "linear-gradient(180deg, #c3c6cc 0%, #d3d5d9 50%, #e5e6e9 100%)",
  miss: "linear-gradient(180deg, #b4b8c0 0%, #8d929c 55%, #6b707b 100%)",
  weak: "linear-gradient(180deg, #fffdf0 0%, #f8eec4 50%, #ecd486 100%)",
  weakBlock: "linear-gradient(180deg, #c3c6cc 0%, #d6d5cf 35%, #ecdfa8 70%, #e6c96f 100%)",
  crit: "linear-gradient(180deg, #ef6f5c 0%, #f2836b 50%, #f8ad86 100%)",
  critWeak: "linear-gradient(180deg, #ff8f4a 0%, #ffb35f 50%, #ffd877 100%)",
  heal: "linear-gradient(180deg, #a8ff8f 0%, #6be860 50%, #36c93f 100%)",
};

function computeFloatMotion(
  ageSec: number,
  lifetimeSec: number,
  isStationary: boolean,
  yJitter: number,
  risePx = 56,
) {
  const safeLife = Math.max(0.2, lifetimeSec);
  const t = clamp01(ageSec / safeLife);
  // Quick punch-in scale [0..0.14], then steady 1.0
  const scale =
    t < 0.07
      ? 0.86 + (t / 0.07) * 0.24
      : t < 0.15
        ? 1.1 - ((t - 0.07) / 0.08) * 0.1
        : 1;
  // Blocked hits and DoT/HoT stay stationary at (14 + yJitter); rising hits & direct heals rise with strong ease-out
  let translateY = 14 + yJitter;
  if (!isStationary) {
    const ease = 1 - Math.pow(1 - t, 3.2);
    translateY = 14 + yJitter - ease * (risePx + yJitter * 0.5);
  }
  // Stay 100% opaque until 65% of lifetime, then fade smoothly to 0 near max height
  const opacity = t < 0.65 ? 1 : clamp01(1 - (t - 0.65) / 0.35);
  return { translateY, scale, opacity };
}

/** Deterministic pseudo-random spawn offset from popup.id: yJitter in [-8, +8]px, xJitter in [-18, +18]px */
function getDeterministicJitter(id: string): { xJitter: number; yJitter: number } {
  let h1 = 2166136261;
  let h2 = 374761393;
  for (let i = 0; i < id.length; i++) {
    const c = id.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 ^ (c + i * 31), 668265263);
  }
  const uX = ((h1 >>> 0) % 1000) / 999; // [0..1]
  const uY = ((h2 >>> 0) % 1000) / 999; // [0..1]
  return {
    xJitter: (uX * 2 - 1) * 18,
    yJitter: (uY * 2 - 1) * 8,
  };
}

function renderFloatingHit(hit: FloatingDamageHit) {
  const digits = String(Math.max(0, Math.round(hit.amount)));
  const tag = hit.hitTag;

  const isCritWeak = tag === "CRIT+WEAK";
  const isBlockedHit = tag.includes("BLOCK");

  let gradientCss = GRADIENTS.normal;
  let icon: BattleIconSpec | null = null;
  switch (tag) {
    case "BLOCK":
      gradientCss = GRADIENTS.block;
      icon = BATTLE_ICONS.block;
      break;
    case "MISS":
      gradientCss = GRADIENTS.miss;
      break;
    case "MISS+BLOCK":
      gradientCss = GRADIENTS.miss;
      icon = BATTLE_ICONS.block;
      break;
    case "WEAK":
      gradientCss = GRADIENTS.weak;
      icon = BATTLE_ICONS.weak;
      break;
    case "WEAK+BLOCK":
      gradientCss = GRADIENTS.weakBlock;
      icon = BATTLE_ICONS.weakBlock;
      break;
    case "CRIT":
      gradientCss = GRADIENTS.crit;
      icon = BATTLE_ICONS.crit;
      break;
    case "CRIT+WEAK":
      gradientCss = GRADIENTS.critWeak;
      icon = BATTLE_ICONS.weakCrit;
      break;
    default:
      break;
  }

  const { xJitter, yJitter } = getDeterministicJitter(hit.id);
  const { translateY, scale, opacity } = computeFloatMotion(
    hit.ageSec,
    hit.lifetimeSec,
    isBlockedHit,
    yJitter,
    isCritWeak ? 36 : 28,
  );

  return (
    <div
      key={hit.id}
      style={{
        transform: `translate3d(calc(-50% + ${xJitter.toFixed(1)}px), ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`,
        opacity: Number(opacity.toFixed(3)),
        willChange: "transform, opacity",
      }}
      className={`absolute top-0 left-1/2 inline-flex items-center justify-center whitespace-nowrap font-black leading-none ${NUMBER_SIZE_CLASS}`}
    >
      {icon && <BattleIcon spec={icon} />}
      <OutlinedGameNumber
        text={digits}
        gradientCss={gradientCss}
        sizeClass={NUMBER_SIZE_CLASS}
        sparkle={isCritWeak}
      />
    </div>
  );
}

export default function DamageNumberOverlay({
  hits,
  popups = [],
}: DamageNumberOverlayProps) {
  if (hits.length === 0 && popups.length === 0) return null;

  return (
    <div className="absolute top-[25%] left-1/2 w-0 h-0 z-40 pointer-events-none select-none overflow-visible">
      {/* Direct & Multi-Hit Damage Numbers (pure boxless floating text) */}
      {hits.map((hit) => renderFloatingHit(hit))}

      {/* 도트 피해(흰색) · 회복/지속 회복(초록 + 회복 아이콘, "+" 없음) */}
      {popups.slice(0, 4).map((p) => {
        const isHeal = p.kind === "hot" || p.kind === "heal";
        const isStationaryPopup = p.kind === "dot" || p.kind === "hot";
        const text = `${Math.max(0, Math.round(p.amount))}`;
        const { xJitter, yJitter } = getDeterministicJitter(p.id);
        const { translateY, scale, opacity } = computeFloatMotion(
          p.ageSec,
          p.lifetimeSec,
          isStationaryPopup,
          yJitter,
        );
        return (
          <div
            key={p.id}
            style={{
              transform: `translate3d(calc(-50% + ${xJitter.toFixed(1)}px), ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`,
              opacity: Number(opacity.toFixed(3)),
              willChange: "transform, opacity",
            }}
            className={`absolute top-0 left-1/2 inline-flex items-center whitespace-nowrap font-black leading-none ${NUMBER_SIZE_CLASS}`}
          >
            {isHeal && <BattleIcon spec={BATTLE_ICONS.heal} />}
            <OutlinedGameNumber
              text={text}
              gradientCss={isHeal ? GRADIENTS.heal : GRADIENTS.normal}
              sizeClass={NUMBER_SIZE_CLASS}
            />
          </div>
        );
      })}
    </div>
  );
}
