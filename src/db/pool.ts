import { Pool } from 'pg';
import { config } from '../config';

export const pool = new Pool({
  connectionString: config.databaseUrl,
});

export async function connectDb(): Promise<void> {
  const client = await pool.connect();
  console.log('[DB] Connected to PostgreSQL');
  client.release();
}
