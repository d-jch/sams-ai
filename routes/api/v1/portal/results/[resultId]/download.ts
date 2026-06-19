import { define } from "../../../../../../utils.ts";
import { queryOne } from "../../../../../../lib/db/query.ts";
import { getResultDownloadInfo } from "../../../../../../lib/domain/result.ts";
import { getStorage } from "../../../../../../lib/storage/mod.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const resultId = ctx.params.resultId;

    // Verify the result's order belongs to this customer
    // deno-lint-ignore no-explicit-any
    const ownership = await queryOne<any>`
      SELECT rf.id
      FROM result_files rf
      JOIN orders o ON o.id = rf.order_id
      JOIN customers c ON c.id = o.customer_id
      WHERE rf.id = ${resultId}
        AND rf.deleted_at IS NULL
        AND c.user_id = ${user.id}
        AND c.deleted_at IS NULL
    `;
    if (!ownership) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "Result not found" } },
        { status: 404 },
      );
    }

    const info = await getResultDownloadInfo(resultId);

    // S3 storage: redirect to presigned URL
    if (info.storageProvider === "s3") {
      const storage = getStorage();
      const url = await storage.getPresignedDownloadUrl(info.storageKey);
      return Response.redirect(url, 302);
    }

    // Local storage: stream the file
    const storage = getStorage();
    const { body, contentType, contentLength } = await storage.download(
      info.storageKey,
    );

    return new Response(body, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${
          encodeURIComponent(info.originalFilename)
        }"`,
        "Content-Length": String(contentLength),
      },
    });
  },
});
