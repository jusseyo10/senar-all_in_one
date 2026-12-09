// 전투 엔진 (D 2단계에서 battleEngine.ts 에서 옮김): 펫·진형·오라 (전투 시작)
// 함수는 전부 ctx(전투 상황 상자)에 등록되고, 서로 ctx.<이름> 으로 부른다. 내용은 옮기기 전과 같음.
import { CompiledTeamSpec } from "../simTypes";
import { FORMATION_TABLE } from "../types";
import type { BattleContext } from "./context";

export function installPets(ctx: BattleContext): void {
  // 0-A. Permanent passives / pet cheers / team auras (1 -> 5)
  ctx.applyTeamPetAndAuras = (team: CompiledTeamSpec) => {
    const teamUnits = ctx.units.filter((u) => u.spec.side === team.side);
    const foeUnits = ctx.units.filter((u) => u.spec.side !== team.side);
    const fLabel = team.formationLabel.split(" (")[0] || "진형";
    const fBonus = FORMATION_TABLE[team.formation];
    // PvE 적군은 진형 버프를 받지 않음 (배지도 안 붙임). 열·진형 번호는 그대로 씀
    for (const u of team.ignoreFormationBonus ? [] : teamUnits) {
      ctx.addPermMod(u, {
        key: `formation_${team.formation}_${u.spec.row}`,
        groupKey: `formation_${u.spec.row}`,
        label:
          u.spec.row === "front"
            ? `진형 버프 (전열 · 방어 +${fBonus.frontDefPct}%)`
            : `진형 버프 (후열 · 공 +${fBonus.backAtkPct}%)`,
        kind: "buff",
        stat: "formation_display",
        value: 1,
      });
    }
    for (const pm of team.petCheerMods) {
      if (pm.turns > 0 && pm.turns < 99) continue; // 턴제 펫 버프는 0-B에서 영웅보다 먼저 적재
      for (const u of teamUnits) {
        ctx.addPermMod(u, {
          key: `pet_${team.petName}_${pm.key}`,
          groupKey: `pet_${pm.stat}`,
          label: `${team.petName} 응원`,
          kind: "buff",
          stat: pm.stat,
          value: pm.value,
        });
      }
    }
    for (const pm of team.petEnemyMods) {
      if (pm.turns > 0 && pm.turns < 99) continue;
      for (const e of foeUnits) {
        ctx.addPermMod(e, {
          key: `pet_${team.petName}_${pm.key}`,
          groupKey: `pet_enemy_${pm.stat}`,
          label: `${team.petName} 약화`,
          kind: "debuff",
          stat: pm.stat,
          value: pm.value,
        });
      }
    }
  };

  // 전투 시작 시 펫의 턴제 버프/디버프는 영웅들의 시작 패시브보다 먼저 턴제 칸에 적용
  ctx.applyPetTurnBasedStartMods = (team: CompiledTeamSpec) => {
    const teamUnits = ctx.units.filter((u) => u.spec.side === team.side);
    const foeUnits = ctx.units.filter((u) => u.spec.side !== team.side);
    for (const pm of team.petCheerMods) {
      if (!(pm.turns > 0 && pm.turns < 99)) continue;
      for (const u of teamUnits) {
        ctx.addFifoMod(u, `pet_${team.side}`, pm);
      }
    }
    for (const pm of team.petEnemyMods) {
      if (!(pm.turns > 0 && pm.turns < 99)) continue;
      for (const e of foeUnits) {
        ctx.addFifoMod(e, `pet_${team.side}`, pm);
      }
    }
  };
}
