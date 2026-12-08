"use client";
import type React from "react";
// 대기 큐 창 (사용자 2026-12-09 목업 v3): 칸(끼어들기 · 행동 정산 ①~④ 고정 자리 · 내부 큐 · 적재)으로 나누고
// 칸 사이는 ▼, 칸 안 항목은 [종류 · 영웅 · 내용] 열로 정렬. 위 → 아래 = 실행 순서. 엔진 결과와 무관한 표시만.
import type { QueueOpTraceItem } from "@/lib/simulator/simTypes";

const SETTLE_SLOTS = ["① 생존 후속", "② 사망·상태 반응", "③ HP N% 이하·권능 후속", "④ 연속 발동·처치 시"];

type Lane =
  | { kind: "interrupt" | "settle" | "enqueue" | "stage0"; items: QueueOpTraceItem[] }
  | { kind: "branch"; title: string; inner: Lane[] };

/**
 * 내부 큐 = 끼어든 추가 행동(청천벽력 등) 한 가지 전체 (사용자 2026-12-09): 그 행동의 끼어들기·행동 정산·자기 적재.
 * 엔진 큐에서 '[적재] X' 자리(scope) 앞에 있는 항목은 모두 그 가지가 만든 것이라(가지가 끝나면 그 자리에서 적재를 비움),
 * 마지막 scope 자리를 기준으로 앞부분 + 그 적재를 한 칸에 묶고, 앞부분은 같은 규칙으로 다시 나눔 (겹 내부 큐).
 */
function toLanes(ops: QueueOpTraceItem[]): Lane[] {
  let p = -1;
  for (let i = ops.length - 1; i >= 0; i--) if (ops[i].scope) { p = i; break; }
  if (p >= 0) {
    const inner = toLanes(ops.slice(0, p));
    const eq = ops[p].scope!;
    if (eq.length) inner.push({ kind: "enqueue", items: eq });
    return [{ kind: "branch", title: ops[p].label.replace(/^\[적재\]\s*/, ""), inner }, ...toLanes(ops.slice(p + 1))];
  }
  const lanes: Lane[] = [];
  for (const op of ops) {
    const kind = op.source === "interrupt" ? (op.tier ? "settle" : "interrupt") : op.source === "enqueue" ? "enqueue" : "stage0";
    const last = lanes[lanes.length - 1];
    if (last && last.kind === kind) (last as { items: QueueOpTraceItem[] }).items.push(op);
    else lanes.push({ kind, items: [op] });
  }
  return lanes;
}

function kindOf(op: QueueOpTraceItem): string {
  const l = op.label;
  if (op.tier) return ["", "생존 후속", "사망·상태", "HP·권능", "연속·처치"][op.tier] ?? "정산";
  if (/macro op 끝|끝 \(macro/.test(l)) return "macro 끝";
  if (/엄호/.test(l)) return "엄호";
  if (/협공/.test(l)) return "협공";
  if (/반격/.test(l)) return "반격";
  if (/연속 발동/.test(l)) return "연속 발동";
  if (/사망 반응|사망 시/.test(l)) return "사망 반응";
  if (/각성 게이지/.test(l)) return "게이지";
  if (/적중당할 시|적중 시/.test(l)) return "N회 적중";
  if (/발동 시/.test(l)) return "N회 발동";
  if (/우위/.test(l)) return "우위";
  if (/예약 취소/.test(l)) return "정리";
  return op.source === "interrupt" ? "끼어들기" : op.source === "enqueue" ? "적재" : "사전";
}

const CHIP: Record<string, string> = {
  interrupt: "bg-rose-50 text-rose-800 border-rose-200",
  enqueue: "bg-emerald-50 text-emerald-800 border-emerald-200",
  scope: "bg-violet-50 text-violet-800 border-violet-200",
  stage0: "bg-slate-50 text-slate-700 border-slate-200",
};

function Row({ op, heroNames, chip, isNew }: { op: QueueOpTraceItem; heroNames: string[]; chip: string; isNew: boolean }) {
  const body = op.label.replace(/^\[행동 정산[①②③④]?\]\s*/, "");
  const hero = [...heroNames].sort((a, b) => b.length - a.length).find((n) => body.startsWith(`${n} `) || body === n);
  const what = (hero ? body.slice(hero.length).trim() : body).replace(/\s*\(사망 반응\)$/, "");
  return (
    <div
      className={`grid grid-cols-[84px_88px_1fr] items-center gap-1.5 px-1.5 py-0.5 rounded text-[11px] ${
        isNew ? "ring-1 ring-amber-400 bg-amber-50/40" : "odd:bg-slate-50/70"
      }`}
    >
      <span className={`text-center px-1 py-px rounded border text-[10px] font-bold truncate ${chip}`}>{kindOf(op)}</span>
      <span className="font-bold text-slate-900 truncate">{hero ?? ""}</span>
      <span className="text-slate-700 truncate" title={op.label}>
        {what || op.label}
      </span>
    </div>
  );
}

export function QueueLanes({
  ops,
  heroNames,
  added,
  turnTitle,
}: {
  ops: QueueOpTraceItem[];
  heroNames: string[];
  /** 이번 op 에서 새로 들어온 항목 이름 (노란 테두리) */
  added: string[];
  /** 지금 차례 이름 (적재 칸 제목) */
  turnTitle?: string;
}) {
  if (!ops.length) return <div className="text-[10px] font-medium text-slate-400">대기 중인 op 없음 (턴 종료)</div>;
  const names = [...heroNames].sort((a, b) => b.length - a.length); // 긴 이름 먼저 (카마도 탄지로 등)
  const isNew = (op: QueueOpTraceItem) => added.includes(op.label);
  const renderLanes = (lanes: Lane[], top: boolean): React.ReactNode =>
    lanes.map((lane, i) => (
      <div key={i}>
        {i > 0 && <div className="text-center text-slate-400 text-xs font-black leading-none my-0.5">▼</div>}
        {lane.kind === "branch" ? (
          <div className="rounded-md px-2 py-1.5 border-2 border-violet-400 bg-violet-50/50">
            <div className="text-[10px] font-extrabold text-violet-800 mb-1">내부 큐 · {lane.title}</div>
            {renderLanes(lane.inner, false)}
          </div>
        ) : (
          <div className={`rounded-md px-2 py-1.5 border border-dashed ${top ? "border-slate-300" : "border-violet-200 bg-white/70"}`}>
            <div className="text-[10px] font-extrabold text-slate-700 mb-1">
              {lane.kind === "interrupt" && "끼어들기 (Interrupt)"}
              {lane.kind === "settle" && "끼어들기 · 행동 정산"}
              {lane.kind === "enqueue" && (top ? `적재 (Enqueue)${turnTitle ? ` · ${turnTitle}` : ""}` : "적재 (Enqueue)")}
              {lane.kind === "stage0" && "사전 큐 (Stage 0)"}
            </div>
            {lane.kind === "settle"
              ? SETTLE_SLOTS.map((name, s) => {
                  const its = lane.items.filter((op) => op.tier === s + 1);
                  return (
                    <div key={s} className="grid grid-cols-[132px_1fr] gap-1.5 items-start border-t border-dotted border-slate-200 first:border-t-0 py-0.5">
                      <span className={`text-[10px] font-extrabold pt-0.5 ${its.length ? "text-rose-700" : "text-slate-300"}`}>{name}</span>
                      <div>
                        {its.length ? (
                          its.map((op, k) => <Row key={k} op={op} heroNames={names} chip={CHIP.interrupt} isNew={isNew(op)} />)
                        ) : (
                          <span className="text-[10px] text-slate-300">비어 있음</span>
                        )}
                      </div>
                    </div>
                  );
                })
              : lane.items.map((op, k) => (
                  <Row key={k} op={op} heroNames={names} chip={top ? CHIP[lane.kind] : lane.kind === "enqueue" ? CHIP.scope : CHIP[lane.kind]} isNew={isNew(op)} />
                ))}
          </div>
        )}
      </div>
    ));
  return <div className="space-y-0.5">{renderLanes(toLanes(ops), true)}</div>;
}
