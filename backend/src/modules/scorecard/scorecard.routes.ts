import { Router, Request, Response } from 'express';
import {
  Match,
  Innings,
  Team,
  Player,
  BattingStat,
  BowlingStat,
  Ball,
} from '../../models';
import { formatOvers, calculateRunRate } from '../../engine/scoreEngine';

const router = Router();

router.get('/:id/scorecard', async (req: Request, res: Response) => {
  const match = await Match.findByPk(String(req.params.id));
  if (!match || !match.current_game_id) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const inningsList = await Innings.findAll({
    where: { game_id: match.current_game_id },
    include: [
      { model: Team, as: 'battingTeam' },
      { model: Team, as: 'bowlingTeam' },
    ],
    order: [['innings_number', 'ASC']],
  });

  const scorecard = await Promise.all(
    inningsList.map(async (inn) => {
      const [battingStats, bowlingStats, fallOfWickets] = await Promise.all([
        BattingStat.findAll({
          where: { innings_id: inn.id },
          include: [{ model: Player, as: 'player' }],
          order: [['id', 'ASC']],
        }),
        BowlingStat.findAll({
          where: { innings_id: inn.id },
          include: [{ model: Player, as: 'player' }],
          order: [['id', 'ASC']],
        }),
        Ball.findAll({
          where: { innings_id: inn.id, is_wicket: true },
          include: [{ model: Player, as: 'batter', attributes: ['id', 'name'] }],
          order: [['seq', 'ASC']],
        }),
      ]);

      return {
        inningsId: inn.id,
        inningsNumber: inn.innings_number,
        status: inn.status,
        battingTeam: (inn as unknown as { battingTeam: Team }).battingTeam,
        bowlingTeam: (inn as unknown as { bowlingTeam: Team }).bowlingTeam,
        totalRuns: inn.runs,
        wickets: inn.wickets,
        overs: formatOvers(inn.legal_balls),
        extras: inn.extras,
        runRate: calculateRunRate(inn.runs, inn.legal_balls),
        targetRuns: inn.target_runs,
        batting: battingStats.map((b) => {
          const player = (b as unknown as { player: Player }).player;
          return {
            playerId: b.player_id,
            name: player?.name || 'Batter',
            runs: b.runs,
            balls: b.balls,
            fours: b.fours,
            sixes: b.sixes,
            strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(2)) : 0,
            isOut: b.is_out,
            dismissalText: b.dismissal_text || 'not out',
          };
        }),
        bowling: bowlingStats.map((bw) => {
          const player = (bw as unknown as { player: Player }).player;
          return {
            playerId: bw.player_id,
            name: player?.name || 'Bowler',
            overs: formatOvers(bw.legal_balls),
            runs: bw.runs,
            wickets: bw.wickets,
            wides: bw.wides,
            noBalls: bw.no_balls,
            economy: bw.legal_balls > 0 ? calculateRunRate(bw.runs, bw.legal_balls) : 0,
          };
        }),
        fallOfWickets: fallOfWickets.map((w) => {
          const batter = (w as unknown as { batter?: { name: string } }).batter;
          return {
            wicketNumber: w.score_wickets,
            score: `${w.score_runs}/${w.score_wickets}`,
            overs: w.score_overs,
            batter: batter?.name || 'Batter',
          };
        }),
      };
    }),
  );

  res.json({ matchId: match.id, gameId: match.current_game_id, innings: scorecard });
});

export default router;
