SELECT
  review_id::TEXT AS review_id,
  service_name,
  flow_data,
  dsl_content::TEXT AS content,
  sub_services::TEXT AS sub_services
FROM import_review
WHERE review_id = :review_id::UUID
  AND status = 'PENDING';
