CREATE TABLE IF NOT EXISTS order_recovery_challenge (
  handle TEXT PRIMARY KEY,
  purpose TEXT NOT NULL CHECK (purpose IN ('register','recover','social')),
  challenge TEXT NOT NULL,
  actor_id TEXT,
  rate_actor_id TEXT,
  expires_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS order_recovery_challenge_expiry ON order_recovery_challenge(expires_ms);

CREATE TABLE IF NOT EXISTS order_recovery_credential (
  credential_id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  user_handle TEXT NOT NULL,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL,
  masked_email TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS order_recovery_actor ON order_recovery_credential(actor_id);
