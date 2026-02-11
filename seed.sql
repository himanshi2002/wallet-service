-- Seed script for Internal Wallet Service
-- Run after migrations. Usage: psql $DATABASE_URL -f seed.sql
-- Or use: npm run db:seed (runs TypeScript seed that uses same data)

-- Asset types
INSERT INTO asset_types (id, code, name) VALUES
  (gen_random_uuid(), 'gold_coins', 'Gold Coins'),
  (gen_random_uuid(), 'diamonds', 'Diamonds'),
  (gen_random_uuid(), 'loyalty_points', 'Loyalty Points')
ON CONFLICT (code) DO NOTHING;

-- System Treasury wallet
INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), 'system', 'treasury')
ON CONFLICT (owner_type, owner_id) DO NOTHING;

-- User wallets and initial balances (via ledger)
-- User 1: user-001
INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), 'user', 'user-001')
ON CONFLICT (owner_type, owner_id) DO NOTHING;

-- User 2: user-002
INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), 'user', 'user-002')
ON CONFLICT (owner_type, owner_id) DO NOTHING;

-- Initial balances: credit user wallets from treasury (double-entry)
-- We need to do this in app/seed script because we need wallet and asset UUIDs.
-- Run: npm run db:seed
-- Or run migrations first then: node -e "
--   const { Pool } = require('pg');
--   const pool = new Pool({ connectionString: process.env.DATABASE_URL });
--   (async () => {
--     const client = await pool.connect();
--     const at = (await client.query(\"SELECT id, code FROM asset_types\")).rows;
--     const w = (await client.query(\"SELECT id, owner_id FROM wallets WHERE owner_type IN ('user','system')\")).rows;
--     const treasury = w.find(r => r.owner_id === 'treasury');
--     for (const user of w.filter(r => r.owner_type === 'user')) { ... }
--   })();
-- "
-- So for repeatability we recommend: npm run db:migrate && npm run db:seed
