import bcrypt from 'bcryptjs';
import {
  sequelize,
  User,
  Team,
  Player,
  Match,
  MatchGame,
  Innings,
  BattingStat,
  BowlingStat,
  Over,
  PlayerRole,
} from '../models';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const INDIA_PLAYERS: Array<{ name: string; role: PlayerRole }> = [
  { name: 'Rohit Sharma', role: 'BATTER' },
  { name: 'Yashasvi Jaiswal', role: 'BATTER' },
  { name: 'Virat Kohli', role: 'BATTER' },
  { name: 'Suryakumar Yadav', role: 'BATTER' },
  { name: 'Rishabh Pant', role: 'WICKET_KEEPER' },
  { name: 'Hardik Pandya', role: 'ALL_ROUNDER' },
  { name: 'Ravindra Jadeja', role: 'ALL_ROUNDER' },
  { name: 'Axar Patel', role: 'ALL_ROUNDER' },
  { name: 'Kuldeep Yadav', role: 'BOWLER' },
  { name: 'Jasprit Bumrah', role: 'BOWLER' },
  { name: 'Arshdeep Singh', role: 'BOWLER' },
];

const AUSTRALIA_PLAYERS: Array<{ name: string; role: PlayerRole }> = [
  { name: 'Travis Head', role: 'BATTER' },
  { name: 'Mitchell Marsh', role: 'ALL_ROUNDER' },
  { name: 'Glenn Maxwell', role: 'ALL_ROUNDER' },
  { name: 'Marcus Stoinis', role: 'ALL_ROUNDER' },
  { name: 'Tim David', role: 'BATTER' },
  { name: 'Matthew Wade', role: 'WICKET_KEEPER' },
  { name: 'Cameron Green', role: 'ALL_ROUNDER' },
  { name: 'Pat Cummins', role: 'BOWLER' },
  { name: 'Mitchell Starc', role: 'BOWLER' },
  { name: 'Adam Zampa', role: 'BOWLER' },
  { name: 'Josh Hazlewood', role: 'BOWLER' },
];

export async function seedDatabase(): Promise<void> {
  await sequelize.sync();
  if (sequelize.getDialect() === 'postgres') {
    await sequelize.query(`
      ALTER TABLE leaderboard
        ADD COLUMN IF NOT EXISTS current_streak INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS best_streak INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS achievements TEXT NOT NULL DEFAULT '[]';
    `);
  }

  // 1. Securely provision Admin user (never allowed via public signup)
  const existingAdmin = await User.findOne({ where: { email: env.adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await User.create({
      name: env.adminName,
      email: env.adminEmail,
      password_hash: passwordHash,
      role: 'admin',
    });
    logger.info('Seeded admin account', { email: env.adminEmail });
  }

  // 2. Seed Teams
  const [india] = await Team.findOrCreate({
    where: { short_name: 'IND' },
    defaults: { name: 'India', short_name: 'IND', logo: '🇮🇳' },
  });

  const [australia] = await Team.findOrCreate({
    where: { short_name: 'AUS' },
    defaults: { name: 'Australia', short_name: 'AUS', logo: '🇦🇺' },
  });

  // 3. Seed Players if missing
  const indCount = await Player.count({ where: { team_id: india.id } });
  if (indCount === 0) {
    await Player.bulkCreate(
      INDIA_PLAYERS.map((p, idx) => ({
        team_id: india.id,
        name: p.name,
        role: p.role,
        batting_order: idx + 1,
      })),
    );
  }

  const ausCount = await Player.count({ where: { team_id: australia.id } });
  if (ausCount === 0) {
    await Player.bulkCreate(
      AUSTRALIA_PLAYERS.map((p, idx) => ({
        team_id: australia.id,
        name: p.name,
        role: p.role,
        batting_order: idx + 1,
      })),
    );
  }

  // 4. Seed Demo Match if missing
  const existingDemo = await Match.findByPk('demo');
  if (!existingDemo) {
    const indPlayers = await Player.findAll({
      where: { team_id: india.id },
      order: [['batting_order', 'ASC']],
    });
    const ausPlayers = await Player.findAll({
      where: { team_id: australia.id },
      order: [['batting_order', 'ASC']],
    });

    const match = await Match.create({
      id: 'demo',
      title: 'T20 · Demo Match',
      format: 'T20',
      team_a_id: india.id,
      team_b_id: australia.id,
      status: 'LIVE',
      last_seq: 0,
      toss_text: 'India elected to bat first',
    });

    const game = await MatchGame.create({
      match_id: match.id,
      cycle_number: 1,
      status: 'LIVE',
    });

    const bowlers = ausPlayers.filter((p) => p.role === 'BOWLER' || p.role === 'ALL_ROUNDER');
    const openingBowler = bowlers[bowlers.length - 1] || ausPlayers[8];

    const innings = await Innings.create({
      game_id: game.id,
      innings_number: 1,
      batting_team_id: india.id,
      bowling_team_id: australia.id,
      striker_id: indPlayers[0].id,
      non_striker_id: indPlayers[1].id,
      current_bowler_id: openingBowler.id,
      next_batter_index: 3,
      status: 'LIVE',
    });

    await match.update({ current_game_id: game.id });

    await BattingStat.bulkCreate([
      { innings_id: innings.id, player_id: indPlayers[0].id },
      { innings_id: innings.id, player_id: indPlayers[1].id },
    ]);

    await BowlingStat.create({
      innings_id: innings.id,
      player_id: openingBowler.id,
    });

    await Over.create({
      innings_id: innings.id,
      over_number: 1,
      status: 'OPEN',
    });

    logger.info('Seeded demo match and initial innings');
  }
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Seed failed', { error: err.message });
      process.exit(1);
    });
}
