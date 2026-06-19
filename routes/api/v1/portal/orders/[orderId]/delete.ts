import { define } from "../../../../../../utils.ts";
import { deletePortalDraftOrder } from "../../../../../../lib/domain/order.ts";
import { queryOne } from "../../../../../../lib/db/query.ts";

export const handler = define.handlers({
  async POST(ctx) {
    const user = ctx.state.user!;
    const orderId = ctx.params.orderId;

    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    if (!customer) {
      return Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 });
    }

    try {
      const deleted = await deletePortalDraftOrder(orderId, customer.id);
      if (!deleted) {
        return Response.json(
          { error: { code: "NOT_FOUND", message: "订单不存在或不是草稿状态" } },
          { status: 404 },
        );
      }
      return Response.json({ success: true });
    } catch (err) {
      return Response.json(
        { error: { code: "INTERNAL_ERROR", message: (err as Error).message } },
        { status: 500 },
      );
    }
  },
});
