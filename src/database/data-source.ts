import { DataSource } from 'typeorm';
import { config } from 'dotenv';

// Load environment variables
config();

/**
 * TypeORM DataSource for PostgreSQL (CLI - migrations)
 * This is separate from the runtime database module
 */
const isScheduler = process.env.SERVICE_TYPE === 'scheduler';
const isLogging = process.env.DATABASE_LOGGING === 'true';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DATABASE_HOST || 'localhost',
  port: parseInt(process.env.DATABASE_PORT || '5432', 10),
  username: process.env.DATABASE_USER || 'postgres',
  password: process.env.DATABASE_PASSWORD || 'postgres',
  database: process.env.DATABASE_NAME || 'claw_friend',

  // Entities: Use compiled JS in production, TS in development
  entities: isScheduler
    ? ['dist/database/entities/*.entity.js']
    : ['src/database/entities/*.entity.ts'],

  // Migrations: Use compiled JS in production, TS in development
  migrations: isScheduler ? ['dist/database/migrations/*.js'] : ['src/database/migrations/*.ts'],

  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});
