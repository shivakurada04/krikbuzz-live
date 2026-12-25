import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { sequelize } from '../../config/database';
import { Match, Innings, Over, Prediction } from '../../models';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { getLockOption } from '../../engine/predictionEngine';

const router = Router();

const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2).optional(),
  over: z.number().int().min(1).max(20).optional(),
  overNumber: z.number().int().min(1).max(20).optional(),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

router.get('/:id/predictions/upcoming', async (req: Request, res: Response) => {
  const match = await Match.findByPk(String(req.params.id));
  if (!match || !match.current_game_id) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }

  const innings = await Innings.findOne({
    where: { game_id: match.current_game_id, status: 'LIVE' },
    order: [['innings_number', 'ASC']],
  });

  if (!innings) {
    res.json({ upcomingOver: null, inningsId: null });
    return;
  }

  const currentOver = Math.floor(innings.legal_balls / 6) + 1;
  const upcomingOverNumber = Math.min(20, currentOver + 1);

  const [upcomingOver] = await Over.findOrCreate({
    where: { innings_id: innings.id, over_number: upcomingOverNumber },
    defaults: { innings_id: innings.id, over_number: upcomingOverNumber, status: 'OPEN' },
  });

  res.json({
    matchId: match.id,
    inningsId: innings.id,
    inningsNumber: innings.innings_number,
    currentOver,
    upcomingOver: {
      overNumber: upcomingOver.over_number,
      status: upcomingOver.status,
      buckets: ['0-5', '6-10', '11+'],
    },
  });
});

router.get('/:id/predictions/me', authenticate, async (req: Request, res: Response) => {
  const predictions = await Prediction.findAll({
    where: {
      user_id: req.user!.id,
      match_id: req.params.id,
    },
    order: [['created_at', 'DESC']],
    limit: 50,
  });

  res.json({ predictions });
});

router.post(
  '/:id/predictions',
  authenticate,
  validateBody(createPredictionSchema),
  async (req: Request, res: Response) => {
    const matchId = String(req.params.id);
    const {
      innings: requestedInnings,
      over: requestedOverAlias,
      overNumber: requestedOverNumber,
      bucket,
    } = req.body as z.infer<typeof createPredictionSchema>;
    const requestedOver = requestedOverAlias ?? requestedOverNumber;
    const userId = req.user!.id;

    try {
      const prediction = await sequelize.transaction(async (tx) => {
        const lockOpts = getLockOption(tx);
        const match = await Match.findByPk(matchId, { transaction: tx });
        if (!match || !match.current_game_id) {
          throw { status: 404, message: 'Match not found' };
        }

        const innings = await Innings.findOne({
          where: { game_id: match.current_game_id, status: 'LIVE' },
          order: [['innings_number', 'ASC']],
          transaction: tx,
        });
        if (!innings) {
          throw { status: 400, message: 'No live innings available for predictions' };
        }
        if (requestedInnings !== undefined && requestedInnings !== innings.innings_number) {
          throw {
            status: 409,
            message: `Innings ${requestedInnings} is not currently live (current innings: ${innings.innings_number})`,
          };
        }

        const currentOver = Math.floor(innings.legal_balls / 6) + 1;
        const targetOver = requestedOver ?? Math.min(20, currentOver + 1);

        // Lock the Over row to prevent race conditions with over start / delivery processing
        const [over] = await Over.findOrCreate({
          where: { innings_id: innings.id, over_number: targetOver },
          defaults: { innings_id: innings.id, over_number: targetOver, status: 'OPEN' },
          transaction: tx,
        });

        const lockedOver = await Over.findByPk(over.id, lockOpts);
        if (!lockedOver || lockedOver.status !== 'OPEN') {
          throw {
            status: 409,
            message: `Over ${targetOver} is already ${lockedOver?.status || 'LOCKED'} for predictions`,
          };
        }

        const existing = await Prediction.findOne({
          where: {
            user_id: userId,
            innings_id: innings.id,
            over_number: targetOver,
          },
          transaction: tx,
        });

        if (existing) {
          throw {
            status: 409,
            message: `You already submitted a prediction for over ${targetOver}`,
          };
        }

        return Prediction.create(
          {
            user_id: userId,
            match_id: matchId,
            innings_id: innings.id,
            over_number: targetOver,
            bucket,
            points: 0,
            status: 'PENDING',
          },
          { transaction: tx },
        );
      });

      res.status(201).json({ prediction });
    } catch (err) {
      const customErr = err as { status?: number; message?: string };
      if (customErr.status) {
        res.status(customErr.status).json({ error: customErr.message });
        return;
      }
      res.status(500).json({ error: 'Failed to submit prediction', details: (err as Error).message });
    }
  },
);

export default router;
