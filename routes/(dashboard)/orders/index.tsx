import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { listOrders } from "../../../lib/domain/order.ts";
import { StatusBadge } from "../../../components/StatusBadge.tsx";
import { Pagination } from "../../../components/Pagination.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const url = ctx.url;
    const p = parseInt(url.searchParams.get("page") ?? "1");
    const q = url.searchParams.get("q") ?? "";
    const status = url.searchParams.get("status") ?? "";

    const result = await listOrders({
      page: p,
      limit: 20,
      q: q || undefined,
      status: status || undefined,
    });

    return page({ ...result, q, status });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <Head>
        <title>订单管理 - SAMS</title>
      </Head>
      {/* Page header */}
      <div class="sams-page-header">
        <div>
          <div class="sams-eyebrow">order management</div>
          <h1 class="sams-page-title-gradient">订单管理</h1>
          <p class="sams-page-subtitle">管理测序服务订单</p>
        </div>
        <a href="/orders/new" class="sams-btn sams-btn-primary">
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          新建订单
        </a>
      </div>

      {/* Search & Filter */}
      <div class="sams-card" style="margin-bottom: 1rem;">
        <div class="sams-card-body" style="padding: 1rem 1.5rem;">
          <form
            method="GET"
            style="display: flex; gap: 0.75rem; align-items: center;"
          >
            <div style="flex: 1; position: relative;">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                style="position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none;"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                name="q"
                value={data.q}
                placeholder="搜索订单编号 / 客户 / 联系人..."
                class="sams-input"
                style="padding-left: 2.25rem;"
              />
            </div>
            <select
              name="status"
              class="sams-select"
              style="width: auto; min-width: 140px;"
            >
              <option value="">全部状态</option>
              <option value="draft" selected={data.status === "draft"}>
                草稿
              </option>
              <option value="submitted" selected={data.status === "submitted"}>
                已提交
              </option>
              <option value="confirmed" selected={data.status === "confirmed"}>
                已确认
              </option>
              <option
                value="in_progress"
                selected={data.status === "in_progress"}
              >
                进行中
              </option>
              <option value="completed" selected={data.status === "completed"}>
                已完成
              </option>
            </select>
            <button type="submit" class="sams-btn sams-btn-secondary">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              筛选
            </button>
          </form>
        </div>
      </div>

      {/* Table */}
      <div class="sams-card">
        <table class="sams-table">
          <thead>
            <tr>
              <th>订单编号</th>
              <th>客户</th>
              <th>状态</th>
              <th>优先级</th>
              <th>交期</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td>
                  <a
                    href={`/orders/${o.id}`}
                    class="sams-link"
                    style="font-weight: 500; font-family: 'JetBrains Mono', monospace; font-size: 0.82rem;"
                  >
                    {o.orderCode}
                  </a>
                </td>
                <td style="font-size: 0.82rem;">
                  <div>{o.customer?.name ?? "—"}</div>
                  {o.customer?.contactName && (
                    <div style="font-size: 0.75rem; color: var(--muted);">
                      {o.customer.contactName}
                    </div>
                  )}
                </td>
                <td>
                  <StatusBadge status={o.status} />
                </td>
                <td style="font-size: 0.82rem; color: var(--muted);">
                  {o.priority}
                </td>
                <td style="font-size: 0.82rem; color: var(--muted);">
                  {o.dueDate ?? "—"}
                </td>
                <td style="font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; color: var(--muted);">
                  {new Date(o.createdAt).toLocaleDateString("zh-CN")}
                </td>
                <td>
                  <a
                    href={`/orders/${o.id}`}
                    class="sams-btn sams-btn-ghost"
                    style="padding: 0.25rem 0.625rem; font-size: 0.78rem;"
                  >
                    详情
                  </a>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr>
                <td colSpan={7}>
                  <div class="sams-empty">
                    <svg
                      width="40"
                      height="40"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="1.5"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      style="opacity: 0.3;"
                    >
                      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
                      <line x1="3" y1="6" x2="21" y2="6" />
                      <path d="M16 10a4 4 0 0 1-8 0" />
                    </svg>
                    <span>暂无订单数据</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        baseUrl="/orders"
      />
    </div>
  );
});
