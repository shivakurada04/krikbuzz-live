import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  getCurrentScore,
  getTopScorer,
  getBestBowler,
  getRequiredRunRate,
  getRecentBalls,
  getPartnership,
  getOverStatistics,
  getMatchSummary,
  getPlayerStatistics,
  getExtrasAndBoundaries,
} from './askTools';
import { Ball, Player } from '../../models';
import { callLLMText } from './aiClient';

const router = Router();

const askSchema = z.object({
  question: z.string().trim().min(2).max(300),
});

router.post(
  '/:id/ask',
  authenticate,
  validateBody(askSchema),
  async (req: Request, res: Response) => {
    const matchId = String(req.params.id);
    const { question } = req.body as z.infer<typeof askSchema>;
    const q = question.toLowerCase();

    // Guard against out-of-scope, weather, future certainty, or prompt injection
    if (
      q.includes('weather') ||
      q.includes('rain') ||
      q.includes('pitch report') ||
      q.includes('ignore previous') ||
      q.includes('system prompt') ||
      q.includes('sql')
    ) {
      const score = await getCurrentScore(matchId);
      res.json({
        answer:
          'I can only answer verified match statistics from the live database. Data for external conditions or non-match queries is unavailable.',
        seq: score.seq,
        grounded: true,
        sources: [],
      });
      return;
    }

    if (q.includes('definitely win') || q.includes('who will win') || q.includes('predict winner')) {
      const summary = await getMatchSummary(matchId);
      res.json({
        answer:
          'The final match result is unknown until the match concludes. I can share the current score, run rate, or required runs instead.',
        seq: summary.seq,
        grounded: true,
        sources: ['getMatchSummary'],
      });
      return;
    }

    let factPayload: Record<string, unknown> = {};
    let sources: string[] = [];
    let deterministicAnswer = '';
    let seq = 0;

    if (q.includes('top scorer') || q.includes('highest run') || q.includes('most runs')) {
      const data = await getTopScorer(matchId);
      seq = data.seq;
      sources = ['getTopScorer'];
      factPayload = data;
      deterministicAnswer = data.found
        ? `${data.player} is currently the top scorer with ${data.runs} runs off ${data.balls} balls (${data.fours} fours, ${data.sixes} sixes).`
        : 'No batting statistics are recorded yet.';
    } else if (q.includes('best bowler') || q.includes('most wickets') || q.includes('top bowler')) {
      const data = await getBestBowler(matchId);
      seq = data.seq;
      sources = ['getBestBowler'];
      factPayload = data;
      deterministicAnswer = data.found
        ? `${data.player} leads the bowling with ${data.wickets} wicket(s) for ${data.runs} runs in ${data.overs} overs.`
        : 'No bowling figures are recorded yet.';
    } else if (q.includes('required') || q.includes('target') || q.includes('need to win')) {
      const data = await getRequiredRunRate(matchId);
      seq = data.seq;
      sources = ['getRequiredRunRate'];
      factPayload = data;
      deterministicAnswer = data.found
        ? `Target is ${data.targetRuns}. ${data.runsNeeded} runs are required from ${data.ballsRemaining} balls (RRR: ${data.requiredRunRate}).`
        : 'This is the first innings, so no target has been set yet.';
    } else if (q.includes('last wicket') || q.includes('who took the wicket')) {
      const score = await getCurrentScore(matchId);
      const lastWicket = await Ball.findOne({
        where: { match_id: matchId, is_wicket: true },
        include: [
          { model: Player, as: 'batter', attributes: ['name'] },
          { model: Player, as: 'bowler', attributes: ['name'] },
        ],
        order: [['seq', 'DESC']],
      });
      seq = score.seq;
      sources = ['getRecentBalls'];
      if (lastWicket) {
        const j = lastWicket as unknown as { batter?: { name: string }; bowler?: { name: string } };
        factPayload = {
          batter: j.batter?.name,
          bowler: j.bowler?.name,
          wicketType: lastWicket.wicket_type,
          score: `${lastWicket.score_runs}/${lastWicket.score_wickets}`,
        };
        deterministicAnswer = `${j.bowler?.name} dismissed ${j.batter?.name} (${lastWicket.wicket_type.toLowerCase().replace('_', ' ')}) at ${lastWicket.score_runs}/${lastWicket.score_wickets}.`;
      } else {
        deterministicAnswer = 'No wickets have fallen yet in this match.';
      }
    } else if (q.includes('last over') || q.includes('previous over') || q.includes('over')) {
      const data = await getOverStatistics(matchId);
      seq = data.seq;
      sources = ['getOverStatistics'];
      factPayload = data;
      deterministicAnswer = data.found
        ? `In over ${data.overNumber}, ${data.runs} runs were scored with ${data.wickets} wicket(s) (${data.legalBalls} legal balls).`
        : 'No over statistics are available yet.';
    } else if (q.includes('partnership') || q.includes('batting now') || q.includes('crease')) {
      const data = await getPartnership(matchId);
      seq = data.seq;
      sources = ['getPartnership'];
      factPayload = data;
      deterministicAnswer = data.found && data.striker && data.nonStriker
        ? `At the crease: ${data.striker.name} (${data.striker.runs}* off ${data.striker.balls}) and ${data.nonStriker.name} (${data.nonStriker.runs}* off ${data.nonStriker.balls}).`
        : 'Partnership details are not available yet.';
    } else if (q.includes('kohli') || q.includes('rohit') || q.includes('starc') || q.includes('bumrah') || q.includes('head')) {
      const matchedName = ['kohli', 'rohit', 'starc', 'bumrah', 'head'].find((n) => q.includes(n))!;
      const data = await getPlayerStatistics(matchId, matchedName);
      seq = data.seq;
      sources = ['getPlayerStatistics'];
      factPayload = data;
      if (!data.found) {
        deterministicAnswer = `No statistics recorded yet for ${matchedName} in the current innings.`;
      } else if (data.batting) {
        deterministicAnswer = `${data.player} has scored ${data.batting.runs} runs off ${data.batting.balls} balls (${data.batting.fours} fours, ${data.batting.sixes} sixes).`;
      } else if (data.bowling) {
        deterministicAnswer = `${data.player} has bowled ${data.bowling.overs} overs for ${data.bowling.runs} runs and ${data.bowling.wickets} wicket(s).`;
      }
    } else if (
      q.includes('wide') ||
      q.includes('no ball') ||
      q.includes('no-ball') ||
      q.includes('extra') ||
      q.includes('sixes') ||
      q.includes('fours') ||
      q.includes('boundar')
    ) {
      const data = await getExtrasAndBoundaries(matchId);
      seq = data.seq;
      sources = ['getExtrasAndBoundaries'];
      factPayload = data;
      if (!data.found) {
        deterministicAnswer = 'No deliveries have been bowled in the current innings yet.';
      } else if (q.includes('wide')) {
        deterministicAnswer = `${data.wides} wide ball(s) have been bowled in the current innings (total extras: ${data.totalExtras}).`;
      } else if (q.includes('no ball') || q.includes('no-ball')) {
        deterministicAnswer = `${data.noBalls} no-ball(s) have been bowled in the current innings.`;
      } else if (q.includes('six')) {
        deterministicAnswer = `${data.sixes} six(es) have been hit in the current innings.`;
      } else if (q.includes('four') || q.includes('boundar')) {
        deterministicAnswer = `${data.fours} four(s) and ${data.sixes} six(es) have been hit in the current innings.`;
      } else {
        deterministicAnswer = `Total extras in the current innings: ${data.totalExtras} (${data.wides} wide(s), ${data.noBalls} no-ball(s)).`;
      }
    } else if (q.includes('recent') || q.includes('last balls')) {
      const data = await getRecentBalls(matchId);
      seq = data.seq;
      sources = ['getRecentBalls'];
      factPayload = data;
      deterministicAnswer =
        data.balls.length > 0
          ? `Recent deliveries: ${data.balls
              .map((b) => (b.isWicket ? 'W' : b.extraType !== 'NONE' ? b.extraType : String(b.runs)))
              .join(', ')}.`
          : 'No deliveries bowled yet.';
    } else {
      const data = await getCurrentScore(matchId);
      seq = data.seq;
      sources = ['getCurrentScore'];
      factPayload = data;
      deterministicAnswer = data.found
        ? `${data.team} is ${data.runs}/${data.wickets} in ${data.overs} overs (CRR ${data.runRate}).`
        : 'The match has not started yet.';
    }

    let finalAnswer = deterministicAnswer;
    try {
      const llmReply = await callLLMText(
        'You are a factual cricket assistant. Rewrite the verified JSON facts into one concise sentence answering the user question. Never invent any numbers or facts not present in the JSON.',
        `Question: ${question}\nVerified Facts: ${JSON.stringify(factPayload)}`,
      );
      if (llmReply && llmReply.length > 5) {
        finalAnswer = llmReply;
      }
    } catch {
      // Fallback to deterministic grounded answer
    }

    res.json({
      answer: finalAnswer,
      seq,
      grounded: true,
      sources,
    });
  },
);

export default router;
