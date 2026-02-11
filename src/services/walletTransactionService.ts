import { getClient } from '../config/databaseConnection';
import * as repo from '../repositories/walletLedgerRepository';
import type { TopUpRequest, BonusRequest, SpendRequest } from '../types';

const SYSTEM_TREASURY_ID = 'treasury';

// normalize amount to 4 decimal string and ensure positive
function toDecimal(v: number): string {
  const s = Number(v).toFixed(4);
  if (Number(s) <= 0) throw new Error('Amount must be positive');
  return s;
}

// top-up: user buys credits, treasury debits and user wallet credits
export async function topUp(req: TopUpRequest) {
  const amount = toDecimal(req.amount);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const existing = await repo.getIdempotencyResponse(client, req.idempotency_key);
    if (existing) {
      await client.query('COMMIT');
      return existing as { transaction_id: string; balance: string };
    }

    const asset = await repo.getAssetTypeByCode(client, req.asset_type_code);
    if (!asset) throw new Error(`Asset type not found: ${req.asset_type_code}`);

    const [userWallet, treasuryWallet] = await Promise.all([
      repo.getOrCreateWallet(client, 'user', req.user_id),
      repo.getOrCreateWallet(client, 'system', SYSTEM_TREASURY_ID),
    ]);

    const walletIds = [userWallet.id, treasuryWallet.id].sort();
    await repo.lockWalletsForUpdate(client, walletIds);

    const txId = await repo.insertTransaction(client, 'topup', req.idempotency_key);
    await repo.insertLedgerEntry(client, txId, userWallet.id, asset.id, amount);
    await repo.insertLedgerEntry(client, txId, treasuryWallet.id, asset.id, `-${amount}`);

    const { rows: bal } = await client.query(
      'SELECT COALESCE(SUM(amount), 0)::text AS balance FROM ledger_entries WHERE wallet_id = $1 AND asset_type_id = $2',
      [userWallet.id, asset.id]
    );
    const response = {
      transaction_id: txId,
      balance: bal[0]?.balance ?? amount,
    };
    await repo.saveIdempotencyResponse(client, req.idempotency_key, response);
    await client.query('COMMIT');
    return response;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// bonus: system gives free credits, treasury is source and user wallet credits
export async function bonus(req: BonusRequest) {
  const amount = toDecimal(req.amount);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const existing = await repo.getIdempotencyResponse(client, req.idempotency_key);
    if (existing) {
      await client.query('COMMIT');
      return existing as { transaction_id: string; balance: string };
    }

    const asset = await repo.getAssetTypeByCode(client, req.asset_type_code);
    if (!asset) throw new Error(`Asset type not found: ${req.asset_type_code}`);

    const [userWallet, treasuryWallet] = await Promise.all([
      repo.getOrCreateWallet(client, 'user', req.user_id),
      repo.getOrCreateWallet(client, 'system', SYSTEM_TREASURY_ID),
    ]);

    const walletIds = [userWallet.id, treasuryWallet.id].sort();
    await repo.lockWalletsForUpdate(client, walletIds);

    const txId = await repo.insertTransaction(client, 'bonus', req.idempotency_key);
    await repo.insertLedgerEntry(client, txId, userWallet.id, asset.id, amount);
    await repo.insertLedgerEntry(client, txId, treasuryWallet.id, asset.id, `-${amount}`);

    const { rows: bal } = await client.query(
      'SELECT COALESCE(SUM(amount), 0)::text AS balance FROM ledger_entries WHERE wallet_id = $1 AND asset_type_id = $2',
      [userWallet.id, asset.id]
    );
    const response = {
      transaction_id: txId,
      balance: bal[0]?.balance ?? amount,
    };
    await repo.saveIdempotencyResponse(client, req.idempotency_key, response);
    await client.query('COMMIT');
    return response;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// spend: user spends credits, user wallet debits and treasury credits
export async function spend(req: SpendRequest) {
  const amount = toDecimal(req.amount);
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const existing = await repo.getIdempotencyResponse(client, req.idempotency_key);
    if (existing) {
      await client.query('COMMIT');
      return existing as { transaction_id: string; balance: string };
    }

    const asset = await repo.getAssetTypeByCode(client, req.asset_type_code);
    if (!asset) throw new Error(`Asset type not found: ${req.asset_type_code}`);

    const userWallet = await repo.getWalletByOwner(client, 'user', req.user_id);
    if (!userWallet) throw new Error(`Wallet not found for user: ${req.user_id}`);
    const treasuryWallet = await repo.getOrCreateWallet(client, 'system', SYSTEM_TREASURY_ID);

    const walletIds = [userWallet.id, treasuryWallet.id].sort();
    await repo.lockWalletsForUpdate(client, walletIds);

    const { rows: bal } = await client.query(
      'SELECT COALESCE(SUM(amount), 0)::numeric AS balance FROM ledger_entries WHERE wallet_id = $1 AND asset_type_id = $2',
      [userWallet.id, asset.id]
    );
    const currentBalance = parseFloat(bal[0]?.balance ?? '0');
    if (currentBalance < parseFloat(amount)) {
      throw new Error('Insufficient balance');
    }

    const txId = await repo.insertTransaction(client, 'spend', req.idempotency_key);
    await repo.insertLedgerEntry(client, txId, userWallet.id, asset.id, `-${amount}`);
    await repo.insertLedgerEntry(client, txId, treasuryWallet.id, asset.id, amount);

    const newBalance = (currentBalance - parseFloat(amount)).toFixed(4);
    const response = {
      transaction_id: txId,
      balance: newBalance,
    };
    await repo.saveIdempotencyResponse(client, req.idempotency_key, response);
    await client.query('COMMIT');
    return response;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// get balance for one asset type for a user
export async function getBalance(userId: string, assetTypeCode: string) {
  const client = await getClient();
  try {
    const wallet = await repo.getWalletByOwner(client, 'user', userId);
    if (!wallet) return { balance: '0', asset_type: assetTypeCode };
    const asset = await repo.getAssetTypeByCode(client, assetTypeCode);
    if (!asset) throw new Error(`Asset type not found: ${assetTypeCode}`);
    const result = await repo.getBalance(client, wallet.id, asset.id);
    return {
      balance: result?.balance ?? '0',
      asset_type: assetTypeCode,
    };
  } finally {
    client.release();
  }
}

// get all asset balances for a user
export async function getAllBalances(userId: string) {
  const client = await getClient();
  try {
    const wallet = await repo.getWalletByOwner(client, 'user', userId);
    if (!wallet) return { balances: [] };
    const { rows } = await client.query(
      `SELECT at.code AS asset_type_code, COALESCE(SUM(le.amount), 0)::text AS balance
       FROM asset_types at
       LEFT JOIN ledger_entries le ON le.asset_type_id = at.id AND le.wallet_id = $1
       GROUP BY at.id, at.code`,
      [wallet.id]
    );
    return {
      balances: rows.map((r) => ({ asset_type: r.asset_type_code, balance: r.balance })),
    };
  } finally {
    client.release();
  }
}
