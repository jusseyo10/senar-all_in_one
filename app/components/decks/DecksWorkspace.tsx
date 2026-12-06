"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  PawPrint,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  Swords,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { HeroListItem } from "@/components/heroes/HeroesWorkspace";
import InGameTeamCard, { getHeroRarityBg, getHeroRoleStyle } from "@/components/decks/InGameTeamCard";
import HeroInfoModal from "@/components/heroes/HeroInfoModal";
import TeamLoadoutPanel from "@/components/decks/TeamLoadoutPanel";
import {
  FormationModal,
  HeroFilterModal,
  HeroRosterFilter,
  PetDetailModal,
  SkillReserveModal,
} from "@/components/decks/FormationSkillModals";
import { AccessoryItem, GearSetItem, PetItem } from "@/lib/growth";
import {
  applyGearPresetToSlot,
  formationCounts,
  getContentSpec,
  GUIDE_CONTENTS,
  GuideContentId,
  GuideHeroSlot,
  GuideSkillStep,
  GuideTeamConfig,
  makeDefaultTeam,
  sortHeroesOfficial,
} from "@/lib/guideCatalog";
import type { HeroGearPresetsByHero } from "@/app/api/heroes/gear-presets/route";

interface DeckRecord {
  id: string;
  title: string;
  content_type: string;
  mode?: string;
  sub_target?: string;
  role_kind?: string;
  parent_deck_id?: string;
  team_size: number;
  formation: string;
  pet_name: string;
  slots_json: string;
  skill_order_json: string;
  teams_json?: string;
  notes: string;
  author: string;
  updated_at: string;
}

function safeJson<T>(raw: string | undefined | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function DecksWorkspace({
  heroes,
  gearSets = [],
  accessories = [],
  pets = [],
  onChanged,
}: {
  heroes: HeroListItem[];
  gearSets?: GearSetItem[];
  accessories?: AccessoryItem[];
  pets?: PetItem[];
  onChanged?: () => void;
}) {
  const [decks, setDecks] = useState<DeckRecord[]>([]);
  const [contentId, setContentId] = useState<GuideContentId>("공성전");
  const [subTargetId, setSubTargetId] = useState<string>("siege_mon");
  const [selectedId, setSelectedId] = useState<string>("");
  const [selectedGwDefenseId, setSelectedGwDefenseId] = useState<string>("");

  // Editor states
  const [title, setTitle] = useState("월요일 · 수호자의 성 (루디) 공략");
  const [roleKind, setRoleKind] = useState<"standard" | "defense" | "counter">("standard");
  const [parentDeckId, setParentDeckId] = useState<string>("");
  const [teams, setTeams] = useState<GuideTeamConfig[]>([makeDefaultTeam(0, "공성 1팀", 5)]);
  const [activeTeamIdx, setActiveTeamIdx] = useState<number>(0);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(0);
  const [rosterTab, setRosterTab] = useState<"hero" | "pet">("hero");
  const [infoTarget, setInfoTarget] = useState<{ team: GuideTeamConfig; slotIdx: number } | null>(null);
  const [petModalTeamIdx, setPetModalTeamIdx] = useState<number | null>(null);
  const [formationModalTeamIdx, setFormationModalTeamIdx] = useState<number | null>(null);
  const [skillModalTeamIdx, setSkillModalTeamIdx] = useState<number | null>(null);
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);
  const [rosterFilter, setRosterFilter] = useState<HeroRosterFilter>({
    form: "모두",
    rarity: "모두",
    role: "모두",
  });
  const [notes, setNotes] = useState("");
  const [author, setAuthor] = useState("추억 길드");
  // PvE 69-turn builder: fixed 4-turn step, start 0 or 2, multi-round/multi-team inheritance + offsets
  const [pveStartTurn, setPveStartTurn] = useState<0 | 2>(0);
  const [pveSectionOffsets, setPveSectionOffsets] = useState<[number, number, number]>([0, 0, 0]);
  const [pvePickerSectionIdx, setPvePickerSectionIdx] = useState<number>(0);
  const [rosterQuery, setRosterQuery] = useState("");
  const [gwSearch, setGwSearch] = useState("");
  const [toast, setToast] = useState("");
  const [gearPresetsByHero, setGearPresetsByHero] = useState<HeroGearPresetsByHero>({});
  useEffect(() => {
    let alive = true;
    fetch("/api/heroes/gear-presets")
      .then((r) => (r.ok ? r.json() : {}))
      .then((d: { presetsByHero?: HeroGearPresetsByHero }) => {
        if (!alive || !d?.presetsByHero) return;
        const map = d.presetsByHero;
        setGearPresetsByHero(map);
        setTeams((prev) =>
          prev.map((t) => ({
            ...t,
            slots: t.slots.map((sl) => {
              if (!sl.heroId) return sl;
              const hasCustom =
                (sl.compactSubOptions && sl.compactSubOptions.length > 0) ||
                Boolean(sl.exclusiveEquipped);
              if (hasCustom) return sl;
              const p1 = map[sl.heroId]?.[1];
              return p1 ? applyGearPresetToSlot(sl, p1, gearSets) : sl;
            }),
          }))
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Drag-to-slide state for bottom hero roster
  const rosterRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{ down: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    down: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const spec = useMemo(() => getContentSpec(contentId), [contentId]);
  const subSpec = useMemo(
    () => spec.subTargets.find((s) => s.id === subTargetId) || spec.subTargets[0],
    [spec, subTargetId]
  );

  const heroMap = useMemo(() => {
    const m = new Map<string, HeroListItem>();
    heroes.forEach((h) => m.set(h.id, h));
    return m;
  }, [heroes]);

  const petMap = useMemo(() => {
    const m = new Map<string, PetItem>();
    pets.forEach((p) => m.set(p.name, p));
    return m;
  }, [pets]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2400);
  }

  function hydrateTeamsFromRecord(d: DeckRecord, targetSub: typeof subSpec): GuideTeamConfig[] {
    const parsedTeams = safeJson<GuideTeamConfig[]>(d.teams_json, []);
    if (Array.isArray(parsedTeams) && parsedTeams.length > 0) {
      const normalized = parsedTeams.map((t, idx) => ({
        ...makeDefaultTeam(idx, targetSub.teamLabels[idx] || `${idx + 1}팀`, targetSub.teamSize),
        ...t,
        reservedSkills: Array.isArray(t.reservedSkills) ? t.reservedSkills : [],
        timelineSkills: Array.isArray(t.timelineSkills) ? t.timelineSkills : [],
      }));
      // Ensure expected teamCount (e.g. 강림원정대 upgraded to 2 teams)
      while (normalized.length < targetSub.teamCount) {
        const idx = normalized.length;
        normalized.push(
          makeDefaultTeam(idx, targetSub.teamLabels[idx] || `${idx + 1}팀`, targetSub.teamSize)
        );
      }
      return normalized;
    }
    const legacySlots = safeJson<GuideHeroSlot[]>(d.slots_json, []);
    const legacySkills = safeJson<GuideSkillStep[]>(d.skill_order_json, []);
    const base = makeDefaultTeam(0, targetSub.teamLabels[0] || "1팀", targetSub.teamSize);
    const out: GuideTeamConfig[] = [
      {
        ...base,
        formation: d.formation || base.formation,
        petName: d.pet_name || "",
        slots: legacySlots.length ? legacySlots : base.slots,
        reservedSkills: legacySkills.slice(0, 3),
        timelineSkills: legacySkills.length > 3 ? legacySkills : [],
      },
    ];
    while (out.length < targetSub.teamCount) {
      const idx = out.length;
      out.push(
        makeDefaultTeam(idx, targetSub.teamLabels[idx] || `${idx + 1}팀`, targetSub.teamSize)
      );
    }
    return out;
  }

  function applyDeck(d: DeckRecord) {
    const nextSpec = getContentSpec(d.content_type);
    const nextSub =
      nextSpec.subTargets.find((s) => s.id === d.sub_target) || nextSpec.subTargets[0];
    setSelectedId(d.id);
    setTitle(d.title);
    setRoleKind(
      d.role_kind === "defense" || d.role_kind === "counter" ? d.role_kind : "standard"
    );
    setParentDeckId(d.parent_deck_id || "");
    if (d.content_type === "길드전") {
      if (d.role_kind === "defense") setSelectedGwDefenseId(d.id);
      else if (d.role_kind === "counter" && d.parent_deck_id)
        setSelectedGwDefenseId(d.parent_deck_id);
    }
    const hydrated = hydrateTeamsFromRecord(d, nextSub).map((t) => ({
      ...t,
      slots: t.slots.map((sl) => {
        if (!sl.heroId) return sl;
        const hasCustomGear =
          (sl.compactSubOptions && sl.compactSubOptions.length > 0) || Boolean(sl.exclusiveEquipped);
        if (hasCustomGear) return sl;
        const p1 = gearPresetsByHero[sl.heroId]?.[1];
        return p1 ? applyGearPresetToSlot(sl, p1, gearSets) : sl;
      }),
    }));
    setTeams(hydrated);
    setActiveTeamIdx(0);
    setNotes(d.notes || "");
    setAuthor(d.author || "추억 길드");
  }

  function createNewGuide(
    cId: GuideContentId,
    sId: string,
    kind: "standard" | "defense" | "counter" = "standard",
    parentId = ""
  ) {
    const cSpec = getContentSpec(cId);
    const sSpec = cSpec.subTargets.find((s) => s.id === sId) || cSpec.subTargets[0];
    const newId = `deck_${Date.now()}`;
    setSelectedId(newId);
    setRoleKind(kind);
    setParentDeckId(parentId);
    if (kind === "defense") {
      setTitle("길드전 방어덱 (예: 태오·연희·루디)");
    } else if (kind === "counter") {
      const parentDef = decks.find((x) => x.id === parentId);
      setTitle(parentDef ? `[카운터] ${parentDef.title} 공략` : "길드전 카운터 공격덱");
    } else {
      setTitle(`${sSpec.label} 공략`);
    }
    const newTeams = Array.from({ length: sSpec.teamCount }, (_, i) =>
      makeDefaultTeam(i, sSpec.teamLabels[i] || `${i + 1}팀`, sSpec.teamSize)
    );
    setTeams(newTeams);
    setActiveTeamIdx(0);
    setNotes("");
    setPveStartTurn(0);
    setPveSectionOffsets([0, 0, 0]);
    setPvePickerSectionIdx(0);
  }

  async function loadDecks(selectId?: string) {
    const res = await fetch("/api/decks");
    const data = (await res.json()) as { decks?: DeckRecord[] };
    const list = data.decks || [];
    setDecks(list);
    if (selectId) {
      const found = list.find((d) => d.id === selectId);
      if (found) applyDeck(found);
    }
  }

  useEffect(() => {
    loadDecks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredDecks = useMemo(() => {
    return decks.filter((d) => {
      if (d.content_type !== contentId) return false;
      if (contentId === "길드전" || contentId === "결투장") return true;
      if (!d.sub_target) return subTargetId === spec.subTargets[0]?.id;
      return d.sub_target === subTargetId;
    });
  }, [decks, contentId, subTargetId, spec]);

  const gwDefenseDecks = useMemo(
    () =>
      filteredDecks.filter(
        (d) => d.role_kind === "defense" || (!d.parent_deck_id && d.role_kind !== "counter")
      ),
    [filteredDecks]
  );

  const gwCountersByDefense = useMemo(() => {
    const map = new Map<string, DeckRecord[]>();
    for (const d of filteredDecks) {
      if (d.role_kind === "counter" && d.parent_deck_id) {
        const arr = map.get(d.parent_deck_id) || [];
        arr.push(d);
        map.set(d.parent_deck_id, arr);
      }
    }
    return map;
  }, [filteredDecks]);

  function handleSelectContent(nextCId: GuideContentId) {
    const nextSpec = getContentSpec(nextCId);
    const firstSub = nextSpec.subTargets[0];
    setContentId(nextCId);
    setSubTargetId(firstSub.id);
    const match = decks.find(
      (d) =>
        d.content_type === nextCId &&
        (nextCId === "길드전" || nextCId === "결투장" || d.sub_target === firstSub.id || !d.sub_target)
    );
    if (match) applyDeck(match);
    else createNewGuide(nextCId, firstSub.id, nextCId === "길드전" ? "defense" : "standard");
  }

  function handleSelectSubTarget(nextSubId: string) {
    setSubTargetId(nextSubId);
    const match = decks.find((d) => d.content_type === contentId && d.sub_target === nextSubId);
    if (match) applyDeck(match);
    else createNewGuide(contentId, nextSubId, contentId === "길드전" ? "defense" : "standard");
  }

  const activeTeam = teams[activeTeamIdx] || teams[0];

  function updateTeam(teamIdx: number, updater: (t: GuideTeamConfig) => GuideTeamConfig) {
    setTeams((prev) => prev.map((t, i) => (i === teamIdx ? updater(t) : t)));
  }

  function updateActiveTeam(updater: (t: GuideTeamConfig) => GuideTeamConfig) {
    updateTeam(activeTeamIdx, updater);
  }

  function changeTeamFormation(teamIdx: number, nextForm: string) {
    const { front } = formationCounts(nextForm, subSpec.teamSize);
    updateTeam(teamIdx, (t) => ({
      ...t,
      formation: nextForm,
      slots: t.slots.map((sl, idx) => ({
        ...sl,
        position: idx < front ? "전열" : "후열",
      })),
    }));
  }

  function changeActiveFormation(nextForm: string) {
    changeTeamFormation(activeTeamIdx, nextForm);
  }

  function removeSlotHero(teamIdx: number, slotIdx: number) {
    updateTeam(teamIdx, (t) => {
      const target = t.slots[slotIdx];
      if (!target || !target.heroId) return t;
      const nextSlots = t.slots.map((sl, idx) =>
        idx === slotIdx ? { ...sl, heroId: "", reserveHeroes: [] } : sl
      );
      const remainingIds = new Set(nextSlots.map((s) => s.heroId).filter(Boolean));
      const nextReserved = (t.reservedSkills || [])
        .filter((r) => remainingIds.has(r.heroId))
        .map((r, i) => ({ ...r, step: i + 1 }));
      return { ...t, slots: nextSlots, reservedSkills: nextReserved };
    });
    if (teamIdx === activeTeamIdx) {
      setSelectedSlotIdx(slotIdx);
      setRosterTab("hero");
    }
  }

  function moveOrSwapTeamSlot(teamIdx: number, fromIdx: number, toIdx: number) {
    if (fromIdx === toIdx) return;
    updateTeam(teamIdx, (t) => {
      const a = t.slots[fromIdx];
      const b = t.slots[toIdx];
      if (!a || !b || !a.heroId) return t;
      const nextSlots = [...t.slots];
      nextSlots[toIdx] = { ...a, slot: b.slot, position: b.position };
      nextSlots[fromIdx] = { ...b, slot: a.slot, position: a.position };
      return { ...t, slots: nextSlots };
    });
    if (teamIdx === activeTeamIdx) {
      setSelectedSlotIdx(toIdx);
      setRosterTab("hero");
    }
  }

  // Map heroId -> team index where already assigned
  const heroAssignedTeamMap = useMemo(() => {
    const map = new Map<string, number>();
    teams.forEach((t, tIdx) => {
      for (const sl of t.slots) {
        if (sl.heroId && !map.has(sl.heroId)) map.set(sl.heroId, tIdx);
      }
    });
    return map;
  }, [teams]);

  function placeHeroIntoSelectedSlot(hero: HeroListItem) {
    if (!activeTeam) return;
    // Block same-team duplicate
    const alreadyInSameTeam = activeTeam.slots.some(
      (s, i) => s.heroId === hero.id && i !== selectedSlotIdx
    );
    if (alreadyInSameTeam) {
      showToast(`'${hero.name}'은(는) 이미 ${activeTeam.teamLabel}에 편성되어 있습니다.`);
      return;
    }
    // Block cross-team duplicate for 총력전 & 강림원정대
    if (spec.preventDuplicateAcrossTeams && teams.length > 1) {
      const otherTeamIdx = teams.findIndex(
        (t, idx) => idx !== activeTeamIdx && t.slots.some((s) => s.heroId === hero.id)
      );
      if (otherTeamIdx !== -1) {
        showToast(
          `'${hero.name}'은(는) 이미 ${teams[otherTeamIdx].teamLabel}에 편성되어 중복 배치할 수 없습니다.`
        );
        return;
      }
    }

    const targetIdx =
      selectedSlotIdx !== null && selectedSlotIdx < activeTeam.slots.length
        ? selectedSlotIdx
        : activeTeam.slots.findIndex((s) => !s.heroId);
    if (targetIdx === -1) {
      showToast("배치할 칸을 먼저 클릭해서 활성화해 주세요.");
      return;
    }
    // Guild War (3vs3) uses 5-slot formation board but allows max 3 heroes
    const filledCount = activeTeam.slots.filter((s) => s.heroId).length;
    if (subSpec.teamSize === 3 && !activeTeam.slots[targetIdx]?.heroId && filledCount >= 3) {
      showToast("길드전은 5칸 진형 중 최대 3명까지만 배치할 수 있습니다.");
      return;
    }
    const defForm = hero.forms?.some((f) => f.form === "각성") ? "각성" : "6성";
    updateActiveTeam((t) => {
      const next = [...t.slots];
      let nextSlot: GuideHeroSlot = { ...next[targetIdx], heroId: hero.id, form: defForm };
      const p1 = gearPresetsByHero[hero.id]?.[1];
      if (p1) {
        nextSlot = applyGearPresetToSlot(nextSlot, p1, gearSets);
      }
      next[targetIdx] = nextSlot;
      return { ...t, slots: next };
    });
    // Advance selection to next empty slot for smooth rapid placement
    const nextEmpty = activeTeam.slots.findIndex((s, i) => i !== targetIdx && !s.heroId);
    if (nextEmpty !== -1) setSelectedSlotIdx(nextEmpty);
  }

  const duplicateHeroIds = useMemo(() => {
    if (!spec.preventDuplicateAcrossTeams || teams.length <= 1) return new Set<string>();
    const counts = new Map<string, number>();
    for (const t of teams) {
      const seenInTeam = new Set<string>();
      for (const sl of t.slots) {
        if (sl.heroId && !seenInTeam.has(sl.heroId)) {
          seenInTeam.add(sl.heroId);
          counts.set(sl.heroId, (counts.get(sl.heroId) || 0) + 1);
        }
      }
    }
    const dups = new Set<string>();
    counts.forEach((cnt, hid) => {
      if (cnt > 1) dups.add(hid);
    });
    return dups;
  }, [spec.preventDuplicateAcrossTeams, teams]);

  // Skills for active team (for 3-slot skill reservation)
  const teamHeroSkills = useMemo(() => {
    if (!activeTeam) return [];
    const list: Array<{
      teamIdx: number;
      teamLabel: string;
      hero: HeroListItem;
      skillId: string;
      skillName: string;
      kind: string;
      iconPath: string | null;
    }> = [];
    for (const sl of activeTeam.slots) {
      if (!sl.heroId) continue;
      const hero = heroMap.get(sl.heroId);
      if (!hero) continue;
      const targetForm = hero.forms?.find((f) => f.form === sl.form) || hero.forms?.[0];
      const fSkills = (hero.skills || []).filter(
        (sk) =>
          (!targetForm || sk.form_id === targetForm.id) &&
          (sk.kind.includes("액티브") || sk.kind.includes("각성"))
      );
      for (const sk of fSkills) {
        list.push({
          teamIdx: activeTeamIdx,
          teamLabel: activeTeam.teamLabel,
          hero,
          skillId: sk.id,
          skillName: sk.name,
          kind: sk.kind,
          iconPath: sk.icon_path,
        });
      }
    }
    return list;
  }, [activeTeam, activeTeamIdx, heroMap]);

  // Shared timeline skills across all teams (for 강림원정대 1팀→2팀 턴 이어받기!)
  const sharedTimelineSkillPool = useMemo(() => {
    const list: Array<{
      teamIdx: number;
      teamLabel: string;
      hero: HeroListItem;
      skillId: string;
      skillName: string;
      posLabel: string;
      iconPath: string | null;
    }> = [];
    const rank = (sk: { slot: string; kind: string }) => {
      if (sk.kind.includes("각성") || sk.slot.includes("awak")) return 0;
      if (sk.slot.includes("skill2") || sk.slot.endsWith("2")) return 1;
      return 2;
    };
    teams.forEach((t, tIdx) => {
      for (const sl of t.slots) {
        if (!sl.heroId) continue;
        const hero = heroMap.get(sl.heroId);
        if (!hero) continue;
        const targetForm = hero.forms?.find((f) => f.form === sl.form) || hero.forms?.[0];
        const fSkills = (hero.skills || [])
          .filter(
            (sk) =>
              (!targetForm || sk.form_id === targetForm.id) &&
              (sk.kind.includes("액티브") || sk.kind.includes("각성"))
          )
          .sort((a, b) => rank(a) - rank(b));
        for (const sk of fSkills) {
          list.push({
            teamIdx: tIdx,
            teamLabel: t.teamLabel,
            hero,
            skillId: sk.id,
            skillName: sk.name,
            posLabel: skillPosLabel(sk),
            iconPath: sk.icon_path,
          });
        }
      }
    });
    return list;
  }, [teams, heroMap]);

  const parentDefenseDeck = useMemo(
    () => (roleKind === "counter" && parentDeckId ? decks.find((d) => d.id === parentDeckId) || null : null),
    [decks, roleKind, parentDeckId]
  );

  const parentDefenseTeam = useMemo(() => {
    if (!parentDefenseDeck) return null;
    const gwSpec = getContentSpec("길드전").subTargets[0];
    return hydrateTeamsFromRecord(parentDefenseDeck, gwSpec)[0] || null;
  }, [parentDefenseDeck]);

  const filteredRoster = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    const sorted = sortHeroesOfficial(heroes);
    return sorted.filter((h) => {
      if (rosterFilter.form === "각성" && !h.forms?.some((f) => f.form === "각성")) return false;
      if (rosterFilter.form === "6성" && h.forms?.some((f) => f.form === "각성")) return false;
      if (rosterFilter.rarity !== "모두" && h.rarity_label !== rosterFilter.rarity) return false;
      if (rosterFilter.role !== "모두" && h.role !== rosterFilter.role) return false;
      if (!q) return true;
      return h.name.toLowerCase().includes(q) || (h.faction || "").toLowerCase().includes(q);
    });
  }, [heroes, rosterQuery, rosterFilter]);

  async function saveGuide() {
    const firstTeam = teams[0];
    const idToSave = selectedId || `deck_${Date.now()}`;
    const res = await fetch("/api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: idToSave,
        title,
        contentType: contentId,
        mode: spec.mode,
        subTarget: subSpec.id,
        roleKind,
        parentDeckId,
        teamSize: subSpec.teamSize,
        formation: firstTeam?.formation || "",
        petName: firstTeam?.petName || "",
        slots: firstTeam?.slots || [],
        skillOrder: firstTeam?.reservedSkills || [],
        teams,
        notes,
        author,
      }),
    });
    const data = (await res.json()) as { id?: string };
    showToast("공략 덱 및 장비·스킬 세팅이 저장되었습니다.");
    await loadDecks(data.id || idToSave);
    onChanged?.();
  }

  async function removeGuide() {
    if (!selectedId) return;
    await fetch(`/api/decks?id=${encodeURIComponent(selectedId)}`, { method: "DELETE" });
    showToast("공략이 삭제되었습니다.");
    setSelectedId("");
    await loadDecks();
    createNewGuide(contentId, subSpec.id, contentId === "길드전" ? "defense" : "standard");
    onChanged?.();
  }

  const filteredPets = useMemo(() => {
    const q = rosterQuery.trim().toLowerCase();
    return pets.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.cheer_text.toLowerCase().includes(q) ||
        p.cheer_target.toLowerCase().includes(q)
    );
  }, [pets, rosterQuery]);

  // Skill label helper: 위(스킬2) / 아래(스킬1) / 각성
  function skillPosLabel(sk: { slot: string; kind: string; name: string }): string {
    if (sk.kind.includes("각성") || sk.slot.includes("awak")) return "각성";
    if (sk.slot.includes("skill2") || sk.slot.endsWith("2")) return "위";
    return "아래";
  }

  const isSiege = contentId === "공성전";
  const pveSections = useMemo(() => {
    if (isSiege) return ["1라운드", "2라운드", "3라운드"];
    if (teams.length > 1) return teams.map((_, i) => `${i + 1}팀`);
    return ["스킬 빌드"];
  }, [isSiege, teams]);

  // Recompute turns cleanly across 1~3 sections (fixed +4 turn step, max 69 turns)
  function recomputePvETimeline(
    rawList: GuideSkillStep[],
    startT: 0 | 2,
    offsets: [number, number, number],
    sectionCount: number
  ): GuideSkillStep[] {
    const STEP = 4;
    const out: GuideSkillStep[] = [];
    let prevFinalTurn: number = startT;

    for (let sec = 0; sec < sectionCount; sec++) {
      const items = rawList.filter((s) => (s.teamIndex || 0) === sec);
      const secStart = sec === 0 ? startT : prevFinalTurn + Math.max(0, offsets[sec] || 0);
      let lastTurn = secStart;
      for (let idx = 0; idx < items.length; idx++) {
        const turn = secStart + idx * STEP;
        if (turn > 69) break;
        out.push({ ...items[idx], step: out.length + 1, turn, teamIndex: sec });
        lastTurn = turn;
      }
      prevFinalTurn = lastTurn;
    }
    return out;
  }

  const sharedTimeline = useMemo(
    () =>
      recomputePvETimeline(
        teams[0]?.timelineSkills || [],
        pveStartTurn,
        pveSectionOffsets,
        pveSections.length
      ),
    [teams, pveStartTurn, pveSectionOffsets, pveSections.length]
  );

  const pveSectionStartTurns = useMemo(() => {
    const starts: number[] = [pveStartTurn];
    let prevFinal: number = pveStartTurn;
    for (let sec = 0; sec < pveSections.length; sec++) {
      const secStart = sec === 0 ? pveStartTurn : prevFinal + Math.max(0, pveSectionOffsets[sec] || 0);
      starts[sec] = secStart;
      const secItems = sharedTimeline.filter((s) => (s.teamIndex || 0) === sec);
      prevFinal = secItems.length > 0 ? (secItems[secItems.length - 1].turn ?? secStart) : secStart;
    }
    return starts;
  }, [sharedTimeline, pveStartTurn, pveSectionOffsets, pveSections.length]);

  const nextTurnForPickerSection = useMemo(() => {
    const secIdx = Math.min(pvePickerSectionIdx, pveSections.length - 1);
    const curSteps = sharedTimeline.filter((s) => (s.teamIndex || 0) === secIdx);
    const secStart = pveSectionStartTurns[secIdx] ?? pveStartTurn;
    return secStart + curSteps.length * 4;
  }, [sharedTimeline, pvePickerSectionIdx, pveSections.length, pveSectionStartTurns, pveStartTurn]);

  return (
    <div className="space-y-4">
      {/* Top PvE / PvP Content Navigation */}
      <div className="panel-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              컨텐츠 공략 · 인게임 덱 편성 워크스페이스
            </h2>
            <p className="text-xs text-slate-500">
              인게임 편성 화면 그대로 영웅을 배치하고, 각 영웅 카드를 클릭해 4옵션 5강 장비·반지를 세팅하세요.
            </p>
          </div>
          {toast && (
            <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              {toast}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-1.5">
            <div className="text-[10px] font-black text-blue-800 uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> PvE 공략 (스킬 예약 3개 + 70턴 타임라인)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {GUIDE_CONTENTS.filter((c) => c.mode === "pve").map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelectContent(c.id)}
                  className={`p-2 rounded-lg text-left border transition ${
                    contentId === c.id
                      ? "bg-[#17263d] text-white border-[#17263d] shadow-sm"
                      : "bg-white text-slate-800 border-slate-200 hover:bg-blue-50"
                  }`}
                >
                  <div className="text-xs font-black">{c.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      contentId === c.id ? "text-[#efcf8d]" : "text-slate-500"
                    }`}
                  >
                    {c.badge}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-1.5">
            <div className="text-[10px] font-black text-rose-800 uppercase tracking-wider flex items-center gap-1">
              <Swords className="w-3.5 h-3.5" /> PvP 공략 (총력전 3/5팀 · 길드전 VS 카운터)
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {GUIDE_CONTENTS.filter((c) => c.mode === "pvp").map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelectContent(c.id)}
                  className={`p-2 rounded-lg text-left border transition ${
                    contentId === c.id
                      ? "bg-[#17263d] text-white border-[#17263d] shadow-sm"
                      : "bg-white text-slate-800 border-slate-200 hover:bg-rose-50"
                  }`}
                >
                  <div className="text-xs font-black">{c.label}</div>
                  <div
                    className={`text-[10px] mt-0.5 ${
                      contentId === c.id ? "text-[#efcf8d]" : "text-slate-500"
                    }`}
                  >
                    {c.badge}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {spec.subTargets.map((st) => {
            const cnt = decks.filter(
              (d) =>
                d.content_type === contentId &&
                (contentId === "길드전" || d.sub_target === st.id)
            ).length;
            return (
              <button
                key={st.id}
                onClick={() => handleSelectSubTarget(st.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border transition flex items-center gap-1.5 ${
                  subSpec.id === st.id
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span>{st.shortLabel}</span>
                {cnt > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] ${
                      subSpec.id === st.id ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {cnt}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Left Saved Guides | Right In-Game Visual Stage + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left List */}
        <div className="lg:col-span-3 panel-card p-3.5 space-y-3">
          {spec.supportsCounterMatch ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-slate-900 flex items-center gap-1">
                  <Shield className="w-4 h-4 text-blue-600" />
                  길드전 방어덱 ({gwDefenseDecks.length})
                </h3>
                <button
                  onClick={() => createNewGuide("길드전", "gw_defense", "defense", "")}
                  className="px-2 py-1 rounded-lg bg-[#17263d] text-[#efcf8d] text-[11px] font-bold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> 방어덱
                </button>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  value={gwSearch}
                  onChange={(e) => setGwSearch(e.target.value)}
                  placeholder="방어덱 영웅·펫 검색..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
                {gwDefenseDecks
                  .filter((def) => {
                    const q = gwSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      def.title.toLowerCase().includes(q) ||
                      (def.pet_name || "").toLowerCase().includes(q)
                    );
                  })
                  .map((def) => {
                  const counters = gwCountersByDefense.get(def.id) || [];
                  const isDefSel = selectedId === def.id || selectedGwDefenseId === def.id;
                  const parsedT = safeJson<GuideTeamConfig[]>(def.teams_json, []);
                  const defTeam = parsedT[0];
                  const defHeroSlots = (defTeam?.slots || safeJson<GuideHeroSlot[]>(def.slots_json, [])).filter(
                    (sl) => Boolean(sl.heroId)
                  );
                  const defPetObj = def.pet_name ? petMap.get(def.pet_name) : undefined;
                  const resPetCnt = defTeam?.reservePets?.length || 0;
                  const defFormShort = (defTeam?.formation || def.formation || "").split(" (")[0];
                  return (
                    <div
                      key={def.id}
                      className={`rounded-xl border overflow-hidden transition ${
                        isDefSel ? "border-blue-400 bg-blue-50/40 shadow-xs" : "border-slate-200 bg-white"
                      }`}
                    >
                      <button
                        onClick={() => {
                          if (selectedGwDefenseId === def.id) {
                            setSelectedGwDefenseId("");
                            createNewGuide("길드전", "gw_defense", "defense", "");
                            setSelectedId("");
                            setSelectedSlotIdx(0);
                            return;
                          }
                          setSelectedGwDefenseId(def.id);
                          applyDeck(def);
                        }}
                        className="w-full text-left p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-extrabold">
                              방어팀
                            </span>
                            {defFormShort && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[9px] font-bold">
                                {defFormShort}
                              </span>
                            )}
                            {def.pet_name && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                🐾 {def.pet_name}
                                {resPetCnt > 0 ? ` +예비${resPetCnt}` : ""}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-rose-700 shrink-0">
                            카운터 {counters.length}
                          </span>
                        </div>

                        {/* Portraits Strip: 3 Heroes (전/후 badge) + Pet */}
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1">
                            {defHeroSlots.map((sl) => {
                              const hm = heroMap.get(sl.heroId);
                              if (!hm) return null;
                              const rs = getHeroRarityBg(hm.rarity_label);
                              return (
                                <div
                                  key={`${def.id}-${sl.slot}-${sl.heroId}`}
                                  title={`${hm.name} (${sl.position} ${sl.slot}번)`}
                                  className={`relative w-8 h-8 rounded-lg border overflow-hidden shrink-0 ${rs.cardBg} ${rs.border}`}
                                >
                                  {hm.image_path ? (
                                    <img
                                      src={hm.image_path}
                                      alt={hm.name}
                                      className="w-full h-full object-cover object-top"
                                    />
                                  ) : (
                                    <span className="w-full h-full grid place-items-center text-[9px] font-black text-white">
                                      {hm.name.slice(0, 2)}
                                    </span>
                                  )}
                                  <span
                                    className={`absolute bottom-0 right-0 px-0.5 text-[7px] font-black leading-tight text-white ${
                                      sl.position === "전열" ? "bg-sky-600/95" : "bg-rose-600/95"
                                    }`}
                                  >
                                    {sl.position === "전열" ? "전" : "후"}
                                  </span>
                                </div>
                              );
                            })}
                            {defPetObj?.image_path && (
                              <div
                                title={`펫: ${defPetObj.name}`}
                                className="w-7 h-7 rounded-lg border border-amber-300/80 bg-slate-900/90 overflow-hidden shrink-0 ml-0.5"
                              >
                                <img
                                  src={defPetObj.image_path}
                                  alt={defPetObj.name}
                                  className="w-full h-full object-contain p-0.5"
                                />
                              </div>
                            )}
                          </div>
                          {(defTeam?.reservedSkills?.length || 0) > 0 && (
                            <div className="flex items-center gap-1 shrink-0" title="방어 대표 스킬 순서">
                              {defTeam.reservedSkills.slice(0, 3).map((sk, sIdx) =>
                                sk.iconPath ? (
                                  <img
                                    key={`${sk.skillId}-${sIdx}`}
                                    src={sk.iconPath}
                                    alt={sk.skillName}
                                    className="w-7 h-7 rounded-md border border-slate-600 object-cover bg-slate-900"
                                  />
                                ) : null
                              )}
                            </div>
                          )}
                        </div>

                        <div className="text-[12.5px] font-bold text-slate-900 truncate">{def.title}</div>
                      </button>
                      {(isDefSel || gwSearch.trim().length > 0) && (
                        <div className="px-2.5 pb-2 pt-1.5 border-t border-slate-200/70 bg-slate-50/70 space-y-1.5">
                          {counters.map((cnt) => {
                            const parsedC = safeJson<GuideTeamConfig[]>(cnt.teams_json, []);
                            const cTeam = parsedC[0];
                            const cSlots = (cTeam?.slots || safeJson<GuideHeroSlot[]>(cnt.slots_json, [])).filter(
                              (sl) => Boolean(sl.heroId)
                            );
                            const cPetObj = cnt.pet_name ? petMap.get(cnt.pet_name) : undefined;
                            const isCntSel = selectedId === cnt.id;
                            return (
                              <button
                                key={cnt.id}
                                onClick={() => applyDeck(cnt)}
                                className={`w-full text-left px-2 py-1.5 rounded-lg space-y-1 transition ${
                                  isCntSel
                                    ? "bg-rose-600 text-white font-bold shadow-xs"
                                    : "bg-white text-slate-700 border border-slate-200 hover:bg-rose-50"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <div className="flex items-center gap-1">
                                    {cSlots.map((sl) => {
                                      const hm = heroMap.get(sl.heroId);
                                      if (!hm) return null;
                                      const rs = getHeroRarityBg(hm.rarity_label);
                                      return (
                                        <div
                                          key={`${cnt.id}-${sl.slot}-${sl.heroId}`}
                                          title={`${hm.name} (${sl.position} ${sl.slot}번)`}
                                          className={`relative w-6 h-6 rounded-md border overflow-hidden shrink-0 ${rs.cardBg} ${rs.border}`}
                                        >
                                          {hm.image_path ? (
                                            <img
                                              src={hm.image_path}
                                              alt={hm.name}
                                              className="w-full h-full object-cover object-top"
                                            />
                                          ) : (
                                            <span className="w-full h-full grid place-items-center text-[8px] font-black text-white">
                                              {hm.name.slice(0, 2)}
                                            </span>
                                          )}
                                          <span
                                            className={`absolute bottom-0 right-0 px-0.5 text-[6px] font-black leading-none text-white ${
                                              sl.position === "전열" ? "bg-sky-600/95" : "bg-rose-600/95"
                                            }`}
                                          >
                                            {sl.position === "전열" ? "전" : "후"}
                                          </span>
                                        </div>
                                      );
                                    })}
                                    {cPetObj?.image_path && (
                                      <img
                                        src={cPetObj.image_path}
                                        alt={cPetObj.name}
                                        className="w-5 h-5 rounded border border-amber-300/70 bg-slate-900 object-contain p-0.5 ml-0.5"
                                      />
                                    )}
                                  </div>
                                  {(cTeam?.reservedSkills?.length || 0) > 0 && (
                                    <div className="flex items-center gap-1 shrink-0" title="공격 대표 스킬 순서">
                                      {cTeam.reservedSkills.slice(0, 3).map((sk, sIdx) =>
                                        sk.iconPath ? (
                                          <img
                                            key={`${sk.skillId}-${sIdx}`}
                                            src={sk.iconPath}
                                            alt={sk.skillName}
                                            className="w-6 h-6 rounded-md border border-slate-600 object-cover bg-slate-900"
                                          />
                                        ) : null
                                      )}
                                    </div>
                                  )}
                                </div>
                                <div className="text-[11.5px] font-medium truncate">⚔ {cnt.title}</div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
                {gwDefenseDecks.length === 0 && (
                  <div className="text-xs text-slate-400 text-center py-6">
                    상단 &apos;+ 방어덱&apos;으로 길드전 방어팀을 먼저 등록해 보세요.
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-black text-slate-900 truncate">
                  {subSpec.shortLabel} ({filteredDecks.length})
                </h3>
                <button
                  onClick={() => createNewGuide(contentId, subSpec.id, "standard")}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" /> 새 공략
                </button>
              </div>
              <div className="space-y-1.5 max-h-[72vh] overflow-y-auto pr-1">
                {filteredDecks.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => applyDeck(d)}
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      selectedId === d.id
                        ? "bg-blue-50 border-blue-300"
                        : "bg-white border-slate-200/80 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-xs font-black text-slate-900 truncate">{d.title}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                      {d.pet_name ? `🐾 ${d.pet_name} · ` : ""}
                      {d.formation}
                    </div>
                  </button>
                ))}
                {filteredDecks.length === 0 && (
                  <div className="text-xs text-slate-400 text-center py-6">
                    저장된 공략이 없습니다.
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right In-Game Visual Board & Settings */}
        <div className="lg:col-span-9 space-y-4">
          {/* Title & Save Bar */}
          <div className="panel-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex-1 min-w-[220px]">
              <div className="text-[10px] font-extrabold text-slate-500">
                {subSpec.label} · {subSpec.hint}
              </div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full text-base font-black text-slate-900 border-b border-transparent focus:border-blue-500 focus:outline-none py-0.5 mt-0.5"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {spec.supportsCounterMatch && (roleKind === "defense" || Boolean(selectedGwDefenseId)) && (
                <button
                  type="button"
                  onClick={() => {
                    const targetDefId = roleKind === "defense" ? selectedId : selectedGwDefenseId;
                    if (targetDefId) createNewGuide("길드전", "gw_defense", "counter", targetDefId);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> 카운터 공격덱 추가
                </button>
              )}
              <button
                onClick={saveGuide}
                className="px-4 py-2 rounded-xl bg-[#17263d] hover:bg-[#233a5c] text-white text-xs font-extrabold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> 공략 저장
              </button>
              {decks.some((d) => d.id === selectedId) && (
                <button
                  onClick={removeGuide}
                  className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700"
                  title="삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* IN-GAME DARK STAGE BOARD */}
          <div className="rounded-2xl bg-[radial-gradient(circle_at_center,#31364b_0%,#1c1f2e_70%,#141622_100%)] border border-slate-700/80 p-5 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#efcf8d] font-extrabold">
                {roleKind === "counter"
                  ? "⚔ 길드전 카운터 공격 VS 상대 방어팀 — 초상화 클릭: 빼기 / 드래그: 이동·맞바꾸기 / 우하단: 정보 보기"
                  : `${subSpec.label} 인게임 배치 보드 — 초상화 클릭: 빼기 / 드래그: 이동·맞바꾸기 / 우하단: 영웅 정보`}
              </span>
              {duplicateHeroIds.size > 0 && (
                <span className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-400/60 text-red-200 text-[11px] font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  팀 간 중복 영웅:{" "}
                  {Array.from(duplicateHeroIds)
                    .map((id) => heroMap.get(id)?.name || id)
                    .join(", ")}
                </span>
              )}
            </div>

            {/* Guild War VS Layout vs Multi-Team Side-by-Side Layout */}
            {roleKind === "counter" && parentDefenseTeam ? (
              <div className="flex flex-wrap items-center justify-center gap-6 py-2">
                <InGameTeamCard
                  team={{ ...teams[0], teamLabel: "아군 카운터 공격팀" }}
                  teamSize={3}
                  heroes={heroes}
                  gearSets={gearSets}
                  pets={pets}
                  isActive={true}
                  selectedSlotIdx={selectedSlotIdx}
                  isPetSelected={rosterTab === "pet"}
                  accent="attack"
                  onSelectTeam={() => setActiveTeamIdx(0)}
                  onSelectSlot={(slotIdx) => {
                    setSelectedSlotIdx(slotIdx);
                    setRosterTab("hero");
                  }}
                  onRemoveSlot={(slotIdx) => removeSlotHero(0, slotIdx)}
                  onMoveOrSwapSlot={(fromIdx, toIdx) => moveOrSwapTeamSlot(0, fromIdx, toIdx)}
                  onSelectPetSlot={() => setRosterTab("pet")}
                  onOpenHeroInfo={(slotIdx) =>
                    setInfoTarget({
                      team: { ...teams[0], teamLabel: "아군 카운터 공격팀" },
                      slotIdx,
                    })
                  }
                  onOpenPetModal={() => setPetModalTeamIdx(0)}
                  onOpenFormationModal={() => setFormationModalTeamIdx(0)}
                  onOpenSkillReserveModal={() => setSkillModalTeamIdx(0)}
                  onResetTeam={() => updateTeam(0, () => makeDefaultTeam(0, "아군 카운터 공격팀", 3))}
                />

                <div className="text-4xl font-black italic tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 drop-shadow-[0_0_16px_rgba(251,191,36,0.55)] px-2">
                  VS
                </div>

                <InGameTeamCard
                  team={{
                    ...parentDefenseTeam,
                    teamLabel: parentDefenseDeck?.title || "상대 방어팀",
                  }}
                  teamSize={3}
                  heroes={heroes}
                  gearSets={gearSets}
                  pets={pets}
                  isActive={false}
                  selectedSlotIdx={null}
                  readOnly={true}
                  accent="defense"
                  onOpenHeroInfo={(slotIdx) =>
                    setInfoTarget({
                      team: {
                        ...parentDefenseTeam,
                        teamLabel: parentDefenseDeck?.title || "상대 방어팀",
                      },
                      slotIdx,
                    })
                  }
                />
              </div>
            ) : (
              <div className="flex flex-nowrap items-stretch justify-center gap-2.5 py-1 overflow-x-auto">
                {teams.map((t, tIdx) => (
                  <InGameTeamCard
                    key={tIdx}
                    team={t}
                    teamSize={subSpec.teamSize}
                    heroes={heroes}
                    gearSets={gearSets}
                    pets={pets}
                    compact={teams.length >= 4}
                    isActive={activeTeamIdx === tIdx}
                    selectedSlotIdx={activeTeamIdx === tIdx ? selectedSlotIdx : null}
                    isPetSelected={activeTeamIdx === tIdx && rosterTab === "pet"}
                    accent={roleKind === "defense" ? "defense" : "default"}
                    duplicateHeroIds={duplicateHeroIds}
                    onSelectTeam={() => setActiveTeamIdx(tIdx)}
                    onSelectSlot={(slotIdx) => {
                      setActiveTeamIdx(tIdx);
                      setSelectedSlotIdx(slotIdx);
                      setRosterTab("hero");
                    }}
                    onRemoveSlot={(slotIdx) => {
                      setActiveTeamIdx(tIdx);
                      removeSlotHero(tIdx, slotIdx);
                    }}
                    onMoveOrSwapSlot={(fromIdx, toIdx) => {
                      setActiveTeamIdx(tIdx);
                      moveOrSwapTeamSlot(tIdx, fromIdx, toIdx);
                    }}
                    onSelectPetSlot={() => {
                      setActiveTeamIdx(tIdx);
                      setRosterTab("pet");
                    }}
                    onOpenHeroInfo={(slotIdx) => {
                      setActiveTeamIdx(tIdx);
                      setInfoTarget({ team: t, slotIdx });
                    }}
                    onOpenPetModal={() => {
                      setActiveTeamIdx(tIdx);
                      setPetModalTeamIdx(tIdx);
                    }}
                    onOpenFormationModal={() => {
                      setActiveTeamIdx(tIdx);
                      setFormationModalTeamIdx(tIdx);
                    }}
                    onOpenSkillReserveModal={() => {
                      setActiveTeamIdx(tIdx);
                      setSkillModalTeamIdx(tIdx);
                    }}
                    onResetTeam={() =>
                      updateTeam(tIdx, () => makeDefaultTeam(tIdx, t.teamLabel, subSpec.teamSize))
                    }
                  />
                ))}
              </div>
            )}

            {/* Visible Formation + Front/Back + Top-3 Representative Skill Order Bar */}
            {activeTeam && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
                {[
                  {
                    label: roleKind === "counter" ? "⚔ 아군 카운터 배치 · 스킬 순서" : `🛡 ${activeTeam.teamLabel} 배치 · 스킬 순서`,
                    teamObj: activeTeam,
                    editable: true,
                    teamIdx: activeTeamIdx,
                  },
                  ...(roleKind === "counter" && parentDefenseTeam
                    ? [
                        {
                          label: "🛡 상대 방어팀 배치 · 대표 스킬 순서",
                          teamObj: parentDefenseTeam,
                          editable: false,
                          teamIdx: -1,
                        },
                      ]
                    : []),
                ].map((panel, pIdx) => {
                  const frontHeroes = panel.teamObj.slots
                    .filter((s) => s.heroId && s.position === "전열")
                    .map((s) => `${heroMap.get(s.heroId)?.name || s.heroId}(${s.slot})`);
                  const backHeroes = panel.teamObj.slots
                    .filter((s) => s.heroId && s.position === "후열")
                    .map((s) => `${heroMap.get(s.heroId)?.name || s.heroId}(${s.slot})`);
                  const skills = panel.teamObj.reservedSkills || [];

                  return (
                    <div
                      key={pIdx}
                      className={`rounded-xl bg-[#151824]/90 border p-3 space-y-2 text-xs text-slate-200 ${
                        panel.editable ? "border-amber-300/35" : "border-sky-400/35 md:col-span-1"
                      } ${!(roleKind === "counter" && parentDefenseTeam) ? "md:col-span-2" : ""}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13px] font-bold text-[#efcf8d]">{panel.label}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-1 rounded bg-white/10 text-xs font-semibold text-slate-100">
                            {panel.teamObj.formation}
                          </span>
                          {panel.editable && (
                            <>
                              <button
                                type="button"
                                onClick={() => setFormationModalTeamIdx(panel.teamIdx)}
                                className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-300/40 text-amber-200 text-xs font-semibold"
                              >
                                진형 변경
                              </button>
                              <button
                                type="button"
                                onClick={() => setSkillModalTeamIdx(panel.teamIdx)}
                                className="px-2.5 py-1 rounded bg-indigo-500/25 hover:bg-indigo-500/40 border border-indigo-300/40 text-indigo-200 text-xs font-semibold"
                              >
                                스킬 순서 설정
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/30 text-sky-200 font-semibold">
                          전열: {frontHeroes.length ? frontHeroes.join(", ") : "없음"}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/30 text-rose-200 font-semibold">
                          후열: {backHeroes.length ? backHeroes.join(", ") : "없음"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs font-semibold text-slate-400 shrink-0">대표 스킬:</span>
                        {skills.length > 0 ? (
                          skills.map((sk, sIdx) => {
                            const hMeta = heroMap.get(sk.heroId);
                            return (
                              <React.Fragment key={`${sk.skillId}-${sIdx}`}>
                                <div className="inline-flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs">
                                  <div className="relative w-10 h-10 rounded-md overflow-hidden border border-amber-300/60 bg-slate-900 shrink-0">
                                    {sk.iconPath ? (
                                      <img
                                        src={sk.iconPath}
                                        alt={sk.skillName}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full grid place-items-center text-[10px] font-bold text-slate-300">
                                        {sk.skillName.slice(0, 2)}
                                      </div>
                                    )}
                                    <span className="absolute top-0 left-0 px-1 rounded-br bg-black/85 text-[10px] font-bold text-amber-300 leading-tight">
                                      {sIdx + 1}
                                    </span>
                                  </div>
                                  <div className="leading-snug">
                                    {hMeta && (
                                      <div className="text-[11px] font-medium text-amber-200">
                                        {hMeta.name}
                                      </div>
                                    )}
                                    <div className="text-xs font-semibold text-white">
                                      {sk.skillName}
                                    </div>
                                  </div>
                                </div>
                                {sIdx < skills.length - 1 && (
                                  <span className="text-slate-400 font-bold text-sm">→</span>
                                )}
                              </React.Fragment>
                            );
                          })
                        ) : (
                          <span className="text-xs text-slate-400">
                            미설정 (우측 ✦ 버튼 또는 &apos;스킬 순서 설정&apos;으로 1~3순 스킬 지정)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* In-Game Large Portrait Draggable Hero / Pet Dual-Tab Roster */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {rosterTab === "hero" && (
                    <button
                      type="button"
                      onClick={() => setShowFilterModal(true)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold inline-flex items-center gap-1.5 transition ${
                        rosterFilter.form !== "모두" ||
                        rosterFilter.rarity !== "모두" ||
                        rosterFilter.role !== "모두"
                          ? "bg-amber-500 text-slate-950 border-amber-300"
                          : "bg-[#151824] text-slate-200 border-white/20 hover:border-amber-300"
                      }`}
                    >
                      <Filter className="w-3.5 h-3.5" /> 필터
                    </button>
                  )}
                  <span className="text-[11px] font-bold text-slate-300">
                    {rosterTab === "hero"
                      ? `${activeTeam?.teamLabel}${selectedSlotIdx !== null ? ` · 슬롯 ${selectedSlotIdx + 1} 활성화` : ""} (좌우 드래그 · ${filteredRoster.length}명)`
                      : `${activeTeam?.teamLabel} 펫 선택 모드 (좌우 드래그 · ${filteredPets.length}종)`}
                  </span>
                </div>
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    value={rosterQuery}
                    onChange={(e) => setRosterQuery(e.target.value)}
                    placeholder={rosterTab === "hero" ? "영웅 이름 검색..." : "펫 이름·응원 검색..."}
                    className="w-full pl-8 pr-2.5 py-1 rounded-lg bg-[#151824] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#efcf8d]"
                  />
                </div>
              </div>

              {/* Left Hero/Pet Vertical Toggle + Right Draggable Horizontal Strip */}
              <div className="flex items-stretch gap-2">
                <div className="shrink-0 w-16 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRosterTab("hero")}
                    className={`flex-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition ${
                      rosterTab === "hero"
                        ? "bg-black/90 text-white border-amber-300 shadow"
                        : "bg-[#22263a] text-slate-400 border-white/10 hover:text-white"
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>영웅</span>
                    <span className="text-[9px] text-amber-200">{heroes.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRosterTab("pet")}
                    className={`flex-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition ${
                      rosterTab === "pet"
                        ? "bg-black/90 text-white border-amber-300 shadow"
                        : "bg-[#22263a] text-slate-400 border-white/10 hover:text-white"
                    }`}
                  >
                    <PawPrint className="w-4 h-4" />
                    <span>펫</span>
                    <span className="text-[9px] text-amber-200">{pets.length}</span>
                  </button>
                </div>

                <div
                  ref={rosterRef}
                  onMouseDown={(e) => {
                    const el = rosterRef.current;
                    if (!el) return;
                    dragState.current = {
                      down: true,
                      startX: e.pageX - el.offsetLeft,
                      scrollLeft: el.scrollLeft,
                      moved: false,
                    };
                  }}
                  onMouseMove={(e) => {
                    if (!dragState.current.down || !rosterRef.current) return;
                    const x = e.pageX - rosterRef.current.offsetLeft;
                    const walk = x - dragState.current.startX;
                    if (Math.abs(walk) > 6) dragState.current.moved = true;
                    rosterRef.current.scrollLeft = dragState.current.scrollLeft - walk;
                  }}
                  onMouseUp={() => {
                    dragState.current.down = false;
                  }}
                  onMouseLeave={() => {
                    dragState.current.down = false;
                  }}
                  className="flex-1 flex gap-2 overflow-x-auto pb-2 cursor-grab active:cursor-grabbing select-none"
                >
                  {rosterTab === "hero"
                    ? filteredRoster.map((h) => {
                        const assignedTeamIdx = heroAssignedTeamMap.get(h.id);
                        const isBlocked =
                          assignedTeamIdx !== undefined &&
                          (assignedTeamIdx === activeTeamIdx || spec.preventDuplicateAcrossTeams);
                        const hasAwk = h.forms?.some((f) => f.form === "각성");
                        const rarityStyle = getHeroRarityBg(h.rarity_label);
                        const roleStyle = getHeroRoleStyle(h.role);

                        return (
                          <button
                            key={h.id}
                            type="button"
                            disabled={isBlocked}
                            onClick={() => {
                              if (dragState.current.moved) return;
                              placeHeroIntoSelectedSlot(h);
                            }}
                            className={`relative shrink-0 w-[100px] h-[124px] rounded-xl border-2 overflow-hidden text-center transition ${rarityStyle.cardBg} ${
                              isBlocked
                                ? "opacity-40 border-slate-600 cursor-not-allowed"
                                : `${rarityStyle.border} hover:scale-[1.03] hover:shadow-[0_0_14px_rgba(251,191,36,0.5)]`
                            }`}
                          >
                            {h.image_path ? (
                              <img
                                src={h.image_path}
                                alt={h.name}
                                draggable={false}
                                className="w-full h-[96px] object-cover object-top pointer-events-none"
                              />
                            ) : (
                              <div className="w-full h-[96px] grid place-items-center text-xs font-bold text-white">
                                {h.name.slice(0, 3)}
                              </div>
                            )}

                            {/* Role badge bottom-left */}
                            <span
                              className={`absolute bottom-[28px] left-1 w-5 h-5 rounded-md text-[10px] font-black grid place-items-center shadow ${roleStyle.bg}`}
                            >
                              {roleStyle.icon}
                            </span>

                            {/* +5 Lv.30 bottom-right */}
                            <div className="absolute bottom-[28px] right-1 text-right leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                              <div className="text-[11px] font-black text-lime-300">+5</div>
                              <div className="text-[9px] font-black text-white">Lv.30</div>
                            </div>

                            {hasAwk && (
                              <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded bg-purple-600/95 text-[9px] font-black text-white shadow">
                                각성
                              </span>
                            )}

                            {assignedTeamIdx !== undefined && (
                              <div className="absolute inset-x-0 top-6 bg-black/85 text-amber-300 text-[10px] font-black py-0.5">
                                {teams[assignedTeamIdx]?.teamLabel || `${assignedTeamIdx + 1}팀`}
                              </div>
                            )}

                            {/* Crisp Black Name Bar */}
                            <div className="h-[24px] bg-black/95 px-1 flex items-center justify-center">
                              <span className="text-[11px] font-black text-white truncate">
                                {h.name}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    : filteredPets.map((p) => {
                        const isEquipped = activeTeam?.petName === p.name;
                        const petBg =
                          p.rarity === "전설"
                            ? "bg-gradient-to-b from-amber-300 via-amber-500 to-orange-700 border-amber-300"
                            : p.rarity === "희귀"
                            ? "bg-gradient-to-b from-purple-400 via-purple-600 to-indigo-800 border-purple-300"
                            : p.rarity === "고급"
                            ? "bg-gradient-to-b from-emerald-400 via-emerald-600 to-green-800 border-emerald-300"
                            : "bg-gradient-to-b from-slate-200 via-slate-300 to-slate-500 border-slate-300";
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              if (dragState.current.moved) return;
                              updateActiveTeam((t) => ({ ...t, petName: p.name, petSkillLevel: 3 }));
                            }}
                            className={`relative shrink-0 w-[100px] h-[124px] rounded-xl border-2 overflow-hidden text-center transition flex flex-col justify-between ${petBg} ${
                              isEquipped
                                ? "ring-2 ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)] scale-[1.03]"
                                : "hover:scale-[1.03]"
                            }`}
                          >
                            {p.image_path ? (
                              <img
                                src={p.image_path}
                                alt={p.name}
                                draggable={false}
                                className="w-full h-[96px] object-contain p-1 pointer-events-none"
                              />
                            ) : (
                              <div className="w-full h-[96px] grid place-items-center">
                                <PawPrint className="w-7 h-7 text-white" />
                              </div>
                            )}
                            <span className="absolute top-1 left-1 px-1 rounded bg-black/75 text-[9px] font-black text-amber-200">
                              {p.rarity}
                            </span>
                            <span className="absolute bottom-[28px] right-1 text-[11px] font-black text-lime-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                              +5
                            </span>
                            <div className="h-[24px] bg-black/95 px-1 flex items-center justify-center">
                              <span className="text-[11px] font-black text-white truncate">
                                {p.name}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                </div>
              </div>
            </div>
          </div>

          {/* Compact Team Loadout & Real-Time 5-Hero Stats Board (Shows Active Team!) */}
          {activeTeam && (
            <TeamLoadoutPanel
              team={activeTeam}
              heroes={heroes}
              gearSets={gearSets}
              accessories={accessories}
              pets={pets}
              onUpdateTeam={(updater) => updateTeam(activeTeamIdx, updater)}
              onOpenPetModal={() => setPetModalTeamIdx(activeTeamIdx)}
            />
          )}

          {/* PvE 69-Turn Skill Build (Siege 1~3R single team / Advent 1~2T / Raid 1R) */}
          {spec.supportsTimeline70 && (
            <div className="panel-card p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-indigo-600" />
                    PvE 스킬 순서 빌드 (최대 69턴 · 4턴 간격)
                  </h4>
                  {pveSections.length > 1 && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                      {pveSections.map((secLbl, idx) => (
                        <button
                          key={secLbl}
                          type="button"
                          onClick={() => setPvePickerSectionIdx(idx)}
                          className={`px-2.5 py-1 rounded-md text-xs font-extrabold transition ${
                            Math.min(pvePickerSectionIdx, pveSections.length - 1) === idx
                              ? "bg-[#17263d] text-[#efcf8d]"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          {secLbl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {/* Fixed Start Turn: 0 (선공) or 2 (후공) ONLY */}
                  <div className="inline-flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setPveStartTurn(0)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                        pveStartTurn === 0
                          ? "bg-[#17263d] text-[#efcf8d]"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      0턴 시작 (선공)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPveStartTurn(2)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-extrabold ${
                        pveStartTurn === 2
                          ? "bg-[#17263d] text-[#efcf8d]"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      2턴 시작 (후공)
                    </button>
                  </div>

                  {/* Round/Team 2 & 3 Start Offsets */}
                  {pveSections.slice(1).map((secLbl, i) => {
                    const secIdx = i + 1;
                    return (
                      <label
                        key={secLbl}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-800 bg-purple-50 px-2 py-1 rounded-lg border border-purple-200"
                      >
                        {secLbl} 시작: {Math.min(69, pveSectionStartTurns[secIdx] ?? 0)}턴 (+
                        <input
                          type="number"
                          min={0}
                          max={40}
                          value={pveSectionOffsets[secIdx] || 0}
                          onChange={(e) => {
                            const v = Math.max(0, Number(e.target.value) || 0);
                            setPveSectionOffsets((prev) => {
                              const next: [number, number, number] = [...prev];
                              next[secIdx] = v;
                              return next;
                            });
                          }}
                          className="w-10 px-1 py-0.5 rounded border border-purple-300 bg-white text-center font-black"
                        />
                        )
                      </label>
                    );
                  })}

                  {sharedTimeline.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateTeam(0, (t) => ({ ...t, timelineSkills: [] }))}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> 초기화
                    </button>
                  )}
                </div>
              </div>

              {/* In-Game Style Horizontal Hero+Skills Strip */}
              {(() => {
                const secIdx = Math.min(pvePickerSectionIdx, pveSections.length - 1);
                // Siege uses Team 0 for all 3 rounds; Advent uses Team 0 / Team 1
                const pickerTeam = isSiege ? teams[0] : teams[secIdx] || teams[0];
                const slottedHeroes = (pickerTeam?.slots || [])
                  .map((sl) => ({ sl, hero: heroMap.get(sl.heroId) || null }))
                  .filter((x) => x.hero !== null) as Array<{
                  sl: GuideHeroSlot;
                  hero: HeroListItem;
                }>;
                const isOver69 = nextTurnForPickerSection > 69;
                const rank = (sk: { slot: string; kind: string }) => {
                  if (sk.kind.includes("각성") || sk.slot.includes("awak")) return 0;
                  if (sk.slot.includes("skill2") || sk.slot.endsWith("2")) return 1;
                  return 2;
                };
                return (
                  <div className="rounded-2xl bg-[#dad8d1] border border-[#c4c0b5] p-4 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <span>
                        {pveSections.length > 1 ? `[${pveSections[secIdx]}] ` : ""}스킬 아이콘 클릭 시{" "}
                        {isOver69 ? (
                          <strong className="text-red-600">69턴 상한 도달 (추가 불가)</strong>
                        ) : (
                          <strong className="text-indigo-800">[{nextTurnForPickerSection}턴]</strong>
                        )}
                        으로 추가됩니다.
                      </span>
                      <span className="text-slate-500">아래→위: 스킬1 · 스킬2 · 각성기</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-5 py-1">
                      {slottedHeroes.length === 0 && (
                        <div className="text-xs font-bold text-slate-500 py-4">
                          보드에 영웅을 먼저 배치해 주세요.
                        </div>
                      )}
                      {slottedHeroes.map(({ sl, hero }) => {
                        const targetForm =
                          hero.forms?.find((f) => f.form === sl.form) || hero.forms?.[0];
                        const fSkills = (hero.skills || [])
                          .filter(
                            (sk) =>
                              (!targetForm || sk.form_id === targetForm.id) &&
                              (sk.kind.includes("액티브") || sk.kind.includes("각성"))
                          )
                          .sort((a, b) => rank(a) - rank(b));
                        return (
                          <div key={`${secIdx}-${sl.slot}-${hero.id}`} className="flex items-center gap-2">
                            <div className="flex flex-col items-center gap-1">
                              <div className="w-16 h-16 rounded-full border-2 border-[#b9a06a] overflow-hidden bg-slate-800 shadow">
                                {hero.image_path ? (
                                  <img
                                    src={hero.image_path}
                                    alt={hero.name}
                                    className="w-full h-full object-cover object-top"
                                  />
                                ) : (
                                  <div className="w-full h-full grid place-items-center text-xs font-bold text-white">
                                    {hero.name.slice(0, 2)}
                                  </div>
                                )}
                              </div>
                              <span className="text-[11px] font-black text-slate-800">
                                {hero.name}
                              </span>
                            </div>

                            <div className="flex flex-col gap-1.5">
                              {fSkills.map((sk) => {
                                const posLbl = skillPosLabel(sk);
                                return (
                                  <button
                                    key={sk.id}
                                    type="button"
                                    disabled={isOver69}
                                    onClick={() => {
                                      if (isOver69) return;
                                      updateTeam(0, (t) => {
                                        const raw = [
                                          ...t.timelineSkills,
                                          {
                                            step: t.timelineSkills.length + 1,
                                            turn: nextTurnForPickerSection,
                                            teamIndex: secIdx,
                                            heroId: hero.id,
                                            skillId: sk.id,
                                            skillName: `${hero.name} ${posLbl}`,
                                            iconPath: sk.icon_path,
                                            note: "",
                                          },
                                        ];
                                        return {
                                          ...t,
                                          timelineSkills: recomputePvETimeline(
                                            raw,
                                            pveStartTurn,
                                            pveSectionOffsets,
                                            pveSections.length
                                          ),
                                        };
                                      });
                                    }}
                                    title={`${hero.name} ${posLbl} (${sk.name})`}
                                    className={`relative w-12 h-12 rounded-xl border-2 overflow-hidden transition disabled:opacity-40 disabled:cursor-not-allowed ${
                                      sk.kind.includes("각성")
                                        ? "border-purple-500 hover:scale-105"
                                        : "border-slate-500 hover:border-amber-400 hover:scale-105"
                                    }`}
                                  >
                                    {sk.icon_path ? (
                                      <img
                                        src={sk.icon_path}
                                        alt={sk.name}
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <div className="w-full h-full bg-slate-800 text-[9px] font-bold text-white grid place-items-center">
                                        {posLbl}
                                      </div>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Horizontal Wrapping Build View per Section (1~3R or 1~2T) */}
              {pveSections.map((secLbl, secNo) => {
                const steps = sharedTimeline
                  .map((st, globalIdx) => ({ st, globalIdx }))
                  .filter((x) => (x.st.teamIndex || 0) === secNo);
                if (steps.length === 0) return null;
                return (
                  <div
                    key={`sec-${secNo}`}
                    className="rounded-2xl bg-[#181c28] border border-slate-700 p-4 space-y-2.5"
                  >
                    <div className="text-center text-sm font-black text-amber-300 tracking-wide">
                      [{secLbl}]
                    </div>
                    <div className="flex flex-wrap items-center gap-y-3 gap-x-1.5">
                      {steps.map(({ st, globalIdx }, localIdx) => (
                        <React.Fragment key={`${st.skillId}-${globalIdx}`}>
                          <div className="relative group flex items-center gap-2 bg-[#252a3b] border border-slate-600/80 rounded-xl px-2.5 py-1.5 shadow">
                            {st.iconPath && (
                              <img
                                src={st.iconPath}
                                alt={st.skillName}
                                className="w-12 h-12 rounded-lg object-cover border border-amber-300/60 shrink-0"
                              />
                            )}
                            <div className="leading-tight pr-3">
                              <div className="text-xs font-black text-white whitespace-nowrap">
                                {st.skillName}
                              </div>
                              <div className="text-[11px] font-extrabold text-amber-300 mt-0.5">
                                [{st.turn ?? 0}턴]
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateTeam(0, (t) => ({
                                  ...t,
                                  timelineSkills: recomputePvETimeline(
                                    t.timelineSkills.filter((_, i) => i !== globalIdx),
                                    pveStartTurn,
                                    pveSectionOffsets,
                                    pveSections.length
                                  ),
                                }))
                              }
                              className="absolute top-1 right-1 text-slate-400 hover:text-red-400"
                              title="삭제"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {localIdx < steps.length - 1 && (
                            <span className="text-slate-400 font-black text-sm px-0.5">-</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Compact Guide Notes */}
          <div className="panel-card p-4 space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-700">
              공략 요약 · 대체 영웅 · 운영 메모
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="예: 1팀 4턴 후 2팀 이어받기 / 속공 컷 / 카운터 승률 메모"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* Hero Info Modal (In-Game Stats + 5 Skills + 2x4 Equipped Gear/Ring/Exclusive View) */}
      {infoTarget && infoTarget.team.slots[infoTarget.slotIdx] && (() => {
        const targetSlot = infoTarget.team.slots[infoTarget.slotIdx];
        const targetHero = heroMap.get(targetSlot.heroId);
        if (!targetHero) return null;
        return (
          <HeroInfoModal
            slot={targetSlot}
            slotIndex={infoTarget.slotIdx}
            team={infoTarget.team}
            hero={targetHero}
            gearSets={gearSets}
            accessories={accessories}
            pets={pets}
            onClose={() => setInfoTarget(null)}
          />
        );
      })()}

      {/* In-Game Formation Picker Modal */}
      {formationModalTeamIdx !== null && teams[formationModalTeamIdx] && (
        <FormationModal
          currentFormation={teams[formationModalTeamIdx].formation}
          teamSize={subSpec.teamSize}
          onSelect={(label) => changeTeamFormation(formationModalTeamIdx, label)}
          onClose={() => setFormationModalTeamIdx(null)}
        />
      )}

      {/* In-Game Skill Pre-Reservation Modal */}
      {skillModalTeamIdx !== null && teams[skillModalTeamIdx] && (
        <SkillReserveModal
          team={teams[skillModalTeamIdx]}
          heroes={heroes}
          onChangeReserved={(next) =>
            updateTeam(skillModalTeamIdx, (t) => ({ ...t, reservedSkills: next }))
          }
          onClose={() => setSkillModalTeamIdx(null)}
        />
      )}

      {/* In-Game Hero Filter Modal */}
      {showFilterModal && (
        <HeroFilterModal
          filter={rosterFilter}
          onChange={setRosterFilter}
          onClose={() => setShowFilterModal(false)}
        />
      )}

      {/* Pet Detail Settings Modal (0~3 Skill Enh + 4 Potential Slots) */}
      {petModalTeamIdx !== null && teams[petModalTeamIdx] && (() => {
        const t = teams[petModalTeamIdx];
        const matched = pets.find((p) => p.name === t.petName);
        if (!matched) return null;
        return (
          <PetDetailModal
            pet={matched}
            skillLevel={t.petSkillLevel}
            potentials={
              t.petPotentials || [
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
                { statKey: "", value: 0 },
              ]
            }
            onChangeSkillLevel={(lv) =>
              updateTeam(petModalTeamIdx, (cur) => ({ ...cur, petSkillLevel: lv }))
            }
            onChangePotentials={(nextPot) =>
              updateTeam(petModalTeamIdx, (cur) => ({ ...cur, petPotentials: nextPot }))
            }
            onClose={() => setPetModalTeamIdx(null)}
          />
        );
      })()}
    </div>
  );
}
