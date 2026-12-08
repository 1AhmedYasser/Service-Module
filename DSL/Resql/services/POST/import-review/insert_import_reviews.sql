WITH input AS (
  SELECT t.*, import_review_analyse(t.original, t.build_error) AS a
  FROM UNNEST(
    ARRAY[:names]::TEXT[],
    ARRAY[:originals]::TEXT[],
    ARRAY[:flow_datas]::TEXT[],
    ARRAY[:contents]::TEXT[],
    ARRAY[:sub_services]::TEXT[],
    ARRAY[:build_errors]::TEXT[]
  ) WITH ORDINALITY AS t(name, original, flow_data, content, subs, build_error, idx)
),
batch AS (
  SELECT gen_random_uuid() AS id
)
INSERT INTO import_review (
  batch_id, service_name, original_json, flow_data, dsl_content, sub_services,
  structure_valid, structure_error, structure_error_path, detected_urls, detected_scripts,
  status, decision_type, decision_code, decision_urls, decided_at,
  submitted_by, submitted_by_name
)
SELECT
  batch.id,
  i.name,
  i.original,
  NULLIF(i.flow_data, ''),
  NULLIF(NULLIF(i.content, ''), 'null')::JSON,
  COALESCE(NULLIF(NULLIF(i.subs, ''), 'null'), '[]')::JSON,
  i.a ->> 'structureError' IS NULL,
  i.a -> 'structureError' ->> 'code',
  i.a -> 'structureError' -> 'path',
  i.a -> 'urls',
  i.a -> 'scripts',
  CASE WHEN i.a ->> 'decisionCode' = 'AUTO_BLOCKED' THEN 'BLOCKED' WHEN i.a ->> 'decisionCode' IS NOT NULL THEN 'APPROVED' ELSE 'PENDING' END,
  CASE WHEN i.a ->> 'decisionCode' IS NOT NULL THEN 'AUTOMATIC' END,
  i.a ->> 'decisionCode',
  CASE WHEN i.a ->> 'decisionCode' = 'AUTO_BLOCKED' THEN i.a -> 'blockedUrls' END,
  CASE WHEN i.a ->> 'decisionCode' IS NOT NULL THEN NOW() END,
  :submitted_by,
  NULLIF(:submitted_by_name, '')
FROM input i, batch
ORDER BY i.idx
RETURNING
  review_id::TEXT AS review_id,
  service_name,
  status,
  flow_data,
  dsl_content::TEXT AS content,
  sub_services::TEXT AS sub_services;
