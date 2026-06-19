INSERT INTO roles (name, description, permissions) VALUES
  ('admin', '系统管理员', '["*"]'),
  ('lab_manager', '实验室经理', '["sample:*","order:*","customer:*","equipment:*","reagent:*","report:*","quality:*","workflow:*","user:read"]'),
  ('technician', '实验室技术员', '["sample:read","sample:update","order:read","equipment:read","reagent:read","workflow:read"]'),
  ('sales', '销售人员', '["order:create","order:read","order:update","customer:*","sample:read"]'),
  ('analyst', '生信分析师', '["sample:read","order:read","workflow:read","report:read"]'),
  ('viewer', '只读用户', '["sample:read","order:read","customer:read","report:read"]'),
  ('customer', '客户', '["portal:read","sample:own","order:own"]')
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  permissions = EXCLUDED.permissions,
  updated_at = now();

INSERT INTO user_roles (user_id, role_id)
SELECT c.user_id, r.id
FROM customers c
CROSS JOIN roles r
WHERE c.user_id IS NOT NULL
  AND c.deleted_at IS NULL
  AND r.name = 'customer'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur WHERE ur.user_id = c.user_id
  )
ON CONFLICT DO NOTHING;
