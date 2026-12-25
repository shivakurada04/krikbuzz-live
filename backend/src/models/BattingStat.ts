import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface BattingStatAttributes {
  id: number;
  innings_id: number;
  player_id: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  is_out: boolean;
  dismissal_text: string | null;
}

export interface BattingStatCreationAttributes
  extends Optional<BattingStatAttributes, 'id' | 'runs' | 'balls' | 'fours' | 'sixes' | 'is_out' | 'dismissal_text'> {}

export class BattingStat
  extends Model<BattingStatAttributes, BattingStatCreationAttributes>
  implements BattingStatAttributes
{
  declare id: number;
  declare innings_id: number;
  declare player_id: number;
  declare runs: number;
  declare balls: number;
  declare fours: number;
  declare sixes: number;
  declare is_out: boolean;
  declare dismissal_text: string | null;
}

BattingStat.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    innings_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    player_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    runs: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    balls: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    fours: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    sixes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    is_out: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    dismissal_text: {
      type: DataTypes.STRING(150),
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'batting_stats',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['innings_id', 'player_id'],
      },
    ],
  },
);
