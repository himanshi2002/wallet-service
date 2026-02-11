// shared types for wallet api and ledger
export type TransactionType = 'topup' | 'bonus' | 'spend';
export type OwnerType = 'user' | 'system';

export interface AssetType {
  id: string;
  code: string;
  name: string;
}

export interface Wallet {
  id: string;
  owner_type: OwnerType;
  owner_id: string;
  created_at: Date;
}

export interface LedgerEntry {
  id: string;
  transaction_id: string;
  wallet_id: string;
  asset_type_id: string;
  amount: string; // numeric as string to avoid float issues
  created_at: Date;
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  idempotency_key: string | null;
  created_at: Date;
}

export interface IdempotencyRecord {
  idempotency_key: string;
  response: object;
  created_at: Date;
}

export interface TopUpRequest {
  user_id: string;
  asset_type_code: string;
  amount: number;
  idempotency_key: string;
  reference?: string;
}

export interface BonusRequest {
  user_id: string;
  asset_type_code: string;
  amount: number;
  idempotency_key: string;
  reason?: string;
}

export interface SpendRequest {
  user_id: string;
  asset_type_code: string;
  amount: number;
  idempotency_key: string;
  description?: string;
}
