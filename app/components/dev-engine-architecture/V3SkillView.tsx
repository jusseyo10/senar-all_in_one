"use client";

/**
 * 14절 '모든 스킬을 새 엔진으로' — 새 분해기(componentOpsDecoder) 결과 보기.
 * 원문 구성요소 한 줄 = 왼쪽, 그 줄이 만든 op = 오른쪽.
 * 같은 대상·조건 줄은 한 묶음(머리줄 한 번), 딸린 op(횟수 소진 시 등)는 들여 쓰기,
 * 엔진에 아직 없는 칸은 op 아래에 [추가]/[수정] 으로, DB 와 다른 점은 'DB:' 로 보여 준다.
 */
import React, { useMemo } from "react";
import { decodeComponentsToMicroOps, type DecodeIssue, type DecodeLine } from "@/lib/simulator/componentOpsDecoder";
import { formatPayloadSummary, OP_KIND_META } from "@/lib/simulator/microOpsV2";
import type { EditableMicroOp, MicroOpPayload } from "@/lib/simulator/simTypes";
import { WATCH_TRIGGERS, customEffectStatsFromRaw } from "@/lib/simulator/opWatch";
import { engineHandlesLine, type EngineSkillView } from "./engineCompiled";
import { KIND_COLOR, SkillText, TargetIcon } from "@/components/skill-ops-shared/SkillText";
import { SLOT_LABEL, TRIGGER_LABEL, getCatalogEffects, type SkillView } from "@/components/dev-skill-ops/heroViews";

const ADD_BG = "#e4efff";
const ADD_BD = "#9dbcf2";
const MOD_BG = "#fff3c9";
const MOD_BD = "#e7c96a";
function Tag({ m }: { m: "add" | "mod" }) {
  const add = m === "add";
  return (
    <span
      className="inline-block align-middle px-1.5 rounded text-[11px] font-bold"
      style={{ background: add ? ADD_BG : MOD_BG, border: `1px solid ${add ? ADD_BD : MOD_BD}`, color: "#1f2328" }}
    >
      {add ? "추가" : "수정"}
    </span>
  );
}

/* ---------- 글로 바꾸기 ---------- */
const CODE_KO: Record<string, string> = {
  on_counter: "반격 발동 시",
  on_stack_reached: "고유 효과 N중첩 보유 시",
  on_coop: "협공 발동 시",
  ally_skill_count: "아군 스킬 N회 발동 시",
  ally_hit_received_count: "아군 피격 N회 시",
  on_authority: "권능 발동 시",
  on_indomitable: "불굴 발동 시",
  on_immortal: "불사 발동 시",
  on_revive: "부활 시",
  on_self_cc: "자신 행동 제어 시",
  on_dispel: "디버프 해제 시",
  on_any_death: "아군·적군 사망 시",
  on_enemy_death: "적 N명 사망 시",
  on_ally_death: "아군 사망 시",
};
const SEL_KO: Record<string, string> = {
  all: "모두",
  single: "1명",
  self: "자신",
  n_random: "N명 무작위",
  back_priority: "N명 (후열 우선)",
  front_priority: "N명 (전열 우선)",
  highest_atk: "공격력 높은 N명",
  highest_def: "방어력 높은 N명",
  highest_max_hp: "최대 생명력 높은 N명",
  highest_hp: "현재 생명력 높은 N명",
  lowest_hp: "생명력 낮은 N명",
  back_row: "후열",
  front_row: "전열",
  dead_ally: "사망한 아군",
  most_buffs: "버프 많은 순 N명",
  attacker: "공격자",
};
const triggerCode = (op: EditableMicroOp) => (op.triggerType === "condition" ? String(op.triggerParam || "").split(":")[0] : "");
function trigText(op: EditableMicroOp): string {
  let t: string;
  if (op.triggerType === "condition") {
    const code = triggerCode(op);
    t = (CODE_KO[code] || code || "기타 조건").replace("N", String(op.triggerCount ?? "N"));
    const stk = String(op.triggerParam || "").match(/stack:([^·]+)/);
    if (code === "on_stack_reached" && stk) t = `[${stk[1].trim()}] ${op.triggerCount ?? "N"}중첩 보유 시`;
  } else if (op.triggerType === "on_hp_below") t = `생명력 ${String(op.triggerParam || "").replace(/^hp<=/, "")} 이하 시`;
  else t = (TRIGGER_LABEL[op.triggerType || ""] || op.triggerType || "-").replace("N", String(op.triggerCount ?? "N"));
  const rts = op.payload?.requireTargetStatus && op.payload?.valueUnit !== "count" ? `대상 [${op.payload.requireTargetStatus}]일 때` : "";
  if (rts) t = `${t} · ${rts}`;
  const lim = [op.maxPerBattle ? `전투당 ${op.maxPerBattle}회` : "", op.maxPerRound ? `라운드당 ${op.maxPerRound}회` : ""].filter(Boolean);
  return lim.length ? `${t} · ${lim.join(" · ")}` : t;
}
function targetText(op: EditableMicroOp): string {
  if (op.targetSelector === "self") return "자신";
  const side = op.targetSide === "enemy" ? "적군" : op.targetSide === "self" ? "자신" : "아군";
  const sel = (SEL_KO[op.targetSelector || ""] || op.targetSelector || "").replace("N", String(op.targetCount ?? ""));
  return `${side} ${sel}${op.targetFilter ? ` (${op.targetFilter})` : ""}`;
}
const STAT_KO: Record<string, string> = {
  phys_atk_pct: "물리 공격력", magic_atk_pct: "마법 공격력", crit_rate_pct: "치명타 확률", crit_dmg_pct: "치명타 피해",
  def_pct: "방어력", dmg_up_pct: "주는 피해량", phys_dmg_up_pct: "주는 물리 피해량", magic_dmg_up_pct: "주는 마법 피해량",
  phys_vuln_pct: "받는 물리 피해", magic_vuln_pct: "받는 마법 피해", dr_pct: "받는 피해 감소", effect_resist_pct: "효과 저항",
  def_ignore_pct: "방어 무시", weak_rate_pct: "약점 공격 확률", always_penetrate: "모든 공격 관통",
};
/** 영웅 고유 효과(귀면·신성 등): 부가효과 상세의 스탯을 모두 보여 줌 (엔진 customEffectStats 와 같은 값) */
function customStatsText(op: EditableMicroOp, raw?: string): string {
  const p = op.payload || {};
  if ((op.opKind !== "custom" && op.opKind !== "resource_stack") || !raw || !p.effectName) return "";
  const stats = customEffectStatsFromRaw(raw, p.effectName, true, 6);
  if (!stats.length) return "";
  const per = p.maxStacks || p.stacksPerApply ? " (1중첩당)" : "";
  const dur = p.durationType === "turn" && p.durationValue ? ` (${p.durationValue}턴)` : p.durationType === "always" ? " [상시]" : "";
  const stk = [p.stacksPerApply && p.stacksPerApply > 1 ? `${p.stacksPerApply}중첩씩` : "", p.maxStacks ? `최대 ${p.maxStacks}중첩` : ""].filter(Boolean).join(" · ");
  return `${stats.map((x) => (x.stat === "always_penetrate" ? STAT_KO[x.stat] : `${STAT_KO[x.stat] || x.stat} ${x.value}%`)).join(", ")}${per}${dur}${stk ? ` · ${stk}` : ""}`;
}
function valueText(op: EditableMicroOp, p: MicroOpPayload = op.payload || {}, raw?: string): string {
  const cs = customStatsText({ ...op, payload: p }, raw);
  if (cs) return cs;
  if (p.effectName === "callSkill") {
    const nm = String(op.triggerParam || "").match(/callSkill:([^·]+)/)?.[1]?.trim() || "";
    return [`[${nm}] 실행`, p.value ? `위력 ${p.value}%` : "", p.amount ? `최대 ${p.amount}회` : "", /separateCast/.test(String(op.triggerParam)) ? "별개 취급" : ""]
      .filter(Boolean)
      .join(" · ");
  }
  if (p.durationType === "count" && p.onExpireOps) return `피격 ${p.durationValue}회 뒤 터짐`;
  if (p.requireTargetStatus && p.valueUnit === "count") return `[${p.requireTargetStatus}] 남은 횟수 −${p.amount}`;
  // 대상 상태 조건은 수치가 아니라 발동 칸에 보여 준다
  const { requireTargetStatus: _rts, ...pNum } = p;
  void _rts;
  let v = formatPayloadSummary(op.opKind, pNum);
  if (p.stacksPerApply && p.stacksPerApply > 1) v += ` · ${p.stacksPerApply}중첩씩`;
  return v;
}

const fixLine = (x?: string) => String(x || "").replace(/\s+/g, "");
/** 초월 variant 한 줄: 대상이 바뀌면 대상을, 수치가 바뀌면 수치를 보여 줌 */
function variantText(op: EditableMicroOp, vr: NonNullable<EditableMicroOp["variants"]>[number]): string {
  const merged = { ...op, ...vr, opKind: op.opKind } as EditableMicroOp;
  const parts: string[] = [];
  const tChanged = (vr.targetSelector && vr.targetSelector !== op.targetSelector) || (vr.targetCount != null && vr.targetCount !== op.targetCount) || (vr.targetFilter && vr.targetFilter !== op.targetFilter);
  if (tChanged) parts.push(`대상 ${targetText(merged)}`);
  const v = valueText(merged, vr.payload);
  if (!tChanged || v !== valueText(op)) parts.push(v);
  return parts.join(" · ");
}
/** 확률 칸: 피해·처형처럼 확률 판정이 없는 op 는 '확정' (효과 저항·효과 적용 확률 감소와 무관) */
const SURE_KINDS = new Set(["damage", "conditional_bonus_damage", "execute"]);
function chanceText(op: EditableMicroOp): string {
  if (SURE_KINDS.has(op.opKind) && (op.chancePct ?? 100) >= 100) return "확정";
  return op.chancePct != null ? `${op.chancePct}%` : "-";
}

/* ---------- 엔진에 없는 칸 ---------- */
const ENGINE_CONDITION_CODES = new Set<string>([...WATCH_TRIGGERS, "on_counter", "on_coop"]);
function engineGaps(op: EditableMicroOp, issues: DecodeIssue[]): Array<{ m: "add" | "mod"; label: string }> {
  const out: Array<{ m: "add" | "mod"; label: string }> = [];
  const p = op.payload || {};
  // 엔진 감시표(opWatch)·반격(counterSkill)·협공(coopSkill)이 실행하는 트리거는 [추가] 표시 안 함
  const code = triggerCode(op);
  if (op.triggerType === "condition" && !ENGINE_CONDITION_CODES.has(code)) out.push({ m: "add", label: `트리거 ${code || "조건"}` });
  for (const i of issues)
    if (i.kind === "engine_missing_field" && i.note === op.coeffOrValue && !/onExpireOps|남은 피격 횟수|HP 비례/.test(i.text)) out.push({ m: "add", label: i.text });
  const seen = new Set<string>();
  return out.filter((x) => (seen.has(x.label) ? false : (seen.add(x.label), true)));
}

/* ---------- DB 비교 ---------- */
type OldOp = { name?: string; opKind: string; payload?: MicroOpPayload; triggerType?: string; triggerCount?: number; chancePct?: number; targetSide?: string; targetSelector?: string; targetCount?: number; triggerParam?: string; maxPerBattle?: number; maxPerRound?: number; targetFilter?: string };
const nName = (x?: string) => String(x || "").replace(/^-/, "").replace(/\s+/g, "").replace(/데미지/g, "피해");
type Diff = { st: "same" | "changed" | "new"; db?: string[] };
function diffOps(news: EditableMicroOp[], olds: OldOp[]) {
  const used = new Set<number>();
  const res = new Map<string, Diff>();
  for (const op of news) {
    let idx = olds.findIndex((o, i) => !used.has(i) && nName(o.name) === nName(op.name) && o.opKind === op.opKind);
    if (idx < 0) idx = olds.findIndex((o, i) => !used.has(i) && nName(o.name) === nName(op.name));
    // 피해 op 는 이름이 제각각(피해·추가 피해 등) → 같은 종류끼리
    if (idx < 0 && /damage/.test(op.opKind)) idx = olds.findIndex((o, i) => !used.has(i) && o.opKind === op.opKind && /피해|공격/.test(nName(o.name)));
    if (idx < 0) {
      res.set(op.id, { st: "new" });
      continue;
    }
    used.add(idx);
    const o = olds[idx] as EditableMicroOp;
    const db: string[] = [];
    const ov = valueText(o, o.payload || {});
    const nv = valueText(op);
    if (o.opKind !== op.opKind) db.push(`종류 ${OP_KIND_META[o.opKind as keyof typeof OP_KIND_META]?.label || o.opKind}`);
    // 공/물공/마공 같은 기준 이름과 감소 효과의 부호는 같은 값으로 봄
    const norm = (x: string) => x.replace(/[물마]공/g, "공").replace(/-(?=\d)/g, "");
    if (norm(ov) !== norm(nv)) db.push(`수치 ${ov}`);
    if (trigText(o) !== trigText(op)) db.push(`발동 ${trigText(o)}`);
    if (targetText(o) !== targetText(op)) db.push(`대상 ${targetText(o)}`);
    if ((o.chancePct ?? 100) !== (op.chancePct ?? 100)) db.push(`확률 ${o.chancePct ?? 100}%`);
    res.set(op.id, db.length ? { st: "changed", db } : { st: "same" });
  }
  const gone = olds.filter((_, i) => !used.has(i));
  return { res, gone };
}

/* ---------- 한 스킬 분해 ---------- */
export interface V3Result {
  ops: EditableMicroOp[];
  issues: DecodeIssue[];
  lines: DecodeLine[];
  diff: ReturnType<typeof diffOps>;
  gaps: Map<string, Array<{ m: "add" | "mod"; label: string }>>;
  /** 스킬 원문 (고유 효과 수치를 부가효과 상세에서 읽을 때) */
  raw?: string;
}
const cache = new Map<string, V3Result>();
export function decodeV3(s: SkillView, attackType: string): V3Result {
  const k = String(s.row.id);
  const hit = cache.get(k);
  if (hit) return hit;
  let r: { ops: EditableMicroOp[]; issues: DecodeIssue[]; lines: DecodeLine[] };
  try {
    r = decodeComponentsToMicroOps({ skill: s.row as any, effects: getCatalogEffects(), attackType: /마법|magic/.test(attackType) ? "magic" : "physical" });
  } catch (e) {
    r = { ops: [], issues: [{ kind: "no_effect", text: `분해 오류: ${String((e as Error)?.message || e)}` }], lines: [] };
  }
  const olds = s.opsSource === "db" || s.opsSource === "handmade_db" ? (s.ops as unknown as OldOp[]) : [];
  const gaps = new Map(r.ops.map((op) => [op.id, engineGaps(op, r.issues)]));
  const out = { ...r, diff: diffOps(r.ops, olds), gaps, raw: String((s.row as { raw_excerpt?: string }).raw_excerpt || "") };
  // 효과 사전이 아직 없으면(불러오기 전) 결과를 기억하지 않는다 → 사전이 오면 다시 분해
  if (getCatalogEffects().length > 0) cache.set(k, out);
  return out;
}
/** 엔진 컴파일 결과로도 처리 안 되는 '확인 필요' 줄 수 */
export function unresolvedLineCount(v: V3Result, ev: EngineSkillView | null): number {
  return v.lines.filter((l) => (lineIssues(l, v).length || l.mode === "none") && !(ev && engineHandlesLine(l.text, ev))).length;
}
export function v3Level(v: V3Result): "ok" | "data" | "engine" {
  if ([...v.gaps.values()].some((g) => g.length)) return "engine";
  if (v.issues.some((i) => i.kind !== "engine_missing_field" && i.kind !== "engine_missing_trigger")) return "data";
  return "ok";
}

const OP_COLS = "grid grid-cols-[20px_96px_minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,0.95fr)_minmax(0,0.9fr)_48px] gap-x-2 items-baseline";
function OpHead() {
  return (
    <div className={`${OP_COLS} text-[11px] font-bold text-[#57606a] px-3 pb-1`}>
      <span>#</span>
      <span>종류</span>
      <span>효과</span>
      <span>수치</span>
      <span>대상</span>
      <span>발동</span>
      <span className="text-right">확률</span>
    </div>
  );
}

function OpRow({ op, no, v, sub, subLabel }: { op: EditableMicroOp; no: string; v: V3Result; sub?: boolean; subLabel?: string }) {
  const kind = OP_KIND_META[op.opKind as keyof typeof OP_KIND_META]?.label || op.opKind;
  const d = v.diff.res.get(op.id);
  const gaps = sub ? [] : v.gaps.get(op.id) || [];
  const variants = op.variants || [];
  const enemy = op.targetSide === "enemy";
  return (
    <div className={`py-1 ${sub ? "ml-9 mr-3 border-l-2 border-[#d0d7de] pl-2" : "px-3"}`}>
      <div className={`${OP_COLS} text-[12.5px] leading-snug`}>
        <span className="font-mono text-[11px] text-[#57606a]">{no}</span>
        <span>
          <span className="px-1 rounded text-[10.5px] font-bold text-white whitespace-nowrap" style={{ background: KIND_COLOR[op.opKind] || "#868e96" }}>
            {kind}
          </span>
        </span>
        <b className="text-[#0f172a] break-keep">{String(op.name || "").replace(/^-/, "")}</b>
        <span className="text-[#1d4ed8] break-keep">{valueText(op, op.payload || {}, v.raw)}</span>
        <span className={`font-semibold break-keep ${sub ? "text-[#1f2328]" : enemy ? "text-[#b42318]" : "text-[#1d5fae]"}`}>{sub ? "효과를 받은 대상" : targetText(op)}</span>
        <span className="text-[#1f2328] break-keep">{subLabel || trigText(op)}</span>
        <span className="text-right tabular-nums whitespace-nowrap">{chanceText(op)}</span>
      </div>
      {(variants.length > 0 || gaps.length > 0 || (d && d.st !== "same")) && (
        <div className="ml-[28px] mt-0.5 space-y-0.5 text-[12px] leading-snug">
          {variants.map((vr, i) => (
            <div key={i}>
              <b>{vr.minTranscendence}초월부터</b> {variantText(op, vr)}
              {vr.chancePct !== op.chancePct ? ` · 확률 ${vr.chancePct}%` : ""}
            </div>
          ))}
          {d?.st === "new" && <div><b>DB</b> 없음 (새로 생긴 op)</div>}
          {d?.st === "changed" && (
            <div>
              <b>DB</b> {d.db!.join(" · ")}
            </div>
          )}
        </div>
      )}
      {(op.payload?.onExpireOps || []).map((x, i) => (
        <OpRow key={x.id} op={x} no={`${no}.${i + 1}`} v={v} sub subLabel={`${String(op.name).replace(/^-/, "")} 터질 때`} />
      ))}
    </div>
  );
}

function lineIssues(l: DecodeLine, v: V3Result): string[] {
  const out: string[] = [];
  for (const i of v.issues) {
    if (i.kind === "engine_missing_field" || i.kind === "engine_missing_trigger") continue;
    const hit = i.note === l.text || i.text === l.text || (i.text.length > 6 && l.text.includes(i.text)) || (i.kind === "no_value" && i.text.endsWith(l.text));
    if (!hit) continue;
    if (i.kind === "no_value") out.push(`수치를 원문에서 못 찾음 (${i.text.split(":")[0]})`);
    else if (i.kind === "no_effect") out.push("효과 이름을 효과 사전에서 못 찾음");
    else if (i.kind === "unmapped_upgrade") out.push("강화·초월 줄을 붙일 op 를 못 찾음");
    else if (i.kind === "unmapped_condition") out.push(`조건을 트리거로 못 바꿈: ${i.text}`);
  }
  return [...new Set(out)];
}

type ViewLine = DecodeLine & { fromLevel?: number; refOnly?: boolean };
type Block = { key: string; section: DecodeLine["section"]; level: number; header: string; conds: string[]; lines: ViewLine[] };
function SectionBand({ b }: { b: Block }) {
  if (b.section === "upgrade") return <div className="px-3 py-1.5 bg-[rgba(209,250,229,.7)] text-[#064e3b] text-[12.5px] font-semibold">스킬 강화 효과</div>;
  if (b.section === "transcendence") return <div className="px-3 py-1.5 bg-[#6741d9] text-white text-[12.5px] font-semibold">✦ {b.level}초월 효과</div>;
  return null;
}

function EnginePanel({ ev }: { ev: EngineSkillView | string }) {
  if (typeof ev === "string") return <div className="mt-2.5 border border-[#d0d7de] rounded-xl px-3 py-2 text-[13px]"><b>엔진 컴파일 결과</b> {ev}</div>;
  return (
    <div className="mt-2.5 border border-[#9fb8d6] rounded-xl overflow-hidden">
      <div className="px-3 py-1.5 bg-[#eef4fc] text-[13px] font-semibold text-[#17263d]">엔진이 실제로 적용하는 것 (컴파일 결과)</div>
      {ev.rows.length === 0 && <div className="px-3 py-1.5 text-[13px]">엔진이 이 스킬에서 거는 것이 없어요</div>}
      {ev.rows.map((r, i) => (
        <div key={i} className={`grid grid-cols-[minmax(0,0.8fr)_minmax(0,2.5fr)] text-[13px] ${i ? "border-t border-[#eaeef2]" : ""}`}>
          <div className="px-3 py-1.5 font-semibold">{r.head}</div>
          <div className="px-3 py-1.5 bg-[#f8fafc] space-y-0.5">
            {r.items.map((x, j) => (
              <div key={j}>{x}</div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function V3SkillDetail({
  s,
  attackType,
  diffOnly,
  badge,
  engine,
  transcendence,
}: {
  s: SkillView;
  attackType: string;
  diffOnly: boolean;
  badge?: React.ReactNode;
  engine?: EngineSkillView | string;
  /** 보고 있는 초월 단계: 그 단계까지 초월로 추가된 효과는 위 효과 목록에 넣고, 초월 칸에는 op 번호만 */
  transcendence?: number;
}) {
  const v = useMemo(() => decodeV3(s, attackType), [s, attackType]);
  const sk = s.row;
  const opNo = new Map(v.ops.map((o, i) => [o.id, String(i + 1)]));
  const byId = new Map(v.ops.map((o) => [o.id, o]));
  // 초월로 추가된 효과(효과 추가)를 보는 초월 단계에선 위 기본 효과 목록에 넣는다 (사용자 2026-12-05)
  const viewLines: ViewLine[] = useMemo(() => {
    const tr = transcendence ?? -1;
    const base: ViewLine[] = v.lines.map((l) => ({ ...l }));
    const moved: ViewLine[] = [];
    for (const l of base) {
      if (l.section !== "transcendence" || l.mode !== "add" || l.level > tr || !l.opIds.length) continue;
      const op = byId.get(l.opIds[0]);
      const hdr = String(op?.target || l.header || "자신");
      moved.push({ ...l, section: "base", level: 0, header: hdr, conditions: [], fromLevel: l.level });
      l.refOnly = true;
    }
    if (!moved.length) return base;
    const out: ViewLine[] = [];
    for (let i = 0; i < base.length; i++) {
      out.push(base[i]);
      const isLastOfBlock = base[i].section === "base" && (i + 1 >= base.length || base[i + 1].section !== "base" || base[i + 1].header !== base[i].header);
      if (!isLastOfBlock) continue;
      for (let k = moved.length - 1; k >= 0; k--) if (moved[k].header === base[i].header) out.push(...moved.splice(k, 1));
      const lastBase = i + 1 >= base.length || base[i + 1].section !== "base";
      if (lastBase) out.push(...moved.splice(0));
    }
    return out;
  }, [v, transcendence, byId]);
  const blocks: Block[] = [];
  for (const l of viewLines) {
    const key = `${l.section}|${l.level}|${l.header}|${l.conditions.join("|")}`;
    const last = blocks[blocks.length - 1];
    if (last && last.key === key) last.lines.push(l);
    else blocks.push({ key, section: l.section, level: l.level, header: l.header, conds: l.conditions, lines: [l] });
  }
  const nGap = [...v.gaps.values()].filter((g) => g.length).length;
  const ev = engine && typeof engine !== "string" ? engine : null;
  const engineOk = (l: DecodeLine) => (ev && (lineIssues(l, v).length || l.mode === "none") ? engineHandlesLine(l.text, ev) : null);
  const nIssue = v.lines.filter((l) => (lineIssues(l, v).length || l.mode === "none") && !engineOk(l)).length;
  const nDiff = [...v.diff.res.values()].filter((d) => d.st !== "same").length + v.diff.gone.length;
  const showOp = (id: string) => !diffOnly || v.diff.res.get(id)?.st !== "same";

  return (
    <section className="bg-white border border-[#d1d9e0] rounded-[14px] p-4">
      <header className="flex items-start gap-3">
        {sk.icon_path && <img src={sk.icon_path} alt="" className="w-[52px] h-[52px] rounded-xl object-cover bg-[#0f172a] border border-[#cbd5e1] flex-none" />}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#334155] text-[11px] font-bold">{SLOT_LABEL[sk.slot] || sk.slot}</span>
            {sk.cooldown_seconds != null && <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#1e293b] text-[11px] font-semibold">⏱ {sk.cooldown_seconds}초</span>}
            {sk.awakening_gauge_cost != null && <span className="px-2 py-0.5 rounded bg-[#f3e8ff] text-[#6b21a8] text-[11px] font-semibold">⚡ 각성 게이지 {sk.awakening_gauge_cost}</span>}
          </div>
          <h4 className="mt-0.5 text-[16px] font-semibold text-[#0f172a]">{sk.name}</h4>
        </div>
        <div className="ml-auto flex items-center gap-3 text-[13px]">
          <span>
            확인 필요 줄 <b>{nIssue}</b> · DB와 다름 <b>{nDiff}</b>
          </span>
          {badge}
        </div>
      </header>

      {v.lines.length === 0 && <p className="mt-3 text-[13px]">스킬 구성 데이터가 없어 새 분해기로 나눌 수 없어요.</p>}

      <div className="mt-3 overflow-x-auto">
      <div className="space-y-2.5 min-w-[720px]">
        {blocks.map((b, bi) => {
          const enemy = /적/.test(b.header);
          const rows = b.lines
            .map((l) => {
              const eng = engineOk(l);
              const iss = eng ? [] : lineIssues(l, v);
              const ids = l.opIds.filter((id) => byId.has(id));
              const visible = l.mode === "change" || l.mode === "call" || l.refOnly ? (diffOnly ? [] : ids) : ids.filter(showOp);
              return { l, iss, ids, visible, eng };
            })
            .filter((r) => !diffOnly || r.visible.length || r.iss.length || r.l.mode === "none");
          if (!rows.length) return null;
          return (
            <div key={`${bi}|${b.key}`} className="border border-[#d0d7de] rounded-xl overflow-hidden">
              <SectionBand b={b} />
              <div className={`flex flex-wrap items-center gap-x-2 px-3 py-1.5 text-[13px] font-semibold bg-[#f1f2f4] ${enemy ? "text-[#b42318]" : "text-[#1d5fae]"}`}>
                <span className="flex items-center">
                  <TargetIcon t={b.header || "자신"} />
                  {b.header || "대상 없음"}
                </span>
                {b.conds.length > 0 && <span className="text-[#1f2328] font-normal">조건: {b.conds.join(" · ")}</span>}
              </div>
              <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,2.5fr)]">
                <div className="px-3 pt-1.5 pb-1 text-[11px] font-bold text-[#57606a] border-b border-[#eaeef2]">원문 줄</div>
                <div className="pt-1.5 border-b border-[#eaeef2] bg-[#f8fafc]">
                  {rows.some((r) => (r.l.mode === "base" || r.l.mode === "add") && !r.l.refOnly) ? <OpHead /> : <div className="px-3 pb-1 text-[11px] font-bold text-[#57606a]">반영되는 op</div>}
                </div>
                {rows.map(({ l, iss, visible, eng }, ri) => (
                  <React.Fragment key={ri}>
                    <div className={`px-3 py-1.5 text-[13px] leading-[1.6] ${ri ? "border-t border-[#eaeef2]" : ""}`}>
                      <span className="mr-1.5 text-[#94a3b8]">-</span>
                      <SkillText text={l.text} />
                    </div>
                    <div className={`px-0 py-0.5 bg-[#f8fafc] ${ri ? "border-t border-[#eaeef2]" : ""}`}>
                      <div className="px-3">
                        {l.mode === "change" &&
                          visible.map((id) => {
                            const op = byId.get(id)!;
                            const vs = (op.variants || []).filter((x) => x.minTranscendence === l.level);
                            const vr = l.level ? vs.find((x) => fixLine(x.coeffOrValue) === fixLine(l.text)) || vs[0] : undefined;
                            return (
                              <div key={id} className="py-1 text-[12.5px]">
                                → <b>#{opNo.get(id)} {String(op.name).replace(/^-/, "")}</b>{" "}
                                {l.level === 0
                                  ? "에 강화 값으로 반영 (위 수치가 강화 후 값)"
                                  : vr
                                  ? `${l.level}초월부터 ${variantText(op, vr)}`
                                  : "에 반영"}
                              </div>
                            );
                          })}
                        {l.mode === "skill" && <div className="py-1 text-[12.5px]">스킬 쿨타임 칸 (op 아님)</div>}
                        {l.mode === "call" &&
                          visible.map((id) => {
                            const op = byId.get(id)!;
                            const callName = (String(op.triggerParam || "").match(/callSkill:([^·]+)/)?.[1] || "").trim();
                            return (
                              <div key={id} className="py-1 text-[12.5px]">
                                → <b>#{opNo.get(id)} 스킬 호출 [{callName}]</b>{" "}
                                {/별개\s*취급/.test(l.text) ? ": 호출된 스킬은 별개 행동 (본래 스킬의 쿨타임·발동 횟수에 안 셈)" : l.section === "base" ? "로 실행되는 스킬의 설명 (op 를 따로 만들지 않음)" : `: 호출되는 [${callName}] 자체의 ${l.section === "upgrade" ? "강화" : `${l.level}초월`} 효과 (그 스킬에 적용)`}
                              </div>
                            );
                          })}
                        {l.refOnly &&
                          visible.map((id) => (
                            <div key={id} className="py-1 text-[12.5px]">
                              → <b>#{opNo.get(id)} {String(byId.get(id)!.name).replace(/^-/, "")}</b> {l.level}초월부터 추가 (위 효과 목록에 들어 있음)
                            </div>
                          ))}
                      </div>
                      {(l.mode === "base" || l.mode === "add") && !l.refOnly &&
                        visible.map((id) => <OpRow key={id} op={byId.get(id)!} no={opNo.get(id)!} v={v} />)}
                      {l.mode === "add" && !l.refOnly && visible.length > 0 && (
                        <div className="px-3 pb-1 text-[12px]">
                          <b>{l.section === "upgrade" ? "스킬 강화로 추가" : `${l.fromLevel ?? l.level}초월부터 추가`}</b>
                        </div>
                      )}
                      {iss.map((t, i) => (
                        <div key={i} className="px-3 py-1 text-[12.5px]">
                          <b>확인 필요</b> {t}{ev ? " (엔진 컴파일 결과에서도 이 줄의 효과를 못 찾음)" : ""}
                        </div>
                      ))}
                      {eng && (
                        <div className="px-3 py-1 text-[12.5px]">
                          {eng.startsWith("기록만: ") ? (
                            <>
                              <b>기록만</b> {eng.slice(5)}
                            </>
                          ) : (
                            <>
                              <b className="text-[#1a7f37]">엔진 적용</b> {eng}
                            </>
                          )}
                        </div>
                      )}
                      {l.mode === "none" && !iss.length && !eng && <div className="px-3 py-1 text-[12.5px]"><b>확인 필요</b> 만든 op 없음 (엔진 컴파일 결과에서도 못 찾음)</div>}
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          );
        })}
        {v.diff.gone.length > 0 && (
          <div className="border border-[#d0d7de] rounded-xl px-3 py-2 text-[12.5px]">
            <b>DB 에만 있던 op ({v.diff.gone.length})</b> — 새 분해에는 없음
            <div className="mt-1 space-y-0.5">
              {v.diff.gone.map((o, i) => (
                <div key={i}>
                  - {OP_KIND_META[o.opKind as keyof typeof OP_KIND_META]?.label || o.opKind} <b>{String(o.name || "").replace(/^-/, "")}</b> {valueText(o as EditableMicroOp, o.payload || {})} · {targetText(o as EditableMicroOp)} · {trigText(o as EditableMicroOp)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      </div>
      {engine && <EnginePanel ev={engine} />}
    </section>
  );
}
