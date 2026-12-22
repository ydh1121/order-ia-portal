-- ORDER_LAB_DB only. These tables stay outside run snapshots and restores.
CREATE TABLE IF NOT EXISTS qa_device_credential (
  credential_id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS qa_device_actor ON qa_device_credential(actor_id);

-- Shared challenge/rate helpers operate on this isolated binding.
CREATE TABLE IF NOT EXISTS order_recovery_challenge (
  handle TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('qa-register','qa-recover')),
  challenge TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  rate_actor_id TEXT NOT NULL,
  expires_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_recovery_challenge_expiry ON order_recovery_challenge(expires_ms);

CREATE TABLE IF NOT EXISTS order_recovery_attempt (
  scope_hash TEXT NOT NULL,
  occurred_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_recovery_window ON order_recovery_attempt(scope_hash, occurred_ms);
CREATE INDEX IF NOT EXISTS order_recovery_expiry ON order_recovery_attempt(occurred_ms);
