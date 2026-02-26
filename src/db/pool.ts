import mysql from 'mysql2/promise';
import { config } from '../config';

export const pool = mysql.createPool(config.databaseUrl);

export async function connectDb(): Promise<void> {
  const conn = await pool.getConnection();
  console.log('[DB] Connected to MySQL');
  conn.release();
}
