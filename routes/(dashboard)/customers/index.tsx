import { page } from "fresh";
import { Head } from "fresh/runtime";
import { define } from "../../../utils.ts";
import { listCustomers } from "../../../lib/domain/customer.ts";
import { Pagination } from "../../../components/Pagination.tsx";

export const handler = define.handlers({
  async GET(ctx) {
    const url = ctx.url;
    const p = parseInt(url.searchParams.get("page") ?? "1");
    const q = url.searchParams.get("q") ?? "";

    const result = await listCustomers({
      page: p,
      limit: 20,
      q: q || undefined,
    });

    return page({ ...result, q });
  },
});

export default define.page<typeof handler>(({ data }) => {
  return (
    <div>
      <Head>
        <title>客户管理 - SAMS</title>
      </Head>
      {/* Page header */}
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <div class="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
            customer management
          </div>
          <h1 class="text-2xl font-bold gradient-title">客户管理</h1>
          <p class="text-sm text-base-content/60">管理测序服务客户信息</p>
        </div>
        <a href="/customers/new" class="btn btn-primary">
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
          新建客户
        </a>
      </div>

      {/* Search */}
      <div
        class="card bg-base-100 border border-base-300"
        style="margin-bottom: 1rem;"
      >
        <div class="p-4" style="padding: 1rem 1.5rem;">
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
                placeholder="搜索客户名称 / 编码 / 联系人..."
                class="input input-bordered w-full"
                style="padding-left: 2.25rem;"
              />
            </div>
            <button type="submit" class="btn btn-secondary">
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
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              搜索
            </button>
          </form>
        </div>
      </div>

      {/* Table */}
      <div class="card bg-base-100 border border-base-300">
        <table class="table table-zebra">
          <thead>
            <tr>
              <th>客户编码</th>
              <th>名称</th>
              <th>类型</th>
              <th>联系人</th>
              <th>邮箱</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((c) => (
              <tr key={c.id}>
                <td>
                  <a
                    href={`/customers/${c.id}`}
                    class="link link-primary"
                    style="font-weight: 500; font-family: 'JetBrains Mono', monospace; font-size: 0.82rem;"
                  >
                    {c.customerCode}
                  </a>
                </td>
                <td style="font-weight: 500;">{c.name}</td>
                <td style="font-size: 0.82rem; color: var(--muted);">
                  {c.type}
                </td>
                <td>
                  {c.contactName ?? <span style="color: var(--muted);">—</span>}
                </td>
                <td style="font-size: 0.82rem; color: var(--muted);">
                  {c.contactEmail ?? "—"}
                </td>
                <td>
                  <a
                    href={`/customers/${c.id}`}
                    class="btn btn-ghost"
                    style="padding: 0.25rem 0.625rem; font-size: 0.78rem;"
                  >
                    详情
                  </a>
                </td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr>
                <td colSpan={6}>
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
                      style="opacity: 0.3;"
                    >
                      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                    <span>暂无客户数据</span>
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
        baseUrl="/customers"
      />
    </div>
  );
});
