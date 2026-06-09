-- Change audit_log.entity_id from uuid to text so non-UUID entity IDs
-- (e.g. usernames in LOGIN_FAILED events) can be stored without type errors.
ALTER TABLE audit_log ALTER COLUMN entity_id TYPE text USING entity_id::text;
