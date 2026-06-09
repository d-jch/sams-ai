import { define } from "../../../../utils.ts";
import { createOrder, listOrders } from "../../../../lib/domain/order.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "order:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const url = ctx.url;
    const result = await listOrders({
      page: parseInt(url.searchParams.get("page") ?? "1"),
      limit: parseInt(url.searchParams.get("limit") ?? "20"),
      status: url.searchParams.get("status") ?? undefined,
      customerId: url.searchParams.get("customerId") ?? undefined,
      priority: url.searchParams.get("priority") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });

    return Response.json({
      data: result.items,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    });
  },

  async POST(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "order:create")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();
    const order = await createOrder(body, ctx.state.user!.id);
    return Response.json({ data: order }, { status: 201 });
  },
});
