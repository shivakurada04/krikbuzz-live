import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface OutboxEventAttributes {
  id: number;
  event_type: string;
  match_id: string;
  seq: number | null;
  payload: string;
  published_at: Date | null;
  created_at?: Date;
}

export interface OutboxEventCreationAttributes
  extends Optional<OutboxEventAttributes, 'id' | 'seq' | 'published_at'> {}

export class OutboxEvent
  extends Model<OutboxEventAttributes, OutboxEventCreationAttributes>
  implements OutboxEventAttributes
{
  declare id: number;
  declare event_type: string;
  declare match_id: string;
  declare seq: number | null;
  declare payload: string;
  declare published_at: Date | null;
  declare readonly created_at: Date;
}

OutboxEvent.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    event_type: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    match_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    seq: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    payload: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    published_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    sequelize,
    tableName: 'outbox_events',
    underscored: true,
    indexes: [
      {
        fields: ['published_at', 'id'],
      },
    ],
  },
);
