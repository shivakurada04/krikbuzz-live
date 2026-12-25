import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import authRoutes from './modules/auth/auth.routes';
import usersRoutes from './modules/users/users.routes';
import matchesRoutes from './modules/matches/matches.routes';
import scorecardRoutes from './modules/scorecard/scorecard.routes';
import predictionsRoutes from './modules/predictions/predictions.routes';
import leaderboardRoutes from './modules/leaderboard/leaderboard.routes';
import chatRoutes from './modules/chat/chat.routes';
import aiRoutes from './modules/ai/ai.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import portalRoutes from './modules/portal/portal.routes';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '256kb' }));

  /**
   * @openapi
   * /health:
   *   get:
   *     summary: Service health check
   *     tags: [Health]
   */
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'krikbuzz-live-api',
      instanceId: env.instanceId,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api/docs.json', (_req, res) => {
    res.json(swaggerSpec);
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/portal', portalRoutes);

  app.use('/api/matches', matchesRoutes);
  app.use('/api/matches', scorecardRoutes);
  app.use('/api/matches', predictionsRoutes);
  app.use('/api/matches', leaderboardRoutes);
  app.use('/api/matches', chatRoutes);
  app.use('/api/matches', aiRoutes);

  return app;
}
