"use client";

/**
 * 도감·스탯 DB
 * - 화면 모양: docs/ui-mapping/mockup-encyclopedia.html 목업(영웅 백과사전)을 그대로 옮김 (encyclopediaEngine.ts)
 * - 데이터: 실제 DB (/api/simulator/catalog, /api/effects, /api/heroes/micro-ops) 를 읽기만 함
 * - 스킬 카드 아래: 영웅 DB 화면의 SkillMicroOpsPanel(Micro-Ops v2 표시·편집·저장)을 그대로 붙임
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SkillMicroOpsPanel from "@/components/heroes/SkillMicroOpsPanel";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";
import { mountEncyclopedia } from "@/components/encyclopedia/encyclopediaEngine";
import "./encyclopedia.css";

type Row = Record<string, any>;

interface Portraits {
  hero: Record<string, string>;
  form: Record<string, string>;
  stat: Record<string, string>;
}

const SLOT_ORDER = ["passive", "passive_2", "basic", "skill1", "skill2", "skill3", "skill4", "awakening"];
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

/** DB 응답을 목업이 쓰던 데이터 모양(D)으로 바꾼다 */
function buildData(catalog: Row, effects: Row[], portraits: Portraits) {
  const known = new Set(effects.map((e) => String(e.id)));
  const used = new Set<string>();
  const skillRows: Record<string, Row> = {};

  const heroes = (catalog.heroes as Row[]).map((h) => {
    const forms = [...(h.forms as Row[])]
      .sort((a, b) => {
        const ia = FORM_ORDER.indexOf(a.form), ib = FORM_ORDER.indexOf(b.form);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      })
      .map((f) => {
        const skills = (h.skills as Row[])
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
            kw.forEach((k) => used.add(k));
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
  });

  const E: Record<string, Row> = {};
  for (const e of effects) {
    if (!used.has(e.id)) continue;
    E[e.id] = {
      n: e.name,
      c: e.category,
      co: Number(e.category_order),
      eo: Number(e.effect_order),
      d: e.detail_template || "",
      a: parse<string[]>(e.aliases_json, []),
    };
  }
  const glossary = effects.map((e) => [e.name, e.detail_template || "", parse<string[]>(e.aliases_json, []), e.category]);

  const gear = (catalog.gearSets as Row[]).map((g) => {
    const i = GEAR_SET_ORDER.indexOf(g.name);
    return { ...g, icon: `/icons/set-${i >= 0 ? i : 0}.png` };
  });
  const pets = (catalog.pets as Row[]).map((p) => ({ ...p, img: p.image_path || "" }));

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
      statIcons,
      roleIcons: ROLE_ICONS,
      spk: A + "sparkle-legend.png",
      spk1: A + "sparkle-special.webp",
    },
    skillRows,
  };
}

// 같은 이동 요청을 탭을 다시 열 때마다 반복하지 않도록
let lastFocusNonce = 0;

interface SkillsInfo {
  heroId: string;
  formId: string;
  tr: number;
  slots: Array<{ skillId: string; host: HTMLElement }>;
}

export default function EncyclopediaWorkspace({
  focus,
}: {
  focus?: { heroId: string; formName?: string; skillId?: string; nonce: number } | null;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ReturnType<typeof mountEncyclopedia> | null>(null);
  const [data, setData] = useState<ReturnType<typeof buildData> | null>(null);
  const [error, setError] = useState("");
  const [skillsInfo, setSkillsInfo] = useState<SkillsInfo | null>(null);
  const [overrides, setOverrides] = useState<Record<string, HeroSkillMicroOpsOverride>>({});
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }, []);

  // 1) DB 데이터 읽기
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [cat, eff, por, mo] = (await Promise.all([
          fetch("/api/simulator/catalog").then((r) => r.json()),
          fetch("/api/effects").then((r) => r.json()),
          fetch("/encyclopedia/portraits.json")
            .then((r) => (r.ok ? r.json() : { hero: {}, form: {}, stat: {} }))
            .catch(() => ({ hero: {}, form: {}, stat: {} })),
          fetch("/api/heroes/micro-ops")
            .then((r) => r.json())
            .catch(() => ({})),
        ])) as Row[];
        if (!alive) return;
        if (!cat?.heroes) throw new Error("영웅 데이터를 읽지 못했습니다.");
        setData(buildData(cat, (eff?.effects as Row[]) || [], por as Portraits));
        if (mo?.overrides) setOverrides(mo.overrides);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // 2) 목업 화면 엔진 붙이기
  useEffect(() => {
    if (!data || !rootRef.current) return;
    const engine = mountEncyclopedia(rootRef.current, data.D, {
      onSkills: (info) => setSkillsInfo({ ...info, slots: [...info.slots] }),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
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

  const hero = data && skillsInfo ? data.D.heroes.find((h) => h.id === skillsInfo.heroId) : null;
  const effectNames = data ? (data.D.glossary.map((g) => String(g[0])) as string[]) : [];

  return (
    <div className="-mx-7 -mt-6 -mb-12">
      {!data && (
        <div className="p-10 text-sm text-slate-500">
          {error ? `불러오기 실패: ${error}` : "도감 데이터를 불러오는 중..."}
        </div>
      )}
      <div ref={rootRef} className="enc-root" style={data ? undefined : { display: "none" }} />

      {data &&
        hero &&
        skillsInfo &&
        skillsInfo.slots.map(({ skillId, host }) => {
          const sk = data.skillRows[skillId];
          if (!sk) return null;
          return createPortal(
            <SkillMicroOpsPanel
              key={skillId}
              heroId={hero.id}
              heroName={hero.name}
              attackType={hero.atk}
              formId={skillsInfo.formId}
              transcendence={skillsInfo.tr}
              skill={sk as any}
              override={overrides[skillId]}
              effectNames={effectNames}
              defaultOpen={false}
              onSaved={(ov) => setOverrides(ov)}
              onToast={showToast}
            />,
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
