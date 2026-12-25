import { sequelize } from '../config/database';
import { User } from './User';
import { Team } from './Team';
import { Player } from './Player';
import { Match } from './Match';
import { MatchGame } from './MatchGame';
import { Innings } from './Innings';
import { Ball } from './Ball';
import { BattingStat } from './BattingStat';
import { BowlingStat } from './BowlingStat';
import { Over } from './Over';
import { Prediction } from './Prediction';
import { Leaderboard } from './Leaderboard';
import { ChatMessage } from './ChatMessage';
import { Commentary } from './Commentary';
import { OutboxEvent } from './OutboxEvent';
import { Notification } from './Notification';
import { PushSubscription } from './PushSubscription';

// Associations
Team.hasMany(Player, { foreignKey: 'team_id', as: 'players' });
Player.belongsTo(Team, { foreignKey: 'team_id', as: 'team' });

Match.belongsTo(Team, { foreignKey: 'team_a_id', as: 'teamA' });
Match.belongsTo(Team, { foreignKey: 'team_b_id', as: 'teamB' });
Match.hasMany(MatchGame, { foreignKey: 'match_id', as: 'games' });
MatchGame.belongsTo(Match, { foreignKey: 'match_id', as: 'match' });

MatchGame.hasMany(Innings, { foreignKey: 'game_id', as: 'innings' });
Innings.belongsTo(MatchGame, { foreignKey: 'game_id', as: 'game' });
Innings.belongsTo(Team, { foreignKey: 'batting_team_id', as: 'battingTeam' });
Innings.belongsTo(Team, { foreignKey: 'bowling_team_id', as: 'bowlingTeam' });

Innings.hasMany(Ball, { foreignKey: 'innings_id', as: 'balls' });
Ball.belongsTo(Innings, { foreignKey: 'innings_id', as: 'innings' });
Ball.belongsTo(Player, { foreignKey: 'batter_id', as: 'batter' });
Ball.belongsTo(Player, { foreignKey: 'non_striker_id', as: 'nonStriker' });
Ball.belongsTo(Player, { foreignKey: 'bowler_id', as: 'bowler' });
Ball.hasOne(Commentary, { foreignKey: 'ball_id', as: 'commentary' });
Commentary.belongsTo(Ball, { foreignKey: 'ball_id', as: 'ball' });

Innings.hasMany(BattingStat, { foreignKey: 'innings_id', as: 'battingStats' });
BattingStat.belongsTo(Player, { foreignKey: 'player_id', as: 'player' });

Innings.hasMany(BowlingStat, { foreignKey: 'innings_id', as: 'bowlingStats' });
BowlingStat.belongsTo(Player, { foreignKey: 'player_id', as: 'player' });

Innings.hasMany(Over, { foreignKey: 'innings_id', as: 'overs' });
Over.belongsTo(Innings, { foreignKey: 'innings_id', as: 'innings' });

User.hasMany(Prediction, { foreignKey: 'user_id', as: 'predictions' });
Prediction.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Prediction.belongsTo(Innings, { foreignKey: 'innings_id', as: 'innings' });

User.hasMany(Leaderboard, { foreignKey: 'user_id', as: 'leaderboards' });
Leaderboard.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(ChatMessage, { foreignKey: 'user_id', as: 'chatMessages' });
ChatMessage.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

export {
  sequelize,
  User,
  Team,
  Player,
  Match,
  MatchGame,
  Innings,
  Ball,
  BattingStat,
  BowlingStat,
  Over,
  Prediction,
  Leaderboard,
  ChatMessage,
  Commentary,
  OutboxEvent,
  Notification,
  PushSubscription,
};

export type { UserRole } from './User';
export type { PlayerRole } from './Player';
export type { MatchStatus } from './Match';
export type { ExtraType, WicketType } from './Ball';
export type { OverStatus } from './Over';
export type { PredictionBucket, PredictionStatus } from './Prediction';
export type { CommentaryStatus } from './Commentary';
