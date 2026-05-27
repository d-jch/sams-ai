import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query, queryOne } from "../../../lib/db/query.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    if (!customer) return page({ orders: [] });

    const orders = await query<{
      id: string;
      order_code: string;
      status: string;
      priority: string;
      order_date: string;
      due_date: string | null;
      quote_amount: string | null;
      item_count: string;
    }>`
      SELECT
        o.id, o.order_code, o.status, o.priority,
        o.order_date, o.due_date, o.quote_amount,
        COUNT(oi.id)::text AS item_count
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.customer_id = ${customer.id} AND o.deleted_at IS NULL
      GROUP BY o.id
      ORDER BY o.order_date DESC
    `;
    return page({ orders });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { orders } = data;
  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">my orders</div>
          <h1 class="sams-page-title-gradient">我的订单</h1>
          <p class="sams-page-subtitle">查看您提交的全部测序服务订单</p>
        </div>
      </div>

      <div class="sams-card">
        {orders.length === 0 ? (
          <div class="sams-card-body">
            <div class="sams-empty"><span>暂无订单记录</span></div>
          </div>
        ) : (
          <table class="sams-table">
            <thead>
              <tr>
                <th>订单编号</th>
                <th>状态</th>
                <th>优先级</th>
                <th>服务项目</th>
                <th>报价</th>
                <th>下单日期</th>
                <th>交期</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <a href={`/portal/my-orders/${o.id}`} class="sams-mono" style="color: var(--accent);">
                      {o.order_code}
                    </a>
                  </td>
                  <td><StatusBadge status={o.status} /></td>
                  <td><StatusBadge status={o.priority} /></td>
                  <td style="color: var(--muted);">{o.item_count} 项</td>
                  <td class="sams-mono">{o.quote_amount ? `¥${parseFloat(o.quote_amount).toLocaleString()}` : "—"}</td>
                  <td style="color: var(--muted);">{o.order_date?.slice(0, 10) ?? "—"}</td>
                  <td style="color: var(--muted);">{o.due_date?.slice(0, 10) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
});
