import express, { Application, Request, Response } from 'express';
import walletApiRoutes from './routes/walletApiRoutes';

const app: Application = express();
app.use(express.json());

app.use('/api/wallet', walletApiRoutes);

// health check for load balancer or ops
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'wallet' });
});

app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});

export default app;
