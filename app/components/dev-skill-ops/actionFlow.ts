/**
 * Dev-스킬 ops 탭 '발동 순서' — 스킬 하나의 op 를 행동 흐름 0~7 단계에 놓는다.
 * 규칙은 엔진과 같다 (opTiming.listOpTimingItems 의 기본 시점 = opWatch.schedule·scheduleSurvival 규칙).
 *  - 스킬 본체(시전 시·적중 시·치명타 시) = 2 macro 실행, macro 묶음(M1, M2…) 순서
 *  - 상시·전투 시작 = 행동 흐름 밖 (개전)
 *  - 처치 시 = 4 행동 정산 ④ (정산 순서 ① 생존 → ② 사망·상태 반응 → ③ HP N% 이하·권능 후속 → ④ 연속 발동·처치 시, 2026-12-08)
 *  - 감시 묶음·생존 후속·횟수 발동 = 고른 시점 → 없으면 기본 시점
 */
import type { EditableMicroOp } from "@/lib/simulator/simTypes";
import { listOpTimingItems, normalizeOpTiming, stageOfTiming, type OpTiming, type OpTimingItem } from "@/lib/simulator/opTiming";
import { SELF_TRIGGER_CODE, parseWatchTrigger, watchSkipReason } from "@/lib/simulator/opWatch";

export type FlowLane = "start" | "0" | "1" | "2" | "3" | "4_1" | "4_2" | "4_3" | "4_4" | "6" | "7" | "none";

export interface FlowBodyOp {
  op: EditableMicroOp;
  no: number;
  macro: number;
}
export interface FlowItem {
  item: OpTimingItem;
  /** 고른 값 (없으면 undefined = 기본) */
  chosen?: OpTiming;
  effective: OpTiming;
  lane: FlowLane;
}
export interface SkillFlow {
  body: FlowBodyOp[];
  /** 레인별 본체 밖 op (상시·처치 시·엔진이 못 읽는 조건) */
  loose: Record<FlowLane, FlowBodyOp[]>;
  items: FlowItem[];
  /** op id → 단계 글 (편집기 표시용) */
  stageText: Map<string, string>;
}

const TIER_LANE: Record<string, FlowLane> = { settle_1: "4_1", settle_react: "4_2", settle_hp: "4_3", settle_chain: "4_4" };
export const LANE_SHORT: Record<FlowLane, string> = {
  start: "개전·상시",
  "0": "0 턴 시작",
  "1": "1 선언",
  "2": "2 macro 실행",
  "3": "3 macro 끝",
  "4_1": "4① 생존 후속",
  "4_2": "4② 사망·상태 반응",
  "4_3": "4③ HP N% 이하·권능 후속",
  "4_4": "4④ 연속 발동·처치 시",
  "6": "6 EQ",
  "7": "7 턴 종료",
  none: "엔진 미실행",
};

export function laneOfTiming(t: OpTiming, declareEvent?: boolean): FlowLane {
  if (TIER_LANE[t]) return TIER_LANE[t];
  return String(stageOfTiming(t, declareEvent)) as FlowLane;
}

const isPassiveSlot = (slot: string) => /^passive/.test(slot);

export function buildSkillFlow(params: {
  heroId: string;
  heroName: string;
  formId: string;
  form: string;
  row: { id: string; slot: string; name: string; raw_excerpt?: string | null };
  ops: EditableMicroOp[];
  values: Record<string, string>;
}): SkillFlow {
  const { heroId, heroName, formId, form, row, ops, values } = params;
  const items = listOpTimingItems(
    [{ id: heroId, name: heroName }],
    [{ id: formId, hero_id: heroId, form }],
    [{ id: row.id, hero_id: heroId, form_id: formId, slot: row.slot, name: row.name, raw_excerpt: row.raw_excerpt ?? "", micro_ops_json: JSON.stringify(ops) }]
  );
  const inItem = new Set(items.flatMap((i) => i.opIds ?? []));
  const macroNo = new Map<string, number>();
  const body: FlowBodyOp[] = [];
  const loose = Object.fromEntries(Object.keys(LANE_SHORT).map((k) => [k, [] as FlowBodyOp[]])) as Record<FlowLane, FlowBodyOp[]>;
  const stageText = new Map<string, string>();
  const passive = isPassiveSlot(row.slot);

  const flowItems: FlowItem[] = items.map((item) => {
    const chosen = normalizeOpTiming(values[item.key]);
    const effective = chosen ?? item.defaultTiming;
    return { item, chosen, effective, lane: laneOfTiming(effective, item.declareEvent) };
  });
  for (const fi of flowItems) for (const id of fi.item.opIds ?? []) stageText.set(id, LANE_SHORT[fi.lane].replace(/ .*/, "") + (fi.chosen ? "*" : ""));

  ops.forEach((op, i) => {
    const no = i + 1;
    if (inItem.has(op.id)) return;
    const gid = op.macroGroupId || `solo_${op.id}`;
    if (!macroNo.has(gid)) macroNo.set(gid, macroNo.size + 1);
    const entry: FlowBodyOp = { op, no, macro: macroNo.get(gid)! };
    const tt = String(op.triggerType || "immediate");
    let lane: FlowLane;
    // 감시표 대신 엔진 전용 코드가 실행하는 op (watchSkipReason): 그 코드가 도는 자리
    const code = parseWatchTrigger(op)?.code ?? SELF_TRIGGER_CODE[tt];
    const skip = code ? watchSkipReason(heroName, code, op) : null;
    const survivalLane = (kind: string) => flowItems.find((f) => f.item.key.endsWith(`survival:${kind}`))?.lane;
    if (skip) {
      if (/반격|협공/.test(skip)) lane = "6";
      else if (/권능 보호막/.test(skip)) lane = "3";
      else if (/불굴/.test(skip)) lane = survivalLane("indomitable") ?? "4_1";
      else if (/부활/.test(skip)) lane = survivalLane("revive") ?? "4_1";
      else if (/선언/.test(skip)) lane = "1";
      else if (/역할 지원/.test(skip)) lane = "start";
      else if (/연속 발동/.test(skip)) lane = "4_4";
      else lane = "none";
      loose[lane].push(entry);
      stageText.set(op.id, LANE_SHORT[lane].replace(/ .*/, ""));
      return;
    }
    // 생존 장치 자체(권능·부활·불사·불굴)·처형 = 피해 순간 판정
    if (tt === "condition" && !code && (op.opKind === "survival" || op.opKind === "revive" || /처형/.test(String(op.name || "")))) {
      loose["2"].push(entry);
      stageText.set(op.id, "2 판정");
      return;
    }
    if (tt === "always" || tt === "on_battle_start") lane = "start";
    else if (passive && tt === "immediate") lane = "start";
    else if (tt === "immediate" || tt === "on_hit" || tt === "on_crit") lane = "2";
    else if (tt === "on_kill") lane = "4_4";
    else if (/count$/.test(tt)) lane = "6";
    else if (tt === "on_death") lane = "4_2";
    else if (tt === "on_hp_below") lane = "4_3";
    else lane = "none"; // 조건(글로만) 등: 감시표가 못 읽어 엔진이 실행하지 않음
    if (lane === "2") body.push(entry);
    else loose[lane].push(entry);
    stageText.set(op.id, lane === "2" ? `2 M${entry.macro}` : LANE_SHORT[lane].replace(/ .*/, ""));
  });
  return { body, loose, items: flowItems, stageText };
}
