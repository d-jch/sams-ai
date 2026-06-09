import { define } from "../../../../utils.ts";
import {
  deleteCustomer,
  getCustomerById,
  updateCustomer,
} from "../../../../lib/domain/customer.ts";
import { hasPermission } from "../../../../lib/auth/rbac.ts";

export const handler = define.handlers({
  async GET(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "customer:read")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    const customer = await getCustomerById(ctx.params.id);
    return Response.json({ data: customer });
  },

  async PATCH(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "customer:update")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    const body = await ctx.req.json();
    const customer = await updateCustomer(
      ctx.params.id,
      body,
      ctx.state.user!.id,
    );
    return Response.json({ data: customer });
  },

  async DELETE(ctx) {
    if (!hasPermission(ctx.state.user!.permissions, "customer:delete")) {
      return Response.json({ error: { code: "FORBIDDEN" } }, { status: 403 });
    }
    await deleteCustomer(ctx.params.id, ctx.state.user!.id);
    return Response.json({ data: { success: true } });
  },
});
