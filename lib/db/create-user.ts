import { checkDatabase, pool } from "./pool.ts";
import { hashPassword } from "../auth/password.ts";

await checkDatabase();

const args = Deno.args.filter((a) => a !== "--");
const flags: Record<string, string> = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i]?.replace(/^--/, "");
  const value = args[i + 1];
  if (!key || !value || !args[i]?.startsWith("--")) {
    console.error(
      "用法: deno task create-user -- --username <用户名> --role <角色> [--email <邮箱>] [--display <显示名>] [--password <密码>]",
    );
    console.error(
      "\n可用角色: admin, lab_manager, technician, sales, analyst, viewer, customer",
    );
    Deno.exit(1);
  }
  flags[key] = value;
}

const username = flags.username;
const roleName = flags.role;
const email = flags.email ?? `${username}@sams.local`;
const displayName = flags.display ?? username;

if (!username || !roleName) {
  console.error("必须指定 --username 和 --role");
  Deno.exit(1);
}

const client = await pool.connect();
try {
  // Verify role exists
  const roleCheck = await client.queryObject<{ name: string }>(
    "SELECT name FROM roles WHERE name = $1",
    [roleName],
  );
  if (roleCheck.rows.length === 0) {
    console.error(
      `角色 '${roleName}' 不存在。可用角色: admin, lab_manager, technician, sales, analyst, viewer, customer`,
    );
    Deno.exit(1);
  }

  // Generate or use provided password
  const password = flags.password ?? crypto.randomUUID().slice(0, 16);
  const passwordHash = await hashPassword(password);

  // Upsert user — check by username or email to avoid constraint conflicts
  const existing = await client.queryObject<{ id: string }>(
    "SELECT id FROM users WHERE username = $1 OR email = $2",
    [username, email],
  );

  let userId: string;
  if (existing.rows.length > 0) {
    userId = existing.rows[0]!.id;
    await client.queryObject(
      `UPDATE users SET username = $1, email = $2, password_hash = $3,
       display_name = $4, is_active = true, updated_at = now()
       WHERE id = $5`,
      [username, email, passwordHash, displayName, userId],
    );
  } else {
    const result = await client.queryObject<{ id: string }>(
      `INSERT INTO users (username, email, password_hash, display_name, is_active)
       VALUES ($1, $2, $3, $4, true)
       RETURNING id`,
      [username, email, passwordHash, displayName],
    );
    userId = result.rows[0]!.id;
  }

  // Assign role
  await client.queryObject(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT $1, id FROM roles WHERE name = $2
     ON CONFLICT (user_id, role_id) DO NOTHING`,
    [userId, roleName],
  );

  console.log(`✓ 用户已创建`);
  console.log(`  用户名:   ${username}`);
  console.log(`  角色:     ${roleName}`);
  console.log(`  邮箱:     ${email}`);
  if (!flags.password) {
    console.log(`\n⚠ 密码: ${password}（请妥善保存，不会再次显示）`);
  }
} finally {
  client.release();
  await pool.end();
}
