import webpush from 'web-push';
import { env } from '../../config/env';
import { PushSubscription } from '../../models';
import { logger } from '../../utils/logger';

let configured = false;

function ensureVapidConfigured(): boolean {
  if (configured) return true;
  if (env.vapidPublicKey && env.vapidPrivateKey) {
    webpush.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
    configured = true;
    return true;
  }
  return false;
}

export async function sendWicketPushNotifications(alert: {
  matchId: string;
  batsman: string;
  bowler: string;
  score: string;
  overs: string;
}): Promise<void> {
  if (!ensureVapidConfigured()) return;

  const subs = await PushSubscription.findAll({
    where: { match_id: alert.matchId },
  });

  const payload = JSON.stringify({
    title: `WICKET! ${alert.batsman} out`,
    body: `${alert.bowler} strikes! Score: ${alert.score} (${alert.overs} ov)`,
    matchId: alert.matchId,
  });

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload,
        );
      } catch (err) {
        logger.warn('Web Push send failed', { subId: sub.id, error: (err as Error).message });
      }
    }),
  );
}
