DELETE FROM import_url_rule
WHERE id = :id::BIGINT
RETURNING id;
