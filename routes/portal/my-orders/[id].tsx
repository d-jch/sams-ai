import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query, queryOne } from "../../../lib/db/query.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const orderId = ctx.params.id;

    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    if (!customer) return ctx.redirect("/portal/my-orders");

    const order = await queryOne<{
      id: string;
      order_code: string;
      status: string;
      priority: string;
      order_date: string | Date;
      due_date: string | Date | null;
      completed_date: string | Date | null;
      notes: string | null;
      created_at: string | Date;
    }>`
      SELECT
        id, order_code, status, priority, order_date, due_date,
        completed_date, notes, created_at
      FROM orders
      WHERE id = ${orderId} AND customer_id = ${customer.id} AND deleted_at IS NULL
    `;
    if (!order) return ctx.redirect("/portal/my-orders");

    const items = await query<{
      id: string;
      line_number: number;
      service_name: string;
      service_type: string;
      description: string | null;
      quantity: number;
      unit_price: string | null;
      total_price: string | null;
      sequencing_config: {
        category?: string;
        serviceType?: string;
        reactions?: {
          sampleName: string;
          templateType: string;
          resistance?: string;
          vectorName?: string;
          insertLengthBp?: number;
          sampleNotes?: string;
          sequencingRequirement: string;
          primerType: string;
          primerName: string;
          primerSequence?: string;
        }[];
      } | null;
      status: string;
    }>`
      SELECT id, line_number, service_name, service_type, description,
        quantity, unit_price, total_price, sequencing_config, status
      FROM order_items
      WHERE order_id = ${order.id}
      ORDER BY line_number
    `;

    const samples = await query<{
      id: string;
      barcode: string;
      sample_name: string;
      status: string;
      sample_type: string;
      received_at: string | Date | null;
    }>`
      SELECT
        s.id, s.barcode, s.sample_name, s.status,
        COALESCE(st.name, 'unknown') AS sample_type,
        s.received_date AS received_at
      FROM samples s
      LEFT JOIN sample_types st ON st.id = s.sample_type_id
      WHERE s.order_id = ${order.id} AND s.deleted_at IS NULL
      ORDER BY s.created_at
    `;

    return page({ order, items, samples });
  },
});

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div class="sams-info-row">
      <span class="sams-info-key">{label}</span>
      <span class="sams-info-value">{value}</span>
    </div>
  );
}

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export default define.page<typeof handler>(({ data }) => {
  const { order, items, samples } = data;

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">order detail</div>
          <h1 class="sams-page-title-gradient">
            订单 <span class="sams-mono">{order.order_code}</span>
          </h1>
          {order.status !== "draft" && (
            <p class="sams-page-subtitle">
              下单日期：{formatDate(order.order_date)}
            </p>
          )}
        </div>
      </div>

      <div class="sams-detail-grid">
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
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <span>订单信息</span>
          </div>
          <div class="sams-section-body">
            <InfoRow label="订单编号" value={order.order_code} />
            <InfoRow label="状态" value={order.status} />
            <InfoRow label="优先级" value={order.priority} />
            <InfoRow
              label="下单日期"
              value={formatDate(order.order_date)}
            />
            <InfoRow
              label="交期"
              value={formatDate(order.due_date)}
            />
            {order.completed_date && (
              <InfoRow
                label="完成日期"
                value={formatDate(order.completed_date)}
              />
            )}
          </div>
        </div>
      </div>

      <div class="sams-section-card" style="margin-bottom: 1.25rem;">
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
            <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
            <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
          </svg>
          <span>服务项目</span>
        </div>
        {items.length === 0
          ? (
            <div class="sams-portal-empty">
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
              <div class="sams-portal-empty-title">暂无服务项目</div>
            </div>
          )
          : (
            <table class="sams-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>服务名称</th>
                  <th>类型</th>
                  <th>描述</th>
                  <th style="text-align: right;">数量</th>
                  <th>状态</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td class="sams-mono">{item.line_number}</td>
                    <td style="font-weight: 500;">{item.service_name}</td>
                    <td style="color: var(--muted); font-size: 0.82rem;">
                      {item.service_type}
                    </td>
                    <td style="color: var(--muted); font-size: 0.82rem;">
                      {item.description ?? "—"}
                    </td>
                    <td style="text-align: right;">{item.quantity}</td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>

      {items.some((item) => item.service_type === "sanger") && (
        <div class="sams-section-card" style="margin-bottom: 1.25rem;">
          <div class="sams-section-header">
            <span>Sanger 测序反应</span>
          </div>
          <div class="sams-section-body" style="overflow-x: auto;">
            {items.filter((item) =>
              item.service_type === "sanger"
            ).map((item) => {
              const reactions = item.sequencing_config?.reactions ?? [];
              return (
                <table class="sams-table" key={item.id}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>样品名称</th>
                      <th>样品类型</th>
                      <th>抗性</th>
                      <th>载体名称</th>
                      <th>片段长度</th>
                      <th>测序要求</th>
                      <th>引物类型</th>
                      <th>引物名称</th>
                      <th>引物序列</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reactions.map((reaction, index) => (
                      <tr key={`${reaction.sampleName}-${index}`}>
                        <td class="sams-mono">{index + 1}</td>
                        <td>{reaction.sampleName}</td>
                        <td>{reaction.templateType}</td>
                        <td>{reaction.resistance ?? "—"}</td>
                        <td>{reaction.vectorName ?? "—"}</td>
                        <td>{reaction.insertLengthBp ?? "—"}</td>
                        <td>{reaction.sequencingRequirement}</td>
                        <td>{reaction.primerType}</td>
                        <td>{reaction.primerName}</td>
                        <td class="sams-mono">
                          {reaction.primerSequence ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })}
          </div>
        </div>
      )}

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
            <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
            <path d="M8.5 2h7" />
            <path d="M7 16h10" />
          </svg>
          <span>关联样本 ({samples.length})</span>
        </div>
        {samples.length === 0
          ? (
            <div class="sams-portal-empty">
              <svg
                width="40"
                height="40"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
                <path d="M8.5 2h7" />
              </svg>
              <div class="sams-portal-empty-title">暂无样本记录</div>
            </div>
          )
          : (
            <table class="sams-table">
              <thead>
                <tr>
                  <th>条码</th>
                  <th>样本名称</th>
                  <th>类型</th>
                  <th>状态</th>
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
                    <td style="color: var(--muted);">{s.sample_type}</td>
                    <td>
                      <StatusBadge status={s.status} />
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
