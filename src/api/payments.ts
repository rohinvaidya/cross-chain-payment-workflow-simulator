import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { createPayment, updatePaymentStatus, getPaymentById } from '../db/payments';
import { submitSourceTransaction } from '../chain/provider';
import { recordPaymentOnChain } from '../chain/contract';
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

  // Respond immediately with INITIATED — pipeline runs async
  res.status(202).json(payment);

  void runPaymentPipeline(
    payment.id,
    parsed.data.senderAddress,
    parsed.data.recipientAddress,
    parsed.data.amountWei,
  );
});

// GET /payments/:id — check status
paymentsRouter.get('/:id', async (req: Request, res: Response) => {
  const payment = await getPaymentById(req.params['id'] ?? '');
  if (!payment) return res.status(404).json({ error: 'Payment not found' });
  return res.json(payment);
});

async function runPaymentPipeline(
  paymentId: string,
  senderAddress: string,
  recipientAddress: string,
  amountWei: string,
): Promise<void> {
  try {
    // Step 1: Submit ETH transfer on Sepolia
    const sourceTxHash = await submitSourceTransaction(recipientAddress, amountWei);

    // Step 2: Record payment on PaymentRecorder contract (emits PaymentReceived)
    const contractTxHash = await recordPaymentOnChain(paymentId, senderAddress, amountWei);

    // Step 3: Mark CONFIRMED (both transfer + contract record confirmed)
    await updatePaymentStatus(
      paymentId,
      PaymentStatus.CONFIRMED,
      sourceTxHash,
      contractTxHash,
      'source_tx_hash',
    );

    // Step 4: Simulate cross-chain settlement on Base Sepolia
    const destTxHash = await simulateSettlement(recipientAddress, amountWei);

    // Step 5: Mark SETTLED
    await updatePaymentStatus(
      paymentId,
      PaymentStatus.SETTLED,
      destTxHash,
      undefined,
      'destination_tx_hash',
    );
  } catch (err) {
    console.error(`[Pipeline] Payment ${paymentId} failed:`, err);
    await updatePaymentStatus(paymentId, PaymentStatus.FAILED);
  }
}
