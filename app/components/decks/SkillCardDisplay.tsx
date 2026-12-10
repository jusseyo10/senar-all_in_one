"use client";

import React, { useMemo, useState } from "react";
import { Clock, Edit3, Sparkles, Zap } from "lucide-react";

export interface TriggerConditionItem {
  type: string;
  label: string;
}

export interface DamageSpecTerm {
  stat: string;
  label: string;
  percent?: number;
  flat?: number;
  cap_attack_percent?: number;
}

export interface DamageSpec {
  terms: DamageSpecTerm[];
  hits: number;
  traits: string[];
  scaling_modifiers: Array<{ type: string; max_bonus_percent?: number; label: string }>;
  is_additional: boolean;
}

export interface SkillCompItem {
  section?: string;
  section_level?: number | null;
  target_selector_text?: string;
  source_text?: string;
  execution_mode?:
    | "unconditional_damage"
    | "conditional_damage"
    | "conditional_modifier"
    | "conditional_effect"
    | "unconditional_effect";
  trigger_conditions?: TriggerConditionItem[];
  damage_spec?: DamageSpec;
}

export interface GlossaryDictItem {
  name: string;
  detail_template: string;
  aliases_json?: string;
}

export interface SkillCardProps {
  skill: {
    id: string;
    slot: string;
    kind: string;
    name: string;
    cooldown_seconds: number | null;
    awakening_gauge_cost: number | null;
    icon_path: string | null;
    raw_excerpt: string;
    review_status: string;
  };
  components: SkillCompItem[];
  effectGlossary: GlossaryDictItem[];
  transcendence: number;
  isEditing: boolean;
  onToggleEdit: () => void;
  hideEditButton?: boolean;
  editorSlot?: React.ReactNode;
}

interface ParsedGlossaryEntry {
  name: string;
  key: string;
  lines: string[];
}

function normalizeEffectKey(name: string): string {
  return (name || "")
    .replace(/\s*\(중첩\)\s*$/, "")
    .replace(/[\[\]\s]/g, "")
    .trim();
}

function extractGlossaryFromExcerpt(rawExcerpt: string): ParsedGlossaryEntry[] {
  if (!rawExcerpt) return [];
  const idx = rawExcerpt.indexOf("부가효과 상세내용");
  if (idx < 0) return [];
  const tail = rawExcerpt.slice(idx + "부가효과 상세내용".length);
  const entries: ParsedGlossaryEntry[] = [];
  let cur: ParsedGlossaryEntry | null = null;

  for (const rawLine of tail.split(/\r?\n/)) {
    const ln = rawLine.replace("[ 펼치기 · 접기 ]", "").trim();
    if (!ln) continue;
    if (ln.startsWith("-")) {
      if (cur) entries.push(cur);
      const title = ln.replace(/^-+\s*/, "").trim();
      const key = normalizeEffectKey(title);
      cur = { name: title, key, lines: [] };
    } else if (cur) {
      cur.lines.push(ln);
    }
  }
  if (cur) entries.push(cur);
  return entries.filter((e) => e.name && e.lines.length > 0);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedText(
  text: string,
  effectKeys: string[],
  onHoverEffect?: (key: string | null) => void,
  onSelectEffect?: (key: string) => void
): React.ReactNode {
  if (!text) return null;
  const numPattern =
    "(?<![\\w가-힣.])[-+]?\\d[\\d,]*(?:\\.\\d+)?\\s*(?:%|회|턴|중첩|명|개|초|단계|배)?";
  const sortedEffects = [...effectKeys].filter((k) => k.length >= 2).sort((a, b) => b.length - a.length);
  const effectAlt = sortedEffects.map((k) => escapeRegExp(k)).join("|");
  const fullRe = effectAlt
    ? new RegExp(`(\\[[^\\]]+\\]|${effectAlt})|(${numPattern})`, "g")
    : new RegExp(`(${numPattern})`, "g");

  const nodes: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = fullRe.exec(text)) !== null) {
    if (m.index > last) {
      nodes.push(<React.Fragment key={`t-${idx++}`}>{text.slice(last, m.index)}</React.Fragment>);
    }
    const token = m[0];
    const isEffectGroup = effectAlt ? Boolean(m[1]) : false;

    if (isEffectGroup) {
      // Bracketed meta tags like [100% 확률], [2턴 지속], [상시], [피격 4회] should highlight numbers in orange, not as effect name
      if (token.startsWith("[") && /(확률|지속|상시|피격|최대|쿨타임)/.test(token)) {
        nodes.push(
          <span key={`b-${idx++}`} className="text-slate-700">
            {renderHighlightedText(token, [], undefined, undefined)}
          </span>
        );
      } else {
        const cleanKey = token.replace(/^\[|\]$/g, "").trim();
        nodes.push(
          <span
            key={`e-${idx++}`}
            onMouseEnter={() => onHoverEffect?.(cleanKey)}
            onMouseLeave={() => onHoverEffect?.(null)}
            onClick={() => onSelectEffect?.(cleanKey)}
            className="font-bold text-[#5856d6] hover:underline cursor-pointer"
          >
            {token}
          </span>
        );
      }
    } else {
      nodes.push(
        <span key={`n-${idx++}`} className="font-bold text-[#d97706]">
          {token}
        </span>
      );
    }
    last = m.index + token.length;
  }

  if (last < text.length) {
    nodes.push(<React.Fragment key={`end-${idx++}`}>{text.slice(last)}</React.Fragment>);
  }
  return nodes;
}

function extractEffectValueFromText(text: string, effectName: string): {
  percent?: string;
  turns?: string;
  seconds?: string;
  hits?: string;
  stacks?: string;
} | null {
  const esc = escapeRegExp(effectName);
  // Look for effect name NOT preceded by '디' when effectName is '버프 해제'
  const re = new RegExp(`(?<![가-힣])${esc}([^\\n,;]{0,40})`, "g");
  const m = re.exec(text);
  if (!m) return null;
  const after = m[1] || "";
  const pctM = after.match(/(\d+(?:\.\d+)?)\s*%/);
  const turnM = after.match(/(\d+)\s*턴/);
  const secM = after.match(/(\d+)\s*초/);
  const hitM = after.match(/(\d+)\s*회/);
  const stackM = after.match(/(\d+)\s*중첩/);
  return {
    percent: pctM?.[1],
    turns: turnM?.[1],
    seconds: secM?.[1],
    hits: hitM?.[1],
    stacks: stackM?.[1],
  };
}

function resolveDetailTemplate(
  template: string,
  activeTexts: string[],
  effectName: string
): string | null {
  if (!template.includes("{{")) return template;
  // Search active texts (upgrade/transcendence first so upgraded values win!)
  let vals: ReturnType<typeof extractEffectValueFromText> = null;
  for (let i = activeTexts.length - 1; i >= 0; i--) {
    const found = extractEffectValueFromText(activeTexts[i], effectName);
    if (found && (found.percent || found.turns || found.seconds || found.hits || found.stacks)) {
      vals = found;
      break;
    }
  }
  if (!vals) return null;

  let resolved = template;
  if (vals.percent) resolved = resolved.replace(/\{\{percentage_1\}\}/g, vals.percent);
  if (vals.turns) resolved = resolved.replace(/\{\{duration_turns_1\}\}/g, vals.turns);
  if (vals.seconds) resolved = resolved.replace(/\{\{seconds_1\}\}/g, vals.seconds);
  if (vals.hits) resolved = resolved.replace(/\{\{hit_count_1\}\}/g, vals.hits);
  if (vals.stacks) resolved = resolved.replace(/\{\{stack_count_1\}\}/g, vals.stacks);

  // If any unresolved placeholder still remains, don't leak raw {{ }}
  if (resolved.includes("{{")) return null;
  return resolved;
}

export default function SkillCardDisplay({
  skill,
  components,
  effectGlossary,
  transcendence,
  isEditing,
  onToggleEdit,
  hideEditButton = false,
  editorSlot,
}: SkillCardProps) {
  const [activeEffectKey, setActiveEffectKey] = useState<string | null>(null);

  // 1. Group base components by consecutive target selector (like in-game tooltip)
  const baseGroups = useMemo(() => {
    const groups: Array<{ target: string; isEnemy: boolean; items: SkillCompItem[] }> = [];
    for (const c of components) {
      if (c.section && c.section !== "base") continue;
      const target = c.target_selector_text || "대상";
      const isEnemy = target.includes("적");
      const prev = groups[groups.length - 1];
      if (prev && prev.target === target) {
        prev.items.push(c);
      } else {
        groups.push({ target, isEnemy, items: [c] });
      }
    }
    return groups;
  }, [components]);

  const upgradeItems = useMemo(
    () => components.filter((c) => c.section === "upgrade"),
    [components]
  );

  const transcendenceGroups = useMemo(() => {
    const map = new Map<number, SkillCompItem[]>();
    for (const c of components) {
      if (c.section !== "transcendence") continue;
      const lv = c.section_level || 2;
      const arr = map.get(lv) || [];
      arr.push(c);
      map.set(lv, arr);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [components]);

  // 2. Build active-only glossary cards:
  //    - Base + Upgrade (always active) + Unlocked Transcendence (lv <= transcendence)
  //    - Excludes effects that ONLY appear inside locked transcendence blocks!
  //    - Substitutes concrete skill values (e.g. 방어 무시 65%) into canonical {{ }} templates!
  const glossaryCards = useMemo(() => {
    const activeComps = components.filter(
      (c) =>
        c.section !== "transcendence" || (c.section_level || 0) <= transcendence
    );
    const lockedComps = components.filter(
      (c) =>
        c.section === "transcendence" && (c.section_level || 0) > transcendence
    );

    const activeTexts = activeComps.map((c) => c.source_text || "");
    const activeJoined = activeTexts.join("\n");
    const lockedJoined = lockedComps.map((c) => c.source_text || "").join("\n");

    const fromExcerpt = extractGlossaryFromExcerpt(skill.raw_excerpt).filter((entry) => {
      // If this glossary entry ONLY appears in a locked transcendence block and NOT in active text, hide it!
      const rawName = entry.name.replace(/\s*\(중첩\)\s*$/, "").replace(/^\[|\]$/g, "").trim();
      const inActive =
        activeJoined.includes(rawName) ||
        activeJoined.replace(/\s+/g, "").includes(entry.key);
      const inLocked =
        lockedJoined.includes(rawName) ||
        lockedJoined.replace(/\s+/g, "").includes(entry.key);
      if (!inActive && inLocked) return false;
      return true;
    });

    const seenKeys = new Set(fromExcerpt.map((g) => g.key));
    const supplemented: ParsedGlossaryEntry[] = [...fromExcerpt];
    // 부가효과 상세내용에 이미 있는 이름(예: '공성전 감쇄')은 지운 글로 사전을 찾음 → 그 안의 짧은 이름('감쇄')이 따로 잡히지 않게
    let activeForDict = activeJoined;
    for (const g of [...fromExcerpt].sort((a, b) => b.name.length - a.name.length)) {
      const nm = g.name.replace(/\s*\(중첩\)\s*$/, "").replace(/^\[|\]$/g, "").trim();
      if (nm.length >= 2) activeForDict = activeForDict.split(nm).join(" ");
    }

    // Sort longest name first so '디버프 해제' matches before '버프 해제'
    const sortedDict = [...effectGlossary].sort((a, b) => b.name.length - a.name.length);
    for (const item of sortedDict) {
      const tpl = (item.detail_template || "").trim();
      if (!tpl) continue;
      if (["회복", "고정 피해", "방어력 비례 피해", "최대 생명력 비례 피해"].includes(item.name)) {
        continue;
      }
      const normKey = normalizeEffectKey(item.name);
      let aliasKeys: string[] = [];
      if (item.aliases_json) {
        try {
          const parsed = JSON.parse(item.aliases_json);
          if (Array.isArray(parsed)) {
            aliasKeys = parsed.map((a) => normalizeEffectKey(String(a)));
          }
        } catch {
          aliasKeys = [];
        }
      }
      if (seenKeys.has(normKey) || aliasKeys.some((ak) => seenKeys.has(ak))) continue;

      // Boundary-safe match in active components (prevents '버프 해제' matching inside '디버프 해제')
      const matchRe = new RegExp(`(?<![가-힣])${escapeRegExp(item.name)}`);
      if (!matchRe.test(activeForDict)) continue;

      const resolved = resolveDetailTemplate(tpl, activeTexts, item.name);
      if (!resolved) continue;

      seenKeys.add(normKey);
      aliasKeys.forEach((ak) => seenKeys.add(ak));
      supplemented.push({
        name: item.name,
        key: normKey,
        lines: [resolved],
      });
    }
    return supplemented;
  }, [skill.raw_excerpt, components, effectGlossary, transcendence]);

  const highlightKeys = useMemo(() => {
    const set = new Set<string>();
    glossaryCards.forEach((g) => {
      set.add(g.key);
      set.add(g.name.replace(/\s*\(중첩\)\s*$/, "").trim());
    });
    effectGlossary.forEach((e) => set.add(e.name));
    return Array.from(set);
  }, [glossaryCards, effectGlossary]);

  return (
    <div className="panel-card p-4 space-y-3">
      {/* Two-Column Layout: Left = In-game Skill Card, Right = 부가효과 상세내용 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN: Skill Header + Target-Grouped Body + Upgrade/Transcendence */}
        <div className={`${glossaryCards.length > 0 ? "xl:col-span-7" : "xl:col-span-12"} space-y-3`}>
          {/* Skill Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {skill.icon_path ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={skill.icon_path}
                  alt={skill.name}
                  className="w-13 h-13 rounded-xl object-cover bg-slate-900 border border-slate-300 shadow-xs shrink-0"
                />
              ) : (
                <div className="w-13 h-13 rounded-xl bg-slate-800 text-white grid place-items-center text-xs font-bold shrink-0">
                  {skill.kind.slice(0, 2)}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-bold">
                    {skill.kind}
                  </span>
                  {skill.cooldown_seconds !== null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[11px] font-extrabold">
                      <Clock className="w-3 h-3 text-slate-500" /> {skill.cooldown_seconds}초
                    </span>
                  )}
                  {skill.awakening_gauge_cost !== null && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-[11px] font-extrabold">
                      <Zap className="w-3 h-3" /> 각성 게이지 {skill.awakening_gauge_cost}
                    </span>
                  )}
                </div>
                <h4 className="text-base font-extrabold text-slate-900 mt-0.5">{skill.name}</h4>
              </div>
            </div>

            {!hideEditButton && (
              <button
                onClick={onToggleEdit}
                className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 flex items-center gap-1 shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" /> {isEditing ? "닫기" : "편집"}
              </button>
            )}
          </div>

          {/* Target-Grouped Base Effects */}
          <div className="rounded-xl border border-slate-200 bg-[#f8f9fb] overflow-hidden divide-y divide-slate-200/80">
            {baseGroups.map((grp, gi) => (
              <div key={gi} className="p-3 space-y-1.5">
                <div
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-extrabold ${
                    grp.isEnemy
                      ? "bg-red-50 text-[#c92a2a] border border-red-200/80"
                      : "bg-blue-50 text-[#1971c2] border border-blue-200/80"
                  }`}
                >
                  {grp.target}
                </div>
                <ul className="space-y-1 pl-0.5">
                  {grp.items.map((item, ii) => {
                    const txt = item.source_text || "";
                    const isNote = txt.startsWith("*");
                    return (
                      <li
                        key={ii}
                        className={`text-[13px] leading-relaxed ${
                          isNote ? "text-xs text-slate-500 pl-2" : "text-slate-800"
                        }`}
                      >
                        {!isNote && <span className="text-slate-400 mr-1.5">-</span>}
                        {renderHighlightedText(
                          txt,
                          highlightKeys,
                          (k) => setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                          (k) => {
                            const nk = normalizeEffectKey(k);
                            setActiveEffectKey((prev) => (prev === nk ? null : nk));
                          }
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            {/* Skill Upgrade Section (always active) */}
            {upgradeItems.length > 0 && (
              <div className="bg-emerald-50/40">
                <div className="px-3 py-1.5 bg-emerald-100/70 text-emerald-900 text-xs font-extrabold">
                  스킬 강화 효과
                </div>
                <div className="p-3 space-y-1">
                  {upgradeItems.map((u, ui) => {
                    const showTargetPrefix =
                      baseGroups.length > 1 &&
                      u.target_selector_text &&
                      u.target_selector_text !== baseGroups[0]?.target;
                    return (
                      <div key={ui} className="text-[13px] text-slate-800 leading-relaxed">
                        <span className="text-emerald-600 mr-1.5">-</span>
                        {showTargetPrefix && (
                          <span className="text-xs font-bold text-slate-500 mr-1">
                            [{u.target_selector_text}]
                          </span>
                        )}
                        {renderHighlightedText(
                          u.source_text || "",
                          highlightKeys,
                          (k) => setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                          (k) => {
                            const nk = normalizeEffectKey(k);
                            setActiveEffectKey((prev) => (prev === nk ? null : nk));
                          }
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Transcendence Sections (active if transcendence >= lv, else grayed out) */}
            {transcendenceGroups.map(([lv, items]) => {
              const unlocked = transcendence >= lv;
              return (
                <div key={lv} className={unlocked ? "bg-purple-50/35" : "bg-slate-100/80 opacity-65"}>
                  <div
                    className={`px-3 py-1.5 text-xs font-extrabold flex items-center justify-between ${
                      unlocked ? "bg-[#6741d9] text-white" : "bg-slate-300 text-slate-600"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <Sparkles className={`w-3.5 h-3.5 ${unlocked ? "text-[#ffd43b]" : "text-slate-500"}`} />{" "}
                      {lv}초월 효과
                    </span>
                    {!unlocked && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                        미해금 ({lv}초월 필요)
                      </span>
                    )}
                  </div>
                  <div className="p-3 space-y-1">
                    {items.map((t, ti) => (
                      <div
                        key={ti}
                        className={`text-[13px] leading-relaxed ${
                          unlocked ? "text-slate-800" : "text-slate-500"
                        }`}
                      >
                        <span className={unlocked ? "text-purple-500 mr-1.5" : "text-slate-400 mr-1.5"}>-</span>
                        {unlocked
                          ? renderHighlightedText(
                              t.source_text || "",
                              highlightKeys,
                              (k) => setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                              (k) => {
                                const nk = normalizeEffectKey(k);
                                setActiveEffectKey((prev) => (prev === nk ? null : nk));
                              }
                            )
                          : t.source_text}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* RIGHT COLUMN: 부가효과 상세내용 Tooltip Cards (like in-game right tooltip) */}
        {glossaryCards.length > 0 && (
          <div className="xl:col-span-5 space-y-2">
            <div className="text-[11px] font-extrabold text-slate-500 tracking-wide px-0.5">
              부가효과 상세내용 ({glossaryCards.length})
            </div>
            <div className="space-y-2">
              {glossaryCards.map((g, gi) => {
                const isActive =
                  activeEffectKey !== null &&
                  (g.key === activeEffectKey ||
                    g.name.includes(activeEffectKey) ||
                    activeEffectKey.includes(g.key));
                return (
                  <div
                    key={`${g.key}-${gi}`}
                    onMouseEnter={() => setActiveEffectKey(g.key)}
                    onMouseLeave={() => setActiveEffectKey(null)}
                    className={`rounded-xl border p-3 transition ${
                      isActive
                        ? "bg-indigo-50/70 border-[#5856d6] shadow-sm"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="text-xs font-extrabold text-[#5856d6] pb-1.5 border-b border-slate-100">
                      {g.name}
                    </div>
                    <div className="pt-1.5 space-y-1 text-xs text-slate-700 leading-relaxed">
                      {g.lines.map((line, li) => (
                        <p key={li} className="m-0">
                          {renderHighlightedText(line, [])}
                        </p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Optional Inline Editor Slot */}
      {isEditing && editorSlot}
    </div>
  );
}
