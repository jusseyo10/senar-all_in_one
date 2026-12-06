/**
 * 14절: 엔진이 실제로 컴파일한 결과 (compileTeamSetup 을 브라우저에서 한 명만 돌림)
 * - 새 분해기 화면의 '확인 필요' 줄을 엔진이 원문 경로로 처리하는지 판정
 * - 스킬마다 엔진이 거는 효과·감시 묶음·스킬 호출·해제 불가·N회 부여를 글로 정리
 */
import { compileTeamSetup } from "@/lib/simulator/compiler";
import type {
  CompiledModifierTemplate,
  CompiledSkillSpec,
  CompiledUnitSpec,
  CompiledWatchGroup,
  SimCatalog,
} from "@/lib/simulator/simTypes";
import { isUndispellableMod } from "@/lib/simulator/dispelRules";

type Row = Record<string, unknown>;
const store = globalThis as unknown as { __chueokCatalogRaw?: Row };
export const getCatalogRaw = () => store.__chueokCatalogRaw;

export interface CompileOpts {
  transcendence: number;
  skillEnhanced: boolean;
}

const compiledCache = new Map<string, CompiledUnitSpec | string>();
export function compileHeroUnit(heroId: string, form: string, o: CompileOpts): CompiledUnitSpec | string {
  const cat = getCatalogRaw();
  if (!cat) return "카탈로그를 아직 불러오지 않았어요";
  const k = `${heroId}|${form}|${o.transcendence}|${o.skillEnhanced}`;
  const hit = compiledCache.get(k);
  if (hit) return hit;
  let out: CompiledUnitSpec | string;
  try {
    const team = {
      formation: "기본 진형 (전2 / 후3)",
      petName: "",
      reservedSkills: [],
      slots: [
        {
          slot: 1,
          position: "전열",
          heroId,
          form,
          transcendence: o.transcendence,
          skillEnhanced: o.skillEnhanced,
          gearSet: "",
          potentials: { attack: 0, defense: 0, hp: 0 },
          exclusiveEquipped: false,
        },
      ],
    };
    const r = compileTeamSetup(
      { side: "ally", teamConfig: team as never, maxTeamSize: 5, controlMode: "full_ai" } as never,
      cat as unknown as SimCatalog
    );
    out = r.units[0] ?? "컴파일 결과가 없어요";
  } catch (e) {
    out = `컴파일 오류: ${String((e as Error)?.message || e)}`;
  }
  compiledCache.set(k, out);
  return out;
}

/* ---------- 글로 바꾸기 ---------- */
const TARGET_KIND: Record<string, string> = {
  single_enemy: "단일 적군",
  single_enemy_marked: "단일 적군 (표식 대상 우선)",
  single_enemy_back_priority: "단일 적군 (후열 우선)",
  single_enemy_front_priority: "단일 적군 (전열 우선)",
  single_enemy_highest_atk: "공격력이 가장 높은 적군",
  enemies_n: "적군 N명",
  enemies_n_back_priority: "적군 N명 (후열 우선)",
  enemies_n_front_priority: "적군 N명 (전열 우선)",
  enemies_n_random: "무작위 적군 N명",
  all_enemies: "모든 적군",
  enemies_front_row: "적 전열",
  enemies_back_row: "적 후열",
  all_allies: "모든 아군",
  allies_front: "아군 전열",
  allies_back: "아군 후열",
  ally_lowest_hp: "생명력 낮은 아군",
  dead_allies: "사망한 아군",
  self: "자신",
};
function targetLabel(side: string, kind?: string, n?: number): string {
  if (kind) {
    const t = TARGET_KIND[kind];
    if (t) return t.replace("N명", `${n ?? 1}명`);
    if (/^enemies_n/.test(kind)) return `적군 ${n ?? 1}명`;
    if (/^ally/.test(kind)) return `아군 ${n ?? 1}명`;
    return kind;
  }
  return side === "self" ? "자신" : side === "ally" ? "아군" : "적군(스킬 대상)";
}

export interface EngineMod {
  label: string;
  text: string;
}
function modText(
  m: CompiledModifierTemplate,
  target: string,
  rules: Record<string, string> | undefined,
  times: number
): string {
  const parts: string[] = [];
  if (m.value && m.kind !== "cc") parts.push(m.stat === "link" ? `${m.value}%` : `${m.value}${/flat|hits/.test(m.stat) ? "" : "%"}`);
  if (m.baseChance < 100) parts.push(`확률 ${m.baseChance}%`);
  if (m.turns >= 99) parts.push("상시");
  else if (m.turns > 0) parts.push(`${m.turns}턴`);
  if (m.hits) parts.push(`피격 ${m.hits}회`);
  if (m.maxStacks && m.maxStacks > 1) parts.push(`최대 ${m.maxStacks}중첩`);
  if (times > 1) parts.push(`${times}개 따로`);
  if (m.requireAllyRole) parts.push(`${m.requireAllyRole.role}형 ${m.requireAllyRole.minCount}명 이상`);
  if (m.requireTargetStatus) parts.push(`대상 [${m.requireTargetStatus.name}]일 때`);
  if (isUndispellableMod(m, rules as never)) parts.push("해제 불가");
  return `${m.label} · ${target}${parts.length ? ` · ${parts.join(" · ")}` : ""}`;
}

function skillMods(sk: CompiledSkillSpec | null | undefined, rules: Record<string, string> | undefined): EngineMod[] {
  if (!sk) return [];
  const seen = new Map<string, { m: CompiledModifierTemplate; t: string; n: number }>();
  for (const am of sk.appliedModifiers || []) {
    const base = am.mod.key.replace(/_x\d+$/, "");
    const t = targetLabel(am.side, am.targetOverride, am.targetCount);
    const k = `${base}|${t}|${am.mod.lineIndex ?? ""}`;
    const prev = seen.get(k);
    if (prev && /_x\d+$/.test(am.mod.key)) prev.n++;
    else if (!prev) seen.set(k, { m: am.mod, t, n: 1 });
  }
  return [...seen.values()].map(({ m, t, n }) => ({ label: m.label, text: modText(m, t, rules, n) }));
}

function damageText(sk: CompiledSkillSpec): string | null {
  const c: string[] = [];
  if (sk.atkCoeffPerHit) c.push(`공격력 ${+(sk.atkCoeffPerHit * 100).toFixed(1)}%`);
  if (sk.defCoeffPerHit) c.push(`방어력 ${+(sk.defCoeffPerHit * 100).toFixed(1)}%`);
  if (sk.targetDefCoeffPerHit) c.push(`대상 방어력 ${+(sk.targetDefCoeffPerHit * 100).toFixed(1)}%`);
  if (sk.casterMaxHpCoeffPerHit) c.push(`최대 생명력 ${+(sk.casterMaxHpCoeffPerHit * 100).toFixed(1)}%`);
  if (sk.targetMaxHpCoeffPerHit) c.push(`대상 최대 생명력 ${+(sk.targetMaxHpCoeffPerHit * 100).toFixed(1)}%`);
  if (sk.fixedDamagePerHit) c.push(`고정 ${sk.fixedDamagePerHit}`);
  if (!c.length) return null;
  const x: string[] = [`${c.join(" + ")} × ${sk.hits}타`, targetLabel("enemy", sk.targetKind, sk.targetCount)];
  if (sk.isPenetrate) x.push("관통");
  if (sk.ignoreDefensePct) x.push(`방어 무시 ${sk.ignoreDefensePct}%`);
  if (sk.isGuaranteedCrit) x.push("확정 치명");
  if (sk.isGuaranteedWeak) x.push("확정 약점");
  if (sk.hpRatioDmgUpMaxPct) x.push(`생명력 비례 최대 +${sk.hpRatioDmgUpMaxPct}%${sk.hpRatioReqStatus ? ` ([${sk.hpRatioReqStatus}] 대상)` : ""}`);
  if (sk.isExecution && sk.executionSpec) x.push(`처형 HP ${sk.executionSpec.hpPct}% 이하`);
  return x.join(" · ");
}

const PRECOND: Record<string, string> = {
  ally_revivable: "사망한 아군이 있어야 사용 가능",
  ally_has_removable_debuff: "아군에게 해제 가능한 디버프가 있어야 사용 가능",
  awakening_gauge_full: "각성 게이지가 차야 사용",
};
function otherSkillText(sk: CompiledSkillSpec): string[] {
  const out: string[] = [];
  if (sk.castPrecondition && sk.castPrecondition !== "none") out.push(`사용 조건: ${PRECOND[sk.castPrecondition] || sk.castPrecondition}`);
  if (sk.healCoeff) out.push(`회복 ${+(sk.healCoeff * 100).toFixed(1)}%${sk.healBasis ? ` (${sk.healBasis})` : ""}`);
  if (sk.shieldCoeff) out.push(`보호막 ${+(sk.shieldCoeff * 100).toFixed(1)}%${sk.shieldTurns ? ` ${sk.shieldTurns}턴` : ""}`);
  if (sk.reviveHpRatio) out.push(`부활 생명력 ${+(sk.reviveHpRatio * 100).toFixed(0)}%`);
  if (sk.dispelEnemyBuffCount) out.push(`적 버프 해제 ${sk.dispelEnemyBuffCount}개`);
  if (sk.dispelAllyDebuffCount) out.push(`아군 디버프 해제 ${sk.dispelAllyDebuffCount}개`);
  if (sk.reduceEnemyBuffTurns) out.push(`적 버프 턴 -${sk.reduceEnemyBuffTurns}`);
  if (sk.extendEnemyDebuffTurns) out.push(`적 디버프 턴 +${sk.extendEnemyDebuffTurns}`);
  if (sk.extendAllyBuffTurns) out.push(`아군 턴제 버프 +${sk.extendAllyBuffTurns}턴 (본래 턴까지)`);
  if (sk.awakeningDrain) out.push(`적 각성 게이지 ${sk.awakeningDrain.steal ? "강탈" : "감소"} ${sk.awakeningDrain.amount}`);
  if (sk.rowSplash) out.push(`주 대상과 같은 열 피해 ${sk.rowSplash.hits}타 (${sk.rowSplash.macroGroupId})`);
  if (sk.increaseEnemyCdSec) out.push(`적 쿨타임 +${sk.increaseEnemyCdSec}초`);
  if (sk.reduceAllyCdSec >= 999) out.push(`아군 쿨타임 초기화`);
  if (sk.resetCdOnKill) out.push("처치 시 쿨타임 초기화");
  if (sk.killCdReduceSec) out.push(`직접 피해로 처치 시 이 스킬 쿨타임 -${sk.killCdReduceSec}초`);
  if (sk.dmgUpPerTargetStatus) out.push(`대상 ${sk.dmgUpPerTargetStatus.kind === "buff" ? "버프" : "디버프"} 1개당 피해량 +${sk.dmgUpPerTargetStatus.pct}% (최대 ${sk.dmgUpPerTargetStatus.cap}개)${sk.slot === "passive" ? ", 모든 공격" : ""}`);
  if (sk.dmgUpPerFewerTargetPct) out.push(`피해 대상이 1명 줄 때마다 피해량 +${sk.dmgUpPerFewerTargetPct}%`);
  if (sk.chainOnKill) out.push("처치 시 연속 발동");
  return out;
}

const WATCH_KO = (g: CompiledWatchGroup) =>
  `${g.label}${g.trigger === "on_stack_reached" ? ` ([${g.stackName}] ${g.need}중첩 보유 시)` : g.need > 1 ? ` (${g.need}회마다)` : ""}${g.hpPct ? ` (생명력 ${g.hpPct}% 이하)` : ""}${g.maxPerBattle ? ` · 전투당 ${g.maxPerBattle}회` : ""}${
    g.maxPerRound ? ` · 라운드당 ${g.maxPerRound}회` : ""
  }${g.alsoOnImmortal ? " · 불사 발동에도" : ""}${g.requireAwakeningPassive ? " · 각성 패시브 켜진 뒤" : ""}`;

/** 엔진이 영웅 이름으로 직접 처리하는(하드코딩) 원문 줄 (13절과 같은 목록) */
const HARDCODED_LINES: Record<string, RegExp> = {
  "카마도 탄지로": /내비치는\s*세계|불굴\s*효과의\s*피격\s*횟수|지연\s*버프/,
  선란: /우위|귀면|별개\s*취급/,
  프레이야: /신성/,
  여포: /축복/,
  하연: /역할\s*지원/,
  "토미오카 기유": /고통\s*감내/,
};

export interface EngineSkillView {
  heroName?: string;
  /** 이 스킬에서 엔진이 거는 효과 이름 (줄 판정용) */
  labels: string[];
  /** 엔진 피해 계수(%) 목록 (줄 판정용) */
  coeffs: number[];
  rows: Array<{ head: string; items: string[] }>;
}

export function engineSkillView(u: CompiledUnitSpec, slot: string, name: string, rules?: Record<string, string>): EngineSkillView {
  const sk: CompiledSkillSpec | null | undefined =
    slot === "basic"
      ? u.basicSkill
      : slot === "awakening"
      ? u.awakeningSkill
      : slot === "passive"
      ? u.passiveSkill
      : u.activeSkills.find((s) => s.slot === slot && s.name === name) ??
        (u.transforms ?? []).flatMap((t) => [t.basic, ...Object.values(t.replace)]).find((s) => s?.name === name) ??
        u.activeSkills.find((s) => s.slot === slot) ??
        u.activeSkills.find((s) => s.name === name);
  const rows: EngineSkillView["rows"] = [];
  const labels: string[] = [];
  const coeffs: number[] = [];
  const pushCoeffs = (s: CompiledSkillSpec) => {
    for (const v of [s.atkCoeffPerHit, s.defCoeffPerHit, s.targetMaxHpCoeffPerHit, s.casterMaxHpCoeffPerHit, s.targetDefCoeffPerHit])
      if (v) coeffs.push(Math.round(v * s.hits * 1000) / 10, Math.round(v * 1000) / 10);
  };
  if (sk) {
    const items: string[] = [];
    const d = damageText(sk);
    if (d) items.push(`피해: ${d}`);
    items.push(...otherSkillText(sk));
    const ms = skillMods(sk, rules);
    items.push(...ms.map((m) => m.text));
    labels.push(...ms.map((m) => m.label));
    pushCoeffs(sk);
    if (sk.hpRatioDmgUpMaxPct) labels.push("생명력에 비례");
    if (sk.dmgUpPerTargetStatus) labels.push(`보유하고 있는 ${sk.dmgUpPerTargetStatus.kind === "buff" ? "버프" : "디버프"} 1개당`);
    if (sk.dmgUpPerFewerTargetPct) labels.push("피해 대상이 1명 줄어들 때마다");
    if (sk.resetCdOnKill) labels.push("쿨타임 초기화");
    if (sk.extendAllyBuffTurns) labels.push("턴제 버프 증가");
    if (sk.awakeningDrain) labels.push(sk.awakeningDrain.steal ? "각성 게이지 강탈" : "각성 게이지 감소");
    if (sk.stackConsumeBonus) {
      const b = sk.stackConsumeBonus;
      items.push(`[${b.effect}] ${b.need}개 모였으면 모두 소모 → 대상 최대 생명력 ${b.targetMaxHpPct}% 추가 피해 (공격력 ${b.capAtkPct}% 제한)`);
      labels.push("소모하여", b.effect);
      coeffs.push(b.targetMaxHpPct);
    }
    if (sk.bleedExplode) {
      items.push(`출혈 폭발 ${sk.bleedExplode.pct}% [최대 ${sk.bleedExplode.max}개]: 출혈마다 (틱 피해 × 남은 턴) 합 × 배율, 소모 (추정 공식)`);
      labels.push("출혈 폭발");
    }
    if (sk.ignoreDefensePct) labels.push("방어 무시");
    if (sk.castPrecondition === "ally_has_removable_debuff") labels.push("해제 가능한 디버프가 있어야 사용 가능");
    for (const tf of u.transforms ?? []) {
      if (tf.sourceSkillId === sk.skillId) {
        items.push(
          `스킬 교체: [${tf.buffName}] ${tf.turns === null ? "[상시] (사망 시 해제)" : `${tf.turns}턴`} 동안 ${[tf.basic ? `기본 공격 → ${tf.basic.name}` : "", ...Object.values(tf.replace).map((x) => `스킬 → ${x!.name}`)].filter(Boolean).join(", ")}${tf.ccImmune ? " · 행동 제어 면역" : ""}`
        );
        labels.push(tf.buffName);
        for (const x of Object.values(tf.replace)) if (x) pushCoeffs(x);
      }
      if (tf.basic === sk || Object.values(tf.replace).includes(sk)) {
        items.push(`[${tf.buffName}] 동안만 쓰는 스킬`);
        labels.push(sk.name);
      }
    }
    if (sk.reduceAllyCdSec > 0 && sk.reduceAllyCdSec < 999) {
      items.push(`쿨타임 감소 ${sk.reduceAllyCdSec}초 → ${sk.reduceCdSelfOnly ? "자신" : sk.reduceCdExtra ? `자신 + ${sk.reduceCdExtra.kind === "highest_atk" ? "공격력이 가장 높은 아군" : `아군 후열 ${sk.reduceCdExtra.count}명`}` : "아군"}`);
      labels.push("쿨타임 감소");
    }
    if (items.length) rows.push({ head: sk.slot === "passive" ? "패시브 원문 파싱값 (실행은 아래 상시·발동)" : "스킬 사용 시", items });
  }
  if (slot === "passive") {
    const perm = u.passivePermanentMods.map((m) => modText(m, "자신", rules, 1));
    const aura = u.passiveTeamAuras.map((a) => modText(a.mod, TARGET_KIND[a.target] || a.target, rules, 1));
    labels.push(...u.passivePermanentMods.map((m) => m.label), ...u.passiveTeamAuras.map((a) => a.mod.label));
    if (perm.length || aura.length) rows.push({ head: "상시·오라", items: [...perm, ...aura] });
    const sv = u.survival || {};
    const s: string[] = [];
    if (sv.authority) s.push(sv.authority.shieldAtkRatio > 0 ? `권능 (보호막 공격력 ${Math.round(sv.authority.shieldAtkRatio * 100)}% ${sv.authority.shieldTurns}턴)` : "권능 (보호막 없음)");
    if (sv.revive) s.push(`부활 생명력 ${Math.round(sv.revive.hpRatio * 100)}%`);
    if (sv.immortality && !sv.immortality.fromRingOnly) s.push(`불사 ${sv.immortality.turns}턴`);
    if (sv.indomitable) s.push(`불굴 피격 ${sv.indomitable.hits}회`);
    if (sv.nullifyHits) s.push(`개전 피해 무효화 ${sv.nullifyHits}회${sv.nullifyRequireAllyRole ? ` (${sv.nullifyRequireAllyRole.role}형 ${sv.nullifyRequireAllyRole.minCount}명)` : ""}`);
    if (sv.blessingRatio) s.push(`축복 ${Math.round(sv.blessingRatio * 100)}%`);
    if (sv.startingShieldRatio) s.push(`개전 보호막 ${sv.startingShieldRatio.basis} ${Math.round(sv.startingShieldRatio.coeff * 100)}%`);
    if (u.guard) s.push(`방호 (${JSON.stringify(u.guard).replace(/[{}"]/g, "").slice(0, 60)})`);
    if (u.coopSkill) s.push(`협공 ${u.coopRate ?? 0}% (${u.coopSkill.name})`);
    if (u.counterSkill) s.push(`반격 (${u.counterSkill.name})`);
    if (u.hasRoleSupportBonus) s.push("역할 지원");
    if (u.focusMark) {
      const fm = u.focusMark;
      s.push(`${fm.name}: 개전 디버프 때 공격력 최고 적 1명 고정${fm.stats.length ? ` · ${fm.stats.map((x) => `${x.label} ${Math.abs(x.value)}%`).join(", ")} [상시]` : ""}${fm.preferAll ? " · 우선 공격" : ""}${fm.requireAllyRole ? ` (${fm.requireAllyRole.role}형 ${fm.requireAllyRole.minCount}명 이상)` : ""}`);
      labels.push(fm.name);
    }
    if (s.length) {
      rows.push({ head: "생존·특수", items: s });
      for (const x of ["권능", "부활", "불사", "불굴", "피해 무효화", "축복", "보호막", "방호", "협공", "반격", "역할 지원"]) if (s.some((y) => y.includes(x))) labels.push(x);
    }
  }
  for (const g of u.watchGroups || []) {
    if (g.skillName !== name) continue;
    const items: string[] = [];
    if (g.skill) {
      const d = damageText(g.skill);
      if (d) items.push(`피해: ${d}`);
      items.push(...otherSkillText(g.skill));
      const ms = skillMods(g.skill, rules);
      items.push(...ms.map((m) => m.text));
      labels.push(...ms.map((m) => m.label));
      pushCoeffs(g.skill);
    }
    for (const op of g.directOps || []) {
      const nm = String(op.name || "").replace(/^-/, "");
      items.push(`${nm} · ${op.target || ""}${op.payload?.value !== undefined ? ` · ${op.payload.value}` : ""}${op.payload?.amount !== undefined ? ` · ${op.payload.amount}` : ""}`);
      labels.push(nm);
    }
    if (g.callSkillName) items.push(`스킬 호출: [${g.callSkillName}]${g.callSkill ? "" : " (같은 형태에 그 스킬이 없어 실행 안 됨)"}`);
    rows.push({ head: `발동: ${WATCH_KO(g)} · ${g.timing ? `시점 ${g.timing}` : g.queueType === "Interrupt" ? "끼어들기" : "행동 뒤"}`, items: items.length ? items : ["(실행할 효과 없음)"] });
  }
  return { heroName: u.name, labels: [...new Set(labels.filter((x) => x && x.length >= 2))], coeffs, rows };
}

/** 원문 줄을 엔진이 처리하는지: 효과 이름이 줄에 있거나, 피해 계수가 줄의 % 와 같으면 처리 */
// 부활·권능·불사는 대개 '~시' 조건 글에 나와서 효과 판정에 쓰지 않음
const GENERIC = /^(자신|아군|적군|모든 아군|모든 적군|부활|권능|불사)$/;
/** 전투 계산과 무관해 기록만 하는 줄 (사용자 확인 2026-12-05) */
const RECORD_LINES: Array<[RegExp, string]> = [
  [/신체\s*강화\s*-\s*수정룡/, "기초 스탯에 이미 반영된 효과 (전투 계산 없음)"],
  [/탑의\s*관용/, "무한의 탑 역할 제한 없음, PVE 전용 (전투 계산 없음)"],
  [/역경을\s*이겨낸\s*자/, "스테이지 단계 비례 피해량 증가, PVE 전용 (전투 계산 없음)"],
];
const squash = (x: string) => x.replace(/\d+(?:[.,]\d+)?\s*(?:초|턴|회|명|개|중첩)?/g, "").replace(/[\s.,%\[\]():·-]+/g, "");
export function engineHandlesLine(text: string, ev: EngineSkillView): string | null {
  for (const [re, note] of RECORD_LINES) if (re.test(text)) return `기록만: ${note}`;
  if (/레벨\s*증가|\[레벨업\]/.test(text) && ev.rows.some((r) => r.items.some((x) => /레벨\s*증가/.test(x)))) return "엔진 레벨업: 레벨 1당 모든 공격력 3% (사망해도 유지)";
  const norm = squash(text);
  const hit = ev.labels
    .filter((l) => !GENERIC.test(l) && squash(l).length >= 2 && norm.includes(squash(l)))
    .sort((a, b) => b.length - a.length)[0];
  if (hit) return `엔진이 원문에서 읽어 [${hit}] 로 적용`;
  const hc = ev.heroName ? HARDCODED_LINES[ev.heroName] : undefined;
  if (hc && hc.test(text)) return "엔진 하드코딩으로 처리 (13절)";
  if (/별개\s*취급/.test(text) && ev.rows.some((r) => r.items.some((x) => x.startsWith("스킬 호출")))) return "엔진 스킬 호출이 별개 행동으로 실행";
  if (/피해/.test(text)) {
    const pcts = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1]));
    if (pcts.some((p) => ev.coeffs.some((c) => Math.abs(c - p) < 0.6))) return "엔진 피해 계수에 반영";
  }
  return null;
}
