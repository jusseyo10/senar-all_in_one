"use client";

import React, { useMemo, useState } from "react";
import { Gem, Minus, Plus, Sparkles, X } from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import {
  AccessoryItem,
  ARMOR_MAIN_OPTIONS,
  computeGearSubTotals,
  createDefaultSubRolls,
  GEAR_SUB_OPTION_SPECS,
  GearSetItem,
  GearSlotConfig,
  GearSubRoll,
  SubOptionTotals,
  WEAPON_MAIN_OPTIONS,
} from "@/lib/growth";
import {
  GuideHeroSlot,
  makeDefaultSlotGear,
  sortHeroesOfficial,
  sortRingFamiliesOfficial,
} from "@/lib/guideCatalog";

export default function HeroEquipModal({
  slot,
  slotIndex,
  teamLabel,
  heroes,
  gearSets,
  accessories,
  onChange,
  onClose,
}: {
  slot: GuideHeroSlot;
  slotIndex: number;
  teamLabel: string;
  heroes: HeroListItem[];
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  onChange: (next: GuideHeroSlot) => void;
  onClose: () => void;
}) {
  const hero = heroes.find((h) => h.id === slot.heroId) || null;
  const hasAwk = hero?.forms?.some((f) => f.form === "각성");

  const defaults = useMemo(() => makeDefaultSlotGear(), []);
  const weapons = slot.weapons || defaults.weapons;
  const armors = slot.armors || defaults.armors;

  const [ringTarget, setRingTarget] = useState<"main" | "ref">("main");
  const [ringCatFilter, setRingCatFilter] = useState<string>("전체");

  const sortedHeroes = useMemo(() => sortHeroesOfficial(heroes), [heroes]);

  const ringFamilies = useMemo(() => {
    const map = new Map<
      string,
      { base_name: string; category: string; byGrade: Record<number, AccessoryItem> }
    >();
    for (const a of accessories) {
      let g = map.get(a.base_name);
      if (!g) {
        g = { base_name: a.base_name, category: a.category, byGrade: {} };
        map.set(a.base_name, g);
      }
      g.byGrade[a.grade] = a;
    }
    return sortRingFamiliesOfficial(Array.from(map.values()));
  }, [accessories]);

  const filteredRingFamilies = useMemo(
    () =>
      ringFamilies.filter(
        (rf) => ringCatFilter === "전체" || rf.category === ringCatFilter
      ),
    [ringFamilies, ringCatFilter]
  );

  const allSubTotals = useMemo(
    () => computeGearSubTotals([...weapons, ...armors]),
    [weapons, armors]
  );

  function updateGearPiece(
    kind: "weapons" | "armors",
    idx: 0 | 1,
    updater: (g: GearSlotConfig) => GearSlotConfig
  ) {
    const nextW: [GearSlotConfig, GearSlotConfig] = [weapons[0], weapons[1]];
    const nextA: [GearSlotConfig, GearSlotConfig] = [armors[0], armors[1]];
    if (kind === "weapons") nextW[idx] = updater(nextW[idx]);
    else nextA[idx] = updater(nextA[idx]);

    // Auto-derive gearSet summary string
    const counts: Record<string, number> = {};
    for (const g of [...nextW, ...nextA]) {
      if (g.setId) counts[g.setId] = (counts[g.setId] || 0) + 1;
    }
    const labels: string[] = [];
    for (const [sid, cnt] of Object.entries(counts)) {
      const nm = gearSets.find((x) => x.id === sid)?.name;
      if (!nm) continue;
      if (cnt >= 4) labels.push(`${nm} 4세트`);
      else if (cnt >= 2) labels.push(`${nm}2`);
    }

    onChange({
      ...slot,
      weapons: nextW,
      armors: nextA,
      gearSet: labels.length ? labels.join(" + ") : slot.gearSet,
    });
  }

  function applyQuick4Set(setId: string) {
    const setName = gearSets.find((g) => g.id === setId)?.name || "";
    onChange({
      ...slot,
      weapons: [
        { ...weapons[0], setId },
        { ...weapons[1], setId },
      ],
      armors: [
        { ...armors[0], setId },
        { ...armors[1], setId },
      ],
      gearSet: setName ? `${setName} 4세트` : slot.gearSet,
    });
  }

  function renderGearCard(kind: "weapons" | "armors", idx: 0 | 1, piece: GearSlotConfig) {
    const isWeapon = kind === "weapons";
    const mainOpts = isWeapon ? WEAPON_MAIN_OPTIONS : ARMOR_MAIN_OPTIONS;
    const subRolls: [GearSubRoll, GearSubRoll, GearSubRoll, GearSubRoll] =
      piece.subRolls || createDefaultSubRolls("dps");
    const totalRolls = subRolls.reduce((acc, r) => acc + (r.rolls || 0), 0);
    const remaining = 5 - totalRolls;

    return (
      <div
        key={`${kind}-${idx}`}
        className="p-3 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-black text-slate-900">
            {isWeapon ? `무기 ${idx + 1}` : `방어구 ${idx + 1}`} (6성 +15 · 4옵션)
          </span>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
              totalRolls === 5
                ? "bg-emerald-100 text-emerald-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            강화 {totalRolls} / 5강
          </span>
        </div>

        {/* Set & Main Option */}
        <div className="grid grid-cols-12 gap-1.5">
          <select
            value={piece.setId}
            onChange={(e) => updateGearPiece(kind, idx, (g) => ({ ...g, setId: e.target.value }))}
            className="col-span-4 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold bg-white"
          >
            {gearSets.map((gs) => (
              <option key={gs.id} value={gs.id}>
                {gs.name}
              </option>
            ))}
          </select>
          <select
            value={piece.mainOptionKey}
            onChange={(e) => {
              const found = mainOpts.find((o) => o.key === e.target.value);
              updateGearPiece(kind, idx, (g) => ({
                ...g,
                mainOptionKey: e.target.value,
                mainOptionValue: found ? found.defaultValue : g.mainOptionValue,
              }));
            }}
            className="col-span-5 px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white"
          >
            {mainOpts.map((o) => (
              <option key={o.key} value={o.key}>
                {o.label}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={piece.mainOptionValue}
            onChange={(e) =>
              updateGearPiece(kind, idx, (g) => ({
                ...g,
                mainOptionValue: Number(e.target.value) || 0,
              }))
            }
            className="col-span-3 px-2 py-1 rounded-lg border border-slate-200 text-xs font-extrabold text-right bg-white"
          />
        </div>

        {/* 4 Sub-Option Rows (Total rolls <= 5) */}
        <div className="space-y-1">
          {subRolls.map((sr, sIdx) => {
            const spec =
              GEAR_SUB_OPTION_SPECS.find((x) => x.key === sr.key) || GEAR_SUB_OPTION_SPECS[0];
            const finalVal = spec.perRoll * (1 + (sr.rolls || 0));
            return (
              <div
                key={sIdx}
                className="flex items-center justify-between gap-1.5 bg-white px-2 py-1 rounded-lg border border-slate-200/80"
              >
                <select
                  value={sr.key}
                  onChange={(e) => {
                    const nextKey = e.target.value as keyof SubOptionTotals;
                    const nextRolls = [...subRolls] as [
                      GearSubRoll,
                      GearSubRoll,
                      GearSubRoll,
                      GearSubRoll,
                    ];
                    nextRolls[sIdx] = { ...sr, key: nextKey };
                    updateGearPiece(kind, idx, (g) => ({ ...g, subRolls: nextRolls }));
                  }}
                  className="flex-1 min-w-0 text-[11px] font-semibold text-slate-800 bg-transparent focus:outline-none"
                >
                  {GEAR_SUB_OPTION_SPECS.map((sp) => (
                    <option key={sp.key} value={sp.key}>
                      {sp.label}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={sr.rolls <= 0}
                    onClick={() => {
                      const nextRolls = [...subRolls] as [
                        GearSubRoll,
                        GearSubRoll,
                        GearSubRoll,
                        GearSubRoll,
                      ];
                      nextRolls[sIdx] = { ...sr, rolls: Math.max(0, sr.rolls - 1) };
                      updateGearPiece(kind, idx, (g) => ({ ...g, subRolls: nextRolls }));
                    }}
                    className="w-5 h-5 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-30 grid place-items-center"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-7 text-center text-[11px] font-black text-indigo-700">
                    +{sr.rolls}
                  </span>
                  <button
                    type="button"
                    disabled={remaining <= 0 || sr.rolls >= 5}
                    onClick={() => {
                      const nextRolls = [...subRolls] as [
                        GearSubRoll,
                        GearSubRoll,
                        GearSubRoll,
                        GearSubRoll,
                      ];
                      nextRolls[sIdx] = { ...sr, rolls: Math.min(5, sr.rolls + 1) };
                      updateGearPiece(kind, idx, (g) => ({ ...g, subRolls: nextRolls }));
                    }}
                    className="w-5 h-5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-800 disabled:opacity-30 grid place-items-center"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <span className="w-12 text-right text-[11px] font-extrabold text-slate-900">
                    {finalVal}
                    {spec.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 bg-[#17263d] text-white flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-[#efcf8d] uppercase">
              {teamLabel} · 슬롯 {slotIndex + 1} ({slot.position})
            </span>
            <h3 className="text-base font-black">
              {hero ? `${hero.name} 장비(4옵션 5강) · 반지 세팅` : "영웅 배치 및 세팅"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Hero Picker & Meta */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-5">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">영웅 선택</label>
              <select
                value={slot.heroId}
                onChange={(e) => {
                  const hid = e.target.value;
                  const h = heroes.find((x) => x.id === hid);
                  const defForm = h?.forms?.some((f) => f.form === "각성") ? "각성" : "6성";
                  onChange({ ...slot, heroId: hid, form: defForm });
                }}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs font-extrabold bg-white"
              >
                <option value="">-- 슬롯 비우기 --</option>
                {sortedHeroes.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} ({h.role} · {h.rarity_label})
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">형태</label>
              <select
                value={slot.form}
                disabled={!hasAwk}
                onChange={(e) => onChange({ ...slot, form: e.target.value })}
                className="w-full px-2 py-2 rounded-lg border border-slate-200 text-xs font-bold bg-white"
              >
                <option value="6성">6성</option>
                {hasAwk && <option value="각성">각성</option>}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">초월</label>
              <select
                value={slot.transcendence}
                onChange={(e) => onChange({ ...slot, transcendence: Number(e.target.value) })}
                className="w-full px-2 py-2 rounded-lg border border-slate-200 text-xs font-bold bg-white"
              >
                {Array.from({ length: 13 }, (_, n) => (
                  <option key={n} value={n}>
                    {n}초월
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">4세트 일괄 적용</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) applyQuick4Set(e.target.value);
                }}
                className="w-full px-2 py-2 rounded-lg border border-indigo-200 bg-indigo-50/50 text-xs font-bold text-indigo-900"
              >
                <option value="">세트 4부위 일괄 변경...</option>
                {gearSets.map((gs) => (
                  <option key={gs.id} value={gs.id}>
                    {gs.name} 4세트
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4-Piece Gear Grid (2 Weapons + 2 Armors with 4-opt 5-roll each) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {renderGearCard("weapons", 0, weapons[0])}
            {renderGearCard("weapons", 1, weapons[1])}
            {renderGearCard("armors", 0, armors[0])}
            {renderGearCard("armors", 1, armors[1])}
          </div>

          {/* Live 4-Piece Sub-Option Totals Summary */}
          <div className="px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-black text-indigo-900 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> 4부위 부옵션 합계:
            </span>
            {GEAR_SUB_OPTION_SPECS.filter((sp) => (allSubTotals[sp.key] || 0) > 0).map((sp) => (
              <span
                key={sp.key}
                className="px-2 py-0.5 rounded bg-white border border-indigo-200 font-extrabold text-slate-800"
              >
                {sp.shortLabel} +{allSubTotals[sp.key]}
                {sp.unit}
              </span>
            ))}
          </div>

          {/* Visual Ring List Picker (Main & Refined 4~6★) */}
          <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gem className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-black text-slate-900">장신구(반지) 선택</span>
                <div className="inline-flex rounded-lg border border-amber-300 bg-white p-0.5 ml-1">
                  <button
                    type="button"
                    onClick={() => setRingTarget("main")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition ${
                      ringTarget === "main"
                        ? "bg-[#17263d] text-[#efcf8d]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    메인 반지: {slot.mainAccId ? `${slot.mainAccGrade || 6}성 ${slot.mainAccId}` : "미착용"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRingTarget("ref")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold transition ${
                      ringTarget === "ref"
                        ? "bg-[#17263d] text-[#efcf8d]"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    세공 반지: {slot.refAccId ? `${slot.refAccGrade || 6}성 ${slot.refAccId}` : "미착용"}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {([6, 5, 4] as const).map((g) => {
                  const curG = ringTarget === "main" ? slot.mainAccGrade || 6 : slot.refAccGrade || 6;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        ringTarget === "main"
                          ? onChange({ ...slot, mainAccGrade: g })
                          : onChange({ ...slot, refAccGrade: g })
                      }
                      className={`px-2 py-1 rounded text-[11px] font-extrabold border ${
                        curG === g
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      {g}성 ({g === 6 ? "+10%" : g === 5 ? "+7%" : "+5%"})
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    ringTarget === "main"
                      ? onChange({ ...slot, mainAccId: "" })
                      : onChange({ ...slot, refAccId: "" })
                  }
                  className="px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-bold text-slate-500 hover:text-red-600"
                >
                  해제
                </button>
              </div>
            </div>

            {/* Category filter pills */}
            <div className="flex flex-wrap gap-1">
              {["전체", "전설 생존 장신구", "특수 패시브 장신구", "기본 공격 효과 장신구", "능력치·유틸 장신구"].map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setRingCatFilter(cat)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      ringCatFilter === cat
                        ? "bg-slate-800 text-white border-slate-800"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {cat.replace(" 장신구", "")}
                  </button>
                )
              )}
            </div>

            {/* Horizontal / Grid Visual Ring List (like Hero List) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {filteredRingFamilies.map((rf) => {
                const curSelected =
                  ringTarget === "main"
                    ? slot.mainAccId === rf.base_name
                    : slot.refAccId === rf.base_name;
                const activeGrade =
                  ringTarget === "main" ? slot.mainAccGrade || 6 : slot.refAccGrade || 6;
                const item = rf.byGrade[activeGrade] || rf.byGrade[6];
                return (
                  <button
                    key={rf.base_name}
                    type="button"
                    onClick={() =>
                      ringTarget === "main"
                        ? onChange({ ...slot, mainAccId: rf.base_name, mainAccGrade: activeGrade })
                        : onChange({ ...slot, refAccId: rf.base_name, refAccGrade: activeGrade })
                    }
                    className={`p-2 rounded-lg border text-left transition ${
                      curSelected
                        ? "bg-[#17263d] text-white border-amber-400 ring-1 ring-amber-300"
                        : "bg-white hover:bg-amber-50 border-slate-200 text-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-black truncate">{rf.base_name}</span>
                      <span
                        className={`text-[9px] font-bold shrink-0 px-1 rounded ${
                          curSelected
                            ? "bg-amber-400/20 text-amber-200"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {rf.category.slice(0, 2)}
                      </span>
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 line-clamp-1 ${
                        curSelected ? "text-slate-300" : "text-slate-500"
                      }`}
                    >
                      {item?.effect_text_6star?.split("\n")[0] || ""}
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <input
                value={slot.note}
                onChange={(e) => onChange({ ...slot, note: e.target.value })}
                placeholder="영웅 세팅 메모 (예: 팀 내 속공 1위 / 약공 100%)"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#17263d] hover:bg-[#233a5c] text-white text-xs font-extrabold"
          >
            세팅 적용 완료
          </button>
        </div>
      </div>
    </div>
  );
}
