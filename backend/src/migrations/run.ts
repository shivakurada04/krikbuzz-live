import { sequelize } from '../models';
import { logger } from '../utils/logger';

export async function runMigrations(): Promise<void> {
  await sequelize.authenticate();
  await sequelize.sync({ alter: false });
  if (sequelize.getDialect() === 'postgres') {
    await sequelize.query(`
      ALTER TABLE leaderboard
        ADD COLUMN IF NOT EXISTS current_streak INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS best_streak INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS achievements TEXT NOT NULL DEFAULT '[]';
    `);
  }
  logger.info('Database schema synchronized successfully');
}

if (require.main === module) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Migration failed', { error: err.message });
      process.exit(1);
    });
}
