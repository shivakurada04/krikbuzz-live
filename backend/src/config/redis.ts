import Redis from 'ioredis';
import { env } from './env';
import { logger } from '../utils/logger';

let redisClient: Redis | null = null;
let redisPubClient: Redis | null = null;
let redisSubClient: Redis | null = null;

function createRedisConnection(name: string): Redis {
  const client = new Redis(env.redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 5000);
      return delay;
    },
  });

  client.on('error', (err) => {
    logger.warn(`[Redis:${name}] connection error: ${err.message}`);
  });

  client.on('connect', () => {
    logger.info(`[Redis:${name}] connected`);
  });

  return client;
}

export function getRedis(): Redis {
  if (!redisClient) {
    redisClient = createRedisConnection('main');
  }
  return redisClient;
}

export function getRedisPub(): Redis {
  if (!redisPubClient) {
    redisPubClient = createRedisConnection('pub');
  }
  return redisPubClient;
}

export function getRedisSub(): Redis {
  if (!redisSubClient) {
    redisSubClient = createRedisConnection('sub');
  }
  return redisSubClient;
}

export async function closeRedisConnections(): Promise<void> {
  const clients = [redisClient, redisPubClient, redisSubClient];
  redisClient = null;
  redisPubClient = null;
  redisSubClient = null;
  await Promise.all(
    clients.map(async (c) => {
      if (c) {
        try {
          await c.quit();
        } catch {
          c.disconnect();
        }
      }
    }),
  );
}
