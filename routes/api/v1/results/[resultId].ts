import { define } from "../../../../utils.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";
import { softDeleteResultFile } from "../../../../lib/domain/result.ts";

export const handler = define.handlers({
  async DELETE(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "result:delete")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const resultId = ctx.params.resultId;
    await softDeleteResultFile(resultId, ctx.state.user!.id);

    return Response.json({ data: { deleted: true } });
  },
});
