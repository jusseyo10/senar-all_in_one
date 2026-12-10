"use client";

import React, { useMemo, useState } from "react";
import { Gem, PawPrint, Search, Shield } from "lucide-react";
import {
  AccessoryItem,
  ARMOR_MAIN_OPTIONS,
  GEAR_MAX_FIXED,
  GearSetItem,
  PetItem,
  PetPotentialItem,
  WEAPON_MAIN_OPTIONS,
} from "@/lib/growth";
import { sortRingFamiliesOfficial } from "@/lib/guideCatalog";
import { petCropSrc } from "@/components/pets/petCrop";

type SubTab = "sets" | "accessories" | "pets";

export default function GearPetsWorkspace({
  gearSets,
  accessories,
  pets,
  petPotentials = [],
}: {
  gearSets: GearSetItem[];
  accessories: AccessoryItem[];
  pets: PetItem[];
  petPotentials?: PetPotentialItem[];
}) {
  const [subTab, setSubTab] = useState<SubTab>("sets");
  const [query, setQuery] = useState("");
  const [accCat, setAccCat] = useState("전체");
  const [defaultGrade, setDefaultGrade] = useState<4 | 5 | 6>(6);
  const [cardGrades, setCardGrades] = useState<Record<string, 4 | 5 | 6>>({});
  const [petRarity, setPetRarity] = useState("전체");
  const [petSkillLevels, setPetSkillLevels] = useState<Record<string, number>>({});

  const accCategories = useMemo(() => {
    const set = new Set<string>();
    accessories.forEach((a) => set.add(a.category));
    return ["전체", ...Array.from(set)];
  }, [accessories]);

  const groupedAccessories = useMemo(() => {
    const map = new Map<
      string,
      { base_name: string; category: string; byGrade: Record<number, AccessoryItem> }
    >();
    for (const a of accessories) {
      let grp = map.get(a.base_name);
      if (!grp) {
        grp = { base_name: a.base_name, category: a.category, byGrade: {} };
        map.set(a.base_name, grp);
      }
      grp.byGrade[a.grade] = a;
    }
    const q = query.trim().toLowerCase();
    return sortRingFamiliesOfficial(Array.from(map.values())).filter((g) => {
      if (accCat !== "전체" && g.category !== accCat) return false;
      if (!q) return true;
      return Object.values(g.byGrade).some(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          a.base_name.toLowerCase().includes(q) ||
          a.effect_text_6star.toLowerCase().includes(q)
      );
    });
  }, [accessories, accCat, query]);

  const filteredPets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pets.filter((p) => {
      if (petRarity !== "전체" && p.rarity !== petRarity) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.cheer_target.toLowerCase().includes(q) ||
        p.cheer_text.toLowerCase().includes(q)
      );
    });
  }, [pets, petRarity, query]);

  return (
    <div className="space-y-4 max-w-6xl">
      {/* Header */}
      <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-bold">
            최대 레벨 · 최대 강화 기준 (+15 장비 · 4~6성 풀강 장신구 · 6성+5 펫)
          </span>
          <h2 className="text-xl font-black text-slate-900 mt-1.5">
            장비 · 장신구 · 펫 마스터 도감
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            나무위키 원문에서 파싱하여 D1 SQLite에 저장된 시뮬레이터 기준 데이터입니다. 영웅 도감 스탯 시뮬레이터 및 덱 빌더에 자동 연동됩니다.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => {
              setSubTab("sets");
              setQuery("");
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
              subTab === "sets"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> 장비 세트 ({gearSets.length})
          </button>
          <button
            onClick={() => {
              setSubTab("accessories");
              setQuery("");
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
              subTab === "accessories"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Gem className="w-3.5 h-3.5" /> 장신구 ({Math.round(accessories.length / 3)}종 · 4~6성)
          </button>
          <button
            onClick={() => {
              setSubTab("pets");
              setQuery("");
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition ${
              subTab === "pets"
                ? "bg-[#17263d] text-white border-[#17263d]"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <PawPrint className="w-3.5 h-3.5" /> 6성+5 펫 ({pets.length})
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Gear Sets & +15 Constants */}
      {subTab === "sets" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="panel-card p-4 bg-blue-50/40 border-blue-200">
              <div className="text-xs font-extrabold text-blue-900">6성 +15 무기 고정 주스탯</div>
              <div className="text-xl font-black text-blue-700 mt-1">
                공격력 +{GEAR_MAX_FIXED.weaponAtk} <span className="text-xs font-bold text-slate-500">(2슬롯 합 +{GEAR_MAX_FIXED.weaponAtk * 2})</span>
              </div>
              <div className="text-[11px] text-slate-600 mt-1.5">
                주옵션: {WEAPON_MAIN_OPTIONS.map((o) => o.label.replace("(%)", "")).join(" · ")}
              </div>
            </div>

            <div className="panel-card p-4 bg-emerald-50/40 border-emerald-200">
              <div className="text-xs font-extrabold text-emerald-900">6성 +15 방어구 고정 주스탯</div>
              <div className="text-xl font-black text-emerald-700 mt-1">
                방어 +{GEAR_MAX_FIXED.armorDef} / 생명 +{GEAR_MAX_FIXED.armorHp.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-600 mt-1.5">
                주옵션: {ARMOR_MAIN_OPTIONS.map((o) => o.label.replace("(%)", "")).join(" · ")}
              </div>
            </div>

            <div className="panel-card p-4 bg-amber-50/40 border-amber-200">
              <div className="text-xs font-extrabold text-amber-900">장신구 풀강 기본 능력치</div>
              <div className="text-lg font-black text-amber-700 mt-1">
                6성 +{GEAR_MAX_FIXED.accessoryBasePct6}% · 5성 +{GEAR_MAX_FIXED.accessoryBasePct5}% · 4성 +{GEAR_MAX_FIXED.accessoryBasePct4}%
              </div>
              <div className="text-[11px] text-slate-600 mt-1.5">
                공·방·생 동시 증가 · 메인 1종 + 세공 1종 조합 (기본 스탯은 메인 1회 적용)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {gearSets.map((s) => (
              <div key={s.id} className="panel-card p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-slate-900">{s.name}</h3>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">
                    2세트 / 4세트
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1">
                  <div className="text-[10px] font-extrabold text-blue-700">2세트 효과</div>
                  <div className="text-xs font-semibold text-slate-800 whitespace-pre-line">
                    {s.two_set_text}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-200/80 space-y-1">
                  <div className="text-[10px] font-extrabold text-indigo-700">4세트 효과</div>
                  <div className="text-xs font-semibold text-slate-800 whitespace-pre-line">
                    {s.four_set_text}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sub-tab 2: 6★ Accessories */}
      {subTab === "accessories" && (
        <div className="space-y-3">
          <div className="panel-card p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="장신구 이름 또는 6성 효과 검색 (예: 부활, 권능, 불사, 보호막, 치명타)..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] font-bold text-slate-500 mr-1">일괄 성급:</span>
              {([4, 5, 6] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    setDefaultGrade(g);
                    setCardGrades({});
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                    defaultGrade === g
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {g}성 (+{g === 6 ? 10 : g === 5 ? 7 : 5}%)
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1">
              {accCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setAccCat(cat)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                    accCat === cat
                      ? "bg-[#17263d] text-white border-[#17263d]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {groupedAccessories.map((grp) => {
              const selGrade = cardGrades[grp.base_name] ?? defaultGrade;
              const a = grp.byGrade[selGrade] || grp.byGrade[6] || Object.values(grp.byGrade)[0];
              if (!a) return null;
              const basePct = a.base_stats?.attack_pct ?? (a.grade === 6 ? 10 : a.grade === 5 ? 7 : 5);
              return (
                <div key={grp.base_name} className="panel-card p-4 space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {grp.category}
                      </span>
                      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                        {([4, 5, 6] as const).map((g) => (
                          <button
                            key={g}
                            disabled={!grp.byGrade[g]}
                            onClick={() =>
                              setCardGrades((prev) => ({ ...prev, [grp.base_name]: g }))
                            }
                            className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition ${
                              selGrade === g
                                ? g === 6
                                  ? "bg-purple-600 text-white shadow-sm"
                                  : g === 5
                                  ? "bg-blue-600 text-white shadow-sm"
                                  : "bg-slate-700 text-white shadow-sm"
                                : "text-slate-500 hover:text-slate-800"
                            }`}
                          >
                            {g}성
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-slate-900">{a.name}</h3>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line mt-1">
                        {a.effect_text_6star}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {a.grade}성 풀강 기본: 공/방/생 +{basePct}%
                    </span>
                    {Object.keys(a.parsed_stats).length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        스탯 자동 반영
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Sub-tab 3: 6★ +5 Pets & Pet Potentials */}
      {subTab === "pets" && (
        <div className="space-y-3">
          {/* Official Pet Potential Table Card */}
          {petPotentials.length > 0 && (
            <div className="panel-card p-4 space-y-2.5 bg-gradient-to-r from-indigo-50/50 to-amber-50/40 border-indigo-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-black text-slate-900">
                    펫 잠재능력 목록 (6성 최대 4슬롯 · 팀 전체 아군 적용)
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    공식 확률 가이드(tskgb/14) 기준 · 모든 공격력(%) · 방어력(%) · 생명력(%) 중 슬롯당 1종 부여
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                  영웅 스탯 시뮬레이터 연동 완료
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {(["전설", "희귀"] as const).map((rarity) => {
                  const rows = petPotentials.filter(
                    (pp) => pp.pet_rarity === rarity && pp.stat_key === "attack_pct"
                  );
                  return (
                    <div
                      key={rarity}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-800">
                          {rarity} 펫 ({rarity === "전설" ? "별의 결정" : "별의 조각"})
                        </span>
                        <span className="text-[10px] font-bold text-indigo-700">
                          4슬롯 최대 +{rarity === "전설" ? "72%" : "40%"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {rows.map((r) => (
                          <span
                            key={r.id}
                            className="px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-[11px]"
                          >
                            <strong className="text-slate-900">+{r.value}%</strong>{" "}
                            <span className="text-slate-400">({r.probability})</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="panel-card p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="펫 이름 또는 응원 버프 검색 (예: 루, 이린, 윈디, 제브, 약점, 치명타)..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex gap-1">
              {["전체", "전설", "희귀"].map((r) => (
                <button
                  key={r}
                  onClick={() => setPetRarity(r)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border ${
                    petRarity === r
                      ? "bg-[#17263d] text-white border-[#17263d]"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredPets.map((p) => {
              const lvMap = p.skill_levels || {};
              const availLvs = Object.keys(lvMap)
                .map(Number)
                .filter((n) => !Number.isNaN(n))
                .sort((a, b) => a - b);
              const maxLv = availLvs.length > 0 ? availLvs[availLvs.length - 1] : 0;
              const curLv =
                petSkillLevels[p.id] !== undefined && lvMap[String(petSkillLevels[p.id])]
                  ? petSkillLevels[p.id]
                  : maxLv;
              const curText = lvMap[String(curLv)]?.text || p.cheer_text || "응원 효과 미기재";

              return (
                <div key={p.id} className="panel-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {p.image_path && (
                        <img
                          src={petCropSrc(p.image_path)}
                          alt={p.name}
                          className="w-10 h-10 rounded-xl object-cover border border-amber-300/80 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-extrabold ${
                            p.rarity === "전설"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-sky-100 text-sky-800"
                          }`}
                        >
                          {p.rarity} 6성+5
                        </span>
                        <h3 className="text-sm font-black text-slate-900 truncate mt-0.5">{p.name}</h3>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded shrink-0">
                      {p.cheer_target}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 rounded-lg p-2 border border-slate-200/70">
                    <div>
                      <div className="text-[10px] text-slate-500">모든 공격력</div>
                      <div className="text-xs font-extrabold text-slate-900">
                        +{p.attack_bonus.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">방어력</div>
                      <div className="text-xs font-extrabold text-slate-900">
                        +{p.defense_bonus.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500">생명력</div>
                      <div className="text-xs font-extrabold text-slate-900">
                        +{p.hp_bonus.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line bg-blue-50/40 p-2.5 rounded-lg border border-blue-100 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold text-blue-700">
                        펫의 응원 ({curLv}강)
                      </span>
                      <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                        {([0, 1, 2, 3] as const).map((lv) => {
                          const exists = Boolean(lvMap[String(lv)]);
                          return (
                            <button
                              key={lv}
                              disabled={!exists}
                              onClick={() =>
                                setPetSkillLevels((prev) => ({ ...prev, [p.id]: lv }))
                              }
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold transition ${
                                curLv === lv
                                  ? "bg-emerald-600 text-white"
                                  : exists
                                  ? "text-slate-600 hover:text-slate-900"
                                  : "text-slate-300 cursor-not-allowed"
                              }`}
                            >
                              {lv}강
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="font-semibold text-slate-800">{curText}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
