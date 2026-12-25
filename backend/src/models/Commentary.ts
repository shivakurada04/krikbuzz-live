import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type CommentaryStatus = 'PENDING' | 'AI' | 'FALLBACK';

export interface CommentaryAttributes {
  id: number;
  ball_id: number;
  match_id: string;
  seq: number;
  text: string;
  generation_status: CommentaryStatus;
  created_at?: Date;
}

export interface CommentaryCreationAttributes
  extends Optional<CommentaryAttributes, 'id' | 'generation_status'> {}

export class Commentary
  extends Model<CommentaryAttributes, CommentaryCreationAttributes>
  implements CommentaryAttributes
{
  declare id: number;
  declare ball_id: number;
  declare match_id: string;
  declare seq: number;
  declare text: string;
  declare generation_status: CommentaryStatus;
  declare readonly created_at: Date;
}

Commentary.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    ball_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    match_id: {
      type: DataTypes.STRING(64),
      allowNull: false,
    },
    seq: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    text: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    generation_status: {
      type: DataTypes.ENUM('PENDING', 'AI', 'FALLBACK'),
      allowNull: false,
      defaultValue: 'FALLBACK',
    },
  },
  {
    sequelize,
    tableName: 'commentaries',
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ['ball_id'],
        name: 'commentaries_ball_id_unique',
      },
    ],
  },
);
