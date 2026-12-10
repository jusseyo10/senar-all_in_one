import { createHash } from "node:crypto";
import { spawn, spawnSync, execFile } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, watch, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const sourceRoot = process.env.CHUEOK_PORTAL_SOURCE_ROOT || process.cwd();
if (!existsSync(path.join(sourceRoot, "package.json"))) {
  throw new Error("'추억 길드 포털 시작.cmd' 파일을 통해 실행해 주세요.");
}

const localRoot = path.join(
  process.env.LOCALAPPDATA || process.env.TEMP || process.cwd(),
  "SenariGuild",
  "chueok-portal",
  "app",
);
const dataRoot = path.join(sourceRoot, ".wrangler", "state");
const sharedImageSource = path.resolve(sourceRoot, "..", "..", "세나리스탯계산기", "image");

const excludedTopLevel = new Set([
  ".agents",
  ".codex",
  ".git",
  ".local-runtime",
  ".next",
  ".sites-runtime",
  ".vinext",
  ".wrangler",
  "dist",
  "node_modules",
  "outputs",
  "work",
]);

mkdirSync(localRoot, { recursive: true });

function shouldCopy(candidate) {
  const relative = path.relative(sourceRoot, candidate);
  if (!relative) return true;
  const parts = relative.split(path.sep);
  return (
    !excludedTopLevel.has(parts[0]) &&
    path.basename(candidate) !== "next-env.d.ts" &&
    !candidate.endsWith(".tsbuildinfo")
  );
}

// 바뀐 파일만 복사한다 (크기·수정 시각이 같으면 건너뜀). 예전에는 실행·파일 변경 때마다
// app 폴더 전체(약 2,300개, 100MB 이상, 대부분 그림)를 다시 써서 3~4초가 들고,
// 켜진 동안 파일 하나만 바뀌어도 개발 서버가 수천 개 변경 알림을 받아 느려졌다 (2026-12-10 측정).
function syncPath(src) {
  if (!shouldCopy(src)) return 0;
  let st;
  try {
    st = statSync(src);
  } catch {
    return 0; // 그 사이 지워진 파일
  }
  const dest = path.join(localRoot, path.relative(sourceRoot, src));
  if (st.isDirectory()) {
    mkdirSync(dest, { recursive: true });
    let copied = 0;
    for (const name of readdirSync(src)) copied += syncPath(path.join(src, name));
    return copied;
  }
  if (!st.isFile()) return 0;
  try {
    const d = statSync(dest);
    if (d.size === st.size && Math.abs(d.mtimeMs - st.mtimeMs) < 2) return 0;
  } catch {
    // 아직 없는 파일
  }
  mkdirSync(path.dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  utimesSync(dest, st.atime, st.mtime);
  return 1;
}

function syncSource() {
  return syncPath(sourceRoot);
}

{
  const started = Date.now();
  const copied = syncSource();
  console.log(`소스 동기화: 바뀐 파일 ${copied}개 복사 (${((Date.now() - started) / 1000).toFixed(1)}초)`);
}

const targetImageDir = path.join(localRoot, "public", "image");
if (
  existsSync(sharedImageSource) &&
  (!existsSync(path.join(targetImageDir, "pet_clean_pet_1.png")) ||
    !existsSync(path.join(targetImageDir, "gear", "10162100.png")))
) {
  console.log("영웅·펫·장비·장신구 이미지 에셋을 로컬 런타임으로 동기화합니다...");
  mkdirSync(targetImageDir, { recursive: true });
  cpSync(sharedImageSource, targetImageDir, { recursive: true });
}

const lockHash = createHash("sha256")
  .update(readFileSync(path.join(sourceRoot, "package-lock.json")))
  .digest("hex");
const markerPath = path.join(localRoot, ".chueok-portal-dependencies");
const installedHash = existsSync(markerPath) ? readFileSync(markerPath, "utf8").trim() : "";

if (!existsSync(path.join(localRoot, "node_modules")) || installedHash !== lockHash) {
  const siblingNodeModules = path.join(
    process.env.LOCALAPPDATA || "",
    "SenariGuild",
    "guild-manager",
    "app",
    "node_modules",
  );
  if (!existsSync(path.join(localRoot, "node_modules")) && existsSync(siblingNodeModules)) {
    console.log("기존 길드 관리 런타임 패키지를 복제하여 빠르게 준비합니다...");
    cpSync(siblingNodeModules, path.join(localRoot, "node_modules"), { recursive: true });
    writeFileSync(markerPath, `${lockHash}\n`, "utf8");
  } else {
    console.log("로컬 앱 의존성을 설치합니다 (최초 실행 시 1회)...");
    const install = spawnSync("npm.cmd", ["ci", "--prefer-offline"], {
      cwd: localRoot,
      stdio: "inherit",
      windowsHide: true,
      shell: true,
    });
    if (install.error) throw install.error;
    if (install.status !== 0) process.exit(install.status ?? 1);
    writeFileSync(markerPath, `${lockHash}\n`, "utf8");
  }
}

function runD1Sql(sqlFile) {
  const fullPath = path.join(localRoot, "drizzle", sqlFile);
  if (!existsSync(fullPath)) return;
  const res = spawnSync(
    process.execPath,
    [
      path.join(localRoot, "node_modules", "wrangler", "bin", "wrangler.js"),
      "d1",
      "execute",
      "DB",
      "--local",
      "--config",
      path.join(localRoot, "wrangler.local.jsonc"),
      "--persist-to",
      dataRoot,
      "--file",
      fullPath,
    ],
    {
      cwd: localRoot,
      stdio: "inherit",
      windowsHide: true,
    },
  );
  if (res.error) throw res.error;
  if (res.status !== 0) process.exit(res.status ?? 1);
}

function runD1SqlAllowFail(sqlFile) {
  const fullPath = path.join(localRoot, "drizzle", sqlFile);
  if (!existsSync(fullPath)) return true;
  const res = spawnSync(
    process.execPath,
    [
      path.join(localRoot, "node_modules", "wrangler", "bin", "wrangler.js"),
      "d1",
      "execute",
      "DB",
      "--local",
      "--config",
      path.join(localRoot, "wrangler.local.jsonc"),
      "--persist-to",
      dataRoot,
      "--file",
      fullPath,
    ],
    {
      cwd: localRoot,
      stdio: "inherit",
      windowsHide: true,
    },
  );
  if (res.error) throw res.error;
  return res.status === 0;
}

mkdirSync(dataRoot, { recursive: true });
const seedMarker = path.join(dataRoot, ".seeded-v1");
if (!existsSync(seedMarker)) {
  console.log("로컬 D1 데이터베이스 스키마 및 초기 마스터 데이터를 적재합니다...");
  runD1Sql("0000_init.sql");
  runD1Sql("0001_seed.sql");
  writeFileSync(seedMarker, new Date().toISOString(), "utf8");
} else {
  // 0000_init.sql(테이블 만들기, IF NOT EXISTS)은 내용이 바뀌었을 때만 다시 돌린다 (매번 2초 이상 절약).
  const initHash = createHash("sha256")
    .update(readFileSync(path.join(localRoot, "drizzle", "0000_init.sql")))
    .digest("hex");
  const initMarker = path.join(dataRoot, ".init-hash");
  const appliedInitHash = existsSync(initMarker) ? readFileSync(initMarker, "utf8").trim() : "";
  if (appliedInitHash !== initHash) {
    runD1Sql("0000_init.sql");
    writeFileSync(initMarker, `${initHash}\n`, "utf8");
  }
}

const seedMarkerV2 = path.join(dataRoot, ".seeded-v2");
if (!existsSync(seedMarkerV2)) {
  console.log("신규 영웅(이브·바엘·각성 파이) 및 사족 정화 업데이트(v2)를 적재합니다...");
  runD1Sql("0002_namu_updates.sql");
  writeFileSync(seedMarkerV2, new Date().toISOString(), "utf8");
}

const seedMarkerV3 = path.join(dataRoot, ".seeded-v3");
if (!existsSync(seedMarkerV3)) {
  console.log("쥬다스·리·귀멸 4인 재파싱 및 초상화/스킬 아이콘 업데이트(v3)를 적재합니다...");
  runD1Sql("0003_heroes_and_images_update.sql");
  writeFileSync(seedMarkerV3, new Date().toISOString(), "utf8");
}

const seedMarkerV4 = path.join(dataRoot, ".seeded-v4");
if (!existsSync(seedMarkerV4)) {
  console.log("전체 영웅 나무위키 표 일괄 재파싱(v4)을 적재합니다...");
  runD1Sql("0004_full_reparse.sql");
  writeFileSync(seedMarkerV4, new Date().toISOString(), "utf8");
}

const seedMarkerV5 = path.join(dataRoot, ".seeded-v5");
if (!existsSync(seedMarkerV5)) {
  console.log("효과 사전 1~3단계 자동 정리(v5)를 적재합니다...");
  runD1Sql("0005_effects_step1.sql");
  runD1Sql("0006_effects_step2.sql");
  runD1Sql("0007_effects_step3.sql");
  writeFileSync(seedMarkerV5, new Date().toISOString(), "utf8");
}

const seedMarkerV6 = path.join(dataRoot, ".seeded-v6");
if (!existsSync(seedMarkerV6)) {
  console.log("효과 사전 {{ }} 템플릿화 및 조건부/복합 피해 구조화(v6)를 적재합니다...");
  runD1Sql("0008_effects_parameterize_details.sql");
  runD1Sql("0009_skill_conditions_damage_spec.sql");
  writeFileSync(seedMarkerV6, new Date().toISOString(), "utf8");
}

const seedMarkerV7 = path.join(dataRoot, ".seeded-v7");
if (!existsSync(seedMarkerV7)) {
  console.log("4대 의미 분류 규칙 기반 효과 태깅(v7)을 적재합니다...");
  runD1Sql("0010_semantic_effect_tagging.sql");
  writeFileSync(seedMarkerV7, new Date().toISOString(), "utf8");
}

const seedMarkerV8 = path.join(dataRoot, ".seeded-v8");
if (!existsSync(seedMarkerV8)) {
  console.log("밀리아 11/26 리메이크 및 신규 효과(v8)를 적재합니다...");
  runD1Sql("0011_milia_remake_20261126.sql");
  writeFileSync(seedMarkerV8, new Date().toISOString(), "utf8");
}

const seedMarkerV9 = path.join(dataRoot, ".seeded-v9");
if (!existsSync(seedMarkerV9)) {
  console.log("장비 세트·6성 장신구·6성+5 펫 마스터 데이터(v9)를 적재합니다...");
  runD1Sql("0012_gear_and_pets.sql");
  writeFileSync(seedMarkerV9, new Date().toISOString(), "utf8");
}

const seedMarkerV10 = path.join(dataRoot, ".seeded-v10");
if (!existsSync(seedMarkerV10)) {
  console.log("PvE/PvP 공략 덱 다중팀·길드전 카운터 스키마(v10)를 적용합니다...");
  runD1Sql("0013_guide_decks.sql");
  writeFileSync(seedMarkerV10, new Date().toISOString(), "utf8");
}

const seedMarkerV11 = path.join(dataRoot, ".seeded-v11");
if (!existsSync(seedMarkerV11)) {
  console.log("44종 펫 초상화 이미지 경로(v11)를 적용합니다...");
  runD1Sql("0014_pet_images.sql");
  writeFileSync(seedMarkerV11, new Date().toISOString(), "utf8");
}

const seedMarkerV12 = path.join(dataRoot, ".seeded-v12");
if (!existsSync(seedMarkerV12)) {
  console.log("장신구 아이콘 경로(v12)를 적용합니다...");
  runD1Sql("0015_ring_images.sql");
  writeFileSync(seedMarkerV12, new Date().toISOString(), "utf8");
}

const seedMarkerV13 = path.join(dataRoot, ".seeded-v13");
if (!existsSync(seedMarkerV13)) {
  console.log("정제된 펫 누끼 초상화 및 32종 장신구 아이콘 경로(v13)를 적용합니다...");
  runD1Sql("0016_clean_pet_and_ring_assets.sql");
  writeFileSync(seedMarkerV13, new Date().toISOString(), "utf8");
}

const seedMarkerV14 = path.join(dataRoot, ".seeded-v14");
if (!existsSync(seedMarkerV14)) {
  console.log("구글 드라이브 원본 4~6성 장신구 텍스처 경로(v14)를 적용합니다...");
  runD1Sql("0017_official_drive_rings.sql");
  writeFileSync(seedMarkerV14, new Date().toISOString(), "utf8");
}

const seedMarkerV15 = path.join(dataRoot, ".seeded-v15");
if (!existsSync(seedMarkerV15)) {
  console.log("각성 영웅 10종 누락 초월 스탯 데이터(v15)를 보정합니다...");
  runD1Sql("0018_fix_awakened_transcendence.sql");
  writeFileSync(seedMarkerV15, new Date().toISOString(), "utf8");
}

const seedMarkerV16 = path.join(dataRoot, ".seeded-v16");
if (!existsSync(seedMarkerV16)) {
  console.log("영웅 15개 폼 이상 기본 스탯 데이터(v16)를 보정합니다...");
  runD1Sql("0019_fix_anomalous_base_stats.sql");
  writeFileSync(seedMarkerV16, new Date().toISOString(), "utf8");
}

const seedMarkerV17 = path.join(dataRoot, ".seeded-v17");
if (!existsSync(seedMarkerV17)) {
  console.log("serab.dev 길드전 방어덱·카운터(v17)를 반영합니다...");
  runD1Sql("0020_serab_guild_war_decks.sql");
  writeFileSync(seedMarkerV17, new Date().toISOString(), "utf8");
}

const extraMigrations = [
  { marker: ".seeded-v18", file: "0021_fix_yongimumo_90pct.sql", msg: "용이무모 90% 보정(v18)을 반영합니다..." },
  { marker: ".seeded-v19", file: "0022_micro_ops_ssot_schema.sql", allowFail: true, msg: "Micro-Ops SSOT 스키마(v19)를 적용합니다..." },
  { marker: ".seeded-v20", file: "0023_seed_effects_ops.sql", msg: "효과 사전 Ops 시드(v20)를 적재합니다..." },
  { marker: ".seeded-v21", file: "0024_seed_hero_micro_ops.sql", msg: "영웅 Micro-Ops 시드(v21)를 적재합니다..." },
  { marker: ".seeded-v22", file: "0025_fix_effects_ops_5.sql", msg: "효과 사전 Ops 보정(v22)을 반영합니다..." },
  { marker: ".seeded-v23", file: "0026_micro_ops_v2_comment.sql", allowFail: true, msg: "Micro-Ops 코멘트 컬럼(v23)을 적용합니다..." },
  { marker: ".seeded-v24", file: "0027_seed_hero_micro_ops_v2.sql", msg: "Micro-Ops v2 시드(v24)를 적재합니다..." },
  { marker: ".seeded-v25", file: "0028_fix_missing_hero_growth.sql", msg: "전설 스페셜 5명 초월·잠재 데이터 보정(v25)을 반영합니다..." },
  { marker: ".seeded-v26", file: "0029_seed_handmade_micro_ops.sql", msg: "Micro-Ops 가 비어 있던 스킬 21개에 직접 작성한 op(v26)를 넣습니다..." },
  { marker: ".seeded-v27", file: "0030_seed_handmade_basic_passive_ops.sql", msg: "임시 op 만 있던 기본 공격·패시브 16개에 직접 작성한 op 와 콜라보 6성 쿨타임(v27)을 넣습니다..." },
  { marker: ".seeded-v28", file: "0031_namu_awakened_six_resplit_ops.sql", msg: "각성 6형태 나무위키 원문·다시 나눈 Micro-Op·스탯(v28)을 넣습니다..." },
  { marker: ".seeded-v29", file: "0032_namu_glossary_fill.sql", msg: "나무위키 재파싱으로 비어 있던 부가효과 설명 줄을 채웁니다(v29)..." },
  { marker: ".seeded-v30", file: "0033_fix_base_stats_double_transcendence.sql", msg: "기본 스탯에 미리 더해져 있던 4초월 옵션을 빼서 두 번 더해지지 않게 고칩니다(v30)..." },
  { marker: ".seeded-v31", file: "0034_revert_awakened_base_stats.sql", msg: "실베스타·델론즈 각성 기본 스탯을 표준값으로 되돌립니다(v31)..." },
  { marker: ".seeded-v32", file: "0035_fix_base_stats_by_role_standard.sql", msg: "루디 각성·바엘 6성 기본 스탯을 형별 표준값으로 맞춥니다(v32)..." },
  { marker: ".seeded-v33", file: "0036_fill_empty_skill_icons_from_other_form.sql", msg: "빈 스킬 아이콘을 같은 영웅 다른 형태의 같은 스킬 아이콘으로 채웁니다(v33)..." },
  { marker: ".seeded-v34", file: "0037_namu_skill_icons.sql", msg: "나무위키 스킬 아이콘 24개를 연결합니다(v34)..." },
  { marker: ".seeded-v35", file: "0038_namu_skill_icons_sylvesta.sql", msg: "실베스타 각성 스킬 아이콘 2개를 연결합니다(v35)..." },
  { marker: ".seeded-v36", file: "0039_micro_ops_prev_column.sql", allowFail: true, msg: "Micro-Op 이전 값 칸(v36)을 추가합니다..." },
  { marker: ".seeded-v39", file: "0041_namu_raw_fixes.sql", msg: "나무위키 대조로 스킬 원문 11개를 고칩니다(v39)..." },
  { marker: ".seeded-v43", file: "0042_namu_full_raw_details.sql", msg: "나무위키 부가효과 상세내용까지 포함한 스킬 원문 28개를 넣습니다(v43)..." },
  { marker: ".seeded-v48", file: "0043_fill_missing_skill_components.sql", msg: "원문 줄이 구성요소에 빠진 귀멸 콜라보 6성 스킬 8개를 보충합니다(v48)..." },
  { marker: ".seeded-v54", file: "0045_fix_trude_raw_glossary.sql", msg: "트루드 1스 원문의 빠진 부가효과 머리줄을 넣습니다(v54)..." },
  { marker: ".seeded-v61", file: "0048_fix_bidam_passive_raw.sql", msg: "비담 패시브 원문(모든 공격 3회 발동 시)을 고칩니다(v61)..." },
  { marker: ".seeded-v63", file: "0049_awakened_transcend_split_drop_handmade.sql", msg: "각성 형태 초월 값을 N초월 줄로 나누고(실베스타·델론즈·클레미스·스쿨드), 직접 작성 op 를 없앱니다(v63)..." },
  { marker: ".seeded-v69a", file: "0051_aris_awakening_gauge_decay.sql", msg: "아리스 각성 패시브 각성 게이지 감소 25 를 원문에 넣습니다(v69a)..." },
  { marker: ".seeded-v68b", file: "0050_op_kind_unique_gauge.sql", msg: "직접 작성 op 종류를 바로잡습니다(쥬다스 칠흑의 낙인 → 고유 중첩/표식, v68b)..." },
  { marker: ".seeded-v75", file: "0040_seed_component_micro_ops.sql", msg: "새 분해기(구성요소 기반)로 만든 Micro-Op(v75 초월 방어 무시는 피해 op 에만(조건부 추가 피해 제외), v72 스킬 변환 op(변신·분신·저격 자세), v71 동영 아군 사망 불굴 op 칸 정리, v70 백룡 방무 효율·쥬피 저격 자세·성진우 레벨 op, v69 운명의 실·마력 고치 터질 때 수치·탄지로 불굴/내비치는 세계 초월·차해인 처치 쿨 op, v68 각성 6영웅 직접 작성 op 대체·초월 분리·아리스 대상 방어력·피해 없는 적 대상 묶음 macro 합침·고유 효과/각성 게이지 종류 분리, 분해기 갱신 시 표시 번호 올려 다시 적용)를 넣습니다. 포털에서 고친 op 는 그대로 둡니다..." },
  { marker: ".seeded-v50", file: "0044_fix_t4_options_eve_bael_shinobu_judas.sql", msg: "4초월 옵션(이브 치피 24·바엘/시노부 약공 20·쥬다스 치확 18)을 바로잡습니다(v50)..." },
  { marker: ".seeded-v57", file: "0046_effect_sub_ops_columns.sql", allowFail: true, msg: "효과 사전에 sub-op 칸을 추가합니다(v57)..." },
  { marker: ".seeded-v59", file: "0047_seed_effect_sub_ops.sql", msg: "효과 사전 sub-op 를 상세 문형으로 자동 채웁니다(v59 위치별 효과·부여 시 동작 추가, 포털에서 고친 효과는 그대로)..." },
  { marker: ".seeded-v73a", file: "0052_effect_grant_subops.sql", msg: "효과 사전: 다른 효과를 부여·획득하는 효과(우위·폭탄·수정 결정 등 9개)를 본체 규칙 + 하위 부여로 나눕니다(v73a)..." },
  { marker: ".seeded-v74", file: "0053_fix_serab_gear_set_ids.sql", msg: "세랩 길드전 덱의 기본 장비 세트 번호를 이름에 맞게 바로잡습니다(추적자·수문장, v74)..." },
  { marker: ".seeded-v76", file: "0054_seed_hero_gear_presets.sql", msg: "우선 최적화 28인 영웅 추천 장비 프리셋(hero_gear_presets_v1, v76)을 넣습니다..." },
  { marker: ".seeded-v77", file: "0055_fill_judas_6star_raw.sql", msg: "쥬다스 6성 스킬 원문(v77)을 채웁니다..." },
  { marker: ".seeded-v78", file: "0056_micro_ops_upgrade_base.sql", msg: "Micro-Op 에 스킬 강화 전 값(v78)을 붙입니다 (스킬 강화 OFF 계산용)..." },
  { marker: ".seeded-v79", file: "0057_micro_ops_upgrade_base_fix.sql", msg: "강화 전 값이 빠진 Micro-Op 2개(레이·라니아, v79)를 채웁니다..." },
  { marker: ".seeded-v80", file: "0058_fix_lee_counter_ops.sql", msg: "리 각성 반격 시 물리 공격력 감소·혼란 op(v80)를 바로잡습니다..." },
  { marker: ".seeded-v81", file: "0059_fill_empty_ops.sql", msg: "빈 Micro-Op 칸(리나·돼오·쥬다스 6성, v81)을 채웁니다..." },
  { marker: ".seeded-v82", file: "0060_fix_hevnia_passive_awakening.sql", msg: "헤브니아 패시브·각성기 원문·op 를 인게임 기준으로 고칩니다 (v82)..." },
  { marker: ".seeded-v83", file: "0061_fill_op_gaps_c5.sql", msg: "op 빈칸(루디 링크·녹스 즉사 턴·쥬다스 회복 불가·편성 조건 효과 적중 시)을 채웁니다 (v83)..." },
  { marker: ".seeded-v84", file: "0062_op_only_fields.sql", msg: "엔진이 op 만 읽도록 op 칸(초월 쿨타임·중첩 소모·쿨 감소 대상 등)을 채웁니다 (v84)..." },
  { marker: ".seeded-v85", file: "0063_op_effect_details.sql", msg: "스킬 부가효과 상세 수치를 op 칸(payload.detail)으로 옮깁니다 (v85)..." },
  { marker: ".seeded-v86", file: "0064_name_hardcode_to_db.sql", msg: "표식 발동 효과·루시 신내림 사용 조건·펫 응원 키를 DB 로 옮깁니다 (v86)..." },
  { marker: ".seeded-v87", file: "0065_judas_awakened_single_macro.sql", msg: "쥬다스 각성 최후의 권좌 op 를 macro 1개로 합칩니다 (v87)..." },
  { marker: ".seeded-v88", file: "0066_macro_groups_single.sql", msg: "macro op 나누기를 정리합니다 (스킬 1개 = macro 1개, 사용자 확인 스킬만 나눔, v88)..." },
  { marker: ".seeded-v89", file: "0067_fix_yongimumo_magic_90.sql", msg: "여포 용이무모 마법 공격력 감소를 90% 로 바로잡습니다 (v89)..." },
  { marker: ".seeded-v90", file: "0068_fix_ailin_awakened_passive_name.sql", msg: "아일린 각성 패시브 이름(불꽃의 화신)을 복구합니다 (v90)..." },
  { marker: ".seeded-v91", file: "0069_pve_enemy_tables.sql", msg: "PvE 적군 DB 표(pve_modes·contents·rounds·enemies·enemy_skills, v91)를 만듭니다..." },
  { marker: ".seeded-v93", file: "0070_seed_pve_advent.sql", msg: "강림원정대(태오·카일·연희·카르마·파괴신) 1·2라운드 적군 스펙·스킬 원문(v93 사용자 답 반영)을 넣습니다..." },
  { marker: ".seeded-v95", file: "0071_seed_user_presets_and_siege_decks.sql", msg: "영웅 추천 장비 프리셋(33명)·토요일 공성전 공략 덱을 넣습니다 (v95)..." },
  { marker: ".seeded-v96", file: "0072_fix_avenger_set_stats.sql", msg: "복수자 장비 세트 피해 증폭 오류를 바로잡습니다 (v96)..." },
  { marker: ".seeded-v97", file: "0073_fix_karl_heron_fixed_bonus.sql", msg: "칼 헤론 전뢰의 표식 추가 고정 피해(400·1,700) op 를 바로잡습니다 (v97)..." },
  { marker: ".seeded-v98", file: "0074_rudy_awakened_skill_icons.sql", msg: "각성 루디·녹스·벨리카 스킬 아이콘을 6성 재사용에서 각성 전용 아이콘으로 바꿉니다 (v98)..." },
  { marker: ".seeded-v99", file: "0075_deck_preset_kind.sql", allowFail: true, msg: "덱 프리셋 구분(기본/개인/커뮤니티)·원본 연결·복사 횟수·별점/코멘트 칸을 추가합니다 (v99)..." },
  { marker: ".seeded-v100", file: "0076_deck_preset_kind_personal.sql", msg: "시뮬레이터에서 직접 추가한 프리셋을 개인 프리셋(편집 가능)으로 바꿉니다 (v100)..." },
];
for (const m of extraMigrations) {
  const mPath = path.join(dataRoot, m.marker);
  if (!existsSync(mPath)) {
    console.log(m.msg);
    if (m.allowFail) {
      // 열 추가 SQL: 이미 열이 있는 DB(이전 swjin/dev 방식으로 적용됨)에서는 실패해도 넘어간다.
      if (!runD1SqlAllowFail(m.file)) console.log("이미 적용된 스키마라 건너뜁니다.");
    } else {
      runD1Sql(m.file);
    }
    writeFileSync(mPath, new Date().toISOString(), "utf8");
  }
}

const port = process.env.PORT || "5180";
const url = `http://127.0.0.1:${port}/`;
const noBrowser = process.env.NO_OPEN_BROWSER === "1";

let syncTimer;
// 바뀐 경로만 모아 두었다가 그 경로만 복사한다 (경로를 모르면 전체를 비교해 바뀐 것만 복사).
const pendingPaths = new Set();
let pendingFull = false;
const watcher = watch(sourceRoot, { recursive: true }, (_event, filename) => {
  const relative = filename?.toString() ?? "";
  const firstSegment = relative.split(/[\\/]/, 1)[0];
  if (
    (firstSegment && excludedTopLevel.has(firstSegment)) ||
    relative.endsWith("next-env.d.ts") ||
    relative.endsWith(".tsbuildinfo")
  ) return;
  if (relative) pendingPaths.add(path.join(sourceRoot, relative));
  else pendingFull = true;

  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    const paths = [...pendingPaths];
    const full = pendingFull;
    pendingPaths.clear();
    pendingFull = false;
    try {
      const copied = full ? syncSource() : paths.reduce((n, p) => n + syncPath(p), 0);
      if (copied > 0) console.log(`코드 변경 사항이 로컬 앱에 반영되었습니다 (${copied}개 파일).`);
    } catch (error) {
      pendingFull = true;
      console.warn("소스 동기화 재시도 예정:", error);
    }
  }, 400);
});

const server = spawn(
  "npm.cmd",
  ["run", "dev", "--", "--port", port, "--hostname", "127.0.0.1"],
  {
    cwd: localRoot,
    env: { ...process.env, CHUEOK_PORTAL_DATA_DIR: dataRoot },
    stdio: "inherit",
    windowsHide: true,
    shell: true,
  },
);

let stopped = false;
server.on("exit", (code) => {
  clearTimeout(syncTimer);
  watcher.close();
  stopped = true;
  process.exitCode = code ?? 1;
});

for (let attempt = 0; attempt < 90 && !stopped; attempt += 1) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1000) });
    if (!noBrowser) {
      await execFileAsync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", `start "" "${url}"`], {
        windowsHide: true,
      });
    }
    console.log(`추억 길드 포털이 실행되었습니다: ${url}`);
    break;
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
}

if (!stopped) {
  await new Promise((resolve) => server.once("exit", resolve));
}
