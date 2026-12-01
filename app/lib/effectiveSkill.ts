import type { SkillCompItem } from "@/components/decks/SkillCardDisplay";

export interface ResolvedSkillEffect {
  name: string;
  sourceSection: "base" | "upgrade" | "transcendence";
  requiredTranscendence: number;
  valuePercent?: number;
  durationTurns?: number;
  probabilityPercent?: number;
  hitCount?: number;
}

export interface EffectiveSkillState {
  activeComponents: SkillCompItem[];
  lockedComponents: SkillCompItem[];
  mergedDamageTraits: string[];
  ignoreDefensePercent: number | null;
  hasPierce: boolean;
  resolvedEffects: ResolvedSkillEffect[];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Simulator-ready effective skill resolver:
 * - Always applies base + upgrade ('스킬 강화 효과') components
 * - Applies transcendence components only when transcendence >= section_level
 * - Propagates upgrade/transcendence combat traits (e.g. '방어 무시 65%', '관통')
 *   into the skill's effective damage traits so the simulator never misses them.
 */
export function resolveEffectiveSkill(
  components: SkillCompItem[],
  transcendence: number,
  canonicalEffectNames: string[]
): EffectiveSkillState {
  const activeComponents: SkillCompItem[] = [];
  const lockedComponents: SkillCompItem[] = [];

  for (const c of components) {
    if (c.section === "transcendence" && (c.section_level || 0) > transcendence) {
      lockedComponents.push(c);
    } else {
      activeComponents.push(c);
    }
  }

  let ignoreDefensePercent: number | null = null;
  let hasPierce = false;
  const traitSet = new Set<string>();

  for (const c of activeComponents) {
    const txt = c.source_text || "";
    if (txt.includes("관통")) {
      hasPierce = true;
      traitSet.add("관통");
    }
    const igM = txt.match(/방어 무시\s*(\d+(?:\.\d+)?)%/);
    if (igM) {
      const val = Number(igM[1]);
      ignoreDefensePercent = Math.max(ignoreDefensePercent ?? 0, val);
      traitSet.add(`방어 무시 ${val}%`);
    } else if (txt.includes("방어 무시")) {
      traitSet.add("방어 무시");
    }
    if (c.damage_spec?.traits) {
      c.damage_spec.traits.forEach((t) => traitSet.add(t));
    }
  }

  // Extract boundary-safe effect instances from active components
  const sortedNames = [...canonicalEffectNames].sort((a, b) => b.length - a.length);
  const resolvedEffects: ResolvedSkillEffect[] = [];

  for (const c of activeComponents) {
    const txt = c.source_text || "";
    const matchedSpans: Array<[number, number]> = [];
    for (const ename of sortedNames) {
      const re = new RegExp(`(?<![가-힣])${escapeRegExp(ename)}`, "g");
      let m: RegExpExecArray | null;
      while ((m = re.exec(txt)) !== null) {
        const start = m.index;
        const end = start + ename.length;
        // Skip if inside an already-matched longer effect name (e.g. '버프 해제' inside '디버프 해제')
        if (matchedSpans.some(([s, e]) => start >= s && end <= e)) continue;
        matchedSpans.push([start, end]);

        const tail = txt.slice(end, end + 42);
        const pctM = tail.match(/(\d+(?:\.\d+)?)\s*%/);
        const probM = tail.match(/\[(\d+(?:\.\d+)?)%\s*확률\]/);
        const turnM = tail.match(/\[(\d+)\s*턴\s*지속\]|(\d+)턴/);
        const hitM = tail.match(/\[피격\s*(\d+)회\]/);

        resolvedEffects.push({
          name: ename,
          sourceSection: (c.section as "base" | "upgrade" | "transcendence") || "base",
          requiredTranscendence: c.section === "transcendence" ? c.section_level || 2 : 0,
          valuePercent: pctM && (!probM || pctM[1] !== probM[1]) ? Number(pctM[1]) : undefined,
          probabilityPercent: probM ? Number(probM[1]) : undefined,
          durationTurns: turnM ? Number(turnM[1] || turnM[2]) : undefined,
          hitCount: hitM ? Number(hitM[1]) : undefined,
        });
      }
    }
  }

  return {
    activeComponents,
    lockedComponents,
    mergedDamageTraits: Array.from(traitSet),
    ignoreDefensePercent,
    hasPierce,
    resolvedEffects,
  };
}
