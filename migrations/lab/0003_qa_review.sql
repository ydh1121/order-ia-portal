-- Isolated QA identities only. No credential or case grants a product session.
CREATE TABLE IF NOT EXISTS qa_pin (
 actor TEXT PRIMARY KEY, salt TEXT NOT NULL, verifier TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0, retry INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS qa_review_meter (
 period TEXT PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0, pending INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS qa_review_case (
 id TEXT PRIMARY KEY, actor TEXT NOT NULL, kind TEXT NOT NULL, created INTEGER NOT NULL,
 state TEXT NOT NULL, details TEXT NOT NULL, pages INTEGER NOT NULL, tokens INTEGER NOT NULL DEFAULT 0,
 memo TEXT NOT NULL DEFAULT '', revision INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS qa_review_by_actor ON qa_review_case(actor,created DESC);
