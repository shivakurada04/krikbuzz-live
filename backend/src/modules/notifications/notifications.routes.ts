import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { PushSubscription, Notification } from '../../models';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { env } from '../../config/env';

const router = Router();

const subscribeSchema = z.object({
  matchId: z.string().min(1).default('demo'),
  subscription: z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
  }),
});

router.get('/vapid-public-key', (_req: Request, res: Response) => {
  res.json({ publicKey: env.vapidPublicKey || null });
});

router.post('/subscribe', validateBody(subscribeSchema), async (req: Request, res: Response) => {
  const { matchId, subscription } = req.body as z.infer<typeof subscribeSchema>;
  const existing = await PushSubscription.findOne({
    where: { endpoint: subscription.endpoint, match_id: matchId },
  });

  if (!existing) {
    await PushSubscription.create({
      user_id: req.user?.id ?? null,
      match_id: matchId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    });
  }

  res.status(201).json({ subscribed: true, matchId });
});

router.get('/', authenticate, async (req: Request, res: Response) => {
  const items = await Notification.findAll({
    where: { user_id: req.user!.id },
    order: [['created_at', 'DESC']],
    limit: 30,
  });
  res.json({ notifications: items });
});

export default router;
