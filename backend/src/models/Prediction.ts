import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type PredictionBucket = '0-5' | '6-10' | '11+';
export type PredictionStatus = 'PENDING' | 'SCORED' | 'VOID';

export interface PredictionAttributes {
  id: number;
  user_id: number;
  match_id: string;
  innings_id: number;
  over_number: number;
  bucket: PredictionBucket;
  points: number;
  status: PredictionStatus;
  created_at?: Date;
}

export interface PredictionCreationAttributes
  extends Optional<PredictionAttributes, 'id' | 'points' | 'status'> {}

export class Prediction
  extends Model<PredictionAttributes, PredictionCreationAttributes>
  implements PredictionAttributes
{
  declare id: number;
  declare user_id: number;
  declare match_id: string;
  declare innings_id: number;
  declare over_number: number;
  declare bucket: PredictionBucket;
  declare points: number;
  declare status: PredictionStatus;
  declare readonly created_at: Date;
}

Prediction.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    match_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    innings_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    over_number: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    bucket: {
      type: DataTypes.ENUM('0-5', '6-10', '11+'),
      allowNull: false,
    },
    points: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    status: {
      type: DataTypes.ENUM('PENDING', 'SCORED', 'VOID'),
      allowNull: false,
      defaultValue: 'PENDING',
    },
  },
  {
    sequelize,
    tableName: 'predictions',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['user_id', 'innings_id', 'over_number'],
        name: 'predictions_user_innings_over_unique',
      },
    ],
  },
);
