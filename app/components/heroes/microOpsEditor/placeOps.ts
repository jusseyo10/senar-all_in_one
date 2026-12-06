/** op 를 원문 줄(새 분해기 lines)에 붙이고 줄 순서로 정렬 */
import type { DecodeLine } from "@/lib/simulator/componentOpsDecoder";
import type { EditableMicroOp } from "@/lib/simulator/simTypes";
import { cleanName, fixLine } from "./opModel";

export type Dec = { ops: EditableMicroOp[]; lines: DecodeLine[] };
export const srcOf = (op: EditableMicroOp) => (op.payload as { srcLine?: string } | undefined)?.srcLine;
const nName = (x?: string) => cleanName(x).replace(/\s+/g, "").replace(/데미지/g, "피해");
const isOpLine = (l: DecodeLine) => l.mode === "base" || l.mode === "add" || l.mode === "none";

/** op 마다 원문 줄 번호를 정하고(srcLine), 줄 순서로 정렬. 못 찾으면 -1 (맨 아래 '원문 줄에 붙지 않은 op') */
export function placeOps(ops: EditableMicroOp[], dec: Dec): { ops: EditableMicroOp[]; lineOf: number[]; decToDraft: Map<string, string> } {
  const lines = dec.lines;
  const decIds = new Set(dec.ops.map((o) => o.id));
  // 분해기 op 와 id 가 같은 op 는 먼저 짝을 정해 둔다
  const used = new Set<string>(ops.map((o) => o.id).filter((id) => decIds.has(id)));
  const decToDraft = new Map<string, string>();
  for (const id of used) decToDraft.set(id, id);
  const idLine = (id: string) => lines.findIndex((l) => (l.mode === "base" || l.mode === "add") && l.opIds.includes(id));
  const sameOp = (o: EditableMicroOp, op: EditableMicroOp) => o.opKind === op.opKind && nName(o.name) === nName(op.name);
  /** 아직 짝이 없는 분해기 op 중 이 op 와 같은 것 (줄 후보가 있으면 그 줄 안에서) */
  const claim = (op: EditableMicroOp, inLines?: number[]): EditableMicroOp | undefined => {
    const pool = dec.ops.filter((o) => !used.has(o.id) && (!inLines || inLines.includes(idLine(o.id))));
    const d = pool.find((o) => sameOp(o, op)) || pool.find((o) => nName(o.name) === nName(op.name));
    if (d) {
      used.add(d.id);
      decToDraft.set(d.id, op.id);
    }
    return d;
  };
  const byName = (op: EditableMicroOp): { li: number; sc: number } => {
    // 효과 이름이 들어 있는 원문 줄. 호출 스킬 안 줄(call: 아일린 부활 시 청천벽력·진의 '각 공격마다 방어력 감소')도 후보.
    // 이름 바로 뒤가 숫자·[·( 이거나 줄 끝인 줄을 먼저 (감전 → '감전 [35% 확률]', '감전 효과 적용 확률 증가' 는 뒤로)
    const lineKey = (l: DecodeLine) => fixLine(l.text).replace(/데미지/g, "피해").replace(/[[\]]/g, "");
    const score = (l: DecodeLine, nm: string) => {
      if (!(isOpLine(l) || l.mode === "call")) return 0;
      const t = lineKey(l);
      const at = t.indexOf(nm);
      if (at < 0) return 0;
      const next = t.charAt(at + nm.length);
      return !next || /[0-9(%:,]/.test(next) ? 2 : 1;
    };
    let out = { li: -1, sc: 0 };
    for (const nm of [nName(op.payload?.effectName || op.name), nName(op.name)]) {
      const key = nm.replace(/[[\]]/g, "");
      if (key.length < 2) continue;
      let best = -1;
      let bestScore = 0;
      lines.forEach((l, i) => {
        const sc = score(l, key);
        if (sc > bestScore) {
          best = i;
          bestScore = sc;
        }
      });
      if (best >= 0) return { li: best, sc: bestScore };
    }
    return out;
  };
  const idx = ops.map((op) => {
    const src = srcOf(op);
    const byId = decIds.has(op.id) ? idLine(op.id) : -1;
    if (src) {
      const cands = lines.map((l, i) => (fixLine(l.text) === fixLine(src) ? i : -1)).filter((i) => i >= 0);
      if (cands.length) {
        if (cands.includes(byId)) return byId;
        // 같은 글 줄이 여럿이면 같은 효과 op 를 만든 줄
        const d = claim(op, cands);
        if (d) return idLine(d.id);
        return cands.find((i) => isOpLine(lines[i])) ?? cands[0];
      }
      if (src === "(붙지 않음)") return -1;
    }
    if (byId >= 0) return byId;
    const d = claim(op);
    if (d) {
      const li = idLine(d.id);
      // 분해기 op 이름이 같아도 그 줄이 효과 이름과 맞지 않으면(감전 ↔ '감전 효과 적용 확률 증가') 이름이 딱 맞는 줄로
      const nb = byName(op);
      if (li >= 0 && nb.sc === 2 && nb.li !== li) {
        const t = fixLine(lines[li].text).replace(/[[\]]/g, "");
        const nm = nName(op.payload?.effectName || op.name).replace(/[[\]]/g, "");
        const at = t.indexOf(nm);
        const next = at >= 0 ? t.charAt(at + nm.length) : "x";
        if (at < 0 || (next && !/[0-9(%:,]/.test(next))) return nb.li;
      }
      if (li >= 0) return li;
    }
    const c = fixLine(op.coeffOrValue);
    const byText = c.length > 3 ? lines.findIndex((l) => fixLine(l.text).includes(c) || (fixLine(l.text).length > 3 && c.includes(fixLine(l.text)))) : -1;
    if (byText >= 0) return byText;
    return byName(op).li;
  });
  const order = ops.map((op, i) => ({ op, li: idx[i], i })).sort((a, b) => (a.li < 0 ? 1e9 : a.li) - (b.li < 0 ? 1e9 : b.li) || a.i - b.i);
  return {
    ops: order.map(({ op, li }) =>
      li >= 0 && srcOf(op) !== lines[li].text ? { ...op, payload: { ...(op.payload || {}), srcLine: lines[li].text } } : op
    ),
    lineOf: order.map((x) => x.li),
    decToDraft,
  };
}

