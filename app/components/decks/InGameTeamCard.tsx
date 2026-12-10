"use client";

import React from "react";
import { AlertTriangle, Footprints, PawPrint, Plus, RotateCcw, Search, Settings2 } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import HeroIcon, { useHeroPortraits } from "@/components/heroes/HeroIcon";
import FormationIcon from "@/components/decks/FormationIcon";
import { computeGearSubTotals, GearSetItem, PetItem } from "@/lib/growth";
import { formationCounts, GuideHeroSlot, GuideTeamConfig } from "@/lib/guideCatalog";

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

export default function InGameTeamCard({
  ingameHeroBg = false,
  ingameFrame = false,
  mirrored = false,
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
}) {
  const [dragFromIdx, setDragFromIdx] = React.useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = React.useState<number | null>(null);
  const [petDragOver, setPetDragOver] = React.useState(false);
  const [showSpeedOrder, setShowSpeedOrder] = React.useState(false);
  const isDraggingRef = React.useRef(false);

  const heroMap = new Map<string, HeroListItem>();
  heroes.forEach((h) => heroMap.set(h.id, h));
  const heroPortraits = useHeroPortraits();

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
  const tileSize = compact ? "w-[54px] h-[56px]" : "w-[66px] h-[70px]";
  const imgHeight = compact ? "h-[40px]" : "h-[52px]";
  const petBoxSize = compact ? "w-[50px] h-[54px]" : "w-[60px] h-[64px]";
  const circleSize = compact ? "w-[44px] h-[44px]" : "w-[54px] h-[54px]";

  const renderSlotTile = (entry: { s: GuideHeroSlot; idx: number }) => {
    const { s, idx } = entry;
    const hero = heroMap.get(s.heroId);
    const isDup = Boolean(s.heroId && duplicateHeroIds?.has(s.heroId));
    const isSelected = isActive && selectedSlotIdx === idx && !isPetSelected;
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
            if (hero) {
              if (onRemoveSlot) onRemoveSlot(idx);
              else onSelectSlot?.(idx);
            } else {
              onSelectSlot?.(idx);
            }
          }}
          className={`relative ${tileSize} rounded-xl border-2 transition flex flex-col items-center justify-center overflow-hidden ${
            isDropTarget
              ? `border-cyan-300 ring-2 ring-cyan-300/90 shadow-[0_0_16px_rgba(34,211,238,0.75)] scale-[1.06] ${rarityStyle?.cardBg || "bg-slate-800"}`
              : isSelected
              ? ingameFrame
                ? // 인게임: 칸 자체 테두리만 금빛 강조 (사용자 2026-12-09 09:22Z)
                  `border-[#f3d27a] shadow-[0_0_10px_rgba(243,210,122,0.8)] ${hero ? rarityStyle?.cardBg || "bg-slate-900" : "bg-[#9aa3c4]/15"}`
                : `border-amber-300 ring-2 ring-amber-300/80 shadow-[0_0_14px_rgba(251,191,36,0.7)] scale-[1.03] ${rarityStyle?.cardBg || "bg-slate-900"}`
              : hero
              ? isDup
                ? `border-red-400 ${rarityStyle?.cardBg || "bg-slate-900"}`
                : `${rarityStyle?.border || "border-amber-300"} ${rarityStyle?.cardBg || "bg-slate-900"} hover:border-amber-200 cursor-grab active:cursor-grabbing`
              : ingameFrame
              ? "border-white/25 bg-[#9aa3c4]/15 hover:border-white/50 hover:bg-[#9aa3c4]/25"
              : "border-slate-500/40 border-dashed bg-slate-800/50 hover:border-amber-300/70 hover:bg-slate-700/60"
          }`}
          title={
            hero
              ? readOnly
                ? `${hero.name} (${s.transcendence}초 · ${s.position})`
                : `${hero.name} (${s.transcendence}초 · ${s.position}) — 클릭: 편성 빼기 / 드래그: 위치 이동·교체 / 우하단: 정보 보기`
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
                transcendence={s.transcendence}
                awakened={s.form === "각성"}
                square={false}
                pillSize="sm"
                ingameBg={ingameHeroBg}
                rarityCode={hero.rarity_code}
                className={`w-full ${imgHeight}`}
              />

              <span className="absolute top-0.5 right-0.5 px-0.5 rounded bg-black/75 text-[8px] font-bold text-amber-200">
                {spd}
              </span>

              {s.form === "각성" && !isDup && (
                <span className="absolute top-0.5 left-0.5 px-0.5 rounded bg-purple-600/95 text-[7px] font-black text-white">
                  각
                </span>
              )}

              {isDup && (
                <span className="absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-red-600 text-white grid place-items-center">
                  <AlertTriangle className="w-2.5 h-2.5" />
                </span>
              )}

              <div className="w-full h-[16px] bg-black/95 px-0.5 flex items-center justify-center">
                <span className="text-[9px] font-black text-white truncate">{hero.name}</span>
              </div>
            </>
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
            className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#17263d] hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-300/80 grid place-items-center shadow transition z-10"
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
      {/* Top Bar */}
      {ingameFrame ? (
        <div className="relative h-3">
          {/* 덱 이름 글씨는 뺌 (사용자 2026-12-09 08:29Z) — 되돌리기 버튼만 */}
          {!readOnly && onResetTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResetTeam();
              }}
              title="팀 초기화"
              className="absolute -right-4 -top-5 w-8 h-8 rounded-full grid place-items-center hover:brightness-125"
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
          {/* 인게임: 속공 합계 알약 (날개 장화 = Atl_HUD_05_Sprite_27) — 클릭 시 팀 속공 순서 표시 */}
          {ingameFrame && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowSpeedOrder((v) => !v);
              }}
              title="클릭하여 팀 속공 순서 보기"
              className="inline-flex items-center gap-1 h-6 pl-1.5 pr-2.5 text-[12px] font-black text-white hover:brightness-115 transition cursor-pointer"
              style={{ background: 'url("/sim-ui/Atl_UI-Kit_01_Sprite_164.png") center / 100% 100% no-repeat' }}
            >
              <img src="/sim-ui/Atl_HUD_05_Sprite_27.png" alt="속공" className="w-5 h-5 object-contain" />
              {totalSpeed}
            </button>
          )}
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
              className={`relative ${petBoxSize} rounded-xl border-2 overflow-hidden flex flex-col items-center justify-center text-center transition ${
                isActive && isPetSelected && ingameFrame
                  ? `border-[#f3d27a] shadow-[0_0_10px_rgba(243,210,122,0.8)] ${matchedPet ? "bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700" : "bg-[#9aa3c4]/15"}`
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
                  <div className="relative w-full h-[calc(100%-15px)] overflow-hidden">
                    <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 h-full aspect-square">
                      <img
                        src={matchedPet.image_path}
                        alt={matchedPet.name}
                        className="absolute max-w-none drop-shadow-[0_2px_3px_rgba(0,0,0,.45)]"
                        style={{ width: "130%", height: "130%", left: "-15%", top: "-6%", objectFit: "contain" }}
                        draggable={false}
                      />
                    </div>
                  </div>
                  <span className="absolute top-0.5 right-0.5 px-1 rounded bg-black/80 text-[8px] font-black text-emerald-300">
                    {team.petSkillLevel}강
                  </span>
                  <div className="w-full h-[15px] bg-black/95 px-0.5 flex items-center justify-center">
                    <span className="text-[8px] font-black text-white truncate">
                      {matchedPet.name}
                    </span>
                  </div>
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
                <img src="/sim-ui/Atl_TeamDeck_03_Sprite_13.png" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover rounded-full opacity-70 pointer-events-none" />
                <img src="/sim-ui/Atl_TeamDeck_01_Sprite_13.png" alt="" aria-hidden="true" className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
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
                <img src="/sim-ui/Atl_TeamDeck_03_Sprite_13.png" alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover rounded-full opacity-70 pointer-events-none" />
                <img src="/sim-ui/Atl_TeamDeck_01_Sprite_13.png" alt="" aria-hidden="true" className="absolute -inset-[7px] w-[calc(100%+14px)] h-[calc(100%+14px)] max-w-none pointer-events-none" />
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
