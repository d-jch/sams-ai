import { page } from "fresh";
import { define } from "../../../../utils.ts";
import { getOrderById } from "../../../../lib/domain/order.ts";
import { StatusBadge } from "../../../../components/StatusBadge.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const order = await getOrderById(ctx.params.id);
    return page({ order });
  },
});

export default define.page<typeof handler>(({ data }) => {
  const { order } = data;
  return (
    <div>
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
          </p>
        </div>
        <StatusBadge status={order.status} size="md" />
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
                <span class="sams-info-value">{order.orderDate}</span>
              </div>
              <div class="sams-info-row">
                <span class="sams-info-key">交期</span>
                <span class="sams-info-value">{order.dueDate ?? "—"}</span>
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
                    {order.completedDate}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
