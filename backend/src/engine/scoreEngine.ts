export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const ballsInCurrentOver = legalBalls % 6;
  return `${completedOvers}.${ballsInCurrentOver}`;
}

export function calculateRunRate(totalRuns: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((totalRuns * 6) / legalBalls).toFixed(2));
}

export function calculateRequiredRunRate(
  targetRuns: number | null,
  currentRuns: number,
  legalBalls: number,
  maxOvers = 20,
): number | null {
  if (targetRuns === null) return null;
  const runsRemaining = Math.max(0, targetRuns - currentRuns);
  if (runsRemaining === 0) return 0;
  const ballsRemaining = maxOvers * 6 - legalBalls;
  if (ballsRemaining <= 0) return null;
  return Number(((runsRemaining * 6) / ballsRemaining).toFixed(2));
}

export function calculateWinProbability(params: {
  inningsNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  targetRuns: number | null;
  maxOvers?: number;
}): { battingTeamPct: number; bowlingTeamPct: number; isEstimate: true } {
  const { inningsNumber, runs, wickets, legalBalls, targetRuns, maxOvers = 20 } = params;
  const totalBalls = maxOvers * 6;
  const ballsRemaining = Math.max(0, totalBalls - legalBalls);
  const wicketsInHand = Math.max(0, 10 - wickets);

  if (inningsNumber === 1 || targetRuns === null) {
    const crr = legalBalls > 0 ? (runs * 6) / legalBalls : 8.0;
    const parRate = 8.2;
    const wicketFactor = (wicketsInHand - 5) * 3.5;
    const rateFactor = (crr - parRate) * 4.5;
    const raw = Math.min(85, Math.max(15, Math.round(50 + wicketFactor + rateFactor)));
    return { battingTeamPct: raw, bowlingTeamPct: 100 - raw, isEstimate: true };
  }

  const runsNeeded = targetRuns - runs;
  if (runsNeeded <= 0) return { battingTeamPct: 100, bowlingTeamPct: 0, isEstimate: true };
  if (wickets >= 10 || ballsRemaining === 0) {
    return { battingTeamPct: 0, bowlingTeamPct: 100, isEstimate: true };
  }

  const rrr = (runsNeeded * 6) / ballsRemaining;
  const wicketBonus = wicketsInHand * 4;
  const pressurePenalty = (rrr - 8.5) * 6;
  const raw = Math.min(96, Math.max(4, Math.round(52 + wicketBonus - pressurePenalty)));
  return { battingTeamPct: raw, bowlingTeamPct: 100 - raw, isEstimate: true };
}
