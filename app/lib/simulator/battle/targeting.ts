// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 대상 고르기
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { computeUnitCombatSnapshot } from "../formulas";
import { TargetSelectorKind, UnitState } from "../simTypes";
import type { BattleContext } from "./context";

export function installTargeting(ctx: BattleContext): void {

  /** 강자 주시·전뢰의 표식: 시전자 unitId → 표식 대상 (전투 동안 고정) */
  ctx.focusMarkTarget = new Map<string, UnitState>();
  ctx.selectTargets = (
    caster: UnitState,
    kind: TargetSelectorKind,
    count: number
  ): UnitState[] => {
    const allies = ctx.getAliveSide(caster.spec.side);
    const enemies = ctx.getAliveSide(caster.spec.side === "ally" ? "enemy" : "ally");

    if (kind === "self") return caster.alive ? [caster] : [];
    const sortByStat = (
      pool: UnitState[],
      metric: "atk" | "def" | "hp" | "max_hp",
      dir: "desc" | "asc"
    ) => {
      const val = (u: UnitState) => {
        if (metric === "atk") return computeUnitCombatSnapshot(u).atk;
        if (metric === "def") return computeUnitCombatSnapshot(u).def;
        if (metric === "max_hp") return u.maxHp;
        return u.hp / Math.max(1, u.maxHp);
      };
      return [...pool].sort((a, b) => (dir === "desc" ? val(b) - val(a) : val(a) - val(b)));
    };

    if (kind === "all_allies") return count < 5 && count < allies.length ? allies.slice(0, count) : allies;
    if (kind === "allies_front") {
      const f = allies.filter((a) => a.spec.row === "front");
      return f.length > 0 ? f : allies;
    }
    if (kind === "allies_back") {
      const b = allies.filter((a) => a.spec.row === "back");
      return b.length > 0 ? b : allies;
    }
    if (kind === "ally_lowest_hp") return sortByStat(allies, "hp", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_hp") return sortByStat(allies, "hp", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_atk") return sortByStat(allies, "atk", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_atk") return sortByStat(allies, "atk", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_def") return sortByStat(allies, "def", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_def") return sortByStat(allies, "def", "asc").slice(0, Math.max(1, count));
    if (kind === "ally_highest_max_hp") return sortByStat(allies, "max_hp", "desc").slice(0, Math.max(1, count));
    if (kind === "ally_lowest_max_hp") return sortByStat(allies, "max_hp", "asc").slice(0, Math.max(1, count));
    if (kind === "dead_allies") {
      const dead = ctx.units.filter((u) => u.spec.side === caster.spec.side && !u.alive);
      return dead.slice(0, Math.max(1, count));
    }

    if (enemies.length === 0) return [];

    // 도발 / 집중 공격 보유 적군 우선 포함 (위장만 남았을 때는 위장 우선 제외)
    const forcedEnemies = enemies.filter(
      (e) =>
        e.fifoMods.some((m) => m.stat === "taunt" || m.stat === "focus_target") &&
        !e.fifoMods.some((m) => m.stat === "camouflage")
    );

    // Single target selectors skip camouflage unless everyone has camouflage
    if (kind.startsWith("single_enemy")) {
      if (forcedEnemies.length > 0) {
        return [forcedEnemies[0]];
      }
      const targetable = enemies.filter(
        (e) => !e.fifoMods.some((m) => m.stat === "camouflage")
      );
      const pool = targetable.length > 0 ? targetable : enemies;

      if (kind === "single_enemy_highest_atk") return [sortByStat(pool, "atk", "desc")[0]];
      if (kind === "single_enemy_lowest_atk") return [sortByStat(pool, "atk", "asc")[0]];
      if (kind === "single_enemy_highest_max_hp") return [sortByStat(pool, "max_hp", "desc")[0]];
      if (kind === "single_enemy_lowest_max_hp") return [sortByStat(pool, "max_hp", "asc")[0]];
      if (kind === "single_enemy_highest_def") return [sortByStat(pool, "def", "desc")[0]];
      if (kind === "single_enemy_lowest_def") return [sortByStat(pool, "def", "asc")[0]];
      if (kind === "single_enemy_highest_hp") return [sortByStat(pool, "hp", "desc")[0]];
      if (kind === "single_enemy_lowest_hp") {
        // 약점 공격 타겟팅 시 불사 및 공격 타입(물리/마법/모든) 피해 면역 대상은 우선 제외 (관통 여부 무관)
        const isImmuneToCaster = (e: UnitState) =>
          e.immortalityTurnsRemaining > 0 ||
          e.allDamageImmuneTurns > 0 ||
          e.fifoMods.some(
            (m) =>
              m.stat === "all_immunity" ||
              (caster.spec.attackType === "physical"
                ? m.stat === "phys_immunity"
                : m.stat === "magic_immunity")
          );
        const nonImmune = pool.filter((e) => !isImmuneToCaster(e));
        const effectivePool = nonImmune.length > 0 ? nonImmune : pool;
        return [
          [...effectivePool].sort((a, b) => {
            const ratioDiff = a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp);
            if (Math.abs(ratioDiff) > 1e-6) return ratioDiff;
            return a.hp - b.hp;
          })[0],
        ];
      }
      // 강자 주시·전뢰의 표식: 자신이 건 표식 대상 우선 (표식 대상이 죽었으면 일반 선택, 표식은 안 옮김)
      if (kind === "single_enemy_marked" || (kind === "single_enemy" && caster.spec.focusMark?.preferAll)) {
        const marked = ctx.focusMarkTarget.get(caster.spec.unitId);
        if (marked && pool.includes(marked)) return [marked];
      }
      if (kind === "single_enemy_back_priority") {
        const back = pool.filter((e) => e.spec.row === "back");
        const sub = back.length > 0 ? back : pool;
        return [sub[ctx.rng.int(sub.length)]];
      }
      if (kind === "single_enemy_front_priority") {
        const front = pool.filter((e) => e.spec.row === "front");
        const sub = front.length > 0 ? front : pool;
        return [sub[ctx.rng.int(sub.length)]];
      }
      // Weighted front-row bias
      const weighted = pool.map((e) => (e.spec.row === "front" ? 2.2 : 1.0));
      const idx = ctx.rng.weightedIndex(weighted);
      return [pool[idx]];
    }

    if (kind === "all_enemies") return enemies;
    if (kind === "enemies_front_row") {
      const f = enemies.filter((e) => e.spec.row === "front");
      return f.length > 0 ? f : enemies;
    }
    if (kind === "enemies_back_row") {
      const b = enemies.filter((e) => e.spec.row === "back");
      return b.length > 0 ? b : enemies;
    }
    if (kind === "enemies_n_most_buffs") {
      return [...enemies]
        .sort(
          (a, b) =>
            b.fifoMods.filter((m) => m.kind === "buff").length -
            a.fifoMods.filter((m) => m.kind === "buff").length
        )
        .slice(0, Math.min(enemies.length, count));
    }
    if (kind === "enemies_n_highest_atk") return sortByStat(enemies, "atk", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_atk") return sortByStat(enemies, "atk", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_def") return sortByStat(enemies, "def", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_def") return sortByStat(enemies, "def", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_hp") return sortByStat(enemies, "hp", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_hp") return sortByStat(enemies, "hp", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_highest_max_hp") return sortByStat(enemies, "max_hp", "desc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_lowest_max_hp") return sortByStat(enemies, "max_hp", "asc").slice(0, Math.min(enemies.length, count));
    if (kind === "enemies_n_front_priority") {
      const front = enemies.filter((e) => e.spec.row === "front").sort(() => ctx.rng.next() - 0.5);
      const back = enemies.filter((e) => e.spec.row === "back").sort(() => ctx.rng.next() - 0.5);
      return [...front, ...back].slice(0, Math.min(enemies.length, count));
    }
    if (kind === "enemies_n_back_priority") {
      const back = enemies.filter((e) => e.spec.row === "back").sort(() => ctx.rng.next() - 0.5);
      const front = enemies.filter((e) => e.spec.row === "front").sort(() => ctx.rng.next() - 0.5);
      const ordered = [...back, ...front];
      return ordered.slice(0, Math.min(enemies.length, count));
    }

    // enemies_n: weighted sampling without replacement (front higher), forcing taunt/focus target if present
    const remaining = [...enemies];
    const picked: UnitState[] = [];
    if (forcedEnemies.length > 0 && count > 0) {
      const f0 = forcedEnemies[0];
      const fIdx = remaining.findIndex((e) => e.spec.unitId === f0.spec.unitId);
      if (fIdx >= 0) picked.push(remaining.splice(fIdx, 1)[0]);
    }
    while (picked.length < Math.min(enemies.length, count) && remaining.length > 0) {
      const weights = remaining.map((e) => (e.spec.row === "front" ? 1.8 : 1.0));
      const idx = ctx.rng.weightedIndex(weights);
      picked.push(remaining.splice(idx, 1)[0]);
    }
    return picked;
  };
}
