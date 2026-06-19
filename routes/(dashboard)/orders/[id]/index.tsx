import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../../utils.ts";
import { getOrderById } from "../../../../lib/domain/order.ts";
import { query } from "../../../../lib/db/query.ts";
import {
  ensureReactionsExist,
  getResultsByOrderId,
  type ReactionWithResults,
} from "../../../../lib/domain/result.ts";
import { StatusBadge } from "../../../../components/StatusBadge.tsx";
import { hasPermission } from "../../../../lib/auth/rbac.ts";
import BarcodePrint from "../../../../islands/BarcodePrint.tsx";
import OrderReturnButton from "../../../../islands/OrderReturnButton.tsx";
import ReactionUploadButton from "../../../../islands/ReactionUploadButton.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const order = await getOrderById(ctx.params.id);

    // Fetch samples
    // deno-lint-ignore no-explicit-any
    const samples = await query<any>`
      SELECT
        s.id, s.sample_code, s.barcode, s.sample_name, s.status,
        COALESCE(st.name, 'unknown') AS sample_type,
        s.received_date AS received_at
      FROM samples s
      LEFT JOIN sample_types st ON st.id = s.sample_type_id
      WHERE s.order_id = ${order.id} AND s.deleted_at IS NULL
      ORDER BY s.created_at
    `;

    // Ensure reaction rows exist for sanger items
    for (const item of order.items ?? []) {
      if (item.serviceType === "sanger" && item.sequencingConfig) {
        await ensureReactionsExist(item.id, item.sequencingConfig);
      }
    }

    // Always fetch reactions for the Sanger reactions table
    const reactions = await getResultsByOrderId(order.id);

    // Build lookup: "orderItemId:index" → reaction
    const reactionMap = new Map<string, ReactionWithResults>();
    for (const r of reactions) {
      reactionMap.set(`${r.orderItemId}:${r.reactionIndex}`, r);
    }

    const canUpdateOrder = hasPermission(
      ctx.state.user!.permissions,
      "order:update",
    );

    return page({
      order,
      samples,
      canUpdateOrder,
      reactionMap,
    });
  },
});

function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return value.slice(0, 10);
}

export default define.page<typeof handler>(({ data }) => {
  const { order, samples, canUpdateOrder, reactionMap } = data;
  const barcodeItems = samples.map((
    s: {
      barcode: string;
      sample_code: string;
      sample_name: string | null;
    },
  ) => ({
    barcode: s.barcode,
    sampleCode: s.sample_code,
    sampleName: s.sample_name,
  }));
  return (
    <div>
      <Head>
        <title>{order.orderCode} - SAMS</title>
      </Head>
      {/* Page header */}
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">order detail</div>
          <h1
            class="sams-page-title"
            style="font-family: 'JetBrains Mono', monospace;"
          >
            {order.orderCode}
          </h1>
          <p class="sams-page-subtitle">
            客户: {order.customer?.name ?? order.customerId}
            {order.customer?.contactName && (
              <span style="font-weight: normal; color: var(--muted);">
                {" "}
                · {order.customer.contactName}
              </span>
            )}
          </p>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          {canUpdateOrder && order.status === "submitted" && (
            <OrderReturnButton orderId={order.id} />
          )}
          <BarcodePrint
            items={barcodeItems}
            buttonLabel="打印样品标签"
          />
          <StatusBadge status={order.status} size="md" />
        </div>
      </div>

      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem;">
        {/* Left column */}
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          {/* Order info */}
          <div class="sams-card">
            <div class="sams-card-header">
              <span style="font-weight: 600; font-size: 0.9rem;">订单信息</span>
            </div>
            <div class="sams-card-body">
              <div class="sams-info-row">
                <span class="sams-info-key">订单日期</span>
                <span class="sams-info-value">
                  {order.orderDate
                    ? new Date(order.orderDate).toLocaleDateString("zh-CN")
                    : "—"}
                </span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">交期</span>
                <span class="sams-info-value">
                  {order.dueDate
                    ? new Date(order.dueDate).toLocaleDateString("zh-CN")
                    : "—"}
                </span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">优先级</span>
                <span class="sams-info-value">{order.priority}</span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">报价金额</span>
                <span class="sams-info-value">
                  {order.quoteAmount
                    ? `${order.quoteAmount} ${order.quoteCurrency}`
                    : "—"}
                </span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">联系人</span>
                <span class="sams-info-value">{order.contactName ?? "—"}</span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">配送方式</span>
                <span class="sams-info-value">
                  {order.deliveryMethod ?? "—"}
                </span>
              </div>
              {order.notes && (
                <div class="sams-info-row">
                  <span class="sams-info-key">备注</span>
                  <span class="sams-info-value">{order.notes}</span>
                </div>
              )}
            </div>
          </div>

          {/* Service items */}
          <div class="sams-card">
            <div class="sams-card-header">
              <span style="font-weight: 600; font-size: 0.9rem;">服务项目</span>
            </div>
            {order.items && order.items.length > 0
              ? (
                <table class="sams-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>服务</th>
                      <th>类型</th>
                      <th style="text-align: right;">数量</th>
                      <th style="text-align: right;">单价</th>
                      <th style="text-align: right;">小计</th>
                      <th>状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;">
                          {item.lineNumber}
                        </td>
                        <td style="font-weight: 500;">{item.serviceName}</td>
                        <td style="font-size: 0.82rem; color: var(--muted);">
                          {item.serviceType}
                        </td>
                        <td style="text-align: right;">{item.quantity}</td>
                        <td style="text-align: right; font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;">
                          {item.unitPrice ?? "—"}
                        </td>
                        <td style="text-align: right; font-weight: 500; font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;">
                          {item.totalPrice ?? "—"}
                        </td>
                        <td>
                          <StatusBadge status={item.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
              : (
                <div class="sams-card-body">
                  <div class="sams-empty" style="padding: 1rem;">
                    <span>暂无服务项目</span>
                  </div>
                </div>
              )}
          </div>
        </div>

        {/* Right column */}
        <div style="display: flex; flex-direction: column; gap: 1.5rem;">
          <div class="sams-card">
            <div class="sams-card-header">
              <span style="font-weight: 600; font-size: 0.9rem;">时间线</span>
            </div>
            <div class="sams-card-body">
              <div class="sams-info-row">
                <span class="sams-info-key">创建</span>
                <span
                  class="sams-info-value"
                  style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;"
                >
                  {new Date(order.createdAt).toLocaleString("zh-CN")}
                </span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">更新</span>
                <span
                  class="sams-info-value"
                  style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;"
                >
                  {new Date(order.updatedAt).toLocaleString("zh-CN")}
                </span>
              </div>
              {order.completedDate && (
                <div class="sams-info-row">
                  <span class="sams-info-key">完成</span>
                  <span
                    class="sams-info-value"
                    style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;"
                  >
                    {new Date(order.completedDate).toLocaleDateString("zh-CN")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sanger reactions */}
      {order.items?.some((item) => item.serviceType === "sanger") && (
        <div class="sams-card" style="margin-top: 1.5rem;">
          <div class="sams-card-header">
            <span style="font-weight: 600; font-size: 0.9rem;">
              Sanger 测序反应
            </span>
          </div>
          {order.items.filter((item) =>
            item.serviceType === "sanger"
          ).map(
            (item) => {
              const reactions = item.sequencingConfig?.reactions as
                | {
                  sampleName: string;
                  templateType: string;
                  resistance?: string;
                  vectorName?: string;
                  insertLengthBp?: number;
                  sequencingRequirement: string;
                  primerType: string;
                  primerName: string;
                  primerSequence?: string;
                }[]
                | undefined ?? [];
              return (
                <div key={item.id} style="overflow-x: auto;">
                  <table class="sams-table">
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
                      {reactions.map((reaction, index) => {
                        const dbReaction = reactionMap.get(
                          `${item.id}:${index}`,
                        );
                        return (
                          <tr
                            key={`${reaction.sampleName}-${index}`}
                          >
                            <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;">
                              {index + 1}
                            </td>
                            <td style="font-weight: 500;">
                              {reaction.sampleName}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.templateType}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.resistance ?? "—"}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.vectorName ?? "—"}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.insertLengthBp ?? "—"}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.sequencingRequirement}
                            </td>
                            <td style="font-size: 0.82rem; color: var(--muted);">
                              {reaction.primerType}
                            </td>
                            <td style="font-weight: 500;">
                              {reaction.primerName}
                            </td>
                            <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem;">
                              {reaction.primerSequence ?? "—"}
                            </td>
                            <td style="text-align: right;">
                              {dbReaction && (
                                <ReactionUploadButton
                                  orderId={order.id}
                                  reactionId={dbReaction.id}
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              );
            },
          )}
        </div>
      )}

      {/* Related samples */}
      <div class="sams-card" style="margin-top: 1.5rem;">
        <div class="sams-card-header">
          <span style="font-weight: 600; font-size: 0.9rem;">
            关联样本 ({samples.length})
          </span>
        </div>
        {samples.length === 0
          ? (
            <div class="sams-card-body">
              <div class="sams-empty" style="padding: 1rem;">
                <span>暂无样本记录</span>
              </div>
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
                {samples.map((
                  s: {
                    id: string;
                    barcode: string;
                    sample_name: string;
                    status: string;
                    sample_type: string;
                    received_at: string | null;
                  },
                ) => (
                  <tr key={s.id}>
                    <td>
                      <span
                        class="sams-mono"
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
