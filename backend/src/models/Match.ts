import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type MatchStatus = 'LIVE' | 'UPCOMING' | 'COMPLETED';

export interface MatchAttributes {
  id: string;
  title: string;
  format: string;
  team_a_id: number;
  team_b_id: number;
  status: MatchStatus;
  current_game_id: number | null;
  last_seq: number;
  toss_text: string;
}

export interface MatchCreationAttributes extends Optional<MatchAttributes, 'current_game_id' | 'last_seq' | 'toss_text'> {}

export class Match extends Model<MatchAttributes, MatchCreationAttributes> implements MatchAttributes {
  declare id: string;
  declare title: string;
  declare format: string;
  declare team_a_id: number;
  declare team_b_id: number;
  declare status: MatchStatus;
  declare current_game_id: number | null;
  declare last_seq: number;
  declare toss_text: string;
}

Match.init(
  {
    id: {
      type: DataTypes.STRING(64),
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(150),
      allowNull: false,
      defaultValue: 'T20 · Demo Match',
    },
    format: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: 'T20',
    },
    team_a_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    team_b_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('LIVE', 'UPCOMING', 'COMPLETED'),
      allowNull: false,
      defaultValue: 'LIVE',
    },
    current_game_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    last_seq: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    toss_text: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: 'India elected to bat first',
    },
  },
  {
    sequelize,
    tableName: 'matches',
    underscored: true,
  },
);
