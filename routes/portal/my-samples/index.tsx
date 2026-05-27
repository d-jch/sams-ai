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
      sample_type: string;
      order_code: string | null;
      received_at: string | null;
      created_at: string;
    }>`
      SELECT
        s.id, s.barcode, s.sample_name, s.status,
        COALESCE(st.name, 'unknown') AS sample_type,
        o.order_code, s.received_date AS received_at, s.created_at
      FROM samples s
      JOIN orders o ON o.id = s.order_id
      LEFT JOIN sample_types st ON st.id = s.sample_type_id
      WHERE o.customer_id = ${customer.id} AND s.deleted_at IS NULL
      ORDER BY s.created_at DESC
    `;
    return page({ samples });
  },
});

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

      <div class="sams-card">
        {samples.length === 0 ? (
          <div class="sams-card-body">
            <div class="sams-empty"><span>暂无样本记录</span></div>
          </div>
        ) : (
          <table class="sams-table">
            <thead>
              <tr>
                <th>条码</th>
                <th>样本名称</th>
                <th>类型</th>
                <th>状态</th>
                <th>关联订单</th>
                <th>接收时间</th>
              </tr>
            </thead>
            <tbody>
              {samples.map((s) => (
                <tr key={s.id}>
                  <td class="sams-mono" style="color: var(--accent);">{s.barcode}</td>
                  <td style="font-weight: 500;">{s.sample_name}</td>
                  <td style="color: var(--muted);">{s.sample_type}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td class="sams-mono" style="color: var(--muted);">{s.order_code ?? "—"}</td>
                  <td style="color: var(--muted);">{s.received_at?.slice(0, 10) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
});
