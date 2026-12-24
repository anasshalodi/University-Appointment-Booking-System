import { join } from 'path';
import { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';

type ReadVariable = (name: string) => string | undefined;

/**
 * The one place that reads database settings, shared by the application and the migration
 * commands. Cloud hosts provide a single DATABASE_URL; local development uses DB_* values.
 */
export function databaseOptions(read: ReadVariable): PostgresConnectionOptions {
  const url = read('DATABASE_URL');
  // Development updates tables automatically. Production and integration tests use migrations.
  const useMigrations = read('NODE_ENV') === 'production' || read('DB_USE_MIGRATIONS') === 'true';
  return {
    type: 'postgres',
    ...(url
      ? { url }
      : {
          host: read('DB_HOST') ?? 'localhost',
          port: Number(read('DB_PORT') ?? 5432),
          username: read('DB_USERNAME') ?? 'uabs_user',
          password: read('DB_PASSWORD'),
          database: read('DB_NAME') ?? 'uabs_db',
        }),
    ssl: read('DB_SSL') === 'true' ? { rejectUnauthorized: read('DB_SSL_VERIFY') !== 'false' } : false,
    migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
    migrationsRun: useMigrations,
    synchronize: !useMigrations,
  };
}
