import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type OverStatus = 'OPEN' | 'LOCKED' | 'SCORED' | 'VOID';

export interface OverAttributes {
  id: number;
  innings_id: number;
  over_number: number;
  runs: number;
  wickets: number;
  legal_balls: number;
  status: OverStatus;
}

export interface OverCreationAttributes
  extends Optional<OverAttributes, 'id' | 'runs' | 'wickets' | 'legal_balls' | 'status'> {}

export class Over extends Model<OverAttributes, OverCreationAttributes> implements OverAttributes {
  declare id: number;
  declare innings_id: number;
  declare over_number: number;
  declare runs: number;
  declare wickets: number;
  declare legal_balls: number;
  declare status: OverStatus;
}

Over.init(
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
    over_number: {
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
    status: {
      type: DataTypes.ENUM('OPEN', 'LOCKED', 'SCORED', 'VOID'),
      allowNull: false,
      defaultValue: 'OPEN',
    },
  },
  {
    sequelize,
    tableName: 'overs',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['innings_id', 'over_number'],
        name: 'overs_innings_id_over_number_unique',
      },
    ],
  },
);
