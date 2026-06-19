import { define } from "../../../../../../utils.ts";
import { hasPermission } from "../../../../../../lib/auth/rbac.ts";
import { uploadResultFile } from "../../../../../../lib/domain/result.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "result:upload")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const orderId = ctx.params.orderId;
    const form = await ctx.req.formData();

    const reactionId = form.get("reactionId")?.toString();
    const fileKind = form.get("fileKind")?.toString();
    const file = form.get("file");
    const notes = form.get("notes")?.toString();

    if (!reactionId || !fileKind || !file || !(file instanceof File)) {
      return Response.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "reactionId, fileKind, and file are required",
          },
        },
        { status: 400 },
      );
    }

    // Compute SHA-256 checksum
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
    const hashArray = new Uint8Array(hashBuffer);
    const checksumSha256 = Array.from(hashArray)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Create a ReadableStream from the buffer
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(buffer));
        controller.close();
      },
    });

    const result = await uploadResultFile({
      reactionId,
      orderId,
      fileKind,
      data: stream,
      originalFilename: file.name,
      mimeType: file.type || "application/octet-stream",
      fileSizeBytes: file.size,
      checksumSha256,
      userId: ctx.state.user!.id,
      notes,
    });

    return Response.json({ data: result }, { status: 201 });
  },
});
