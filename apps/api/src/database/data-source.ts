import { DataSource } from 'typeorm';

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env['DATABASE_URL'],
  entities: [`${__dirname}/../**/*.entity.{ts,js}`],
  migrations: [`${__dirname}/migrations/*.{ts,js}`],
  migrationsRun: false,
  synchronize: false,
  logging: process.env['NODE_ENV'] === 'development',
  ssl:
    process.env['DATABASE_SSL'] === 'true'
      ? { rejectUnauthorized: false }
      : false,
  poolSize: parseInt(process.env['DATABASE_POOL_SIZE'] ?? '20', 10),
  extra: {
    max: parseInt(process.env['DATABASE_POOL_MAX'] ?? '50', 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  },
});
