import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface LeaderboardAttributes {
  id: number;
  match_id: string;
  user_id: number;
  total_points: number;
  correct_predictions: number;
  total_predictions: number;
  current_streak: number;
  best_streak: number;
  achievements: string;
}

export interface LeaderboardCreationAttributes
  extends Optional<
    LeaderboardAttributes,
    'id' | 'total_points' | 'correct_predictions' | 'total_predictions' | 'current_streak' | 'best_streak' | 'achievements'
  > {}

export class Leaderboard
  extends Model<LeaderboardAttributes, LeaderboardCreationAttributes>
  implements LeaderboardAttributes
{
  declare id: number;
  declare match_id: string;
  declare user_id: number;
  declare total_points: number;
  declare correct_predictions: number;
  declare total_predictions: number;
  declare current_streak: number;
  declare best_streak: number;
  declare achievements: string;
}

Leaderboard.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    match_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    total_points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    correct_predictions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    total_predictions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    current_streak: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    best_streak: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    achievements: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: '[]',
    },
  },
  {
    sequelize,
    tableName: 'leaderboard',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'user_id'],
        name: 'leaderboard_match_id_user_id_unique',
      },
    ],
  },
);
