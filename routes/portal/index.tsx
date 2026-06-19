import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { query, queryOne } from "../../lib/db/query.ts";
import { StatusBadge } from "../../components/StatusBadge.tsx";

type CustomerPortalData = {
  customer: { id: string; name: string; customer_code: string } | null;
  stats: {
    total_orders: string;
    active_orders: string;
    completed_orders: string;
    total_samples: string;
  } | null;
  recentOrders: {
    id: string;
    order_code: string;
    status: string;
    priority: string;
    order_date: string | Date;
    due_date: string | Date | null;
    updated_at: string | Date;
    first_service: string;
    item_count: string;
    sample_count: string;
  }[];
  todos: {
    draft_orders: string;
    active_without_samples: string;
    completed_orders: string;
  } | null;
};

function formatDate(value: string | Date | null | undefined) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;

    const customer = await queryOne<
      { id: string; name: string; customer_code: string }
    >`
      SELECT id, name, customer_code FROM customers
      WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;

    if (!customer) {
      return page(
        {
          customer: null,
          stats: null,
          recentOrders: [],
          todos: null,
        } satisfies CustomerPortalData,
      );
    }

    const stats = await queryOne<{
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
    `;

    const recentOrders = await query<
      CustomerPortalData["recentOrders"][number]
    >`
      SELECT
        o.id,
        o.order_code,
        o.status,
        o.priority,
        o.order_date,
        o.due_date,
        o.updated_at,
        COALESCE(MIN(oi.service_name), '未设置服务') AS first_service,
        COUNT(DISTINCT oi.id)::text AS item_count,
        COUNT(DISTINCT s.id)::text AS sample_count
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN samples s ON s.order_id = o.id AND s.deleted_at IS NULL
      WHERE o.customer_id = ${customer.id} AND o.deleted_at IS NULL
      GROUP BY o.id
      ORDER BY o.updated_at DESC
      LIMIT 5
    `;

    const todos = await queryOne<CustomerPortalData["todos"]>`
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
    `;

    return page(
      { customer, stats, recentOrders, todos } satisfies CustomerPortalData,
    );
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { customer, stats, recentOrders, todos } = data;

  const todoItems = [
    {
      title: "待提交订单",
      count: todos?.draft_orders ?? "0",
      desc: "补充信息后提交订单",
      href: "/portal/my-orders",
      color: "var(--muted)",
    },
    {
      title: "待接收样本",
      count: todos?.active_without_samples ?? "0",
      desc: "已确认但实验室尚未接收样本的订单",
      href: "/portal/my-orders",
      color: "var(--accent)",
    },
    {
      title: "已完成订单",
      count: todos?.completed_orders ?? "0",
      desc: "查看已完成服务与订单详情",
      href: "/portal/my-orders",
      color: "var(--success)",
    },
  ];

  return (
    <div class="sams-portal-dashboard">
      <Head>
        <title>客户门户 - SAMS</title>
      </Head>
      {!customer
        ? (
          <div class="sams-section-card">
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
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              <div class="sams-portal-empty-title">账号未关联客户信息</div>
              <div class="sams-portal-empty-desc">
                请联系实验室工作人员将您的账号与客户信息关联，关联后即可使用门户功能。
              </div>
            </div>
          </div>
        )
        : (
          <>
            {/* ── Welcome ── */}
            <div class="sams-portal-welcome">
              <h1 class="sams-portal-welcome-title">
                {customer.name}
              </h1>
              <span class="sams-portal-welcome-code">
                {customer.customer_code}
              </span>
            </div>

            {/* ── Action Row: todo + quick stats ── */}
            <div class="sams-portal-action-row">
              {todoItems.filter((item) => Number(item.count) > 0).map(
                (item) => (
                  <a
                    href={item.href}
                    class="sams-portal-action-card"
                    style={`--action-color: ${item.color};`}
                  >
                    <span class="sams-portal-action-count">
                      {item.count}
                    </span>
                    <span class="sams-portal-action-label">
                      {item.title}
                    </span>
                  </a>
                ),
              )}
            </div>

            {/* ── Stats bar ── */}
            <div class="sams-portal-stats-bar">
              <span>
                <strong>{stats?.total_orders ?? "0"}</strong> 全部订单
              </span>
              <span class="sams-portal-stats-sep" />
              <span>
                <strong>{stats?.active_orders ?? "0"}</strong> 进行中
              </span>
              <span class="sams-portal-stats-sep" />
              <span>
                <strong>{stats?.completed_orders ?? "0"}</strong> 已完成
              </span>
              <span class="sams-portal-stats-sep" />
              <span>
                <strong>{stats?.total_samples ?? "0"}</strong> 样本总数
              </span>
            </div>

            {/* ── Main: orders + sidebar ── */}
            <div class="sams-dashboard-main">
              <div class="sams-section-card">
                <div class="sams-section-header">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                    <line x1="3" y1="6" x2="21" y2="6" />
                    <path d="M16 10a4 4 0 0 1-8 0" />
                  </svg>
                  <span>最近订单</span>
                </div>
                {recentOrders.length === 0
                  ? (
                    <div class="sams-portal-empty">
                      <div class="sams-portal-empty-title">暂无订单记录</div>
                      <div class="sams-portal-empty-desc">
                        提交订单后，最新进度会显示在这里。
                      </div>
                    </div>
                  )
                  : (
                    <div class="sams-dashboard-list">
                      {recentOrders.map((order) => (
                        <a
                          key={order.id}
                          href={`/portal/my-orders/${order.id}`}
                          class="sams-order-row"
                        >
                          <div>
                            <div class="sams-order-title">
                              {order.order_code}
                            </div>
                            <div class="sams-order-meta">
                              {formatDate(order.order_date) ?? "—"} 下单
                            </div>
                          </div>
                          <div>
                            <div class="sams-order-title">
                              {order.first_service}
                            </div>
                            <div class="sams-order-meta">
                              {order.item_count} 项服务 / {order.sample_count}
                              {" "}
                              个样本
                            </div>
                          </div>
                          <StatusBadge status={order.status} />
                          <div class="sams-order-meta">
                            {order.due_date
                              ? `交期 ${formatDate(order.due_date)}`
                              : "未设置交期"}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
              </div>

              <div class="sams-dashboard-stack">
                <div class="sams-section-card">
                  <div class="sams-section-header">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M9 11l3 3L22 4" />
                      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                    </svg>
                    <span>客户待办</span>
                  </div>
                  <div class="sams-dashboard-list">
                    {todoItems.map((item) => (
                      <a
                        href={item.href}
                        class="sams-dashboard-note"
                        style="text-decoration: none;"
                      >
                        <span
                          class="sams-note-dot"
                          style={`background: ${item.color};`}
                        />
                        <span style="flex: 1; min-width: 0;">
                          <span class="sams-note-title">
                            {item.title} · {item.count}
                          </span>
                          <span class="sams-note-desc">{item.desc}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                </div>

                <div class="sams-section-card">
                  <div class="sams-section-header">
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
                    </svg>
                    <span>服务支持</span>
                  </div>
                  <div class="sams-support-panel">
                    <div>
                      <div class="sams-note-title">实验室客服</div>
                      <div class="sams-note-desc">
                        样本异常、加急需求、报告解读请联系工作人员处理。
                      </div>
                    </div>
                    <div class="sams-support-hours">
                      工作日 09:00-18:00
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
    </div>
  );
});
