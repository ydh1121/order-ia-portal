CREATE TABLE IF NOT EXISTS order_recovery_attempt (
  scope_hash TEXT NOT NULL,
  occurred_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_recovery_window ON order_recovery_attempt(scope_hash, occurred_ms);
CREATE INDEX IF NOT EXISTS order_recovery_expiry ON order_recovery_attempt(occurred_ms);
