-- Internal Wallet Service - Double-entry ledger schema
-- Run with: psql $DATABASE_URL -f migrations/001_initial_schema.sql

-- Asset types (e.g. Gold Coins, Diamonds, Loyalty Points)
CREATE TABLE IF NOT EXISTS asset_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Wallets: one per owner (user or system). owner_id = user uuid or 'treasury' etc.
CREATE TABLE IF NOT EXISTS wallets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type VARCHAR(20) NOT NULL CHECK (owner_type IN ('user', 'system')),
  owner_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(owner_type, owner_id)
);

-- Transactions: one row per logical transaction (for idempotency and audit)
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(20) NOT NULL CHECK (type IN ('topup', 'bonus', 'spend')),
  idempotency_key VARCHAR(255) UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Double-entry ledger: each transaction has two entries (debit one wallet, credit another)
-- amount: positive = credit to wallet, negative = debit. Sum per transaction = 0.
CREATE TABLE IF NOT EXISTS ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
  asset_type_id UUID NOT NULL REFERENCES asset_types(id) ON DELETE RESTRICT,
  amount NUMERIC(20, 4) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_wallet_asset ON ledger_entries(wallet_id, asset_type_id);
CREATE INDEX IF NOT EXISTS idx_ledger_transaction ON ledger_entries(transaction_id);
CREATE INDEX IF NOT EXISTS idx_transactions_idempotency ON transactions(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- Idempotency response cache (return same response for duplicate key)
CREATE TABLE IF NOT EXISTS idempotency_keys (
  idempotency_key VARCHAR(255) PRIMARY KEY,
  response JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Balance = sum(amount) per wallet + asset_type. This view is for read-only balance checks.
CREATE OR REPLACE VIEW wallet_balances AS
SELECT
  le.wallet_id,
  le.asset_type_id,
  at.code AS asset_type_code,
  SUM(le.amount) AS balance
FROM ledger_entries le
JOIN asset_types at ON at.id = le.asset_type_id
GROUP BY le.wallet_id, le.asset_type_id, at.code;
