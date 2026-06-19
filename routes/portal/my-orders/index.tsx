import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { query, queryOne } from "../../../lib/db/query.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";
import { ValidationError } from "../../../lib/errors.ts";
import {
  deletePortalDraftOrder,
  revokePortalOrder,
  submitPortalOrder,
} from "../../../lib/domain/order.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    const error = ctx.url.searchParams.get("error");
    if (!customer) return page({ orders: [], error });

    const orders = await query<{
      id: string;
      order_code: string;
      status: string;
      priority: string;
      order_date: string | Date;
      due_date: string | Date | null;
      first_service: string;
      item_count: string;
      sample_count: string;
      has_received_sample: boolean;
    }>`
      SELECT
        o.id, o.order_code, o.status, o.priority,
        o.order_date, o.due_date,
        COALESCE(MIN(oi.service_name), '未设置服务') AS first_service,
        COUNT(DISTINCT s.id)::text AS sample_count,
        COUNT(DISTINCT oi.id)::text AS item_count,
        BOOL_OR(s.status NOT IN ('draft', 'submitted')) AS has_received_sample
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN samples s ON s.order_id = o.id AND s.deleted_at IS NULL
      WHERE o.customer_id = ${customer.id} AND o.deleted_at IS NULL
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `;
    return page({ orders, error });
  },

  async POST(ctx) {
    const user = ctx.state.user!;
    const form = await ctx.req.formData();
    const intent = form.get("intent")?.toString();
    const orderId = form.get("order_id")?.toString();

    if (!["delete", "submit", "revoke"].includes(intent ?? "") || !orderId) {
      return ctx.redirect("/portal/my-orders", 303);
    }

    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    if (!customer) return ctx.redirect("/portal/my-orders", 303);

    if (intent === "delete") {
      await deletePortalDraftOrder(orderId, customer.id);
    } else if (intent === "submit") {
      try {
        await submitPortalOrder(orderId, customer.id, user.id);
      } catch (err) {
        if (err instanceof ValidationError) {
          return ctx.redirect(
            `/portal/my-orders?error=${
              encodeURIComponent("草稿信息不完整，请先完善必填项后再提交")
            }`,
            303,
          );
        }
        throw err;
      }
    } else if (intent === "revoke") {
      await revokePortalOrder(orderId, customer.id, user.id);
    }

    return ctx.redirect("/portal/my-orders", 303);
  },
});

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export default define.page<typeof handler>(({ data }) => {
  const { error, orders } = data;
  return (
    <div>
      <Head>
        <title>我的订单 - SAMS</title>
      </Head>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">my orders</div>
          <h1 class="sams-page-title-gradient">我的订单</h1>
          <p class="sams-page-subtitle">查看您提交的全部测序服务订单</p>
        </div>
      </div>

      {error && (
        <div class="sams-alert sams-alert-error">
          <span>{error}</span>
        </div>
      )}

      <div class="sams-section-card">
        {orders.length === 0
          ? (
            <div class="sams-portal-empty">
              <svg
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <div class="sams-portal-empty-title">暂无订单记录</div>
              <div class="sams-portal-empty-desc">
                您还没有提交过订单，请从侧边栏进入提交订单页面创建测序服务订单。
              </div>
            </div>
          )
          : (
            <table class="sams-table">
              <thead>
                <tr>
                  <th>订单编号</th>
                  <th>状态</th>
                  <th>优先级</th>
                  <th>服务项目</th>
                  <th>下单日期</th>
                  <th>交期</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <a
                        href={`/portal/my-orders/${o.id}`}
                        class="sams-mono"
                        style="color: var(--accent); font-weight: 500;"
                      >
                        {o.order_code}
                      </a>
                    </td>
                    <td>
                      <StatusBadge status={o.status} />
                    </td>
                    <td>
                      <StatusBadge status={o.priority} />
                    </td>
                    <td style="color: var(--muted);">
                      {o.first_service} / {o.sample_count} 个样本
                    </td>
                    <td style="color: var(--muted);">
                      {formatDate(o.order_date)}
                    </td>
                    <td style="color: var(--muted);">
                      {formatDate(o.due_date)}
                    </td>
                    <td>
                      {o.status === "draft" && (
                        <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                          <a
                            href={`/portal/my-orders/new?order_id=${o.id}`}
                            class="sams-btn sams-btn-secondary"
                          >
                            修改
                          </a>
                          <form method="POST">
                            <input type="hidden" name="intent" value="submit" />
                            <input type="hidden" name="order_id" value={o.id} />
                            <button
                              type="submit"
                              class="sams-btn sams-btn-primary"
                              aria-label={`提交订单 ${o.order_code}`}
                            >
                              提交
                            </button>
                          </form>
                          <form method="POST">
                            <input type="hidden" name="intent" value="delete" />
                            <input type="hidden" name="order_id" value={o.id} />
                            <button
                              type="submit"
                              class="sams-btn sams-btn-danger"
                              aria-label={`删除订单 ${o.order_code}`}
                            >
                              删除
                            </button>
                          </form>
                        </div>
                      )}
                      {o.status === "submitted" && !o.has_received_sample && (
                        <form method="POST">
                          <input type="hidden" name="intent" value="revoke" />
                          <input type="hidden" name="order_id" value={o.id} />
                          <button
                            type="submit"
                            class="sams-btn sams-btn-secondary"
                            aria-label={`撤销订单 ${o.order_code}`}
                          >
                            撤销
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </div>
  );
});
