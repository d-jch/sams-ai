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
    const customer = await queryOne<{
      id: string;
      name: string;
      customer_code: string;
    }>`
      SELECT id, name, customer_code FROM customers
      WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    const error = ctx.url.searchParams.get("error");
    if (!customer) {
      return page({
        customer: null,
        orders: [],
        stats: null,
        todos: null,
        error,
      });
    }

    const [orders, stats, todos] = await Promise.all([
      query<{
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
      `,
      queryOne<{
        total_orders: string;
        active_orders: string;
        completed_orders: string;
        total_samples: string;
      }>`
        SELECT
          COUNT(DISTINCT o.id) FILTER (WHERE o.deleted_at IS NULL)::text AS total_orders,
          COUNT(DISTINCT o.id) FILTER (WHERE o.status IN ('confirmed','in_progress') AND o.deleted_at IS NULL)::text AS active_orders,
          COUNT(DISTINCT o.id) FILTER (WHERE o.status = 'completed' AND o.deleted_at IS NULL)::text AS completed_orders,
          COUNT(DISTINCT s.id) FILTER (WHERE s.deleted_at IS NULL)::text AS total_samples
        FROM customers c
        LEFT JOIN orders o ON o.customer_id = c.id
        LEFT JOIN samples s ON s.order_id = o.id
        WHERE c.id = ${customer.id}
      `,
      queryOne<{
        draft_orders: string;
        active_without_samples: string;
        completed_orders: string;
      }>`
        SELECT
          COUNT(*) FILTER (WHERE o.status = 'draft')::text AS draft_orders,
          COUNT(*) FILTER (
            WHERE o.status IN ('confirmed', 'in_progress')
            AND NOT EXISTS (
              SELECT 1 FROM samples s
              WHERE s.order_id = o.id AND s.deleted_at IS NULL
            )
          )::text AS active_without_samples,
          COUNT(*) FILTER (WHERE o.status = 'completed')::text AS completed_orders
        FROM orders o
        WHERE o.customer_id = ${customer.id} AND o.deleted_at IS NULL
      `,
    ]);

    return page({ customer, orders, stats, todos, error });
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
  if (!value) return "--";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export default define.page<typeof handler>(({ data }) => {
  const { customer, error, orders, stats, todos } = data;

  const todoItems = [
    {
      title: "待提交",
      count: todos?.draft_orders ?? "0",
      href: "/portal/my-orders",
    },
    {
      title: "待接收样本",
      count: todos?.active_without_samples ?? "0",
      href: "/portal/my-orders",
    },
    {
      title: "已完成",
      count: todos?.completed_orders ?? "0",
      href: "/portal/my-orders",
    },
  ].filter((item) => Number(item.count) > 0);

  return (
    <div>
      <Head>
        <title>我的订单 - SAMS</title>
      </Head>

      {/* Page header */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            my orders
          </div>
          <h1 class="text-2xl font-bold gradient-title">我的订单</h1>
          {customer && (
            <p class="text-sm text-base-content/60">
              {customer.name}
              <span class="font-mono text-xs ml-2">
                {customer.customer_code}
              </span>
            </p>
          )}
        </div>
        <a href="/portal/my-orders/new" class="btn btn-primary">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          提交订单
        </a>
      </div>

      {/* Stats + todos summary */}
      {customer && stats && (
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div class="card bg-base-100 border border-base-300 p-4">
            <div class="text-2xl font-bold">{stats.total_orders}</div>
            <div class="text-xs text-base-content/60">全部订单</div>
          </div>
          <div class="card bg-base-100 border border-base-300 p-4">
            <div class="text-2xl font-bold text-warning">
              {stats.active_orders}
            </div>
            <div class="text-xs text-base-content/60">进行中</div>
          </div>
          <div class="card bg-base-100 border border-base-300 p-4">
            <div class="text-2xl font-bold text-success">
              {stats.completed_orders}
            </div>
            <div class="text-xs text-base-content/60">已完成</div>
          </div>
          <div class="card bg-base-100 border border-base-300 p-4">
            <div class="text-2xl font-bold text-info">
              {stats.total_samples}
            </div>
            <div class="text-xs text-base-content/60">样本总数</div>
          </div>
        </div>
      )}

      {/* Todo items */}
      {todoItems.length > 0 && (
        <div class="flex flex-wrap gap-2 mb-6">
          {todoItems.map((item) => (
            <a
              key={item.title}
              href={item.href}
              class="badge badge-lg gap-1 hover:badge-primary transition-colors"
            >
              {item.title}
              <span class="font-bold">{item.count}</span>
            </a>
          ))}
        </div>
      )}

      {error && (
        <div class="alert alert-error mb-4">
          <span>{error}</span>
        </div>
      )}

      {/* Orders table */}
      <div class="card bg-base-100 border border-base-300">
        {orders.length === 0
          ? (
            <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
              <svg
                width="48"
                height="48"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <path d="M16 10a4 4 0 0 1-8 0" />
              </svg>
              <div class="font-semibold">暂无订单记录</div>
              <div class="text-sm text-base-content/60 text-center max-w-md">
                您还没有提交过订单，点击上方"提交订单"按钮创建测序服务订单。
              </div>
            </div>
          )
          : (
            <table class="table table-zebra">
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
                        class="link link-primary font-mono font-medium"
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
                    <td class="text-base-content/60">
                      {o.first_service} / {o.sample_count} 个样本
                    </td>
                    <td class="text-base-content/60">
                      {formatDate(o.order_date)}
                    </td>
                    <td class="text-base-content/60">
                      {formatDate(o.due_date)}
                    </td>
                    <td>
                      {o.status === "draft" && (
                        <div class="flex gap-2 flex-wrap">
                          <a
                            href={`/portal/my-orders/new?order_id=${o.id}`}
                            class="btn btn-secondary btn-sm"
                          >
                            修改
                          </a>
                          <form method="POST" f-client-nav={false}>
                            <input type="hidden" name="intent" value="submit" />
                            <input type="hidden" name="order_id" value={o.id} />
                            <button
                              type="submit"
                              class="btn btn-primary btn-sm"
                              aria-label={`提交订单 ${o.order_code}`}
                            >
                              提交
                            </button>
                          </form>
                          <form method="POST" f-client-nav={false}>
                            <input type="hidden" name="intent" value="delete" />
                            <input type="hidden" name="order_id" value={o.id} />
                            <button
                              type="submit"
                              class="btn btn-error btn-sm"
                              aria-label={`删除订单 ${o.order_code}`}
                            >
                              删除
                            </button>
                          </form>
                        </div>
                      )}
                      {o.status === "submitted" && !o.has_received_sample && (
                        <form method="POST" f-client-nav={false}>
                          <input type="hidden" name="intent" value="revoke" />
                          <input type="hidden" name="order_id" value={o.id} />
                          <button
                            type="submit"
                            class="btn btn-secondary btn-sm"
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
