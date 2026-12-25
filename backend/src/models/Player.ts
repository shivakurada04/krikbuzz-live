import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';

export type PlayerRole = 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';

export interface PlayerAttributes {
  id: number;
  team_id: number;
  name: string;
  role: PlayerRole;
  batting_order: number;
}

export interface PlayerCreationAttributes extends Optional<PlayerAttributes, 'id' | 'batting_order'> {}

export class Player extends Model<PlayerAttributes, PlayerCreationAttributes> implements PlayerAttributes {
  declare id: number;
  declare team_id: number;
  declare name: string;
  declare role: PlayerRole;
  declare batting_order: number;
}

Player.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    team_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER'),
      allowNull: false,
      defaultValue: 'BATTER',
    },
    batting_order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
  },
  {
    sequelize,
    tableName: 'players',
    underscored: true,
  },
);
