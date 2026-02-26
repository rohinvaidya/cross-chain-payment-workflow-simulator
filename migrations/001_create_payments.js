'use strict';

exports.up = async (conn) => {
  await conn.execute(`
    CREATE TABLE payments (
      id                   CHAR(36)                                              NOT NULL PRIMARY KEY,
      status               ENUM('INITIATED','CONFIRMED','SETTLED','FAILED')      NOT NULL DEFAULT 'INITIATED',
      amount_wei           DECIMAL(65,0)                                         NOT NULL,
      sender_address       VARCHAR(42)                                           NOT NULL,
      recipient_address    VARCHAR(42)                                           NOT NULL,
      source_tx_hash       VARCHAR(66),
      destination_tx_hash  VARCHAR(66),
      source_chain_id      INT                                                   NOT NULL,
      destination_chain_id INT                                                   NOT NULL,
      created_at           DATETIME(3)                                           NOT NULL DEFAULT NOW(3),
      updated_at           DATETIME(3)                                           NOT NULL DEFAULT NOW(3) ON UPDATE NOW(3)
    )
  `);
  await conn.execute('CREATE INDEX idx_payments_status ON payments (status)');
  await conn.execute('CREATE INDEX idx_payments_sender ON payments (sender_address)');
};

exports.down = async (conn) => {
  await conn.execute('DROP TABLE IF EXISTS payments');
};
