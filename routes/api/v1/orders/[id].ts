import { define } from "../../../../utils.ts";
import {
  getOrderById,
  transitionOrderStatus,
} from "../../../../lib/domain/order.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "order:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    const order = await getOrderById(ctx.params.id);
    return Response.json({ data: order });
  },

  async PATCH(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "order:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    const body = await ctx.req.json();
    if (body.status) {
      const order = await transitionOrderStatus(
        ctx.params.id,
        body.status,
        ctx.state.user!.id,
      );
      return Response.json({ data: order });
    }
    return Response.json({ error: { code: "BAD_REQUEST" } }, { status: 400 });
  },
});
