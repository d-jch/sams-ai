import { page } from "fresh";
import { define } from "../../utils.ts";
import { query, queryOne } from "../../lib/db/query.ts";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;

    // Get linked customer record
    const customer = await queryOne<{ id: string; name: string; customer_code: string }>`
      SELECT id, name, customer_code FROM customers
      WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;

    if (!customer) {
      return page({ customer: null, stats: null });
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

    return page({ customer, stats });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { customer, stats } = data;

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">portal overview</div>
          <h1 class="sams-page-title-gradient">
            {customer ? `欢迎，${customer.name}` : "客户门户"}
          </h1>
          {customer && (
            <p class="sams-page-subtitle">
              客户编号：<span class="sams-mono">{customer.customerCode ?? customer.customer_code}</span>
            </p>
          )}
        </div>
      </div>

      {!customer ? (
        <div class="sams-card">
          <div class="sams-card-body">
            <div class="sams-empty">
              <span>您的账号尚未关联客户信息，请联系实验室工作人员。</span>
            </div>
          </div>
        </div>
      ) : (
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1.25rem;">
          <StatCard label="全部订单" value={stats?.total_orders ?? "0"} color="var(--accent)" />
          <StatCard label="进行中订单" value={stats?.active_orders ?? "0"} color="#fbbf24" />
          <StatCard label="已完成订单" value={stats?.completed_orders ?? "0"} color="#4ade80" />
          <div class="sams-card" style="grid-column: 1 / -1;">
            <div class="sams-card-header" style="display: flex; align-items: center; justify-content: space-between;">
              <span style="font-weight: 600; font-size: 0.9rem;">快速导航</span>
            </div>
            <div class="sams-card-body" style="display: flex; gap: 0.75rem; flex-wrap: wrap;">
              <a href="/portal/my-orders" class="sams-btn sams-btn-primary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <path d="M16 10a4 4 0 0 1-8 0" />
                </svg>
                查看我的订单
              </a>
              <a href="/portal/my-samples" class="sams-btn sams-btn-secondary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
                  <path d="M8.5 2h7" />
                </svg>
                查看我的样本
              </a>
              <a href="/portal/profile" class="sams-btn sams-btn-ghost">
                完善个人信息
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div class="sams-card">
      <div class="sams-card-body">
        <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.5rem;">
          {label}
        </div>
        <div style={`font-size: 2.5rem; font-weight: 700; color: ${color}; line-height: 1; font-family: 'JetBrains Mono', monospace;`}>
          {value}
        </div>
      </div>
    </div>
  );
}
