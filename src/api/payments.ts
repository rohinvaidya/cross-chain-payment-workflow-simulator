import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { createPayment, updatePaymentStatus, getPaymentById } from '../db/payments';
import { submitSourceTransaction } from '../chain/provider';
import { simulateSettlement } from '../settlement/simulate';
import { PaymentStatus } from '../types/payment';

export const paymentsRouter = Router();

const CreatePaymentSchema = z.object({
  amountWei: z.string().regex(/^\d+$/, 'Must be a numeric string'),
  senderAddress: z.string().startsWith('0x'),
  recipientAddress: z.string().startsWith('0x'),
});

// POST /payments — initiate a new payment
paymentsRouter.post('/', async (req: Request, res: Response) => {
  const parsed = CreatePaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const payment = await createPayment(parsed.data);

  // Kick off async pipeline — respond immediately with INITIATED state
  res.status(202).json(payment);

  void runPaymentPipeline(payment.id, parsed.data.recipientAddress, parsed.data.amountWei);
});

// GET /payments/:id — check status
paymentsRouter.get('/:id', async (req: Request, res: Response) => {
  const payment = await getPaymentById(req.params['id'] ?? '');
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  return res.json(payment);
});

async function runPaymentPipeline(
  paymentId: string,
  recipientAddress: string,
  amountWei: string,
): Promise<void> {
  try {
    // Step 1: Submit on source chain (Sepolia)
    const sourceTxHash = await submitSourceTransaction(recipientAddress, amountWei);

    // Step 2: Mark CONFIRMED
    await updatePaymentStatus(paymentId, PaymentStatus.CONFIRMED, sourceTxHash, 'source_tx_hash');

    // Step 3: Simulate cross-chain settlement (Base Sepolia)
    const destTxHash = await simulateSettlement(recipientAddress, amountWei);

    // Step 4: Mark SETTLED
    await updatePaymentStatus(paymentId, PaymentStatus.SETTLED, destTxHash, 'destination_tx_hash');
  } catch (err) {
    console.error(`[Pipeline] Payment ${paymentId} failed:`, err);
    await updatePaymentStatus(paymentId, PaymentStatus.FAILED);
  }
}
