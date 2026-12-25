import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface ChatMessageAttributes {
  id: number;
  match_id: string;
  user_id: number;
  text: string;
  moderation_status: 'APPROVED' | 'REJECTED';
  created_at?: Date;
}

export interface ChatMessageCreationAttributes
  extends Optional<ChatMessageAttributes, 'id' | 'moderation_status'> {}

export class ChatMessage
  extends Model<ChatMessageAttributes, ChatMessageCreationAttributes>
  implements ChatMessageAttributes
{
  declare id: number;
  declare match_id: string;
  declare user_id: number;
  declare text: string;
  declare moderation_status: 'APPROVED' | 'REJECTED';
  declare readonly created_at: Date;
}

ChatMessage.init(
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
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    text: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    moderation_status: {
      type: DataTypes.ENUM('APPROVED', 'REJECTED'),
      allowNull: false,
      defaultValue: 'APPROVED',
    },
  },
  {
    sequelize,
    tableName: 'chat_messages',
    underscored: true,
    indexes: [
      {
        fields: ['match_id', 'created_at'],
      },
    ],
  },
);
