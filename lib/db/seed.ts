import { pool } from "./pool.ts";
import { hashPassword } from "../auth/password.ts";

async function seed() {
  const client = await pool.connect();
  try {
    // Seed roles
    await client.queryObject(`
      INSERT INTO roles (name, description, permissions) VALUES
        ('admin', '系统管理员', '["*"]'),
        ('lab_manager', '实验室经理', '["sample:*","order:*","customer:*","equipment:*","reagent:*","report:*","quality:*","workflow:*"]'),
        ('technician', '实验室技术员', '["sample:read","sample:update","order:read","equipment:read","reagent:read","workflow:read"]'),
        ('sales', '销售人员', '["order:create","order:read","order:update","customer:*","sample:read"]'),
        ('analyst', '生信分析师', '["sample:read","order:read","workflow:read","report:read"]'),
        ('viewer', '只读用户', '["sample:read","order:read","customer:read","report:read"]'),
        ('customer', '客户', '["portal:read","sample:own","order:own"]')
      ON CONFLICT (name) DO NOTHING;
    `);

    // Seed default admin user
    const passwordHash = await hashPassword("admin123");
    await client.queryObject(`
      INSERT INTO users (username, email, password_hash, display_name, is_active)
      VALUES ('admin', 'admin@sams.local', $1, '系统管理员', true)
      ON CONFLICT (username) DO NOTHING;
    `, [passwordHash]);

    // Assign admin role
    await client.queryObject(`
      INSERT INTO user_roles (user_id, role_id)
      SELECT u.id, r.id FROM users u, roles r
      WHERE u.username = 'admin' AND r.name = 'admin'
      ON CONFLICT DO NOTHING;
    `);

    console.log("✓ Seed data inserted successfully.");
  } finally {
    client.release();
    await pool.end();
  }
}

await seed();
