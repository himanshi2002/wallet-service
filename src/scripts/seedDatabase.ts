import { getClient } from '../config/databaseConnection';

const ASSET_TYPES = [
  { code: 'gold_coins', name: 'Gold Coins' },
  { code: 'diamonds', name: 'Diamonds' },
  { code: 'loyalty_points', name: 'Loyalty Points' },
];

const SYSTEM_TREASURY_ID = 'treasury';
const USERS = [
  { user_id: 'user-001', initial_balances: [{ asset: 'gold_coins', amount: '100.0000' }, { asset: 'diamonds', amount: '50.0000' }] },
  { user_id: 'user-002', initial_balances: [{ asset: 'gold_coins', amount: '200.0000' }, { asset: 'loyalty_points', amount: '500.0000' }] },
];

// seed asset types, system treasury, and two users with initial balances
async function seed() {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    for (const { code, name } of ASSET_TYPES) {
      await client.query(
        `INSERT INTO asset_types (id, code, name) VALUES (gen_random_uuid(), $1, $2) ON CONFLICT (code) DO NOTHING`,
        [code, name]
      );
    }

    await client.query(
      `INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), 'system', $1) ON CONFLICT (owner_type, owner_id) DO NOTHING`,
      [SYSTEM_TREASURY_ID]
    );

    const treasuryWallet = (await client.query(
      `SELECT id FROM wallets WHERE owner_type = 'system' AND owner_id = $1`,
      [SYSTEM_TREASURY_ID]
    )).rows[0];
    if (!treasuryWallet) throw new Error('Treasury wallet not created');

    for (const u of USERS) {
      await client.query(
        `INSERT INTO wallets (id, owner_type, owner_id) VALUES (gen_random_uuid(), 'user', $1) ON CONFLICT (owner_type, owner_id) DO NOTHING`,
        [u.user_id]
      );
      const userWallet = (await client.query(
        `SELECT id FROM wallets WHERE owner_type = 'user' AND owner_id = $1`,
        [u.user_id]
      )).rows[0];
      if (!userWallet) throw new Error(`User wallet not created: ${u.user_id}`);

      for (const bal of u.initial_balances) {
        const asset = (await client.query('SELECT id FROM asset_types WHERE code = $1', [bal.asset])).rows[0];
        if (!asset) continue;
        const txId = (await client.query(
          `INSERT INTO transactions (id, type, idempotency_key) VALUES (gen_random_uuid(), 'bonus', $1) RETURNING id`,
          [`seed-${u.user_id}-${bal.asset}`]
        )).rows[0].id;
        await client.query(
          `INSERT INTO ledger_entries (id, transaction_id, wallet_id, asset_type_id, amount) VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
          [txId, userWallet.id, asset.id, bal.amount]
        );
        await client.query(
          `INSERT INTO ledger_entries (id, transaction_id, wallet_id, asset_type_id, amount) VALUES (gen_random_uuid(), $1, $2, $3, $4)`,
          [txId, treasuryWallet.id, asset.id, `-${bal.amount}`]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Seed completed: asset types, treasury, 2 users with initial balances.');
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
