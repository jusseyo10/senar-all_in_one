// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 변신
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { CompiledSkillSpec, UnitState } from "../simTypes";
import type { BattleContext } from "./context";

export function installTransform(ctx: BattleContext): void {

  // ---------------------------------------------------------
  // 스킬 교체 (델론즈 변신·쥬피 저격 자세, 오공도 같은 로직)
  // 버프가 있는 동안 기본 공격·스킬 칸이 바뀌어 유지, 버프가 끝나거나(만료·해제) 사망하면 원래대로.
  // 교체된 스킬은 자기 쿨타임으로 돌며 처음엔 바로 쓸 수 있음(추정), 원래 스킬 쿨타임은 숨어 있어도 계속 흐름.
  // ---------------------------------------------------------
  ctx.hasTransformBuff = (u: UnitState, name: string) =>
    u.permanentMods.some((m) => m.stat === "transform" && m.label === name) ||
    u.fifoMods.some((m) => m.stat === "transform" && m.label === name);
  ctx.setTransform = (u: UnitState, tf: import("../simTypes").SkillTransformSpec | null) => {
    if (!tf && u.transformBuff && u.transformBase) {
      const name = u.transformBuff;
      u.spec.basicSkill = u.transformBase.basic;
      u.spec.activeSkills = [...u.transformBase.actives];
      u.transformBase = undefined;
      u.transformBuff = undefined;
      u.transformed = false;
      u.permanentMods = u.permanentMods.filter((m) => !(m.stat === "transform" && m.label === name));
      u.fifoMods = u.fifoMods.filter((m) => !(m.stat === "transform" && m.label === name) && m.key !== `transform_cc_immunity`);
      ctx.pushLog("passive_proc", `${u.spec.name} ${name} 해제`, "원래 기본 공격·스킬로 돌아옴", u);
      return;
    }
    if (!tf) return;
    if (u.transformBuff && u.transformBuff !== tf.buffName) ctx.setTransform(u, null);
    if (!u.transformBase) u.transformBase = { basic: u.spec.basicSkill, actives: [...u.spec.activeSkills] };
    if (tf.basic) u.spec.basicSkill = tf.basic;
    u.spec.activeSkills = u.transformBase.actives.map((sk) => tf.replace[sk.slot as "skill1" | "skill2"] ?? sk);
    u.transformBuff = tf.buffName;
    u.transformed = true;
    if (tf.ccImmune) {
      ctx.addFifoMod(u, u.spec.unitId, {
        key: "transform_cc_immunity",
        label: `행동 제어 면역 (${tf.buffName})`,
        kind: "buff",
        stat: "cc_immunity",
        value: 1,
        turns: 9999,
        baseChance: 100,
        undispellable: true,
      });
    }
    ctx.pushLog(
      "passive_proc",
      `${u.spec.name} ${tf.buffName}`,
      [tf.basic ? `기본 공격 → ${tf.basic.name}` : "", ...Object.values(tf.replace).map((x) => `스킬 → ${x!.name}`)].filter(Boolean).join(", "),
      u
    );
  };
  /** 시전 때 중첩 소모 (사냥술·마력 정화·인고 N개): 모였으면 모두 소모하고 이번 시전의 추가 피해를 켬 (bonusDamage 가 읽음) */
  ctx.consumeStacksOnCast = (u: UnitState, skill: CompiledSkillSpec) => {
    const scb = skill.stackConsumeBonus;
    if (!scb) return;
    const k = `custom_${scb.effect}`;
    const on = (u.customCounters[k] ?? 0) >= scb.need;
    u.customCounters[`consume_on_${skill.skillId}`] = on ? 1 : 0;
    if (!on) return;
    u.customCounters[k] = 0;
    u.permanentMods = u.permanentMods.filter((m) => m.groupKey !== k);
    ctx.pushLog("passive_proc", `${u.spec.name} [${scb.effect}] ${scb.need}개 소모`, `[${skill.name}] 추가 피해`, u);
  };
  /** 교체를 시작하는 스킬을 쓴 직후 */
  ctx.startTransformOnCast = (u: UnitState, skill: CompiledSkillSpec) => {
    ctx.consumeStacksOnCast(u, skill);
    const tf = u.spec.transforms?.find((t) => t.sourceSkillId === skill.skillId);
    if (!tf || !u.alive) return;
    if (tf.turns === null) {
      ctx.addPermMod(u, { key: `transform_${tf.buffName}`, groupKey: `transform_${tf.buffName}`, label: tf.buffName, kind: "buff", stat: "transform", value: 1 });
    } else {
      u.fifoMods = u.fifoMods.filter((m) => !(m.stat === "transform" && m.label === tf.buffName));
      ctx.addFifoMod(u, u.spec.unitId, { key: `transform_${tf.buffName}`, label: tf.buffName, kind: "buff", stat: "transform", value: 1, turns: tf.turns, baseChance: 100 });
    }
    if (ctx.hasTransformBuff(u, tf.buffName)) ctx.setTransform(u, tf);
  };
  /** 버프가 끝났거나(만료·해제) 죽었으면 원래대로 */
  ctx.syncTransforms = () => {
    for (const u of ctx.units) {
      if (u.transformBuff && (!u.alive || !ctx.hasTransformBuff(u, u.transformBuff))) ctx.setTransform(u, null);
    }
  };
}
