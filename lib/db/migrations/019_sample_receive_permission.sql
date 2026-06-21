-- Add explicit sample:receive permission to roles that handle sample receiving.
-- lab_manager already has sample:* which covers sample:receive.
-- technician needs the explicit permission added.

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["sample:receive"]'::jsonb) AS value
)::jsonb
WHERE name = 'technician';
