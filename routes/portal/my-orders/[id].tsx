import { page } from "fresh";
import { define } from "../../../utils.ts";
import { query, queryOne } from "../../../lib/db/query.ts";
import {
  ensureReactionsExist,
  getResultsByOrderId,
  type ReactionWithResults,
} from "../../../lib/domain/result.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";
import OrderDeleteButton from "../../../islands/OrderDeleteButton.tsx";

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
      updated_at: string | Date;
    }>`
      SELECT
        id, order_code, status, priority, order_date, due_date,
        completed_date, notes, created_at, updated_at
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

    // Ensure reaction rows exist for sanger items (idempotent)
    for (const item of items) {
      if (item.service_type === "sanger" && item.sequencing_config) {
        await ensureReactionsExist(item.id, item.sequencing_config);
      }
    }

    // Fetch results
    let reactions: ReactionWithResults[] = [];
    if (
      order.status === "completed" || order.status === "invoiced" ||
      order.status === "paid"
    ) {
      reactions = await getResultsByOrderId(order.id);
    }

    return page({ order, items, samples, reactions });
  },
});

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div class="flex justify-between py-2 border-b border-base-300 last:border-0">
      <span class="text-sm text-base-content/60">{label}</span>
      <span class="text-sm font-medium">{value}</span>
    </div>
  );
}

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "--";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const FILE_KIND_LABELS: Record<string, string> = {
  ab1: "AB1",
  seq: "SEQ",
  fasta: "FASTA",
  pdf: "PDF",
  txt: "TXT",
  zip: "ZIP",
  qc_report: "QC",
};

export default define.page<typeof handler>(({ data }) => {
  const { order, items, samples, reactions: resultReactions } = data;
  const hasResults = resultReactions.some((r) => r.results.length > 0);

  // Build lookup: "orderItemId:reactionIndex" -> reaction
  const reactionMap = new Map<string, typeof resultReactions[number]>();
  for (const r of resultReactions) {
    reactionMap.set(`${r.orderItemId}:${r.reactionIndex}`, r);
  }

  return (
    <div>
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            order detail
          </div>
          <h1 class="text-2xl font-bold gradient-title">
            订单 <span class="font-mono">{order.order_code}</span>
          </h1>
          {order.status !== "draft" && (
            <p class="text-sm text-base-content/60">
              下单日期：{formatDate(order.order_date)}
            </p>
          )}
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          {order.status === "draft" && <OrderDeleteButton orderId={order.id} />}
          <StatusBadge status={order.status} size="md" />
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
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
          <div class="p-4">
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

        <div class="card bg-base-100 border border-base-300">
          <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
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
            <span>时间线</span>
          </div>
          <div class="p-4">
            <InfoRow
              label="创建"
              value={formatDate(order.created_at)}
            />
            <InfoRow
              label="更新"
              value={formatDate(order.updated_at)}
            />
            {order.completed_date && (
              <InfoRow
                label="完成"
                value={formatDate(order.completed_date)}
              />
            )}
          </div>
        </div>
      </div>

      <div
        class="card bg-base-100 border border-base-300"
        style="margin-bottom: 1.25rem;"
      >
        <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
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
            <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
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
              <div class="font-semibold">暂无服务项目</div>
            </div>
          )
          : (
            <table class="table table-zebra">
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
                    <td class="font-mono">{item.line_number}</td>
                    <td style="font-weight: 500;">{item.service_name}</td>
                    <td style="color: var(--muted); font-size: 0.82rem;">
                      {item.service_type}
                    </td>
                    <td style="color: var(--muted); font-size: 0.82rem;">
                      {item.description ?? "--"}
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
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.25rem;"
        >
          <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
            <span>Sanger 测序反应</span>
          </div>
          <div class="p-4" style="overflow-x: auto;">
            {items.filter((item) => item.service_type === "sanger").map(
              (item) => {
                const reactions = item.sequencing_config?.reactions ?? [];
                return (
                  <table class="table table-zebra" key={item.id}>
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
                        <th style="text-align: right;">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reactions.map((reaction, index) => (
                        <tr key={`${reaction.sampleName}-${index}`}>
                          <td class="font-mono">{index + 1}</td>
                          <td>{reaction.sampleName}</td>
                          <td>{reaction.templateType}</td>
                          <td>{reaction.resistance ?? "--"}</td>
                          <td>{reaction.vectorName ?? "--"}</td>
                          <td>{reaction.insertLengthBp ?? "--"}</td>
                          <td>{reaction.sequencingRequirement}</td>
                          <td>{reaction.primerType}</td>
                          <td>{reaction.primerName}</td>
                          <td class="font-mono">
                            {reaction.primerSequence ?? "--"}
                          </td>
                          <td style="text-align: right;">
                            {(() => {
                              const dbReaction = reactionMap.get(
                                `${item.id}:${index}`,
                              );
                              if (
                                dbReaction && dbReaction.results.length > 0
                              ) {
                                return (
                                  <a
                                    href={`/api/v1/portal/results/${
                                      dbReaction.results[0].id
                                    }/download`}
                                    f-client-nav={false}
                                    class="btn btn-sm"
                                    style="text-decoration: none;"
                                  >
                                    下载
                                  </a>
                                );
                              }
                              return (
                                <span style="color: var(--muted); font-size: 0.82rem;">
                                  --
                                </span>
                              );
                            })()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                );
              },
            )}
          </div>
        </div>
      )}

      {hasResults && (
        <div
          class="card bg-base-100 border border-base-300"
          style="margin-bottom: 1.25rem;"
        >
          <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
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
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            <span>测序结果</span>
          </div>
          <div class="p-4">
            {/* Download All button */}
            <div style="margin-bottom: 1rem; display: flex; justify-content: flex-end;">
              <a
                href={`/api/v1/portal/orders/${order.id}/results/download-all`}
                f-client-nav={false}
                class="btn btn-sm"
                style="text-decoration: none;"
              >
                下载全部 (ZIP)
              </a>
            </div>

            {/* Results grouped by sample */}
            {resultReactions
              .filter((r) => r.results.length > 0)
              .reduce(
                (
                  groups: {
                    sampleName: string;
                    reactions: typeof resultReactions;
                  }[],
                  reaction,
                ) => {
                  const last = groups[groups.length - 1];
                  if (last && last.sampleName === reaction.sampleName) {
                    last.reactions.push(reaction);
                  } else {
                    groups.push({
                      sampleName: reaction.sampleName,
                      reactions: [reaction],
                    });
                  }
                  return groups;
                },
                [],
              )
              .map((group) => (
                <div key={group.sampleName} style="margin-bottom: 1.25rem;">
                  <div style="font-weight: 600; font-size: 0.85rem; margin-bottom: 0.5rem; color: var(--muted);">
                    样品: {group.sampleName}
                  </div>
                  <table class="table table-zebra">
                    <thead>
                      <tr>
                        <th>引物</th>
                        <th>文件类型</th>
                        <th>文件名</th>
                        <th style="text-align: right;">大小</th>
                        <th>上传日期</th>
                        <th style="text-align: right;">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.reactions.map((reaction) =>
                        reaction.results.map((result) => (
                          <tr key={result.id}>
                            <td style="font-weight: 500;">
                              {reaction.primerName}
                            </td>
                            <td>
                              <span style="background: var(--accent, #3b82f6); color: white; padding: 0.15rem 0.4rem; border-radius: 0.25rem; font-size: 0.72rem; font-weight: 600;">
                                {FILE_KIND_LABELS[result.fileKind] ??
                                  result.fileKind.toUpperCase()}
                              </span>
                            </td>
                            <td style="font-size: 0.82rem;">
                              {result.originalFilename}
                            </td>
                            <td style="text-align: right; font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: var(--muted);">
                              {formatFileSize(result.fileSizeBytes)}
                            </td>
                            <td style="color: var(--muted); font-size: 0.82rem;">
                              {formatDate(result.uploadedAt)}
                            </td>
                            <td style="text-align: right;">
                              <a
                                href={`/api/v1/portal/results/${result.id}/download`}
                                f-client-nav={false}
                                class="btn btn-sm"
                                style="text-decoration: none;"
                              >
                                下载
                              </a>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              ))}
          </div>
        </div>
      )}

      <div class="card bg-base-100 border border-base-300">
        <div class="p-4 border-b border-base-300 font-semibold flex items-center gap-2">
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
            <div class="flex flex-col items-center gap-2 py-8 text-base-content/40">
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
              <div class="font-semibold">暂无样本记录</div>
            </div>
          )
          : (
            <table class="table table-zebra">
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
                      <span
                        class="font-mono"
                        style="font-weight: 500;"
                      >
                        {s.barcode}
                      </span>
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
