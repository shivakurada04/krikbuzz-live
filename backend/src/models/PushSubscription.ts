import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface PushSubscriptionAttributes {
  id: number;
  user_id: number | null;
  match_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionCreationAttributes
  extends Optional<PushSubscriptionAttributes, 'id' | 'user_id'> {}

export class PushSubscription
  extends Model<PushSubscriptionAttributes, PushSubscriptionCreationAttributes>
  implements PushSubscriptionAttributes
{
  declare id: number;
  declare user_id: number | null;
  declare match_id: string;
  declare endpoint: string;
  declare p256dh: string;
  declare auth: string;
}

PushSubscription.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    match_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    endpoint: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    p256dh: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    auth: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
  },
  {
    sequelize,
    tableName: 'push_subscriptions',
    underscored: true,
  },
);
