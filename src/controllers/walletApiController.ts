import { Request, Response } from 'express';
import * as walletTransactionService from '../services/walletTransactionService';

// handle wallet top-up (purchase) request
export async function topUp(req: Request, res: Response): Promise<void> {
  const idempotencyKey = req.headers['idempotency-key'] as string;
  if (!idempotencyKey?.trim()) {
    res.status(400).json({ error: 'Idempotency-Key header is required' });
    return;
  }
  const { user_id, asset_type_code, amount, reference } = req.body;
  if (!user_id || !asset_type_code || amount == null) {
    res.status(400).json({ error: 'user_id, asset_type_code, and amount are required' });
    return;
  }
  try {
    const result = await walletTransactionService.topUp({
      user_id: String(user_id),
      asset_type_code: String(asset_type_code),
      amount: Number(amount),
      idempotency_key: idempotencyKey.trim(),
      reference,
    });
    res.status(200).json(result);
  } catch (e: unknown) {
    const err = e as Error;
    if (err.message?.includes('not found')) res.status(404).json({ error: err.message });
    else res.status(500).json({ error: err.message || 'Internal server error' });
  }
}

// handle bonus (incentive) request
export async function bonus(req: Request, res: Response): Promise<void> {
  const idempotencyKey = req.headers['idempotency-key'] as string;
  if (!idempotencyKey?.trim()) {
    res.status(400).json({ error: 'Idempotency-Key header is required' });
    return;
  }
  const { user_id, asset_type_code, amount, reason } = req.body;
  if (!user_id || !asset_type_code || amount == null) {
    res.status(400).json({ error: 'user_id, asset_type_code, and amount are required' });
    return;
  }
  try {
    const result = await walletTransactionService.bonus({
      user_id: String(user_id),
      asset_type_code: String(asset_type_code),
      amount: Number(amount),
      idempotency_key: idempotencyKey.trim(),
      reason,
    });
    res.status(200).json(result);
  } catch (e: unknown) {
    const err = e as Error;
    if (err.message?.includes('not found')) res.status(404).json({ error: err.message });
    else res.status(500).json({ error: err.message || 'Internal server error' });
  }
}

// handle spend request
export async function spend(req: Request, res: Response): Promise<void> {
  const idempotencyKey = req.headers['idempotency-key'] as string;
  if (!idempotencyKey?.trim()) {
    res.status(400).json({ error: 'Idempotency-Key header is required' });
    return;
  }
  const { user_id, asset_type_code, amount, description } = req.body;
  if (!user_id || !asset_type_code || amount == null) {
    res.status(400).json({ error: 'user_id, asset_type_code, and amount are required' });
    return;
  }
  try {
    const result = await walletTransactionService.spend({
      user_id: String(user_id),
      asset_type_code: String(asset_type_code),
      amount: Number(amount),
      idempotency_key: idempotencyKey.trim(),
      description,
    });
    res.status(200).json(result);
  } catch (e: unknown) {
    const err = e as Error;
    if (err.message?.includes('not found')) res.status(404).json({ error: err.message });
    if (err.message?.includes('Insufficient balance')) res.status(422).json({ error: err.message });
    else res.status(500).json({ error: err.message || 'Internal server error' });
  }
}

// get single asset balance for a user
export async function getBalance(req: Request, res: Response): Promise<void> {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  const assetTypeCode = req.query.asset_type;
  const code = String(Array.isArray(assetTypeCode) ? assetTypeCode[0] : assetTypeCode ?? '').trim();
  if (!userId || !code) {
    res.status(400).json({ error: 'userId and query asset_type are required' });
    return;
  }
  try {
    const result = await walletTransactionService.getBalance(userId, code);
    res.status(200).json(result);
  } catch (e: unknown) {
    const err = e as Error;
    if (err.message?.includes('not found')) res.status(404).json({ error: err.message });
    else res.status(500).json({ error: err.message || 'Internal server error' });
  }
}

// get all balances for a user
export async function getAllBalances(req: Request, res: Response): Promise<void> {
  const userId = Array.isArray(req.params.userId) ? req.params.userId[0] : req.params.userId;
  if (!userId) {
    res.status(400).json({ error: 'userId is required' });
    return;
  }
  try {
    const result = await walletTransactionService.getAllBalances(userId);
    res.status(200).json(result);
  } catch (e: unknown) {
    const err = e as Error;
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
