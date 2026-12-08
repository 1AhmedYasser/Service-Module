SELECT
  id,
  url,
  rule_type,
  reason,
  created_at
FROM import_url_rule
WHERE (:search = '' OR LOWER(url) LIKE LOWER('%' || :search || '%') OR LOWER(reason) LIKE LOWER('%' || :search || '%'))
  AND (:rule_type = '' OR rule_type = :rule_type)
ORDER BY
  CASE WHEN :sorting = 'url asc' THEN LOWER(url) END ASC,
  CASE WHEN :sorting = 'url desc' THEN LOWER(url) END DESC,
  CASE WHEN :sorting = 'rule_type asc' THEN rule_type END ASC,
  CASE WHEN :sorting = 'rule_type desc' THEN rule_type END DESC,
  CASE WHEN :sorting = 'reason asc' THEN LOWER(reason) END ASC,
  CASE WHEN :sorting = 'reason desc' THEN LOWER(reason) END DESC,
  created_at DESC,
  id DESC;
