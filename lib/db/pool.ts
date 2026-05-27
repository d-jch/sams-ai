import { load } from "@std/dotenv";
import { Pool } from "@db/postgres";

await load({ export: true });

const databaseUrl = Deno.env.get("DATABASE_URL") ??
  "postgres://postgres:test@localhost:5432/lims";

const pool = new Pool(
  databaseUrl,
  parseInt(Deno.env.get("DB_POOL_SIZE") ?? "20"),
);

export { pool };
