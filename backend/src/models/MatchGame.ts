import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface MatchGameAttributes {
  id: number;
  match_id: string;
  cycle_number: number;
  winner_team_id: number | null;
  result_text: string | null;
  status: 'LIVE' | 'COMPLETED';
}

export interface MatchGameCreationAttributes
  extends Optional<MatchGameAttributes, 'id' | 'winner_team_id' | 'result_text' | 'status'> {}

export class MatchGame extends Model<MatchGameAttributes, MatchGameCreationAttributes> implements MatchGameAttributes {
  declare id: number;
  declare match_id: string;
  declare cycle_number: number;
  declare winner_team_id: number | null;
  declare result_text: string | null;
  declare status: 'LIVE' | 'COMPLETED';
}

MatchGame.init(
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
    cycle_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    winner_team_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    result_text: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM('LIVE', 'COMPLETED'),
      allowNull: false,
      defaultValue: 'LIVE',
    },
  },
  {
    sequelize,
    tableName: 'match_games',
    underscored: true,
  },
);
