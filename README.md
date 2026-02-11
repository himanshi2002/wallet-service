# Internal Wallet Service

A high-integrity wallet service for application-specific credits (e.g. Gold Coins, Loyalty Points). Supports top-up (purchase), bonus (incentive), and spend flows with **double-entry ledger**, **idempotency**, and **concurrency-safe** behaviour.

---

## Quick Start

### Option 1: Docker (recommended)

```bash
docker compose up --build
```

- **Database**: PostgreSQL on `localhost:5432` (user `postgres`, password `postgres`, db `wallet_db`)
- **App**: http://localhost:3000
- Migrations and seed run automatically before the app starts.

### Option 2: Local Node + existing PostgreSQL

1. Create a database:
   ```bash
   createdb wallet_db
   ```
2. Set env and install:
   ```bash
   cp .env.example .env
   # Edit .env: DATABASE_URL=postgresql://postgres:postgres@localhost:5432/wallet_db
   npm install
   ```
3. Migrate and seed:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Run the app:
   ```bash
   npm run dev
   ```

### Option 3: Setup script (Linux/macOS)

With PostgreSQL running and `DATABASE_URL` set (or default):

```bash
chmod +x setup.sh
./setup.sh
npm run dev
```

---

## Database and seed

- **Migrations**: `migrations/001_initial_schema.sql` (also run via `npm run db:migrate`).
- **Seed**: `npm run db:seed` or `src/scripts/seedDatabase.ts`:
  - **Asset types**: `gold_coins`, `diamonds`, `loyalty_points`
  - **System wallet**: Treasury (`owner_id = 'treasury'`)
  - **Users**: `user-001` (100 Gold Coins, 50 Diamonds), `user-002` (200 Gold Coins, 500 Loyalty Points)

---

## API Endpoints

Base path: `/api/wallet`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/topup` | User purchases credits (assume payment already taken). Requires `Idempotency-Key` header. |
| POST | `/bonus` | System grants free credits (e.g. referral). Requires `Idempotency-Key` header. |
| POST | `/spend` | User spends credits in-app. Requires `Idempotency-Key` header. |
| GET | `/users/:userId/balance?asset_type=<code>` | Balance for one asset. |
| GET | `/users/:userId/balances` | All balances for the user. |
| GET | `/health` | Health check (root). |

### Request bodies

- **Top-up**: `{ "user_id": "user-001", "asset_type_code": "gold_coins", "amount": 50 }`
- **Bonus**: same as top-up; optional `reason`.
- **Spend**: same; optional `description`.

### Example

```bash
# Balance
curl "http://localhost:3000/api/wallet/users/user-001/balance?asset_type=gold_coins"

# Top-up (use a unique Idempotency-Key per logical operation)
curl -X POST http://localhost:3000/api/wallet/topup \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: topup-$(date +%s)" \
  -d '{"user_id":"user-001","asset_type_code":"gold_coins","amount":25}'

# Spend
curl -X POST http://localhost:3000/api/wallet/spend \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: spend-$(date +%s)" \
  -d '{"user_id":"user-001","asset_type_code":"gold_coins","amount":10}'
```

---

## Technology choices

- **Node.js + TypeScript + Express**: Fast to develop, good ecosystem, type safety.
- **PostgreSQL**: ACID, robust locking, and numeric precision for money-like balances.
- **Double-entry ledger**: Every movement is two entries (debit one wallet, credit another); balances are derived from the ledger for auditability and consistency.
- **Idempotency**: `Idempotency-Key` header; first request is executed and response stored; duplicates return the same response without re-applying.
- **Concurrency**: Wallets involved in a transaction are locked in a **fixed order** (by `wallet.id` ASC) with `SELECT ... FOR UPDATE` inside a single DB transaction, avoiding deadlocks under high load.

---

## Concurrency and deadlock avoidance

- All balance-changing operations run in a **single database transaction** (`BEGIN` … `COMMIT`/`ROLLBACK`).
- Wallets involved in the operation are locked with `SELECT ... FOR UPDATE` in **ascending `id` order**. So for any two transactions touching overlapping wallets, both acquire locks in the same order and do not deadlock.
- Balances are never updated in place; they are computed from `ledger_entries`. This keeps a full audit trail and avoids lost updates under concurrency.

---

## Ledger design (double-entry)

- **asset_types**: Defines currencies (e.g. Gold Coins, Loyalty Points).
- **wallets**: One per user or system account (e.g. Treasury).
- **transactions**: One row per logical operation (topup/bonus/spend), optional `idempotency_key`.
- **ledger_entries**: Two rows per transaction—positive amount (credit) to one wallet, negative (debit) to another; sum per transaction is zero.
- Balance = `SUM(amount)` for that wallet and asset. No separate balance column is updated; the ledger is the source of truth.

---

## Project structure

```
├── migrations/          # SQL schema
├── src/
│   ├── config/          # DB pool
│   ├── controllers/     # HTTP handlers
│   ├── repositories/    # DB access (wallets, ledger, idempotency)
│   ├── routes/
│   ├── scripts/         # applyDatabaseMigrations.ts, seedDatabase.ts
│   ├── services/        # walletTransactionService (topup, bonus, spend)
│   ├── types/
│   ├── app.ts
│   └── server.ts
├── Dockerfile
├── docker-compose.yml
├── setup.sh
└── seed.sql              # Reference; actual seed via npm run db:seed
```

---

## License

ISC
