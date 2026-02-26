import express from 'express';
import { config } from './config';
import { connectDb } from './db/pool';
import { paymentsRouter } from './api/payments';

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/payments', paymentsRouter);

async function main(): Promise<void> {
  await connectDb();
  app.listen(config.port, () => {
    console.log(`[Server] Listening on port ${config.port} (${config.nodeEnv})`);
  });
}

main().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
