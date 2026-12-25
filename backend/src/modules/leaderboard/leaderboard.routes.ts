import { Router, Request, Response } from 'express';
import { Leaderboard, User } from '../../models';

const router = Router();

router.get('/:id/leaderboard', async (req: Request, res: Response) => {
  const matchId = String(req.params.id);
  const entries = await Leaderboard.findAll({
    where: { match_id: matchId },
    include: [{ model: User, as: 'user', attributes: ['id', 'name'] }],
    // Deterministic tie-breaking: points DESC, correct predictions DESC, user_id ASC
    order: [
      ['total_points', 'DESC'],
      ['correct_predictions', 'DESC'],
      ['user_id', 'ASC'],
    ],
    limit: 100,
  });

  const rankings = entries.map((entry, idx) => {
    const user = (entry as unknown as { user?: { id: number; name: string } }).user;
    const accuracy =
      entry.total_predictions > 0
        ? Math.round((entry.correct_predictions / entry.total_predictions) * 100)
        : 0;
    return {
      rank: idx + 1,
      userId: entry.user_id,
      name: user?.name || `Fan #${entry.user_id}`,
      totalPoints: entry.total_points,
      correctPredictions: entry.correct_predictions,
      totalPredictions: entry.total_predictions,
      currentStreak: entry.current_streak,
      bestStreak: entry.best_streak,
      achievements: JSON.parse(entry.achievements || '[]') as string[],
      accuracy,
    };
  });

  res.json({ matchId, leaderboard: rankings });
});

export default router;
