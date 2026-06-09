import { define } from "../../../../utils.ts";
import {
  createCustomer,
  listCustomers,
} from "../../../../lib/domain/customer.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "customer:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const url = ctx.url;
    const result = await listCustomers({
      page: parseInt(url.searchParams.get("page") ?? "1"),
      limit: parseInt(url.searchParams.get("limit") ?? "20"),
      type: url.searchParams.get("type") ?? undefined,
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
    if (!hasPermission(ctx.state.user!.permissions, "customer:create")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }

    const body = await ctx.req.json();
    const customer = await createCustomer(body, ctx.state.user!.id);
    return Response.json({ data: customer }, { status: 201 });
  },
});
