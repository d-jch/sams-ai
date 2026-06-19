import { dirname, join } from "@std/path";
import { ensureDir } from "@std/fs";
import type { StorageProvider } from "./types.ts";

export class LocalStorageProvider implements StorageProvider {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = baseDir;
  }

  async upload(
    key: string,
    data: ReadableStream<Uint8Array>,
    contentType: string,
  ): Promise<void> {
    void contentType;
    const filePath = join(this.baseDir, key);
    await ensureDir(dirname(filePath));
    const file = await Deno.open(filePath, { write: true, create: true });
    try {
      await data.pipeTo(file.writable);
    } catch {
      // pipeTo closes the writable on success; ignore close errors
    }
  }

  async download(
    key: string,
  ): Promise<
    {
      body: ReadableStream<Uint8Array>;
      contentType: string;
      contentLength: number;
    }
  > {
    const filePath = join(this.baseDir, key);
    const stat = await Deno.stat(filePath);
    const file = await Deno.open(filePath, { read: true });
    return {
      body: file.readable,
      contentType: "application/octet-stream",
      contentLength: stat.size,
    };
  }

  async delete(key: string): Promise<void> {
    const filePath = join(this.baseDir, key);
    try {
      await Deno.remove(filePath);
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) {
        throw error;
      }
    }
  }

  getPresignedDownloadUrl(
    _key: string,
    _expiresIn?: number,
  ): Promise<string> {
    throw new Error(
      "Local storage does not support presigned URLs. Use streaming download instead.",
    );
  }
}
