import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { sequelize } from './models';
import { seedDatabase } from './seeders/run';
import { attachWebSocketHub } from './websocket/wsHub';
import { initRedisSubscriptions } from './events/bus';
import { closeRedisConnections } from './config/redis';
import { logger } from './utils/logger';

async function bootstrap() {
  await sequelize.authenticate();
  await seedDatabase();
  await initRedisSubscriptions();

  const app = createApp();
  const server = http.createServer(app);
  attachWebSocketHub(server);

  server.listen(env.port, () => {
    logger.info(`Krikbuzz Live API listening on port ${env.port}`, {
      instanceId: env.instanceId,
    });
  });

  const shutdown = async () => {
    logger.info('Shutting down API server');
    server.close();
    await closeRedisConnections();
    await sequelize.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', { error: err.message });
  process.exit(1);
});
