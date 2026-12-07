// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 개전 큐 (전투 시작 시 발동·시작 버프·첫 턴 순서)
// 내용은 옮기기 전과 같음. 모든 값·함수는 ctx(전투 상황 상자)로 읽고 쓴다.
import { computeShieldValue, computeUnitCombatSnapshot } from "../formulas";
import { onBattleStartHeroHook } from "../heroHooks";
import { CompiledSkillSpec, UnitState } from "../simTypes";

import type { BattleContext, BattleQueueOp } from "./context";

export function buildInitQueueOps(ctx: BattleContext): BattleQueueOp[] {
  return [
    {
      source: "stage0",
      label: "전투 시작 · [상시] 패시브 & 팀 오라 적재 (Pre)",
      run: () => {
        ctx.applyPetTurnBasedStartMods(ctx.params.allyTeam);
        ctx.applyPetTurnBasedStartMods(ctx.params.enemyTeam);
        // 편성 조건(예: 공격형 3명 이상 편성 시)이 붙은 상시 패시브·오라: 개전 시 같은 편 형 수로 판정 (역할 지원 보너스 포함)
        const roleOkAtStart = (u: UnitState, req?: { role: string; minCount: number }) => {
          if (!req) return true;
          const allies = ctx.units.filter((x) => x.spec.side === u.spec.side);
          const raw = allies.filter((a) => a.spec.role.includes(req.role)).length;
          const sup = allies.some((a) => a.spec.hasRoleSupportBonus) && raw >= (allies.length <= 3 ? 2 : 3) ? 1 : 0;
          return raw + sup >= req.minCount;
        };
        for (const u of ctx.initUnitsSorted) {
          for (const pm of u.spec.passivePermanentMods) {
            if (pm.requireAllyRole && !roleOkAtStart(u, pm.requireAllyRole)) {
              u.permanentMods = u.permanentMods.filter((m) => m.key !== pm.key);
            }
          }
          const nReq = u.spec.survival.nullifyRequireAllyRole;
          if (nReq && !roleOkAtStart(u, nReq)) u.nullifyHitsRemaining = 0;
          // 편성 조건 축복 (여포): 형 수가 맞으면 축복 상한 (반지 축복이 더 낮으면 그 값)
          const bc = u.spec.survival.blessingConditional;
          if (bc && roleOkAtStart(u, bc.requireAllyRole)) {
            const capPct = Math.round(Math.min(u.spec.survival.blessingRatio ?? 1, bc.ratio) * 100);
            ctx.addPermMod(u, { key: "survival_blessing", groupKey: "passive_blessing", label: `축복 (피해 상한 ${capPct}%)`, kind: "buff", stat: "blessing_cap_pct", value: capPct });
          }
        }
        for (const u of ctx.initUnitsSorted) {
          for (const aura of u.spec.passiveTeamAuras) {
            if (aura.mod.requireAllyRole && !roleOkAtStart(u, aura.mod.requireAllyRole)) continue;
            const topAtk =
              aura.target === "allies_highest_atk"
                ? ctx.units
                    .filter((x) => x.spec.side === u.spec.side && (aura.includeSelf || x !== u))
                    .map((x) => ({ x, atk: computeUnitCombatSnapshot(x).atk }))
                    .sort((a, b) => b.atk - a.atk)
                    .slice(0, Math.max(1, aura.topCount ?? 1))
                    .map((e) => e.x)
                : null;
            const targets = ctx.units.filter((x) => {
              if (topAtk) return topAtk.includes(x);
              if (aura.target === "all_allies") {
                if (x.spec.side !== u.spec.side) return false;
                // '아군(자신, 방어형, 지원형)': 그 형 아군 + 자신
                if (aura.allyRoles?.length) return (aura.includeSelf && x === u) || aura.allyRoles.some((r) => x.spec.role.includes(r));
                return true;
              }
              if (aura.target === "allies_front") return x.spec.side === u.spec.side && x.spec.row === "front";
              if (aura.target === "allies_back") return x.spec.side === u.spec.side && x.spec.row === "back";
              if (aura.target === "enemies_atk_mag") {
                return x.spec.side !== u.spec.side && (x.spec.role.includes("공격") || x.spec.role.includes("마법"));
              }
              if (aura.target === "enemies_def_sup_uni") {
                return (
                  x.spec.side !== u.spec.side &&
                  (x.spec.role.includes("방어") || x.spec.role.includes("지원") || x.spec.role.includes("만능"))
                );
              }
              return x.spec.side !== u.spec.side;
            });
            for (const t of targets) {
              ctx.addPermMod(t, {
                key: `${u.spec.heroId}_aura_${aura.mod.key}`,
                groupKey: `aura_${aura.mod.stat}`,
                label: `${u.spec.name} ${aura.mod.label}`,
                kind: aura.mod.kind === "debuff" ? "debuff" : "buff",
                stat: aura.mod.stat,
                value: aura.mod.value,
              });
            }
          }
          onBattleStartHeroHook(ctx.hookRt, u);
        }
        // Record battle-start effective role counts per side (for e.g. 라드그리드 5공격형 조건)
        for (const side of ["ally", "enemy"] as const) {
          const sideUnits = ctx.units.filter((x) => x.spec.side === side);
          // 아군 역할 지원(하연·클레미스): 같은 형이 5인 3명·3인 2명 이상이면 1명 더 (상세 원문)
          const hasSupport = sideUnits.some((x) => x.spec.hasRoleSupportBonus);
          for (const role of ["공격", "마법", "방어", "지원", "만능"]) {
            const raw = sideUnits.filter((x) => x.spec.role.includes(role)).length;
            const cnt = raw + (hasSupport && raw >= (sideUnits.length <= 3 ? 2 : 3) ? 1 : 0);
            for (const u of sideUnits) {
              u.customCounters[`start_role_${role}`] = cnt;
            }
          }
          // Filter out Macro-Ops whose battle-start ally role condition is not met
          for (const u of sideUnits) {
            const filterSkillMacroCond = (sk: CompiledSkillSpec | null | undefined) => {
              if (!sk?.microOps || sk.microOps.length === 0) return;
              sk.microOps = sk.microOps.filter((op) => {
                const cond = op.macroCondition;
                if (!cond || cond.type !== "ally_role_min" || !cond.role) return true;
                const roles = cond.roles?.length ? cond.roles : [cond.role];
                return roles.every((r) => (u.customCounters[`start_role_${r.replace(/형$/, "")}`] ?? 0) >= (cond.minCount ?? 3));
              });
            };
            filterSkillMacroCond(u.spec.basicSkill);
            filterSkillMacroCond(u.spec.counterSkill);
            filterSkillMacroCond(u.spec.awakeningSkill);
            filterSkillMacroCond(u.spec.passiveSkill);
            for (const act of u.spec.activeSkills) filterSkillMacroCond(act);
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 전투 시작 시 패시브 적재 (Enqueue)",
      run: () => {
        // 전투 시작 시 영웅 고유 효과 op (독 축적 3중첩 등): 감시표가 실행
        ctx.watch?.emit({ type: "battle_start" });
        // 방호 대상 배정 (패시브 '방호 [상시]', 사용자 규칙): 진형 번호 앞 방호자부터, 이미 방호받는 대상 제외, 자신 제외
        for (const g of [...ctx.units].filter((u) => u.spec.guard).sort((a, b) => a.spec.slot - b.spec.slot)) {
          const gs = g.spec.guard!;
          let pool = ctx.units.filter(
            (a) =>
              a.alive &&
              a.spec.side === g.spec.side &&
              a !== g &&
              (gs.row === "any" || a.spec.row === gs.row) &&
              (!gs.role || a.spec.role.includes(gs.role)) &&
              !a.permanentMods.some((m) => m.stat === "guard_protected")
          );
          pool.sort((a, b) => a.spec.slot - b.spec.slot);
          if (gs.random) {
            for (let i = pool.length - 1; i > 0; i--) {
              const j = Math.floor(ctx.rng.next() * (i + 1));
              [pool[i], pool[j]] = [pool[j], pool[i]];
            }
          }
          pool = pool.slice(0, gs.count);
          if (gs.condRole) pool = pool.filter((a) => a.spec.role.includes(gs.condRole!));
          for (const a of pool) {
            a.customCounters["guarded_by_slot"] = g.spec.slot;
            a.fifoMods = a.fifoMods.filter((m) => m.stat !== "link");
            ctx.addPermMod(a, { key: `${g.spec.heroId}_guard`, groupKey: "passive_guard", label: `${g.spec.name} 방호`, kind: "buff", stat: "guard_protected", value: 1 });
          }
          if (pool.length) ctx.pushLog("passive_proc", `${g.spec.name} 방호`, pool.map((a) => a.spec.name).join(", "), g);
        }
        for (const u of ctx.initUnitsSorted) {
          const s = u.spec.survival;
          if (u.spec.hasRoleSupportBonus && !u.permanentMods.some((m) => m.stat === "role_support")) {
            ctx.addPermMod(u, { key: "role_support", groupKey: "passive_role_support", label: "아군 역할 지원", kind: "buff", stat: "role_support", value: 1 });
          }
          if (s.painEndurance && !u.permanentMods.some((m) => m.stat === "pain_endurance")) {
            ctx.addPermMod(u, { key: "survival_pain_endurance", groupKey: "passive_pain_endurance", label: "고통 감내", kind: "buff", stat: "pain_endurance", value: 1 });
          }
          if (s.blessingRatio && !u.permanentMods.some((m) => m.stat === "blessing_cap_pct")) {
            const capPct = Math.round(s.blessingRatio * 100);
            ctx.addPermMod(u, {
              key: "survival_blessing",
              groupKey: "passive_blessing",
              label: `축복 (피해 상한 ${capPct}%)`,
              kind: "buff",
              stat: "blessing_cap_pct",
              value: capPct,
            });
          }
          if (s.startingShieldRatio) {
            const snap = computeUnitCombatSnapshot(u);
            const val = computeShieldValue({
              casterSnap: snap,
              casterMaxHp: u.maxHp,
              basis:
                s.startingShieldRatio.basis === "max_hp"
                  ? "caster_max_hp"
                  : s.startingShieldRatio.basis === "def"
                  ? "caster_def"
                  : "caster_atk",
              coeff: s.startingShieldRatio.coeff,
            });
            ctx.applyShield(u, val, s.startingShieldRatio.turns, u.spec.unitId, "개시 보호막");
          }
          if (s.startingCamouflageTurns && s.startingCamouflageTurns > 0) {
            ctx.addFifoMod(u, u.spec.unitId, {
              key: "starting_camouflage",
              label: "위장",
              kind: "buff",
              stat: "camouflage",
              value: 1,
              turns: s.startingCamouflageTurns,
              baseChance: 100,
            });
          }
          if (s.startingAllImmunityTurns && s.startingAllImmunityTurns > 0) {
            ctx.addFifoMod(u, u.spec.unitId, {
              key: "starting_all_immunity",
              label: "모든 피해 면역",
              kind: "buff",
              stat: "all_immunity",
              value: 1,
              turns: s.startingAllImmunityTurns,
              baseChance: 100,
              undispellable: Boolean(s.startingAllImmunityUndispellable),
            });
          }
        }
      },
    },
    {
      source: "enqueue",
      label: "전투 시작 · 개전 디버프 (강자 주시·전뢰의 표식)",
      run: () => {
        // 개전 버프가 모두 끝난 뒤: 그 시점 공격력이 가장 높은 적 1명에게 표식 [상시]·해제 불가, 전투 동안 고정
        for (const u of ctx.initUnitsSorted) {
          const fm = u.spec.focusMark;
          if (!fm || !u.alive) continue;
          if (fm.requireAllyRole && (u.customCounters[`start_role_${fm.requireAllyRole.role}`] || 0) < fm.requireAllyRole.minCount) continue;
          const foes = ctx.units.filter((x) => x.alive && x.spec.side !== u.spec.side);
          if (foes.length === 0) continue;
          const t = [...foes].sort((a, b) => computeUnitCombatSnapshot(b).atk - computeUnitCombatSnapshot(a).atk)[0];
          ctx.focusMarkTarget.set(u.spec.unitId, t);
          ctx.addPermMod(t, {
            key: `${u.spec.heroId}_focus_mark`,
            groupKey: `focus_mark_${u.spec.unitId}`,
            label: fm.name,
            kind: "debuff",
            stat: "focus_mark",
            value: 1,
          });
          for (const st of fm.stats) {
            ctx.addPermMod(t, {
              key: `${u.spec.heroId}_focus_mark_${st.stat}`,
              groupKey: `focus_mark_${st.stat}`,
              label: `${fm.name} ${st.label}`,
              kind: "debuff",
              stat: st.stat,
              value: st.value,
            });
          }
          ctx.pushLog("passive_proc", `${u.spec.name} ${fm.name}`, t.spec.name, u);
        }
      },
    },
  ];
}
