import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export interface TeamAttributes {
  id: number;
  name: string;
  short_name: string;
  logo: string;
}

export interface TeamCreationAttributes extends Optional<TeamAttributes, 'id'> {}

export class Team extends Model<TeamAttributes, TeamCreationAttributes> implements TeamAttributes {
  declare id: number;
  declare name: string;
  declare short_name: string;
  declare logo: string;
}

Team.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    short_name: {
      type: DataTypes.STRING(10),
      allowNull: false,
      unique: true,
    },
    logo: {
      type: DataTypes.STRING(255),
      allowNull: false,
      defaultValue: '🏏',
    },
  },
  {
    sequelize,
    tableName: 'teams',
    underscored: true,
  },
);
