import { sequelize } from '../models';
import { closeRedisConnections } from '../config/redis';
import { startWorkers } from './commentaryWorker';
import { startOutboxReconciler, stopOutboxReconciler } from '../events/outbox';
import { logger } from '../utils/logger';

async function main() {
  await sequelize.authenticate();
  const { commentaryWorker, summaryWorker } = startWorkers();
  startOutboxReconciler(5000);
  logger.info('BullMQ workers and outbox reconciler running');

  const shutdown = async () => {
    stopOutboxReconciler();
    await commentaryWorker.close();
    await summaryWorker.close();
    await closeRedisConnections();
    await sequelize.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error('Worker runner failed', { error: err.message });
  process.exit(1);
});
