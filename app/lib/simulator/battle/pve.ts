// PvE(공성전) 진행: 멀티 웨이브(1R→2R→3R)·라운드 전이·광폭화·혹한의 기운·결과 집계 (PVE_SIEGE_SPEC.md 1·2절, 2026-12-09)
// params.pve 가 없으면(PVP) ctx.pve = null 이고 여기 함수는 아무것도 안 함
//
// 라운드 전이 (적군 전멸 → 다음 라운드) = '이로운 버프만 들고 새 전투 시작' (사용자 2026-12-09 10:28Z):
// - 누적 턴·경과 시간·아군 쿨타임·각성 게이지는 그대로
// - 아군: 디버프는 [상시]·턴제·스택형·행동 제어·지속 피해 모두 지움. 이로운 버프([상시]·턴제·중첩·보호막·남은 생존 상태)는 유지
// - 개전 시 패시브를 다시 읽음: 개전 무효화·귀면 같은 중첩은 더해짐. '전투당 N회'(권능·부활·불사·불굴 포함)는 모든 라운드 통틀어 N회
//   (예: 선란 귀면 개전 3 → 2라운드 6)
// - 개전 처리 중 조건이 맞아 나가는 스킬(귀면 6중첩 무영비검 등)은 바로 안 나가고, 새 라운드 첫 스킬 차례 뒤에 적재로 실행
// - '전투당 N회'(감시표 사용 기록, HP N% 이하 사용 여부)는 그대로 → 재발동 X
// - 평타 대기열은 비워서 양 팀 생존자 속공 순으로 다시 세움, 첫 스킬 차례 = 살아 있는 아군 속공 합 vs 새 적군 속공 합
import { makeUnitState } from "./unitState";
import { buildInitQueueOps } from "./battleStart";
import { berserkPct } from "../pve/pveRules";
import { computeUnitCombatSnapshot } from "../formulas";
import type { BattleContext } from "./context";
import type { CompiledSkillSpec, PveResult, UnitState } from "../simTypes";

const DEBUFF_KINDS = new Set(["debuff", "cc", "dot"]);

export function installPve(ctx: BattleContext): void {
  const cfg = ctx.params.pve;
  ctx.pve = cfg
    ? { config: cfg, round: 1, rounds: [{ round: ctx.params.enemyTeam.pveRound ?? 1, startTurn: 0, startDealt: {} }] }
    : null;

  /** 적군 [상시] 배지: 공성전 감쇄 (표시용, 계산은 pveRules) */
  ctx.pveApplyEnemyBadges = () => {
    if (!ctx.pve) return;
    for (const u of ctx.units) {
      const p = u.spec.pve;
      if (!p || !u.alive) continue;
      const r = p.reduction ?? {};
      const parts = [
        r.physicalPct ? `물리 ${r.physicalPct}%` : "",
        r.magicPct ? `마법 ${r.magicPct}%` : "",
        r.singlePct ? `1인기 ${r.singlePct}%` : "",
        r.fivePct ? `5인기 ${r.fivePct}%` : "",
        r.allPct ? `모든 피해 ${r.allPct}%` : "",
      ].filter(Boolean);
      if (parts.length && !u.permanentMods.some((m) => m.stat === "pve_siege_reduction")) {
        ctx.addPermMod(u, { key: "pve_siege_reduction", groupKey: "pve_siege_reduction", label: `공성전 감쇄 (${parts.join(" · ")} 감소)`, kind: "buff", stat: "pve_siege_reduction", value: 1 });
      }
      const extra = [p.isBoss ? "보스" : "", p.ccImmune ? "행동 제어 면역" : "", p.executeImmune ? "처형 면역" : "", p.hpFloorRatio ? `생명력 하한 ${Math.round(p.hpFloorRatio * 100)}%` : ""].filter(Boolean);
      if (extra.length && !u.permanentMods.some((m) => m.stat === "pve_boss_traits")) {
        ctx.addPermMod(u, { key: "pve_boss_traits", groupKey: "pve_boss_traits", label: extra.join(" · "), kind: "buff", stat: "pve_boss_traits", value: 1 });
      }
    }
    ctx.pveOnTurn();
  };

  /** 광폭화: 통산 턴 기준으로 [상시] 피해량 증가 갱신 (배수는 pveRules 가 pve_berserk_pct 를 읽음) */
  ctx.pveOnTurn = () => {
    if (!ctx.pve) return;
    const pct = berserkPct(ctx.turn);
    for (const u of ctx.units) {
      if (!u.spec.pve?.berserk || !u.alive) continue;
      const cur = u.permanentMods.find((m) => m.stat === "pve_berserk_pct");
      if ((cur?.value ?? 0) === pct) continue;
      u.permanentMods = u.permanentMods.filter((m) => m.stat !== "pve_berserk_pct");
      if (pct > 0) {
        ctx.addPermMod(u, { key: "pve_berserk", groupKey: "pve_berserk", label: `광폭화 (주는 피해 +${pct}%)`, kind: "buff", stat: "pve_berserk_pct", value: pct });
        ctx.pushLog("passive_proc", `${u.spec.name} 광폭화`, `${ctx.turn}턴: 주는 피해량 +${pct}%`, u);
      }
    }
  };

  /** 토요일 3R 챈슬러 '분쇄': 공격력이 가장 높은 아군에게 혹한의 기운·혹한의 숨결 [5턴] */
  ctx.pveOnSkillCast = (caster: UnitState, skill: CompiledSkillSpec) => {
    if (!ctx.pve || caster.spec.pve?.gimmick !== "frost_giver" || skill.slot === "basic") return;
    const mates = ctx.units.filter((u) => u.alive && u.spec.side === caster.spec.side);
    if (!mates.length) return;
    const top = [...mates].sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk)[0];
    const a = ctx.addFifoMod(top, caster.spec.unitId, { key: "pve_frost_aura", label: "혹한의 기운", kind: "buff", stat: "pve_frost_aura", value: 1, turns: 5, baseChance: 100 });
    const b = ctx.addFifoMod(top, caster.spec.unitId, { key: "pve_frost_breath", label: "혹한의 숨결", kind: "buff", stat: "pve_frost_breath", value: 1, turns: 5, baseChance: 100 });
    if (a || b) {
      ctx.pushLog("passive_proc", `${caster.spec.name} [${skill.name}] 혹한의 기운·숨결`, `${top.spec.name}: 혹한의 기운(액티브 스킬 치명타 확률 100%)·혹한의 숨결(액티브 스킬 치명타 피해 +500%) [5턴]`, caster);
    }
  };

  const dealtNow = (): Record<string, number> =>
    Object.fromEntries(ctx.units.filter((u) => u.spec.side === "ally").map((u) => [u.spec.unitId, u.totalDamageDealt]));

  ctx.pveTryNextWave = (): boolean => {
    const st = ctx.pve;
    if (!st) return false;
    const enemyAlive = ctx.units.some((u) => u.spec.side === "enemy" && u.alive);
    if (enemyAlive || ctx.sideStanding("enemy")) return false;
    if (!ctx.units.some((u) => u.spec.side === "ally" && u.alive)) return false;
    const cur = st.rounds[st.rounds.length - 1];
    cur.clearedTurn = ctx.turn;
    cur.endDealt = dealtNow();
    const next = st.config.waves[st.round - 1];
    if (!next) return false;
    if (ctx.turn >= ctx.tuning.maxTurns) return false;

    st.round += 1;
    if ((ctx.tuning.dtWaveClearSec ?? 0) > 0) {
      ctx.elapseCooldowns(ctx.tuning.dtWaveClearSec!);
    }
    ctx.pushLog("init", `${cur.round}라운드 클리어`, `${ctx.turn}턴 · 적군 전멸 → ${next.pveRound ?? st.round}라운드 시작 (턴·쿨타임 유지)`);

    // 1) 적군 교체 (같은 배열 객체를 고쳐서 hookRt.units·감시표가 그대로 봄)
    const old = ctx.units.filter((u) => u.spec.side === "enemy");
    const fresh = next.units.map(makeUnitState);
    for (let i = ctx.units.length - 1; i >= 0; i--) if (ctx.units[i].spec.side === "enemy") ctx.units.splice(i, 1);
    ctx.units.push(...fresh);
    ctx.params.enemyTeam = next;
    ctx.pendingReserved.enemy = next.controlMode === "full_ai" ? [] : [...next.reservedSkillIds];
    // PvE 라운드별 예약 스킬: 새 라운드 시작 시 이전 라운드 잔여 예약을 버리고 새 라운드(st.round) 0번부터 진행
    const allyByRound = ctx.params.allyTeam.reservedSkillIdsByRound;
    if (allyByRound && !ctx.params.manualMode && ctx.params.allyTeam.controlMode !== "full_ai") {
      ctx.pendingReserved.ally = [...(allyByRound[st.round] ?? [])];
    }
    ctx.watch?.replaceOwners(old, fresh);
    for (const [k, v] of [...ctx.focusMarkTarget.entries()]) if (old.includes(v)) ctx.focusMarkTarget.delete(k);

    // 2) 아군: 디버프 전부 지우고 이로운 버프는 유지, 패시브 [상시] 다시 붙이고 생존 패시브 다시 읽기
    for (const u of ctx.units) {
      if (u.spec.side !== "ally") continue;
      u.permanentMods = u.permanentMods.filter((m) => m.kind !== "debuff");
      for (const m of makeUnitState(u.spec).permanentMods) if (m.kind !== "debuff") ctx.addPermMod(u, m);
      u.fifoMods = u.fifoMods.filter((m) => !DEBUFF_KINDS.has(m.kind));
      if (!u.alive) continue;
      // 권능·부활·불사·불굴은 원문 '전투당 1회' = 모든 라운드 통틀어 1회 → 다시 안 줌 (사용자 2026-12-09 13:29Z)
      const sv = u.spec.survival;
      if (sv.nullifyHits) u.nullifyHitsRemaining += sv.nullifyHits;
    }

    // 3) 첫 스킬 차례·개전 순서 다시
    ctx.allySpeed = ctx.units.filter((u) => u.spec.side === "ally" && u.alive).reduce((s, u) => s + u.spec.baseSpeed, 0);
    ctx.enemySpeed = next.totalSpeed;
    if (ctx.allySpeed > ctx.enemySpeed) ctx.firstSkillSide = "ally";
    else if (ctx.enemySpeed > ctx.allySpeed) ctx.firstSkillSide = "enemy";
    else ctx.firstSkillSide = ctx.rng.chance(50) ? "ally" : "enemy";
    ctx.secondSkillSide = ctx.firstSkillSide === "ally" ? "enemy" : "ally";
    ctx.sideOrder = ctx.tuning.sameSlotOrder === "first_turn_team" ? [ctx.firstSkillSide, ctx.secondSkillSide] : ["ally", "enemy"];
    ctx.initUnitsSorted = [...ctx.units].sort((a, b) => {
      const so = ctx.sideOrder.indexOf(a.spec.side) - ctx.sideOrder.indexOf(b.spec.side);
      if (so !== 0) return so;
      return a.spec.slot - b.spec.slot;
    });
    ctx.nextSkillSide = ctx.firstSkillSide;
    ctx.basicQueue = [];

    // 4) '전투 시작 시' 다시: 진형·펫 [상시] → 개전 큐
    ctx.applyTeamPetAndAuras(ctx.params.allyTeam);
    ctx.applyTeamPetAndAuras(ctx.params.enemyTeam);
    ctx.pveApplyEnemyBadges();
    ctx.pushLog(
      "init",
      `${next.pveRound ?? st.round}라운드 전투 시작`,
      `아군 속공 ${ctx.allySpeed} vs 적군 속공 ${ctx.enemySpeed} -> 선공: ${ctx.firstSkillSide === "ally" ? "아군" : "적군"}`
    );
    ctx.initQueueOps = buildInitQueueOps(ctx);
    st.deferredSkills = [];
    st.deferring = true;
    try {
      ctx.queue.runSingleTurnQueue(ctx.initQueueOps);
    } finally {
      st.deferring = false;
    }

    st.rounds.push({ round: next.pveRound ?? st.round, startTurn: ctx.turn, startDealt: dealtNow() });
    return true;
  };

  /** 라운드 개전 중 미룬 조건 발동 스킬: 새 라운드 첫 스킬 차례 뒤에 적재로 실행 */
  ctx.pveRunDeferredSkills = () => {
    const st = ctx.pve;
    const list = st?.deferredSkills;
    if (!st || !list?.length) return;
    st.deferredSkills = [];
    const ops = list.map((d) => ({
      source: "enqueue" as const,
      label: d.label,
      ownerUnitId: d.caster.spec.unitId,
      actionId: ++ctx.queue.actionSeq,
      run: () => {
        if (!d.caster.alive) return;
        ctx.executeSkill(d.caster, d.skill, d.reason, d.label, d.powerScale);
      },
    }));
    ctx.queue.runSingleTurnQueue(ops);
  };

  ctx.pveBuildResult = (): PveResult | undefined => {
    const st = ctx.pve;
    if (!st) return undefined;
    const allies = ctx.units.filter((u) => u.spec.side === "ally");
    const endNow = dealtNow();
    const rounds = st.rounds.map((r) => {
      const end = r.endDealt ?? endNow;
      const byHero = allies.map((u) => ({ unitId: u.spec.unitId, name: u.spec.name, damage: (end[u.spec.unitId] ?? 0) - (r.startDealt[u.spec.unitId] ?? 0) }));
      return { round: r.round, startTurn: r.startTurn, cleared: r.clearedTurn !== undefined, clearedTurn: r.clearedTurn, damage: byHero.reduce((s, h) => s + h.damage, 0), byHero };
    });
    const byHero = allies.map((u) => ({ unitId: u.spec.unitId, name: u.spec.name, damage: u.totalDamageDealt }));
    const last = rounds[rounds.length - 1];
    return {
      mode: "siege",
      label: st.config.label,
      roundReached: last?.round ?? 1,
      allCleared: Boolean(last?.cleared) && st.round > st.config.waves.length,
      totalDamage: byHero.reduce((s, h) => s + h.damage, 0),
      rounds,
      byHero,
      finalEnemies: ctx.units.filter((u) => u.spec.side === "enemy").map((u) => ({ unitId: u.spec.unitId, name: u.spec.name, hp: u.hp, maxHp: u.maxHp, damageTaken: u.totalDamageTaken })),
    };
  };
}
