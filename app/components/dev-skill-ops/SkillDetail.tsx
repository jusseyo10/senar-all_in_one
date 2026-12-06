"use client";
/**
 * Dev-스킬 ops 점검 화면 부품: 스킬 카드(SkillDetail)·문제 배지·패턴 목록·원문|분해|문제점 줄 맞춤 표
 * 탭 화면 자체는 SkillOpsStudio.tsx, 데이터 불러오기는 heroViews.ts, 스킬 글 양식은 skill-ops-shared/SkillText.tsx
 * (예전 DevSkillOpsWorkspace.tsx 를 나눈 것)
 */
import React, { useMemo } from "react";
import { AlertTriangle } from "lucide-react";
import { OP_KIND_META } from "@/lib/simulator/microOpsV2";
import { KIND_COLOR, SkillText, TargetIcon } from "@/components/skill-ops-shared/SkillText";
import { isHM, SEVS, SLOT_LABEL, TRIGGER_LABEL, type SkillView, type ThirdCol } from "./heroViews";
import {
  alignOpsToLines,
  GAP_KINDS,
  sectionLabel,
  SEVERITY_META,
  type Finding,
  type OpLike,
  type Severity,
  type SkillAnalysis,
} from "./opsGapAnalyzer";

const QUEUE_META: Record<string, { label: string; cls: string; desc: string }> = {
  Pre: { label: "선행", cls: "bg-sky-100 text-sky-800 border-sky-300", desc: "스킬 본체와 같은 묶음에서 순서대로 실행" },
  Interrupt: { label: "끼어들기", cls: "bg-violet-100 text-violet-800 border-violet-300", desc: "조건이 맞으면 즉시 끼어들어 실행" },
  Enqueue: { label: "적재", cls: "bg-emerald-100 text-emerald-800 border-emerald-300", desc: "조건 충족 시 대기열 뒤에 쌓여 실행" },
};
const TR_TAG: Record<string, string> = {
  base: "기본",
  upgrade: "스킬 강화",
  t2_add: "2초월 추가",
  t6_add: "6초월 추가",
  t12_add: "12초월 추가",
  t_variant: "초월별 값",
};


export function SevBadge({ sev, n, small }: { sev: Severity; n?: number; small?: boolean }) {
  const m = SEVERITY_META[sev];
  return (
    <span
      title={m.desc}
      className={`inline-flex items-center gap-0.5 border rounded font-bold whitespace-nowrap ${m.cls} ${
        small ? "px-1 py-0 text-[10px]" : "px-1.5 py-0.5 text-[11px]"
      }`}
    >
      {small ? m.short : m.label}
      {n !== undefined && <span className="tabular-nums">{n}</span>}
    </span>
  );
}

function opValueText(op: OpLike): string {
  return String(op.coeffOrValue || "").replace(/^-/, "");
}


export function Legend() {
  return (
    <div className="mt-3 pt-2 border-t border-dashed border-[#e3e8ef] flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] text-slate-500">
      {SEVS.map((s) => (
        <span key={s} className="flex items-center gap-1">
          <SevBadge sev={s} small /> {SEVERITY_META[s].desc}
        </span>
      ))}
    </div>
  );
}

export function GapCatalog({
  byGap,
  onPick,
}: {
  byGap: Record<string, { lines: number; heroes: Set<string> }>;
  onPick: (id: string) => void;
}) {
  return (
    <section className="bg-white border border-rose-200 rounded-xl p-4">
      <h2 className="text-[14px] font-extrabold mb-1">지금 Micro-Op 으로 표현 못 하는 패턴</h2>
      <p className="text-[11.5px] text-slate-500 mb-3">
        전체 영웅 스킬 원문을 훑어 찾은 패턴입니다. 줄을 누르면 그 패턴이 있는 영웅만 왼쪽에 보여요.
      </p>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-2">
        {Object.values(GAP_KINDS).map((g) => {
          const b = byGap[g.id];
          return (
            <button
              key={g.id}
              onClick={() => onPick(g.id)}
              className="text-left border border-[#e3e8ef] rounded-lg p-2.5 hover:border-rose-300 hover:bg-rose-50/40"
            >
              <div className="flex items-center gap-1.5">
                <span className="text-[10.5px] font-mono text-slate-400">{g.id}</span>
                <b className="text-[12.5px]">{g.title}</b>
                <SevBadge sev={g.severity} small />
                <span className="ml-auto text-[11px] text-slate-500 whitespace-nowrap">
                  {b ? `${b.lines}줄 · 영웅 ${b.heroes.size}명` : "0"}
                </span>
              </div>
              <div className="text-[11.5px] text-slate-600 mt-1 leading-snug">{g.why}</div>
              <div className="text-[11px] mt-1 text-[#2f6fed] font-mono leading-snug">필요: {g.need}</div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function SkillDetail({ s, third }: { s: SkillView; third?: ThirdCol }) {
  const sk = s.row;
  const gaps = s.ana.gapIds.map((id) => GAP_KINDS[id]).filter(Boolean);
  const hasIssue = SEVS.some((sv) => s.ana.counts[sv]);

  return (
    <section
      id={`sk-${sk.id}`}
      className={`bg-white rounded-[14px] overflow-hidden scroll-mt-4 p-4 ${
        isHM(s) ? "border-2 border-teal-500" : "border border-[#d1d9e0]"
      }`}
    >
      {/* 도감·스탯 DB 스킬 카드 머리 (아이콘 · 종류/쿨타임/각성 게이지 · 이름) */}
      <header className="flex items-start gap-3">
        {sk.icon_path && (
          <img src={sk.icon_path} alt="" className="w-[52px] h-[52px] rounded-xl object-cover bg-[#0f172a] border border-[#cbd5e1] flex-none" />
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#334155] text-[11px] font-bold">{SLOT_LABEL[sk.slot] || sk.slot}</span>
            {sk.cooldown_seconds != null && (
              <span className="px-2 py-0.5 rounded bg-[#f1f5f9] text-[#1e293b] text-[11px] font-semibold">⏱ {sk.cooldown_seconds}초</span>
            )}
            {sk.awakening_gauge_cost != null && (
              <span className="px-2 py-0.5 rounded bg-[#f3e8ff] text-[#6b21a8] text-[11px] font-semibold">⚡ 각성 게이지 {sk.awakening_gauge_cost}</span>
            )}
            {isHM(s) && (
              <span className="px-2 py-0.5 rounded bg-teal-600 text-white text-[11px] font-bold">
                Claude 직접 작성{s.opsSource === "handmade_db" ? " · 검토 필요" : " · DB 아님"}
              </span>
            )}
          </div>
          <h4 className="mt-0.5 text-[16px] font-semibold text-[#0f172a]">{sk.name}</h4>
        </div>
        <div className="ml-auto flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            {third?.badge ? third.badge(s) : (
              <>
                {SEVS.map((sv) => (s.ana.counts[sv] ? <SevBadge key={sv} sev={sv} n={s.ana.counts[sv]} /> : null))}
                {!hasIssue && <span className="text-[11px] font-bold text-emerald-600">문제 없음</span>}
              </>
            )}
          </div>
          <span className="text-[10.5px] text-slate-400">
            op 출처: {s.opsSource === "db" ? "DB 저장값" : s.opsSource === "handmade_db" ? "Claude 직접 작성 (DB 저장됨)" : s.opsSource === "handmade" ? "Claude 직접 작성 (DB 아님)" : "자동 분해 (DB 아님)"}
            {s.textFromComponents && " · 원문: 스킬 구성에서 복원"}
          </span>
        </div>
      </header>

      {!third && gaps.length > 0 && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50/60 px-3 py-2 text-[11.5px] space-y-1">
          <div className="font-bold text-rose-700">필요한 수정</div>
          {gaps.map((g) => (
            <div key={g.id} className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600 flex-none mt-0.5" />
              <span>
                <b className="text-rose-700">
                  {g.id} {g.title}
                </b>{" "}
                <span className="text-slate-600">— 필요: </span>
                <span className="font-mono text-[#2f6fed]">{g.need}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <AlignedTable s={s} third={third} />
    </section>
  );
}

/* ---------------- 스킬 | 분해 | 문제점 (줄 맞춤 3칸) ----------------
 * 왼쪽 '스킬' 칸은 도감·스탯 DB 스킬 카드 양식(대상 머리줄·'-' 줄·스킬 강화/초월 머리띠) 그대로.
 * 원문 한 줄 = 보통 op 하나라서 같은 높이에 그 줄의 op 와 문제점을 둔다.
 * 같은 대상 줄(macro op) 단위로만 묶고, 문제는 칸을 칠하지 않고 줄 앞 점 + 문제점 칸 배지로만 표시.
 */
const SEV_ORDER: Severity[] = ["wrong", "gap", "missing", "partial"];
const SEV_DOT: Record<Severity, string> = {
  gap: "bg-rose-500",
  wrong: "bg-fuchsia-500",
  missing: "bg-slate-500",
  partial: "bg-amber-400",
};
const worst = (fs: Finding[]): Severity | null => SEV_ORDER.find((sv) => fs.some((f) => f.severity === sv)) || null;
const COLS = "grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.7fr)] gap-x-3";
/** 엔진 구조 탭(넓은 화면): 분해 칸을 더 넓게 */
const COLS_WIDE = "grid grid-cols-[minmax(0,0.85fr)_minmax(0,2.1fr)_minmax(0,0.85fr)] gap-x-3";


/** op 의 발동 문구 (엔진이 읽는 칸 기준) */
function trigText(op: OpLike): string {
  const t = TRIGGER_LABEL[op.triggerType || ""] || op.triggerType || "";
  return `${t}${op.triggerCount ? ` ${op.triggerCount}회` : ""}${(op as any).maxPerBattle ? ` · 전투당 ${(op as any).maxPerBattle}회` : ""}`;
}
const isEnemyT = (t?: string) => /적/.test(t || "");

/** 분해 칸 안 고정 열: # | 종류 | 효과 | 수치 | 대상 | 발동·순서 | 확률  (전부 엔진이 읽는 칸) */
const OP_COLS = "grid grid-cols-[20px_80px_minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,0.7fr)_minmax(0,0.9fr)_40px] gap-x-1.5 items-baseline";
function OpHead() {
  return (
    <div className={`${OP_COLS} text-[10px] font-bold text-slate-400`}>
      <span>#</span>
      <span>종류</span>
      <span>효과</span>
      <span>수치</span>
      <span>대상</span>
      <span>발동 · 순서</span>
      <span className="text-right">확률</span>
    </div>
  );
}

/** op 한 줄: 엔진이 읽는 칸은 고정 열로, 엔진이 안 읽는 글(조건·필터)과 초월 구분은 아래 줄로 따로 */
function OpLine({ op, i, hm, sev }: { op: OpLike; i: number; hm: boolean; sev: Severity | null }) {
  const q = QUEUE_META[op.queueType || ""] || null;
  const kindLabel = OP_KIND_META[op.opKind as keyof typeof OP_KIND_META]?.label || op.opKind;
  const trig = trigText(op);
  const ns = (x: string) => x.replace(/\s+/g, "");
  // 엔진이 안 읽는 글 중 발동 칸과 같은 말·중복은 빼고 보여줌
  const cond = [...new Set([op.condition, op.triggerParam].map((x) => String(x || "").trim()))]
    .filter((x) => x && x !== "없음" && x !== "일반 판정" && ns(x) !== ns(trig) && !["상시", "즉시 실행"].includes(x))
    .join(" · ");
  const e = isEnemyT(op.target);
  const tr = op.transcendenceTag && op.transcendenceTag !== "base";
  const multi = op.variants && op.variants.length > 1;
  return (
    <div className="py-1 [&+&]:border-t [&+&]:border-dashed [&+&]:border-[#e2e8f0]">
      <div className={`${OP_COLS} text-[11.5px] leading-snug`}>
        <span className={`text-[10px] font-mono ${sev ? "font-bold text-rose-600" : "text-slate-400"}`}>{i + 1}</span>
        <span>
          <span className="px-1 rounded text-[10px] font-bold text-white whitespace-nowrap" style={{ background: KIND_COLOR[op.opKind] || "#868e96" }}>
            {kindLabel}
          </span>
        </span>
        <b className="text-[#0f172a] break-keep">
          {String(op.name || "").replace(/^-/, "")}
          {hm && <span className="ml-1 px-1 rounded text-[9px] font-bold bg-teal-600 text-white align-middle">직접</span>}
        </b>
        <span className="text-[11.5px] text-[#1d4ed8] break-keep">{opValueText(op)}</span>
        <span className={`font-semibold ${e ? "text-[#b42318]" : "text-[#1d5fae]"}`}>{op.target || "-"}</span>
        <span className="text-[#334155]">
          {trig || "-"}
          {q && (
            <span className="block text-[10px] text-slate-400" title={q.desc}>
              {q.label}
            </span>
          )}
        </span>
        <span className="text-right tabular-nums text-slate-600">{op.chancePct != null ? `${op.chancePct}%` : "-"}</span>
      </div>
      {(cond || op.targetFilter || tr || multi) && (
        <div className="mt-0.5 ml-[26px] flex flex-wrap items-center gap-1 text-[10.5px]">
          {tr && <span className="px-1.5 rounded bg-purple-100 text-purple-800 font-bold">{TR_TAG[op.transcendenceTag!] || op.transcendenceTag}</span>}
          {multi && (
            <span className="text-slate-600" title="초월 단계별 수치 (엔진이 읽음)">
              {op.variants!.map((v, vi) => (
                <span key={vi} className="mr-1.5">
                  <b>{v.minTranscendence}초+</b> {String(v.coeffOrValue || "")}
                </span>
              ))}
            </span>
          )}
          {(cond || op.targetFilter) && (
            <span className="px-1.5 rounded border border-dashed border-amber-400 bg-amber-50 text-amber-800" title="자유 글 칸 — 엔진은 읽지 않음">
              엔진 안 읽음: {op.targetFilter ? `필터 ${op.targetFilter}` : ""}
              {op.targetFilter && cond ? " · " : ""}
              {cond ? `조건 ${cond}` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}


function ProblemList({ fs }: { fs: Finding[] }) {
  if (!fs.length) return null;
  // 같은 문제(같은 G 번호·제목)는 한 번만, 설명은 마우스를 올리면
  const seen = new Map<string, { f: Finding; ops: string[]; details: string[] }>();
  for (const f of fs) {
    const m = f.title.match(/^#(\d+)\s+(.*)$/);
    const title = m ? m[2] : f.title;
    const key = `${f.severity}|${f.gapId || ""}|${title}`;
    const e = seen.get(key) || { f: { ...f, title }, ops: [], details: [] };
    if (m) e.ops.push(`#${m[1]}`);
    if (f.detail && !e.details.includes(f.detail)) e.details.push(f.detail);
    seen.set(key, e);
  }
  return (
    <div className="space-y-0.5">
      {[...seen.values()].map(({ f, ops, details }, i) => (
        <div key={i} className="flex items-start gap-1 text-[11.5px] leading-snug" title={details.join("\n")}>
          <SevBadge sev={f.severity} small />
          <span>
            <b className="text-[#17263d]">{f.title}</b>
            {f.gapId && <span className="ml-1 font-mono text-[10px] text-slate-400">{f.gapId}</span>}
            {ops.length > 0 && <span className="ml-1 text-[10px] text-slate-400">{ops.join(" ")}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

type Block = { key: string; section: string; header: string; lines: SkillAnalysis["lines"] };

/** 세 칸 각각 따로 둥근 상자처럼 보이게 하는 칸 테두리 */
function cellCls(col: 0 | 1 | 2, first: boolean, last: boolean) {
  const bg = col === 1 ? "bg-[#f8fafc]" : "bg-white";
  return `${bg} border-x border-[#e2e8f0] ${first ? "border-t rounded-t-xl overflow-hidden" : "border-t border-t-[#f1f5f9]"} ${
    last ? "border-b rounded-b-xl" : ""
  }`;
}

function SectionBar({ section, header }: { section: string; header: string }) {
  const enemy = /적/.test(header);
  const sec =
    section === "upgrade" ? (
      <div className="px-3 py-1.5 bg-[rgba(209,250,229,.7)] text-[#064e3b] text-[12px] font-semibold">스킬 강화 효과</div>
    ) : section !== "base" ? (
      <div className="px-3 py-1.5 bg-[#6741d9] text-white text-[12px] font-semibold">✦ {sectionLabel(section as any)} 효과</div>
    ) : null;
  return (
    <>
      {sec}
      {header && (
        <div className={`flex items-center px-3 py-1.5 text-[12.5px] font-semibold bg-[#f1f2f4] ${enemy ? "text-[#b42318]" : "text-[#1d5fae]"}`}>
          <TargetIcon t={header} />
          <span>{header}</span>
        </div>
      )}
    </>
  );
}

function AlignedTable({ s, third }: { s: SkillView; third?: ThirdCol }) {
  const Prob = ({ fs, line }: { fs: Finding[]; line?: SkillAnalysis["lines"][number] }) =>
    third ? <>{third.render(fs, line, s)}</> : <ProblemList fs={fs} />;
  const hm = isHM(s);
  const COLS_T = third ? COLS_WIDE : COLS;
  const { lineOps, unmatched } = useMemo(() => alignOpsToLines(s.ana.lines, s.ops), [s]);
  // macro op = 같은 구역·같은 대상 줄 아래 줄들
  const blocks: Block[] = [];
  for (const l of s.ana.lines) {
    if (l.isHeader) {
      blocks.push({ key: `${l.section}|${l.idx}`, section: l.section, header: l.text, lines: [] });
      if (l.findings.length) blocks[blocks.length - 1].lines.push(l);
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && last.section === l.section) last.lines.push(l);
    else blocks.push({ key: `${l.section}|${l.idx}`, section: l.section, header: "", lines: [l] });
  }
  const opFs = (idxs: number[]) => idxs.flatMap((oi) => (s.ana.opFindings[oi] || []).map((f) => ({ ...f, title: `#${oi + 1} ${f.title}` })));
  const colHead = "text-[12px] font-extrabold text-[#17263d] px-1 pb-1.5";

  return (
    <div className="mt-3">
      <div className={COLS_T}>
        <div className={colHead}>스킬</div>
        <div className={colHead}>
          분해 <span className="font-semibold text-slate-400 text-[11px]">위 줄 = 엔진이 읽는 칸 · 점선 노란 칸 = 엔진이 안 읽는 글</span>
        </div>
        <div className={colHead}>{third ? third.title : "문제점"}</div>
      </div>

      <div className="space-y-2.5">
        {blocks.map((b) => {
          const macroIds = [...new Set(b.lines.flatMap((l) => (lineOps[l.idx] || []).map((oi) => s.ops[oi]?.macroGroupId).filter(Boolean)))];
          const blockOps = b.lines.flatMap((l) => (lineOps[l.idx] || []).map((oi) => s.ops[oi])).filter(Boolean);
          const hasBar = b.section !== "base" || !!b.header || blockOps.length > 0;
          const rows = b.lines.filter((l) => !l.isHeader);
          const n = rows.length;
          return (
            <div key={b.key} className={COLS_T}>
              {/* 머리줄: 스킬 칸은 도감 양식의 대상 줄 / 구역 띠 */}
              {hasBar && (
                <>
                  <div className={cellCls(0, true, n === 0)}>
                    <SectionBar section={b.section} header={b.header} />
                  </div>
                  <div className={`${cellCls(1, true, n === 0)} px-3 pt-1.5 pb-1 flex flex-col justify-end`}>
                    {macroIds.length > 0 && <div className="text-[10px] font-mono text-slate-400 mb-0.5">macro: {macroIds.join(", ")}</div>}
                    <OpHead />
                  </div>
                  <div className={`${cellCls(2, true, n === 0)} px-3 py-1.5`}>
                    <Prob fs={b.lines.filter((l) => l.isHeader).flatMap((l) => l.findings)} line={b.lines.find((l) => l.isHeader) || { idx: -1, section: b.section as any, header: b.header, text: b.header, isHeader: true, findings: [] }} />
                  </div>
                </>
              )}
              {rows.map((l, ri) => {
                const oi = lineOps[l.idx] || [];
                const fs = [...l.findings, ...opFs(oi)];
                const w = worst(fs);
                const first = !hasBar && ri === 0;
                const last = ri === n - 1;
                return (
                  <React.Fragment key={l.idx}>
                    <div className={`${cellCls(0, first, last)} px-3 py-1.5 text-[13px] leading-[1.6] text-[#1e293b] flex items-start`}>
                      {l.isNote ? (
                        <span className="text-[12px] text-[#64748b] pl-2"><SkillText text={l.text} /></span>
                      ) : (
                        <>
                          {w && !third ? (
                            <span title={SEVERITY_META[w].label} className={`mr-1.5 mt-[0.6em] flex-none w-[7px] h-[7px] rounded-full ${SEV_DOT[w]}`} />
                          ) : (
                            <span className="mr-1.5 flex-none text-[#94a3b8]">-</span>
                          )}
                          <span><SkillText text={l.text} /></span>
                        </>
                      )}
                    </div>
                    <div className={`${cellCls(1, first, last)} px-3 py-1`}>
                      {oi.length ? (
                        oi.map((i) => <OpLine key={i} op={s.ops[i]} i={i} hm={hm} sev={worst(opFs([i]))} />)
                      ) : (
                        <span className="text-[11px] text-slate-300">—</span>
                      )}
                    </div>
                    <div className={`${cellCls(2, first, last)} px-3 py-1.5`}>
                      <Prob fs={fs} line={l} />
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          );
        })}

        {unmatched.length > 0 && (
          <div className={COLS_T}>
            <div className={`${cellCls(0, true, false)} px-3 py-1.5 text-[12px] font-semibold text-slate-500 bg-slate-50`}>맞는 원문 줄을 못 찾은 op</div>
            <div className={`${cellCls(1, true, false)}`} />
            <div className={`${cellCls(2, true, false)}`} />
            {unmatched.map((i, ri) => {
              const fs = opFs([i]);
              const last = ri === unmatched.length - 1;
              return (
                <React.Fragment key={i}>
                  <div className={`${cellCls(0, false, last)} px-3 py-1.5 text-[11.5px] text-slate-400`}>(대응 줄 없음)</div>
                  <div className={`${cellCls(1, false, last)} px-3 py-1`}>
                    <OpLine op={s.ops[i]} i={i} hm={hm} sev={worst(fs)} />
                  </div>
                  <div className={`${cellCls(2, false, last)} px-3 py-1.5`}>
                    <Prob fs={fs} />
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {!s.ops.length && <div className="mt-2 text-[12px] text-slate-400">저장된 op 가 없습니다.</div>}
      <div className={`mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-500 ${third ? "hidden" : ""}`}>
        {SEV_ORDER.map((sv) => (
          <span key={sv} className="flex items-center gap-1">
            <span className={`inline-block w-1.5 h-1.5 rounded-full ${SEV_DOT[sv]}`} />
            {SEVERITY_META[sv].label}
          </span>
        ))}
        <span>· 줄 앞 점 = 문제 있는 줄 (색은 가장 큰 문제) · 문제점에 마우스를 올리면 전체 설명</span>
      </div>
    </div>
  );
}
