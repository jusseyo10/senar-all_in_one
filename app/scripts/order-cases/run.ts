// 순서 사례 검사 본체 (order-cases.mjs 가 esbuild 로 묶어서 실행)
import { readFileSync, writeFileSync } from "node:fs";
import * as L from "./lib";
import { CASES } from "./cases";

const [catPath, outPath, optsJson] = process.argv.slice(2);
const opts = JSON.parse(optsJson || "{}") as { only?: string[]; verbose?: string[] };
L.setCatalog(JSON.parse(readFileSync(catPath, "utf8")));

const rows: Array<{ id: string; title: string; ok: boolean; notes: string[]; trail: string[]; error?: string; dump?: string[] }> = [];
for (const c of CASES) {
  if (opts.only?.length && !opts.only.includes(c.id)) continue;
  try {
    const { lines, verdict } = c.run();
    rows.push({ id: c.id, title: c.title, ok: verdict.ok, notes: verdict.notes, trail: verdict.trail,
      dump: opts.verbose?.includes(c.id) || opts.verbose?.includes("all") ? lines.map((l) => `#${l.i} ${l.text}`) : undefined });
  } catch (e) {
    rows.push({ id: c.id, title: c.title, ok: false, notes: [], trail: [], error: String((e as Error)?.stack ?? e).split("\n").slice(0, 3).join(" | ") });
  }
}
writeFileSync(outPath, JSON.stringify({ rows, cases: CASES.map((c) => ({ id: c.id, title: c.title, source: c.source, expect: c.expect })) }));
