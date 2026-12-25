import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface InningsAttributes {
  id: number;
  game_id: number;
  innings_number: number;
  batting_team_id: number;
  bowling_team_id: number;
  runs: number;
  wickets: number;
  legal_balls: number;
  extras: number;
  target_runs: number | null;
  striker_id: number | null;
  non_striker_id: number | null;
  current_bowler_id: number | null;
  next_batter_index: number;
  free_hit_next: boolean;
  status: 'LIVE' | 'COMPLETED';
  ai_summary: string | null;
}

export interface InningsCreationAttributes
  extends Optional<
    InningsAttributes,
    | 'id'
    | 'runs'
    | 'wickets'
    | 'legal_balls'
    | 'extras'
    | 'target_runs'
    | 'striker_id'
    | 'non_striker_id'
    | 'current_bowler_id'
    | 'next_batter_index'
    | 'free_hit_next'
    | 'status'
    | 'ai_summary'
  > {}

export class Innings extends Model<InningsAttributes, InningsCreationAttributes> implements InningsAttributes {
  declare id: number;
  declare game_id: number;
  declare innings_number: number;
  declare batting_team_id: number;
  declare bowling_team_id: number;
  declare runs: number;
  declare wickets: number;
  declare legal_balls: number;
  declare extras: number;
  declare target_runs: number | null;
  declare striker_id: number | null;
  declare non_striker_id: number | null;
  declare current_bowler_id: number | null;
  declare next_batter_index: number;
  declare free_hit_next: boolean;
  declare status: 'LIVE' | 'COMPLETED';
  declare ai_summary: string | null;
}

Innings.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    game_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    innings_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    batting_team_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    bowling_team_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    runs: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    wickets: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    legal_balls: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    extras: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    target_runs: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    striker_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    non_striker_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    current_bowler_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    next_batter_index: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
    },
    free_hit_next: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    status: {
      type: DataTypes.ENUM('LIVE', 'COMPLETED'),
      allowNull: false,
      defaultValue: 'LIVE',
    },
    ai_summary: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'innings',
    underscored: true,
  },
);
