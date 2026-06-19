export interface StorageProvider {
  upload(
    key: string,
    data: ReadableStream<Uint8Array>,
    contentType: string,
  ): Promise<void>;

  download(
    key: string,
  ): Promise<
    {
      body: ReadableStream<Uint8Array>;
      contentType: string;
      contentLength: number;
    }
  >;

  delete(key: string): Promise<void>;

  /** Returns a presigned download URL (S3) or throws if not supported (local). */
  getPresignedDownloadUrl(key: string, expiresIn?: number): Promise<string>;
}
