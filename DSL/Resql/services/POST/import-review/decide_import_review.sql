UPDATE import_review
SET
  status = :status,
  decision_type = 'MANUAL',
  decision_code = NULL,
  decision_reason = BTRIM(:reason),
  decided_by = :decided_by,
  decided_by_name = NULLIF(:decided_by_name, ''),
  decided_at = NOW()
WHERE review_id = :review_id::UUID
  AND status = 'PENDING'
  AND :status IN ('APPROVED', 'BLOCKED')
  AND BTRIM(:reason) <> ''
RETURNING review_id::TEXT AS review_id, status;
