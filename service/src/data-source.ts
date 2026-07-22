import 'reflect-metadata';

import { config as loadEnv } from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

import { ProcessedMutation } from './entities/processed-mutation.entity';
import { Task } from './entities/task.entity';
import { User } from './entities/user.entity';

loadEnv();

/* One options object shared by the Nest runtime and the TypeORM CLI, so the
   app and the migrations always talk to the same database with the same config. */
export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 5432),
  username: process.env.DB_USER ?? 'postgres',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'offline_first_demo',
  entities: [User, Task, ProcessedMutation],
  migrations: [__dirname + '/migrations/*.{ts,js}'],
  synchronize: false,
  logging: false,
};

export default new DataSource(dataSourceOptions);
