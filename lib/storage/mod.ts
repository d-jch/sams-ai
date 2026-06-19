import type { StorageProvider } from "./types.ts";
import { LocalStorageProvider } from "./local.ts";
import { S3StorageProvider } from "./s3.ts";

export type { StorageProvider };
export { LocalStorageProvider } from "./local.ts";
export { S3StorageProvider } from "./s3.ts";

let _provider: StorageProvider | null = null;

/**
 * Returns the active storage provider. Reads configuration from environment
 * variables on first call.
 *
 * Env vars:
 *   STORAGE_DRIVER — 'local' (default) or 's3'
 *   STORAGE_LOCAL_DIR — local path (default './uploads')
 *   S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY,
 *   S3_REGION, S3_FORCE_PATH_STYLE
 */
export function getStorage(): StorageProvider {
  if (_provider) return _provider;

  const driver = Deno.env.get("STORAGE_DRIVER") ?? "local";

  if (driver === "s3") {
    const bucket = Deno.env.get("S3_BUCKET");
    const accessKeyId = Deno.env.get("S3_ACCESS_KEY_ID");
    const secretAccessKey = Deno.env.get("S3_SECRET_ACCESS_KEY");
    if (!bucket || !accessKeyId || !secretAccessKey) {
      throw new Error(
        "S3 storage requires S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY",
      );
    }
    _provider = new S3StorageProvider({
      endpoint: Deno.env.get("S3_ENDPOINT"),
      bucket,
      accessKeyId,
      secretAccessKey,
      region: Deno.env.get("S3_REGION") ?? "us-east-1",
      forcePathStyle: Deno.env.get("S3_FORCE_PATH_STYLE") === "true",
    });
  } else {
    const baseDir = Deno.env.get("STORAGE_LOCAL_DIR") ?? "./uploads";
    _provider = new LocalStorageProvider(baseDir);
  }

  return _provider;
}

/**
 * Build a deterministic S3/storage key from UUIDs.
 * Format: results/{orderId}/{reactionId}/{resultFileId}/{fileKind}
 */
export function buildStorageKey(
  orderId: string,
  reactionId: string,
  resultFileId: string,
  fileKind: string,
): string {
  return `results/${orderId}/${reactionId}/${resultFileId}/${fileKind}`;
}
