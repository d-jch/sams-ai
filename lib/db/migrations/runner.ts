import { checkDatabase, pool } from "../pool.ts";
import { fromFileUrl, join } from "@std/path";
import { exists as _exists } from "@std/fs";

await checkDatabase();

const MIGRATIONS_DIR = fromFileUrl(new URL(".", import.meta.url));

// deno-lint-ignore no-explicit-any
async function ensureMigrationsTable(client: any) {
  await client.queryObject(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

// deno-lint-ignore no-explicit-any
async function getAppliedVersions(client: any): Promise<Set<number>> {
  // deno-lint-ignore no-explicit-any
  const result = await (client as any).queryObject(
    "SELECT version FROM schema_migrations ORDER BY version",
  );
  return new Set(result.rows.map((r: { version: number }) => r.version));
}

async function getMigrationFiles(): Promise<
  { version: number; name: string; path: string }[]
> {
  const files: { version: number; name: string; path: string }[] = [];
  for await (const entry of Deno.readDir(MIGRATIONS_DIR)) {
    if (!entry.isFile) continue;
    const match = entry.name.match(/^(\d{3})_(.+)\.sql$/);
    if (match) {
      files.push({
        version: parseInt(match[1]),
        name: match[2],
        path: join(MIGRATIONS_DIR, entry.name),
      });
    }
  }
  return files.sort((a, b) => a.version - b.version);
}

async function runMigrations() {
  const client = await pool.connect();
  try {
    await ensureMigrationsTable(client);
    const applied = await getAppliedVersions(client);
    const files = await getMigrationFiles();

    const pending = files.filter((f) => !applied.has(f.version));
    if (pending.length === 0) {
      console.log("No pending migrations.");
      return;
    }

    for (const file of pending) {
      console.log(`Running migration ${file.version}: ${file.name}...`);
      const sql = await Deno.readTextFile(file.path);
      await client.queryObject("BEGIN");
      try {
        await client.queryObject(sql);
        await client.queryObject(
          "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)",
          [file.version, file.name],
        );
        await client.queryObject("COMMIT");
        console.log(`  ✓ Applied`);
      } catch (err) {
        await client.queryObject("ROLLBACK");
        console.error(`  ✗ Failed: ${err}`);
        throw err;
      }
    }

    console.log(`\nApplied ${pending.length} migration(s).`);
  } finally {
    client.release();
    await pool.end();
  }
}

async function showStatus() {
  const client = await pool.connect();
  try {
    await ensureMigrationsTable(client);
    const applied = await getAppliedVersions(client);
    const files = await getMigrationFiles();

    console.log("Migration Status:");
    console.log("-".repeat(60));
    for (const file of files) {
      const status = applied.has(file.version) ? "✓ applied" : "○ pending";
      console.log(`  ${file.version}  ${file.name.padEnd(40)} ${status}`);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

const command = Deno.args[0];
if (command === "up") {
  await runMigrations();
} else if (command === "status") {
  await showStatus();
} else {
  console.log("Usage: deno run -A runner.ts [up|status]");
  Deno.exit(1);
}
