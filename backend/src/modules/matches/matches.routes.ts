import { Router, Request, Response } from 'express';
import { Op } from 'sequelize';
import { z } from 'zod';
import {
  Match,
  MatchGame,
  Innings,
  Team,
  Player,
  Ball,
  Commentary,
} from '../../models';
import { formatOvers, calculateRunRate, calculateRequiredRunRate, calculateWinProbability } from '../../engine/scoreEngine';
import { authenticate, requireRole } from '../../middleware/auth';
import { simulateSingleBall } from '../../simulator/service';
import { DeliveryOutcomeKey } from '../../engine/cricketEngine';
import { getRedis } from '../../config/redis';
import { Over } from '../../models';
import { runtimeMetrics } from '../../utils/metrics';
import { publishMatchEvent } from '../../events/bus';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const matches = await Match.findAll({
    include: [
      { model: Team, as: 'teamA' },
      { model: Team, as: 'teamB' },
    ],
  });

  const enriched = await Promise.all(
    matches.map(async (m) => {
      const innings = m.current_game_id
        ? await Innings.findAll({
            where: { game_id: m.current_game_id },
            include: [{ model: Team, as: 'battingTeam' }],
            order: [['innings_number', 'ASC']],
          })
        : [];
      return {
        ...m.toJSON(),
        innings: innings.map((inn) => ({
          ...inn.toJSON(),
          overs: formatOvers(inn.legal_balls),
          runRate: calculateRunRate(inn.runs, inn.legal_balls),
        })),
      };
    }),
  );

  res.json({ matches: enriched });
});

router.get('/:id', async (req: Request, res: Response) => {
  const match = await Match.findByPk(String(req.params.id), {
    include: [
      { model: Team, as: 'teamA' },
      { model: Team, as: 'teamB' },
    ],
  });
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const game = match.current_game_id
    ? await MatchGame.findByPk(match.current_game_id)
    : null;

  const inningsList = game
    ? await Innings.findAll({
        where: { game_id: game.id },
        include: [
          { model: Team, as: 'battingTeam' },
          { model: Team, as: 'bowlingTeam' },
        ],
        order: [['innings_number', 'ASC']],
      })
    : [];

  const liveInnings = inningsList.find((i) => i.status === 'LIVE') || inningsList[inningsList.length - 1];
  let striker = null;
  let nonStriker = null;
  let bowler = null;
  if (liveInnings) {
    [striker, nonStriker, bowler] = await Promise.all([
      liveInnings.striker_id ? Player.findByPk(liveInnings.striker_id) : null,
      liveInnings.non_striker_id ? Player.findByPk(liveInnings.non_striker_id) : null,
      liveInnings.current_bowler_id ? Player.findByPk(liveInnings.current_bowler_id) : null,
    ]);
  }

  res.json({
    match: match.toJSON(),
    game: game?.toJSON() || null,
    innings: inningsList.map((inn) => ({
      ...inn.toJSON(),
      overs: formatOvers(inn.legal_balls),
      runRate: calculateRunRate(inn.runs, inn.legal_balls),
      requiredRunRate: calculateRequiredRunRate(inn.target_runs, inn.runs, inn.legal_balls),
      winProbability: calculateWinProbability({
        inningsNumber: inn.innings_number,
        runs: inn.runs,
        wickets: inn.wickets,
        legalBalls: inn.legal_balls,
        targetRuns: inn.target_runs,
      }),
    })),
    activePlayers: {
      striker,
      nonStriker,
      bowler,
    },
  });
});

router.get('/:id/balls', async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const since = Math.max(0, parseInt(String(req.query.since || '0'), 10) || 0);

  const balls = await Ball.findAll({
    where: {
      match_id: matchId,
      seq: { [Op.gt]: since },
    },
    include: [
      { model: Player, as: 'batter', attributes: ['id', 'name'] },
      { model: Player, as: 'bowler', attributes: ['id', 'name'] },
      { model: Innings, as: 'innings', attributes: ['innings_number'] },
    ],
    order: [['seq', 'ASC']],
    limit: 500,
  });

  res.json({
    matchId,
    since,
    balls: balls.map((b) => {
      const json = b as unknown as {
        batter?: { name: string };
        bowler?: { name: string };
        innings?: { innings_number: number };
      };
      return {
        type: 'ball',
        matchId: b.match_id,
        gameId: b.game_id,
        seq: b.seq,
        innings: json.innings?.innings_number ?? 1,
        over: b.over,
        delivery: b.delivery_no,
        runs: b.runs,
        extras: b.extras,
        extraType: b.extra_type,
        isLegal: b.is_legal,
        isWicket: b.is_wicket,
        wicketType: b.wicket_type,
        isFreeHit: b.is_free_hit,
        batsman: json.batter?.name || 'Batter',
        bowler: json.bowler?.name || 'Bowler',
        score: {
          runs: b.score_runs,
          wickets: b.score_wickets,
          overs: b.score_overs,
          runRate: b.score_run_rate,
        },
      };
    }),
  });
});

router.get('/:id/commentary', async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '30'), 10) || 30));
  const lang = String(req.query.lang || 'en').toLowerCase();

  const items = await Commentary.findAll({
    where: { match_id: matchId },
    order: [['seq', 'DESC']],
    limit,
  });

  const translateLine = (text: string, targetLang: string): string => {
    if (targetLang === 'hi') {
      return text
        .replace(/SIX!/g, 'छक्का!')
        .replace(/FOUR!/g, 'चौका!')
        .replace(/WICKET!/g, 'विकेट!')
        .replace(/Dot ball/g, 'डॉट बॉल')
        .replace(/Wide ball/g, 'वाइड बॉल')
        .replace(/No ball/g, 'नो बॉल')
        .replace(/Score/g, 'स्कोर');
    }
    if (targetLang === 'te') {
      return text
        .replace(/SIX!/g, 'సిక్సర్!')
        .replace(/FOUR!/g, 'ఫోర్!')
        .replace(/WICKET!/g, 'వికెట్!')
        .replace(/Dot ball/g, 'డాట్ బాల్')
        .replace(/Wide ball/g, 'వైడ్ బాల్')
        .replace(/No ball/g, 'నో బాల్')
        .replace(/Score/g, 'స్కోర్');
    }
    return text;
  };

  res.json({
    matchId,
    lang,
    commentary: items.map((c) => ({
      ...c.toJSON(),
      text: translateLine(c.text, lang),
    })),
  });
});

router.get('/:id/charts', async (req: Request, res: Response) => {
  const match = await Match.findByPk(String(req.params.id));
  if (!match || !match.current_game_id) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const inningsList = await Innings.findAll({
    where: { game_id: match.current_game_id },
    include: [{ model: Team, as: 'battingTeam' }],
    order: [['innings_number', 'ASC']],
  });

  const series = await Promise.all(
    inningsList.map(async (inn) => {
      const overs = await Over.findAll({
        where: { innings_id: inn.id },
        order: [['over_number', 'ASC']],
      });
      let cumulative = 0;
      const points = overs.map((ov) => {
        cumulative += ov.runs;
        return {
          over: ov.over_number,
          runs: ov.runs,
          wickets: ov.wickets,
          cumulativeRuns: cumulative,
        };
      });
      return {
        inningsNumber: inn.innings_number,
        team: (inn as unknown as { battingTeam?: Team }).battingTeam?.short_name || `Inn ${inn.innings_number}`,
        points,
      };
    }),
  );

  res.json({ matchId: match.id, series });
});

const memoryReactions = new Map<string, Record<string, number>>();

async function getReactionCounts(matchId: string): Promise<Record<string, number>> {
  const defaults: Record<string, number> = { '🏏': 0, '🔥': 0, '👏': 0, '😱': 0, '💯': 0 };
  if (!(process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true')) {
    try {
      const redis = getRedis();
      const raw = await redis.hgetall(`match:${matchId}:reactions`);
      for (const k of Object.keys(defaults)) {
        if (raw[k]) defaults[k] = parseInt(raw[k], 10) || 0;
      }
      return defaults;
    } catch {
      // fallback to memory
    }
  }
  return { ...defaults, ...(memoryReactions.get(matchId) || {}) };
}

router.get('/:id/reactions', async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const counts = await getReactionCounts(matchId);
  res.json({ matchId, counts });
});

router.post('/:id/reactions', async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const emoji = String(req.body?.emoji || '').slice(0, 8);
  if (!['🏏', '🔥', '👏', '😱', '💯'].includes(emoji)) {
    res.status(400).json({ error: 'Unsupported reaction emoji' });
    return;
  }

  let updated = false;
  if (!(process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true')) {
    try {
      const redis = getRedis();
      await redis.hincrby(`match:${matchId}:reactions`, emoji, 1);
      updated = true;
    } catch {
      // fallback
    }
  }
  if (!updated) {
    const cur = memoryReactions.get(matchId) || {};
    cur[emoji] = (cur[emoji] || 0) + 1;
    memoryReactions.set(matchId, cur);
  }

  const counts = await getReactionCounts(matchId);
  await publishMatchEvent(matchId, 'events', {
    type: 'reaction',
    emoji,
    counts,
    ts: Date.now(),
  });
  res.status(201).json({ ok: true, emoji, counts });
});

router.get(
  '/:id/admin/metrics',
  authenticate,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    res.json({
      matchId: String(req.params.id),
      connectedClients: runtimeMetrics.connectedWsClients,
      wsBroadcastLatencyMs: runtimeMetrics.lastBallBroadcastLatencyMs,
      aiAvgResponseMs: runtimeMetrics.getAvgAiResponseMs(),
      blockedChatCount: runtimeMetrics.blockedChatCount,
      failedJobsCount: runtimeMetrics.failedJobsCount,
    });
  },
);

router.get('/:id/summary', async (req: Request, res: Response) => {
  const match = await Match.findByPk(String(req.params.id));
  if (!match || !match.current_game_id) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const inningsList = await Innings.findAll({
    where: { game_id: match.current_game_id },
    include: [{ model: Team, as: 'battingTeam' }],
    order: [['innings_number', 'ASC']],
  });

  const summaries = inningsList.map((inn) => ({
    inningsNumber: inn.innings_number,
    status: inn.status,
    score: `${inn.runs}/${inn.wickets}`,
    overs: formatOvers(inn.legal_balls),
    aiSummary: inn.ai_summary ? JSON.parse(inn.ai_summary) : null,
  }));

  res.json({ matchId: match.id, gameId: match.current_game_id, summaries });
});

const simulateBodySchema = z
  .object({
    outcome: z
      .enum(['DOT', 'ONE', 'TWO', 'THREE', 'FOUR', 'SIX', 'WICKET', 'WIDE', 'NO_BALL'])
      .optional(),
  })
  .optional();

router.post(
  '/:id/simulate',
  authenticate,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    const parsed = simulateBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid simulation outcome' });
      return;
    }

    try {
      const result = await simulateSingleBall(
        String(req.params.id),
        parsed.data?.outcome as DeliveryOutcomeKey | undefined,
      );
      res.status(201).json({
        ballId: result.ballId,
        event: result.event,
        commentary: result.fallbackCommentary,
      });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  },
);

router.post(
  '/:id/simulator/control',
  authenticate,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    const { paused, intervalMs } = req.body as { paused?: boolean; intervalMs?: number };
    const control = {
      paused: Boolean(paused),
      intervalMs: typeof intervalMs === 'number' && intervalMs >= 500 ? intervalMs : 2000,
    };
    try {
      const redis = getRedis();
      await redis.set(`simulator:control:${req.params.id}`, JSON.stringify(control));
    } catch {
      // Redis optional in unit test
    }
    res.json({ matchId: req.params.id, control });
  },
);

router.get(
  '/:id/simulator/status',
  authenticate,
  requireRole('admin'),
  async (req: Request, res: Response) => {
    let control = { paused: false, intervalMs: 2000 };
    try {
      const redis = getRedis();
      const raw = await redis.get(`simulator:control:${req.params.id}`);
      if (raw) control = JSON.parse(raw);
    } catch {
      // ignore
    }
    res.json({ matchId: req.params.id, control });
  },
);

export default router;
