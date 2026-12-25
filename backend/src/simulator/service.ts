import { processDelivery, DeliveryOutcomeKey, ProcessDeliveryResult } from '../engine/cricketEngine';
import { publishMatchEvent } from '../events/bus';
import { enqueueCommentaryJob, enqueueInningsSummaryJob } from '../workers/queues';
import { getRedis } from '../config/redis';
import { OutboxEvent } from '../models';
import { sendWicketPushNotifications } from '../modules/notifications/pushService';
import { logger } from '../utils/logger';

export async function simulateSingleBall(
  matchId: string,
  forcedOutcome?: DeliveryOutcomeKey,
): Promise<ProcessDeliveryResult> {
  const result = await processDelivery(matchId, forcedOutcome);

  // Publish immediately to Redis Pub/Sub + local event bus
  await publishMatchEvent(matchId, 'balls', result.event as unknown as Record<string, unknown>);

  // Mark outbox event published if Redis succeeded
  try {
    await OutboxEvent.update(
      { published_at: new Date() },
      { where: { match_id: matchId, seq: result.event.seq, event_type: 'ball' } },
    );
  } catch {
    // Outbox reconciler will catch it
  }

  // Update Redis scoreboard cache
  if (!(process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true')) {
    try {
      const redis = getRedis();
      await redis.set(
        `match:${matchId}:score`,
        JSON.stringify({
          ...result.event.score,
          seq: result.event.seq,
          gameId: result.event.gameId,
          innings: result.event.innings,
          updatedAt: new Date().toISOString(),
        }),
        'EX',
        3600,
      );
    } catch (err) {
      logger.warn('Failed to update Redis score cache', { error: (err as Error).message });
    }
  }

  // Enqueue AI commentary job asynchronously (never blocks ball broadcast!)
  enqueueCommentaryJob({
    ballId: result.ballId,
    matchId,
    seq: result.event.seq,
    batsman: result.event.batsman,
    bowler: result.event.bowler,
    runs: result.event.runs,
    extras: result.event.extras,
    extraType: result.event.extraType,
    isWicket: result.event.isWicket,
    wicketType: result.event.wicketType,
    score: `${result.event.score.runs}/${result.event.score.wickets}`,
  }).catch((err) => {
    logger.warn('Failed to enqueue commentary job', { error: (err as Error).message });
  });

  if (result.completedInningsId) {
    enqueueInningsSummaryJob({
      inningsId: result.completedInningsId,
      matchId,
    }).catch((err) => {
      logger.warn('Failed to enqueue innings summary job', { error: (err as Error).message });
    });
  }

  if (result.wicketAlert) {
    sendWicketPushNotifications(result.wicketAlert).catch((err) => {
      logger.warn('Failed to send wicket push notifications', { error: (err as Error).message });
    });
  }

  return result;
}
