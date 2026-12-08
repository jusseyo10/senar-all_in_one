"use client";

/**
 * 스킬 단위 편집 보기 (Dev-스킬 ops 탭, 사용자 2026-12-06 "스킬 단위, 스킬 attribute 기반으로 판단")
 * - 머리: 이 스킬이 불리는 호출 방식마다 공격 속성 (docs/SIMULATOR_ENGINE.md '호출 방식별 공격 속성' 표와 같음) = 행동 단위
 * - 본체: 1 선언 → 2 macro 실행 macro 묶음(M1, M2 …: 대상·처치 판정·macro 끝이 macro 단위) → 3 macro 끝 → 4 행동 정산 ①②③④ → 6 EQ
 * - 시점을 고를 수 있는 묶음은 칸 머리에서 바로 고름 (/api/op-timing)
 */
import React from "react";
import { DEFAULT_SIM_TUNING, type EditableMicroOp } from "@/lib/simulator/simTypes";
import { OP_TIMINGS, OP_TIMING_LABEL, type OpTiming } from "@/lib/simulator/opTiming";
import { parseWatchTrigger } from "@/lib/simulator/opWatch";
import { LANE_SHORT, type FlowItem, type FlowLane, type SkillFlow } from "./actionFlow";

/* ---------- 호출 방식별 공격 속성 ---------- */
type Mode = { key: string; name: string; desc?: string; turn: string; cast: string; hit: string; gauge: string; cd: string; counter: string; cc: string };
/**
 * 엔진에 있는 호출 방식 전부 (docs/SIMULATOR_ENGINE.md '호출 방식별 공격 속성' 표, battleEngine executeSkill reasonTag
 * 없음=자기 차례 / chain / passive / counter(반격·엄호·협공) / reaction, 그 밖에 합성 스킬 추가타·지속 피해/회복 틱).
 * 탭 맨 위 '호출 방식 전체' 표가 이 순서대로 전부 보여 줌. 스킬 편집 머리 표는 그 스킬에 해당하는 줄만
 */
export const CALL_MODES: Record<string, Mode> = {
  basic: { key: "basic", name: "자기 기본 공격 차례", desc: "속도 순으로 돌아오는 자기 차례의 기본 공격 (턴 시작·종료 있음)", turn: "O", cast: "O", hit: "O", gauge: "+15", cd: "-", counter: "O", cc: "행동 건너뜀" },
  skill: { key: "skill", name: "스킬 차례", desc: "진영 교대로 쓰는 스킬·각성기 (턴 시작·종료 없음)", turn: "X", cast: "O", hit: "O", gauge: "+45", cd: "시전 시작에 설정", counter: "O", cc: "행동 건너뜀" },
  chain: { key: "chain", name: "연속 발동", desc: "'해당 스킬로 처치 시 연속 발동' 으로 같은 스킬이 한 번 더 나감 (원래 스킬 1회당 최대 N회)", turn: "X", cast: "X", hit: "O", gauge: "X", cd: "시전 뒤부터 다시", counter: "X", cc: "취소" },
  called: { key: "called", name: "조건 발동·스킬 호출", desc: "'별개 취급' 조건 발동 스킬, '~시 [스킬] 발동' 으로 다른 스킬을 부름", turn: "X", cast: "X", hit: "X", gauge: "X", cd: "영향 없음", counter: "X", cc: "대기 → 다음 같은 사건" },
  followup: { key: "followup", name: "추가타", desc: "패시브 조건이 맞을 때 나가는 피해 (합성 스킬, 시간 0)", turn: "X", cast: "X", hit: "X", gauge: "X", cd: "영향 없음", counter: "X", cc: "피해 있으면 취소" },
  passive: { key: "passive", name: "패시브 효과", desc: "피해 없는 조건 발동 (표식·버프·디버프 부여 등). 행동 아님", turn: "X", cast: "X", hit: "X", gauge: "X", cd: "-", counter: "X", cc: "취소" },
  counterBack: { key: "counterBack", name: "반격", desc: "적의 공격을 받은 뒤 기본 공격으로 되받아침 (보유 영웅만)", turn: "X", cast: "O (평타)", hit: "O", gauge: "+15", cd: "-", counter: "X", cc: "취소" },
  guard: { key: "guard", name: "엄호", desc: "아군이 공격받을 때 대신 기본 공격으로 나섬 (보유 영웅만)", turn: "X", cast: "O (평타)", hit: "O", gauge: "+15", cd: "-", counter: "X", cc: "취소" },
  combo: { key: "combo", name: "협공", desc: "아군 공격에 맞춰 기본 공격을 더함 (보유 영웅만)", turn: "X", cast: "O (평타)", hit: "O", gauge: "+15", cd: "-", counter: "X", cc: "취소" },
  reaction: { key: "reaction", name: "막기 반응", desc: "막기 N회 시 나가는 공격. 막기 반응·적중 없는 조건 발동을 막아서는 다시 안 나감", turn: "X", cast: "O", hit: "O", gauge: "X", cd: "-", counter: "X", cc: "취소" },
  dot: { key: "dot", name: "지속 피해 틱", desc: "화상·출혈·중독 등 (고통 감내 분할 포함). 타격 1번짜리 작은 행동, 방호·링크 X, 무효화·불굴 1회 차감", turn: "턴 시작에 처리", cast: "X", hit: "X", gauge: "X", cd: "-", counter: "X", cc: "해당 없음" },
  hot: { key: "hot", name: "지속 회복 틱", desc: "지속 회복 효과. 턴 시작에 지속 피해보다 먼저 처리", turn: "턴 시작에 처리", cast: "X", hit: "X", gauge: "X", cd: "-", counter: "X", cc: "해당 없음" },
};

const COUNTER_KEYS: Array<[RegExp, string]> = [
  [/반격/, "counterBack"],
  [/엄호/, "guard"],
  [/협공/, "combo"],
];

export function callModesOf(slot: string, ops: EditableMicroOp[], raw: string, heroSkills: Array<{ name: string; ops: EditableMicroOp[]; raw: string; slot: string }>, selfName: string): Mode[] {
  const out: Mode[] = [];
  if (slot === "basic") {
    out.push(CALL_MODES.basic);
    const pas = heroSkills.filter((s) => /^passive/.test(s.slot)).map((s) => s.raw).join("\n");
    for (const [re, k] of COUNTER_KEYS) if (re.test(pas)) out.push(CALL_MODES[k]);
  } else if (/^passive/.test(slot)) {
    const isBlock = (o: EditableMicroOp) => parseWatchTrigger(o)?.code === "on_block_count";
    if (ops.some(isBlock)) out.push(CALL_MODES.reaction);
    if (ops.some((o) => o.opKind === "damage" && !isBlock(o))) out.push(CALL_MODES.followup);
    if (!out.length || ops.some((o) => o.opKind !== "damage" && !/callSkill:/.test(o.triggerParam || ""))) out.push(CALL_MODES.passive);
  } else {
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

const MODE_COLS: Array<[keyof Mode, string]> = [
  ["turn", "자기 차례 소모"],
  ["cast", "발동"],
  ["hit", "적중"],
  ["gauge", "각성 게이지"],
  ["cd", "쿨타임"],
  ["counter", "반격 부름"],
  ["cc", "CC 상태면"],
];

/** 표 칸 범례 (사용자 2026-12-06: 서술문 대신 칸마다 한 줄, 탭 맨 위 표에 한 번만) */
export const HEAD_LEGEND: Array<[string, string]> = [
  ["자기 차례 소모", "O = 자신의 차례(턴)를 소모함 · X = 차례와 상관없이 끼어듦"],
  ["발동", "O = '~발동 시' 카운터·효과를 변화시킴 · X = 발동 카운터·효과에 영향 없음"],
  ["적중", "O = 맞은 상대의 '적중 당할 시'·내 '적중 시' 반응이 나감 · X = 적중 반응 없음"],
  ["각성 게이지", "이 방식으로 한 번 불릴 때 오르는 각성 게이지 (X = 안 오름)"],
  ["쿨타임", "이 스킬 쿨타임이 어떻게 되는지"],
  ["반격 부름", "O = 상대 반격을 부를 수 있음 · X = 반격을 부르지 않음"],
  ["CC 상태면", "시전자가 행동 제어에 걸려 있을 때 처리"],
  ["macro 단위", "대상·처치 판정·macro 끝은 스킬 안 macro 묶음(M1, M2 …)마다 따로 셈"],
];

function ModeTable({ modes, withDesc }: { modes: Mode[]; withDesc?: boolean }) {
  return (
    <table className="w-full text-[12.5px]">
      <thead>
        <tr className="bg-[#f6f8fa]">
          <th className="text-left px-3 py-1 font-semibold">호출 방식</th>
          {withDesc && <th className="text-left px-2 py-1 font-semibold">무엇</th>}
          {MODE_COLS.map(([, l]) => (
            <th key={l} className="text-left px-2 py-1 font-semibold whitespace-nowrap">
              {l}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {modes.map((m) => (
          <tr key={m.name} className="border-t border-[#eaeef2] align-top">
            <td className="px-3 py-1 font-semibold whitespace-nowrap">{m.name}</td>
            {withDesc && <td className="px-2 py-1">{m.desc}</td>}
            {MODE_COLS.map(([k]) => (
              <td key={k} className={`px-2 py-1 ${withDesc ? "whitespace-nowrap" : ""} ${m[k] === "X" ? "text-[#b42318]" : ""}`}>
                {m[k]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 탭 맨 위: 엔진에 있는 호출 방식 전부 + 칸 범례 (한 번만) */
export function CallModesTable() {
  const [open, setOpen] = React.useState(false);
  return (
    <section className="bg-white border border-[#cfd8e3] rounded-xl shadow-[0_1px_4px_rgba(23,38,61,.10)] overflow-hidden">
      <button onClick={() => setOpen(!open)} className="w-full px-4 py-2 flex items-center gap-2 text-left text-[13.5px] font-extrabold bg-[#f6f8fa]">
        <span>호출 방식 전체 · 공격 속성 (행동 단위: 한 번 불릴 때마다 한 번)</span>
        <span className="ml-auto text-[12px] font-semibold">{open ? "접기 ▲" : "펼치기 ▼"}</span>
      </button>
      {open && (
        <div className="border-t border-[#e3e8ef]">
          <ModeTable modes={Object.values(CALL_MODES)} withDesc />
          <dl className="px-3 py-1.5 border-t border-[#eaeef2] text-[12px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            {HEAD_LEGEND.map(([k, v]) => (
              <React.Fragment key={k}>
                <dt className="font-semibold whitespace-nowrap">{k}</dt>
                <dd className="m-0">{v}</dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}

/** 스킬 편집 머리: 이 스킬에 해당하는 호출 방식 줄만 (범례는 탭 맨 위 표) */
export function SkillHead({ modes }: { modes: Mode[] }) {
  return (
    <div>
      {/* 제목 = 아래 '실행 순서' 와 같은 양식 (사용자 2026-12-06) */}
      <div className="mt-1 mb-1 flex items-center gap-2">
        <span className="text-[14px] font-extrabold whitespace-nowrap">호출 방식 · 공격 속성</span>
        <span className="flex-1 border-t-2 border-[#2f6fed]/40" />
      </div>
      <div className="border border-[#d0d7de] rounded-xl overflow-hidden bg-white">
        <ModeTable modes={modes} />
      </div>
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

/** 각성 게이지 (엔진 공통, 스킬 op 아님): 같은 형태의 각성 스킬 원문으로 각성 패시브 여부·게이지·감소량 */
export type GaugeInfo = { basic: number; skill: number; passive: null | { cost: number; decay: number } };
export function gaugeInfoOf(siblings: Array<{ slot: string; raw?: string | null }>): GaugeInfo | null {
  const aw = siblings.find((x) => x.slot === "awakening");
  if (!aw) return null;
  const raw = String(aw.raw || "");
  const active = raw.split(/부가효과\s*상세|스킬\s*강화\s*효과/)[0];
  const cost = Number((raw.match(/\[각성\s*게이지\]\s*:\s*(\d+)/) || [])[1] ?? 100);
  // 엔진 compiler isAwakeningPassive 와 같은 기준: [상시] 효과가 있고, 막기·피격 반응 말고는 피해 줄이 없음
  const dmgLines = active.split(/\r?\n/).filter((l) => /\d+%\s*만큼.*\d+\s*회\s*(?:관통\s*)?(?:고정\s*)?피해/.test(l) && !/막기\s*성공|적중당할\s*시|피격\s*시/.test(l));
  const passive = /\[상시\]/.test(active) && !/변신\s*\[상시\]/.test(active) && !dmgLines.length;
  const decayM = raw.match(/\[각성\s*게이지\s*감소\]\s*:\s*(\d+)/);
  return {
    basic: DEFAULT_SIM_TUNING.basicGaugeGain,
    skill: DEFAULT_SIM_TUNING.skillGaugeGain,
    passive: passive ? { cost, decay: decayM ? Number(decayM[1]) : Math.round(cost * 0.33) } : null,
  };
}
/** 엔진 공통 줄 (편집 불가): 연한 회색 상자 */
const EngineNote = ({ children }: { children: React.ReactNode }) => (
  <span className="px-2 py-0.5 rounded-md bg-[#eef1f4] border border-[#d5dbe3] text-[12.5px] font-semibold text-[#334155]">
    <b className="mr-1">엔진 공통</b>
    {children}
  </span>
);
const gaugeNotes = (g: GaugeInfo | null | undefined, at: "declare" | "skill_end" | "turn_end", slot: string): React.ReactNode[] => {
  if (!g) return [];
  const isSkill = /^skill/.test(slot);
  const isBasic = slot === "basic";
  if (g.passive) {
    // 각성 패시브 영웅(아리스): 켜져 있으면 스킬·기본 공격으로 게이지가 오르지 않고, 기본 공격 턴 끝마다 감소
    if (at === "declare" && isSkill)
      return [
        <EngineNote key="off">각성 패시브 꺼짐: 각성 게이지 +{g.skill} (선언 때) → {g.passive.cost} 도달 시 각성 패시브 켜짐, [상시] 효과는 이 스킬부터 · 회복·해제는 이 행동 정산 뒤</EngineNote>,
        <EngineNote key="on">각성 패시브 켜짐: 각성 게이지 증가 없음</EngineNote>,
      ];
    if (at === "turn_end" && isBasic)
      return [
        <EngineNote key="off">각성 패시브 꺼짐: 각성 게이지 +{g.basic}</EngineNote>,
        <EngineNote key="on">각성 패시브 켜짐: 각성 게이지 증가 없음, 각성 게이지 −{g.passive.decay} (0 이 되면 꺼짐)</EngineNote>,
      ];
    return [];
  }
  if (at === "skill_end" && isSkill) return [<EngineNote key="g">각성 게이지 +{g.skill} (스킬 차례 끝)</EngineNote>];
  if (at === "turn_end" && isBasic) return [<EngineNote key="g">각성 게이지 +{g.basic} (기본 공격 턴 끝)</EngineNote>];
  return [];
};

const GROUP_LABEL: Record<string, string> = { survival: "생존 후속", watch: "조건 발동", count: "조건 발동" };

export function buildSections(params: {
  flow: SkillFlow;
  slot: string;
  raw: string;
  saving: string | null;
  onSave: (k: string, v: string) => void;
  /** 각성 게이지 (엔진 공통) 줄 표시용, gaugeInfoOf(같은 형태 스킬) */
  gauge?: GaugeInfo | null;
}) {
  const { flow, slot, raw, saving, onSave, gauge } = params;
  type Sec = { key: string; head: React.ReactNode; opIds: string[]; tail?: React.ReactNode; tone?: "stage" | "macro" | "item" | "empty"; add?: Partial<EditableMicroOp> | null; group?: string };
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
              {/* 종류 배지 + 어떤 조건인지 = 상자 머리에서 가장 눈에 띄게 (사용자 2026-12-06) */}
              <span className="px-2 py-0.5 rounded-md bg-[#334155] text-white text-[12.5px] font-bold">{GROUP_LABEL[fi.item.group]}</span>
              <b className="text-[14.5px] font-extrabold text-[#17263d]">{fi.item.trigger}</b>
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
          <Stage no="1" name="선언">{gaugeNotes(gauge, "declare", slot)}</Stage>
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
      out.push({
        key: `m${m}`,
        tone: "macro",
        group: `M${m}`,
        head: (
          <Stage no="2" name="macro 실행">
            {/* 대상 pill 은 뺌: 초월로 대상 수가 바뀌어도 그대로라 헷갈림, 대상은 아래 표에 다 있음 (사용자 2026-12-06) */}
            {killByHit && k === 0 && <span className="px-1.5 rounded border border-[#e7c96a] bg-[#fff3c9] text-[12px] font-semibold">이 macro 로 처치 = &lsquo;해당 피해로 처치 시&rsquo;</span>}
          </Stage>
        ),
        opIds: mops.map((o) => o.id),
      });
      out.push({
        key: `m${m}end`,
        tone: "stage",
        group: `M${m}`,
        opIds: [],
        head: (
          <Stage no="3" name="macro 끝">
            {k === macros.length - 1 && k > 0 && execExt ? <span>처형 대상 같은 열 확장 ({execExt}초월부터)</span> : null}
          </Stage>
        ),
      });
    });
    // macro 가 없는 스킬(패시브 등)도 스킬 안은 전부 sub-macro 하나 → 아래 2·3 단계를 M1 로 묶음 (사용자 2026-12-06)
    const m1Start = out.length;
    if (!macros.length && !passive) {
      out.push({ key: "m0", tone: "macro", head: <Stage no="2" name="macro 실행" />, opIds: [] });
      if (!(ids("3").length || itemSecs("3").length)) out.push({ key: "m0end", tone: "stage", head: <Stage no="3" name="macro 끝" />, opIds: [] });
    }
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
    if (!macros.length) for (let i = m1Start; i < out.length; i++) out[i].group = "M1";
    // 4 행동 정산
    for (const lane of ["4_1", "4_2", "4_3", "4_4"] as FlowLane[]) {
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
    // 스킬 차례 끝: 각성 게이지 (엔진 공통, 스킬 op 아님)
    const skillEnd = gaugeNotes(gauge, "skill_end", slot);
    if (skillEnd.length) out.push({ key: "sEnd", tone: "stage", head: <Stage no="·" name="스킬 차례 끝">{skillEnd}</Stage>, opIds: [], add: null });
    // 7 턴 종료
    const turnEnd = gaugeNotes(gauge, "turn_end", slot);
    if (ids("7").length || itemSecs("7").length || turnEnd.length) {
      out.push({ key: "s7", tone: "stage", head: <Stage no="7" name="턴 종료">{turnEnd}</Stage>, opIds: ids("7") });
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
      if (/^m\d+end$/.test(key) || k === "3") return null; // macro 끝 = 권능 보호막·같은 열 처형 (엔진 고정, '권능 발동 시' 후속은 4③)
      if (k === "4_1") return { triggerType: "condition", triggerParam: "on_revive", condition: "자신 부활 시" };
      if (k === "4_2") return { triggerType: "condition", triggerParam: "on_enemy_death", condition: "적군 사망 시" };
      if (k === "4_3") return { triggerType: "condition", triggerParam: "on_authority", condition: "권능 발동 시" };
      if (k === "4_4") return { triggerType: "on_kill", condition: "적군 처치 시" };
      if (k === "6") return { triggerType: "on_hit_received_count", triggerCount: 3, queueType: "Enqueue", condition: "자신이 적의 공격 3회 적중 당할 시" };
      return null;
    };
    for (const sec of out) if (sec.tone !== "item" && sec.add === undefined) sec.add = presetOf(sec.key);
    return out;
  };
}
