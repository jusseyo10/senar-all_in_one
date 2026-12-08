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

/** Metallic silver shield SVG (BLOCK / WEAK+BLOCK / MISS+BLOCK) */
function ShieldIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 38"
      className={`${className} shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dmg-shield-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="38%" stopColor="#d1d5db" />
          <stop offset="72%" stopColor="#9ca3af" />
          <stop offset="100%" stopColor="#4b5563" />
        </linearGradient>
        <linearGradient id="dmg-shield-inner" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f3f4f6" />
          <stop offset="100%" stopColor="#6b7280" />
        </linearGradient>
      </defs>
      <path
        d="M18 2.5 L31.5 7.5 V18.5 C31.5 26.8 25.6 32.8 18 35.8 C10.4 32.8 4.5 26.8 4.5 18.5 V7.5 Z"
        fill="url(#dmg-shield-metal)"
        stroke="#0b0c10"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M18 5.8 L28.2 9.6 V18.2 C28.2 24.6 23.8 29.4 18 32 C12.2 29.4 7.8 24.6 7.8 18.2 V9.6 Z"
        fill="url(#dmg-shield-inner)"
        opacity="0.85"
      />
      <path
        d="M18 5.8 V32"
        stroke="#ffffff"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />
    </svg>
  );
}

/** Yellow-gold crosshair reticle SVG (WEAK / WEAK+BLOCK / CRIT+WEAK) */
function CrosshairIcon({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`${className} shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dmg-weak-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff9b2" />
          <stop offset="55%" stopColor="#fde047" />
          <stop offset="100%" stopColor="#eab308" />
        </linearGradient>
      </defs>
      <g stroke="#0b0c10" strokeWidth="5.4" strokeLinecap="round" fill="none">
        <circle cx="18" cy="18" r="10.5" />
        <line x1="18" y1="3" x2="18" y2="11" />
        <line x1="18" y1="25" x2="18" y2="33" />
        <line x1="3" y1="18" x2="11" y2="18" />
        <line x1="25" y1="18" x2="33" y2="18" />
      </g>
      <g stroke="url(#dmg-weak-gold)" strokeWidth="2.8" strokeLinecap="round" fill="none">
        <circle cx="18" cy="18" r="10.5" />
        <line x1="18" y1="3" x2="18" y2="11" />
        <line x1="18" y1="25" x2="18" y2="33" />
        <line x1="3" y1="18" x2="11" y2="18" />
        <line x1="25" y1="18" x2="33" y2="18" />
      </g>
      <circle cx="18" cy="18" r="2.2" fill="#fff9b2" stroke="#0b0c10" strokeWidth="1" />
    </svg>
  );
}

/** Red-orange impact starburst SVG (CRIT / CRIT+WEAK) */
function CritStarburstIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 42 36"
      className={`${className} shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dmg-crit-burst" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ff2a1a" />
          <stop offset="52%" stopColor="#ff6b2b" />
          <stop offset="100%" stopColor="#ffd147" />
        </linearGradient>
      </defs>
      <path
        d="M4 5 L27 14 L23 7 L34 15 L39 11 L33 21 L38 28 L26 24 L29 32 L17 26 L9 30 L16 21 L5 18 L18 15 Z"
        fill="url(#dmg-crit-burst)"
        stroke="#0b0c10"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M14 12 L28 17 L27 12 L34 17 L29 22 L21 21 L15 24 L20 18 Z"
        fill="#fff2a6"
        opacity="0.85"
      />
    </svg>
  );
}

/** Glowing 4-point cross flare behind CRIT & CRIT+WEAK numbers */
function CritCrossFlare() {
  return (
    <svg
      viewBox="0 0 140 84"
      className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[142%] h-[195%] pointer-events-none select-none -z-10"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="dmg-flare-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="28%" stopColor="#ff884d" stopOpacity="0.72" />
          <stop offset="65%" stopColor="#ff3311" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ff2200" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="dmg-flare-ray-h" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ff3b1f" stopOpacity="0" />
          <stop offset="32%" stopColor="#ff6b35" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="68%" stopColor="#ff6b35" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ff3b1f" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="dmg-flare-ray-v" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff3b1f" stopOpacity="0" />
          <stop offset="32%" stopColor="#ff6b35" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
          <stop offset="68%" stopColor="#ff6b35" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ff3b1f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="42" rx="46" ry="26" fill="url(#dmg-flare-glow)" />
      <g transform="rotate(14 70 42)">
        <polygon points="70,2 74,42 70,82 66,42" fill="url(#dmg-flare-ray-v)" />
        <polygon points="8,42 70,38.5 132,42 70,45.5" fill="url(#dmg-flare-ray-h)" />
        <circle cx="70" cy="42" r="7.5" fill="#ffffff" opacity="0.92" />
      </g>
    </svg>
  );
}

/**
 * Pure boxless layered bold italic game font: thick dark outline + crisp vertical gradient fill.
 */
function OutlinedGameNumber({
  text,
  gradientCss,
  sizeClass,
  glowShadow,
}: {
  text: string;
  gradientCss: string;
  sizeClass: string;
  glowShadow?: string;
}) {
  return (
    <span className={`relative inline-block font-black italic tabular-nums leading-none tracking-tight ${sizeClass}`}>
      {/* Bottom thick dark outline & drop shadow (generous right padding prevents italic bg-clip-text clipping) */}
      <span
        aria-hidden="true"
        className="inline-block select-none pl-1.5 pr-3.5 py-0.5"
        style={{
          color: "#0b0d14",
          WebkitTextStroke: "5.5px #0b0d14",
          textShadow: glowShadow ?? "0 3px 6px rgba(0,0,0,0.85)",
        }}
      >
        {text}
      </span>
      {/* Top crisp gradient fill with identical padding so italic right overhang is NEVER blackened */}
      <span
        className="absolute inset-0 inline-block select-none pl-1.5 pr-3.5 py-0.5 bg-clip-text text-transparent"
        style={{
          backgroundImage: gradientCss,
        }}
      >
        {text}
      </span>
    </span>
  );
}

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
  const isCrit = tag === "CRIT";
  const isWeakBlock = tag === "WEAK+BLOCK";
  const isMissBlock = tag === "MISS+BLOCK";
  const isWeak = tag === "WEAK";
  const isBlock = tag === "BLOCK";
  const isMiss = tag === "MISS";
  const isBlockedHit = tag.includes("BLOCK");

  // +15% larger typography across all damage variants
  let gradientCss = "linear-gradient(180deg, #ffffff 0%, #f1f5f9 55%, #cbd5e1 100%)";
  let sizeClass = "text-[35px] lg:text-[42px]";
  let glowShadow = "0 3px 6px rgba(0,0,0,0.85)";

  if (isCritWeak) {
    gradientCss = "linear-gradient(180deg, #ff331f 0%, #ff7b29 48%, #ffe44d 100%)";
    sizeClass = "text-[42px] lg:text-[48px]";
    glowShadow = "0 0 12px rgba(255,90,31,0.75), 0 3px 6px rgba(0,0,0,0.92)";
  } else if (isCrit) {
    gradientCss = "linear-gradient(180deg, #ff3b22 0%, #ff6b35 52%, #ffa86b 100%)";
    sizeClass = "text-[42px] lg:text-[48px]";
    glowShadow = "0 0 12px rgba(255,68,34,0.8), 0 3px 6px rgba(0,0,0,0.92)";
  } else if (isWeak || isWeakBlock) {
    gradientCss = "linear-gradient(180deg, #fff9b8 0%, #fde047 52%, #eab308 100%)";
    sizeClass = "text-[35px] lg:text-[44px]";
    glowShadow = "0 0 8px rgba(250,204,21,0.45), 0 3px 6px rgba(0,0,0,0.9)";
  } else if (isMiss || isMissBlock) {
    gradientCss = "linear-gradient(180deg, #cbd5e1 0%, #94a3b8 55%, #64748b 100%)";
    sizeClass = "text-[35px] lg:text-[42px]";
  }

  const { xJitter, yJitter } = getDeterministicJitter(hit.id);
  const { translateY, scale, opacity } = computeFloatMotion(
    hit.ageSec,
    hit.lifetimeSec,
    isBlockedHit,
    yJitter,
    isCritWeak ? 70 : 56,
  );

  return (
    <div
      key={hit.id}
      style={{
        transform: `translate3d(calc(-50% + ${xJitter.toFixed(1)}px), ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(3)})`,
        opacity: Number(opacity.toFixed(3)),
        willChange: "transform, opacity",
      }}
      className="absolute top-0 left-1/2 inline-flex items-center justify-center gap-0.5 whitespace-nowrap"
    >
      {(isCrit || isCritWeak) && <CritCrossFlare />}

      {isCritWeak && (
        <span className="relative inline-flex items-center mr-0.5">
          <CritStarburstIcon className="w-9 h-9 lg:w-[42px] lg:h-[42px] -mr-3.5" />
          <CrosshairIcon className="w-7 h-7 lg:w-8 lg:h-8 relative z-10" />
        </span>
      )}
      {isCrit && <CritStarburstIcon className="w-9 h-9 lg:w-[42px] lg:h-[42px] -mr-0.5" />}
      {isWeak && <CrosshairIcon className="w-7 h-7 lg:w-8 lg:h-8 mr-0.5" />}
      {isBlock && <ShieldIcon className="w-7 h-7 lg:w-8 lg:h-8 mr-0.5" />}
      {isMissBlock && <ShieldIcon className="w-7 h-7 lg:w-8 lg:h-8 mr-0.5" />}
      {isWeakBlock && (
        <span className="relative inline-flex items-center mr-0.5">
          <ShieldIcon className="w-7 h-7 lg:w-8 lg:h-8" />
          <CrosshairIcon className="w-6 h-6 lg:w-7 lg:h-7 -ml-4 mt-2.5 relative z-10" />
        </span>
      )}

      <OutlinedGameNumber
        text={digits}
        gradientCss={gradientCss}
        sizeClass={sizeClass}
        glowShadow={glowShadow}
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
    <div className="absolute -top-4 left-1/2 w-0 h-0 z-40 pointer-events-none select-none overflow-visible">
      {/* Direct & Multi-Hit Damage Numbers (pure boxless floating text) */}
      {hits.map((hit) => renderFloatingHit(hit))}

      {/* DoT (white) & Heal/HoT (bright lime-green +NNN) Floating Numbers (+15% larger) */}
      {popups.slice(0, 4).map((p) => {
        const isHeal = p.kind === "hot" || p.kind === "heal";
        const isStationaryPopup = p.kind === "dot" || p.kind === "hot";
        const text = isHeal
          ? `+${Math.max(0, Math.round(p.amount))}`
          : `${Math.max(0, Math.round(p.amount))}`;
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
            className="absolute top-0 left-1/2 whitespace-nowrap"
          >
            <OutlinedGameNumber
              text={text}
              gradientCss={
                isHeal
                  ? "linear-gradient(180deg, #a6ff73 0%, #76ff4d 52%, #39d926 100%)"
                  : "linear-gradient(180deg, #ffffff 0%, #f1f5f9 55%, #cbd5e1 100%)"
              }
              sizeClass="text-[35px] lg:text-[42px]"
              glowShadow={
                isHeal
                  ? "0 0 10px rgba(118,255,77,0.45), 0 3px 6px rgba(0,0,0,0.9)"
                  : "0 3px 6px rgba(0,0,0,0.9)"
              }
            />
          </div>
        );
      })}
    </div>
  );
}
