import { define } from "../../../../../utils.ts";
import { returnOrder } from "../../../../../lib/domain/order.ts";
import { hasPermission } from "../../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async POST(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "order:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    try {
      await returnOrder(ctx.params.id, ctx.state.user!.id);
      return Response.json({ success: true });
    } catch (err) {
      const message = (err as Error).message;
      if (message.includes("not found")) {
        return Response.json({ error: { code: "NOT_FOUND", message } }, {
          status: 404,
        });
      }
      return Response.json({ error: { code: "CONFLICT", message } }, {
        status: 409,
      });
    }
  },
});
