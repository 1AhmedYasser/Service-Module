SELECT
  review_id::TEXT AS review_id,
  service_name,
  created_at,
  status,
  original_json,
  structure_valid,
  structure_error,
  structure_error_path::TEXT AS structure_error_path,
  detected_urls::TEXT AS detected_urls,
  detected_scripts::TEXT AS detected_scripts,
  decision_type,
  decision_code,
  decision_reason,
  decision_urls::TEXT AS decision_urls,
  decided_by_name,
  decided_at,
  submitted_by_name,
  created_service_id
FROM import_review
WHERE review_id = :review_id::UUID
  AND (:is_admin::BOOLEAN OR submitted_by = :user_id_code);
