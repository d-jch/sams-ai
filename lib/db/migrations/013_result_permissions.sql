-- 013_result_permissions.sql
-- Add result-related permissions to roles.

UPDATE roles SET permissions = '["sample:*","order:*","customer:*","equipment:*","reagent:*","report:*","quality:*","workflow:*","user:read","result:*"]',
  updated_at = now()
WHERE name = 'lab_manager';

UPDATE roles SET permissions = '["sample:read","sample:update","order:read","equipment:read","reagent:read","workflow:read","result:upload","result:read"]',
  updated_at = now()
WHERE name = 'technician';

UPDATE roles SET permissions = '["order:create","order:read","order:update","customer:*","sample:read","result:read"]',
  updated_at = now()
WHERE name = 'sales';
