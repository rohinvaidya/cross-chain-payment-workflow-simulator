/**
 * Migration 002: Add contract_tx_hash column to payments table.
 *
 * Records the Sepolia tx hash from PaymentRecorder.recordPayment().
 */

exports.up = async (db) => {
  await db.query(`
    ALTER TABLE payments
    ADD COLUMN contract_tx_hash VARCHAR(66) NULL AFTER source_tx_hash,
    ADD COLUMN contract_address VARCHAR(42) NULL AFTER contract_tx_hash
  `);
};

exports.down = async (db) => {
  await db.query(`
    ALTER TABLE payments
    DROP COLUMN contract_tx_hash,
    DROP COLUMN contract_address
  `);
};
