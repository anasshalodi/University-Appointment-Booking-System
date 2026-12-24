import 'reflect-metadata';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'dotenv';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database.config';

// Used only by the migration commands, which run outside NestJS and so read .env themselves.
const file = existsSync('.env') ? parse(readFileSync('.env')) : {};

export const AppDataSource = new DataSource({
  ...databaseOptions(name => process.env[name] ?? file[name]),
  entities: [join(__dirname, '**', '*.entity{.ts,.js}')],
  migrationsRun: false,
  synchronize: false,
});
