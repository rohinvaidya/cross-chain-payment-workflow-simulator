import { pool } from './pool';
import { Payment, PaymentStatus, CreatePaymentInput } from '../types/payment';
import { randomUUID } from 'crypto';

export async function createPayment(input: CreatePaymentInput): Promise<Payment> {
  const id = randomUUID();
  const { rows } = await pool.query<Payment>(
    `INSERT INTO payments
       (id, status, amount_wei, sender_address, recipient_address, source_chain_id, destination_chain_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      id,
      PaymentStatus.INITIATED,
      input.amountWei,
      input.senderAddress,
      input.recipientAddress,
      11155111,
      84532,
    ],
  );
  return rows[0];
}

export async function getPaymentById(id: string): Promise<Payment | null> {
  const { rows } = await pool.query<Payment>('SELECT * FROM payments WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function updatePaymentStatus(
  id: string,
  status: PaymentStatus,
  txHash?: string,
  field: 'source_tx_hash' | 'destination_tx_hash' = 'source_tx_hash',
): Promise<void> {
  await pool.query(
    `UPDATE payments SET status = $1, ${field} = COALESCE($2, ${field}), updated_at = NOW() WHERE id = $3`,
    [status, txHash ?? null, id],
  );
}
