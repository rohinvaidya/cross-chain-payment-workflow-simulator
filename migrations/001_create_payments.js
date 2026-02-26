exports.up = (pgm) => {
  pgm.createType('payment_status', ['INITIATED', 'CONFIRMED', 'SETTLED', 'FAILED']);

  pgm.createTable('payments', {
    id: { type: 'uuid', primaryKey: true },
    status: { type: 'payment_status', notNull: true, default: 'INITIATED' },
    amount_wei: { type: 'numeric(78,0)', notNull: true },
    sender_address: { type: 'varchar(42)', notNull: true },
    recipient_address: { type: 'varchar(42)', notNull: true },
    source_tx_hash: { type: 'varchar(66)' },
    destination_tx_hash: { type: 'varchar(66)' },
    source_chain_id: { type: 'integer', notNull: true },
    destination_chain_id: { type: 'integer', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
  });

  pgm.createIndex('payments', 'status');
  pgm.createIndex('payments', 'sender_address');
};

exports.down = (pgm) => {
  pgm.dropTable('payments');
  pgm.dropType('payment_status');
};
