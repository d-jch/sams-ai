import { define } from "../../../../../utils.ts";
import { findByBarcode } from "../../../../../lib/domain/sample.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "sample:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const sample = await findByBarcode(ctx.params.code);
    if (!sample) {
      return Response.json({
        error: { code: "NOT_FOUND", message: "No sample with that barcode" },
      }, { status: 404 });
    }

    return Response.json({
      data: {
        ...sample,
        receivedAt: sample.receivedDate ?? null,
      },
    });
  },
});
