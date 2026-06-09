import { define } from "../../../../utils.ts";
import { createSample, listSamples } from "../../../../lib/domain/sample.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "sample:read")) {
      return Response.json({
        error: { code: "FORBIDDEN", message: "Missing permission" },
      }, { status: 403 });
    }

    const url = ctx.url;
    const result = await listSamples({
      page: parseInt(url.searchParams.get("page") ?? "1"),
      limit: parseInt(url.searchParams.get("limit") ?? "20"),
      status: url.searchParams.get("status") ?? undefined,
      customerId: url.searchParams.get("customerId") ?? undefined,
      orderId: url.searchParams.get("orderId") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      sort: url.searchParams.get("sort") ?? undefined,
      order: (url.searchParams.get("order") as "asc" | "desc") ?? undefined,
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
    if (!hasPermission(ctx.state.user!.permissions, "sample:create")) {
      return Response.json({
        error: { code: "FORBIDDEN", message: "Missing permission" },
      }, { status: 403 });
    }

    const body = await ctx.req.json();
    const sample = await createSample(body, ctx.state.user!.id);
    return Response.json({ data: sample }, { status: 201 });
  },
});
