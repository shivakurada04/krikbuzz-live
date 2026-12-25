import { Worker } from 'bullmq';
import { env } from '../config/env';
import { Commentary, Innings, BattingStat, BowlingStat, Player, Team } from '../models';
import { callLLMText } from '../modules/ai/aiClient';
import { publishMatchEvent } from '../events/bus';
import { formatOvers } from '../engine/scoreEngine';
import { logger } from '../utils/logger';

const COMMENTARY_SYSTEM_PROMPT = `You are a professional cricket commentator.

Generate exactly one short line of commentary
using only the supplied ball data.

Do not invent shot direction, player emotions,
fielding positions, records, weather, crowd
reactions or statistics.

Return only the commentary text.`;

export function startWorkers() {
  const connection = { host: env.redisHost, port: env.redisPort };

  const commentaryWorker = new Worker(
    'commentary-generation',
    async (job) => {
      const data = job.data as {
        ballId: number;
        matchId: string;
        seq: number;
        batsman: string;
        bowler: string;
        runs: number;
        extras: number;
        extraType: string;
        isWicket: boolean;
        wicketType: string;
        score: string;
      };

      const aiText = await callLLMText(
        COMMENTARY_SYSTEM_PROMPT,
        JSON.stringify({
          batsman: data.batsman,
          bowler: data.bowler,
          runs: data.runs,
          extras: data.extras,
          extraType: data.extraType,
          isWicket: data.isWicket,
          score: data.score,
        }),
      );

      if (!aiText) return;

      await Commentary.update(
        { text: aiText, generation_status: 'AI' },
        { where: { ball_id: data.ballId } },
      );

      await publishMatchEvent(data.matchId, 'events', {
        type: 'commentary',
        ballSeq: data.seq,
        text: aiText,
        generationStatus: 'AI',
      });
    },
    { connection, concurrency: 5 },
  );

  const summaryWorker = new Worker(
    'innings-summary',
    async (job) => {
      const { inningsId } = job.data as { inningsId: number; matchId: string };
      const innings = await Innings.findByPk(inningsId, {
        include: [{ model: Team, as: 'battingTeam' }],
      });
      if (!innings || innings.ai_summary) return;

      const [topBat, topBowl] = await Promise.all([
        BattingStat.findOne({
          where: { innings_id: inningsId },
          include: [{ model: Player, as: 'player' }],
          order: [['runs', 'DESC']],
        }),
        BowlingStat.findOne({
          where: { innings_id: inningsId },
          include: [{ model: Player, as: 'player' }],
          order: [['wickets', 'DESC'], ['runs', 'ASC']],
        }),
      ]);

      const teamName = (innings as unknown as { battingTeam?: Team }).battingTeam?.name || 'Team';
      const topBatName = (topBat as unknown as { player?: Player })?.player?.name || 'Top batter';
      const topBowlName = (topBowl as unknown as { player?: Player })?.player?.name || 'Top bowler';

      const highlights = [
        `${topBatName} finished as the top scorer with ${topBat?.runs ?? 0} runs.`,
        `${topBowlName} took ${topBowl?.wickets ?? 0} wicket(s).`,
        `${teamName} finished with ${innings.runs}/${innings.wickets} in ${formatOvers(innings.legal_balls)} overs.`,
      ];

      await innings.update({ ai_summary: JSON.stringify(highlights) });
    },
    { connection, concurrency: 2 },
  );

  commentaryWorker.on('failed', (job, err) => {
    logger.warn('Commentary job failed (fallback retained)', { jobId: job?.id, error: err.message });
  });

  summaryWorker.on('failed', (job, err) => {
    logger.warn('Summary job failed', { jobId: job?.id, error: err.message });
  });

  return { commentaryWorker, summaryWorker };
}
