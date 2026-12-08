INSERT INTO import_url_rule (url, rule_type, reason, created_by)
SELECT BTRIM(:url), :rule_type, BTRIM(:reason), :created_by
WHERE BTRIM(:url) <> ''
  AND BTRIM(:reason) <> ''
  AND :rule_type IN ('ALLOWED', 'BLOCKED')
ON CONFLICT (url) DO NOTHING
RETURNING id, url, rule_type, reason, created_at;
