import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL';
export type WicketType = 'NONE' | 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED';

export interface BallAttributes {
  id: number;
  match_id: string;
  game_id: number;
  innings_id: number;
  seq: number;
  over: number;
  delivery_no: number;
  batter_id: number;
  non_striker_id: number;
  bowler_id: number;
  runs: number;
  extras: number;
  extra_type: ExtraType;
  is_legal: boolean;
  is_wicket: boolean;
  wicket_type: WicketType;
  dismissed_player_id: number | null;
  is_free_hit: boolean;
  score_runs: number;
  score_wickets: number;
  score_overs: string;
  score_run_rate: number;
  created_at?: Date;
}

export interface BallCreationAttributes extends Optional<BallAttributes, 'id' | 'dismissed_player_id'> {}

export class Ball extends Model<BallAttributes, BallCreationAttributes> implements BallAttributes {
  declare id: number;
  declare match_id: string;
  declare game_id: number;
  declare innings_id: number;
  declare seq: number;
  declare over: number;
  declare delivery_no: number;
  declare batter_id: number;
  declare non_striker_id: number;
  declare bowler_id: number;
  declare runs: number;
  declare extras: number;
  declare extra_type: ExtraType;
  declare is_legal: boolean;
  declare is_wicket: boolean;
  declare wicket_type: WicketType;
  declare dismissed_player_id: number | null;
  declare is_free_hit: boolean;
  declare score_runs: number;
  declare score_wickets: number;
  declare score_overs: string;
  declare score_run_rate: number;
  declare readonly created_at: Date;
}

Ball.init(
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
    game_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    innings_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    seq: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    over: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    delivery_no: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    batter_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    non_striker_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    bowler_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    runs: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    extras: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    extra_type: {
      type: DataTypes.ENUM('NONE', 'WIDE', 'NO_BALL'),
      allowNull: false,
      defaultValue: 'NONE',
    },
    is_legal: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    is_wicket: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    wicket_type: {
      type: DataTypes.ENUM('NONE', 'BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED'),
      allowNull: false,
      defaultValue: 'NONE',
    },
    dismissed_player_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    is_free_hit: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    score_runs: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    score_wickets: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    score_overs: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: '0.0',
    },
    score_run_rate: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    tableName: 'balls',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['match_id', 'seq'],
        name: 'balls_match_id_seq_unique',
      },
      {
        fields: ['innings_id', 'over'],
      },
    ],
  },
);
