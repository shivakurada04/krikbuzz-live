import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface BowlingStatAttributes {
  id: number;
  innings_id: number;
  player_id: number;
  legal_balls: number;
  runs: number;
  wickets: number;
  wides: number;
  no_balls: number;
}

export interface BowlingStatCreationAttributes
  extends Optional<BowlingStatAttributes, 'id' | 'legal_balls' | 'runs' | 'wickets' | 'wides' | 'no_balls'> {}

export class BowlingStat
  extends Model<BowlingStatAttributes, BowlingStatCreationAttributes>
  implements BowlingStatAttributes
{
  declare id: number;
  declare innings_id: number;
  declare player_id: number;
  declare legal_balls: number;
  declare runs: number;
  declare wickets: number;
  declare wides: number;
  declare no_balls: number;
}

BowlingStat.init(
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
    legal_balls: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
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
    wides: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    no_balls: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    sequelize,
    tableName: 'bowling_stats',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['innings_id', 'player_id'],
      },
    ],
  },
);
