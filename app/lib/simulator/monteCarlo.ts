import { runNvsNBattle } from "./battleEngine";
import type {
  CompiledTeamSpec,
  MonteCarloSummary,
  PveBattleConfig,
  SimTuningConfig,
} from "./simTypes";

interface AccumHero {
  unitId: string;
  side: "ally" | "enemy";
  name: string;
  imagePath: string | null;
  damageSum: number;
  healSum: number;
  survivedCount: number;
  killsSum: number;
}

export async function runMonteCarloBatch(params: {
  allyTeam: CompiledTeamSpec;
  enemyTeam: CompiledTeamSpec;
  pve?: PveBattleConfig;
  runs: number;
  baseSeed?: number;
  tuning?: Partial<SimTuningConfig>;
  chunkSize?: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}): Promise<MonteCarloSummary> {
  const {
    allyTeam,
    enemyTeam,
    pve,
    runs,
    baseSeed = 1000,
    tuning,
    chunkSize = 25,
    onProgress,
    signal,
  } = params;

  let allyWins = 0;
  let enemyWins = 0;
  let draws = 0;
  let timeouts = 0;
  let firstTurnCount = 0;
  let firstTurnWins = 0;
  let secondTurnCount = 0;
  let secondTurnWins = 0;
  let totalTurnsSum = 0;
  let totalDurationSum = 0;
  let winSampleSeed: number | null = null;
  let lossSampleSeed: number | null = null;

  // PvE batch accumulators
  let pveRunCount = 0;
  let pveScoreSum = 0;
  let pveMaxScore = -Infinity;
  let pveMinScore = Infinity;
  let pveMaxScoreSeed: number | null = null;
  let pveMinScoreSeed: number | null = null;
  let pveKillsSum = 0;
  let pveRoundSum = 0;
  let pveAllClearCount = 0;

  const heroMap = new Map<string, AccumHero>();
  for (const u of [...allyTeam.units, ...(pve ? [] : enemyTeam.units)]) {
    heroMap.set(u.unitId, {
      unitId: u.unitId,
      side: u.side,
      name: u.name,
      imagePath: u.imagePath,
      damageSum: 0,
      healSum: 0,
      survivedCount: 0,
      killsSum: 0,
    });
  }

  for (let i = 0; i < runs; i++) {
    if (signal?.aborted) break;
    const seed = baseSeed + i;
    const res = runNvsNBattle({
      allyTeam,
      enemyTeam,
      pve,
      seed,
      tuning,
      captureSnapshots: false,
    });

    if (res.winner === "ally") {
      allyWins++;
      if (winSampleSeed === null) winSampleSeed = seed;
    } else if (res.winner === "enemy") {
      enemyWins++;
      if (lossSampleSeed === null) lossSampleSeed = seed;
    } else {
      draws++;
    }

    if (res.reason === "timeout") timeouts++;

    if (res.firstSkillSide === "ally") {
      firstTurnCount++;
      if (res.winner === "ally") firstTurnWins++;
    } else {
      secondTurnCount++;
      if (res.winner === "ally") secondTurnWins++;
    }

    totalTurnsSum += res.totalTurns;
    totalDurationSum += res.elapsedSec;

    let runAllyKills = 0;
    for (const us of res.unitStats) {
      if (us.side === "ally") runAllyKills += us.kills;
      const h = heroMap.get(us.unitId);
      if (!h) continue;
      h.damageSum += us.damageDealt;
      h.healSum += us.healingDone;
      if (us.alive) h.survivedCount += 1;
      h.killsSum += us.kills;
    }

    if (res.pveResult) {
      const score = Math.round(res.pveResult.totalDamage);
      pveRunCount++;
      pveScoreSum += score;
      if (score > pveMaxScore) {
        pveMaxScore = score;
        pveMaxScoreSeed = seed;
      }
      if (score < pveMinScore) {
        pveMinScore = score;
        pveMinScoreSeed = seed;
      }
      pveKillsSum += runAllyKills;
      pveRoundSum += res.pveResult.roundReached;
      if (res.pveResult.allCleared) pveAllClearCount++;
    }

    if ((i + 1) % chunkSize === 0 || i + 1 === runs) {
      onProgress?.(i + 1, runs);
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  const completed = Math.max(1, allyWins + enemyWins + draws);
  return {
    runs: allyWins + enemyWins + draws,
    allyWins,
    enemyWins,
    draws,
    timeouts,
    allyWinRate: Math.round((allyWins / completed) * 1000) / 10,
    firstTurnCount,
    firstTurnWinRate:
      firstTurnCount > 0 ? Math.round((firstTurnWins / firstTurnCount) * 1000) / 10 : 0,
    secondTurnWinRate:
      secondTurnCount > 0 ? Math.round((secondTurnWins / secondTurnCount) * 1000) / 10 : 0,
    avgTurns: Math.round((totalTurnsSum / completed) * 10) / 10,
    avgDurationSec: Math.round((totalDurationSum / completed) * 10) / 10,
    winSampleSeed,
    lossSampleSeed,
    heroMetrics: Array.from(heroMap.values()).map((h) => ({
      unitId: h.unitId,
      side: h.side,
      name: h.name,
      imagePath: h.imagePath,
      avgDamage: Math.round(h.damageSum / completed),
      avgHealing: Math.round(h.healSum / completed),
      survivalRate: Math.round((h.survivedCount / completed) * 1000) / 10,
      avgKills: Math.round((h.killsSum / completed) * 100) / 100,
    })),
    ...(pveRunCount > 0
      ? {
          pveSummary: {
            avgScore: Math.round(pveScoreSum / pveRunCount),
            maxScore: pveMaxScore,
            minScore: pveMinScore,
            maxScoreSeed: pveMaxScoreSeed,
            minScoreSeed: pveMinScoreSeed,
            avgKills: Math.round((pveKillsSum / pveRunCount) * 100) / 100,
            avgRoundReached: Math.round((pveRoundSum / pveRunCount) * 100) / 100,
            allClearRate: Math.round((pveAllClearCount / pveRunCount) * 1000) / 10,
          },
        }
      : {}),
  };
}
