import { EventEmitter } from 'events';
import { getRedisPub, getRedisSub } from '../config/redis';
import { logger } from '../utils/logger';

export const localEventBus = new EventEmitter();
localEventBus.setMaxListeners(500);

let isSubscribed = false;

export async function publishMatchEvent(
  matchId: string,
  channelType: 'balls' | 'chat' | 'events',
  payload: Record<string, unknown>,
): Promise<void> {
  const serialized = JSON.stringify(payload);
  localEventBus.emit(`match:${matchId}:${channelType}`, payload);

  if (process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true') {
    return;
  }

  try {
    const pub = getRedisPub();
    await pub.publish(`match:${matchId}:${channelType}`, serialized);
  } catch (err) {
    logger.warn('Redis publish failed, outbox will reconcile', {
      matchId,
      channelType,
      error: (err as Error).message,
    });
  }
}

export async function initRedisSubscriptions(): Promise<void> {
  if (isSubscribed) return;
  if (process.env.NODE_ENV === 'test' && process.env.DISABLE_REDIS_TEST === 'true') {
    return;
  }

  try {
    const sub = getRedisSub();
    await sub.psubscribe('match:*:*');
    sub.on('pmessage', (_pattern, channel, message) => {
      try {
        const parsed = JSON.parse(message);
        localEventBus.emit(channel, parsed);
      } catch (err) {
        logger.warn('Failed to parse Redis pubsub message', {
          channel,
          error: (err as Error).message,
        });
      }
    });
    isSubscribed = true;
    logger.info('Subscribed to Redis match:*:* channels');
  } catch (err) {
    logger.warn('Redis subscription setup failed', { error: (err as Error).message });
  }
}
