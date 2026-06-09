import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query, queryOne } from "../../../lib/db/query.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const user = ctx.state.user!;
    const sampleId = ctx.params.id;

    const customer = await queryOne<{ id: string }>`
      SELECT id FROM customers WHERE user_id = ${user.id} AND deleted_at IS NULL
    `;
    if (!customer) return ctx.redirect("/portal/my-samples");

    const sample = await queryOne<{
      id: string;
      barcode: string;
      sample_name: string;
      status: string;
      sample_type: string;
      sequencing_type: string;
      organism: string | null;
      order_id: string;
      order_code: string;
      collection_date: string | Date | null;
      received_date: string | Date | null;
      volume_ul: string | null;
      concentration_ng_ul: string | null;
      metadata: { customerNotes?: string } | null;
      created_at: string;
    }>`
      SELECT
        s.id, s.barcode, s.sample_name, s.status,
        COALESCE(st.name, 'unknown') AS sample_type,
        COALESCE(MIN(oi.service_name), '—') AS sequencing_type,
        s.organism, s.order_id, o.order_code,
        s.collection_date, s.received_date,
        s.volume_ul, s.concentration_ng_ul, s.metadata, s.created_at
      FROM samples s
      JOIN orders o ON o.id = s.order_id
      LEFT JOIN sample_types st ON st.id = s.sample_type_id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      WHERE s.id = ${sampleId}
        AND o.customer_id = ${customer.id}
        AND s.deleted_at IS NULL
      GROUP BY s.id, st.name, o.order_code
    `;
    if (!sample) return ctx.redirect("/portal/my-samples");

    const events = await query<{
      event_type: string;
      performed_at: string;
      notes: string | null;
      performed_by_name: string;
    }>`
      SELECT
        ce.event_type, ce.performed_at, ce.notes,
        u.display_name AS performed_by_name
      FROM sample_custody_events ce
      JOIN users u ON u.id = ce.performed_by
      WHERE ce.sample_id = ${sample.id}
      ORDER BY ce.performed_at ASC
    `;

    return page({ sample, events });
  },
});

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div class="sams-info-row">
      <span class="sams-info-key">{label}</span>
      <span class="sams-info-value">{value}</span>
    </div>
  );
}

export default define.page<typeof handler>(({ data }) => {
  const { sample, events } = data;

  return (
    <div>
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">
            <a
              href="/portal/my-samples"
              style="color: var(--muted); text-decoration: none;"
            >
              ← 返回样本列表
            </a>
          </div>
          <h1 class="sams-page-title-gradient">
            样本 <span class="sams-mono">{sample.barcode}</span>
          </h1>
          <p class="sams-page-subtitle">{sample.sample_name}</p>
        </div>
        <StatusBadge status={sample.status} size="md" />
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
              <path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2" />
              <path d="M8.5 2h7" />
              <path d="M7 16h10" />
            </svg>
            <span>样本信息</span>
          </div>
          <div class="sams-section-body">
            <InfoRow label="条码" value={sample.barcode} />
            <InfoRow label="样本名称" value={sample.sample_name} />
            <InfoRow label="测序类型" value={sample.sequencing_type} />
            <InfoRow label="样本类型" value={sample.sample_type} />
            <InfoRow label="物种" value={sample.organism ?? "—"} />
            <InfoRow label="当前状态" value={sample.status} />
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
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <span>检测参数</span>
          </div>
          <div class="sams-section-body">
            <InfoRow label="关联订单" value={sample.order_code} />
            <InfoRow
              label="采集日期"
              value={formatDate(sample.collection_date)}
            />
            <InfoRow
              label="接收日期"
              value={formatDate(sample.received_date)}
            />
            <InfoRow label="体积 (μL)" value={sample.volume_ul ?? "—"} />
            <InfoRow
              label="浓度 (ng/μL)"
              value={sample.concentration_ng_ul ?? "—"}
            />
          </div>
        </div>
      </div>

      {sample.metadata?.customerNotes && (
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
              <line x1="17" y1="10" x2="3" y2="10" />
              <line x1="21" y1="6" x2="3" y2="6" />
              <line x1="21" y1="14" x2="3" y2="14" />
              <line x1="17" y1="18" x2="3" y2="18" />
            </svg>
            <span>备注</span>
          </div>
          <div class="sams-section-body">
            <div style="font-size: 0.88rem; color: var(--text); line-height: 1.6;">
              {sample.metadata.customerNotes}
            </div>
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
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span>处理进度</span>
        </div>
        {events.length === 0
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
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <div class="sams-portal-empty-title">暂无处理记录</div>
              <div class="sams-portal-empty-desc">
                样本接收后，处理进度将在此实时更新。
              </div>
            </div>
          )
          : (
            <div class="sams-section-body">
              <div class="sams-timeline">
                {events.map((evt, i) => {
                  const isLatest = i === events.length - 1;
                  return (
                    <div key={i} class="sams-timeline-item">
                      <div
                        class={`sams-timeline-dot ${
                          isLatest ? "sams-timeline-dot-active" : ""
                        }`}
                      />
                      <div style="display: flex; align-items: center; gap: 0.625rem; margin-bottom: 0.35rem;">
                        <span
                          class="sams-mono"
                          style={`font-size: 0.82rem; font-weight: 600; color: ${
                            isLatest ? "var(--accent)" : "var(--text)"
                          };`}
                        >
                          {evt.event_type}
                        </span>
                        {isLatest && (
                          <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.6rem; background: rgba(14, 165, 233, 0.15); color: var(--accent); padding: 0.15rem 0.5rem; border-radius: 9999px; text-transform: uppercase; letter-spacing: 0.05em;">
                            latest
                          </span>
                        )}
                      </div>
                      <div style="display: flex; align-items: center; gap: 0.75rem; font-size: 0.78rem; color: var(--muted);">
                        <span>
                          {new Date(evt.performed_at).toLocaleString("zh-CN")}
                        </span>
                        <span style="opacity: 0.4;">|</span>
                        <span>操作人：{evt.performed_by_name}</span>
                      </div>
                      {evt.notes && (
                        <div style="font-size: 0.82rem; margin-top: 0.35rem; color: var(--text); opacity: 0.8;">
                          {evt.notes}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
      </div>
    </div>
  );
});
