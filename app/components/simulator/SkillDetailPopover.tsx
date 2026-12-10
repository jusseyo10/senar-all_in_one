"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Clock, Sparkles, X, Zap } from "lucide-react";
import type { InterpolatedUnitState } from "../../lib/simulator/playbackTimeline";
import type { SimEffectEntry, SimHeroSkillData } from "../../lib/simulator/simTypes";
import type { SkillCompItem } from "../decks/SkillCardDisplay";

interface SkillDetailPopoverProps {
  unit: InterpolatedUnitState;
  cooldown: InterpolatedUnitState["cooldowns"][number];
  skillData: SimHeroSkillData | null;
  effectGlossary: SimEffectEntry[];
  onClose: () => void;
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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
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
      cur = { name: title, key: normalizeEffectKey(title), lines: [] };
    } else if (cur) {
      cur.lines.push(ln);
    }
  }
  if (cur) entries.push(cur);
  return entries.filter((e) => e.name && e.lines.length > 0);
}

function extractEffectValueFromText(text: string, effectName: string) {
  const esc = escapeRegExp(effectName);
  const re = new RegExp(`(?<![가-힣])${esc}([^\\n,;]{0,40})`, "g");
  const m = re.exec(text);
  if (!m) return null;
  const after = m[1] || "";
  return {
    percent: after.match(/(\d+(?:\.\d+)?)\s*%/)?.[1],
    turns: after.match(/(\d+)\s*턴/)?.[1],
    seconds: after.match(/(\d+)\s*초/)?.[1],
    hits: after.match(/(\d+)\s*회/)?.[1],
    stacks: after.match(/(\d+)\s*중첩/)?.[1],
  };
}

function resolveDetailTemplate(
  template: string,
  activeTexts: string[],
  effectName: string,
): string | null {
  if (!template.includes("{{")) return template;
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
  if (resolved.includes("{{")) return null;
  return resolved;
}

function renderHighlightedText(
  text: string,
  effectKeys: string[],
  onHoverEffect?: (key: string | null) => void,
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
      if (token.startsWith("[") && /(확률|지속|상시|피격|최대|쿨타임)/.test(token)) {
        nodes.push(
          <span key={`b-${idx++}`} className="text-slate-700">
            {renderHighlightedText(token, [])}
          </span>,
        );
      } else {
        const cleanKey = token.replace(/^\[|\]$/g, "").trim();
        nodes.push(
          <span
            key={`e-${idx++}`}
            onMouseEnter={() => onHoverEffect?.(cleanKey)}
            onMouseLeave={() => onHoverEffect?.(null)}
            className="font-bold text-[#5856d6]"
          >
            {token}
          </span>,
        );
      }
    } else {
      nodes.push(
        <span key={`n-${idx++}`} className="font-bold text-[#d97706]">
          {token}
        </span>,
      );
    }
    last = m.index + token.length;
  }

  if (last < text.length) {
    nodes.push(<React.Fragment key={`end-${idx++}`}>{text.slice(last)}</React.Fragment>);
  }
  return nodes;
}

function getSlotLabel(slot?: string, isAwakening?: boolean): string {
  if (isAwakening || slot === "awakening") return "각성기";
  if (slot === "skill1") return "1스킬";
  if (slot === "skill2") return "2스킬";
  if (slot === "passive") return "패시브";
  return "액티브";
}

export default function SkillDetailPopover({
  unit,
  cooldown,
  skillData,
  effectGlossary,
  onClose,
}: SkillDetailPopoverProps) {
  const [activeEffectKey, setActiveEffectKey] = useState<string | null>(null);
  const transcendence = unit.transcendence ?? 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const components = useMemo<SkillCompItem[]>(() => {
    if (!skillData?.components_json) return [];
    try {
      const parsed = JSON.parse(skillData.components_json);
      return Array.isArray(parsed) ? (parsed as SkillCompItem[]) : [];
    } catch {
      return [];
    }
  }, [skillData?.components_json]);

  const baseGroups = useMemo(() => {
    const groups: Array<{ target: string; isEnemy: boolean; items: SkillCompItem[] }> = [];
    for (const c of components) {
      if (c.section && c.section !== "base") continue;
      const target = c.target_selector_text || "대상";
      const isEnemy = target.includes("적");
      const prev = groups[groups.length - 1];
      if (prev && prev.target === target) prev.items.push(c);
      else groups.push({ target, isEnemy, items: [c] });
    }
    return groups;
  }, [components]);

  const upgradeItems = useMemo(
    () => components.filter((c) => c.section === "upgrade"),
    [components],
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

  const glossaryCards = useMemo(() => {
    const rawExcerpt = skillData?.raw_excerpt ?? "";
    const activeComps = components.filter(
      (c) => c.section !== "transcendence" || (c.section_level || 0) <= transcendence,
    );
    const lockedComps = components.filter(
      (c) => c.section === "transcendence" && (c.section_level || 0) > transcendence,
    );
    const activeTexts = activeComps.map((c) => c.source_text || "");
    const activeJoined = activeTexts.join("\n");
    const lockedJoined = lockedComps.map((c) => c.source_text || "").join("\n");

    const fromExcerpt = extractGlossaryFromExcerpt(rawExcerpt).filter((entry) => {
      const rawName = entry.name.replace(/\s*\(중첩\)\s*$/, "").replace(/^\[|\]$/g, "").trim();
      const inActive =
        activeJoined.includes(rawName) || activeJoined.replace(/\s+/g, "").includes(entry.key);
      const inLocked =
        lockedJoined.includes(rawName) || lockedJoined.replace(/\s+/g, "").includes(entry.key);
      if (!inActive && inLocked) return false;
      return true;
    });

    const seenKeys = new Set(fromExcerpt.map((g) => g.key));
    const supplemented: ParsedGlossaryEntry[] = [...fromExcerpt];
    // 부가효과 상세내용에 이미 있는 이름(예: '공성전 감쇄')은 지운 글로 사전을 찾음 → 안의 짧은 이름('감쇄')이 따로 잡히지 않게
    let activeForDict = activeJoined;
    for (const g of [...fromExcerpt].sort((a, b) => b.name.length - a.name.length)) {
      const nm = g.name.replace(/\s*\(중첩\)\s*$/, "").replace(/^\[|\]$/g, "").trim();
      if (nm.length >= 2) activeForDict = activeForDict.split(nm).join(" ");
    }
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
          if (Array.isArray(parsed)) aliasKeys = parsed.map((a) => normalizeEffectKey(String(a)));
        } catch {
          aliasKeys = [];
        }
      }
      if (seenKeys.has(normKey) || aliasKeys.some((ak) => seenKeys.has(ak))) continue;
      const matchRe = new RegExp(`(?<![가-힣])${escapeRegExp(item.name)}`);
      if (!matchRe.test(activeForDict)) continue;
      const resolved = resolveDetailTemplate(tpl, activeTexts, item.name);
      if (!resolved) continue;
      seenKeys.add(normKey);
      aliasKeys.forEach((ak) => seenKeys.add(ak));
      supplemented.push({ name: item.name, key: normKey, lines: [resolved] });
    }
    return supplemented;
  }, [skillData?.raw_excerpt, components, effectGlossary, transcendence]);

  const highlightKeys = useMemo(() => {
    const set = new Set<string>();
    glossaryCards.forEach((g) => {
      set.add(g.key);
      set.add(g.name.replace(/\s*\(중첩\)\s*$/, "").trim());
    });
    effectGlossary.forEach((e) => set.add(e.name));
    return Array.from(set);
  }, [glossaryCards, effectGlossary]);

  const iconSrc = skillData?.icon_path ?? cooldown.iconPath ?? null;
  const skillName = skillData?.name ?? cooldown.skillName;
  const slotLabel = getSlotLabel(skillData?.slot ?? cooldown.slot, cooldown.isAwakening);
  const baseCd = skillData?.cooldown_seconds;
  const liveCd = cooldown.remainingSec;

  return (
    <div
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${unit.name} ${skillName} 상세 정보`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 backdrop-blur-[1px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${
          glossaryCards.length > 0 ? "max-w-3xl" : "max-w-lg"
        } flex flex-col md:flex-row items-start justify-center gap-3 max-h-[85vh] overflow-y-auto`}
      >
        {/* LEFT COLUMN: Individual 부가효과 상세내용 cards (rendered ONLY if present, NO outer wrapper box) */}
        {glossaryCards.length > 0 && (
          <div className="w-full md:w-[290px] shrink-0 flex flex-col gap-2">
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
                  className={`rounded-xl border p-3 transition shadow-md ${
                    isActive
                      ? "bg-indigo-50 border-[#5856d6]"
                      : "bg-white border-slate-200"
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
        )}

        {/* RIGHT COLUMN: Single Main Skill Card */}
        <div className="w-full flex-1 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 space-y-3">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt={skillName}
                  className="w-12 h-12 rounded-xl object-cover bg-slate-900 border border-slate-300 shadow-xs shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-slate-800 text-white grid place-items-center text-xs font-bold shrink-0">
                  {slotLabel}
                </div>
              )}
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-bold">
                    {unit.name} · {slotLabel}
                  </span>
                  {baseCd !== null && baseCd !== undefined && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-extrabold tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {liveCd > 0.05 ? `${liveCd.toFixed(1)}초 / ${baseCd}초` : `${baseCd}초`}
                    </span>
                  )}
                  {skillData?.awakening_gauge_cost !== null &&
                    skillData?.awakening_gauge_cost !== undefined && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-800 text-xs font-extrabold">
                        <Zap className="w-3.5 h-3.5" /> 각성 게이지 {skillData.awakening_gauge_cost}
                      </span>
                    )}
                </div>
                <h4 className="text-base font-extrabold text-slate-900 mt-1">{skillName}</h4>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Skill Description Body */}
          {baseGroups.length > 0 ? (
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
                          {renderHighlightedText(txt, highlightKeys, (k) =>
                            setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {/* Skill Upgrade Section */}
              {upgradeItems.length > 0 && (
                <div className="bg-emerald-50/40">
                  <div className="px-3 py-1.5 bg-emerald-100/70 text-emerald-900 text-xs font-extrabold">
                    스킬 강화 효과
                  </div>
                  <div className="p-3 space-y-1">
                    {upgradeItems.map((u, ui) => (
                      <div key={ui} className="text-[13px] text-slate-800 leading-relaxed">
                        <span className="text-emerald-600 mr-1.5">-</span>
                        {renderHighlightedText(u.source_text || "", highlightKeys, (k) =>
                          setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Transcendence Sections */}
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
                        <Sparkles className={`w-3.5 h-3.5 ${unlocked ? "text-[#ffd43b]" : "text-slate-500"}`} />
                        {lv}초월 효과
                      </span>
                      {!unlocked && (
                        <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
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
                            ? renderHighlightedText(t.source_text || "", highlightKeys, (k) =>
                                setActiveEffectKey(k ? normalizeEffectKey(k) : null),
                              )
                            : t.source_text}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-[#f8f9fb] p-3 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
              {skillData?.raw_excerpt || "스킬 상세 설명이 없습니다."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
