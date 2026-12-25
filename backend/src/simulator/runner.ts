import { env } from '../config/env';
import { getRedis, closeRedisConnections } from '../config/redis';
import { sequelize } from '../models';
import { seedDatabase } from '../seeders/run';
import { simulateSingleBall } from './service';
import { logger } from '../utils/logger';

const LOCK_KEY = 'lock:simulator:demo';
const CONTROL_KEY = 'simulator:control:demo';
const INSTANCE_TOKEN = `sim-${process.pid}-${Date.now()}`;

async function acquireOrRenewLock(): Promise<boolean> {
  const redis = getRedis();
  const current = await redis.get(LOCK_KEY);
  if (!current) {
    const res = await redis.set(LOCK_KEY, INSTANCE_TOKEN, 'PX', 10000, 'NX');
    return res === 'OK';
  }
  if (current === INSTANCE_TOKEN) {
    await redis.pexpire(LOCK_KEY, 10000);
    return true;
  }
  return false;
}

async function startSimulatorLoop(): Promise<void> {
  await sequelize.authenticate();
  await seedDatabase();
  logger.info('Standalone cricket simulator starting', {
    intervalMs: env.simulatorIntervalMs,
    token: INSTANCE_TOKEN,
  });

  let running = true;

  const shutdown = async () => {
    running = false;
    try {
      const redis = getRedis();
      const current = await redis.get(LOCK_KEY);
      if (current === INSTANCE_TOKEN) {
        await redis.del(LOCK_KEY);
      }
    } catch {
      // ignore
    }
    await closeRedisConnections();
    await sequelize.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  while (running) {
    let intervalMs = env.simulatorIntervalMs;
    try {
      const hasLock = await acquireOrRenewLock();
      if (hasLock) {
        const redis = getRedis();
        const controlRaw = await redis.get(CONTROL_KEY);
        const control = controlRaw ? JSON.parse(controlRaw) : { paused: false, intervalMs };
        if (typeof control.intervalMs === 'number' && control.intervalMs >= 500) {
          intervalMs = control.intervalMs;
        }
        if (!control.paused) {
          const res = await simulateSingleBall('demo');
          logger.info('Simulated ball', {
            seq: res.event.seq,
            score: `${res.event.score.runs}/${res.event.score.wickets}`,
            overs: res.event.score.overs,
          });
        }
      }
    } catch (err) {
      logger.error('Simulator tick error', { error: (err as Error).message });
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

startSimulatorLoop().catch((err) => {
  logger.error('Fatal simulator error', { error: err.message });
  process.exit(1);
});
