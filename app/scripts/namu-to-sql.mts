/**
 * 나무위키 문서를 받아 포털 파서(lib/skillParser.ts 의 parseNamuHeroHtml)로 나눈 뒤,
 * 이미 DB 에 있는 형태의 스킬(같은 칸 slot)만 고치는 마이그레이션 SQL 을 만든다.
 * - 스킬 행을 지우지 않으므로 Micro-Ops(micro_ops_json)·코멘트는 그대로 남는다.
 *   원문이 바뀐 스킬은 micro_ops_dirty=1 (검토 필요) 로 표시.
 * - 기초 스탯은 파싱된 값만 json_patch 로 덮어쓴다(다른 키는 유지).
 * 나무위키는 자동 요청을 Cloudflare 봇 확인(403)으로 막는 경우가 많다 → 주소 대신 브라우저에서 저장한 HTML 파일 경로를 줘도 됨.
 * 주의: 이 SQL 은 구성요소의 applied_effect_ids 등 효과 연결 정보를 만들지 않는다(포털의 mergeParsedComponents 참고).
 *   npx tsx scripts/namu-to-sql.mts drizzle/0030_xxx.sql 100596-6=https://namu.wiki/w/... 100596-awakened=https://...
 *
 * 전체 점검 모드 (DB 는 바꾸지 않음): 포털을 켠 상태에서
 *   npx tsx scripts/namu-to-sql.mts --check http://127.0.0.1:5180
 *   → namu-cache/report.md (누락·오류 목록), namu-cache/all.sql (전체 갱신 SQL, 적용은 따로 결정)
 */
import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { parseNamuHeroHtml } from "../lib/skillParser";

const argv = process.argv.slice(2);
if (argv[0] === "--check") {
  await checkAll(argv[1] || "http://127.0.0.1:5180");
  process.exit(0);
}
const [out, ...pairs] = argv;
if (!out || !pairs.length) {
  console.error("사용법: npx tsx scripts/namu-to-sql.mts <출력.sql> <formId>=<나무위키 주소> ...");
  process.exit(1);
}
const q = (v: unknown) => (v === null || v === undefined ? "NULL" : typeof v === "number" ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const lines: string[] = [`-- 나무위키 재파싱 (${new Date().toISOString().slice(0, 10)}, scripts/namu-to-sql.mts). 스킬 행은 지우지 않고 원문·파싱 결과만 갱신, Micro-Ops 유지`];
mkdirSync("namu-cache", { recursive: true });
for (const pair of pairs) {
  const i = pair.indexOf("=");
  const formId = pair.slice(0, i);
  const url = pair.slice(i + 1);
  let html: string;
  if (/^https?:/.test(url)) {
    const resp = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } });
    console.log(`[${formId}] HTTP ${resp.status} ${decodeURIComponent(url)}`);
    if (!resp.ok) process.exit(2); // 나무위키는 Cloudflare 봇 확인으로 403 을 주는 경우가 많음 → 브라우저에서 저장한 파일 경로를 넣을 것
    html = await resp.text();
  } else {
    html = readFileSync(url, "utf8"); // 브라우저에서 Ctrl+S 로 저장한 나무위키 문서
    console.log(`[${formId}] 파일 ${url}`);
  }
  writeFileSync(`namu-cache/${formId}.html`, html);
  const p = parseNamuHeroHtml(html);
  console.log(`  역할=${p.role} 스탯키=${Object.keys(p.stats).length} 스킬=${p.skills.length}`);
  if (!p.skills.length) {
    console.error("  스킬 표를 찾지 못함 (나무위키 문서 구조가 바뀌었거나 차단 페이지일 수 있음). namu-cache 의 html 을 확인하세요.");
    process.exit(3);
  }
  lines.push(`-- ${formId} ← ${decodeURIComponent(url)}`);
  for (const sk of p.skills) {
    console.log(`  - ${sk.slot} ${sk.name} 쿨=${sk.cooldown_seconds} 구성요소=${sk.components.length}`);
    const id = `${formId}-${sk.slot}`;
    lines.push(
      `UPDATE hero_skills SET micro_ops_dirty = CASE WHEN raw_excerpt IS NOT ${q(sk.clean_excerpt)} THEN 1 ELSE micro_ops_dirty END, ` +
        `name = ${q(sk.name)}, cooldown_seconds = ${q(sk.cooldown_seconds)}, awakening_gauge_cost = ${q(sk.awakening_gauge_cost)}, ` +
        `raw_excerpt = ${q(sk.clean_excerpt)}, components_json = ${q(JSON.stringify(sk.components))}, ` +
        `review_status = '나무위키 표 파싱 완료' WHERE id = ${q(id)};`
    );
  }
  if (Number(p.stats.hp) > 0 && Number(p.stats.defense) > 0) {
    lines.push(`UPDATE hero_forms SET base_stats_json = json_patch(base_stats_json, ${q(JSON.stringify(p.stats))}) WHERE id = ${q(formId)};`);
  }
}
writeFileSync(out, lines.join("\n") + "\n");
console.log(`→ ${out} (${lines.length} 줄)`);

/* ---------------- 전체 점검 ---------------- */
async function checkAll(api: string) {
  mkdirSync("namu-cache", { recursive: true });
  const list = ((await (await fetch(`${api}/api/heroes`)).json()) as any).heroes as any[];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const rep: string[] = [`# 나무위키 전체 재파싱 점검 (${new Date().toISOString().slice(0, 16)}Z)`, ""];
  const sql: string[] = [`-- 전체 재파싱 SQL (점검용 생성물, 적용 전 report.md 확인)`];
  const summary: Record<string, number> = {};
  const bump = (k: string) => (summary[k] = (summary[k] || 0) + 1);
  let n = 0;
  for (const h of list) {
    const detail = (await (await fetch(`${api}/api/heroes/${h.id}`)).json()) as any;
    const base = String(h.namu_url || "").replace(/\/각성$/, "");
    for (const f of detail.forms || []) {
      n++;
      const url = f.form === "각성" ? `${base}/각성` : base;
      const issues: string[] = [];
      const label = `${h.name} (${f.form}) \`${f.id}\``;
      if (!base) {
        rep.push(`## ${label}`, "- 나무위키 주소 없음", "");
        bump("주소 없음");
        continue;
      }
      let p: ReturnType<typeof parseNamuHeroHtml> | null = null;
      for (let t = 0; t < 3 && !p; t++) {
        try {
          const r = await fetch(encodeURI(decodeURI(url)), { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } });
          if (r.status === 429 || r.status >= 500) { await sleep(8000); continue; }
          if (!r.ok) { issues.push(`나무위키 HTTP ${r.status}`); break; }
          const html = await r.text();
          writeFileSync(`namu-cache/${f.id}.html`, html);
          p = parseNamuHeroHtml(html);
        } catch (e) { issues.push(`받기 실패: ${e}`); await sleep(5000); }
      }
      await sleep(2500);
      process.stdout.write(`\r${n} ${h.name} ${f.form}          `);
      if (!p) { rep.push(`## ${label}`, ...issues.map((x) => `- ${x}`), `- ${decodeURI(url)}`, ""); bump("받기 실패"); continue; }
      if (!p.skills.length) issues.push("스킬 표를 하나도 못 찾음 (파싱 실패)");
      if (!(Number(p.stats.hp) > 0 && Number(p.stats.defense) > 0)) issues.push("기초 스탯 표를 못 찾음");
      const old = new Map<string, any>();
      for (const s of detail.skills || []) if (s.form_id === f.id) old.set(s.slot, s);
      const seen = new Set<string>();
      for (const sk of p.skills) {
        seen.add(sk.slot);
        const o = old.get(sk.slot);
        if (!o) { issues.push(`DB 에 없는 스킬 칸: ${sk.slot} '${sk.name}'`); continue; }
        if (sk.name !== o.name) issues.push(`${sk.slot} 이름 다름: DB '${o.name}' / 나무 '${sk.name}'`);
        if ((sk.cooldown_seconds ?? null) !== (o.cooldown_seconds ?? null)) issues.push(`${sk.slot} 쿨타임 다름: DB ${o.cooldown_seconds} / 나무 ${sk.cooldown_seconds}`);
        if ((sk.awakening_gauge_cost ?? null) !== (o.awakening_gauge_cost ?? null)) issues.push(`${sk.slot} 각성 게이지 다름: DB ${o.awakening_gauge_cost} / 나무 ${sk.awakening_gauge_cost}`);
        if (!sk.components.length) issues.push(`${sk.slot} 구성요소 0개 (본문 파싱 실패)`);
        const unk = sk.components.filter((c) => c.target_side === "unknown").length;
        if (unk) issues.push(`${sk.slot} 대상 판별 못한 구성요소 ${unk}개`);
        const empty = sk.components.filter((c) => c.component_kind === "effect" && !c.status_effects.length && !c.parameters.length).length;
        if (empty) issues.push(`${sk.slot} 효과·수치를 못 뽑은 구성요소 ${empty}개`);
        let oc: any[] = [];
        try { oc = JSON.parse(o.components_json || "[]"); } catch {}
        if (oc.length !== sk.components.length) issues.push(`${sk.slot} 구성요소 수 DB ${oc.length} → 재파싱 ${sk.components.length}`);
        if ((o.raw_excerpt || "").trim() !== sk.clean_excerpt.trim()) issues.push(`${sk.slot} 원문이 나무위키와 다름 (최신 문서로 바뀜)`);
        sql.push(
          `UPDATE hero_skills SET micro_ops_dirty = CASE WHEN raw_excerpt IS NOT ${q(sk.clean_excerpt)} THEN 1 ELSE micro_ops_dirty END, ` +
            `name = ${q(sk.name)}, cooldown_seconds = ${q(sk.cooldown_seconds)}, awakening_gauge_cost = ${q(sk.awakening_gauge_cost)}, ` +
            `raw_excerpt = ${q(sk.clean_excerpt)}, components_json = ${q(JSON.stringify(sk.components))}, review_status = '나무위키 표 파싱 완료' WHERE id = ${q(o.id)};`
        );
      }
      for (const [slot, o] of old) if (!seen.has(slot)) issues.push(`나무위키에서 못 찾은 스킬 칸: ${slot} '${o.name}' (DB 에만 있음)`);
      for (const x of issues) bump(x.replace(/^(skill\d|basic|passive(_2)?|awakening) /, "").replace(/[:'(].*$/, "").trim());
      if (issues.length) rep.push(`## ${label}`, `- ${decodeURI(url)}`, ...issues.map((x) => `- ${x}`), "");
    }
  }
  rep.splice(2, 0, `점검한 형태 ${n}개. 문제 종류별 개수:`, ...Object.entries(summary).sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`), "");
  writeFileSync("namu-cache/report.md", rep.join("\n") + "\n");
  writeFileSync("namu-cache/all.sql", sql.join("\n") + "\n");
  console.log(`\n→ namu-cache/report.md, namu-cache/all.sql`);
}
