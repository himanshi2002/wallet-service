import { Router } from 'express';
import * as walletApiController from '../controllers/walletApiController';

// wallet api route definitions
const router = Router();

router.post('/topup', walletApiController.topUp);
router.post('/bonus', walletApiController.bonus);
router.post('/spend', walletApiController.spend);
router.get('/users/:userId/balance', walletApiController.getBalance);
router.get('/users/:userId/balances', walletApiController.getAllBalances);

export default router;
