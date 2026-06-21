INSERT INTO roles (name, description, permissions) VALUES
  ('automation_worker', '自动化 Worker 服务账号', '["automation:worker","equipment:read"]'::jsonb)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  permissions = EXCLUDED.permissions,
  updated_at = now();

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["automation:*"]'::jsonb) AS value
)::jsonb
WHERE name IN ('admin', 'lab_manager');

UPDATE roles SET permissions = (
  SELECT jsonb_agg(DISTINCT value)
  FROM jsonb_array_elements_text(permissions::jsonb || '["automation:worker"]'::jsonb) AS value
)::jsonb
WHERE name = 'automation_worker';
