"use client";

import React from "react";
import { formationCounts } from "@/lib/guideCatalog";

/**
 * 인게임 진형 창 그림을 따라 만든 진형 아이콘 (사용자 2026-12-09).
 * 후방 = 빨간 원판(번호), 전방 = 파란 방패(번호). 둘 다 왼쪽 아래 → 오른쪽 위로 비스듬히.
 * 후방 줄이 왼쪽(뒤), 전방 줄이 오른쪽(앞). mirrored 면 좌우를 뒤집어 적군이 마주보게.
 */
/** 인게임 그림 번호: 01 기본 / 02 밸런스 / 03 공격 / 04 보호 (드라이브 Atl_TeamDeck_01_Sprite_Deck_0N, 작은 반짝이는 Deck_S_0N) */
function formationArtNo(formation: string): string | null {
  if (formation.startsWith("기본")) return "01";
  if (formation.startsWith("밸런스")) return "02";
  if (formation.startsWith("공격")) return "03";
  if (formation.startsWith("보호")) return "04";
  return null;
}

export default function FormationIcon({
  formation,
  mirrored = false,
  className,
  variant = "svg",
}: {
  formation: string;
  mirrored?: boolean;
  className?: string;
  /** small = 편성 카드 원형 버튼용 반짝이(빨강 후방·파랑 전방), large = 진형 창 그림, svg = 직접 그린 번호판 */
  variant?: "small" | "large" | "svg";
}) {
  const artNo = formationArtNo(formation);
  if (artNo && variant !== "svg") {
    const src =
      variant === "small"
        ? `/sim-ui/Atl_TeamDeck_01_Sprite_Deck_S_${artNo}.png`
        : `/sim-ui/Atl_TeamDeck_01_Sprite_Deck_${artNo}.png`;
    return (
      <img
        src={src}
        alt={formation}
        draggable={false}
        className={`object-contain ${className ?? ""}`}
        style={mirrored ? { transform: "scaleX(-1)" } : undefined}
      />
    );
  }
  const { front, back } = formationCounts(formation);
  const W = 100;
  const H = 64;
  const BACK_STEP = { x: 10, y: -7 };
  const FRONT_STEP = { x: 13, y: -9.5 };
  // 전체 폭을 가운데 맞춤
  const backSpan = back > 0 ? (back - 1) * BACK_STEP.x : 0;
  const frontSpan = front > 0 ? (front - 1) * FRONT_STEP.x : 0;
  const gap = back > 0 && front > 0 ? 12 : 0;
  const total = backSpan + gap + frontSpan;
  const startX = (W - total) / 2;
  const backY0 = 44 + (back - 1) * 2;
  const frontY0 = 50 + (front - 1) * 2.5;

  const mx = (x: number) => (mirrored ? W - x : x);

  const discs = Array.from({ length: back }, (_, i) => ({
    num: front + 1 + i,
    x: startX + i * BACK_STEP.x,
    y: backY0 + i * BACK_STEP.y,
  }));
  const shields = Array.from({ length: front }, (_, i) => ({
    num: 1 + i,
    x: startX + backSpan + gap + i * FRONT_STEP.x,
    y: frontY0 + i * FRONT_STEP.y,
  }));

  // 뒤쪽(위쪽)부터 그려야 앞쪽이 위에 겹침
  const items = [
    ...discs.map((d) => ({ ...d, kind: "back" as const })),
    ...shields.map((s) => ({ ...s, kind: "front" as const })),
  ].sort((a, b) => a.y - b.y);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-label={formation}>
      <defs>
        <linearGradient id="fi-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8a9b" />
          <stop offset="1" stopColor="#c8283f" />
        </linearGradient>
        <linearGradient id="fi-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d4ff" />
          <stop offset="0.5" stopColor="#6f86f0" />
          <stop offset="1" stopColor="#3b4fc4" />
        </linearGradient>
      </defs>
      {items.map((it) => {
        const x = mx(it.x);
        if (it.kind === "back") {
          return (
            <g key={`b${it.num}`}>
              <ellipse cx={x} cy={it.y + 3.2} rx={6.2} ry={2.4} fill="#7a1022" opacity={0.55} />
              <ellipse cx={x} cy={it.y + 1.6} rx={6} ry={2.6} fill="url(#fi-red)" stroke="#fff" strokeWidth={0.6} />
              <text
                x={x}
                y={it.y - 0.3}
                textAnchor="middle"
                fontSize={9}
                fontWeight={900}
                fill="#e23a54"
                stroke="#fff"
                strokeWidth={1.6}
                paintOrder="stroke"
              >
                {it.num}
              </text>
            </g>
          );
        }
        const s = 1;
        const p = `M ${x} ${it.y - 10 * s} L ${x + 6.5 * s} ${it.y - 7.5 * s} L ${x + 6 * s} ${it.y - 1 * s} Q ${x + 4.5 * s} ${it.y + 4 * s} ${x} ${it.y + 6 * s} Q ${x - 4.5 * s} ${it.y + 4 * s} ${x - 6 * s} ${it.y - 1 * s} L ${x - 6.5 * s} ${it.y - 7.5 * s} Z`;
        return (
          <g key={`f${it.num}`}>
            <ellipse cx={x} cy={it.y + 7} rx={6.5} ry={2.2} fill="#1e2a78" opacity={0.45} />
            <path d={p} fill="url(#fi-blue)" stroke="#e8edff" strokeWidth={0.9} />
            <text
              x={x}
              y={it.y + 2}
              textAnchor="middle"
              fontSize={9}
              fontWeight={900}
              fill="#fff"
              stroke="#2b3aa0"
              strokeWidth={1.2}
              paintOrder="stroke"
            >
              {it.num}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
