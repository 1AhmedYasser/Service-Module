SELECT
  review_id::TEXT AS review_id,
  service_name,
  created_at,
  status,
  decision_type,
  structure_valid,
  json_array_length(detected_urls) > 0 AS has_urls,
  json_array_length(detected_scripts) > 0 AS has_scripts,
  submitted_by_name,
  CEIL(COUNT(*) OVER() / :page_size::DECIMAL) AS total_pages,
  COUNT(*) OVER() AS total_count
FROM import_review
WHERE (:is_admin::BOOLEAN OR submitted_by = :user_id_code)
  AND (:search = '' OR LOWER(service_name) LIKE LOWER('%' || :search || '%'))
  AND (:status = '' OR status = :status)
  AND (
    :finding = ''
    OR (:finding = 'URL' AND json_array_length(detected_urls) > 0)
    OR (:finding = 'SCRIPT' AND json_array_length(detected_scripts) > 0)
    OR (:finding = 'STRUCTURE' AND NOT structure_valid)
  )
ORDER BY
  CASE WHEN :sorting = 'name asc' THEN LOWER(service_name) END ASC,
  CASE WHEN :sorting = 'name desc' THEN LOWER(service_name) END DESC,
  CASE WHEN :sorting = 'status asc' THEN status END ASC,
  CASE WHEN :sorting = 'status desc' THEN status END DESC,
  CASE WHEN :sorting = 'created_at asc' THEN created_at END ASC,
  created_at DESC,
  id DESC
OFFSET (GREATEST(:page::INT, 1) - 1) * :page_size::INT
LIMIT :page_size::INT;
