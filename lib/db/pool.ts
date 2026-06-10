import { load } from "@std/dotenv";
import { Pool } from "@db/postgres";

await load({ export: true });

const databaseUrl = Deno.env.get("DATABASE_URL") ??
  "postgres://postgres:test@localhost:5432/lims";

const pool = new Pool(
  databaseUrl,
  parseInt(Deno.env.get("DB_POOL_SIZE") ?? "20"),
  true, // lazy — defer connections until first query
);

/**
 * Verify the database is reachable. Call once at startup to fail fast
 * with a clear message instead of crashing mid-request.
 */
export async function checkDatabase(): Promise<void> {
  try {
    const client = await pool.connect();
    client.release();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(
      `\n❌  无法连接数据库\n` +
        `   URL: ${databaseUrl}\n` +
        `   错误: ${msg}\n\n` +
        `   请确认 PostgreSQL 已启动：\n` +
        `     docker start postgres-test\n`,
    );
    Deno.exit(1);
  }
}

export { pool };
