import { PoolClient } from 'pg';
import { v4 as uuidv4 } from 'uuid';

// consistent lock order to avoid deadlocks when locking multiple wallets
const WALLET_LOCK_ORDER = 'ORDER BY id ASC';

// insert or get existing wallet by owner type and id
export async function getOrCreateWallet(
  client: PoolClient,
  ownerType: 'user' | 'system',
  ownerId: string
): Promise<{ id: string }> {
  const { rows } = await client.query(
    `INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), $1, $2)
     ON CONFLICT (owner_type, owner_id) DO UPDATE SET owner_type = wallets.owner_type
     RETURNING id`,
    [ownerType, ownerId]
  );
  return { id: rows[0].id };
}

// lock wallets by id in ascending order to prevent deadlocks, returns wallet ids in same order
export async function lockWalletsForUpdate(
  client: PoolClient,
  walletIds: string[]
): Promise<{ id: string }[]> {
  if (walletIds.length === 0) return [];
  const uniqueIds = [...new Set(walletIds)].sort();
  const placeholders = uniqueIds.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await client.query(
    `SELECT id FROM wallets WHERE id IN (${placeholders}) ${WALLET_LOCK_ORDER} FOR UPDATE`,
    uniqueIds
  );
  return rows;
}

// find wallet by owner type and owner id
export async function getWalletByOwner(
  client: PoolClient,
  ownerType: 'user' | 'system',
  ownerId: string
): Promise<{ id: string } | null> {
  const { rows } = await client.query(
    'SELECT id FROM wallets WHERE owner_type = $1 AND owner_id = $2',
    [ownerType, ownerId]
  );
  return rows[0] ? { id: rows[0].id } : null;
}

// get current balance for a wallet and asset type from ledger
export async function getBalance(
  client: PoolClient,
  walletId: string,
  assetTypeId: string
): Promise<{ balance: string } | null> {
  const { rows } = await client.query(
    `SELECT COALESCE(SUM(amount), 0)::text AS balance FROM ledger_entries WHERE wallet_id = $1 AND asset_type_id = $2`,
    [walletId, assetTypeId]
  );
  return rows[0] ? { balance: rows[0].balance } : null;
}

// get asset type id by code
export async function getAssetTypeByCode(client: PoolClient, code: string): Promise<{ id: string } | null> {
  const { rows } = await client.query('SELECT id FROM asset_types WHERE code = $1', [code]);
  return rows[0] ? { id: rows[0].id } : null;
}

// insert a transaction row and return its id
export async function insertTransaction(
  client: PoolClient,
  type: 'topup' | 'bonus' | 'spend',
  idempotencyKey: string | null
): Promise<string> {
  const id = uuidv4();
  await client.query(
    'INSERT INTO transactions (id, type, idempotency_key) VALUES ($1, $2, $3)',
    [id, type, idempotencyKey]
  );
  return id;
}

// insert one ledger entry (credit or debit) for a transaction
export async function insertLedgerEntry(
  client: PoolClient,
  transactionId: string,
  walletId: string,
  assetTypeId: string,
  amount: string
): Promise<void> {
  await client.query(
    `INSERT INTO ledger_entries (id, transaction_id, wallet_id, asset_type_id, amount)
     VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
    [transactionId, walletId, assetTypeId, amount]
  );
}

// find transaction by idempotency key if it was already created
export async function findTransactionByIdempotencyKey(
  client: PoolClient,
  idempotencyKey: string
): Promise<{ id: string; type: string } | null> {
  const { rows } = await client.query(
    'SELECT id, type FROM transactions WHERE idempotency_key = $1',
    [idempotencyKey]
  );
  return rows[0] || null;
}

// get cached response for an idempotency key
export async function getIdempotencyResponse(
  client: PoolClient,
  idempotencyKey: string
): Promise<object | null> {
  const { rows } = await client.query(
    'SELECT response FROM idempotency_keys WHERE idempotency_key = $1',
    [idempotencyKey]
  );
  return rows[0] ? rows[0].response : null;
}

// store response for an idempotency key so duplicate requests get same response
export async function saveIdempotencyResponse(
  client: PoolClient,
  idempotencyKey: string,
  response: object
): Promise<void> {
  await client.query(
    'INSERT INTO idempotency_keys (idempotency_key, response) VALUES ($1, $2) ON CONFLICT (idempotency_key) DO NOTHING',
    [idempotencyKey, JSON.stringify(response)]
  );
}
