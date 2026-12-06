/**
 * Dev-스킬 ops·Dev-engine architecture 탭이 같이 쓰는 영웅·스킬 데이터 불러오기 (화면 없음)
 * 예전에는 DevSkillOpsWorkspace.tsx 안에 있었음
 */
import type React from "react";
import { registerEffectDictionary } from "@/lib/simulator/effectSubOps";
import { TRIGGER_TYPE_OPTIONS } from "@/lib/simulator/microOpsV2";
import { decodeSkillToMicroOps } from "@/lib/simulator/compiler";
import type { HeroSkillMicroOpsOverride } from "@/lib/simulator/simTypes";
import { compareHeroes } from "@/components/encyclopedia/heroReleaseDates";
import { HAND_MADE_OPS } from "./handMadeOps";
import { analyzeSkill, textFromComponents, type Finding, type OpLike, type Severity, type SkillAnalysis } from "./opsGapAnalyzer";

type Row = Record<string, any>;

const SLOT_ORDER = ["basic", "skill1", "skill2", "skill3", "skill4", "passive", "passive_2", "awakening"];
export const SLOT_LABEL: Record<string, string> = {
  basic: "기본 공격",
  skill1: "스킬 1",
  skill2: "스킬 2",
  skill3: "스킬 3",
  skill4: "스킬 4",
  passive: "패시브",
  passive_2: "패시브 2",
  awakening: "각성기",
  other: "변신 스킬",
};
const FORM_ORDER = ["각성", "6성"];
export const RARS = ["구세나", "전설 스페셜", "전설", "희귀"];
export const SEVS: Severity[] = ["gap", "partial", "wrong", "missing"];

export const TRIGGER_LABEL: Record<string, string> = Object.fromEntries(TRIGGER_TYPE_OPTIONS.map((t) => [t.value, t.label]));

function parse<T>(raw: unknown, fallback: T): T {
  if (raw == null || raw === "") return fallback;
  if (typeof raw !== "string") return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface SkillView {
  row: Row;
  ops: OpLike[];
  opsSource: "db" | "handmade" | "handmade_db" | "auto";
  text: string;
  textFromComponents: boolean;
  ana: SkillAnalysis;
}
export interface FormView {
  id: string;
  form: string;
  img: string;
  skills: SkillView[];
}
export interface HeroView {
  id: string;
  name: string;
  rar: string;
  role: string;
  atk: string;
  fac: string;
  img: string;
  forms: FormView[];
  counts: Record<Severity, number>;
  gapIds: Set<string>;
  handMade: number;
}

function buildHeroes(catalog: Row, overrides: Record<string, HeroSkillMicroOpsOverride>, portraits: Row): HeroView[] {
  const list: HeroView[] = (catalog.heroes as Row[]).map((h) => {
    const counts: Record<Severity, number> = { gap: 0, partial: 0, wrong: 0, missing: 0 };
    const gapIds = new Set<string>();
    let handMade = 0;
    const forms: FormView[] = [...((h.forms as Row[]) || [])]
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
            // op: DB 저장값(/api/heroes/micro-ops 또는 catalog) → 없으면 Claude 가 직접 나눈 값 → 그래도 없으면 자동 분해
            let ops: OpLike[] = [];
            let opsSource: SkillView["opsSource"] = "db";
            const ov = overrides[s.id];
            if (ov?.ops?.length) {
              ops = ov.ops as OpLike[];
              if (ops.some((o: any) => o.handMade)) {
                opsSource = "handmade_db";
                handMade++;
              }
            } else {
              ops = parse<OpLike[]>(s.micro_ops_json, []);
              if (ops.some((o: any) => o.handMade)) {
                opsSource = "handmade_db";
                handMade++;
              }
              if (!ops.length && HAND_MADE_OPS[s.id]) {
                ops = HAND_MADE_OPS[s.id];
                opsSource = "handmade";
                handMade++;
              } else if (!ops.length) {
                opsSource = "auto";
                try {
                  ops = decodeSkillToMicroOps({
                    heroId: h.id,
                    heroName: h.name,
                    attackType: String(h.attack_type || "").includes("마법") ? "magic" : "physical",
                    skill: s as any,
                    transcendence: 12,
                  }) as OpLike[];
                } catch {
                  ops = [];
                }
              }
            }
            const rawText = String(s.raw_excerpt || "").trim();
            const text = rawText || textFromComponents(s.name, s.components_json);
            const ana = analyzeSkill(text, ops);
            for (const k of SEVS) counts[k] += ana.counts[k];
            ana.gapIds.forEach((g) => gapIds.add(g));
            return { row: s, ops, opsSource, ana, text, textFromComponents: !rawText && !!text };
          });
        return { id: f.id, form: f.form, img: portraits?.form?.[f.id] || f.image_path || h.image_path || "", skills };
      });
    return {
      id: String(h.id),
      name: String(h.name),
      rar: String(h.rarity_label || ""),
      role: String(h.role || ""),
      atk: String(h.attack_type || ""),
      fac: String(h.faction || ""),
      img: portraits?.hero?.[h.id] || h.image_path || "",
      forms,
      counts,
      gapIds,
      handMade,
    };
  });
  return list.sort(compareHeroes as any);
}

/** Claude 가 직접 나눈 op (DB 에 저장된 것 포함) */
export const isHM = (s: { opsSource: string }) => s.opsSource === "handmade" || s.opsSource === "handmade_db";

/** loadHeroViews 가 마지막으로 읽은 효과 사전 (새 분해기 입력용) */
// 모듈이 다시 불려도(화면 갱신) 비지 않도록 globalThis 에 둔다. 비어 있으면 새 분해기가 모든 효과를 '효과 사전에서 못 찾음' 으로 본다
type CatalogEffect = { name: string; category: string; aliases: string[] };
const effStore = globalThis as unknown as { __chueokCatalogEffects?: CatalogEffect[] };
let lastCatalogEffects: CatalogEffect[] = effStore.__chueokCatalogEffects ?? [];
export const getCatalogEffects = () => lastCatalogEffects;

/** 다른 Dev 탭(engine architecture)도 같은 데이터를 쓰도록 분리한 불러오기 */
export async function loadHeroViews(): Promise<HeroView[]> {
  const [cat, mo, por] = (await Promise.all([
    fetch("/api/simulator/catalog").then((r) => r.json()),
    fetch("/api/heroes/micro-ops")
      .then((r) => r.json())
      .catch(() => ({})),
    fetch("/encyclopedia/portraits.json")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({})),
  ])) as Row[];
  if (!cat?.heroes) throw new Error("영웅 데이터를 읽지 못했습니다.");
  lastCatalogEffects = ((cat.effects as Row[]) || []).map((e) => ({ name: String(e.name), category: String(e.category || ""), aliases: parse<string[]>(e.aliases_json, []) }));
  effStore.__chueokCatalogEffects = lastCatalogEffects;
  // 효과 사전 sub-op (14절 수치 칸·엔진 컴파일 보기가 사전 값을 씀)
  registerEffectDictionary(cat.effects as Array<{ name: string; detail_template?: string; sub_ops_json?: string }>);
  // 14절 엔진 컴파일 보기용 (engineCompiled.ts 가 읽음)
  (globalThis as unknown as { __chueokCatalogRaw?: Row }).__chueokCatalogRaw = cat;
  lastLoad = { cat, por, overrides: (mo?.overrides as Record<string, HeroSkillMicroOpsOverride>) || {} };
  return buildHeroes(cat, lastLoad.overrides, por);
}
let lastLoad: { cat: Row; por: Row; overrides: Record<string, HeroSkillMicroOpsOverride> } | null = null;
/** 편집기 저장 뒤: 새 override 로 분석만 다시 (API 다시 안 부름) */
export function rebuildHeroViews(overrides: Record<string, HeroSkillMicroOpsOverride>): HeroView[] | null {
  if (!lastLoad) return null;
  lastLoad.overrides = overrides;
  return buildHeroes(lastLoad.cat, overrides, lastLoad.por);
}
export const getLastOverrides = () => lastLoad?.overrides ?? {};
export const getLastCatalog = () => lastLoad?.cat ?? null;

/** 오른쪽 셋째 칸을 바꿔 끼우기 위한 설정 (engine architecture 탭: 문제점 대신 '새 엔진 표현') */
export interface ThirdCol {
  title: string;
  /** line: 원문 줄 (머리줄이면 isHeader, 못 맞춘 op 칸이면 undefined) */
  render: (fs: Finding[], line: SkillAnalysis["lines"][number] | undefined, s: SkillView) => React.ReactNode;
  badge?: (s: SkillView) => React.ReactNode;
}
