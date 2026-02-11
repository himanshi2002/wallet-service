import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { getClient } from '../config/databaseConnection';

const MIGRATIONS_DIR = join(__dirname, '../../migrations');

// apply all sql migration files in order, skip already applied
async function runMigrations() {
  const client = await getClient();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        name VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const files = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      const name = file;
      const { rows } = await client.query('SELECT 1 FROM _migrations WHERE name = $1', [name]);
      if (rows.length > 0) {
        console.log('Skip (already applied):', name);
        continue;
      }
      const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf-8');
      await client.query(sql);
      await client.query('INSERT INTO _migrations (name) VALUES ($1)', [name]);
      console.log('Applied:', name);
    }
    console.log('Migrations done.');
  } finally {
    client.release();
  }
  process.exit(0);
}

runMigrations().catch((err) => {
  console.error(err);
  process.exit(1);
});
