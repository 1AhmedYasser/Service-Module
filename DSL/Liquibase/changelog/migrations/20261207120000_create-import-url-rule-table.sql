CREATE TABLE IF NOT EXISTS import_url_rule (
  id BIGSERIAL PRIMARY KEY,
  url TEXT NOT NULL UNIQUE CHECK (BTRIM(url) <> ''),
  rule_type TEXT NOT NULL CHECK (rule_type IN ('ALLOWED', 'BLOCKED')),
  reason TEXT NOT NULL CHECK (BTRIM(reason) <> ''),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
