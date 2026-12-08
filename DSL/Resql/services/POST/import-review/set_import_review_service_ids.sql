UPDATE import_review r
SET created_service_id = s.service_id
FROM UNNEST(ARRAY[:review_ids]::TEXT[], ARRAY[:names]::TEXT[]) AS m(review_id, name)
JOIN services s ON s.name = m.name AND NOT s.deleted
WHERE r.review_id = m.review_id::UUID
  AND r.status = 'APPROVED'
  AND r.created_service_id IS NULL;
