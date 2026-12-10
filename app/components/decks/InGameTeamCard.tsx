"use client";

import React from "react";
import { DrawnDiamond, DrawnRing, DRAWN_RING_GLOW, useDrawnDecor, useUrlFlag } from "@/components/decks/DrawnDecor";
import TranscendStars from "@/components/heroes/TranscendStars";
import { AlertTriangle, Footprints, PawPrint, Plus, RotateCcw, Search, Settings2 } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import HeroIcon, { heroPortraitSrc, useHeroPortraits } from "@/components/heroes/HeroIcon";
import FormationIcon from "@/components/decks/FormationIcon";
import { computeGearSubTotals, GearSetItem, PetItem } from "@/lib/growth";
import { formationCounts, GuideHeroSlot, GuideTeamConfig } from "@/lib/guideCatalog";
import { petCropSrc, hasPetCrop } from "@/components/pets/petCrop";

function slotFormId(hero: HeroListItem, form: string): string | undefined {
  return hero.forms?.find((f) => f.form === form)?.id;
}

function calcSlotSpeed(slot: GuideHeroSlot): number {
  if (!slot.heroId) return 0;
  const baseSpeed = 28;
  if (slot.compactSubOptions && slot.compactSubOptions.length > 0) {
    const spdOpt = slot.compactSubOptions.find((o) => o.key === "speed");
    return baseSpeed + (spdOpt ? spdOpt.count * 4 : 0);
  }
  const gearSlots = [...(slot.weapons || []), ...(slot.armors || [])];
  if (!gearSlots.length) return baseSpeed;
  const sub = computeGearSubTotals(gearSlots);
  return baseSpeed + (sub.speed || 0);
}

export function getHeroRoleStyle(role: string): { icon: string; bg: string } {
  if (role.includes("공격")) return { icon: "⚔", bg: "bg-red-600 text-white" };
  if (role.includes("마법")) return { icon: "✦", bg: "bg-blue-600 text-white" };
  if (role.includes("방어")) return { icon: "🛡", bg: "bg-amber-600 text-white" };
  if (role.includes("지원")) return { icon: "✚", bg: "bg-emerald-600 text-white" };
  return { icon: "★", bg: "bg-purple-600 text-white" };
}

export function getHeroRarityBg(rarity: string): { cardBg: string; border: string } {
  if (rarity.includes("구세나"))
    return {
      cardBg: "bg-gradient-to-b from-fuchsia-600/80 via-purple-700/80 to-indigo-900",
      border: "border-fuchsia-300",
    };
  if (rarity.includes("스페셜"))
    return {
      cardBg: "bg-gradient-to-b from-rose-500/80 via-amber-500/80 to-orange-900",
      border: "border-amber-200",
    };
  if (rarity.includes("전설"))
    return {
      cardBg: "bg-gradient-to-b from-amber-500/80 via-orange-600/80 to-amber-950",
      border: "border-amber-400",
    };
  if (rarity.includes("희귀"))
    return {
      cardBg: "bg-gradient-to-b from-sky-500/80 via-blue-700/80 to-slate-900",
      border: "border-sky-300",
    };
  return {
    cardBg: "bg-gradient-to-b from-emerald-600/70 to-slate-900",
    border: "border-emerald-300",
  };
}

/** 2D Staggered In-Game Formation Symbol (Back=Red Left-Up, Front=Blue Right-Down) */
export function FormationDiamondSymbol({
  front,
  back,
  size = "md",
}: {
  front: number;
  back: number;
  size?: "sm" | "md";
}) {
  const dot = size === "sm" ? "w-1.5 h-1.5" : "w-2 h-2";
  const renderCol = (count: number, colorClass: string) => (
    <div className="flex flex-col items-center justify-center gap-0.5">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          style={{
            transform: `translateX(${(count - 1 - i) * 2.5 - (count - 1) * 1.25}px) rotate(45deg)`,
          }}
          className={`${dot} rounded-[1.5px] ${colorClass} shadow-sm inline-block`}
        />
      ))}
    </div>
  );

  return (
    <div className="flex items-center justify-center gap-1.5">
      {back > 0 && renderCol(back, "bg-rose-400 shadow-rose-500/50")}
      {front > 0 && renderCol(front, "bg-sky-400 shadow-sky-500/50")}
    </div>
  );
}

/** 인게임 빈 칸: 별 무늬 판(Hero_L2_GradeEmpty02) + 흰 +(Atl_TeamDeck_03_Sprite_4) */
function IngameEmptyMark({ pet = false }: { pet?: boolean }) {
  return (
    <>
      <img
        src={pet ? "/sim-ui/Atl_UI-Kit_01_Sprite_24.png" : "/sim-ui/Atl_UI-Kit_01_Sprite_23.png"}
        alt=""
        draggable={false}
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 pointer-events-none ${
          pet
            ? "-translate-y-1/2 w-[78%] h-[78%] object-contain opacity-40"
            : "-translate-y-[52%] w-[85%] h-[85%] object-contain opacity-[.28] brightness-[1.8] grayscale"
        }`}
      />
      <img
        src="/sim-ui/Atl_TeamDeck_03_Sprite_4.png"
        alt="+"
        draggable={false}
        className="relative w-[42%] h-[42%] object-contain pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]"
      />
    </>
  );
}

/**
 * 인게임 칸 모양: 왼쪽 위·오른쪽 아래만 둥글고 오른쪽 위·왼쪽 아래는 거의 각진 모양.
 * 드라이브 Item/BG/Item_GradeBG04(126px)의 모서리를 잰 값(둥근 쪽 반지름 ≈ 21%, 각진 쪽 ≈ 3%)을 칸 크기에 맞춤 (사용자 2026-12-09 18:06Z)
 */
export const INGAME_TILE_RADIUS = "13px 3px 13px 3px";

/** 정원이 찬 빈 칸: 인게임 연습 전투의 붉은 칸 + 대각선 (드라이브에 그림 없음 → CSS·SVG 로 재현, 사용자 2026-12-09) */
function IngameBlockedMark() {
  return (
    <>
      <img
        src="/sim-ui/Atl_UI-Kit_01_Sprite_23.png"
        alt=""
        draggable={false}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[52%] w-[85%] h-[85%] object-contain opacity-[.12] grayscale pointer-events-none"
      />
      <svg viewBox="0 0 100 100" className="absolute inset-[10%] pointer-events-none" aria-hidden>
        <line x1="8" y1="92" x2="92" y2="8" stroke="#b98a86" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="8" cy="92" r="4.2" fill="#b98a86" />
        <circle cx="92" cy="8" r="4.2" fill="#b98a86" />
      </svg>
    </>
  );
}

export default function InGameTeamCard({
  ingameHeroBg = false,
  ingameFrame = false,
  mirrored = false,
  maxHeroes,
  team,
  heroes,
  pets,
  isActive,
  selectedSlotIdx,
  isPetSelected = false,
  compact = false,
  readOnly = false,
  accent = "default",
  duplicateHeroIds,
  onSelectTeam,
  onSelectSlot,
  onRemoveSlot,
  onMoveOrSwapSlot,
  onDropHero,
  onDropPet,
  onSelectPetSlot,
  onOpenHeroInfo,
  onOpenPetModal,
  onOpenFormationModal,
  onOpenSkillReserveModal,
  onResetTeam,
}: {
  team: GuideTeamConfig;
  teamSize?: 3 | 5;
  heroes: HeroListItem[];
  gearSets?: GearSetItem[];
  pets: PetItem[];
  isActive: boolean;
  selectedSlotIdx: number | null;
  isPetSelected?: boolean;
  compact?: boolean;
  readOnly?: boolean;
  accent?: "default" | "attack" | "defense";
  duplicateHeroIds?: Set<string>;
  onSelectTeam?: () => void;
  onSelectSlot?: (slotIdx: number) => void;
  onRemoveSlot?: (slotIdx: number) => void;
  onMoveOrSwapSlot?: (fromIdx: number, toIdx: number) => void;
  /** 아래 선택 줄에서 끌어온 영웅 놓기 (dataTransfer "application/x-sim-hero" = heroId) */
  onDropHero?: (slotIdx: number, heroId: string) => void;
  /** 아래 선택 줄에서 끌어온 펫 놓기 (dataTransfer "application/x-sim-pet" = 펫 이름) */
  onDropPet?: (petName: string) => void;
  onSelectPetSlot?: () => void;
  onOpenHeroInfo?: (slotIdx: number) => void;
  onOpenPetModal?: () => void;
  onOpenFormationModal?: () => void;
  onOpenSkillReserveModal?: () => void;
  onResetTeam?: () => void;
  /** 영웅 아이콘 뒤에 인게임 등급 배경(주황/파랑) 깔기 — 시뮬레이터 편성에서만 */
  ingameHeroBg?: boolean;
  /** 좌우 대칭(적군): 영웅 칸만 뒤집어 전열이 왼쪽(아군 쪽)을 보게. 펫·진형·예약 줄은 인게임처럼 오른쪽 그대로 (사용자 2026-12-09) */
  mirrored?: boolean;
  /** 인게임 연습 전투 편성 판 모양(반투명 남색 판·연보라 테두리·◆·별 무늬 빈 칸·장화 속공) — 시뮬레이터 편성에서만 */
  ingameFrame?: boolean;
  /** 이 판에 넣을 수 있는 영웅 수(3대3 = 3). 다 차면 남은 빈 칸은 금지 표시 + 클릭·드롭 막음 */
  maxHeroes?: number;
}) {
  const drawnDecor = useDrawnDecor();
  // 미리보기(사용자 2026-12-09 19:05Z): ?stars=board 면 편성 판 영웅 칸 아래에 인게임처럼 별 6개 줄
  const boardStars = useUrlFlag("stars", "board") && Boolean(ingameFrame);
  const [dragFromIdx, setDragFromIdx] = React.useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = React.useState<number | null>(null);
  const [petDragOver, setPetDragOver] = React.useState(false);
  const [showSpeedOrder, setShowSpeedOrder] = React.useState(false);
  const isDraggingRef = React.useRef(false);
  // 팀 속공 말풍선 (사용자 2026-12-09 19:07Z): 속공 알약을 누르면 평타 순서 표시
  const [speedOpen, setSpeedOpen] = React.useState(false);
  const speedRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!speedOpen) return;
    const onDown = (e: PointerEvent) => {
      if (speedRef.current && !speedRef.current.contains(e.target as Node)) setSpeedOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [speedOpen]);

  const heroMap = new Map<string, HeroListItem>();
  heroes.forEach((h) => heroMap.set(h.id, h));
  const heroPortraits = useHeroPortraits();

  const heroCount = team.slots.filter((s) => Boolean(s.heroId)).length;
  const totalSpeed = team.slots.reduce((sum, s) => sum + calcSlotSpeed(s), 0);
  const speedOrderEntries = team.slots
    .map((s, idx) => {
      const hero = s.heroId ? heroMap.get(s.heroId) : undefined;
      if (!hero) return null;
      const spd = calcSlotSpeed(s);
      const slotNum = idx + 1;
      const posShort = s.position === "전열" ? "전" : "후";
      return {
        idx,
        slotNum,
        slotLabel: `${posShort}${slotNum}`,
        hero,
        speed: spd,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .sort((a, b) => b.speed - a.speed || a.slotNum - b.slotNum);
  const speedCounts = new Map<number, number>();
  speedOrderEntries.forEach((e) => speedCounts.set(e.speed, (speedCounts.get(e.speed) ?? 0) + 1));
  const { front, back } = formationCounts(team.formation);

  const frontSlots = team.slots
    .map((s, idx) => ({ s, idx }))
    .filter((x) => x.s.position === "전열");
  const backSlots = team.slots
    .map((s, idx) => ({ s, idx }))
    .filter((x) => x.s.position === "후열");

  const matchedPet = pets.find((p) => p.name === team.petName);
  const reservedCount = team.reservedSkills.length;

  const borderClass =
    accent === "attack"
      ? "border-amber-400/90 shadow-[0_0_24px_rgba(245,158,11,0.2)]"
      : accent === "defense"
      ? "border-sky-400/80 shadow-[0_0_20px_rgba(56,189,248,0.16)]"
      : isActive
      ? "border-[#efcf8d] ring-2 ring-[#efcf8d]/40 shadow-[0_10px_28px_rgba(15,23,42,0.35)]"
      : "border-slate-500/50 hover:border-slate-300/70";

  // Fixed dimensions so formation changes NEVER resize the card, and 5 teams fit cleanly in 1 row!
  const cardWidth = compact ? "w-[186px]" : "w-[228px]";
  const bodyHeight = compact ? "h-[246px]" : "h-[304px]";
  // 시뮬레이터 편성 판(ingameFrame)은 인게임처럼 정사각 (66x70 은 세로로 길어 보임, 사용자 2026-12-09 18:07Z)
  const tileSize = compact ? "w-[54px] h-[56px]" : ingameFrame ? "w-[66px] h-[66px]" : "w-[66px] h-[70px]";
  const imgHeight = compact ? "h-[40px]" : "h-[52px]";
  const petBoxSize = compact ? "w-[50px] h-[54px]" : ingameFrame ? "w-[62px] h-[62px]" : "w-[60px] h-[64px]";
  const circleSize = compact ? "w-[44px] h-[44px]" : "w-[54px] h-[54px]";

  const renderSlotTile = (entry: { s: GuideHeroSlot; idx: number }) => {
    const { s, idx } = entry;
    const hero = heroMap.get(s.heroId);
    const isDup = Boolean(s.heroId && duplicateHeroIds?.has(s.heroId));
    const isBlocked = !hero && maxHeroes !== undefined && heroCount >= maxHeroes;
    const isSelected = isActive && selectedSlotIdx === idx && !isPetSelected && !isBlocked;
    const rarityStyle = hero ? getHeroRarityBg(hero.rarity_label) : null;
    const spd = calcSlotSpeed(s);
    const isDropTarget = dragOverIdx === idx;
    const isDraggingThis = dragFromIdx === idx;

    return (
      <div
        key={s.slot}
        className={`relative group ${isDraggingThis ? "opacity-50" : ""}`}
        onDragOver={(e) => {
          if (readOnly) return;
          if (isBlocked && e.dataTransfer.types.includes("application/x-sim-hero")) return;
          if (onDropHero && e.dataTransfer.types.includes("application/x-sim-hero")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            if (dragOverIdx !== idx) setDragOverIdx(idx);
            return;
          }
          if (dragFromIdx === null || dragFromIdx === idx) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (dragOverIdx !== idx) setDragOverIdx(idx);
        }}
        onDragLeave={() => {
          if (dragOverIdx === idx) setDragOverIdx(null);
        }}
        onDrop={(e) => {
          if (readOnly) return;
          e.preventDefault();
          e.stopPropagation();
          const droppedHero = e.dataTransfer.getData("application/x-sim-hero");
          if (droppedHero) {
            onDropHero?.(idx, droppedHero);
            setDragOverIdx(null);
            return;
          }
          const raw = e.dataTransfer.getData("text/plain");
          const from = dragFromIdx !== null ? dragFromIdx : Number(raw);
          if (!Number.isNaN(from) && from !== idx) {
            onMoveOrSwapSlot?.(from, idx);
          }
          setDragFromIdx(null);
          setDragOverIdx(null);
          setTimeout(() => {
            isDraggingRef.current = false;
          }, 50);
        }}
      >
        <button
          type="button"
          draggable={!readOnly && Boolean(hero)}
          onDragStart={(e) => {
            if (readOnly || !hero) {
              e.preventDefault();
              return;
            }
            isDraggingRef.current = true;
            setDragFromIdx(idx);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(idx));
          }}
          onDragEnd={() => {
            setDragFromIdx(null);
            setDragOverIdx(null);
            setTimeout(() => {
              isDraggingRef.current = false;
            }, 50);
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (isDraggingRef.current) return;
            onSelectTeam?.();
            if (readOnly) return;
            // 시뮬레이터 편성 판: 편성된 영웅을 누르면 '선택' → 다른 칸을 누르면 자리 교체·이동, 아래 목록을 누르면 그 자리에 대신 편성.
            // 선택된 영웅을 한 번 더 누르면 편성에서 빼기 (사용자 2026-12-09 17:58Z)
            if (ingameFrame && onSelectSlot) {
              const selIdx = isActive && !isPetSelected ? selectedSlotIdx : null;
              const selHasHero = selIdx !== null && Boolean(team.slots[selIdx]?.heroId);
              if (selHasHero && selIdx !== idx) {
                onMoveOrSwapSlot?.(selIdx!, idx);
                return;
              }
              if (hero) {
                if (selIdx === idx) onRemoveSlot?.(idx);
                else onSelectSlot(idx);
                return;
              }
              if (isBlocked) return;
              onSelectSlot(idx);
              return;
            }
            if (hero) {
              if (onRemoveSlot) onRemoveSlot(idx);
              else onSelectSlot?.(idx);
            } else if (isBlocked) {
              return;
            } else {
              onSelectSlot?.(idx);
            }
          }}
          style={ingameFrame ? { borderRadius: INGAME_TILE_RADIUS } : undefined}
          className={`relative ${tileSize} ${ingameFrame ? "" : "rounded-xl"} ${ingameFrame && hero && !isDropTarget ? "border-0" : "border-2"} transition flex flex-col items-center justify-center overflow-hidden ${
            isDropTarget
              ? `border-cyan-300 ring-2 ring-cyan-300/90 shadow-[0_0_16px_rgba(34,211,238,0.75)] scale-[1.06] ${rarityStyle?.cardBg || "bg-slate-800"}`
              : isSelected
              ? ingameFrame
                ? // 인게임: 칸 자체 테두리만 금빛 강조 (사용자 2026-12-09 09:22Z)
                  hero
                  ? // 편성된 영웅 선택(자리 교체·대신 편성 대기): 금빛 테두리 + 밝은 빛을 더 강하게 (사용자 2026-12-09 17:58Z)
                    `ring-[2.5px] ring-[#f6d77e] shadow-[0_0_16px_4px_rgba(255,206,92,0.85)] scale-[1.04] z-[2] ${rarityStyle?.cardBg || "bg-slate-900"}`
                  : `border-[#f3d27a] shadow-[0_0_10px_rgba(243,210,122,0.8)] bg-[#9aa3c4]/15`
                : `border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_14px_rgba(251,191,36,0.7)] scale-[1.03] ${rarityStyle?.cardBg || "bg-slate-900"}`
              : hero
              ? isDup
                ? `border-red-400 ${rarityStyle?.cardBg || "bg-slate-900"}`
                : ingameFrame
                ? // 선택 안 된 영웅은 틀 그대로(테두리 없음), 선택된 칸만 금테 (사용자 2026-12-09 18:10Z)
                  `${rarityStyle?.cardBg || "bg-slate-900"} hover:brightness-110 cursor-grab active:cursor-grabbing`
                : `${rarityStyle?.border || "border-amber-300"} ${rarityStyle?.cardBg || "bg-slate-900"} hover:border-amber-200 cursor-grab active:cursor-grabbing`
              : isBlocked && ingameFrame
              ? "border-[#a8767a]/45 bg-[#7a3f45]/45 cursor-not-allowed"
              : isBlocked
              ? "border-red-400/40 border-dashed bg-red-950/40 cursor-not-allowed"
              : ingameFrame
              ? "border-white/25 bg-[#9aa3c4]/15 hover:border-white/50 hover:bg-[#9aa3c4]/25"
              : "border-slate-500/40 border-dashed bg-slate-800/50 hover:border-amber-300/70 hover:bg-slate-700/60"
          }`}
          title={
            hero
              ? readOnly
                ? `${hero.name} (${s.transcendence}초 · ${s.position})`
                : ingameFrame
                ? `${hero.name} (${s.transcendence}초 · ${s.position}) — 클릭: 선택(다시 누르면 빼기) → 다른 칸 클릭: 자리 교체 / 아래 목록 클릭: 대신 편성 / 우하단: 정보 보기`
                : `${hero.name} (${s.transcendence}초 · ${s.position}) — 클릭: 편성 빼기 / 드래그: 위치 이동·교체 / 우하단: 정보 보기`
              : isBlocked
              ? `편성 인원 ${maxHeroes}명이 다 찼어요 — 다른 영웅을 빼야 넣을 수 있어요`
              : "클릭하여 슬롯 활성화 또는 영웅을 여기로 드래그"
          }
        >
          {hero ? (
            <>
              {/* 도감과 같은 영웅 아이콘: 크롭 사진 + 반짝이 + 역할형 + 초월 pill (사용자 2026-12-09) */}
              <HeroIcon
                name={hero.name}
                role={hero.role}
                rarityLabel={hero.rarity_label}
                img={
                  (slotFormId(hero, s.form) && heroPortraits?.form[slotFormId(hero, s.form)!]) ||
                  heroPortraits?.hero[hero.id] ||
                  hero.forms?.find((f) => f.form === s.form)?.image_path ||
                  hero.image_path ||
                  ""
                }
                transcendence={boardStars ? undefined : s.transcendence}
                awakened={s.form === "각성"}
                square={false}
                pillSize="sm"
                ingameBg={ingameHeroBg}
                rarityCode={hero.rarity_code}
                className={`w-full ${ingameFrame ? (boardStars ? "h-[calc(100%-14px)] shrink-0" : "h-full") : imgHeight}`}
              />
              {/* 별 줄 = 이름 띠처럼 그림 아래 따로 둔 검은 띠 (그라데이션 없음, 사용자 2026-12-09 19:09Z) */}
              {boardStars && (
                <span className="w-full h-[14px] shrink-0 bg-black/95 flex items-center justify-center pointer-events-none">
                  <TranscendStars transcendence={s.transcendence} awakened={s.form === "각성"} size={13} className="" />
                </span>
              )}

              {/* 시뮬레이터 편성 판(ingameFrame)은 '각' 표시·속공 숫자 없이 (사용자 2026-12-09 19:00Z). 덱 편성 탭은 그대로 */}
              {!ingameFrame && (
                <span className="absolute top-0.5 right-0.5 px-0.5 rounded bg-black/75 text-[8px] font-bold text-amber-200">
                  {spd}
                </span>
              )}

              {s.form === "각성" && !isDup && !ingameFrame && (
                <span className="absolute top-0.5 left-0.5 px-0.5 rounded bg-purple-600/95 text-[7px] font-black text-white">
                  각
                </span>
              )}

              {isDup && (
                <span className="absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-red-600 text-white grid place-items-center">
                  <AlertTriangle className="w-2.5 h-2.5" />
                </span>
              )}

              {/* 시뮬레이터 편성 판(ingameFrame)은 이름 띠 없이 사진만 (사용자 2026-12-09 17:55Z). 덱 편성 탭은 그대로 */}
              {!ingameFrame && (
                <div className="w-full h-[16px] bg-black/95 px-0.5 flex items-center justify-center">
                  <span className="text-[9px] font-black text-white truncate">{hero.name}</span>
                </div>
              )}
            </>
          ) : isBlocked ? (
            <IngameBlockedMark />
          ) : ingameFrame ? (
            <IngameEmptyMark />
          ) : (
            <div className="flex flex-col items-center gap-0.5 text-slate-400">
              <Plus className="w-3.5 h-3.5" />
              <span className="text-[8px] font-bold">{s.position}</span>
            </div>
          )}
        </button>


        {hero && onOpenHeroInfo && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectTeam?.();
              onOpenHeroInfo(idx);
            }}
            title="영웅 상세 정보 보기"
            className={`absolute ${boardStars ? "-top-1" : "-bottom-1"} -right-1 w-6 h-6 rounded-full bg-[#17263d] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-300/80 grid place-items-center shadow transition z-10`}
          >
            <Search className="w-[15px] h-[15px]" />
          </button>
        )}
      </div>
    );
  };

  const ingameBorder = isActive
    ? "border-[#e8c77a] shadow-[0_0_18px_rgba(232,199,122,.45),inset_0_0_12px_rgba(232,199,122,.18)]"
    : "border-[#a5a3c9]/80 shadow-[0_6px_20px_rgba(0,0,0,.35)]";

  return (
    <div
      onClick={onSelectTeam}
      className={
        ingameFrame
          ? `relative rounded-[16px] border-[1.5px] p-2.5 pt-3 text-white flex flex-col justify-between gap-2 cursor-pointer transition select-none shrink-0 ${cardWidth} ${ingameBorder}`
          : `rounded-2xl bg-gradient-to-b from-[#2b3042]/95 via-[#232736]/95 to-[#1b1e2b]/95 border p-2.5 text-white flex flex-col justify-between gap-2 cursor-pointer transition select-none shrink-0 ${cardWidth} ${borderClass}`
      }
      style={
        ingameFrame
          ? {
              background: isActive
                ? "linear-gradient(180deg,rgba(78,74,70,.62) 0%,rgba(46,44,52,.72) 100%)"
                : "linear-gradient(180deg,rgba(74,78,108,.55) 0%,rgba(40,43,64,.68) 100%)",
              backdropFilter: "blur(2px)",
            }
          : undefined
      }
    >
      {/* 인게임 판 위·아래 가운데 ◆ (Atl_UI-PopUP_06_Sprite_3) */}
      {ingameFrame && (
        <>
          {drawnDecor ? (
            <>
              <DrawnDiamond className="absolute left-1/2 -translate-x-1/2 -top-[11px] w-5 h-5 pointer-events-none" />
              <DrawnDiamond className="absolute left-1/2 -translate-x-1/2 -bottom-[11px] w-5 h-5 pointer-events-none rotate-180" />
            </>
          ) : (
            <>
              <img
                src="/sim-ui/Atl_UI-PopUP_06_Sprite_3.png"
                alt=""
                aria-hidden="true"
                className="absolute left-1/2 -translate-x-1/2 -top-[11px] w-5 h-5 pointer-events-none"
              />
              <img
                src="/sim-ui/Atl_UI-PopUP_06_Sprite_3.png"
                alt=""
                aria-hidden="true"
                className="absolute left-1/2 -translate-x-1/2 -bottom-[11px] w-5 h-5 pointer-events-none rotate-180"
              />
            </>
          )}
        </>
      )}
      {/* Top Bar */}
      {ingameFrame ? (
        <div className="relative flex justify-end pt-4 -mb-1">
          {/* 인게임 속공 알약(사용자 2026-12-09 19:22Z 캡처): 영웅 칸들 위 오른쪽, 폭 ≈ 영웅 칸 1.3배·높이 ≈ 0.55배 */}
            <div ref={speedRef} className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSpeedOpen((v) => !v);
                }}
                title="눌러서 평타 순서 보기"
                className="inline-flex items-center justify-center gap-1 h-[34px] w-[80px] pl-1 pr-2 text-[16px] font-black text-white hover:brightness-125 transition"
                style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center / 100% 100% no-repeat' }}
              >
                <img src="/sim-ui/Atl_HUD_05_Sprite_27.png" alt="속공" className="w-[24px] h-[24px] object-contain" />
                {totalSpeed}
              </button>
              {speedOpen && (() => {
                // 평타 줄 = 속공 높은 순, 같으면 진형 번호 순 (사용자 2026-12-09 19:13Z)
                const order = team.slots
                  .map((sl, i) => ({ sl, i, h: heroMap.get(sl.heroId), spd: calcSlotSpeed(sl) }))
                  .filter((x) => x.h)
                  .sort((a, b) => b.spd - a.spd || a.sl.slot - b.sl.slot);
                return (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute top-full mt-2 z-30 w-[320px] rounded-md bg-white text-slate-800 shadow-[0_8px_24px_rgba(0,0,0,.55)] ${
                      mirrored ? "left-0" : "right-0"
                    }`}
                  >
                    <div className="px-3 pt-2 pb-1.5 text-[14px] font-black border-b border-slate-200">팀 속공</div>
                    <div className="px-3 py-2 space-y-2">
                      <p className="text-[12px] text-slate-600">팀 속공이 높은 팀이 첫 스킬 턴을 가져갑니다.</p>
                      {order.length === 0 ? (
                        <p className="text-[12px] text-slate-400">편성된 영웅이 없어요</p>
                      ) : (
                        <div className="flex items-center justify-center flex-wrap gap-1">
                          {order.map((x, k) => (
                            <React.Fragment key={x.sl.slot}>
                              {k > 0 && <span className="text-[16px] font-black text-slate-900">&gt;</span>}
                              <span className="flex flex-col items-center" title={`${x.h!.name} · 속공 ${x.spd}`}>
                                <span
                                  className="relative w-12 h-12 overflow-hidden bg-slate-700"
                                  style={{ borderRadius: "9px 2px 9px 2px" }}
                                >
                                  <img
                                    src={heroPortraitSrc(heroPortraits, x.h!.id, x.h!.image_path)}
                                    alt={x.h!.name}
                                    className="absolute inset-0 w-full h-full object-cover"
                                    draggable={false}
                                  />
                                </span>
                                <span className="text-[9px] font-bold text-slate-500 leading-tight">{x.spd}</span>
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          {/* 덱 이름 글씨는 뺌 (사용자 2026-12-09 08:29Z) — 되돌리기 버튼만 */}
          {!readOnly && onResetTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResetTeam();
              }}
              title="팀 초기화"
              className="absolute -right-4 -top-2 w-8 h-8 rounded-full grid place-items-center hover:brightness-125"
              style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_123.png") center / 100% 100% no-repeat' }}
            >
              {/* 되돌리기 = Atl_UI-Kit_01_Sprite_69, 원형 판 = Atl_UI-Kit_01_Sprite_123 */}
              <img src="/sim-ui/Atl_UI-Kit_01_Sprite_69.png" alt="" className="w-5 h-5" />
            </button>
          )}
        </div>
      ) : (
      <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1.5">
        <div className="text-[11px] font-black tracking-wide text-slate-100 truncate">
          {team.teamLabel}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowSpeedOrder((v) => !v);
            }}
            title="클릭하여 팀 속공 순서 보기"
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#151824] hover:bg-[#23283d] border border-[#efcf8d]/50 hover:border-[#efcf8d] text-[10px] font-black text-[#efcf8d] transition cursor-pointer"
          >
            <Footprints className="w-2.5 h-2.5" />
            {totalSpeed}
          </button>
          {!readOnly && onResetTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResetTeam();
              }}
              title="팀 초기화"
              className="w-4 h-4 rounded-full bg-white/10 hover:bg-white/20 grid place-items-center text-slate-300"
            >
              <RotateCcw className="w-2.5 h-2.5" />
            </button>
          )}
        </div>
      </div>
      )}

      {/* Main Body — Fixed Height so formation changes NEVER alter card size! */}
      <div className={`flex items-center justify-between gap-1.5 ${bodyHeight}`}>
        <div className={`flex items-center gap-1.5 h-full ${mirrored ? "flex-row-reverse" : ""}`}>
          <div className="flex flex-col items-center justify-center gap-1.5 h-full">
            {[...backSlots].reverse().map((entry) => renderSlotTile(entry))}
          </div>
          <div className="flex flex-col items-center justify-center gap-1.5 h-full">
            {[...frontSlots].reverse().map((entry) => renderSlotTile(entry))}
          </div>
        </div>

        {/* Right Column: Pet Portrait + ⚙ Detail | 2D Formation | 3-Star Skill Reserve */}
        <div className="flex flex-col items-center justify-evenly h-full shrink-0">
          {/* Pet Tile with Portrait + ⚙ Settings Button (아래 펫 줄에서 끌어다 놓기 가능) */}
          <div
            className={`relative rounded-xl transition ${petDragOver ? "ring-2 ring-cyan-300 scale-[1.06]" : ""}`}
            onDragOver={(e) => {
              if (readOnly || !onDropPet || !e.dataTransfer.types.includes("application/x-sim-pet")) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              if (!petDragOver) setPetDragOver(true);
            }}
            onDragLeave={() => setPetDragOver(false)}
            onDrop={(e) => {
              const name = e.dataTransfer.getData("application/x-sim-pet");
              setPetDragOver(false);
              if (!name || readOnly) return;
              e.preventDefault();
              e.stopPropagation();
              onDropPet?.(name);
            }}
          >
            <button
              type="button"
              disabled={readOnly}
              onClick={(e) => {
                e.stopPropagation();
                onSelectTeam?.();
                if (!readOnly) onSelectPetSlot?.();
              }}
              style={ingameFrame ? { borderRadius: INGAME_TILE_RADIUS } : undefined}
              className={`relative ${petBoxSize} ${ingameFrame ? "" : "rounded-xl"} ${ingameFrame && matchedPet ? "border-0" : "border-2"} overflow-hidden flex flex-col items-center justify-center text-center transition ${
                isActive && isPetSelected && ingameFrame
                  ? matchedPet
                    ? "ring-[2.5px] ring-[#f6d77e] shadow-[0_0_14px_3px_rgba(255,206,92,0.8)] bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700"
                    : "border-[#f3d27a] shadow-[0_0_10px_rgba(243,210,122,0.8)] bg-[#9aa3c4]/15"
                  : ingameFrame && matchedPet
                  ? "bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 hover:brightness-110"
                  : isActive && isPetSelected
                  ? "border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_14px_rgba(251,191,36,0.7)] bg-slate-900"
                  : matchedPet
                  ? matchedPet.rarity === "전설"
                    ? "border-amber-300 bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 hover:border-amber-100"
                    : matchedPet.rarity === "희귀"
                    ? "border-purple-300 bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-800 hover:border-purple-100"
                    : matchedPet.rarity === "고급"
                    ? "border-emerald-300 bg-gradient-to-b from-emerald-400 via-emerald-600 to-green-800 hover:border-emerald-100"
                    : "border-slate-300 bg-gradient-to-b from-slate-200 via-slate-300 to-slate-500 hover:border-white"
                  : ingameFrame
                  ? "border-white/25 bg-[#9aa3c4]/15 hover:border-white/50"
                  : "border-slate-500/50 border-dashed bg-[#151824] hover:border-amber-300"
              }`}
              title={
                matchedPet
                  ? `${matchedPet.name} (${team.petSkillLevel}강) — 클릭: 펫 교체 / ⚙: 스킬강화·잠재능력 설정`
                  : "클릭하여 하단 펫 목록에서 선택"
              }
            >
              {matchedPet?.image_path ? (
                <>
                  {/* 아래 선택 줄 펫 카드와 같은 크롭: 정사각 칸에서 1.3배 확대, 위쪽 기준 (사용자 2026-12-09 09:32Z) */}
                  <div className={`relative w-full overflow-hidden ${ingameFrame ? "h-full" : "h-[calc(100%-15px)]"}`}>
                    <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 h-full aspect-square">
                      <img
                        src={petCropSrc(matchedPet.image_path)}
                        alt={matchedPet.name}
                        className="absolute max-w-none drop-shadow-[0_2px_3px_rgba(0,0,0,.45)]"
                        style={
                          hasPetCrop(matchedPet.image_path)
                            ? { width: "100%", height: "100%", left: 0, top: 0, objectFit: "cover" }
                            : { width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }
                        }
                        draggable={false}
                      />
                    </div>
                  </div>
                  <span className="absolute top-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-black text-emerald-300">
                    {team.petSkillLevel}강
                  </span>
                  {/* 시뮬레이터 편성 판은 펫 이름 띠도 뺌 (사용자 2026-12-09 17:57Z) */}
                  {!ingameFrame && (
                    <div className="w-full h-[15px] bg-black/95 px-0.5 flex items-center justify-center">
                      <span className="text-[8px] font-black text-white truncate">
                        {matchedPet.name}
                      </span>
                    </div>
                  )}
                </>
              ) : ingameFrame ? (
                <IngameEmptyMark pet />
              ) : (
                <div className="p-1 flex flex-col items-center">
                  <PawPrint className="w-3.5 h-3.5 text-[#efcf8d]" />
                  <span className="text-[8px] font-black text-white truncate mt-0.5">
                    {team.petName || "펫 선택"}
                  </span>
                </div>
              )}
            </button>

            {!readOnly && matchedPet && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTeam?.();
                  onOpenPetModal?.();
                }}
                title="펫 스킬강화(0~3강) · 잠재능력 4슬롯 세부 설정"
                className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#17263d] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-300/80 grid place-items-center shadow transition"
              >
                <Settings2 className="w-[15px] h-[15px]" />
              </button>
            )}
          </div>

          {/* 2D Formation Circle */}
          <button
            type="button"
            disabled={readOnly}
            onClick={(e) => {
              e.stopPropagation();
              onSelectTeam?.();
              if (!readOnly) onOpenFormationModal?.();
            }}
            className={`relative ${circleSize} rounded-full flex items-center justify-center transition disabled:cursor-default ${
              ingameFrame
                ? "bg-[#1d2236]/70 border border-transparent [border-bottom-color:rgba(255,255,255,.35)] [border-right-color:rgba(255,255,255,.35)] hover:brightness-125"
                : "bg-[#151824]/90 border border-white/20 hover:border-amber-300 hover:bg-[#1f2438]"
            }`}
            title={`${team.formation} — 클릭하여 진형 변경`}
          >
            {ingameFrame && (
              <>
                {/* 원 안 보라빛 = Atl_TeamDeck_03_Sprite_13, 바깥 점 달린 원호 2개 = Atl_TeamDeck_01_Sprite_13 */}
                {drawnDecor ? (
                  <>
                    <span aria-hidden="true" className="absolute inset-0 rounded-full pointer-events-none" style={{ background: DRAWN_RING_GLOW }} />
                    <DrawnRing className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
                  </>
                ) : (
                  <>
                    <img src="/sim-ui/Atl_TeamDeck_03_Sprite_13.png" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover rounded-full opacity-70 pointer-events-none" />
                    <img src="/sim-ui/Atl_TeamDeck_01_Sprite_13.png" alt="" aria-hidden="true" className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
                  </>
                )}
              </>
            )}
            <FormationIcon formation={team.formation} mirrored={mirrored} variant="small" className="relative w-[80%] h-[80%]" />
          </button>

          {/* 3-Star Skill Reservation Circle */}
          <button
            type="button"
            disabled={readOnly}
            onClick={(e) => {
              e.stopPropagation();
              onSelectTeam?.();
              if (!readOnly) onOpenSkillReserveModal?.();
            }}
            className={`relative ${circleSize} rounded-full flex items-center justify-center transition disabled:cursor-default ${
              ingameFrame
                ? "bg-[#1d2236]/70 border border-transparent [border-bottom-color:rgba(255,255,255,.35)] [border-right-color:rgba(255,255,255,.35)] hover:brightness-125"
                : "bg-[#151824]/90 border border-white/20 hover:border-amber-300 hover:bg-[#1f2438]"
            }`}
            title={`클릭하여 스킬 사전 예약 (${reservedCount}/3)`}
          >
            {ingameFrame && (
              <>
                {/* 원 안 보라빛 = Atl_TeamDeck_03_Sprite_13, 바깥 점 달린 원호 2개 = Atl_TeamDeck_01_Sprite_13 */}
                {drawnDecor ? (
                  <>
                    <span aria-hidden="true" className="absolute inset-0 rounded-full pointer-events-none" style={{ background: DRAWN_RING_GLOW }} />
                    <DrawnRing className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
                  </>
                ) : (
                  <>
                    <img src="/sim-ui/Atl_TeamDeck_03_Sprite_13.png" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover rounded-full opacity-70 pointer-events-none" />
                    <img src="/sim-ui/Atl_TeamDeck_01_Sprite_13.png" alt="" aria-hidden="true" className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
                  </>
                )}
              </>
            )}
            {/* 인게임 예약 반짝이 그림: 예약 0~3개 (드라이브 Atl_TeamDeck_01_Reserve0~3) */}
            <img
              src={`/sim-ui/Atl_TeamDeck_01_Reserve${Math.min(3, reservedCount)}.png`}
              alt={`스킬 예약 ${reservedCount}개`}
              draggable={false}
              className={`relative ${reservedCount >= 3 ? "w-[92%] h-[92%]" : "w-[66%] h-[66%]"} object-contain`}
            />
          </button>
        </div>
      </div>

      {/* Bottom Bar */}
      {ingameFrame ? (
        // 진형 이름 알약은 뺌 (사용자 2026-12-09 08:29Z) — 진형은 오른쪽 원형 버튼으로 바꿈
        <div className="h-1" />
      ) : (
      <div className="pt-1 border-t border-white/10 flex items-center justify-between text-[9px]">
        <span className="text-slate-400 truncate max-w-[110px]">
          {team.formation.split(" (")[0]}
        </span>
        <span className="font-bold text-[#efcf8d]">
          {readOnly ? "방어팀" : isActive ? "● 선택" : "선택"}
        </span>
      </div>
      )}

      {/* Clickable 속공 Popover: Team Speed Order (속공 내림차순 -> 진형번호 오름차순) */}
      {showSpeedOrder && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-9 z-50 w-[308px] sm:w-[348px] rounded-xl border border-amber-300/80 bg-slate-950/95 backdrop-blur-md p-3 shadow-2xl text-white"
        >
          <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/15">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-200">
              <Footprints className="w-3.5 h-3.5 text-amber-300" />
              <span>팀 속공 순서 (총 {totalSpeed})</span>
            </div>
            <button
              type="button"
              onClick={() => setShowSpeedOrder(false)}
              className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              ✕
            </button>
          </div>
          {speedOrderEntries.length === 0 ? (
            <div className="text-xs text-slate-400 text-center py-2">배치된 영웅이 없습니다.</div>
          ) : (
            <div className="grid grid-cols-5 gap-1.5">
              {speedOrderEntries.map((entry, orderIdx) => {
                const isTied = (speedCounts.get(entry.speed) ?? 0) > 1;
                const portraitSrc = entry.hero.image_path ?? null;
                return (
                  <div
                    key={`spd-ord-${entry.idx}`}
                    className={`flex flex-col items-center rounded-lg p-1 border ${
                      isTied
                        ? "bg-amber-500/15 border-amber-400/80"
                        : "bg-slate-900/90 border-slate-700"
                    }`}
                  >
                    <div className="relative w-11 h-11 rounded-md overflow-hidden border border-white/30 bg-slate-800 shrink-0">
                      {portraitSrc ? (
                        <img
                          src={portraitSrc}
                          alt={entry.hero.name}
                          className="w-full h-full object-cover object-top"
                          draggable={false}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-black">
                          {entry.hero.name.slice(0, 2)}
                        </div>
                      )}
                      <span className="absolute top-0 left-0 px-1 bg-slate-950/85 text-[10px] font-black text-amber-300 leading-tight rounded-br">
                        {orderIdx + 1}
                      </span>
                      <span className="absolute bottom-0 right-0 px-1 bg-indigo-700/90 text-[9px] font-extrabold text-white leading-tight rounded-tl">
                        {entry.slotLabel}
                      </span>
                    </div>
                    <span className="mt-1 w-full text-center text-[10px] font-bold text-slate-100 truncate">
                      {entry.hero.name}
                    </span>
                    <span
                      className={`text-[11px] font-black tabular-nums leading-tight ${
                        isTied ? "text-amber-300" : "text-cyan-300"
                      }`}
                    >
                      {entry.speed}
                      {isTied ? "·동속" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
