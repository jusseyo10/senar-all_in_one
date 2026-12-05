"use client";

/**
 * Dev-engine architecture
 * 전투 엔진을 Micro-Op 데이터만으로 완전히 돌리기 위한 목표 구조 (2026-12-05 스레드에서 정한 수정사항 반영).
 * 읽기 전용 문서 페이지. 엔진 코드·DB 는 건드리지 않음.
 * 표시: 표시 없음 = 지금 엔진에 있는 것 / [추가] = 새로 넣을 것 / [수정] = 있지만 바꿀 것
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { loadHeroViews, SkillDetail, type HeroView, type SkillView, type ThirdCol } from "@/components/dev-skill-ops/DevSkillOpsWorkspace";
import type { Finding } from "@/components/dev-skill-ops/opsGapAnalyzer";
import { AlertTriangle, Check, Minus } from "lucide-react";
import { V3SkillDetail, decodeV3, v3Level } from "./V3SkillView";
import { OpTimingSection } from "./OpTimingSection";

/* ---------- 공통 조각 ---------- */
const ADD_BG = "#e4efff"; // 파스텔 파랑: 추가
const ADD_BD = "#9dbcf2";
const MOD_BG = "#fff3c9"; // 파스텔 노랑: 수정
const MOD_BD = "#e7c96a";

type Mark = "add" | "mod" | undefined;

function Tag({ m }: { m: Mark }) {
  if (!m) return null;
  const add = m === "add";
  return (
    <span
      className="inline-block align-middle ml-1.5 px-1.5 rounded text-[12px] font-bold"
      style={{ background: add ? ADD_BG : MOD_BG, border: `1px solid ${add ? ADD_BD : MOD_BD}`, color: "#1f2328" }}
    >
      {add ? "추가" : "수정"}
    </span>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="bg-white border border-[#d1d9e0] rounded-[14px] p-6 scroll-mt-4">
      <h2 className="text-[19px] font-bold text-[#17263d] mb-4">
        {n}. {title}
      </h2>
      <div className="text-[14px] leading-[1.75] text-[#1f2328] space-y-3">{children}</div>
    </section>
  );
}

function Table({ head, rows }: { head: string[]; rows: Array<{ cells: React.ReactNode[]; m?: Mark }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="text-left font-bold text-[#17263d] border-b-2 border-[#d1d9e0] px-2.5 py-2 whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-[#e6ebf1] align-top">
              {r.cells.map((c, j) => (
                <td key={j} className="px-2.5 py-2">
                  {c}
                  {j === 0 && <Tag m={r.m} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="font-mono text-[13px] bg-[#f4f6f9] border border-[#e6ebf1] rounded px-1">{children}</code>
);

/* ---------- 1. 모듈 구조도 (SVG) ---------- */
type Box = { id: string; x: number; y: number; w: number; h: number; title: string; sub: string; m?: Mark };
const BOXES: Box[] = [
  // 데이터
  { id: "db_stat", x: 20, y: 50, w: 185, h: 58, title: "영웅·형태 스탯 DB", sub: "기본 스탯 · 초월 표" },
  { id: "db_skill", x: 250, y: 50, w: 230, h: 58, title: "스킬 원문 · Micro-Op DB", sub: "raw · components · micro_ops" },
  { id: "db_eff", x: 570, y: 50, w: 190, h: 58, title: "효과 사전", sub: "버프·디버프 정의" },
  // 컴파일
  { id: "growth", x: 20, y: 170, w: 185, h: 58, title: "스탯 계산", sub: "lib/growth" },
  { id: "builder", x: 250, y: 170, w: 230, h: 58, title: "스킬 프로그램 빌더", sub: "Skill → Sub-macro → Micro", m: "mod" },
  { id: "watchb", x: 570, y: 170, w: 190, h: 58, title: "감시표 빌더", sub: "조건 발동 항목 모음", m: "add" },
  // 실행
  { id: "sched", x: 20, y: 300, w: 185, h: 58, title: "스케줄러", sub: "스킬 턴 → 기본 공격 2회" },
  { id: "deque", x: 250, y: 300, w: 230, h: 58, title: "행동 덱", sub: "Stage0 · Interrupt · Enqueue" },
  { id: "exec", x: 250, y: 410, w: 230, h: 58, title: "스킬 실행기", sub: "Sub-macro/Micro-op sequencer", m: "mod" },
  { id: "resolve", x: 250, y: 520, w: 230, h: 58, title: "판정기", sub: "피해 · 상태 · 회복 · 생존" },
  { id: "state", x: 20, y: 520, w: 185, h: 58, title: "유닛 상태", sub: "HP · 효과 · 카운터 · 쿨타임" },
  { id: "bus", x: 570, y: 520, w: 190, h: 58, title: "사건 방송", sub: "사망 · HP 넘어감 · 부활 …", m: "add" },
  { id: "cam", x: 570, y: 300, w: 190, h: 58, title: "감시표 (CAM)", sub: "tag 비교 → 검사 → SELECT", m: "add" },
  // 출력
  { id: "log", x: 790, y: 410, w: 170, h: 58, title: "전투 기록", sub: "로그 · 스냅샷" },
  { id: "mc", x: 790, y: 520, w: 170, h: 58, title: "몬테카를로", sub: "반복 전투 통계" },
];
const ARROWS: Array<{ from: string; to: string; label?: string; m?: Mark; via?: Array<[number, number]> }> = [
  { from: "db_stat", to: "growth" },
  { from: "db_skill", to: "builder" },
  { from: "db_eff", to: "builder" },
  { from: "db_skill", to: "watchb", m: "add" },
  { from: "growth", to: "state", via: [[125, 270], [125, 270]] },
  { from: "builder", to: "deque", label: "스킬 프로그램" },
  { from: "watchb", to: "cam", m: "add" },
  { from: "sched", to: "deque", label: "행동" },
  { from: "deque", to: "exec", label: "꺼내기" },
  { from: "exec", to: "resolve" },
  { from: "resolve", to: "state" },
  { from: "resolve", to: "bus", label: "사건", m: "add" },
  { from: "bus", to: "cam", m: "add" },
  { from: "cam", to: "deque", label: "SELECT", m: "add" },
  { from: "exec", to: "log" },
  { from: "log", to: "mc" },
];

function center(b: Box) {
  return { cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
}
function edgePoint(b: Box, tx: number, ty: number) {
  const { cx, cy } = center(b);
  const dx = tx - cx;
  const dy = ty - cy;
  if (dx === 0 && dy === 0) return { x: cx, y: cy };
  const sx = Math.abs(dx) / (b.w / 2);
  const sy = Math.abs(dy) / (b.h / 2);
  const s = Math.max(sx, sy);
  return { x: cx + dx / s, y: cy + dy / s };
}

function Diagram() {
  const byId = Object.fromEntries(BOXES.map((b) => [b.id, b]));
  const layers = [
    { y: 18, label: "데이터" },
    { y: 140, label: "컴파일 (전투 시작 전 1번)" },
    { y: 270, label: "실행 (전투 중)" },
  ];
  return (
    <svg viewBox="0 0 970 600" className="w-full h-auto border border-[#e6ebf1] rounded-xl bg-white">
      <defs>
        <marker id="arw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#57606a" />
        </marker>
        <marker id="arwB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#4a7bd0" />
        </marker>
      </defs>
      {layers.map((l) => (
        <text key={l.label} x={20} y={l.y + 14} fontSize="14" fontWeight="700" fill="#17263d">
          {l.label}
        </text>
      ))}
      <text x={790} y={384} fontSize="14" fontWeight="700" fill="#17263d">
        출력
      </text>
      <line x1={10} y1={130} x2={960} y2={130} stroke="#e6ebf1" />
      <line x1={10} y1={258} x2={960} y2={258} stroke="#e6ebf1" />
      {ARROWS.map((a, i) => {
        const A = byId[a.from];
        const B = byId[a.to];
        const ca = center(A);
        const cb = center(B);
        const p1 = edgePoint(A, cb.cx, cb.cy);
        const p2 = edgePoint(B, ca.cx, ca.cy);
        const add = a.m === "add";
        const mx = (p1.x + p2.x) / 2;
        const my = (p1.y + p2.y) / 2;
        return (
          <g key={i}>
            <line
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke={add ? "#4a7bd0" : "#57606a"}
              strokeWidth={add ? 2 : 1.5}
              strokeDasharray={add ? "6 4" : undefined}
              markerEnd={add ? "url(#arwB)" : "url(#arw)"}
            />
            {a.label &&
              (Math.abs(p1.y - p2.y) < 4 ? (
                <text x={mx} y={my - 8} fontSize="12.5" fill="#1f2328" textAnchor="middle">
                  {a.label}
                </text>
              ) : (
                <text x={mx + 6} y={my - 5} fontSize="12.5" fill="#1f2328">
                  {a.label}
                </text>
              ))}
          </g>
        );
      })}
      {BOXES.map((b) => {
        const fill = b.m === "add" ? ADD_BG : b.m === "mod" ? MOD_BG : "#ffffff";
        const stroke = b.m === "add" ? ADD_BD : b.m === "mod" ? MOD_BD : "#9aa5b1";
        return (
          <g key={b.id}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={10} fill={fill} stroke={stroke} strokeWidth={1.4} />
            <text x={b.x + 12} y={b.y + 24} fontSize="14.5" fontWeight="700" fill="#17263d">
              {b.title}
              {b.m && (
                <tspan fontSize="12" fontWeight="700" dx="6">
                  [{b.m === "add" ? "추가" : "수정"}]
                </tspan>
              )}
            </text>
            <text x={b.x + 12} y={b.y + 44} fontSize="13" fill="#1f2328">
              {b.sub}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- 구성요소 설명 ---------- */
const MODULES: Array<{ title: string; m?: Mark; role: string; io: string; now: string; todo?: string; code: string }> = [
  {
    title: "스탯 계산",
    role: "기본 스탯(0초월 값)에 초월·장비·펫·세트를 더해 전투 시작 스탯을 만든다.",
    io: "형태 스탯 DB → 유닛 상태의 공격력·방어력·생명력 등",
    now: "1·2·3·5·6초월 %는 floor(기본×(1+누적%)), 4초월 옵션은 고정값, 7~12초월은 공·방·생 +2%씩.",
    code: "lib/growth",
  },
  {
    title: "스킬 프로그램 빌더",
    m: "mod",
    role: "스킬 하나를 Skill Op → Sub-macro → Micro-Op 3단 트리로 만든다.",
    io: "micro_ops_json + 원문 → 실행 가능한 스킬 프로그램",
    now: "Micro-Op 를 옛 컴파일 칸(계수·해제 수 등)으로 번역해서 쓰고, 번역 못 하는 칸은 버려진다.",
    todo: "Micro-Op 를 번역하지 않고 그대로 실행 단위로 넘긴다. 다른 스킬을 부르는 줄은 내용을 복사하지 않고 호출 op 하나로 둔다.",
    code: "lib/simulator/compiler.ts",
  },
  {
    title: "감시표 빌더",
    m: "add",
    role: "조건으로 발동하는 실행 단위를 모두 모아 '사건 종류 → (유닛, 항목) 목록' 표를 만든다.",
    io: "각 유닛의 Micro-Op 중 triggerType 이 사건형인 것 → 감시표",
    now: "없음. 조건 발동이 세 군데(패시브 Enqueue op, heroHooks 하드코딩, 효과 op 등록부)에 흩어져 있다.",
    todo: "세 군데를 이 표 하나로 모은다. heroHooks 의 영웅별 if 문은 차례로 데이터 항목으로 옮긴다.",
    code: "새 파일 (예: lib/simulator/watchTable.ts)",
  },
  {
    title: "스케줄러",
    role: "다음에 누가 무엇을 할지 정한다. 순서는 스킬 턴(아군·적군 번갈아) → 기본 공격 2회(속도순).",
    io: "예약 목록·AI 선택 → 행동 1개를 행동 덱에 넣음",
    now: "쿨타임 소모, 각성 게이지, 각성기 잠금 같은 '턴 비용'은 여기서만 처리한다.",
    code: "battleEngine.ts 메인 루프, pickSkillForSide, refillBasicQueue",
  },
  {
    title: "행동 덱",
    role: "행동 하나가 끝날 때까지 쓰는 덱. 앞에서 꺼내 실행하고, 실행 중 생긴 일을 앞이나 뒤에 넣는다.",
    io: "Stage0(행동 본체) · Interrupt(맨 앞) · Enqueue(맨 뒤)",
    now: "덱이 비면 행동이 끝난다(최대 60개). 주인이 죽으면 남은 Stage0·Enqueue 는 건너뛰고 Interrupt 는 실행한다.",
    code: "battleEngine.ts runSingleTurnQueue",
  },
  {
    title: "스킬 실행기 (Sub-macro/Micro-op sequencer)",
    m: "mod",
    role: "덱에서 꺼낸 스킬 프로그램을 그 순간의 상태로 펼쳐 실행한다.",
    io: "스킬 프로그램 → 판정기 호출, Interrupt 경계는 다시 덱 앞으로",
    now: "같은 macroGroupId 의 Pre 묶음은 끊김 없이 실행. 일반 스킬은 턴 시작 때 미리 펼치고, 훅이 부른 스킬은 그 자리에서 바로 실행한다.",
    todo: "일반이든 호출이든 항상 '덱에 넣고 → 꺼낼 때 펼치기'로 통일. 호출 깊이 제한(reactionDepth)을 건다.",
    code: "battleEngine.ts executeSkill, buildSkillMicroOps",
  },
  {
    title: "판정기",
    role: "피해·상태 효과·회복·보호막·생존 효과를 실제로 계산해 유닛 상태에 반영한다.",
    io: "실행 단위 1개 → 유닛 상태 변경 + 사건",
    now: "피해 계산 순서는 5절. 상태 효과는 확률·효과 적중/저항으로 판정한다.",
    todo: "상태가 바뀔 때마다 사건 방송에 알린다.",
    code: "formulas.ts computeSingleHitDamage 등, battleEngine.ts applyDamageToTargetWithSurvival",
  },
  {
    title: "유닛 상태",
    role: "전투 중 영웅 인스턴스. HP, 효과 목록(fifoMods), 쿨타임, 각성 게이지, 카운터 표를 가진다.",
    io: "판정기가 쓰고, 감시표가 카운터를 읽고 쓴다",
    now: "카운터 표 customCounters 에 Enqueue 누적 횟수와 전투당 발동 횟수가 있다.",
    todo: "라운드당 발동 횟수 카운터를 더하고 라운드가 바뀔 때 0 으로 되돌린다.",
    code: "battleEngine.ts UnitState",
  },
  {
    title: "사건 방송",
    m: "add",
    role: "상태 변화가 생길 때 사건 종류를 감시표 전체에 알린다.",
    io: "판정기·스케줄러의 사건 → 감시표",
    now: "지금은 사건마다 관련 유닛만 훑는다(시전자, 맞은 유닛). 전체 사망 방송은 하드코딩 훅에만 있다.",
    todo: "사건 목록은 3절. HP 조건 같은 상태는 '선을 넘는 순간'을 사건으로 바꿔 방송한다.",
    code: "새로 (battleEngine.ts 의 사망·피해·부활 처리 지점에서 호출)",
  },
  {
    title: "감시표 (CAM)",
    m: "add",
    role: "사건 종류(key)와 항목의 tag 를 비교해 맞는 항목만 검사하고, 통과하면 덱에 넣는다.",
    io: "사건 → 검사 → SELECT → 행동 덱",
    now: "비슷한 검사기 tryTriggerEnqueueOp 가 있지만 공격·기본 공격·스킬·피격 횟수 4가지만, 회복·보호막만 실행한다.",
    todo: "검사 순서와 규칙은 6절.",
    code: "battleEngine.ts tryTriggerEnqueueOp 를 일반화",
  },
];


/* ---------- 부족 패턴·문제 → 새 엔진에서 해결하는 요소 ---------- */
type Fix = { label: string; kind: "add" | "mod" | "data" };
const GAP_FIX: Record<string, Fix> = {
  G01: { kind: "mod", label: "조건부 추가 피해 op 실행 + requireTargetStatus" },
  G02: { kind: "add", label: "damage payload.hpRatioAmp" },
  G03: { kind: "add", label: "payload.perCount (개수·중첩 비례)" },
  G04: { kind: "add", label: "op.targetCondition (대상 수치 조건)" },
  G05: { kind: "mod", label: "requireTargetStatus 를 모든 op 에서 읽기" },
  G06: { kind: "mod", label: "on_stack_reached + stackName · stackMin" },
  G07: { kind: "add", label: "새 트리거 + 사건 방송 · 감시표" },
  G08: { kind: "add", label: "targetSelector prev_op_targets · exclude_prev · same_row_as_main" },
  G09: { kind: "add", label: "gauge_shift op" },
  G10: { kind: "add", label: "stat_mod payload.scaleFrom" },
  G11: { kind: "add", label: "modify_effect op" },
  G12: { kind: "add", label: "stackMode add_to_existing + cap" },
  G13: { kind: "mod", label: "macroCondition.roles[]" },
  G14: { kind: "add", label: "Skill Op castCondition" },
  G15: { kind: "add", label: "호출 op powerPct · maxChain" },
  G16: { kind: "mod", label: "targetSelector priority · excludeSelf · roles" },
  G17: { kind: "add", label: "buff_dispel excludeEffects" },
  G18: { kind: "add", label: "transform op + requiresForm" },
};
function fixOf(f: Finding): Fix {
  if (f.gapId && GAP_FIX[f.gapId]) return GAP_FIX[f.gapId];
  const t = f.title.replace(/^#\d+\s+/, "");
  if (/발동 조건이 글로만/.test(t)) {
    const d = f.detail || "";
    if (/(불사|권능|불굴)\s*발동/.test(d)) return { kind: "add", label: "트리거 on_survival_proc" };
    if (/부활/.test(d)) return { kind: "add", label: "트리거 on_revive" };
    if (/사망/.test(d)) return { kind: "add", label: "트리거 on_unit_death" };
    if (/(HP|생명력).*이하/.test(d)) return { kind: "mod", label: "트리거 on_hp_below (넘는 순간)" };
    if (/아군.*스킬/.test(d)) return { kind: "add", label: "트리거 on_ally_skill_count" };
    return { kind: "data", label: "글 조건을 트리거 tag 로 옮김" };
  }
  if (/라운드당 횟수/.test(t)) return { kind: "mod", label: "maxPerRound 칸 채움 + 라운드 카운터" };
  if (/전투당 횟수/.test(t)) return { kind: "data", label: "maxPerBattle 칸 채움" };
  if (/자신 사망 시/.test(t)) return { kind: "data", label: "트리거를 on_unit_death 등으로 고침" };
  if (/조건을 효과로/.test(t)) return { kind: "data", label: "op 고침: 조건은 requireTargetStatus 로" };
  if (/수치 상승이 별도/.test(t)) return { kind: "data", label: "별도 op 를 variants 로 합침" };
  if (/추가 피해|엔진 미실행/.test(t)) return { kind: "mod", label: "조건부 추가 피해 op 실행" };
  if (/op 없음|못 찾음/.test(t)) return { kind: "data", label: "빠진 op 채움" };
  return { kind: "data", label: t };
}
function FixList({ fs, hideOk }: { fs: Finding[]; hideOk?: boolean }) {
  if (!fs.length) return hideOk ? null : <span className="text-[12.5px]">지금 op 그대로</span>;
  const seen = new Map<string, Fix>();
  for (const f of fs) {
    const x = fixOf(f);
    seen.set(x.kind + x.label, x);
  }
  return (
    <div className="space-y-1 text-[12.5px] leading-snug">
      {[...seen.values()].map((x, i) => (
        <div key={i}>
          {x.kind === "data" ? <b>데이터 수정</b> : <Tag m={x.kind} />} <span className="ml-0.5">{x.label}</span>
        </div>
      ))}
    </div>
  );
}
function skillFixLevel(s: SkillView): "ok" | "data" | "engine" {
  const fs = [...s.ana.lines.flatMap((l) => l.findings), ...Object.values(s.ana.opFindings).flat()];
  if (!fs.length) return "ok";
  return fs.some((f) => fixOf(f).kind !== "data") ? "engine" : "data";
}
/** "[다른 스킬] 발동" 줄과, 그 아래 복사된 스킬 내용 줄(호출 op 안에 들어감) 찾기 */
const CALL_RE = /\[([^\]]+)\]\s*발동/;
function callInfo(s: SkillView, skillNames: string[]) {
  const callLine = new Map<number, string>();
  const covered = new Set<number>();
  let inCall = false;
  let sec = "";
  for (const l of s.ana.lines) {
    if (l.section !== sec) {
      sec = l.section;
      inCall = false;
    }
    if (l.isHeader) {
      inCall = false;
      continue;
    }
    const m = l.text.match(CALL_RE);
    const nm = m?.[1].replace(/\s+/g, "");
    if (nm && skillNames.some((x) => x.replace(/\s+/g, "") === nm && x !== s.row.name)) {
      callLine.set(l.idx, m![1]);
      inCall = true;
      continue;
    }
    if (inCall) {
      if (l.isNote) {
        covered.add(l.idx);
        if (/별개/.test(l.text)) inCall = false;
        continue;
      }
      covered.add(l.idx);
    }
  }
  return { callLine, covered };
}
/* ---------- 스킬별 검토 완료 (DB portal_meta + 저장소 seed/skill-review.seed.json, /api/skill-review) ---------- */
const OLD_REVIEW_KEY = "devEngineArch.skillReview.v1"; // 예전 브라우저 저장 위치(불러올 때 DB 로 옮김)
type ReviewMap = Record<string, boolean>;
function reviewKey(h: HeroView, form: string, s: SkillView, v3 = false) {
  return `${v3 ? "v3|" : ""}${h.id}|${form}|${s.row.slot}|${s.row.name}`;
}
function heroReviewState(h: HeroView, rv: ReviewMap, v3 = false): "done" | "partial" | "none" {
  let all = 0;
  let done = 0;
  for (const f of h.forms) for (const s of f.skills) {
    all++;
    if (rv[reviewKey(h, f.form, s, v3)]) done++;
  }
  if (all > 0 && done === all) return "done";
  return done > 0 ? "partial" : "none";
}
function ReviewIcon({ st }: { st: "done" | "partial" | "none" }) {
  if (st === "done")
    return (
      <span title="모든 스킬 검토 완료" className="w-5 h-5 rounded-full bg-[#1a7f37] flex items-center justify-center flex-none">
        <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />
      </span>
    );
  if (st === "partial")
    return (
      <span title="일부 스킬만 검토" className="w-5 h-5 flex items-center justify-center flex-none">
        <AlertTriangle className="w-5 h-5 text-[#1f2328] fill-[#f5c518]" strokeWidth={2} />
      </span>
    );
  return (
    <span title="검토 안 함" className="w-5 h-5 rounded-full bg-[#d0d7de] flex items-center justify-center flex-none">
      <Minus className="w-3.5 h-3.5 text-white" strokeWidth={3} />
    </span>
  );
}

function makeThird(skillNames: string[], review?: { isDone: (s: SkillView) => boolean; toggle: (s: SkillView) => void }): ThirdCol {
  const cache = new Map<string, ReturnType<typeof callInfo>>();
  const info = (s: SkillView) => {
    const k = String(s.row.id);
    if (!cache.has(k)) cache.set(k, callInfo(s, skillNames));
    return cache.get(k)!;
  };
  return {
    title: "새 엔진에서",
    render: (fs, line, s) => {
      const ci = info(s);
      if (line && ci.callLine.has(line.idx))
        return (
          <div className="space-y-1 text-[12.5px] leading-snug">
            <div>
              <Tag m="add" /> <span className="ml-0.5">호출 op: [{ci.callLine.get(line.idx)}] 전체 실행 (callSkill, separateCast)</span>
            </div>
            <FixList fs={fs.filter((f) => !/op 없음|못 찾음/.test(f.title))} hideOk />
          </div>
        );
      if (line && ci.covered.has(line.idx))
        return <span className="text-[12.5px]">호출된 스킬 안에서 실행 (복사본 op 는 지움)</span>;
      if (line?.isHeader && !fs.length) return null;
      return <FixList fs={fs} />;
    },
    badge: (s) => {
      const lv = skillFixLevel(s);
      const call = info(s).callLine.size > 0;
      const done = review?.isDone(s) || false;
      return (
        <>
          <span className="text-[13px] font-bold text-[#17263d]">
            {call || lv === "engine" ? "새 엔진 요소 사용" : lv === "data" ? "데이터 수정만" : "지금 op 그대로"}
          </span>
          {review && (
            <label
              className={`ml-2 flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer select-none text-[14px] font-bold ${
                done ? "border-[#1a7f37] text-[#1a7f37]" : "border-[#d1d9e0] text-[#17263d]"
              }`}
            >
              <input type="checkbox" checked={done} onChange={() => review.toggle(s)} className="w-4 h-4 accent-[#1a7f37] cursor-pointer" />
              검토 완료
            </label>
          )}
        </>
      );
    },
  };
}

function AllSkillsView() {
  const [heroes, setHeroes] = useState<HeroView[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState("");
  const [formIdx, setFormIdx] = useState(0);
  const [rv, setRv] = useState<ReviewMap>({});
  const [mode, setMode] = useState<"v3" | "db">("v3");
  const [diffOnly, setDiffOnly] = useState(false);
  const [rvErr, setRvErr] = useState("");
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/skill-review", { cache: "no-store" });
        const j = (await res.json()) as { data?: ReviewMap; db?: ReviewMap };
        if (!res.ok || !j.data) throw new Error("load");
        let map = j.data;
        // 예전(브라우저 저장) 체크 기록이 있으면 DB 로 한 번 옮김
        let old: ReviewMap = {};
        try {
          old = JSON.parse(localStorage.getItem(OLD_REVIEW_KEY) || "{}") || {};
        } catch {
          old = {};
        }
        const move = Object.fromEntries(Object.entries(old).filter(([k, v]) => v === true && !(k in (j.db || {}))));
        if (Object.keys(move).length) {
          const r = await fetch("/api/skill-review", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ set: move }),
          });
          if (r.ok) {
            map = { ...map, ...move };
            localStorage.removeItem(OLD_REVIEW_KEY);
          }
        }
        setRv(map);
      } catch {
        setRvErr("검토 기록을 불러오지 못했어요");
      }
    })();
  }, []);
  const setReview = (k: string, v: boolean) => {
    setRv((prev) => ({ ...prev, [k]: v }));
    fetch("/api/skill-review", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ set: { [k]: v } }),
    })
      .then((r) => {
        if (!r.ok) throw new Error("save");
        setRvErr("");
      })
      .catch(() => {
        setRv((prev) => ({ ...prev, [k]: !v }));
        setRvErr("검토 기록 저장 실패");
      });
  };
  useEffect(() => {
    loadHeroViews()
      .then((hs) => {
        setHeroes(hs);
        setSel((hs.find((h) => h.name === "태오") || hs[0])?.id || "");
      })
      .catch((e) => setErr(String(e?.message || e)));
  }, []);
  const stat = useMemo(() => {
    const c = { ok: 0, data: 0, engine: 0, all: 0 };
    for (const h of heroes || []) for (const f of h.forms) for (const s of f.skills) {
      c.all++;
      c[skillFixLevel(s)]++;
    }
    return c;
  }, [heroes]);
  const stat3 = useMemo(() => {
    const c = { ok: 0, data: 0, engine: 0, all: 0, same: 0 };
    for (const h of heroes || []) for (const f of h.forms) for (const s of f.skills) {
      const v = decodeV3(s, h.atk);
      c.all++;
      c[v3Level(v)]++;
      if (v.ops.length && [...v.diff.res.values()].every((d) => d.st === "same") && !v.diff.gone.length) c.same++;
    }
    return c;
  }, [heroes]);
  if (!heroes) return <p>{err ? `불러오기 실패: ${err}` : "스킬을 불러오는 중..."}</p>;
  const list = heroes.filter((h) => !q.trim() || h.name.includes(q.trim()));
  const hero = heroes.find((h) => h.id === sel) || null;
  const form = hero ? hero.forms[Math.min(formIdx, hero.forms.length - 1)] : null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <b>분해 보기</b>
        {([["v3", "새 분해기"], ["db", "예전 분해 (DB)"]] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setMode(k)}
            className={`px-3 py-1 rounded-lg text-[14px] border ${mode === k ? "border-[#17263d] font-bold" : "border-[#d1d9e0]"}`}
          >
            {l}
          </button>
        ))}
        {mode === "v3" && (
          <label className="ml-3 flex items-center gap-1.5 cursor-pointer select-none">
            <input type="checkbox" checked={diffOnly} onChange={(e) => setDiffOnly(e.target.checked)} className="w-4 h-4 cursor-pointer" />
            DB와 다른 점만
          </label>
        )}
      </div>
      {mode === "v3" ? (
        <p>
          새 분해기(스킬 구성 데이터 기준)로 나눈 결과예요. 전체 {stat3.all}개 스킬 중 엔진에 이미 있는 칸만 쓰는 스킬 <b>{stat3.ok}</b>개, 원문에서 수치·효과를 못 찾아 확인이 필요한 스킬 <b>{stat3.data}</b>개,
          새 엔진 요소(<Tag m="add" /> 또는 <Tag m="mod" />)가 필요한 스킬 <b>{stat3.engine}</b>개예요. DB에 저장된 op 와 완전히 같은 스킬은 {stat3.same}개예요.
          왼쪽은 원문 한 줄, 오른쪽은 그 줄이 만든 op 이고, 같은 대상·조건 줄은 한 묶음으로 보여 줘요. 검토 완료 체크는 새 분해 기준으로 따로 저장돼요.
        </p>
      ) : (
      <p>
        전체 {stat.all}개 스킬의 모든 줄을 위 구조로 표현할 수 있어요. 지금 op 그대로 되는 스킬 <b>{stat.ok}</b>개, 데이터(op)만 고치면 되는 스킬{" "}
        <b>{stat.data}</b>개, 새 엔진 요소(<Tag m="add" /> 또는 <Tag m="mod" />)를 쓰는 스킬 <b>{stat.engine}</b>개이고, 표현할 수 없는 줄은 0개예요.
        아래 표는 Dev-스킬 ops 분리 탭과 같은 양식이고, 오른쪽 칸만 &quot;문제점&quot; 대신 &quot;새 엔진에서 무엇으로 표현하는지&quot;를 보여줘요.
      </p>
      )}
      {rvErr && <p className="font-bold text-[#cf222e]">{rvErr}</p>}
      <div className="flex gap-4 items-start">
        <div className="w-[240px] flex-none sticky top-4 bg-white border border-[#d1d9e0] rounded-xl overflow-hidden">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="영웅 이름"
            className="w-full px-3 py-2 text-[14px] border-b border-[#d1d9e0] focus:outline-none"
          />
          <div className="max-h-[720px] overflow-y-auto">
            {list.map((h) => (
              <button
                key={h.id}
                onClick={() => {
                  setSel(h.id);
                  setFormIdx(0);
                }}
                className={`w-full text-left flex items-center gap-2 px-2.5 py-1.5 text-[14px] border-b border-[#eef1f5] ${
                  h.id === sel ? "bg-[#eef4fc] font-bold" : "hover:bg-[#f6f8fa]"
                }`}
              >
                <span className="w-11 h-11 rounded-lg overflow-hidden flex-none bg-[#eef2f7]">
                  {h.img && <img src={h.img} alt="" className="w-full h-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15.5px]">{h.name}</span>
                <ReviewIcon st={heroReviewState(h, rv, mode === "v3")} />
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-4" style={{ zoom: 1.15 }}>
          {hero && hero.forms.length > 1 && (
            <div className="flex gap-1.5">
              {hero.forms.map((f, i) => (
                <button
                  key={f.form}
                  onClick={() => setFormIdx(i)}
                  className={`px-3 py-1 rounded-lg text-[14px] border ${i === formIdx ? "border-[#17263d] font-bold" : "border-[#d1d9e0]"}`}
                >
                  {f.form}
                </button>
              ))}
            </div>
          )}
          {form && hero && mode === "v3" &&
            form.skills.map((s) => {
              const k = reviewKey(hero, form.form, s, true);
              const done = !!rv[k];
              const oldDone = !!rv[reviewKey(hero, form.form, s)];
              return (
                <div key={s.row.id}>
                  <V3SkillDetail
                    s={s}
                    attackType={hero.atk}
                    diffOnly={diffOnly}
                    badge={
                      <span className="flex items-center gap-2">
                        {oldDone && !done && <span>예전 분해에서 검토함</span>}
                        <label
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer select-none text-[14px] font-bold ${
                            done ? "border-[#1a7f37] text-[#1a7f37]" : "border-[#d1d9e0] text-[#17263d]"
                          }`}
                        >
                          <input type="checkbox" checked={done} onChange={() => setReview(k, !done)} className="w-4 h-4 accent-[#1a7f37] cursor-pointer" />
                          검토 완료
                        </label>
                      </span>
                    }
                  />
                  <HardcodeBox hero={hero.name} slot={String((s.row as any).slot || "")} />
                </div>
              );
            })}
          {form && mode === "db" && (() => {
            const third = makeThird(
              form.skills.map((x) => String(x.row.name)),
              hero ? {
                isDone: (x) => !!rv[reviewKey(hero, form.form, x)],
                toggle: (x) => {
                  const k = reviewKey(hero, form.form, x);
                  setReview(k, !rv[k]);
                },
              } : undefined,
            );
            return form.skills.map((s) => (
              <div key={s.row.id}>
                <SkillDetail s={s} third={third} />
                {hero && <HardcodeBox hero={hero.name} slot={String((s.row as any).slot || "")} />}
              </div>
            ));
          })()}
        </div>
      </div>
    </div>
  );
}

/* ---------- 페이지 ---------- */

/* ---------- 11. 방호 대상 배정 ---------- */
function GuardSection() {
  return (
    <>
      <p>
        방호는 전투 시작 때 한 번 대상을 정해요. 방호자마다 따로 고르지 않고, 편 전체를 한 번에 배정해야 규칙이 맞아요.
      </p>
      <Table
        head={["규칙", "내용", "지금 엔진"]}
        rows={[
          {
            m: "mod",
            cells: [
              <b key="a">고르는 순서</b>,
              "진형 번호가 앞인 방호자부터 대상을 고른다",
              "편성 배열 순서대로 돎 (진형 번호 순서와 같은지 보장 없음)",
            ],
          },
          {
            cells: [
              <b key="a">대상 중복 금지</b>,
              "이미 방호받는 대상은 다른 방호자가 고르지 않는다. 한 대상당 방호자 1명",
              "있음 (이미 방호받으면 건너뜀)",
            ],
          },
          {
            m: "add",
            cells: [<b key="a">리 (각성)</b>, "후열 중 무작위 2명", "없음"],
          },
          {
            m: "mod",
            cells: [<b key="a">토미오카 기유</b>, "남은 후열 만능형 중 최대 2명", "남은 후열 만능형 전원 (2명 제한 없음)"],
          },
          {
            cells: [<b key="a">라드그리드</b>, "남은 후열 만능형", "있음 (하드코딩)"],
          },
          {
            m: "add",
            cells: [<b key="a">헬레니아</b>, "원문 대상 규칙대로", "없음"],
          },
          {
            cells: [
              <b key="a">재방호 없음</b>,
              "방호자가 대신 받은 피해는 다시 방호되지 않는다 (기유가 리에게 방호받아도, 기유가 대신 받는 피해는 리가 막지 않음)",
              "같음",
            ],
          },
          {
            cells: [
              <b key="a">방호 효과</b>,
              "대상 피해 35% 를 방호자가 대신 받고, 그 피해는 50% 더 줄어듦. 방호받는 대상은 링크 불가",
              "같음",
            ],
          },
        ]}
      />
      <p>
        <b>예:</b> 리가 1번, 기유가 2번, 후열에 만능형 2명과 다른 형 1명. 리가 먼저 후열에서 무작위 2명을 고르고(기유와 만능형 1명이 뽑힐 수 있음), 기유는
        남은 만능형 1명만 방호해요. 그래서 후열 4명 모두 방호받을 수 있는 편성인데도 1명이 빠질 수 있어요.
      </p>
      <p>
        <b>새 엔진:</b> 방호는 <Code>guard_assign</Code> op <Tag m="add" /> 하나로 적어요. 칸은 대상 후보(후열, 만능형 등), 최대 수, 고르는 법(앞에서부터 /
        무작위)이고, 전투 시작 단계에서 모든 방호자의 op 를 진형 번호 순으로 모아 한 번에 배정해요.
      </p>
    </>
  );
}

/* ---------- 12. 엔진 검토 ---------- */
type Q = { area: string; now: string; ask: string; m?: Mark; ans?: string };
const REVIEW: Array<{ group: string; items: Q[] }> = [
  {
    group: "A. 턴과 시간",
    items: [
      { area: "행동 순서", now: "스킬 턴(양 편 번갈아 1명) 다음에 기본 공격 2번. 기본 공격 순서는 양 편을 섞은 속도 순, 속도가 같으면 무작위", ask: "인게임도 스킬 1번 뒤 기본 공격 2번이 맞나요? 속도 같을 때 무작위가 맞나요?", ans: "맞음" },
      { area: "쿨타임 단위", now: "초 단위. 스킬 턴 5.5초, 기본 공격 3초, 건너뛰기 0.1초씩 시간이 흐른 것으로 셈", ask: "쿨타임이 실제로 초 단위인가요, 턴 단위인가요? 5.5초 / 3초 값의 근거가 있나요?", ans: "영웅·컷신·스킨마다 달라 측정이 어려워 근사한 값" },
      { area: "지속 턴 감소", now: "버프·디버프 지속과 지속 피해·지속 회복은 그 효과를 가진 영웅 자신의 기본 공격 차례에만 줄고 터짐", ask: "지속 턴이 '자기 차례'에 주나요, 스킬 턴마다 주나요? 지속 피해가 터지는 시점도 같은가요?", ans: "자기 기본 공격 차례에 줄고, 지속 피해도 그때 터짐. 엔진과 같음" },
      { area: "각성 게이지", now: "스킬 +45, 기본 공격 +15 만. 맞을 때는 안 오름 (하연 사망 시 +11 만 하드코딩)", ask: "피격·아군 사망으로 게이지가 오르나요? 수치가 맞나요?", m: "mod", ans: "기본 스킬 +45, 기본 공격 +15(반격 포함). 영웅별 조건 증가(하연·파이·동영)와 피격 시 증가(아리스·기유)는 따로 있음. 반격 +15 는 엔진에 없음" },
      { area: "각성기 잠금", now: "각성기를 쓰면 그 편은 스킬 턴 2번 동안 각성기 못 씀", ask: "잠금 길이 2턴이 맞나요?", ans: "맞음" },
      { area: "시간 초과", now: "210초 또는 300턴. 살아 있는 수가 많은 편 승, 같으면 남은 생명력 % 비교", ask: "인게임 시간 초과 판정 기준이 이게 맞나요?", m: "mod", ans: "길드전(3대3) 210초, 결투장(5대5) 300초. 300턴 기준은 모름. 결투장 300초는 엔진에 없음" },
      { area: "첫 턴", now: "전투 시작 패시브는 진형 번호 순 → 선공 편부터 적용", ask: "양 편 개전 패시브 적용 순서가 선공 편부터인가요?", ans: "맞음" },
    ],
  },
  {
    group: "B. 피해 판정",
    items: [
      { area: "방어력", now: "피해 배수 = 467 / (방어력 + 467). 방어 무시 최대 95%", ask: "상수 467 과 95% 상한이 맞나요?", ans: "467 은 다른 개발자 실측값" },
      { area: "빗나감", now: "빗나가도 0 이 아니라 0.8배, 우위 빗나감은 0.6배. 빗나감과 막기가 같이 걸릴 수 있음", ask: "빗나감이 피해 0 인가요, 감소인가요? 막기와 겹치나요?", ans: "빗나감 0.8, 우위 0.6(수정함). 막기와 겹칠 수 있음" },
      { area: "막기", now: "0.5배. 치명타와 막기가 같이 뜨면 둘 다 취소", ask: "막기 0.5배, 치명타와 상쇄가 맞나요?", ans: "0.5배. 치명타와 같이 뜨면 둘 다 취소되어 일반 피해. 엔진과 같음" },
      { area: "치명타 피해", now: "배수 = (치명타 피해 − 탄성) / 100, 최소 1배", ask: "탄성이 치명타 피해에서 그대로 빠지나요?", ans: "맞음" },
      { area: "약점", now: "1.3배 + 약점 피해 증가", ask: "약점 기본 1.3배가 맞나요?" },
      { area: "수면", now: "수면 중인 대상은 무조건 치명타", ask: "인게임 규칙이 맞나요?", ans: "맞음" },
      { area: "기본 공격 피해 증가", now: "기본 공격 피해 증가는 대상이 버프를 가지고 있을 때만 적용", ask: "조건 없이 적용인가요, 일부 영웅 효과만 그런가요?", m: "mod", ans: "질문: 누구 효과인가 → 이 스탯을 주는 영웅이 없음(코드만 남은 칸). 지움 대상" },
      { area: "곱하는 순서", now: "방어 × 주는 피해 × 취약 × 증폭 × 받는 피해 감소 × 조건부 × 적중 결과", ask: "주는 피해 증가와 취약이 서로 곱인가요, 더함인가요?", ans: "곱셈 맞음" },
      { area: "축복", now: "한 번에 받는 피해를 최대 생명력의 비율로 자름", ask: "축복 상한이 한 타격 단위인가요, 한 스킬 단위인가요?", ans: "타격 단위. 3타 스킬을 축복 25% 영웅이 맞으면 최대 75%. 상한은 버림이라 25% 4타에도 생명력이 0 아래로 안 감. 엔진과 같음(타격마다 floor)" },
      { area: "관통", now: "관통이면 피해 면역과 피해 무효화를 모두 건너뜀", ask: "관통이 무효화도 뚫나요?", m: "mod", ans: "관통은 피해 면역만 무시, 피해 무효화는 못 뚫음(동영 2스 관통 예). 무효화가 면역보다 먼저 차감" },
    ],
  },
  {
    group: "C. 효과 적중과 지속 피해",
    items: [
      { area: "효과 확률", now: "기본 확률 × (1 + 효과 적용 증가) × (1 + (효과 적중 − 효과 저항) / 100), 0~100% 로 자름", ask: "효과 적중과 저항의 차이를 이렇게 쓰나요?", ans: "맞음" },
      { area: "출혈 중첩", now: "출혈 1개 더할 때마다 +30%, 최대 5개", ask: "중첩 규칙과 최대 개수가 맞나요?", ans: "맞음" },
      { area: "중독·맹독·괴사 상한", now: "한 번 터질 때 공격력 150% 를 넘지 않음", ask: "이 상한이 있나요?", ans: "부가효과 상세에 적힌 대로(중독·극독 공격력 150%). 괴사는 DB 에 없는 효과, 엔진 코드에만 이름이 남음" },
      { area: "지속 피해 계산", now: "방어력·주는 피해·취약·받는 피해 감소를 모두 거침", ask: "지속 피해가 방어력을 무시하나요?" },
      { area: "지속 피해 수", now: "한 대상에 지속 피해 3종까지만", ask: "근거가 없어 보여요. 제한이 있나요?", m: "mod", ans: "따로 적힌 게 없으면 제한 없음. 엔진은 홍염 1개·화상 3개·중독 3개로 막고 있음" },
      { area: "면역", now: "지속 피해가 면역을 뚫음", ask: "면역 중에도 이미 걸린 지속 피해가 들어가나요?", m: "mod", ans: "면역을 뚫는 건 관통뿐. 출혈은 관통 피해라 뚫음. 엔진은 지속 피해가 모두 면역을 뚫음" },
    ],
  },
  {
    group: "D. 생존 효과",
    items: [
      { area: "발동 순서", now: "권능 → 부활 → 불사 → 불굴", ask: "여러 개 있을 때 이 순서가 맞나요?", ans: "맞음" },
      { area: "권능", now: "권능이 터진 스킬의 남은 타격도 모두 막음", ask: "남은 타격까지 막나요, 그 한 타격만 막나요?", ans: "남은 타격까지 다 막음. 엔진과 같음" },
      { area: "처형·즉사", now: "권능·부활·불사·불굴을 모두 뚫음 (권능은 쓴 것으로 셈)", ask: "즉사가 부활을 막나요? 권능을 소모하나요?", m: "mod", ans: "부활은 안 막음. 처형으로 죽어도 부활·불사·불굴로 살 수 있음. 이미 불사 상태면 다음 단계(불굴 가능하면 불굴, 불굴 상태면 사망). 권능은 소모되고 부활 뒤엔 없어짐. 엔진은 처형이 불사·불굴을 뚫음" },
      { area: "해제 예외", now: "버프 해제로 면역·무효화·권능은 안 지워짐", ask: "해제 불가 효과 목록이 이게 전부인가요?", ans: "맞음" },
      { area: "위기 패시브", now: "생명력 50% 이하 1회 패시브는 행동이 끝난 뒤 속도 순으로 검사", ask: "행동 중간(타격마다)에 바로 터지나요, 행동이 끝난 뒤인가요?", ans: "행동이 끝난 뒤 발동. 엔진과 같음" },
    ],
  },
  {
    group: "E. 링크와 반격",
    items: [
      { area: "링크", now: "피해의 80% 를 링크된 아군 수로 나눠 받고, 주 대상도 한 몫만 받음", ask: "80% 와 나누는 방식이 맞나요?", ans: "타수마다 나눔. 링크 피해도 적중·피격 판정(오라·감전 발동). 상태이상 피해는 안 나눔, 링크로 받은 피해는 다시 안 나눔, 관통 아님(피해 면역 대상은 안 받음). 80% 수치는 아직 미확인" },
      { area: "무효화와 방호", now: "주 대상이 무효화·면역으로 막으면 방호자에게도 안 넘어감", ask: "이때 방호자는 피해를 안 받나요?", ans: "무효화로 막힌 피해는 0 이라 방호·링크로 넘길 피해가 없음. 링크 대상에는 적중·피격 판정 자체가 없고(오라·무효화 차감 없음), 무효화는 각자 자기가 피격될 때만 줄어듦. 무효화로 막힌 주 대상도 직접 피해를 안 받았으니 적중 시 효과(감전·오라 등)가 안 터지고 피격 횟수만 셈. 엔진과 같음" },
      { area: "반격 확률", now: "기본 0%. 행동 제어 중이면 반격 못 함. 공격자가 위장 중이면 반격 안 됨", ask: "반격 규칙이 맞나요?", ans: "맞음" },
      { area: "반격 수", now: "여러 명이 터지면 무작위 1명, 한 행동에 편당 1번, 행동이 끝난 뒤", ask: "여러 명 동시에 반격하나요?", ans: "여러 명이 반격 가능해도 무작위 1명만. 엔진과 같음" },
    ],
  },
  {
    group: "F. 대상 선택",
    items: [
      { area: "단일 대상", now: "무작위인데 전열 가중치 2.2배", ask: "전열 우선 정도의 근거가 있나요?", ans: "전열 가중치는 있으나 값은 모름. 나중에 실제 통계와 비교" },
      { area: "도발·위장", now: "도발·집중 대상 먼저. 위장은 대상에서 빠지고, 모두 위장이면 다시 들어감", ask: "맞나요?", ans: "맞음" },
      { area: "생명력 낮은 대상", now: "불사·면역 중인 대상은 '생명력 가장 낮은' 고르기에서 뺌", ask: "인게임도 빼나요?", ans: "맞음(약점 공격 대상 고를 때 불사·면역은 빠짐, 불굴은 안 빠짐). 엔진과 같음" },
      { area: "우위", now: "공격자 공격력이 대상보다 낮으면 빗나감", ask: "우위 판정 기준이 공격력 비교인가요?", ans: "맞음. 반드시 초과해야 함(공격력 같으면 서로 우위 없음). 엔진과 같음" },
      { area: "적중 횟수 셈", now: "'N회 적중당할 시'를 행동 1번에 1회로 셈 (타격 수 아님)", ask: "여러 번 때리는 스킬은 타격 수만큼 세나요?", m: "mod", ans: "적중 = 행동 1번에 1회(5타 스킬도 1회), 피격 = 타수마다. 엔진의 행동 단위 셈은 맞음. 라드그리드 카운터(맞은 아군마다 +1, 자신 포함)는 자신 제외·행동당 1회로 수정" },
    ],
  },
  {
    group: "G. 버프 겹침",
    items: [
      { area: "같은 스탯", now: "같은 스탯의 상시 버프는 큰 값 하나만", ask: "다른 영웅이 준 같은 스탯 버프도 큰 값만 남나요?", m: "mod", ans: "이름이 달라도 같은 스탯은 큰 값만(선란 물공 증가 + 여포 용이무모 → 용이무모만). 상시와 턴제처럼 특성이 다르면 같이 적용, 중첩형도 따로. 엔진은 상시는 영웅·효과 묶음마다 따로 더하고 턴제는 모두 더함" },
      { area: "공격 종류", now: "물리 영웅은 마법 공격력 버프를 안 받고, 반대도 같음", ask: "맞나요?", ans: "맞음" },
    ],
  },
  {
    group: "H. 전투 AI",
    items: [
      { area: "스킬 고르기", now: "예약이 없으면 각성기 > 회복·부활·해제 > 무작위. 회복은 아군 생명력 70% 이하일 때", ask: "인게임 자동 전투 우선순위가 이게 맞나요?", m: "mod", ans: "맞음" },
    ],
  },
  {
    group: "I. 하드코딩·미구현",
    items: [
      { area: "방호", now: "리·헬레니아 없음, 기유 2명 제한 없음 (11절)", ask: "11절 규칙으로 고치면 되나요?", m: "mod", ans: "11절 규칙대로: 진형 번호 순, 한 대상당 방호자 1명, 리 후열 무작위 2명, 기유 남은 후열 만능형 최대 2명. 방호도 타수마다 적중·피격 판정, 상태이상 피해는 대신 안 받음, 방호로 받은 피해는 다시 방호 안 됨" },
      { area: "위기 회복", now: "유이·하연·라드그리드 모두 자신만 25% 회복 + 보호막 20% 로 같은 코드", ask: "세 영웅 원문이 서로 다른데 따로 처리해야 하죠?", m: "mod", ans: "하연: 자신 생명력 50% 이하로 내려갈 때 패시브 전체가 전투당 1회, 대상은 모든 아군(하연 최대 생명력 기준 회복, 2초월 보호막). 유이·라드그리드는 아직" },
      { area: "행동 제어 즉시 해제", now: "윤건·겔리두스·아리스·루디·기유·유이: 전투당 1회, 행동 제어를 받은 행동이 끝날 때 해제", ask: "해제 시점이 걸리는 즉시인가요, 자기 차례인가요?", ans: "애매함. 윤건 2스 뒤 아일린 사망 시 스킬로 감전 → 연쇄 스킬 전에 해제가 걸려 연쇄가 나감. 앞 행동 정산 뒤 터지는 느낌도 있어 중간 시점을 찾아야 함" },
      { area: "라드그리드 고정 피해", now: "아군이 5회 적중당하면 적 3명에게 1,485 관통 고정 피해", ask: "고정 피해 수치가 성장에 따라 바뀌나요?" },
      { area: "여포·젠이츠", now: "대상 생명력 45% 이하일 때 추가 효과", ask: "45% 기준이 맞나요?", m: "mod", ans: "없는 효과. 지움 대상" },
      { area: "부활 스킬", now: "부활 스킬이 동작 안 함 (엔진 문서 12절)", ask: "수정 대상 맞나요?", m: "mod" },
      { area: "펫 응원", now: "대부분 적용 안 됨", ask: "수정 대상 맞나요?", m: "mod" },
      { area: "미파싱 효과", now: "즉사·중독·침묵·도발 등 일부 효과 원문을 못 읽음", ask: "수정 대상 맞나요?", m: "mod" },
    ],
  },
];

function ReviewSection() {
  return (
    <>
      <p>
        엔진 코드에서 인게임 규칙을 추정해 넣은 곳을 모았어요. 오른쪽 질문에 답을 주시면 맞는 것은 그대로 두고, 다른 것은 <Tag m="mod" /> 로 고칠 목록에 넣을게요.
      </p>
      {REVIEW.map((g) => (
        <div key={g.group}>
          <h3 className="text-[15.5px] font-bold text-[#17263d] mt-4 mb-1.5">{g.group}</h3>
          <Table
            head={["항목", "지금 엔진", "확인할 점", "내 코멘트"]}
            rows={g.items.map((q) => ({
              m: q.m,
              cells: [
                <b key="a">{q.area}</b>,
                q.now,
                q.ans ? (
                  <span key="q">
                    <b>답 받음</b> {q.ans}
                  </span>
                ) : (
                  q.ask
                ),
                <CommentBox key="c" k={qKey(g.group, q.area)} />,
              ],
            }))}
          />
        </div>
      ))}
    </>
  );
}



/* ---------- 사용자 검토 코멘트 (12절·13절, DB portal_meta review_comment_v1 + seed/review-comment.seed.json) ---------- */
type CommentCtx = { map: Record<string, string>; set: (k: string, v: string) => void; err: string };
const CommentContext = createContext<CommentCtx>({ map: {}, set: () => {}, err: "" });
function useCommentStore(): CommentCtx {
  const [map, setMap] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  useEffect(() => {
    fetch("/api/review-comment", { cache: "no-store" })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j: j as { data?: Record<string, string> } })))
      .then(({ ok, j }) => {
        if (!ok || !j?.data) throw new Error("load");
        setMap(j.data);
      })
      .catch(() => setErr("코멘트를 불러오지 못했어요"));
  }, []);
  const set = (k: string, v: string) => {
    setMap((prev) => ({ ...prev, [k]: v }));
    fetch("/api/review-comment", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set: { [k]: v } }) })
      .then((r) => {
        if (!r.ok) throw new Error("save");
        setErr("");
      })
      .catch(() => setErr("코멘트 저장 실패"));
  };
  return { map, set, err };
}
function CommentBox({ k }: { k: string }) {
  const { map, set } = useContext(CommentContext);
  const saved = map[k] || "";
  const [v, setV] = useState(saved);
  const [state, setState] = useState<"" | "saving" | "saved">("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setV(saved), [saved]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(34, el.scrollHeight)}px`;
  }, [v]);
  const commit = () => {
    if (v === saved) return;
    set(k, v);
    setState("saved");
    setTimeout(() => setState(""), 1200);
  };
  return (
    <div className="relative">
      <textarea
        ref={ref}
        value={v}
        rows={1}
        onChange={(e) => {
          setV(e.target.value);
          setState("saving");
        }}
        onBlur={commit}
        placeholder="코멘트"
        className={`w-full min-w-[200px] resize-none rounded-md border px-2 py-1 text-[13.5px] leading-snug focus:outline-none focus:border-[#0969da] ${
          v.trim() ? "border-[#0969da] bg-[#f3f8ff]" : "border-[#d1d9e0] bg-white"
        }`}
      />
      {state === "saved" && <span className="absolute right-1.5 top-1 text-[11px] font-bold text-[#1a7f37]">저장됨</span>}
    </div>
  );
}
const qKey = (group: string, area: string) => `q|${group}|${area}`;
const hardKey = (x: { hero: string; slot: string; what: string }) => `hard|${x.hero}|${x.slot}|${x.what}`;
function CommentSummary() {
  const { map, err } = useContext(CommentContext);
  const [copied, setCopied] = useState(false);
  const rows: Array<[string, string]> = [];
  for (const g of REVIEW) for (const q of g.items) {
    const c = (map[qKey(g.group, q.area)] || "").trim();
    if (c) rows.push([`[12절] ${g.group} / ${q.area}`, c]);
  }
  for (const x of HARD) {
    const c = (map[hardKey(x)] || "").trim();
    if (c) rows.push([`[13절] ${x.hero} / ${x.what}`, c]);
  }
  const text = rows.map(([a, b]) => `${a}\n${b}`).join("\n\n");
  return (
    <div className="rounded-xl border border-[#d1d9e0] bg-white px-4 py-3 space-y-2">
      <div className="flex items-center gap-3">
        <b className="text-[#17263d]">내 코멘트 {rows.length}개</b>
        {rows.length > 0 && (
          <button
            onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
            className="px-2.5 py-0.5 rounded-md border border-[#d1d9e0] text-[13px] font-bold hover:bg-[#f6f8fa]"
          >
            {copied ? "복사됨" : "전체 복사"}
          </button>
        )}
        {err && <span className="font-bold text-[#cf222e]">{err}</span>}
      </div>
      <p>12절·13절 표의 맨 오른쪽 칸에 쓰면 칸을 벗어날 때 저장돼요. 다 쓰고 Claude 에게 &quot;코멘트 봐줘&quot; 라고 하면 읽고 판단해요.</p>
    </div>
  );
}

/* ---------- 엔진 하드코딩 점검 (heroHooks·battleEngine 영웅 이름 분기) ---------- */
type HV = "ok" | "diff" | "none";
type Hard = { hero: string; slot: string; what: string; text: string; v: HV };
const HARD: Hard[] = [
  { hero: "카마도 탄지로", slot: "passive", what: "전투 시작: 공격형 아군 지연 버프 [2턴]", text: "아군(공격형) 지연 버프 [2턴]", v: "ok" },
  { hero: "카마도 탄지로", slot: "passive", what: "6초월 전투 시작 / 불굴 발동 시 내비치는 세계(관통·약공 100%), 불굴 시 치피 49% [3턴]", text: "같음", v: "ok" },
  { hero: "카마도 탄지로", slot: "skill2", what: "대상 디버프 1개당 피해 배수 +4% (최대 8개)", text: "디버프 1개당 물리 공격력의 4% 추가 피해 (공격력 비례 가산이지 배수가 아님). 스킬1 '버프 1개당 9%'는 없음", v: "diff" },
  { hero: "카마도 탄지로", slot: "passive", what: "적군 사망 시 불굴 피격 횟수 +1 (2초월 +2)", text: "같음", v: "ok" },
  { hero: "루디", slot: "passive", what: "전투 시작: 전열 아군 링크 [3턴] + 모든 아군 방어력 24%", text: "6성 패시브에는 링크 없음 (각성 패시브만 링크 [2턴])", v: "diff" },
  { hero: "겔리두스", slot: "passive", what: "전투 시작: 모든 아군 효과 저항 30%", text: "원문에 없음 (원문은 모든 적군 효과 적용 확률 감소 20%, 2초월 26%)", v: "none" },
  { hero: "겔리두스", slot: "passive", what: "빙결 대상 피해 배수 +30%", text: "원문에서 못 찾음", v: "none" },
  { hero: "겔리두스", slot: "passive", what: "자신의 모든 공격 2회마다 적 3명 물공 60%·방어 65% + 빙극 75%", text: "같음", v: "ok" },
  { hero: "라드그리드", slot: "passive", what: "전투 시작 시 모든 아군에게 보호막 (라드그리드 최대 생명력 25%, 2턴)", text: "원문에 없음. 원문의 보호막은 '자신이 3회 적중당할 시 방어력 45%(강화 55%)' 와 6초월 후열 만능형 보호막뿐", v: "none" },
  { hero: "라드그리드", slot: "passive", what: "후열 만능형 방호 (이미 방호받는 대상은 건너뜀)", text: "원문 '아군 후열(만능형) 방호 [상시]' 와 같음. 대상 수·순서 규칙은 11절", v: "ok" },
  { hero: "라드그리드", slot: "passive", what: "아군이 맞을 때마다 카운터 +1, 5 가 되면 적 3명에게 1,485 관통 고정 피해 + 화상(35%, 2턴)", text: "피해·화상 값은 원문과 같음. 세는 법이 다름: 원문 규칙은 자신 제외, 한 행동이 아군 여러 명을 맞혀도 1회인데 엔진은 맞은 아군마다 +1, 라드그리드 자신도 셈", v: "diff" },
  { hero: "라드그리드", slot: "passive", what: "생명력 50% 이하가 되면 1회: 자신 최대 생명력 25% 회복 + 20% 보호막 (유이·하연과 같은 코드)", text: "원문에 없음", v: "none" },
  { hero: "토미오카 기유", slot: "passive", what: "고통 감내, 후열 만능형 전원 방호", text: "방호 최대 2명 (11절). 나무위키 설명: 고통 감내 = 최대 생명력 10% 이상 직접 피해의 75%를 5턴 나눠 받음, 방호 = 35% 대신 받고 50% 감소", v: "diff" },
  { hero: "하연", slot: "passive", what: "엄호 = 받는 피해 감소 10%", text: "엄호 63% = 자신이 기본 공격 시 아군 1명이 같은 대상을 기본 공격", v: "diff" },
  { hero: "하연", slot: "passive", what: "생명력 50% 이하 1회: 자신만 25% 회복 + 보호막 20%", text: "모든 아군 회복 22%, 2초월 모든 아군 보호막 25% [2턴]", v: "diff" },
  { hero: "하연", slot: "passive", what: "아무 유닛 사망 시 각성 게이지 +11 (모든 형태)", text: "각성 형태만 (아군·적 사망 시 11)", v: "diff" },
  { hero: "하연", slot: "passive", what: "권능 발동 시 생명력 교환 + 회복 불가·버프 차단 [2턴]", text: "같음", v: "ok" },
  { hero: "하연", slot: "skill2", what: "해제한 디버프 1개당 지속 회복 15% [3턴]", text: "6성 [2턴], 각성 [3턴]. DB op 에도 지속 회복이 있어 겹칠 수 있음", v: "diff" },
  { hero: "선란", slot: "passive", what: "우위·귀면 중첩·스킬 2회마다 우위 +1턴·부활 시 우위", text: "같음", v: "ok" },
  { hero: "밀리아", slot: "passive", what: "전투 시작: 마법형 아군 마법 공격력 20%", text: "원문에서 못 찾음", v: "none" },
  { hero: "밀리아", slot: "skill2", what: "방어 무시 +25%", text: "원문에 없음", v: "none" },
  { hero: "윤건", slot: "passive", what: "마법형 3명: 축복 25%, 치확·약공 50%, 보호막, 기본 공격 시 무효화 +1", text: "같음", v: "ok" },
  { hero: "윤건", slot: "passive", what: "2회 행동마다 적 3명 마공 75% + 대상 최대 생명력 22% 관통 (모든 형태)", text: "각성 75%/22%, 6성은 65%/18%", v: "diff" },
  { hero: "아일린", slot: "passive", what: "전투 시작: 모든 아군 물리 공격력 24%", text: "op 와 같은 칸(큰 값 25% 만 남음)", v: "ok" },
  { hero: "아일린", slot: "passive", what: "부활·불사 시 [청천벽력] 발동", text: "같음 (각성: 부활 시 청천벽력·진)", v: "ok" },
  { hero: "연희", slot: "passive", what: "전투 시작: 모든 적군 마법 취약 20%", text: "원문에 없음", v: "none" },
  { hero: "여포", slot: "passive", what: "공격형 3명 축복 25%, 기본 2회·스킬 1회마다 전체 45%", text: "같음", v: "ok" },
  { hero: "여포", slot: "passive", what: "용이무모: 물공 31%, 마공 -90%", text: "마공 -7%", v: "diff" },
  { hero: "여포", slot: "passive", what: "부활 시 쿨타임 초기화", text: "같음", v: "ok" },
  { hero: "여포", slot: "passive", what: "생명력 45% 이하 대상 피해 배수 +20%", text: "원문에서 못 찾음", v: "none" },
  { hero: "아가츠마 젠이츠", slot: "passive", what: "전투 시작 무효화 2회, 생명력 45% 이하 대상 피해 배수 +20%", text: "원문에서 못 찾음", v: "none" },
  { hero: "프레이야", slot: "passive", what: "무효화 3회, 2초월 신성 4중첩, 공격마다 신성 +1 (마공 5%/중첩)", text: "같음", v: "ok" },
  { hero: "코쵸우 시노부", slot: "passive", what: "중독 대상 피해 배수 +12%/중첩 (최대 40%)", text: "원문에서 못 찾음", v: "none" },
  { hero: "코쵸우 시노부", slot: "passive", what: "스킬 2회마다 기본 공격 연계 추격", text: "원문에서 못 찾음", v: "none" },
  { hero: "파이", slot: "passive", what: "화상·홍염 대상 피해 배수 +25%", text: "화상 대상 물공 70% 추가 피해(6성 패시브), 각성 스킬은 35%/70% 추가 피해 (공격력 비례 가산)", v: "diff" },
  { hero: "이브", slot: "passive", what: "화상·홍염 대상 피해 배수 +25%", text: "원문에 없음", v: "none" },
  { hero: "이브", slot: "passive", what: "권능 발동 시 아군 디버프 해제·물공 40% 회복·생명력 고정 [2턴]", text: "같음 (DB op 도 있어 겹칠 수 있음)", v: "ok" },
  { hero: "델론즈", slot: "passive", what: "생명력 50% 이하 1회 '강림': 물공 35%·무효화 2회, 이후 피해 배수 +25%·방무 20%", text: "원문에 없음 (각성 변신은 각성기)", v: "none" },
  { hero: "관우", slot: "skill2", what: "해제한 디버프가 있으면 모든 아군 지속 회복 15% [2턴]", text: "해제한 디버프 1개당 지속 회복. DB op 와 겹칠 수 있음", v: "diff" },
  { hero: "루시", slot: "skill2", what: "해제한 디버프가 있으면 모든 아군 지속 회복 15% [2턴]", text: "원문에 없음", v: "none" },
  { hero: "클레미스", slot: "skill1", what: "스킬 사용 후 모든 아군 쿨타임 -10초", text: "원문에서 못 찾음", v: "none" },
  { hero: "스쿨드", slot: "skill2", what: "스킬 사용 후 맞은 적 쿨타임 +10초", text: "마법 취약 대상 19초 [60%] (op 있음) → 겹침", v: "diff" },
  { hero: "바엘", slot: "skill1", what: "스킬 사용 후 맞은 적에게 최대 생명력 8% 고정 피해", text: "원문에 없음", v: "none" },
  { hero: "동영", slot: "skill1", what: "스킬 사용 후 자신 피해 증폭 18% [2턴]", text: "원문에 없음", v: "none" },
  { hero: "동영", slot: "passive", what: "적군 사망 시 불굴 횟수 +1 (2초월 +2)", text: "기본 +1, 6초월은 '아군 사망 시 +1' 추가 (2초월 증가는 없음)", v: "diff" },
  { hero: "아리스", slot: "skill2", what: "스킬2 후 모든 아군 보호막 최대 생명력 18%", text: "원문에 없음 (패시브는 스킬 1회마다 아군 전열 보호막 물공 45%/52%)", v: "none" },
  { hero: "아리스", slot: "awakening", what: "각성 패시브: 적 받는 회복량 감소 52%", text: "같음", v: "ok" },
  { hero: "유이", slot: "passive", what: "생명력 50% 이하 1회: 자신 25% 회복 + 보호막 20%", text: "원문에서 못 찾음", v: "none" },
  { hero: "유이", slot: "passive", what: "행동 제어 1회 즉시 해제", text: "확인 필요", v: "diff" },
];
const HARD_SKILL: Record<string, Record<string, string>> = {
  "카마도 탄지로": {
    "passive": "히노카미 카구라",
    "skill2": "히노카미 카구라 원무일섬"
  },
  "루디": {
    "passive": "6성 견고한 방패 / 각성 철옹의 방벽"
  },
  "겔리두스": {
    "passive": "얼음 여왕의 가호"
  },
  "라드그리드": {
    "passive": "준비된 병략"
  },
  "토미오카 기유": {
    "passive": "물의 호흡"
  },
  "하연": {
    "passive": "심연의 고행자",
    "skill2": "봉월문"
  },
  "선란": {
    "passive": "귀면무사"
  },
  "밀리아": {
    "passive": "광채의 수정비늘",
    "skill2": "수정의 숨결"
  },
  "윤건": {
    "passive": "신지의 관료"
  },
  "아일린": {
    "passive": "6성 포디나의 분노 / 각성 불꽃의 화신"
  },
  "연희": {
    "passive": "혜안"
  },
  "여포": {
    "passive": "초인적인 힘"
  },
  "아가츠마 젠이츠": {
    "passive": "번개의 호흡"
  },
  "프레이야": {
    "passive": "아름다운 지배자"
  },
  "코쵸우 시노부": {
    "passive": "벌레의 호흡"
  },
  "파이": {
    "passive": "6성 솟구치는 불꽃 / 각성 영원한 불꽃"
  },
  "이브": {
    "passive": "생명의 기원"
  },
  "델론즈": {
    "passive": "죽음의 경계"
  },
  "관우": {
    "skill2": "진두지휘"
  },
  "루시": {
    "skill2": "신내림"
  },
  "클레미스": {
    "skill1": "완벽한 함정"
  },
  "스쿨드": {
    "skill2": "성좌의 비밀"
  },
  "바엘": {
    "skill1": "은광의 여왕"
  },
  "동영": {
    "skill1": "황천의 숨결",
    "passive": "황천의 동행자"
  },
  "아리스": {
    "skill2": "끝내볼까?",
    "awakening": "위태로운 공존"
  },
  "유이": {
    "passive": "전장의 마에스트로"
  }
};
const SLOT_KO: Record<string, string> = { passive: "패시브", skill1: "스킬 1", skill2: "스킬 2", awakening: "각성기", basic: "기본 공격" };
const HV_META: Record<HV, { label: string; bg: string; bd: string }> = {
  ok: { label: "원문과 같음", bg: "#ffffff", bd: "#d1d9e0" },
  diff: { label: "원문과 다름", bg: MOD_BG, bd: MOD_BD },
  none: { label: "원문에 없음", bg: "#fde8ea", bd: "#f0a8b0" },
};
function HvTag({ v }: { v: HV }) {
  const m = HV_META[v];
  return (
    <span className="inline-block px-1.5 rounded text-[12px] font-bold whitespace-nowrap" style={{ background: m.bg, border: `1px solid ${m.bd}`, color: "#1f2328" }}>
      {m.label}
    </span>
  );
}

function HardcodeSection() {
  const heroes = [...new Set(HARD.map((h) => h.hero))];
  const cnt = (v: HV) => HARD.filter((h) => h.v === v).length;
  return (
    <>
      <p>
        엔진은 DB op 말고도 영웅 이름을 보고 직접 계산하는 코드(하드코딩)가 있어요. 이 부분은 op 가 없어서 14절 분해 칸에는 안 보이지만 전투에서는 계산돼요.
        코드에서 영웅 이름 분기를 모두 찾아 원문과 비교했어요. 전체 {HARD.length}개 중 원문과 같음 {cnt("ok")}개, 원문과 다름 {cnt("diff")}개, 원문에 없음 {cnt("none")}개예요.
      </p>
      <p>
        이 밖에 스킬 원문 글자를 직접 읽어 계산하는 규칙도 있어요: 처치 시 연속 발동(N% 위력), 처치 시 쿨타임 초기화, 현재 생명력 비례 피해량 증가, 즉시 처형, 치명타·약점 100% 추가, 관통. 이것도 op 칸이 아니라 원문 글자로 계산돼요.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            <tr>
              {["스킬", "엔진이 하는 일", "원문", "판정", "내 코멘트"].map((h) => (
                <th key={h} className="text-left font-bold text-[#17263d] border-b-2 border-[#8c959f] px-2.5 py-2 whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          {heroes.map((h) => {
            const xs = HARD.filter((x) => x.hero === h);
            return (
              <tbody key={h}>
                <tr>
                  <td colSpan={5} className="px-2.5 pt-4 pb-1.5 text-[15.5px] font-bold text-[#17263d] border-b-2 border-[#8c959f]">
                    {h}
                  </td>
                </tr>
                {xs.map((x, i) => (
                  <tr
                    key={i}
                    className={`align-top ${i === xs.length - 1 ? "border-b-[2.5px] border-[#57606a]" : "border-b border-[#e6ebf1]"}`}
                  >
                    <td className="px-2.5 py-2 min-w-[150px]">
                      <span className="font-bold">{SLOT_KO[x.slot] || x.slot}</span>
                      <br />
                      {HARD_SKILL[h]?.[x.slot] || ""}
                    </td>
                    <td className="px-2.5 py-2">{x.what}</td>
                    <td className="px-2.5 py-2">{x.text}</td>
                    <td className="px-2.5 py-2">
                      <HvTag v={x.v} />
                    </td>
                    <td className="px-2.5 py-2">
                      <CommentBox k={hardKey(x)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
      <p>
        <b>새 엔진:</b> 원문과 같은 줄은 op 로 옮기고 하드코딩을 지워요. 원문과 다르거나 없는 줄은 지우거나 원문대로 고쳐요(사용자 확인 후).
      </p>
    </>
  );
}

function HardcodeBox({ hero, slot }: { hero: string; slot: string }) {
  const xs = HARD.filter((h) => h.hero === hero && h.slot === slot);
  if (!xs.length) return null;
  return (
    <div className="mt-2 rounded-xl border border-dashed border-[#9aa7b4] bg-[#f8fafc] px-4 py-2.5 text-[14px]">
      <b className="text-[#17263d]">엔진이 op 없이 따로 계산하는 것 (하드코딩)</b>
      <ul className="mt-1 space-y-1">
        {xs.map((x, i) => (
          <li key={i} className="flex gap-2 items-start">
            <HvTag v={x.v} />
            <span>
              {x.what}
              {x.v !== "ok" && <span className="text-[#57606a]"> — 원문: {x.text}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function EngineArchitectureWorkspace() {
  const comments = useCommentStore();
  const toc = [
    ["arch", "전체 모듈 구조도"],
    ["modules", "구성요소"],
    ["program", "스킬 프로그램 구조 (Skill · Sub-macro · Micro)"],
    ["trigger", "발동 조건 (트리거)"],
    ["queue", "큐 형식"],
    ["damage", "피해 유형과 피해 계산 순서"],
    ["cam", "조건 발동과 감시표 (CAM)"],
    ["examples", "적용 예시"],
    ["fields", "Micro-Op 칸 확장"],
    ["order", "구현 순서"],
    ["guard", "방호 대상 배정"],
    ["review", "엔진 검토: 확인이 필요한 규칙"],
    ["hardcode", "엔진 하드코딩 점검"],
    ["all", "모든 스킬을 새 엔진으로"],
    ["timing", "발동 시점 검토"],
  ];
  return (
    <div className="space-y-5 pb-16">
      <div className="max-w-[1180px] mx-auto space-y-5">
      <header className="bg-white border border-[#d1d9e0] rounded-[14px] p-6">
        <h1 className="text-[22px] font-bold text-[#17263d]">Dev-engine architecture</h1>
        <p className="mt-2 text-[14.5px] leading-[1.75] text-[#1f2328]">
          전투 엔진을 Micro-Op 데이터만으로 완전히 돌리기 위한 목표 구조예요. 지금 엔진에 있는 부분 위에 이번에 정한 수정사항을 얹었어요.
          새로 넣을 부분은 <Tag m="add" />, 지금 있지만 바꿀 부분은 <Tag m="mod" /> 로 표시했고, 표시가 없는 부분은 지금 엔진에 있는 그대로예요.
        </p>
        <nav className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[14px]">
          {toc.map(([id, t], i) => (
            <a key={id} href={`#${id}`} className="text-[#0969da] hover:underline">
              {i + 1}. {t}
            </a>
          ))}
        </nav>
      </header>

      <Section id="arch" n={1} title="전체 모듈 구조도">
        <Diagram />
        <p>
          전투 한 번은 위에서 아래로 흘러요. 전투 시작 전에 컴파일 층이 스탯, 스킬 프로그램, 감시표를 한 번 만들어요. 그다음 실행 층에서
          스케줄러가 행동을 하나 고르고, 행동 덱이 그 행동을 끝까지 처리해요.
        </p>
        <p>
          핵심 고리는 <b>판정기 → 사건 방송 → 감시표 → 행동 덱</b>이에요. 무언가가 일어나면 그 사실을 방송하고, 그 사건을 기다리던 항목이
          덱에 들어가 같은 행동 안에서 처리돼요. 이 고리가 지금은 하드코딩 훅으로 흩어져 있고, 이번 구조에서 데이터로 만드는 부분이에요.
        </p>
      </Section>

      <Section id="modules" n={2} title="구성요소">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {MODULES.map((m) => (
            <div
              key={m.title}
              className="rounded-xl p-4 border"
              style={{
                borderColor: m.m === "add" ? ADD_BD : m.m === "mod" ? MOD_BD : "#d1d9e0",
              }}
            >
              <div className="text-[16px] font-bold text-[#17263d]">
                {m.title}
                <Tag m={m.m} />
              </div>
              <dl className="mt-2 grid grid-cols-[72px_1fr] gap-x-2 gap-y-1.5 text-[13.5px] leading-[1.65]">
                <dt className="font-bold">역할</dt>
                <dd>{m.role}</dd>
                <dt className="font-bold">입출력</dt>
                <dd>{m.io}</dd>
                <dt className="font-bold">지금</dt>
                <dd>{m.now}</dd>
                {m.todo && (
                  <>
                    <dt className="font-bold">바꿀 점</dt>
                    <dd>
                      <span style={{ background: m.m === "add" ? ADD_BG : MOD_BG }} className="rounded px-1">
                        {m.todo}
                      </span>
                    </dd>
                  </>
                )}
                <dt className="font-bold">코드</dt>
                <dd>
                  <Code>{m.code}</Code>
                </dd>
              </dl>
            </div>
          ))}
        </div>
      </Section>

      <Section id="program" n={3} title="스킬 프로그램 구조 (Skill · Sub-macro · Micro)">
        <p>
          스킬 하나는 3단 트리예요. 지금 엔진은 Macro(=같은 macroGroupId 묶음)와 Micro 2단이라서, 그 위에 스킬 전체를 나타내는 단계를 하나 더
          얹어요.
        </p>
        <Table
          head={["단계", "무엇", "가진 칸", "실행 규칙"]}
          rows={[
            {
              m: "add",
              cells: [
                <b key="a">Skill Op</b>,
                "스킬 하나 전체. 다른 스킬이 부를 때의 단위.",
                <span key="b">
                  slot, 쿨타임, 각성 게이지, 강화·초월 값, <Code>separateCast</Code>
                </span>,
                "덱에 한 항목으로 들어가고, 꺼낼 때 아래 단계로 펼친다.",
              ],
            },
            {
              m: "mod",
              cells: [
                <b key="a">Sub-macro</b>,
                "같은 대상 줄(예: 모든 적군) 아래 묶음, 또는 같은 조건으로 함께 발동하는 묶음.",
                <span key="b">
                  macroGroupId, 편성 조건(macroCondition), 대상
                </span>,
                "Pre 는 끊김 없이 한 번에 실행. 안의 Interrupt 는 덱 앞으로 빠진다.",
              ],
            },
            {
              cells: [
                <b key="a">Micro-Op</b>,
                "원문 한 줄 = 보통 op 하나. 효과 하나를 실제로 적용하는 단위.",
                <span key="b">opKind, 대상, 수치(payload), 확률, 발동(trigger), 큐 형식</span>,
                "판정기 하나를 부른다.",
              ],
            },
          ]}
        />
        <p className="pt-1">
          <b>호출 op</b> <Tag m="add" /> — 다른 스킬을 발동하는 줄(예: 적군 4명 사망 시 [흑익만월참] 발동)은 그 스킬 내용을 복사하지 않아요. 이미
          있는 op 종류 <Code>passive_trigger</Code> 에 <Code>callSkill: &quot;skill2&quot;</Code> 칸을 더해 그 스킬의 Skill Op 전체를 불러요.
          불린 스킬은 원래 스킬의 현재 강화·초월 값을 그대로 쓰고, 복사본이 없으니 수치를 한 곳만 고치면 돼요.
        </p>
        <p>
          <b>별개 취급</b> <Tag m="add" /> — 원문의 &quot;해당 방식으로 발동된 스킬은 본래의 스킬과 별개 취급&quot;은 <Code>separateCast: true</Code>로
          둬요. 불린 스킬은 쿨타임을 쓰지 않고, 쿨타임을 초기화하지 않으며, &quot;스킬 N회 발동&quot; 카운터에도 세지 않아요. 턴 비용은
          스케줄러에서만 처리하기 때문에, 덱에 끼워 넣는 호출은 구조상 자연스럽게 이렇게 동작해요.
        </p>
      </Section>

      <Section id="trigger" n={4} title="발동 조건 (트리거)">
        <p>
          Micro-Op 의 <Code>triggerType</Code> 은 그 op 가 언제 실행되는지 정해요. 스킬 본체 안에서 순서대로 실행되는 것(즉시, 적중 시)과 사건을
          기다리는 것(감시표에 들어가는 것)으로 나뉘어요.
        </p>
        <Table
          head={["tag", "뜻", "종류", "사건 출처 / 처리"]}
          rows={[
            { cells: [<Code key="a">immediate</Code>, "스킬 본체에서 바로", "본체", "스킬 실행기 순서대로"] },
            { cells: [<Code key="a">on_hit</Code>, "적중한 대상마다", "본체", "피해 판정 직후 (perHitOps)"] },
            { cells: [<Code key="a">always</Code>, "상시 (오라·패시브 스탯)", "상시", "전투 시작 때 영구 효과로 적용"] },
            { cells: [<Code key="a">on_battle_start</Code>, "전투 시작 시", "사건", "스케줄러가 첫 행동 전에 1번"] },
            { cells: [<Code key="a">on_crit</Code>, "치명타 시", "사건", "판정기"] },
            { cells: [<Code key="a">on_kill</Code>, "자기가 적을 처치", "사건", "판정기 사망 처리"] },
            { cells: [<Code key="a">on_death</Code>, "자기 사망 시", "사건", "판정기 사망 처리"] },
            { cells: [<Code key="a">on_attack_count</Code>, "자기 공격 N회", "사건+카운터", "스킬 끝난 뒤"] },
            { cells: [<Code key="a">on_basic_count</Code>, "기본 공격 N회", "사건+카운터", "스킬 끝난 뒤"] },
            { cells: [<Code key="a">on_skill_count</Code>, "스킬 N회", "사건+카운터", "스킬 끝난 뒤 (별개 취급 호출은 제외)"] },
            { cells: [<Code key="a">on_hit_received_count</Code>, "피격 N회", "사건+카운터", "맞은 유닛"] },
            { m: "mod", cells: [<Code key="a">on_hp_below</Code>, "HP 가 N% 아래로 내려가는 순간", "상태→사건", "HP 가 바뀔 때마다 '위→아래로 넘어감'만 사건으로 방송"] },
            { cells: [<Code key="a">on_stack_reached</Code>, "중첩 N 도달", "상태→사건", "효과 부여 시"] },
            { m: "add", cells: [<Code key="a">on_unit_death</Code>, "누군가 사망 (적·아군, 누적 N명)", "사건+카운터", "판정기 사망 처리 → 전체 방송"] },
            { m: "add", cells: [<Code key="a">on_revive</Code>, "자기 부활 시", "사건", "부활 처리"] },
            { m: "add", cells: [<Code key="a">on_survival_proc</Code>, "권능·불사·불굴 발동 시", "사건", "생존 처리"] },
            { m: "add", cells: [<Code key="a">on_ally_skill_count</Code>, "아군이 스킬 N회", "사건+카운터", "스킬 끝난 뒤 → 같은 편 방송"] },
            { m: "add", cells: [<Code key="a">on_ally_hit_count</Code>, "아군 피격 N회", "사건+카운터", "맞은 유닛 → 같은 편 방송"] },
            { m: "add", cells: [<Code key="a">on_effect_proc</Code>, "특정 효과가 걸리거나 터질 때", "사건", "효과 부여·만료 처리"] },
            { m: "add", cells: [<Code key="a">on_cc_received</Code>, "행동 제어를 받을 때", "사건", "효과 부여 처리"] },
            { m: "add", cells: [<Code key="a">on_dispel</Code>, "해제가 일어날 때", "사건", "해제 처리"] },
            { m: "add", cells: [<Code key="a">on_round_start</Code>, "라운드 시작", "사건", "스케줄러 (라운드당 카운터 초기화도 여기서)"] },
            { m: "mod", cells: [<Code key="a">condition</Code>, "기타 조건부 (글로만)", "-", "위 tag 로 옮기고 없앤다. 지금 이 값인 op 는 엔진이 실행하지 않는다."] },
          ]}
        />
        <p className="pt-1">
          함께 쓰는 칸: <Code>triggerCount</Code>(N), <Code>maxPerBattle</Code>, <Code>maxPerRound</Code> <Tag m="mod" />(지금 엔진이 안 읽음),{" "}
          <Code>watch</Code> <Tag m="add" />(누구의 사건을 보나: 자신 / 같은 편 / 상대 편 / 전체), 편성 조건 <Code>macroCondition</Code>.
        </p>
      </Section>

      <Section id="queue" n={5} title="큐 형식">
        <Table
          head={["형식", "들어가는 자리", "언제 쓰나", "규칙"]}
          rows={[
            { cells: [<b key="a">Stage0</b>, "덱의 시작", "스케줄러가 고른 행동 본체 (스킬 선언 + 스킬 프로그램)", "주인이 죽으면 남은 것은 건너뜀"] },
            { cells: [<b key="a">Pre</b>, "Sub-macro 안", "스킬 본체의 일반 줄", "같은 묶음은 끊김 없이 한 번에. 다른 것이 끼어들 수 없음"] },
            { cells: [<b key="a">Interrupt</b>, "덱 맨 앞", "지금 op 바로 다음에 처리해야 하는 것 (부활, 사망 시 발동, 즉사 만료)", "주인이 죽어도 실행"] },
            { cells: [<b key="a">Enqueue</b>, "덱 맨 뒤", "지금 행동이 끝난 뒤 처리 (N회 발동 회복, 반격, 추격)", "주인이 죽으면 건너뜀"] },
          ]}
        />
        <p>
          덱은 행동 하나가 끝날 때까지만 살아요. 조건 발동은 같은 행동 안에서 모두 처리되고 다음 턴으로 넘어가지 않아요. 같은 순간에 여러 항목이
          SELECT 되면 감시표 순서(속도 → 슬롯)대로 넣어요.
        </p>
        <p>
          호출 op 의 큐 형식 <Tag m="add" />: 호출 op 가 Interrupt 와 Enqueue 중 하나를 직접 가져요. 인게임에서 바로 끼어드는지 행동이 끝난 뒤인지는
          스킬마다 확인해서 적어요.
        </p>
      </Section>

      <Section id="damage" n={6} title="피해 유형과 피해 계산 순서">
        <Table
          head={["유형", "칸", "설명"]}
          rows={[
            { cells: [<b key="a">물리 / 마법</b>, <Code key="b">damageKind</Code>, "물리·마법 공격력 계수 × 타수"] },
            { cells: [<b key="a">고정 피해</b>, <Code key="b">damageKind: fixed</Code>, "방어·배율을 거치지 않는 값"] },
            { cells: [<b key="a">관통</b>, <Code key="b">piercing</Code>, "피해 무효화와 피해 면역을 무시"] },
            { cells: [<b key="a">방어 무시</b>, <Code key="b">ignoreDefensePct</Code>, "최대 95%까지"] },
            { cells: [<b key="a">생명력 비례</b>, <Code key="b">scalings: target_max_hp</Code>, "대상 최대 생명력 %, 시전자 공격력 % 상한(atkCapPct)"] },
            { cells: [<b key="a">지속 피해 (DoT)</b>, <Code key="b">status_dot</Code>, "화상·출혈·중독 등 턴마다"] },
            { cells: [<b key="a">처형</b>, <Code key="b">execute</Code>, "생명력 % 이하 대상 즉시 처치"] },
            { m: "mod", cells: [<b key="a">조건부 추가 피해</b>, <Code key="b">conditional_bonus_damage</Code>, "상태(화상 등) 대상 추가 피해. 지금 엔진이 실행하지 않고, 파이·이브만 훅에 하드코딩 → op 로 옮긴다"] },
          ]}
        />
        <p className="pt-1">
          <b>한 타 피해 계산 순서</b> (<Code>formulas.ts computeSingleHitDamage</Code>)
        </p>
        <ol className="list-decimal pl-6 space-y-1">
          <li>계수 × 스탯: 공격력·방어력·최대 생명력 계수를 더한다.</li>
          <li>방어: 대상 방어력에 방어 무시(최대 95%)를 적용한다.</li>
          <li>판정: 빗나감 → 막기 → 치명타 → 약점. 빗나가면 치명·약점 없음, 치명과 막기가 같이 나면 서로 상쇄.</li>
          <li>배율 곱: 방어 배율 × 피해량 증가 × 취약 × 증폭 × 피해 감소 × 조건부 배율 × 치명·약점.</li>
          <li>생존 처리: 피해 무효화 → 보호막 → 권능·불사·불굴 → HP 반영.</li>
          <li>
            사건 방송 <Tag m="add" />: 피격, HP 넘어감, 사망, 생존 효과 발동을 알린다.
          </li>
        </ol>
      </Section>

      <Section id="cam" n={7} title="조건 발동과 감시표 (CAM)">
        <p>
          감시표는 사건 종류를 key 로 쓰는 표예요. 사건이 나면 그 key 에 걸린 항목만 꺼내 검사해요. 하드웨어 CAM 처럼 key 로 바로 찾지만, 비교 뒤에
          카운터 상태가 남는다는 점이 달라요. 감시 단위는 스킬이 아니라 <b>조건이 붙은 실행 단위</b>예요.
        </p>
        <p>
          <b>항목 하나</b> <Tag m="add" />
        </p>
        <pre className="font-mono text-[13px] leading-[1.6] bg-[#f4f6f9] border border-[#e6ebf1] rounded-lg p-3 overflow-x-auto">{`tag        : on_unit_death        // 사건 종류 (4절)
param      : 4                    // N회, HP %, 효과 이름 등
watch      : 상대 편              // 자신 / 같은 편 / 상대 편 / 전체
owner      : 태오                 // 카운터를 가진 유닛
limit      : 라운드당 1 (6초월 2) // maxPerBattle / maxPerRound
cond       : 편성 조건            // macroCondition
queueType  : Interrupt | Enqueue
payload    : micro op | sub-macro | callSkill`}</pre>
        <p>
          <b>검사 순서</b>
        </p>
        <ol className="list-decimal pl-6 space-y-1">
          <li>사건이 나면 key 로 항목 목록을 꺼낸다. 목록은 감시표 빌더가 전투 시작 때 속도 → 슬롯 순으로 정렬해 둔다.</li>
          <li>watch 범위가 맞는지 본다 (예: 상대 편 사망만 센다).</li>
          <li>owner 가 살아 있는지, 행동 불가여도 되는 항목인지 본다.</li>
          <li>전투당·라운드당 횟수를 넘지 않았는지 본다.</li>
          <li>카운터를 +1 하고 param(N)에 도달했는지 본다. 도달하면 카운터를 되돌린다.</li>
          <li>편성 조건 같은 추가 조건을 본다.</li>
          <li>통과하면 payload 를 queueType 대로 덱에 넣는다(SELECT). 펼치기는 꺼낼 때 한다.</li>
        </ol>
        <p>
          <b>HP 조건</b> <Tag m="mod" /> — &quot;HP 50% 이하&quot;는 사건이 아니라 상태예요. 그대로 검사하면 50% 아래에 있는 동안 계속 발동하려 해요.
          HP 가 바뀔 때 이전 값과 비교해 &quot;위에서 아래로 넘어간 순간&quot;만 <Code>on_hp_below</Code> 사건으로 방송해요. 지금은 행동이 다 끝난 뒤에만
          검사해요.
        </p>
        <p>
          <b>무한 호출 방지</b> <Tag m="add" /> — 호출된 스킬이 다시 사건을 만들고 그 사건이 또 호출하는 경우를 막기 위해 호출 깊이를 센다(기존
          reactionDepth 활용). 행동 덱 60개 제한은 그대로 둔다.
        </p>
      </Section>

      <Section id="examples" n={8} title="적용 예시">
        <Table
          head={["영웅 · 스킬", "원문", "감시표 항목", "지금 엔진"]}
          rows={[
            {
              m: "add",
              cells: [
                <b key="a">태오 · 까마귀 눈동자</b>,
                "적군 4명 사망 시 [흑익만월참] 발동 (라운드당 1회), 본래 스킬과 별개 취급",
                <span key="c">
                  tag on_unit_death, param 4, watch 상대 편, limit 라운드당 1, payload callSkill skill2, separateCast
                </span>,
                "트리거가 자기 사망(on_death)으로 들어가 있고, 흑익만월참 내용을 패시브 안에 복사해 둠",
              ],
            },
            {
              m: "add",
              cells: [
                <b key="a">바엘 · 거미 여왕의 저주</b>,
                "적군 4명 사망 시 [검은 밤의 탄식] 발동 (라운드당 1회, 6초월 2회)",
                <span key="c">태오와 같고, limit 은 6초월부터 라운드당 2 (variants)</span>,
                "태오와 같은 문제 + 6초월 횟수 증가 줄이 별도 op 로 들어가 있음",
              ],
            },
            {
              m: "add",
              cells: [
                <b key="a">아일린(각성) · 불꽃의 화신</b>,
                "자신 부활 시 [청천벽력·진(眞)] 발동",
                <span key="c">tag on_revive, watch 자신, limit 전투당 1, payload callSkill skill2, separateCast</span>,
                "청천벽력·진 op 4개를 복사해 둠. 발동이 condition 이라 실행 안 됨",
              ],
            },
            {
              m: "mod",
              cells: [
                <b key="a">하연 · 심연의 고행자</b>,
                "자신의 생명력이 50% 이하가 되면 모든 아군 회복 22% / 2초월: 모든 아군 보호막 25% [2턴] (패시브 전체 전투당 1회)",
                <span key="c">
                  tag on_hp_below, param 50, watch 하연 자신, limit 전투당 1 (하연 카운터 하나), payload sub-macro{"{"}모든 아군 회복, 2초월+ 모든 아군 보호막{"}"}
                </span>,
                "heroHooks 하드코딩: 하연 자신만 최대 생명력 25% 회복 + 보호막 20% 를 초월과 상관없이 줌 (대상·수치 다름)",
              ],
            },
          ]}
        />
      </Section>

      <Section id="fields" n={9} title="Micro-Op 칸 확장">
        <p>
          Dev-스킬 ops 분리 탭에서 찾은 &quot;지금 op 로 표현 못 하는 줄&quot; 18가지(G01~G18)를 모두 아래 칸과 op 종류로 받아요. 이 표가 다 들어가면
          모든 스킬 줄을 데이터로 적을 수 있어요.
        </p>
        <Table
          head={["패턴", "새 칸 / op", "예"]}
          rows={[
            { m: "mod", cells: ["G01 상태 조건부 피해량 증가", "conditional_bonus_damage 실행 + requireTargetStatus", "이브 각성기, 파이 화상 대상"] },
            { m: "add", cells: ["G02 생명력 비례 피해량", "damage payload.hpRatioAmp { basis, maxPct }", "잃은 생명력 비례 최대 N%"] },
            { m: "add", cells: ["G03 개수·중첩 비례", "payload.perCount { source, per, max }", "버프 N개당, 귀면 N중첩당"] },
            { m: "add", cells: ["G04 대상 수치 조건", "op.targetCondition { stat, op, value }", "대상 생명력 N% 이상일 경우"] },
            { m: "mod", cells: ["G05 대상 상태 조건", "requireTargetStatus (+ 없을 때)", "즉사를 보유하고 있지 않으면"] },
            { m: "mod", cells: ["G06 중첩 N 이상", "on_stack_reached { stackName, stackMin }", "표식 N중첩 이상일 경우"] },
            { m: "add", cells: ["G07 없는 발동 시점", "새 트리거 (4절) + 감시표", "적군 4명 사망 시, 부활 시"] },
            { m: "add", cells: ["G08 앞 op 결과 참조", "targetSelector prev_op_targets · exclude_prev · same_row_as_main", "주 대상과 동일 열"] },
            { m: "add", cells: ["G09 각성 게이지", "gauge_shift op { amount, steal }", "각성 게이지 증가 11"] },
            { m: "add", cells: ["G10 스탯 비례 스탯", "stat_mod payload.scaleFrom { stat, ratio, cap }", "공격력 300마다 효과 적중 5%"] },
            { m: "add", cells: ["G11 효과 변경", "modify_effect op", "수면 → 깊은 수면"] },
            { m: "add", cells: ["G12 기존 효과에 가산", "stackMode add_to_existing + cap", "무효화 횟수 N회 증가 (최대 N)"] },
            { m: "mod", cells: ["G13 복합 편성 조건", "macroCondition.roles [{ role, min }]", "방어형·지원형 각각 N명"] },
            { m: "add", cells: ["G14 스킬 사용 조건", "Skill Op castCondition", "해제 가능한 디버프가 있어야 사용"] },
            { m: "add", cells: ["G15 연속 발동 위력", "호출 op powerPct · maxChain", "처치 시 N% 위력으로 연속 발동"] },
            { m: "mod", cells: ["G16 대상 우선순위", "targetSelector priority · excludeSelf · roles", "(후열 우선), 자신 제외"] },
            { m: "add", cells: ["G17 해제 제외", "buff_dispel excludeEffects", "권능·무효화 제외 해제"] },
            { m: "add", cells: ["G18 변신", "transform op + requiresForm", "변신 [상시]"] },
          ]}
        />
      </Section>

      <Section id="order" n={10} title="구현 순서">
        <ol className="list-decimal pl-6 space-y-1.5">
          <li>
            <b>사건 방송 + 감시표</b> <Tag m="add" />: 사망·부활·HP 넘어감 사건 지점을 만들고, 지금 있는 4가지 횟수 트리거를 감시표로 옮긴다. 결과가
            지금과 같아야 한다.
          </li>
          <li>
            <b>새 트리거</b> <Tag m="add" />: on_unit_death, on_revive, on_survival_proc 와 라운드당 카운터.
          </li>
          <li>
            <b>호출 op</b> <Tag m="add" />: passive_trigger + callSkill, separateCast. 태오·바엘·아일린의 복사본 op 를 지운다(DB 마이그레이션).
          </li>
          <li>
            <b>실행기 통일</b> <Tag m="mod" />: 모든 스킬을 &quot;덱에 넣고 꺼낼 때 펼치기&quot;로. triggerFreeSkill 직접 실행을 없앤다.
          </li>
          <li>
            <b>하드코딩 훅 이관</b> <Tag m="mod" />: heroHooks 의 영웅별 조건 발동을 감시표 항목으로 옮긴다. 하연부터.
          </li>
          <li>
            <b>Micro-Op 직접 실행</b> <Tag m="mod" />: 옛 컴파일 칸 번역을 없애고 payload 를 판정기에 바로 넘긴다. 조건부 추가 피해도 여기서 실행된다.
          </li>
          <li>
            <b>칸 확장</b> <Tag m="add" />: 9절의 칸과 op 종류를 넣고, 해당 줄의 op 를 채운다(DB 마이그레이션).
          </li>
        </ol>
        <p>각 단계 뒤에 같은 시드로 전투를 돌려 이전 결과와 비교해요. 엔진 코드 수정은 사용자 확인 후 시작해요.</p>
      </Section>

      <Section id="guard" n={11} title="방호 대상 배정">
        <GuardSection />
      </Section>

      <CommentContext.Provider value={comments}>
        <Section id="review" n={12} title="엔진 검토: 확인이 필요한 규칙">
          <CommentSummary />
          <ReviewSection />
        </Section>

        <Section id="hardcode" n={13} title="엔진 하드코딩 점검">
          <HardcodeSection />
        </Section>
      </CommentContext.Provider>
      </div>

      <Section id="all" n={14} title="모든 스킬을 새 엔진으로">
        <AllSkillsView />
      </Section>

      <div className="max-w-[1180px] mx-auto">
        <Section id="timing" n={15} title="발동 시점 검토">
          <OpTimingSection />
        </Section>
      </div>
    </div>
  );
}
