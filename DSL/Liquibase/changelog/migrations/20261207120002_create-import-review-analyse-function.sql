CREATE OR REPLACE FUNCTION import_review_analyse(raw_json TEXT, build_error TEXT)
RETURNS JSON
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  doc JSON;
  analysis JSON;
BEGIN
  BEGIN
    doc := raw_json::JSON;
  EXCEPTION WHEN OTHERS THEN
    doc := NULL;
  END;

  WITH RECURSIVE walk(path, ord, key, value) AS (
    SELECT ARRAY[]::TEXT[], ARRAY[]::INT[], NULL::TEXT, doc
    WHERE doc IS NOT NULL
    UNION ALL
    SELECT w.path || c.key, w.ord || c.idx, c.key, c.value
    FROM walk w
    CROSS JOIN LATERAL (
      SELECT e.key, e.value, e.idx::INT AS idx
      FROM json_each(CASE WHEN json_typeof(w.value) = 'object' THEN w.value END) WITH ORDINALITY e(key, value, idx)
      UNION ALL
      SELECT (a.idx - 1)::TEXT, a.value, a.idx::INT
      FROM json_array_elements(CASE WHEN json_typeof(w.value) = 'array' THEN w.value END) WITH ORDINALITY a(value, idx)
    ) c
  ),
  urls AS (
    SELECT DISTINCT ON (method, url) method, url, path, ord
    FROM (
      SELECT
        NULLIF(UPPER(BTRIM(COALESCE(value ->> 'methodType', value ->> 'method', ''))), '') AS method,
        BTRIM(value ->> 'url') AS url,
        path || 'url'::TEXT AS path,
        ord
      FROM walk
      WHERE json_typeof(value) = 'object' AND json_typeof(value -> 'url') = 'string' AND BTRIM(value ->> 'url') <> ''
    ) u
    ORDER BY method, url, ord
  ),
  scripts AS (
    SELECT value #>> '{}' AS code, path, ord
    FROM walk
    WHERE json_typeof(value) = 'string'
      AND BTRIM(value #>> '{}') <> ''
      AND (
        LOWER(key) IN ('code', 'script', 'js', 'javascript')
        OR (value #>> '{}') ~* '(\$=|<script|javascript:|\meval\s*\(|new\s+Function\s*\(|=>|\mfunction\s*\()'
      )
  ),
  rules AS (
    SELECT DISTINCT u.url, r.rule_type
    FROM urls u
    LEFT JOIN import_url_rule r ON r.url = u.url
  ),
  structure AS (
    SELECT CASE
      WHEN doc IS NULL THEN json_build_object('code', 'INVALID_JSON', 'path', '[]'::JSON)
      WHEN json_typeof(doc) <> 'object'
        OR json_typeof(doc -> 'nodes') IS DISTINCT FROM 'array'
        OR json_typeof(doc -> 'edges') IS DISTINCT FROM 'array'
        THEN json_build_object('code', 'MISSING_NODES_OR_EDGES', 'path', '[]'::JSON)
      ELSE COALESCE(
        (
          SELECT json_build_object('code', 'UNKNOWN_NODE_TYPE', 'path', to_json(
            CASE WHEN node ->> 'type' = 'custom'
              THEN ARRAY['nodes', (idx - 1)::TEXT, 'data', 'stepType']
              ELSE ARRAY['nodes', (idx - 1)::TEXT, 'type']
            END
          ))
          FROM json_array_elements(doc -> 'nodes') WITH ORDINALITY n(node, idx)
          WHERE COALESCE(node ->> 'type', '') NOT IN ('start', 'custom', 'ghost')
            OR (
              node ->> 'type' = 'custom'
              AND COALESCE(node -> 'data' ->> 'stepType', '') NOT IN (
                SELECT unnest(enum_range(NULL::step_type))::TEXT
                UNION ALL VALUES ('rule'), ('rule-definition'), ('step'), ('user-defined')
              )
            )
          ORDER BY idx
          LIMIT 1
        ),
        CASE WHEN BTRIM(build_error) <> '' THEN json_build_object('code', 'BUILD_FAILED', 'path', '[]'::JSON) END
      )
    END AS error
  ),
  summary AS (
    SELECT
      s.error,
      (SELECT json_agg(json_build_object('method', method, 'url', url, 'path', path) ORDER BY ord) FROM urls) AS urls,
      (SELECT json_agg(json_build_object('code', code, 'path', path) ORDER BY ord) FROM scripts) AS scripts,
      (SELECT json_agg(url ORDER BY url) FROM rules WHERE rule_type = 'BLOCKED') AS blocked,
      s.error IS NULL AND NOT EXISTS (SELECT 1 FROM scripts) AS clean,
      NOT EXISTS (SELECT 1 FROM urls) AS no_urls,
      NOT EXISTS (SELECT 1 FROM rules WHERE rule_type IS DISTINCT FROM 'ALLOWED') AS all_allowed
    FROM structure s
  )
  SELECT json_build_object(
    'structureError', error,
    'urls', COALESCE(urls, '[]'),
    'scripts', COALESCE(scripts, '[]'),
    'blockedUrls', blocked,
    'decisionCode', CASE
      WHEN blocked IS NOT NULL THEN 'AUTO_BLOCKED'
      WHEN clean AND no_urls THEN 'AUTO_APPROVED_NO_URLS'
      WHEN clean AND all_allowed THEN 'AUTO_APPROVED_ALL_ALLOWED'
    END
  )
  INTO analysis
  FROM summary;

  RETURN analysis;
END;
$$;
