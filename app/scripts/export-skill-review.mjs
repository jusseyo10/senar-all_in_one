// Dev-engine architecture 13절 "검토 완료" 체크 기록을 로컬 DB 에서 꺼내 seed/skill-review.seed.json 에 합침.
// PR 전에 app 폴더에서 실행: node scripts/export-skill-review.mjs  → 바뀐 seed 파일을 커밋하면 PR 에 들어감.
// 12절·13절 코멘트도 seed/review-comment.seed.json 으로 같이 꺼냄.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const seedPath = path.join(root, "seed", "skill-review.seed.json");
const res = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules", "wrangler", "bin", "wrangler.js"),
    "d1", "execute", "DB", "--local",
    "--config", path.join(root, "wrangler.local.jsonc"),
    "--persist-to", path.join(root, ".wrangler", "state"),
    "--command", "SELECT value_json FROM portal_meta WHERE key = 'skill_review_v1'",
    "--json",
  ],
  { cwd: root, encoding: "utf8", windowsHide: true },
);
if (res.status !== 0) {
  console.error(res.stderr || res.stdout);
  process.exit(1);
}
const out = JSON.parse(res.stdout.slice(res.stdout.indexOf("[")));
const raw = out?.[0]?.results?.[0]?.value_json;
const dbMap = raw ? JSON.parse(raw) : {};
const seed = JSON.parse(readFileSync(seedPath, "utf8"));
const merged = { ...seed, ...dbMap };
const result = Object.fromEntries(Object.entries(merged).filter(([k, v]) => v === true && k.split("|").length === 4).sort(([a], [b]) => a.localeCompare(b, "ko")));
writeFileSync(seedPath, JSON.stringify(result, null, 2) + "\n", "utf8");
console.log(`검토 완료 스킬 ${Object.keys(result).length}개를 seed/skill-review.seed.json 에 저장했습니다.`);

// 12절·13절 사용자 코멘트(portal_meta review_comment_v1) → seed/review-comment.seed.json
const cPath = path.join(root, "seed", "review-comment.seed.json");
const cRes = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules", "wrangler", "bin", "wrangler.js"),
    "d1", "execute", "DB", "--local",
    "--config", path.join(root, "wrangler.local.jsonc"),
    "--persist-to", path.join(root, ".wrangler", "state"),
    "--command", "SELECT value_json FROM portal_meta WHERE key = 'review_comment_v1'",
    "--json",
  ],
  { cwd: root, encoding: "utf8", windowsHide: true },
);
if (cRes.status !== 0) {
  console.error(cRes.stderr || cRes.stdout);
  process.exit(1);
}
const cOut = JSON.parse(cRes.stdout.slice(cRes.stdout.indexOf("[")));
const cRaw = cOut?.[0]?.results?.[0]?.value_json;
const cDb = cRaw ? JSON.parse(cRaw) : {};
const cSeed = JSON.parse(readFileSync(cPath, "utf8"));
const cMerged = { ...cSeed, ...cDb };
const cResult = Object.fromEntries(Object.entries(cMerged).filter(([, v]) => typeof v === "string" && v.trim()).sort(([a], [b]) => a.localeCompare(b, "ko")));
writeFileSync(cPath, JSON.stringify(cResult, null, 2) + "\n", "utf8");
console.log(`검토 코멘트 ${Object.keys(cResult).length}개를 seed/review-comment.seed.json 에 저장했습니다.`);

// 15절 발동 시점 검토(portal_meta op_timing_v1) → seed/op-timing.seed.json
const tPath = path.join(root, "seed", "op-timing.seed.json");
const tRes = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules", "wrangler", "bin", "wrangler.js"),
    "d1", "execute", "DB", "--local",
    "--config", path.join(root, "wrangler.local.jsonc"),
    "--persist-to", path.join(root, ".wrangler", "state"),
    "--command", "SELECT value_json FROM portal_meta WHERE key = 'op_timing_v1'",
    "--json",
  ],
  { cwd: root, encoding: "utf8", windowsHide: true },
);
if (tRes.status !== 0) {
  console.error(tRes.stderr || tRes.stdout);
  process.exit(1);
}
const tOut = JSON.parse(tRes.stdout.slice(tRes.stdout.indexOf("[")));
const tRaw = tOut?.[0]?.results?.[0]?.value_json;
const tDb = tRaw ? JSON.parse(tRaw) : {};
const tSeed = JSON.parse(readFileSync(tPath, "utf8"));
const tMerged = { ...tSeed, ...tDb };
const tResult = Object.fromEntries(Object.entries(tMerged).filter(([, v]) => typeof v === "string" && v).sort(([a], [b]) => a.localeCompare(b, "ko")));
writeFileSync(tPath, JSON.stringify(tResult, null, 2) + "\n", "utf8");
console.log(`발동 시점 ${Object.keys(tResult).length}개를 seed/op-timing.seed.json 에 저장했습니다.`);

// 16절 해제 가능 여부(portal_meta dispel_rule_v1) → seed/dispel-rule.seed.json
const dPath = path.join(root, "seed", "dispel-rule.seed.json");
const dRes = spawnSync(
  process.execPath,
  [
    path.join(root, "node_modules", "wrangler", "bin", "wrangler.js"),
    "d1", "execute", "DB", "--local",
    "--config", path.join(root, "wrangler.local.jsonc"),
    "--persist-to", path.join(root, ".wrangler", "state"),
    "--command", "SELECT value_json FROM portal_meta WHERE key = 'dispel_rule_v1'",
    "--json",
  ],
  { cwd: root, encoding: "utf8", windowsHide: true },
);
if (dRes.status !== 0) {
  console.error(dRes.stderr || dRes.stdout);
  process.exit(1);
}
const dOut = JSON.parse(dRes.stdout.slice(dRes.stdout.indexOf("[")));
const dRaw = dOut?.[0]?.results?.[0]?.value_json;
const dDb = dRaw ? JSON.parse(dRaw) : {};
const dSeed = JSON.parse(readFileSync(dPath, "utf8"));
const dMerged = { ...dSeed, ...dDb };
const dResult = Object.fromEntries(Object.entries(dMerged).filter(([, v]) => v === "dispellable" || v === "undispellable").sort(([a], [b]) => a.localeCompare(b, "ko")));
writeFileSync(dPath, JSON.stringify(dResult, null, 2) + "\n", "utf8");
console.log(`해제 가능 여부 ${Object.keys(dResult).length}개를 seed/dispel-rule.seed.json 에 저장했습니다.`);
