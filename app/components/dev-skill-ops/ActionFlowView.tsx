"use client";

/**
 * 발동 순서 편집 — 스킬 하나가 한 행동 안에서 언제 무엇을 하는지 0~7 단계로 보여 주고,
 * 고를 수 있는 항목(감시 묶음·생존 후속·횟수 발동)은 시점을 바꿔 저장한다 (/api/op-timing, 엔진이 같은 값을 읽음).
 */
import React from "react";
import { ACTION_STAGES, OP_TIMINGS, OP_TIMING_LABEL, type OpTiming } from "@/lib/simulator/opTiming";
import { KIND_COLOR } from "@/components/skill-ops-shared/SkillText";
import { LANE_SHORT, type FlowBodyOp, type FlowItem, type FlowLane, type SkillFlow } from "./actionFlow";

const GROUP_LABEL: Record<string, string> = { survival: "생존 후속", watch: "조건 발동", count: "조건 발동" };

function OpChip({ e, onPick }: { e: FlowBodyOp; onPick?: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick?.(e.op.id)}
      title="μ-Ops 편집에서 열기"
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-left border-[#d0d7de] bg-white text-[12.5px] hover:border-[#2f6fed] hover:bg-[#f0f6ff]"
    >
      <span className="font-mono text-[11px] text-[#57606a]">{e.no}</span>
      <span className="inline-block w-2 h-2 rounded-full" style={{ background: KIND_COLOR[e.op.opKind] || "#868e96" }} />
      <b className="font-semibold">{String(e.op.name || "").replace(/^-/, "")}</b>
      <span className="text-[#1d4ed8]">{String(e.op.coeffOrValue || "").replace(/^-/, "")}</span>
    </button>
  );
}

function ItemCard({
  fi,
  saving,
  onSave,
  onPick,
}: {
  fi: FlowItem;
  saving: boolean;
  onSave: (key: string, v: string) => void;
  onPick?: (id: string) => void;
}) {
  const it = fi.item;
  return (
    <div className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] ${fi.chosen ? "border-[#9dbcf2] bg-[#f0f6ff]" : "border-[#d0d7de] bg-white"}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="px-1.5 rounded bg-[#eef1f5] text-[11.5px] font-semibold">{GROUP_LABEL[it.group]}</span>
        <b>{it.trigger}</b>
        <span className="ml-auto flex items-center gap-1.5">
          <select
            value={fi.chosen ?? ""}
            disabled={saving}
            onChange={(e) => onSave(it.key, e.target.value)}
            className={`border rounded-md px-1.5 py-0.5 text-[12.5px] ${fi.chosen ? "border-[#9dbcf2] bg-[#e4efff] font-semibold" : "border-[#d1d9e0] bg-white"}`}
          >
            <option value="">기본 · {it.defaultLabel}</option>
            {OP_TIMINGS.map((t: OpTiming) => (
              <option key={t} value={t}>
                {OP_TIMING_LABEL[t]}
              </option>
            ))}
          </select>
        </span>
      </div>
      <div className="mt-1 flex flex-col items-start gap-1">
        {it.effects.length ? (
          it.effects.map((e, k) => (
            <button
              key={k}
              type="button"
              onClick={() => it.opIds?.[k] && onPick?.(it.opIds[k])}
              className="px-1.5 py-0.5 rounded border border-[#e3e8ef] bg-[#f8fafc] hover:border-[#2f6fed]"
            >
              {e}
            </button>
          ))
        ) : (
          <span>보호막·영웅 후속 효과 (엔진 생존 처리)</span>
        )}
      </div>
    </div>
  );
}

export function ActionFlowView({
  flow,
  slot,
  saving,
  onSave,
  onPick,
}: {
  flow: SkillFlow;
  slot: string;
  saving: string | null;
  onSave: (key: string, v: string) => void;
  onPick?: (opId: string) => void;
}) {
  const itemsIn = (lane: FlowLane) => flow.items.filter((f) => f.lane === lane);
  const basic = slot === "basic";
  const passive = /^passive/.test(slot);
  const macros = [...new Set(flow.body.map((b) => b.macro))];

  const laneBlock = (lane: FlowLane, title?: string) => {
    const its = itemsIn(lane);
    const ls = flow.loose[lane] ?? [];
    if (!its.length && !ls.length) return null;
    return (
      <div className="space-y-1.5">
        {title && <div className="text-[12.5px] font-bold text-[#17263d]">{title}</div>}
        {ls.length > 0 && (
          <div className="flex flex-col items-start gap-1">
            {[...ls].sort((a, b) => Number(a.no) - Number(b.no)).map((e) => (
              <OpChip key={e.op.id} e={e} onPick={onPick} />
            ))}
          </div>
        )}
        {its.map((fi) => (
          <ItemCard key={fi.item.key} fi={fi} saving={saving === fi.item.key} onSave={onSave} onPick={onPick} />
        ))}
      </div>
    );
  };

  const stageBody: Record<number, React.ReactNode> = {
    0: basic ? <div>지속 피해 틱 (이 영웅이 받은 화상·중독 등). 틱마다 작은 행동이라 끝나면 4 정산</div> : <div>{passive ? "패시브는 해당 없음 (기본 공격 차례에 지속 피해 틱)" : "스킬 차례는 턴 시작 없음"}</div>,
    1: (
      <>
        <div>{passive ? "패시브는 선언 없음 (사건을 기다림)" : basic ? "기본 공격 선언 (게이지 +15)" : "스킬 선언 (쿨타임·게이지 +45)"}</div>
        {laneBlock("1")}
      </>
    ),
    2: (
      <>
        {macros.length > 0 ? (
          macros.map((m) => (
            <div key={m} className="flex items-start gap-2">
              <span className="mt-0.5 px-1.5 rounded bg-[#2f55b5] text-white text-[11.5px] font-bold">M{m}</span>
              {/* 번호 순 세로 쌓기 (사용자 2026-12-06) */}
              <div className="flex flex-col items-start gap-1 min-w-0">
                {flow.body
                  .filter((b) => b.macro === m)
                  .sort((a, b) => Number(a.no) - Number(b.no))
                  .map((e) => (
                    <OpChip key={e.op.id} e={e} onPick={onPick} />
                  ))}
              </div>
            </div>
          ))
        ) : (
          <div>{passive ? "패시브 본체 없음" : "피해·효과 op 없음"}</div>
        )}
        {laneBlock("2", "macro 실행 중 바로 (사건 순간)")}
      </>
    ),
    3: laneBlock("3") ?? <div>이 스킬에서 macro 끝에 붙는 것 없음{macros.length > 1 ? ` (M1 끝 → M2 … 순서)` : ""}</div>,
    4: (
      <>
        {laneBlock("4_1", LANE_SHORT["4_1"])}
        {laneBlock("4_2", LANE_SHORT["4_2"])}
        {laneBlock("4_3", LANE_SHORT["4_3"])}
        {laneBlock("4_4", LANE_SHORT["4_4"])}
        {(["4_1", "4_2", "4_3", "4_4"] as const).every((l) => !itemsIn(l).length && !flow.loose[l].length) && (
          <div>이 스킬에서 정산 묶음에 넣는 것 없음 (다른 영웅의 사망 반응·연속 발동은 그 영웅 쪽에 표시)</div>
        )}
      </>
    ),
    5: <div>정산 묶음을 맨 위부터 꺼내 실행. 꺼낸 것도 각자 [행동]이라 1~4 를 다시 거침</div>,
    6: laneBlock("6") ?? <div>이 스킬에서 EQ 에 적재하는 것 없음</div>,
    7: basic ? <div>턴제 효과 1턴 감소 (감소 먼저, 만료 사망은 4 정산)</div> : <div>{passive ? "패시브는 해당 없음" : "스킬 차례는 턴 종료 없음 (턴 감소는 기본 공격 차례에만)"}</div>,
  };

  return (
    <div className="space-y-3">
      {(flow.loose.start.length > 0 || itemsIn("start").length > 0) && (
        <div className="rounded-lg border border-[#d0d7de] bg-white px-3 py-2">
          <div className="text-[13px] font-bold mb-1">개전·상시 (행동 흐름 밖, 전투 시작 때 한 번)</div>
          <div className="flex flex-col items-start gap-1">
            {[...flow.loose.start].sort((x, y) => Number(x.no) - Number(y.no)).map((e) => (
              <OpChip key={e.op.id} e={e} onPick={onPick} />
            ))}
          </div>
        </div>
      )}
      <ol className="relative space-y-2">
        {ACTION_STAGES.map((st) => (
          <li key={st.no} className="grid grid-cols-[230px_minmax(0,1fr)] gap-4 rounded-lg border border-[#e3e8ef] bg-white px-3 py-2">
            <div title={st.desc}>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#2f6fed] text-white text-[12px] font-bold">{st.no}</span>
                <b className="text-[14px]">{st.name}</b>
              </div>
              <div className="mt-1 text-[12px] leading-snug text-[#3d4652]">{st.desc}</div>
            </div>
            <div className="text-[13px] space-y-1.5 min-w-0">{stageBody[st.no]}</div>
          </li>
        ))}
      </ol>
      {flow.loose.none.length > 0 && (
        <div className="rounded-lg border border-[#e7c96a] bg-[#fff8e1] px-3 py-2">
          <div className="text-[13px] font-bold mb-1">엔진이 실행하지 않는 op (발동 조건을 감시표가 못 읽음 → μ-Ops 편집에서 발동 칸을 골라 주세요)</div>
          <div className="flex flex-col items-start gap-1">
            {[...flow.loose.none].sort((x, y) => Number(x.no) - Number(y.no)).map((e) => (
              <OpChip key={e.op.id} e={e} onPick={onPick} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
