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
    if (!customer) return page({ samples: [] });

    const samples = await query<{
      id: string;
      barcode: string;
      sample_name: string;
      status: string;
      sequencing_type: string;
      order_code: string | null;
      received_at: string | Date | null;
      created_at: string;
    }>`
      SELECT
        s.id, s.barcode, s.sample_name, s.status,
        COALESCE(MIN(oi.service_name), '—') AS sequencing_type,
        o.order_code, s.received_date AS received_at, s.created_at
      FROM samples s
      JOIN orders o ON o.id = s.order_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE o.customer_id = ${customer.id} AND s.deleted_at IS NULL
      GROUP BY s.id, o.order_code
      ORDER BY s.created_at DESC
    `;
    return page({ samples });
  },
});

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export default define.page<typeof handler>(({ data }) => {
  const { samples } = data;
  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">my samples</div>
          <h1 class="sams-page-title-gradient">我的样本</h1>
          <p class="sams-page-subtitle">追踪您提交样本的处理进度</p>
        </div>
      </div>

      <div class="sams-section-card">
        {samples.length === 0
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
                <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
                <path d="M8.5 2h7" />
                <path d="M7 16h10" />
              </svg>
              <div class="sams-portal-empty-title">暂无样本记录</div>
              <div class="sams-portal-empty-desc">
                您还没有提交过样本，提交订单后样本信息将在此显示。
              </div>
            </div>
          )
          : (
            <table class="sams-table">
              <thead>
                <tr>
                  <th>条码</th>
                  <th>样本名称</th>
                  <th>测序类型</th>
                  <th>状态</th>
                  <th>关联订单</th>
                  <th>接收时间</th>
                </tr>
              </thead>
              <tbody>
                {samples.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <a
                        href={`/portal/my-samples/${s.id}`}
                        class="sams-mono"
                        style="color: var(--accent); font-weight: 500;"
                      >
                        {s.barcode}
                      </a>
                    </td>
                    <td style="font-weight: 500;">{s.sample_name}</td>
                    <td style="color: var(--muted);">{s.sequencing_type}</td>
                    <td>
                      <StatusBadge status={s.status} />
                    </td>
                    <td class="sams-mono" style="color: var(--muted);">
                      {s.order_code ?? "—"}
                    </td>
                    <td style="color: var(--muted);">
                      {formatDate(s.received_at)}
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
