import { execute, query } from "../db/query.ts";
import { getStorage } from "../storage/mod.ts";

/**
 * Purge soft-deleted result files older than `retentionDays` (default 30).
 * Deletes the object from storage first, then hard-deletes the DB row.
 *
 * Run via: deno run -A lib/domain/result-cleanup.ts
 * Or call purgeDeletedResults() from a cron/task runner.
 */
export async function purgeDeletedResults(
  retentionDays = 30,
): Promise<{ purged: number; errors: number }> {
  // deno-lint-ignore no-explicit-any
  const rows = await query<any>`
    SELECT id, storage_key
    FROM result_files
    WHERE deleted_at IS NOT NULL
      AND deleted_at < now() - make_interval(days => ${retentionDays})
  `;

  const storage = getStorage();
  let purged = 0;
  let errors = 0;

  for (const row of rows) {
    try {
      await storage.delete(row.storage_key);
      await execute`DELETE FROM result_files WHERE id = ${row.id}`;
      purged++;
    } catch (error) {
      console.error(`Failed to purge result ${row.id}:`, error);
      errors++;
    }
  }

  return { purged, errors };
}

// Allow running as a standalone script
if (import.meta.main) {
  const result = await purgeDeletedResults();
  console.log(
    `Purge complete: ${result.purged} purged, ${result.errors} errors`,
  );
}
