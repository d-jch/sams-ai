import { define } from "../../../../../utils.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";
import { getResultDownloadInfo } from "../../../../../lib/domain/result.ts";
import { getStorage } from "../../../../../lib/storage/mod.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "result:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const resultId = ctx.params.resultId;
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
