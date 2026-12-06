"use client";

/**
 * 스킬 단위 편집 보기 (Dev-스킬 ops 탭, 사용자 2026-12-06 "스킬 단위, 스킬 attribute 기반으로 판단")
 * - 머리: 이 스킬이 불리는 호출 방식마다 공격 속성 (docs/SIMULATOR_ENGINE.md '호출 방식별 공격 속성' 표와 같음) = 행동 단위
 * - 본체: 1 선언 → 2 macro 실행 macro 묶음(M1, M2 …: 대상·처치 판정·macro 끝이 macro 단위) → 3 macro 끝 → 4 행동 정산 ①②③ → 6 EQ
 * - 시점을 고를 수 있는 묶음은 칸 머리에서 바로 고름 (/api/op-timing)
 */
import React from "react";
import type { EditableMicroOp } from "@/lib/simulator/simTypes";
import { OP_TIMINGS, OP_TIMING_LABEL, type OpTiming } from "@/lib/simulator/opTiming";
import { targetText } from "@/components/heroes/microOpsEditor/opModel";
import { TargetIcon } from "./DevSkillOpsWorkspace";
import { LANE_SHORT, type FlowItem, type FlowLane, type SkillFlow } from "./actionFlow";

/* ---------- 호출 방식별 공격 속성 ---------- */
type Mode = { key: string; name: string; turn: string; cast: string; hit: string; gauge: string; cd: string; counter: string; cc: string };
export const CALL_MODES: Record<string, Mode> = {
  basic: { key: "basic", name: "자기 기본 공격 차례", turn: "O", cast: "O", hit: "O", gauge: "+15", cd: "-", counter: "O", cc: "행동 건너뜀" },
  skill: { key: "skill", name: "스킬 차례", turn: "X", cast: "O", hit: "O", gauge: "+45", cd: "시전 시작에 설정", counter: "O", cc: "행동 건너뜀" },
  chain: { key: "chain", name: "연속 발동", turn: "X", cast: "X", hit: "O", gauge: "X", cd: "시전 뒤부터 다시", counter: "X", cc: "취소" },
  called: { key: "called", name: "조건 발동·스킬 호출", turn: "X", cast: "X", hit: "X", gauge: "X", cd: "영향 없음", counter: "X", cc: "대기 → 다음 같은 사건" },
  passive: { key: "passive", name: "조건 발동 (패시브 사건)", turn: "X", cast: "X", hit: "X", gauge: "X", cd: "-", counter: "X", cc: "취소 (스킬 호출은 대기)" },
  counter: { key: "counter", name: "엄호·반격·협공", turn: "X", cast: "O (평타)", hit: "O", gauge: "+15", cd: "-", counter: "X", cc: "취소" },
};

export function callModesOf(slot: string, ops: EditableMicroOp[], raw: string, heroSkills: Array<{ name: string; ops: EditableMicroOp[]; raw: string; slot: string }>, selfName: string): Mode[] {
  const out: Mode[] = [];
  if (slot === "basic") {
    out.push(CALL_MODES.basic);
    if (heroSkills.some((s) => /^passive/.test(s.slot) && /(반격|엄호|협공)/.test(s.raw))) out.push(CALL_MODES.counter);
  } else if (/^passive/.test(slot)) out.push(CALL_MODES.passive);
  else {
    out.push(CALL_MODES.skill);
    if (/연속\s*발동/.test(raw) || ops.some((o) => o.opKind === "passive_trigger" && !/callSkill:/.test(o.triggerParam || ""))) {
      const pw = raw.match(/연속\s*발동[^\n]*?위력[^\d\n]*(\d+)\s*%/) ?? raw.match(/위력[^\d\n]*(\d+)\s*%[^\n]*연속\s*발동/);
      out.push(pw ? { ...CALL_MODES.chain, name: `연속 발동 (위력 ${pw[1]}%)` } : CALL_MODES.chain);
    }
  }
  const callers = heroSkills.filter((s) => s.name !== selfName && s.ops.some((o) => new RegExp(`callSkill:\\s*${selfName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(o.triggerParam || "")));
  if (callers.length) out.push({ ...CALL_MODES.called, name: `조건 발동·스킬 호출 (${callers.map((c) => c.name).join(", ")})` });
  return out;
}

/** 표 칸 범례 (사용자 2026-12-06: 서술문 대신 칸마다 한 줄) */
const HEAD_LEGEND: Array<[string, string]> = [
  ["자기 차례 소모", "O = 자신의 차례(턴)를 소모함 · X = 차례와 상관없이 끼어듦"],
  ["발동", "O = '~발동 시' 카운터·효과를 변화시킴 · X = 발동 카운터·효과에 영향 없음"],
  ["적중", "O = 맞은 상대의 '적중 당할 시'·내 '적중 시' 반응이 나감 · X = 적중 반응 없음"],
  ["각성 게이지", "이 방식으로 한 번 불릴 때 오르는 각성 게이지 (X = 안 오름)"],
  ["쿨타임", "이 스킬 쿨타임이 어떻게 되는지"],
  ["반격 부름", "O = 상대 반격을 부를 수 있음 · X = 반격을 부르지 않음"],
  ["CC 상태면", "시전자가 행동 제어에 걸려 있을 때 처리"],
  ["아래 macro 묶음", "대상·처치 판정·macro 끝은 macro 단위로 따로 셈"],
];

export function SkillHead({ modes }: { modes: Mode[] }) {
  const cols: Array<[keyof Mode, string]> = [
    ["turn", "자기 차례 소모"],
    ["cast", "발동"],
    ["hit", "적중"],
    ["gauge", "각성 게이지"],
    ["cd", "쿨타임"],
    ["counter", "반격 부름"],
    ["cc", "CC 상태면"],
  ];
  return (
    <div className="border border-[#d0d7de] rounded-xl overflow-hidden bg-white">
      <div className="px-3 py-1.5 text-[13px] font-bold bg-[#17263d] text-white">호출 방식 · 공격 속성 (행동 단위: 한 번 불릴 때마다 한 번)</div>
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="bg-[#f6f8fa]">
            <th className="text-left px-3 py-1 font-semibold">호출 방식</th>
            {cols.map(([, l]) => (
              <th key={l} className="text-left px-2 py-1 font-semibold whitespace-nowrap">
                {l}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {modes.map((m) => (
            <tr key={m.name} className="border-t border-[#eaeef2]">
              <td className="px-3 py-1 font-semibold">{m.name}</td>
              {cols.map(([k]) => (
                <td key={k} className={`px-2 py-1 ${m[k] === "X" ? "text-[#b42318]" : ""}`}>
                  {m[k]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="px-3 py-1.5 border-t border-[#eaeef2] text-[12px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        {HEAD_LEGEND.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="font-semibold whitespace-nowrap">{k}</dt>
            <dd className="m-0">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
    </div>
  );
}

/* ---------- 단계·macro 칸 ---------- */
function TimingSelect({ fi, saving, onSave }: { fi: FlowItem; saving: boolean; onSave: (k: string, v: string) => void }) {
  return (
    <select
      value={fi.chosen ?? ""}
      disabled={saving}
      onChange={(e) => onSave(fi.item.key, e.target.value)}
      onClick={(e) => e.stopPropagation()}
      className={`border rounded-md px-1.5 py-0.5 text-[12.5px] ${fi.chosen ? "border-[#9dbcf2] bg-[#e4efff] font-semibold" : "border-[#d1d9e0] bg-white"}`}
    >
      <option value="">기본 · {fi.item.defaultLabel}</option>
      {OP_TIMINGS.map((t: OpTiming) => (
        <option key={t} value={t}>
          {OP_TIMING_LABEL[t]}
        </option>
      ))}
    </select>
  );
}

const Stage = ({ no, name, children }: { no: string; name: string; children?: React.ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">
    <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1 rounded-full bg-[#2f6fed] text-white text-[12px] font-bold">{no}</span>
    <b className="text-[13.5px]">{name}</b>
    {children}
  </div>
);

const GROUP_LABEL: Record<string, string> = { survival: "생존 후속", watch: "조건 발동", count: "횟수 발동" };

export function buildSections(params: {
  flow: SkillFlow;
  slot: string;
  raw: string;
  saving: string | null;
  onSave: (k: string, v: string) => void;
}) {
  const { flow, slot, raw, saving, onSave } = params;
  type Sec = { key: string; head: React.ReactNode; opIds: string[]; tail?: React.ReactNode; tone?: "stage" | "macro" | "item" | "empty"; add?: Partial<EditableMicroOp> | null };
  return (ops: EditableMicroOp[]): Sec[] => {
    const out: Sec[] = [];
    const byId = new Map(ops.map((o) => [o.id, o]));
    const ids = (lane: FlowLane) => (flow.loose[lane] ?? []).map((e) => e.op.id).filter((id) => byId.has(id));
    const itemSecs = (lane: FlowLane) =>
      flow.items
        .filter((f) => f.lane === lane)
        .map<Sec>((fi) => ({
          key: fi.item.key,
          tone: "item",
          opIds: (fi.item.opIds ?? []).filter((id) => byId.has(id)),
          head: (
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-1.5 rounded bg-white border border-[#d0d7de] text-[11.5px] font-semibold">{GROUP_LABEL[fi.item.group]}</span>
              <b>{fi.item.trigger}</b>
              <span className="ml-auto">
                <TimingSelect fi={fi} saving={saving === fi.item.key} onSave={onSave} />
              </span>
            </div>
          ),
          tail: undefined,
        }));
    const passive = /^passive/.test(slot);
    // 이 스킬에 없는 단계도 번호 순서가 보이게 흐린 줄로 남김
    const empty = (key: string, no: string, name: string, _note?: string) =>
      out.push({ key: `e${key}`, tone: "empty", opIds: [], head: <Stage no={no} name={name} /> });

    // 개전·상시
    if (ids("start").length) out.push({ key: "start", head: <Stage no="·" name="개전·상시 (행동 흐름 밖, 전투 시작 때)" />, opIds: ids("start") });

    // 0 턴 시작
    if (ids("0").length || itemSecs("0").length) {
      out.push({ key: "s0", tone: "stage", head: <Stage no="0" name="턴 시작" />, opIds: ids("0") });
      out.push(...itemSecs("0"));
    } else empty("0", "0", "턴 시작", slot === "basic" ? "지속 피해 틱만 (이 스킬 op 없음)" : "이 스킬에 없음");

    // 1 선언
    const s1 = itemSecs("1");
    if (!passive || s1.length || ids("1").length)
      out.push({
        key: "s1",
        tone: "stage",
        head: (
          <Stage no="1" name="선언" />
        ),
        opIds: ids("1"),
      });
    else empty("1", "1", "선언");
    out.push(...s1);

    // 2 macro 실행: macro 묶음 (macro 단위 = 대상·처치 판정·macro 끝)
    const macros = [...new Set(flow.body.map((b) => b.macro))];
    const killByHit = /해당\s*스킬의\s*직접\s*피해로/.test(raw);
    // 처형 대상을 같은 열로 넓히는 초월 분기 (파이 2초월·6성 6초월) = 마지막 macro(같은 열 피해) 끝에 처형
    const execExt = ops
      .filter((o) => /처형/.test(String(o.name || "")))
      .flatMap((o) => (o.variants || []).filter((v) => /같은\s*열|동일\s*열/.test(String(v.targetFilter || "") + String(v.target || ""))).map((v) => v.minTranscendence))
      .sort((a, b) => a - b)[0];
    macros.forEach((m, k) => {
      const mops = flow.body.filter((b) => b.macro === m && byId.has(b.op.id)).map((b) => byId.get(b.op.id)!);
      const first = mops.find((o) => o.opKind === "damage") ?? mops[0];
      out.push({
        key: `m${m}`,
        tone: "macro",
        head: (
          <Stage no="2" name={`macro 실행 · M${m}`}>
            {first && (() => {
              // 원문 머리줄의 대상 표현 그대로 (예: '단일 적군', '주 스킬 대상과 동일 열 적군'), 없으면 칸 값으로 만든 글
              const t = String(first.target || "").trim() || targetText(first);
              const enemy = first.targetSide === "enemy" || (!first.targetSide && /적/.test(t));
              return (
                <span
                  className={`inline-flex items-center pl-1 pr-2 py-0.5 rounded-full border text-[12.5px] font-semibold ${enemy ? "border-[#f1a7a0] bg-[#fdecea] text-[#b42318]" : "border-[#9dbcf2] bg-[#e4efff] text-[#1d5fae]"}`}
                >
                  <TargetIcon t={t} />
                  {t}
                </span>
              );
            })()}
            {killByHit && k === 0 && <span className="px-1.5 rounded border border-[#e7c96a] bg-[#fff3c9] text-[12px] font-semibold">이 macro 로 처치 = &lsquo;해당 피해로 처치 시&rsquo;</span>}
          </Stage>
        ),
        opIds: mops.map((o) => o.id),
      });
      out.push({
        key: `m${m}end`,
        tone: "stage",
        opIds: [],
        head: (
          <Stage no="3" name={`macro 끝 · M${m}`}>
            {k === macros.length - 1 && k > 0 && execExt ? <span>처형 대상 같은 열 확장 ({execExt}초월부터)</span> : null}
          </Stage>
        ),
      });
    });
    if (!macros.length && !passive) out.push({ key: "m0", tone: "macro", head: <Stage no="2" name="macro 실행" />, opIds: [] });
    const hasS2 = ids("2").length || itemSecs("2").length;
    const hasS3 = ids("3").length || itemSecs("3").length;
    if (!macros.length && passive) {
      if (!hasS2) empty("2", "2", "macro 실행");
      if (!hasS3) empty("3", "3", "macro 끝");
    }
    if (ids("2").length || itemSecs("2").length) {
      out.push({ key: "s2j", tone: "stage", head: <Stage no="2" name="피해 순간 판정·사건 순간 바로" />, opIds: ids("2") });
      out.push(...itemSecs("2"));
    }
    // 3 macro 끝에 붙는 이 스킬의 묶음 (권능 발동 시 등)
    if (ids("3").length || itemSecs("3").length) {
      out.push({ key: "s3", tone: "stage", head: <Stage no="3" name="macro 끝" />, opIds: ids("3") });
      out.push(...itemSecs("3"));
    }
    // 4 행동 정산
    for (const lane of ["4_1", "4_2", "4_3"] as FlowLane[]) {
      const its = itemSecs(lane);
      if (!ids(lane).length && !its.length) {
        empty(lane, "4", `행동 정산 ${LANE_SHORT[lane].slice(1)}`);
        continue;
      }
      out.push({
        key: `s${lane}`,
        tone: "stage",
        head: (
          <Stage no="4" name={`행동 정산 ${LANE_SHORT[lane].slice(1)}`} />
        ),
        opIds: ids(lane),
      });
      out.push(...its);
    }
    // 5 IRQ 실행 (스킬 고유 칸 아님)
    empty("5", "5", "IRQ 실행", "4 에서 올린 반응을 맨 위부터 꺼내 실행 (꺼낸 것도 각자 1~4 다시)");
    // 6 EQ
    if (ids("6").length || itemSecs("6").length) {
      out.push({ key: "s6", tone: "stage", head: <Stage no="6" name="EQ (차례 끝 적재)" />, opIds: ids("6") });
      out.push(...itemSecs("6"));
    } else empty("6", "6", "EQ (차례 끝 적재)");
    // 7 턴 종료
    if (ids("7").length || itemSecs("7").length) {
      out.push({ key: "s7", tone: "stage", head: <Stage no="7" name="턴 종료" />, opIds: ids("7") });
      out.push(...itemSecs("7"));
    } else empty("7", "7", "턴 종료", slot === "basic" ? "턴제 효과 1턴 감소 (이 스킬 op 없음)" : "이 스킬에 없음");
    if (ids("none").length) out.push({ key: "none", tone: "stage", head: <Stage no="?" name="엔진이 실행하지 않는 op (발동 칸을 골라 주세요)" />, opIds: ids("none") });
    // 단계 머리 '+ op': 그 단계에 들어가는 발동 칸으로 새 op (사용자 2026-12-06: 비활성 단계에도 직접 추가). 0·5·7 은 엔진에 그 단계 발동 조건이 없어 null
    const firstMacroGid = (m: string) => flow.body.find((b) => String(b.macro) === m)?.op.macroGroupId;
    const presetOf = (key: string): Partial<EditableMicroOp> | null => {
      const k = key.replace(/^[es]/, "");
      if (key === "start") return { triggerType: "always", condition: "상시" };
      if (k === "1") return { triggerType: slot === "basic" ? "on_basic_count" : "on_skill_count", triggerCount: 1, condition: slot === "basic" ? "자신의 기본 공격 1회 발동 시" : "자신의 스킬 1회 발동 시" };
      const mm = key.match(/^m(\d+)$/);
      if (mm) return { triggerType: "immediate", condition: "즉시", macroGroupId: firstMacroGid(mm[1]) };
      if (key === "m0" || k === "2" || key === "s2j") return { triggerType: "immediate", condition: "즉시" };
      if (/^m\d+end$/.test(key) || k === "3") return { triggerType: "condition", triggerParam: "on_authority", condition: "권능 발동 시" };
      if (k === "4_1") return { triggerType: "condition", triggerParam: "on_revive", condition: "자신 부활 시" };
      if (k === "4_2") return { triggerType: "on_kill", condition: "적군 처치 시" };
      if (k === "4_3") return { triggerType: "condition", triggerParam: "on_enemy_death", condition: "적군 사망 시" };
      if (k === "6") return { triggerType: "on_hit_received_count", triggerCount: 3, queueType: "Enqueue", condition: "자신이 적의 공격 3회 적중 당할 시" };
      return null;
    };
    for (const sec of out) if (sec.tone !== "item" && sec.add === undefined) sec.add = presetOf(sec.key);
    return out;
  };
}
