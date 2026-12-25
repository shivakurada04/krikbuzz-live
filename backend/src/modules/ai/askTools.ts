import {
  Match,
  Innings,
  Team,
  Player,
  BattingStat,
  BowlingStat,
  Ball,
  Over,
} from '../../models';
import { formatOvers, calculateRunRate, calculateRequiredRunRate } from '../../engine/scoreEngine';

async function getLiveOrLatestInnings(matchId: string) {
  const match = await Match.findByPk(matchId);
  if (!match || !match.current_game_id) return null;

  const inningsList = await Innings.findAll({
    where: { game_id: match.current_game_id },
    include: [
      { model: Team, as: 'battingTeam' },
      { model: Team, as: 'bowlingTeam' },
    ],
    order: [['innings_number', 'ASC']],
  });

  const active =
    inningsList.find((i) => i.status === 'LIVE') || inningsList[inningsList.length - 1] || null;
  return { match, innings: active, allInnings: inningsList };
}

export async function getCurrentScore(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };
  const { match, innings } = ctx;
  const battingTeam = (innings as unknown as { battingTeam?: Team }).battingTeam;

  return {
    seq: match.last_seq,
    found: true,
    team: battingTeam?.name || 'Batting Team',
    runs: innings.runs,
    wickets: innings.wickets,
    overs: formatOvers(innings.legal_balls),
    runRate: calculateRunRate(innings.runs, innings.legal_balls),
    inningsNumber: innings.innings_number,
    targetRuns: innings.target_runs,
  };
}

export async function getTopScorer(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };

  const stats = await BattingStat.findAll({
    where: { innings_id: ctx.innings.id },
    include: [{ model: Player, as: 'player' }],
    order: [
      ['runs', 'DESC'],
      ['balls', 'ASC'],
    ],
    limit: 1,
  });

  if (stats.length === 0) return { seq: ctx.match.last_seq, found: false };
  const top = stats[0];
  const player = (top as unknown as { player?: Player }).player;
  return {
    seq: ctx.match.last_seq,
    found: true,
    player: player?.name || 'Batter',
    runs: top.runs,
    balls: top.balls,
    fours: top.fours,
    sixes: top.sixes,
  };
}

export async function getBestBowler(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };

  const stats = await BowlingStat.findAll({
    where: { innings_id: ctx.innings.id },
    include: [{ model: Player, as: 'player' }],
    order: [
      ['wickets', 'DESC'],
      ['runs', 'ASC'],
    ],
    limit: 1,
  });

  if (stats.length === 0) return { seq: ctx.match.last_seq, found: false };
  const best = stats[0];
  const player = (best as unknown as { player?: Player }).player;
  return {
    seq: ctx.match.last_seq,
    found: true,
    player: player?.name || 'Bowler',
    wickets: best.wickets,
    runs: best.runs,
    overs: formatOvers(best.legal_balls),
  };
}

export async function getRequiredRunRate(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };
  const { match, innings } = ctx;
  const rrr = calculateRequiredRunRate(innings.target_runs, innings.runs, innings.legal_balls);
  return {
    seq: match.last_seq,
    found: innings.target_runs !== null,
    targetRuns: innings.target_runs,
    runsNeeded: innings.target_runs ? Math.max(0, innings.target_runs - innings.runs) : null,
    ballsRemaining: 120 - innings.legal_balls,
    requiredRunRate: rrr,
  };
}

export async function getRecentBalls(matchId: string, limit = 6) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, balls: [] };

  const balls = await Ball.findAll({
    where: { innings_id: ctx.innings.id },
    include: [
      { model: Player, as: 'batter', attributes: ['name'] },
      { model: Player, as: 'bowler', attributes: ['name'] },
    ],
    order: [['seq', 'DESC']],
    limit,
  });

  return {
    seq: ctx.match.last_seq,
    balls: balls.reverse().map((b) => {
      const j = b as unknown as { batter?: { name: string }; bowler?: { name: string } };
      return {
        seq: b.seq,
        over: `${b.over - 1}.${b.delivery_no}`,
        batter: j.batter?.name,
        bowler: j.bowler?.name,
        runs: b.runs,
        extras: b.extras,
        extraType: b.extra_type,
        isWicket: b.is_wicket,
      };
    }),
  };
}

export async function getPartnership(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };
  const { match, innings } = ctx;
  const [striker, nonStriker] = await Promise.all([
    innings.striker_id ? BattingStat.findOne({ where: { innings_id: innings.id, player_id: innings.striker_id }, include: [{ model: Player, as: 'player' }] }) : null,
    innings.non_striker_id ? BattingStat.findOne({ where: { innings_id: innings.id, player_id: innings.non_striker_id }, include: [{ model: Player, as: 'player' }] }) : null,
  ]);

  return {
    seq: match.last_seq,
    found: Boolean(striker && nonStriker),
    striker: striker ? { name: (striker as unknown as { player?: Player }).player?.name, runs: striker.runs, balls: striker.balls } : null,
    nonStriker: nonStriker ? { name: (nonStriker as unknown as { player?: Player }).player?.name, runs: nonStriker.runs, balls: nonStriker.balls } : null,
  };
}

export async function getOverStatistics(matchId: string, overNumber?: number) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };
  const { match, innings } = ctx;
  const targetOver = overNumber ?? Math.max(1, Math.floor(innings.legal_balls / 6));
  const over = await Over.findOne({ where: { innings_id: innings.id, over_number: targetOver } });
  if (!over) return { seq: match.last_seq, found: false };
  return {
    seq: match.last_seq,
    found: true,
    overNumber: over.over_number,
    runs: over.runs,
    wickets: over.wickets,
    legalBalls: over.legal_balls,
    status: over.status,
  };
}

export async function getMatchSummary(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx) return { seq: 0, found: false };
  return {
    seq: ctx.match.last_seq,
    found: true,
    title: ctx.match.title,
    toss: ctx.match.toss_text,
    innings: ctx.allInnings.map((i) => ({
      inningsNumber: i.innings_number,
      team: (i as unknown as { battingTeam?: Team }).battingTeam?.name,
      runs: i.runs,
      wickets: i.wickets,
      overs: formatOvers(i.legal_balls),
      status: i.status,
    })),
  };
}

export async function getPlayerStatistics(matchId: string, queryName: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };
  const players = await Player.findAll();
  const target = players.find((p) => p.name.toLowerCase().includes(queryName.toLowerCase()));
  if (!target) return { seq: ctx.match.last_seq, found: false };

  const [bat, bowl] = await Promise.all([
    BattingStat.findOne({ where: { innings_id: ctx.innings.id, player_id: target.id } }),
    BowlingStat.findOne({ where: { innings_id: ctx.innings.id, player_id: target.id } }),
  ]);

  return {
    seq: ctx.match.last_seq,
    found: Boolean(bat || bowl),
    player: target.name,
    batting: bat ? { runs: bat.runs, balls: bat.balls, fours: bat.fours, sixes: bat.sixes, isOut: bat.is_out } : null,
    bowling: bowl ? { overs: formatOvers(bowl.legal_balls), runs: bowl.runs, wickets: bowl.wickets } : null,
  };
}

export async function getExtrasAndBoundaries(matchId: string) {
  const ctx = await getLiveOrLatestInnings(matchId);
  if (!ctx || !ctx.innings) return { seq: 0, found: false };

  const [wides, noBalls, fours, sixes] = await Promise.all([
    Ball.count({ where: { innings_id: ctx.innings.id, extra_type: 'WIDE' } }),
    Ball.count({ where: { innings_id: ctx.innings.id, extra_type: 'NO_BALL' } }),
    Ball.count({ where: { innings_id: ctx.innings.id, runs: 4 } }),
    Ball.count({ where: { innings_id: ctx.innings.id, runs: 6 } }),
  ]);

  return {
    seq: ctx.match.last_seq,
    found: true,
    inningsNumber: ctx.innings.innings_number,
    totalExtras: ctx.innings.extras,
    wides,
    noBalls,
    fours,
    sixes,
  };
}
