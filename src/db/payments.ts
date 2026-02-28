import { RowDataPacket } from 'mysql2';
import { pool } from './pool';
import { Payment, PaymentStatus, CreatePaymentInput } from '../types/payment';
import { randomUUID } from 'crypto';

export async function createPayment(input: CreatePaymentInput): Promise<Payment> {
  const id = randomUUID();
  await pool.execute(
    `INSERT INTO payments
       (id, status, amount_wei, sender_address, recipient_address, source_chain_id, destination_chain_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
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
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM payments WHERE id = ?', [id]);
  return rows[0] as Payment;
}

export async function getPaymentById(id: string): Promise<Payment | null> {
  const [rows] = await pool.execute<RowDataPacket[]>('SELECT * FROM payments WHERE id = ?', [id]);
  return (rows[0] as Payment) ?? null;
}

/**
 * @param id             Payment UUID
 * @param status         New status
 * @param txHash         Primary tx hash to set (source or destination)
 * @param contractTxHash Optional contract record tx hash (Day 2)
 * @param field          Which tx hash column to update
 */
export async function updatePaymentStatus(
  id: string,
  status: PaymentStatus,
  txHash?: string,
  contractTxHash?: string,
  field: 'source_tx_hash' | 'destination_tx_hash' = 'source_tx_hash',
): Promise<void> {
  await pool.execute(
    `UPDATE payments
     SET status = ?,
         ${field} = COALESCE(?, ${field}),
         contract_tx_hash = COALESCE(?, contract_tx_hash),
         updated_at = NOW()
     WHERE id = ?`,
    [status, txHash ?? null, contractTxHash ?? null, id],
  );
}
