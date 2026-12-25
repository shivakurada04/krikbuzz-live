import { Router, Request, Response } from 'express';
import { authenticate } from '../../middleware/auth';
import { Prediction, Leaderboard } from '../../models';

const router = Router();

router.get('/me', authenticate, async (req: Request, res: Response) => {
  const user = req.user!;
  const predictions = await Prediction.findAll({
    where: { user_id: user.id },
    order: [['created_at', 'DESC']],
    limit: 50,
  });

  const leaderboard = await Leaderboard.findOne({
    where: { user_id: user.id, match_id: 'demo' },
  });

  res.json({
    user,
    stats: {
      totalPoints: leaderboard?.total_points ?? 0,
      correctPredictions: leaderboard?.correct_predictions ?? 0,
      totalPredictions: leaderboard?.total_predictions ?? predictions.length,
      currentStreak: leaderboard?.current_streak ?? 0,
      bestStreak: leaderboard?.best_streak ?? 0,
      achievements: JSON.parse(leaderboard?.achievements || '[]') as string[],
    },
    recentPredictions: predictions,
  });
});

export default router;
