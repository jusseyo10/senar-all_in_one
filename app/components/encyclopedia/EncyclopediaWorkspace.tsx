"use client";

/**
 * 도감·스탯 DB
 * - 화면 모양: docs/ui-mapping/mockup-encyclopedia.html 목업(영웅 백과사전)을 그대로 옮김 (encyclopediaEngine.ts)
 * - 데이터: 실제 DB (/api/simulator/catalog, /api/effects, /api/heroes/micro-ops) 를 읽기만 함
 * - 스킬 카드 아래: 스킬 단위 Micro-Ops 편집기(SkillUnitPanel = SkillMicroOpsPanel + 호출 방식 속성·단계/macro 칸, Dev-스킬 ops 탭과 같음)
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SkillUnitPanel from "@/components/dev-skill-ops/SkillUnitPanel";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";
import { mountEncyclopedia } from "@/components/encyclopedia/encyclopediaEngine";
import { HeroMetaEditor, NamuImporter, SkillTextEditor } from "@/components/encyclopedia/EncyclopediaTools";
import "./encyclopedia.css";
import { petCropSrc } from "@/components/pets/petCrop";

type Row = Record<string, any>;

interface Portraits {
  hero: Record<string, string>;
  form: Record<string, string>;
  stat: Record<string, string>;
}

const SLOT_ORDER = ["basic", "skill1", "skill2", "skill3", "skill4", "passive", "passive_2", "awakening"];
const FORM_ORDER = ["각성", "6성"];
const A = "/encyclopedia/assets/";
const ROLE_ICONS: Record<string, string> = {
  공격형: A + "role-attack.webp",
  만능형: A + "role-universal.webp",
  마법형: A + "role-magic.webp",
  지원형: A + "role-support.webp",
  방어형: A + "role-defense.webp",
};
const GEAR_SET_ORDER = ["선봉장", "추적자", "성기사", "수문장", "수호자", "암살자", "복수자", "주술사", "조율자"];

function parse<T>(raw: unknown, fallback: T): T {
  if (raw == null || raw === "") return fallback;
  if (typeof raw !== "string") return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** 영웅 1명(DB 행 + forms + skills)을 목업 데이터 모양으로 바꾼다 */
function buildHero(h: Row, known: Set<string>, portraits: Portraits, skillRows: Record<string, Row>) {
  const forms = [...((h.forms as Row[]) || [])]
    .sort((a, b) => {
      const ia = FORM_ORDER.indexOf(a.form), ib = FORM_ORDER.indexOf(b.form);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    })
    .map((f) => {
      const skills = ((h.skills as Row[]) || [])
        .filter((s) => s.form_id === f.id)
        .sort((a, b) => {
          const ia = SLOT_ORDER.indexOf(a.slot), ib = SLOT_ORDER.indexOf(b.slot);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || Number(a.sort_order) - Number(b.sort_order);
        })
        .map((s) => {
          skillRows[s.id] = s;
          const comps = parse<Row[]>(s.components_json, []);
          const kw: string[] = [];
          for (const c of comps) {
            for (const id of [...(c.applied_effect_ids || []), ...(c.condition_effect_ids || [])]) {
              if (known.has(id) && !kw.includes(id)) kw.push(id);
            }
          }
          return {
            id: s.id,
            slot: s.slot,
            kind: s.kind,
            name: s.name,
            cd: s.cooldown_seconds ?? null,
            cost: s.awakening_gauge_cost ?? null,
            icon: s.icon_path || "",
            raw: s.raw_excerpt || "",
            kw,
            cc: comps.map((c) => [c.section, c.section_level ?? null, c.target_selector_text || "", c.source_text || ""]),
            ops: parse<Row[]>(s.micro_ops_json, []),
          };
        });
      return {
        id: f.id,
        form: f.form,
        img: portraits.form[f.id] || f.image_path || h.image_path || "",
        base: parse<Row>(f.base_stats_json, {}),
        trans: parse<Row[]>(f.transcendence_json, []),
        pot: parse<Row>(f.potentials_json, { stage_rules: [], levels: [] }),
        skills,
      };
    });
  return {
    id: h.id,
    name: h.name,
    role: h.role,
    rar: h.rarity_label,
    rc: Number(h.rarity_code),
    fac: h.faction || "",
    atk: h.attack_type || "",
    wt: h.weapon_type,
    img: portraits.hero[h.id] || h.image_path || "",
    forms,
  };
}

function effectEntry(e: Row) {
  return {
    n: e.name,
    c: e.category,
    co: Number(e.category_order),
    eo: Number(e.effect_order),
    d: e.detail_template || "",
    a: parse<string[]>(e.aliases_json, []),
  };
}

/** DB 응답을 목업이 쓰던 데이터 모양(D)으로 바꾼다 */
function buildData(
  catalog: Row,
  effects: Row[],
  portraits: Portraits,
  gearPets: Row,
  gearPresetsByHero: Row = {}
) {
  const known = new Set(effects.map((e) => String(e.id)));
  const skillRows: Record<string, Row> = {};
  const heroRows: Record<string, Row> = {};

  const heroes = (catalog.heroes as Row[]).map((h) => {
    const { forms: _f, skills: _s, ...row } = h;
    heroRows[h.id] = row;
    return buildHero(h, known, portraits, skillRows);
  });

  const used = new Set<string>();
  heroes.forEach((h) => h.forms.forEach((f) => f.skills.forEach((s) => s.kw.forEach((k) => used.add(k)))));
  const E: Record<string, Row> = {};
  for (const e of effects) if (used.has(e.id)) E[e.id] = effectEntry(e);
  const glossary = effects.map((e) => [e.name, e.detail_template || "", parse<string[]>(e.aliases_json, []), e.category]);

  const gear = (catalog.gearSets as Row[]).map((g) => {
    const i = GEAR_SET_ORDER.indexOf(g.name);
    return { ...g, icon: `/icons/set-${i >= 0 ? i : 0}.png` };
  });
  const pets = (catalog.pets as Row[]).map((p) => ({ ...p, img: petCropSrc(p.image_path) }));

  const statIcons: Record<string, string> = {};
  for (const k of [
    "swords", "shield", "heart", "swordsPercent", "shieldPercent", "heartPercent", "speed", "crit", "critDamage",
    "target", "block", "stars", "resist", "reduce", "amplify", "shred", "resilience", "regen",
  ]) {
    statIcons[k] = portraits.stat[k] || `/icons/stat-${k}.png`;
  }

  return {
    D: {
      glossary,
      heroes,
      effects: E,
      gear,
      pets,
      accessories: (catalog.accessories as Row[]) || [],
      petPotentials: (gearPets?.petPotentials as Row[]) || [],
      gearPresetsByHero,
      statIcons,
      roleIcons: ROLE_ICONS,
      spk: A + "sparkle-legend.png",
      spk1: A + "sparkle-special.webp",
    },
    skillRows,
    heroRows,
    known,
    effectsById: Object.fromEntries(effects.map((e) => [String(e.id), e])) as Record<string, Row>,
    portraits,
  };
}

// 같은 이동 요청을 탭을 다시 열 때마다 반복하지 않도록
let lastFocusNonce = 0;

interface SkillsInfo {
  heroId: string;
  formId: string;
  formName?: string;
  tr: number;
  slots: Array<{ skillId: string; host: HTMLElement }>;
}

export default function EncyclopediaWorkspace({
  focus,
  onChanged,
}: {
  focus?: { heroId: string; formName?: string; skillId?: string; nonce: number } | null;
  /** 영웅 추가·수정 뒤 포털의 다른 화면(대시보드 숫자, 덱 편성 등)도 새로 읽게 함 */
  onChanged?: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ReturnType<typeof mountEncyclopedia> | null>(null);
  const [data, setData] = useState<ReturnType<typeof buildData> | null>(null);
  const [error, setError] = useState("");
  const [decodeEffects, setDecodeEffects] = useState<Array<{ name: string; category: string; aliases: string[] }>>([]);
  const [skillsInfo, setSkillsInfo] = useState<SkillsInfo | null>(null);
  const [hosts, setHosts] = useState<Record<string, HTMLElement>>({});
  const [overrides, setOverrides] = useState<Record<string, HeroSkillMicroOpsOverride>>({});
  const [heroRowsVer, setHeroRowsVer] = useState(0);
  const [toast, setToast] = useState("");
  const pendingFocus = useRef<{ heroId: string; formName?: string } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }, []);

  // 1) DB 데이터 읽기 (영웅 추가 뒤에도 다시 부름)
  const load = useCallback(async () => {
    try {
      const [cat, eff, por, mo, gp, gpre] = (await Promise.all([
        fetch("/api/simulator/catalog").then((r) => r.json()),
        fetch("/api/effects").then((r) => r.json()),
        fetch("/encyclopedia/portraits.json")
          .then((r) => (r.ok ? r.json() : { hero: {}, form: {}, stat: {} }))
          .catch(() => ({ hero: {}, form: {}, stat: {} })),
        fetch("/api/heroes/micro-ops")
          .then((r) => r.json())
          .catch(() => ({})),
        fetch("/api/gear-pets")
          .then((r) => r.json())
          .catch(() => ({})),
        fetch("/api/heroes/gear-presets")
          .then((r) => r.json())
          .catch(() => ({})),
      ])) as Row[];
      if (!cat?.heroes) throw new Error("영웅 데이터를 읽지 못했습니다.");
      setData(buildData(cat, (eff?.effects as Row[]) || [], por as Portraits, gp, gpre?.presetsByHero || {}));
      setDecodeEffects(
        ((cat.effects as Row[]) || []).map((e) => {
          let aliases: string[] = [];
          try {
            aliases = Array.isArray(e.aliases_json) ? e.aliases_json : JSON.parse(e.aliases_json || "[]");
          } catch {
            aliases = [];
          }
          return { name: String(e.name), category: String(e.category || ""), aliases };
        })
      );
      if (mo?.overrides) setOverrides(mo.overrides);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 2) 목업 화면 엔진 붙이기
  useEffect(() => {
    if (!data || !rootRef.current) return;
    const engine = mountEncyclopedia(rootRef.current, data.D, {
      onSkills: (info) => setSkillsInfo({ ...info, slots: [...info.slots] }),
      onHosts: (h) => setHosts((prev) => ({ ...prev, ...h })),
    });
    engineRef.current = engine;
    if (pendingFocus.current) {
      engine.focus(pendingFocus.current.heroId, pendingFocus.current.formName, undefined);
      pendingFocus.current = null;
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
      setHosts({});
    };
  }, [data]);

  // 3) 다른 화면(효과 사전 등)에서 영웅으로 이동
  useEffect(() => {
    if (focus?.heroId && engineRef.current && focus.nonce !== lastFocusNonce) {
      lastFocusNonce = focus.nonce;
      engineRef.current.focus(focus.heroId, focus.formName, focus.skillId);
    }
  }, [focus, data]);

  // '검토 필요(DIRTY)' 영웅: 예전 영웅 DB 탭과 같은 기준 + DB 에 dirty 로 저장된 스킬
  const dirtyHeroIds = React.useMemo(() => {
    const ids = new Set<string>();
    for (const ov of Object.values(overrides)) if (ov.dirty && ov.heroId) ids.add(ov.heroId);
    if (data) for (const s of Object.values(data.skillRows)) if (Number(s.micro_ops_dirty) === 1 && !overrides[s.id]) ids.add(s.hero_id);
    return [...ids];
  }, [overrides, data]);

  useEffect(() => {
    engineRef.current?.setDirty(dirtyHeroIds);
  }, [dirtyHeroIds]);

  /** 영웅 1명을 DB 에서 다시 읽어 화면에 반영 (스킬 원문 편집 뒤) */
  const refreshHero = useCallback(
    async (heroId: string) => {
      if (!data) return;
      const res = await fetch(`/api/heroes/${heroId}`);
      if (!res.ok) return;
      const d = (await res.json()) as Row;
      const built = buildHero({ ...d.hero, forms: d.forms, skills: d.skills }, data.known, data.portraits, data.skillRows);
      // 새로 쓰인 효과가 있으면 키워드 목록에도 추가
      built.forms.forEach((f) =>
        f.skills.forEach((sk) =>
          sk.kw.forEach((k) => {
            if (!data.D.effects[k] && data.effectsById[k]) data.D.effects[k] = effectEntry(data.effectsById[k]);
          })
        )
      );
      data.heroRows[heroId] = { ...data.heroRows[heroId], ...d.hero };
      engineRef.current?.replaceHero(built);
      setHeroRowsVer((v) => v + 1);
      onChanged?.();
    },
    [data, onChanged]
  );

  const heroId = skillsInfo?.heroId || "";
  const hero = data && heroId ? data.D.heroes.find((h) => h.id === heroId) : null;
  const heroRow = data && heroId ? data.heroRows[heroId] : null;
  const effectNames = data ? (data.D.glossary.map((g) => String(g[0])) as string[]) : [];
  const heroList = React.useMemo(
    () =>
      data
        ? Object.values(data.heroRows).map((h) => ({
            id: String(h.id),
            name: String(h.name),
            faction: String(h.faction || ""),
            rarity_label: String(h.rarity_label || ""),
          }))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, heroRowsVer]
  );

  return (
    <div className="-mx-7 -mt-6 -mb-12">
      {!data && (
        <div className="p-10 text-sm text-slate-500">
          {error ? `불러오기 실패: ${error}` : "도감 데이터를 불러오는 중..."}
        </div>
      )}
      <div ref={rootRef} className="enc-root" style={data ? undefined : { display: "none" }} />

      {/* 왼쪽 위: 나무위키에서 영웅 추가 · 갱신 */}
      {data &&
        hosts.tools &&
        createPortal(
          <NamuImporter
            heroes={heroList}
            onToast={showToast}
            onImported={(id, formName) => {
              pendingFocus.current = { heroId: id, formName };
              load();
              onChanged?.();
            }}
          />,
          hosts.tools
        )}

      {/* 프로필 아래: 영웅 정보(진영 · 검수 상태 · 메모) */}
      {data &&
        hosts.prof &&
        heroRow &&
        createPortal(
          <HeroMetaEditor
            hero={heroRow}
            onToast={showToast}
            onSaved={() => {
              refreshHero(String(heroRow.id));
            }}
          />,
          hosts.prof
        )}

      {/* 스킬 카드 아래: 스킬 원문 편집 + Micro-Ops 검증 · 편집 */}
      {data &&
        hero &&
        skillsInfo &&
        skillsInfo.slots.map(({ skillId, host }) => {
          const sk = data.skillRows[skillId];
          if (!sk) return null;
          return createPortal(
            <div className="space-y-1.5">
              <SkillTextEditor heroId={hero.id} skill={sk} onToast={showToast} onSaved={() => refreshHero(hero.id)} />
              <SkillUnitPanel
                key={skillId}
                formName={skillsInfo.formName || ""}
                siblings={skillsInfo.slots.map((x) => data.skillRows[x.skillId]).filter(Boolean) as never}
                heroId={hero.id}
                heroName={hero.name}
                attackType={hero.atk}
                formId={skillsInfo.formId}
                transcendence={skillsInfo.tr}
                skill={sk as any}
                override={overrides[skillId]}
                effectNames={effectNames}
                catalogEffects={decodeEffects}
                defaultOpen={false}
                onSaved={(ov) => setOverrides(ov)}
                onToast={showToast}
              />
            </div>,
            host,
            skillId
          );
        })}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-4 py-2 rounded-xl bg-[#17263d] text-white text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
