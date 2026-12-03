-- D1 retains opaque submission receipts. Private reviewer storage holds only
-- the two extracted business fields. Original images and emails are never saved.
CREATE TABLE IF NOT EXISTS order_recovery_document (
 id TEXT PRIMARY KEY,
 scope_key TEXT NOT NULL,
 request_key TEXT NOT NULL,
 document_digest TEXT NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('processing','unreadable','failed','pending','closed','rejected')),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 reviewer TEXT,
 UNIQUE(scope_key,request_key)
);
CREATE INDEX IF NOT EXISTS order_recovery_document_queue ON order_recovery_document(state,created_at);
CREATE INDEX IF NOT EXISTS order_recovery_document_budget ON order_recovery_document(created_at);
