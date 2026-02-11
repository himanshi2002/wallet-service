import { Pool, PoolClient } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// postgres connection pool for the wallet service
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/wallet_db',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// get a client from the pool for transactional work
export async function getClient(): Promise<PoolClient> {
  return pool.connect();
}

// run a single query and release the client
export async function query<T = unknown>(text: string, params?: unknown[]): Promise<T> {
  const client = await pool.connect();
  try {
    const result = await client.query(text, params);
    return result as T;
  } finally {
    client.release();
  }
}

export { pool };
export default pool;
