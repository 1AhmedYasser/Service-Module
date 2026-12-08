CREATE TABLE IF NOT EXISTS import_review (
  id BIGSERIAL PRIMARY KEY,
  review_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  service_name TEXT NOT NULL,
  original_json TEXT NOT NULL,
  flow_data TEXT,
  dsl_content JSON,
  sub_services JSON NOT NULL DEFAULT '[]',
  structure_valid BOOLEAN NOT NULL,
  structure_error TEXT,
  structure_error_path JSON,
  detected_urls JSON NOT NULL DEFAULT '[]',
  detected_scripts JSON NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'BLOCKED')),
  decision_type TEXT CHECK (decision_type IN ('AUTOMATIC', 'MANUAL')),
  decision_code TEXT,
  decision_reason TEXT,
  decision_urls JSON,
  submitted_by TEXT NOT NULL,
  submitted_by_name TEXT,
  decided_by TEXT,
  decided_by_name TEXT,
  decided_at TIMESTAMPTZ,
  created_service_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((status = 'PENDING') = (decision_type IS NULL)),
  CHECK ((decision_type IS NULL) = (decided_at IS NULL)),
  CHECK (decision_type IS DISTINCT FROM 'MANUAL' OR BTRIM(COALESCE(decision_reason, '')) <> '')
);

CREATE INDEX IF NOT EXISTS import_review_submitted_by_idx ON import_review (submitted_by, created_at DESC);
CREATE INDEX IF NOT EXISTS import_review_created_at_idx ON import_review (created_at DESC);
